import React, {useRef, useState} from 'react';
import {
  Check,
  ImagePlus,
  Percent,
  RefreshCw,
  Star,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {ALL_CRAFT_STYLES} from '../../data/siteData';
import {CategoryRecord, ProductItem} from '../../types';
import {formatINR} from '../../hooks/usePageMeta';
import {isSupabaseConfigured} from '../../lib/supabase';
import {
  adminCreateProduct,
  adminUpdateProduct,
  deleteProductImageFromStorage,
} from '../../services/productService';
import {
  ImageOptimizationQueuePanel,
  useImageOptimizationQueue,
} from './ImageOptimizationQueue';

interface AdminProductFormProps {
  mode: 'create' | 'edit';
  initialProduct?: ProductItem | null;
  categories: CategoryRecord[];
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  onCancel?: () => void;
}

export const AdminProductForm: React.FC<AdminProductFormProps> = ({
  mode,
  initialProduct,
  categories,
  onSuccess,
  onError,
  onCancel,
}) => {
  const defaultOrig =
    initialProduct?.originalPrice && initialProduct.originalPrice > 0
      ? initialProduct.originalPrice
      : initialProduct?.price ?? 2500;
  const defaultDisc =
    typeof initialProduct?.discountPercent === 'number'
      ? initialProduct.discountPercent
      : initialProduct &&
        initialProduct.originalPrice &&
        initialProduct.originalPrice > initialProduct.price
      ? Math.round(
          ((initialProduct.originalPrice - initialProduct.price) /
            initialProduct.originalPrice) *
            100
        )
      : 0;
  const defaultImages = initialProduct
    ? Array.from(
        new Set(
          [
            ...(initialProduct.images ?? []),
            initialProduct.image,
            initialProduct.secondaryImage,
          ].filter(Boolean)
        )
      )
    : [];

  const [name, setName] = useState(initialProduct?.name ?? '');
  const [description, setDescription] = useState(
    initialProduct?.description ?? ''
  );
  const [category, setCategory] = useState(
    initialProduct?.category ?? categories[0]?.name ?? 'Bangles'
  );
  const [craftStyle, setCraftStyle] = useState(
    initialProduct?.craftStyle ?? ALL_CRAFT_STYLES[0]
  );
  const [subtitle, setSubtitle] = useState(initialProduct?.subtitle ?? '');
  const [images, setImages] = useState<string[]>(defaultImages);
  const [originalPrice, setOriginalPrice] = useState<string>(String(defaultOrig));
  const [discountPercent, setDiscountPercent] = useState<string>(
    String(defaultDisc)
  );
  const [stockQuantity, setStockQuantity] = useState<string>(
    String(
      initialProduct?.stockQuantity ?? (initialProduct?.inStock === false ? 0 : 12)
    )
  );
  const [status, setStatus] = useState<'active' | 'inactive'>(
    initialProduct?.status ?? 'active'
  );
  const [featured, setFeatured] = useState<boolean>(
    Boolean(initialProduct?.featured)
  );
  const [isNewArrival, setIsNewArrival] = useState<boolean>(
    initialProduct ? Boolean(initialProduct.isNewArrival) : true
  );
  const [saving, setSaving] = useState(false);

  const replaceIdxRef = useRef<number | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const sessionUploadedUrlsRef = useRef<Set<string>>(new Set());
  const pendingDeletedUrlsRef = useRef<Set<string>>(new Set());

  const applyUploadedEntryToState = (url: string, replaceIndex?: number) => {
    sessionUploadedUrlsRef.current.add(url);
    setImages((prev) => {
      if (typeof replaceIndex === 'number' && replaceIndex >= 0 && replaceIndex < prev.length) {
        const oldUrl = prev[replaceIndex];
        if (oldUrl && oldUrl !== url) {
          if (sessionUploadedUrlsRef.current.has(oldUrl)) {
            if (isSupabaseConfigured) {
              void deleteProductImageFromStorage(oldUrl).catch(() => undefined);
            }
          } else {
            pendingDeletedUrlsRef.current.add(oldUrl);
          }
        }
        return prev.map((img, i) => (i === replaceIndex ? url : img));
      }
      return prev.includes(url) ? prev : [...prev, url];
    });
  };

  const optimizationQueue = useImageOptimizationQueue({
    onUploaded: (url, meta) => {
      applyUploadedEntryToState(url, meta.replaceIndex);
    },
    onError,
  });
  const isUploading = optimizationQueue.hasUploading;

  const parsedOrig = Math.max(0, Number(originalPrice) || 0);
  const parsedDisc = Math.min(95, Math.max(0, Number(discountPercent) || 0));
  const computedSellingPrice =
    parsedOrig > 0
      ? parsedDisc > 0
        ? Math.max(1, Math.round(parsedOrig * (1 - parsedDisc / 100)))
        : Math.round(parsedOrig)
      : 0;

  const handleSellingPriceOverride = (rawSelling: string) => {
    const selling = Number(rawSelling);
    if (!Number.isFinite(selling) || selling <= 0 || parsedOrig <= 0) return;
    if (selling >= parsedOrig) {
      setOriginalPrice(String(Math.round(selling)));
      setDiscountPercent('0');
      return;
    }
    const nextPct = Math.min(
      95,
      Math.max(0, Math.round(((parsedOrig - selling) / parsedOrig) * 100))
    );
    setDiscountPercent(String(nextPct));
  };

  const uploadFiles = (fileList: FileList | null, replaceIndex?: number) => {
    if (!fileList || fileList.length === 0) return;
    optimizationQueue.enqueueFiles(fileList, {
      replaceIndex,
      maxFiles: typeof replaceIndex === 'number' ? 1 : 8,
    });
  };

  const handleSetPrimary = (idx: number) => {
    if (idx === 0) return;
    setImages((prev) => {
      const copy = [...prev];
      const [chosen] = copy.splice(idx, 1);
      return [chosen, ...copy];
    });
  };

  const handleRemoveImage = (idx: number) => {
    const targetUrl = images[idx];
    if (targetUrl) {
      if (sessionUploadedUrlsRef.current.has(targetUrl)) {
        // Newly uploaded unsaved image can be cleaned up right away
        if (isSupabaseConfigured) {
          void deleteProductImageFromStorage(targetUrl).catch(() => undefined);
        }
      } else {
        // Existing live product image: defer Storage deletion until DB update succeeds
        pendingDeletedUrlsRef.current.add(targetUrl);
      }
    }
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (name.trim().length < 2) {
      onError('Please enter a valid product name.');
      return;
    }
    if (description.trim().length < 5) {
      onError('Please enter a product description (at least 5 characters).');
      return;
    }
    if (optimizationQueue.hasOptimizing) {
      onError('Please wait for image optimization to finish before saving.');
      return;
    }
    if (!Number.isFinite(parsedOrig) || parsedOrig < 1) {
      onError('Original price must be at least ₹1.');
      return;
    }
    const parsedStock = Number(stockQuantity);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      onError('Stock quantity must be a whole number (0 or greater).');
      return;
    }

    setSaving(true);
    let savedName = name.trim();
    try {
      // Automatically upload any staged optimized images that haven't been manually uploaded yet
      let finalImages = [...images];
      if (optimizationQueue.readyCount > 0) {
        const batch = await optimizationQueue.uploadAllReady();
        if (batch.failedCount > 0) {
          throw new Error(
            'One or more optimized photos failed to upload. Please review the optimization queue before saving.'
          );
        }
        for (const entry of batch.uploadedEntries) {
          sessionUploadedUrlsRef.current.add(entry.url);
          if (
            typeof entry.replaceIndex === 'number' &&
            entry.replaceIndex >= 0 &&
            entry.replaceIndex < finalImages.length
          ) {
            const oldUrl = finalImages[entry.replaceIndex];
            if (oldUrl && oldUrl !== entry.url && !sessionUploadedUrlsRef.current.has(oldUrl)) {
              pendingDeletedUrlsRef.current.add(oldUrl);
            }
            finalImages = finalImages.map((img, i) =>
              i === entry.replaceIndex ? entry.url : img
            );
          } else if (!finalImages.includes(entry.url)) {
            finalImages.push(entry.url);
          }
        }
      }

      if (finalImages.length === 0) {
        throw new Error('Please upload at least one jewellery photo before saving.');
      }

      if (isSupabaseConfigured) {
        if (mode === 'create') {
          await adminCreateProduct({
            name: name.trim(),
            subtitle: subtitle.trim(),
            description: description.trim(),
            category,
            craftStyle,
            images: finalImages,
            originalPrice: parsedOrig,
            discountPercent: parsedDisc,
            stockQuantity: parsedStock,
            status,
            featured,
            isNewArrival,
          });
        } else if (initialProduct) {
          await adminUpdateProduct(initialProduct.id, {
            name: name.trim(),
            subtitle: subtitle.trim(),
            description: description.trim(),
            category,
            craftStyle,
            images: finalImages,
            originalPrice: parsedOrig,
            discountPercent: parsedDisc,
            stockQuantity: parsedStock,
            status,
            featured,
            isNewArrival,
          });
        }
      } else {
        const url =
          mode === 'create'
            ? '/api/admin/products'
            : `/api/admin/products/${initialProduct?.id}`;
        const method = mode === 'create' ? 'POST' : 'PUT';

        const res = await fetch(url, {
          method,
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            name: name.trim(),
            subtitle: subtitle.trim(),
            description: description.trim(),
            category,
            craftStyle,
            images: finalImages,
            originalPrice: parsedOrig,
            discountPercent: parsedDisc,
            stockQuantity: parsedStock,
            status,
            featured,
            isNewArrival,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          product?: ProductItem;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Failed to save ornament.');
        }
        savedName = data.product?.name ?? savedName;
      }

      // Only delete replaced/removed original Storage photos AFTER DB save succeeds
      if (isSupabaseConfigured && pendingDeletedUrlsRef.current.size > 0) {
        const finalSet = new Set(finalImages);
        const toDelete = Array.from(pendingDeletedUrlsRef.current).filter(
          (oldUrl) => !finalSet.has(oldUrl)
        );
        pendingDeletedUrlsRef.current.clear();
        for (const oldUrl of toDelete) {
          void deleteProductImageFromStorage(oldUrl).catch(() => undefined);
        }
      }
      sessionUploadedUrlsRef.current.clear();

      if (mode === 'create') {
        setName('');
        setSubtitle('');
        setDescription('');
        setImages([]);
        optimizationQueue.clearQueue();
        setOriginalPrice('2500');
        setDiscountPercent('0');
        setStockQuantity('12');
        setStatus('active');
        setFeatured(false);
        setIsNewArrival(true);
      }

      onSuccess(
        mode === 'create'
          ? `Added "${savedName}" to storefront.`
          : `Updated "${savedName}".`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-[#25251F] animate-admin-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Details & Pricing */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-5">
            <div className="flex items-center justify-between border-b border-[#F1EDE3] pb-3.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
                  <Tag className="w-4 h-4" />
                </span>
                <h3 className="text-base font-semibold text-[#25251F]">
                  Product Details
                </h3>
              </div>
              <span className="text-[11px] text-[#77766F]">Fields marked * are required</span>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-name" className="block text-xs font-medium text-[#25251F]">
                Product Name *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Royal Lakshmi Temple Gold Bangles"
                className="w-full h-11 px-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prod-category" className="block text-xs font-medium text-[#25251F]">
                  Product Category *
                </label>
                <select
                  id="prod-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prod-craft" className="block text-xs font-medium text-[#25251F]">
                  Craftsmanship Style
                </label>
                <select
                  id="prod-craft"
                  value={craftStyle}
                  onChange={(e) => setCraftStyle(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                >
                  {ALL_CRAFT_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-subtitle" className="block text-xs font-medium text-[#25251F]">
                Highlight Subtitle
              </label>
              <input
                id="prod-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. 22K Antique Matte Gold · Ruby & Emerald Stones"
                className="w-full h-11 px-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-desc" className="block text-xs font-medium text-[#25251F]">
                Product Description *
              </label>
              <textarea
                id="prod-desc"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe craftsmanship, stone work, sizing, and occasion suitability..."
                className="w-full p-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none resize-y transition-colors"
              />
            </div>
          </div>

          {/* Pricing & Discount Card */}
          <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4">
            <div className="flex items-center justify-between border-b border-[#F1EDE3] pb-3.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
                  <Percent className="w-4 h-4" />
                </span>
                <h4 className="text-base font-semibold text-[#25251F]">
                  Pricing &amp; Discount Settings
                </h4>
              </div>
              {parsedDisc > 0 && (
                <button
                  type="button"
                  onClick={() => setDiscountPercent('0')}
                  className="text-xs font-medium text-[#064E3B] underline underline-offset-4 hover:text-[#022C22]"
                >
                  Remove Discount
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prod-orig-price" className="block text-xs font-medium text-[#25251F]">
                  Original Price (₹) *
                </label>
                <input
                  id="prod-orig-price"
                  type="number"
                  min={1}
                  required
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm tabular-nums focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prod-discount" className="block text-xs font-medium text-[#25251F]">
                  Discount (%)
                </label>
                <input
                  id="prod-discount"
                  type="number"
                  min={0}
                  max={95}
                  step={1}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm tabular-nums focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prod-final-price" className="block text-xs font-semibold text-[#064E3B]">
                  Final Selling Price (₹)
                </label>
                <input
                  id="prod-final-price"
                  type="number"
                  min={1}
                  value={computedSellingPrice}
                  onChange={(e) => handleSellingPriceOverride(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#ECFDF5]/60 border-2 border-[#064E3B] text-sm font-semibold text-[#064E3B] tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#77766F]">Storefront Price Preview</span>
              <div className="flex items-baseline gap-2.5 tabular-nums">
                <span className="text-base font-semibold text-[#064E3B]">
                  {formatINR(computedSellingPrice)}
                </span>
                {parsedDisc > 0 && computedSellingPrice < parsedOrig && (
                  <>
                    <span className="line-through text-[#77766F]">
                      {formatINR(parsedOrig)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-semibold">
                      {parsedDisc}% OFF
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Images + Visibility & Inventory */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4">
            <div className="flex items-center justify-between border-b border-[#F1EDE3] pb-3.5">
              <h3 className="text-base font-semibold text-[#25251F]">
                Product Photos *
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F1EDE3] text-[11px] font-medium text-[#064E3B] tabular-nums">
                {images.length} uploaded
              </span>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed border-[#C6A15B]/75 bg-[#FAF8F2] hover:border-[#064E3B] hover:bg-[#F1EDE3]/60 cursor-pointer transition-colors text-center">
              <span className="w-10 h-10 rounded-full bg-[#FFFFFF] border border-[#E6E1D6] inline-flex items-center justify-center shadow-xs">
                <Upload className="w-5 h-5 text-[#064E3B]" />
              </span>
              <span className="text-xs font-semibold text-[#064E3B]">
                {isUploading
                  ? 'Uploading optimized photos...'
                  : optimizationQueue.hasOptimizing
                  ? 'Optimizing selected photos...'
                  : 'Click to upload jewellery photos'}
              </span>
              <span className="text-[11px] text-[#77766F]">
                Multiple JPG, PNG, or WEBP files · Images &gt; 5 MB auto-optimize below 5 MB
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                disabled={isUploading}
                onChange={(e) => {
                  uploadFiles(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>

            <ImageOptimizationQueuePanel
              items={optimizationQueue.items}
              readyCount={optimizationQueue.readyCount}
              hasUploading={isUploading}
              onUploadOne={(id) => {
                void optimizationQueue.uploadItemById(id);
              }}
              onUploadAll={() => {
                void optimizationQueue.uploadAllReady();
              }}
              onRemove={optimizationQueue.removeItem}
              onClearAll={optimizationQueue.clearQueue}
            />

            <input
              ref={replaceInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                const idx = replaceIdxRef.current;
                if (idx !== null) {
                  uploadFiles(e.target.files, idx);
                }
                replaceIdxRef.current = null;
                e.target.value = '';
              }}
            />

            {images.length === 0 ? (
              <div className="py-6 rounded-xl text-center text-xs text-[#77766F] border border-[#E6E1D6] bg-[#FAF8F2]/50">
                <ImagePlus className="w-5 h-5 mx-auto mb-1.5 text-[#C6A15B]" />
                Upload one or more photos to preview here.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className={`group relative rounded-xl border bg-[#FAF8F2] overflow-hidden ${
                      idx === 0
                        ? 'border-[#064E3B] ring-1 ring-[#064E3B]'
                        : 'border-[#E6E1D6]'
                    }`}
                  >
                    <div className="aspect-square overflow-hidden">
                      <img
                        src={imgUrl}
                        alt={`Product preview ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {idx === 0 && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[9px] font-semibold uppercase tracking-wider">
                        Primary
                      </span>
                    )}
                    <div className="p-1.5 flex items-center justify-between gap-1 bg-[#FFFFFF] border-t border-[#F1EDE3]">
                      <button
                        type="button"
                        onClick={() => handleSetPrimary(idx)}
                        title="Set as primary cover photo"
                        disabled={idx === 0}
                        className="p-1 rounded-md text-[#064E3B] hover:bg-[#FAF8F2] disabled:opacity-35"
                      >
                        <Star className="w-3.5 h-3.5" fill={idx === 0 ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          replaceIdxRef.current = idx;
                          replaceInputRef.current?.click();
                        }}
                        title="Replace this photo"
                        className="p-1 rounded-md text-[#064E3B] hover:bg-[#FAF8F2]"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        title="Remove photo"
                        className="p-1 rounded-md text-[#991B1B] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4">
            <h3 className="text-base font-semibold text-[#25251F] border-b border-[#F1EDE3] pb-3.5">
              Stock &amp; Merchandising
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prod-stock" className="block text-xs font-medium text-[#25251F]">
                  Stock Quantity *
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm tabular-nums focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prod-status" className="block text-xs font-medium text-[#25251F]">
                  Product Status
                </label>
                <select
                  id="prod-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value === 'inactive' ? 'inactive' : 'active')
                  }
                  className="w-full h-11 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-sm focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                >
                  <option value="active">Active (Visible)</option>
                  <option value="inactive">Inactive (Hidden)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#25251F]">
                  Featured Product
                </span>
                <div className="grid grid-cols-2 p-1 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] gap-1">
                  <button
                    type="button"
                    onClick={() => setFeatured(true)}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                      featured
                        ? 'bg-[#064E3B] text-[#FFFFFF]'
                        : 'text-[#77766F] hover:text-[#25251F]'
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeatured(false)}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                      !featured
                        ? 'bg-[#FFFFFF] text-[#25251F] shadow-xs border border-[#E6E1D6]'
                        : 'text-[#77766F] hover:text-[#25251F]'
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#25251F]">
                  New Arrival
                </span>
                <div className="grid grid-cols-2 p-1 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] gap-1">
                  <button
                    type="button"
                    onClick={() => setIsNewArrival(true)}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                      isNewArrival
                        ? 'bg-[#064E3B] text-[#FFFFFF]'
                        : 'text-[#77766F] hover:text-[#25251F]'
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsNewArrival(false)}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                      !isNewArrival
                        ? 'bg-[#FFFFFF] text-[#25251F] shadow-xs border border-[#E6E1D6]'
                        : 'text-[#77766F] hover:text-[#25251F]'
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-3 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] text-[#25251F] text-xs font-medium hover:bg-[#FAF8F2] transition-colors"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving || isUploading}
              className="flex-1 sm:flex-none px-7 py-3 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold tracking-wide inline-flex items-center justify-center gap-2 border border-[#C6A15B]/45 transition-colors disabled:opacity-70 shadow-sm"
            >
              <Check className="w-4 h-4 text-[#C6A15B]" />
              {saving
                ? 'Saving Product...'
                : mode === 'create'
                ? 'Save Product'
                : 'Save Product Changes'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};
