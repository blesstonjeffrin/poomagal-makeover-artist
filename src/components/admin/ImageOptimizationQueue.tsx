import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {isSupabaseConfigured} from '../../lib/supabase';
import {uploadSingleProductImageToStorage} from '../../services/productService';
import {
  formatBytes,
  mimeToFormatLabel,
  optimizeProductImage,
  type OptimizedImageResult,
} from '../../utils/imageOptimizer';

export interface StagedImageQueueItem {
  id: string;
  originalFilename: string;
  originalSize: number;
  status: 'optimizing' | 'ready' | 'uploading' | 'error';
  progress: number;
  replaceIndex?: number;
  result?: OptimizedImageResult;
  error?: string;
}

function readFileAsBase64(
  file: File
): Promise<{filename: string; mimeType: string; dataBase64: string}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error(`Unable to read ${file.name}`));
        return;
      }
      resolve({
        filename: file.name,
        mimeType: file.type,
        dataBase64: reader.result,
      });
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function uploadSingleFileAdaptive(file: File): Promise<string> {
  if (isSupabaseConfigured) {
    return uploadSingleProductImageToStorage(file);
  }
  const encoded = await readFileAsBase64(file);
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({images: [encoded]}),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    urls?: string[];
    error?: string;
  };
  if (!res.ok || !data.ok || !data.urls?.[0]) {
    throw new Error(data.error ?? `Failed to upload ${file.name}.`);
  }
  return data.urls[0];
}

export function useImageOptimizationQueue(options?: {
  onUploaded?: (
    url: string,
    meta: {replaceIndex?: number; result: OptimizedImageResult}
  ) => void;
  onError?: (message: string) => void;
}) {
  const [items, setItems] = useState<StagedImageQueueItem[]>([]);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const previewUrlsRef = useRef<Set<string>>(new Set());
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const controllers = controllersRef.current;
    const urls = previewUrlsRef.current;
    return () => {
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const enqueueFiles = useCallback(
    (
      fileList: FileList | File[] | null,
      enqueueOpts?: {replaceIndex?: number; maxFiles?: number}
    ) => {
      if (!fileList) return;
      const incoming = Array.from(fileList).slice(0, enqueueOpts?.maxFiles ?? 8);
      if (incoming.length === 0) return;

      for (const file of incoming) {
        const id = `opt-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 7)}`;
        const controller = new AbortController();
        controllersRef.current.set(id, controller);

        setItems((prev) => [
          ...prev,
          {
            id,
            originalFilename: file.name,
            originalSize: file.size,
            status: 'optimizing',
            progress: 5,
            replaceIndex: enqueueOpts?.replaceIndex,
          },
        ]);

        void optimizeProductImage(file, {
          signal: controller.signal,
          onProgress: (percent) => {
            setItems((prev) =>
              prev.map((item) =>
                item.id === id && item.status === 'optimizing'
                  ? {...item, progress: percent}
                  : item
              )
            );
          },
        })
          .then((result) => {
            controllersRef.current.delete(id);
            if (controller.signal.aborted) {
              URL.revokeObjectURL(result.previewUrl);
              return;
            }
            previewUrlsRef.current.add(result.previewUrl);
            setItems((prev) =>
              prev.map((item) =>
                item.id === id
                  ? {
                      ...item,
                      status: 'ready',
                      progress: 100,
                      result,
                    }
                  : item
              )
            );
          })
          .catch((err) => {
            controllersRef.current.delete(id);
            if (controller.signal.aborted) return;
            const message =
              err instanceof Error
                ? err.message
                : `Unable to optimize "${file.name}".`;
            setItems((prev) =>
              prev.map((item) =>
                item.id === id
                  ? {
                      ...item,
                      status: 'error',
                      progress: 0,
                      error: message,
                    }
                  : item
              )
            );
            optionsRef.current?.onError?.(message);
          });
      }
    },
    []
  );

  const removeItem = useCallback((id: string) => {
    const ctrl = controllersRef.current.get(id);
    if (ctrl) {
      ctrl.abort();
      controllersRef.current.delete(id);
    }
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.result?.previewUrl) {
        URL.revokeObjectURL(target.result.previewUrl);
        previewUrlsRef.current.delete(target.result.previewUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const clearQueue = useCallback(() => {
    controllersRef.current.forEach((ctrl) => ctrl.abort());
    controllersRef.current.clear();
    setItems((prev) => {
      prev.forEach((item) => {
        if (item.result?.previewUrl) {
          URL.revokeObjectURL(item.result.previewUrl);
          previewUrlsRef.current.delete(item.result.previewUrl);
        }
      });
      return [];
    });
  }, []);

  const uploadItemById = useCallback(
    async (id: string): Promise<string | null> => {
      let target: StagedImageQueueItem | undefined;
      setItems((prev) => {
        target = prev.find((i) => i.id === id && i.status === 'ready');
        if (!target) return prev;
        return prev.map((i) =>
          i.id === id ? {...i, status: 'uploading', error: undefined} : i
        );
      });

      if (!target?.result) return null;
      const result = target.result;
      const replaceIndex = target.replaceIndex;

      try {
        const publicUrl = await uploadSingleFileAdaptive(result.file);
        URL.revokeObjectURL(result.previewUrl);
        previewUrlsRef.current.delete(result.previewUrl);
        setItems((prev) => prev.filter((i) => i.id !== id));
        optionsRef.current?.onUploaded?.(publicUrl, {replaceIndex, result});
        return publicUrl;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : `Failed to upload "${target.originalFilename}".`;
        setItems((prev) =>
          prev.map((i) =>
            i.id === id ? {...i, status: 'error', error: msg} : i
          )
        );
        optionsRef.current?.onError?.(msg);
        return null;
      }
    },
    []
  );

  const uploadAllReady = useCallback(async (): Promise<{
    uploadedUrls: string[];
    uploadedEntries: Array<{url: string; replaceIndex?: number}>;
    failedCount: number;
  }> => {
    const readySnapshot = items.filter(
      (i) => i.status === 'ready' && Boolean(i.result)
    );
    if (readySnapshot.length === 0) {
      return {uploadedUrls: [], uploadedEntries: [], failedCount: 0};
    }

    const readyIds = new Set(readySnapshot.map((i) => i.id));
    setItems((prev) =>
      prev.map((i) =>
        readyIds.has(i.id) ? {...i, status: 'uploading', error: undefined} : i
      )
    );

    const uploadedUrls: string[] = [];
    const uploadedEntries: Array<{url: string; replaceIndex?: number}> = [];
    let failedCount = 0;

    for (const item of readySnapshot) {
      const result = item.result!;
      try {
        const publicUrl = await uploadSingleFileAdaptive(result.file);
        uploadedUrls.push(publicUrl);
        uploadedEntries.push({
          url: publicUrl,
          replaceIndex: item.replaceIndex,
        });
        URL.revokeObjectURL(result.previewUrl);
        previewUrlsRef.current.delete(result.previewUrl);
        setItems((prev) => prev.filter((p) => p.id !== item.id));
        optionsRef.current?.onUploaded?.(publicUrl, {
          replaceIndex: item.replaceIndex,
          result,
        });
      } catch (err) {
        failedCount += 1;
        const msg =
          err instanceof Error
            ? err.message
            : `Failed to upload "${item.originalFilename}".`;
        setItems((prev) =>
          prev.map((p) =>
            p.id === item.id ? {...p, status: 'error', error: msg} : p
          )
        );
        optionsRef.current?.onError?.(msg);
      }
    }

    return {uploadedUrls, uploadedEntries, failedCount};
  }, [items]);

  const hasOptimizing = items.some((i) => i.status === 'optimizing');
  const hasUploading = items.some((i) => i.status === 'uploading');
  const readyCount = items.filter((i) => i.status === 'ready').length;

  return {
    items,
    enqueueFiles,
    removeItem,
    clearQueue,
    uploadItemById,
    uploadAllReady,
    hasOptimizing,
    hasUploading,
    readyCount,
  };
}

interface ImageOptimizationQueuePanelProps {
  items: StagedImageQueueItem[];
  readyCount: number;
  hasUploading: boolean;
  onUploadOne: (id: string) => void;
  onUploadAll: () => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  compact?: boolean;
}

export const ImageOptimizationQueuePanel: React.FC<
  ImageOptimizationQueuePanelProps
> = ({
  items,
  readyCount,
  hasUploading,
  onUploadOne,
  onUploadAll,
  onRemove,
  onClearAll,
  compact = false,
}) => {
  if (items.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#C6A15B]/60 bg-[#FAF8F2] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E1D6] pb-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#064E3B]" />
          <span className="text-xs font-semibold text-[#022C22]">
            Automatic Image Optimization Queue ({items.length})
          </span>
        </div>

        <div className="flex items-center gap-2">
          {readyCount > 1 && (
            <button
              type="button"
              disabled={hasUploading}
              onClick={onUploadAll}
              className="h-7 px-3 rounded-md bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              <Upload className="w-3 h-3" />
              Upload All Ready ({readyCount})
            </button>
          )}
          <button
            type="button"
            disabled={hasUploading}
            onClick={onClearAll}
            className="h-7 px-2.5 rounded-md border border-[#E6E1D6] bg-[#FFFFFF] text-[11px] text-[#77766F] hover:text-[#25251F] disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
        {items.map((item) => {
          const res = item.result;

          return (
            <div
              key={item.id}
              className={`rounded-lg border p-2.5 bg-[#FFFFFF] transition-colors ${
                item.status === 'error'
                  ? 'border-[#DC2626]/40 bg-[#FEF2F2]/40'
                  : item.status === 'ready'
                  ? 'border-[#064E3B]/30'
                  : 'border-[#E6E1D6]'
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Preview or Loader Thumbnail */}
                <div
                  className={`${
                    compact ? 'w-14 h-14' : 'w-16 h-16'
                  } rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] shrink-0 overflow-hidden flex items-center justify-center p-1`}
                >
                  {res?.previewUrl ? (
                    <img
                      src={res.previewUrl}
                      alt={item.originalFilename}
                      className="w-full h-full object-contain"
                    />
                  ) : item.status === 'error' ? (
                    <AlertCircle className="w-5 h-5 text-[#DC2626]" />
                  ) : (
                    <Loader2 className="w-5 h-5 text-[#064E3B] animate-spin" />
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className="text-xs font-semibold text-[#25251F] truncate"
                      title={item.originalFilename}
                    >
                      {item.originalFilename}
                    </p>
                    <button
                      type="button"
                      disabled={item.status === 'uploading'}
                      onClick={() => onRemove(item.id)}
                      title={
                        item.status === 'optimizing'
                          ? 'Cancel optimization'
                          : 'Remove from queue'
                      }
                      className="p-1 rounded text-[#77766F] hover:text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-40 shrink-0"
                    >
                      {item.status === 'ready' ? (
                        <Trash2 className="w-3.5 h-3.5" />
                      ) : (
                        <X className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {item.status === 'optimizing' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[#064E3B]">
                        <span>Optimizing your product image...</span>
                        <span className="font-semibold tabular-nums">
                          {item.progress}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#F1EDE3] overflow-hidden">
                        <div
                          className="h-full bg-[#064E3B] transition-all duration-200"
                          style={{width: `${item.progress}%`}}
                        />
                      </div>
                      <p className="text-[10px] text-[#77766F]">
                        Original size: {formatBytes(item.originalSize)}
                      </p>
                    </div>
                  )}

                  {item.status === 'uploading' && (
                    <div className="flex items-center gap-2 text-[11px] text-[#064E3B] py-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading optimized image to Supabase Storage...</span>
                    </div>
                  )}

                  {item.status === 'error' && (
                    <p className="text-[11px] text-[#991B1B] leading-snug">
                      {item.error}
                    </p>
                  )}

                  {item.status === 'ready' && res && (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-[#064E3B] text-[#FFFFFF] font-semibold">
                          {mimeToFormatLabel(res.finalMime)}
                        </span>
                        {res.wasCompressed ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#C6A15B]/20 text-[#022C22] font-semibold">
                            Saved {formatBytes(res.savedBytes)} ({res.reductionPercent}% smaller)
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-[#F1EDE3] text-[#022C22] font-medium">
                            Preserved Original
                          </span>
                        )}
                        <span className="text-[#77766F] tabular-nums">
                          {res.optimizedWidth}×{res.optimizedHeight}px
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#25251F] tabular-nums">
                        <span>
                          Before:{' '}
                          <strong className="font-semibold">
                            {formatBytes(res.originalSize)}
                          </strong>
                        </span>
                        <span>→</span>
                        <span className="text-[#064E3B]">
                          After:{' '}
                          <strong className="font-semibold">
                            {formatBytes(res.optimizedSize)}
                          </strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#064E3B] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {res.statusMessage}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUploadOne(item.id)}
                            className="h-7 px-2.5 rounded-md bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Upload className="w-3 h-3" />
                            Upload
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
