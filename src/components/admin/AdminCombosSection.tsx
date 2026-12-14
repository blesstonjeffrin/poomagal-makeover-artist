import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Edit3,
  Eye,
  Gift,
  Layers,
  Percent,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {ComboDiscountType, ComboOffer, ComboProductEntry} from '../../types';
import {useStore} from '../../context/StoreContext';
import {ASSETS} from '../../data/siteData';
import {formatINR} from '../../hooks/usePageMeta';
import {
  calculateComboPricing,
  computeRawComboNumbers,
  getTodayISTYMD,
} from '../../utils/comboPricing';
import {isSupabaseConfigured} from '../../lib/supabase';
import {
  ImageOptimizationQueuePanel,
  useImageOptimizationQueue,
} from './ImageOptimizationQueue';

interface AdminCombosSectionProps {
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const PRESET_COMBO_IMAGES = [
  {label: 'Temple Gold Bangles', url: ASSETS.jewelleryTempleGoldBangles},
  {label: 'Jadau Kundan Haram', url: ASSETS.jewelleryKundanNecklace},
  {label: 'Bridal Choker Suite', url: ASSETS.jewelleryBridalChoker},
  {label: 'Full Muhurtham Set', url: ASSETS.jewelleryTrousseauSuite},
  {label: 'Victorian Polki Set', url: ASSETS.jewelleryVictorianPolki},
  {label: 'Bridal Hathphool Cuffs', url: ASSETS.jewelleryBridalHandpiece},
];

export const AdminCombosSection: React.FC<AdminCombosSectionProps> = ({
  onSuccess,
  onError,
}) => {
  const {
    products,
    combos,
    saveComboOffer,
    toggleComboStatus,
    deleteComboOffer,
    refreshCombos,
  } = useStore();

  useEffect(() => {
    if (isSupabaseConfigured) {
      void refreshCombos(true).catch((err) => {
        onError(
          err instanceof Error ? err.message : 'Unable to load combo offers.'
        );
      });
    }
  }, [refreshCombos, onError]);

  const todayIST = getTodayISTYMD();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'active' | 'inactive' | 'expired'
  >('all');

  // Form Modal state (Create / Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string>(ASSETS.jewelleryTempleGoldBangles);
  const [selectedItems, setSelectedItems] = useState<ComboProductEntry[]>([]);
  const [productPickerQuery, setProductPickerQuery] = useState('');
  const [discountType, setDiscountType] =
    useState<ComboDiscountType>('percentage');
  const [discountValue, setDiscountValue] = useState('15');
  const [startDate, setStartDate] = useState(todayIST);
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [stockQuantity, setStockQuantity] = useState('15');
  const [active, setActive] = useState(true);
  const [savingCombo, setSavingCombo] = useState(false);

  const comboImageQueue = useImageOptimizationQueue({
    onUploaded: (url) => {
      setImage(url);
      onSuccess(
        isSupabaseConfigured
          ? 'Optimized combo image uploaded to Supabase Storage.'
          : 'Optimized combo image uploaded.'
      );
    },
    onError,
  });
  const uploadingImage = comboImageQueue.hasUploading;
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingCombo, setDeletingCombo] = useState(false);

  // View & Delete Modals
  const [viewingCombo, setViewingCombo] = useState<ComboOffer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ComboOffer | null>(null);

  const openCreateModal = () => {
    const defaultPicks = products
      .filter((p) => p.status !== 'inactive' && p.inStock)
      .slice(0, 2)
      .map((p) => ({productId: p.id, quantity: 1}));
    comboImageQueue.clearQueue();
    setEditingId(null);
    setName('');
    setDescription('');
    setImage(ASSETS.jewelleryTempleGoldBangles);
    setSelectedItems(defaultPicks);
    setProductPickerQuery('');
    setDiscountType('percentage');
    setDiscountValue('15');
    setStartDate(todayIST);
    setExpiryDate('2027-12-31');
    setStockQuantity('15');
    setActive(true);
    setFormOpen(true);
  };

  const openEditModal = (combo: ComboOffer) => {
    comboImageQueue.clearQueue();
    setEditingId(combo.id);
    setName(combo.name);
    setDescription(combo.description);
    setImage(combo.image);
    setSelectedItems(combo.items.map((i) => ({...i})));
    setProductPickerQuery('');
    setDiscountType(combo.discountType);
    setDiscountValue(String(combo.discountValue));
    setStartDate(combo.startDate);
    setExpiryDate(combo.expiryDate);
    setStockQuantity(String(combo.stockQuantity ?? 15));
    setActive(combo.active);
    setFormOpen(true);
  };

  const pickerProducts = useMemo(() => {
    const q = productPickerQuery.trim().toLowerCase();
    return products.filter(
      (p) =>
        p.status !== 'inactive' &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.sku ?? '').toLowerCase().includes(q))
    );
  }, [products, productPickerQuery]);

  const livePreviewPricing = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    let individualTotal = 0;
    const resolved = selectedItems
      .map((entry) => {
        const prod = byId.get(entry.productId);
        if (!prod) return null;
        const qty = Math.max(1, Math.floor(entry.quantity || 1));
        individualTotal += prod.price * qty;
        return {prod, qty};
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const calc = computeRawComboNumbers(
      individualTotal,
      discountType,
      Number(discountValue) || 0
    );
    return {
      resolved,
      individualTotal,
      ...calc,
    };
  }, [products, selectedItems, discountType, discountValue]);

  const handleToggleSelectProduct = (productId: string) => {
    setSelectedItems((prev) => {
      const exists = prev.some((i) => i.productId === productId);
      if (exists) {
        return prev.filter((i) => i.productId !== productId);
      }
      return [...prev, {productId, quantity: 1}];
    });
  };

  const handleItemQtyChange = (productId: string, qtyRaw: number) => {
    const qty = Math.max(1, Math.min(20, Math.floor(qtyRaw || 1)));
    setSelectedItems((prev) =>
      prev.map((i) => (i.productId === productId ? {...i, quantity: qty} : i))
    );
  };

  const handleUploadComboImage = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    comboImageQueue.clearQueue();
    comboImageQueue.enqueueFiles(files, {maxFiles: 1});
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();

    if (name.trim().length < 3) {
      onError('Combo name must be at least 3 characters.');
      return;
    }
    if (selectedItems.length < 2) {
      onError('Please select at least 2 existing jewellery products for a combo offer.');
      return;
    }
    const rawDisc = Number(discountValue);
    if (!Number.isFinite(rawDisc) || rawDisc <= 0) {
      onError('Discount value must be greater than 0.');
      return;
    }
    if (discountType === 'percentage' && rawDisc > 90) {
      onError('Percentage discount cannot exceed 90%.');
      return;
    }
    if (
      discountType === 'fixed' &&
      rawDisc >= livePreviewPricing.individualTotal
    ) {
      onError('Fixed discount must be less than the combined individual total.');
      return;
    }
    if (!startDate || !expiryDate) {
      onError('Please provide both start date and expiry date.');
      return;
    }
    if (startDate > expiryDate) {
      onError('Start date cannot be later than expiry date.');
      return;
    }
    if (comboImageQueue.hasOptimizing) {
      onError('Please wait for combo image optimization to finish before saving.');
      return;
    }

    const parsedStock = Math.max(0, Math.floor(Number(stockQuantity) || 0));

    setSavingCombo(true);
    try {
      let resolvedImageUrl = image.trim();
      if (comboImageQueue.readyCount > 0) {
        const batch = await comboImageQueue.uploadAllReady();
        if (batch.failedCount > 0) {
          throw new Error('Combo image upload failed. Please check the optimization queue.');
        }
        if (batch.uploadedUrls[0]) {
          resolvedImageUrl = batch.uploadedUrls[0];
          setImage(resolvedImageUrl);
        }
      }

      const nowIso = new Date().toISOString();
      const nextCombo: ComboOffer = {
        id:
          editingId ??
          `combo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        description:
          description.trim() ||
          `Curated ${selectedItems.length}-piece jewellery bundle at special savings.`,
        image:
          resolvedImageUrl ||
          livePreviewPricing.resolved[0]?.prod.image ||
          ASSETS.jewelleryTempleGoldBangles,
        items: selectedItems,
        discountType,
        discountValue: rawDisc,
        startDate,
        expiryDate,
        stockQuantity: parsedStock,
        active,
        isSample: !isSupabaseConfigured,
        createdAt:
          editingId
            ? combos.find((c) => c.id === editingId)?.createdAt ?? nowIso
            : nowIso,
        updatedAt: nowIso,
      };

      const saved = await saveComboOffer(nextCombo);
      comboImageQueue.clearQueue();
      setFormOpen(false);
      onSuccess(
        editingId
          ? `Updated combo offer "${saved.name}".`
          : `Created combo offer "${saved.name}" (Final Price ${formatINR(
              livePreviewPricing.finalPrice
            )}).`
      );
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Unable to save combo offer.'
      );
    } finally {
      setSavingCombo(false);
    }
  };

  const comboSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combos
      .map((combo) => ({
        combo,
        pricing: calculateComboPricing(combo, products, todayIST),
      }))
      .filter(({combo, pricing}) => {
        if (q && !combo.name.toLowerCase().includes(q)) return false;
        if (statusFilter === 'active' && pricing.statusLabel !== 'Active') {
          return false;
        }
        if (statusFilter === 'inactive' && combo.active) return false;
        if (statusFilter === 'expired' && !pricing.isExpired) return false;
        return true;
      });
  }, [combos, products, todayIST, search, statusFilter]);

  const activeCount = combos.filter(
    (c) => calculateComboPricing(c, products, todayIST).isPurchasable
  ).length;
  const expiredOrInactiveCount = combos.length - activeCount;

  return (
    <div className="space-y-6 animate-admin-in">
      {/* Header & Overview Strip */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] uppercase tracking-wider">
              <Gift className="w-4 h-4 text-[#C6A15B]" />
              Combo Offers Management
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#10B981]/30 text-[10px] font-semibold">
              {isSupabaseConfigured
                ? 'Supabase Live Combo Store · RLS Protected'
                : 'Local Fallback Combo Store'}
            </span>
          </div>
          <p className="text-xs text-[#77766F]">
            Bundle existing catalogue jewellery with percentage or fixed discounts, schedule start &amp; expiry dates, and control customer visibility.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-2 transition-colors shrink-0 self-start md:self-auto"
        >
          <Plus className="w-4 h-4 text-[#C6A15B]" />
          Create Combo
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 space-y-1">
          <p className="text-xs text-[#77766F] font-medium">Total Combo Offers</p>
          <p className="text-3xl font-semibold text-[#25251F] tabular-nums">
            {combos.length}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 space-y-1">
          <p className="text-xs text-[#77766F] font-medium">
            Active &amp; Live on Storefront
          </p>
          <p className="text-3xl font-semibold text-[#064E3B] tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 space-y-1">
          <p className="text-xs text-[#77766F] font-medium">
            Inactive / Expired / Scheduled
          </p>
          <p className="text-3xl font-semibold text-[#77766F] tabular-nums">
            {expiredOrInactiveCount}
          </p>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-4 flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#77766F] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search combo offers by name..."
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as typeof statusFilter)
          }
          aria-label="Filter combos by status"
          className="h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active &amp; Live</option>
          <option value="inactive">Deactivated</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {/* Manage Existing Combos Table */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                <th className="py-3.5 px-4">Combo Name</th>
                <th className="py-3.5 px-4">Included Products</th>
                <th className="py-3.5 px-4">Individual Total</th>
                <th className="py-3.5 px-4">Discount</th>
                <th className="py-3.5 px-4">Final Price</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Start Date</th>
                <th className="py-3.5 px-4">Expiry Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EDE3]">
              {comboSummaries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#77766F]">
                    No combo offers found. Click &ldquo;Create Combo&rdquo; to build a bundle.
                  </td>
                </tr>
              ) : (
                comboSummaries.map(({combo, pricing}) => (
                  <tr
                    key={combo.id}
                    className="hover:bg-[#FAF8F2]/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <img
                          src={combo.image || pricing.resolvedItems[0]?.image}
                          alt={combo.name}
                          className="w-11 h-11 rounded-lg object-contain bg-[#FAF8F2] border border-[#E6E1D6] p-1 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#25251F] truncate max-w-[190px]">
                            {combo.name}
                          </p>
                          <p className="text-[10px] text-[#77766F] tabular-nums">
                            Stock: {combo.stockQuantity ?? 15} sets
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <p className="font-medium text-[#064E3B]">
                        {pricing.totalPieceCount} pieces
                      </p>
                      <p className="text-[11px] text-[#77766F] truncate">
                        {pricing.resolvedItems.map((i) => i.name).join(', ')}
                      </p>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#77766F] line-through whitespace-nowrap">
                      {formatINR(pricing.individualTotal)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-[#F1EDE3] text-[#064E3B] text-[10px] font-semibold">
                        {pricing.discountBadgeLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-[#064E3B] whitespace-nowrap">
                      {formatINR(pricing.finalPrice)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          pricing.statusLabel === 'Active'
                            ? 'bg-[#ECFDF5] text-[#065F46]'
                            : pricing.statusLabel === 'Scheduled'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : pricing.statusLabel === 'Expired' ||
                              pricing.statusLabel === 'Out of Stock'
                            ? 'bg-[#FEF2F2] text-[#991B1B]'
                            : 'bg-[#F1EDE3] text-[#77766F]'
                        }`}
                      >
                        {pricing.statusLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap text-[#77766F]">
                      {combo.startDate}
                    </td>
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap text-[#77766F]">
                      {combo.expiryDate}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingCombo(combo)}
                          title="View Combo"
                          className="p-1.5 rounded-lg border border-[#E6E1D6] text-[#25251F] hover:border-[#C6A15B] hover:bg-[#FAF8F2]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(combo)}
                          title="Edit Combo"
                          className="p-1.5 rounded-lg border border-[#E6E1D6] text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FFFFFF]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === combo.id}
                          onClick={async () => {
                            setTogglingId(combo.id);
                            try {
                              await toggleComboStatus(combo.id);
                              onSuccess(
                                combo.active
                                  ? `Deactivated combo "${combo.name}". Hidden from customers.`
                                  : `Activated combo "${combo.name}".`
                              );
                            } catch (err) {
                              onError(
                                err instanceof Error
                                  ? err.message
                                  : 'Unable to update combo status.'
                              );
                            } finally {
                              setTogglingId(null);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-colors disabled:opacity-50 ${
                            combo.active
                              ? 'border-[#C6A15B] bg-[#FAF8F2] text-[#064E3B] hover:bg-[#F1EDE3]'
                              : 'border-[#064E3B] bg-[#064E3B] text-[#FFFFFF]'
                          }`}
                        >
                          {togglingId === combo.id
                            ? 'Updating...'
                            : combo.active
                            ? 'Deactivate'
                            : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(combo)}
                          title="Delete Combo"
                          className="p-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#991B1B] hover:text-[#FFFFFF]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Combo Offer Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#022C22]/70 backdrop-blur-xs overflow-y-auto p-4 sm:p-6"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSubmitForm}
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl mx-auto bg-[#FAF8F2] rounded-2xl border border-[#C6A15B]/75 shadow-2xl p-5 sm:p-7 space-y-6 animate-admin-in text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E6E1D6] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-[#064E3B]">
                  {editingId ? 'Edit Combo Offer' : 'Create New Combo Offer'}
                </p>
                <h2 className="text-xl font-semibold text-[#25251F]">
                  {editingId ? name : 'Bundle Existing Jewellery & Configure Savings'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close combo form"
                className="w-9 h-9 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] inline-flex items-center justify-center text-[#77766F] hover:text-[#25251F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Info + Schedule + Pricing */}
              <div className="lg:col-span-6 space-y-5">
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-[#064E3B] border-b border-[#F1EDE3] pb-2">
                    1. Combo Details &amp; Cover Image
                  </h3>

                  <div className="space-y-1.5">
                    <label htmlFor="cmb-name" className="block font-medium">
                      Combo Name *
                    </label>
                    <input
                      id="cmb-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Royal Bridal Jewellery Combo"
                      className="w-full h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cmb-desc" className="block font-medium">
                      Combo Description
                    </label>
                    <textarea
                      id="cmb-desc"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe the coordinated pieces and occasion..."
                      className="w-full p-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label htmlFor="cmb-img" className="font-medium">
                        Combo Image
                      </label>
                      <label className="text-[#064E3B] font-semibold cursor-pointer inline-flex items-center gap-1 hover:underline">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingImage
                          ? 'Uploading...'
                          : comboImageQueue.hasOptimizing
                          ? 'Optimizing...'
                          : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          disabled={uploadingImage}
                          onChange={(e) => {
                            handleUploadComboImage(e.target.files);
                            e.target.value = '';
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    <ImageOptimizationQueuePanel
                      compact
                      items={comboImageQueue.items}
                      readyCount={comboImageQueue.readyCount}
                      hasUploading={uploadingImage}
                      onUploadOne={(id) => {
                        void comboImageQueue.uploadItemById(id);
                      }}
                      onUploadAll={() => {
                        void comboImageQueue.uploadAllReady();
                      }}
                      onRemove={comboImageQueue.removeItem}
                      onClearAll={comboImageQueue.clearQueue}
                    />

                    <div className="flex items-center gap-3">
                      <img
                        src={image}
                        alt="Combo preview"
                        className="w-16 h-16 rounded-lg object-contain bg-[#FAF8F2] border border-[#E6E1D6] p-1 shrink-0"
                      />
                      <select
                        id="cmb-img"
                        value={
                          PRESET_COMBO_IMAGES.some((p) => p.url === image)
                            ? image
                            : 'custom'
                        }
                        onChange={(e) => {
                          if (e.target.value !== 'custom') setImage(e.target.value);
                        }}
                        className="flex-1 h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
                      >
                        {PRESET_COMBO_IMAGES.map((p) => (
                          <option key={p.url} value={p.url}>
                            Showroom Preset: {p.label}
                          </option>
                        ))}
                        {!PRESET_COMBO_IMAGES.some((p) => p.url === image) && (
                          <option value="custom">Uploaded / Custom Image</option>
                        )}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-[#064E3B] border-b border-[#F1EDE3] pb-2 flex items-center gap-1.5">
                    <Percent className="w-4 h-4 text-[#C6A15B]" />
                    2. Discount &amp; Schedule Rules
                  </h3>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="cmb-disc-type" className="block font-medium">
                        Discount Type
                      </label>
                      <select
                        id="cmb-disc-type"
                        value={discountType}
                        onChange={(e) =>
                          setDiscountType(
                            e.target.value === 'fixed' ? 'fixed' : 'percentage'
                          )
                        }
                        className="w-full h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed Discount (₹)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="cmb-disc-val" className="block font-medium">
                        {discountType === 'percentage'
                          ? 'Discount (%)'
                          : 'Discount Amount (₹)'}
                      </label>
                      <input
                        id="cmb-disc-val"
                        type="number"
                        min={1}
                        max={
                          discountType === 'percentage'
                            ? 90
                            : Math.max(1, livePreviewPricing.individualTotal - 1)
                        }
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] tabular-nums font-semibold"
                      />
                    </div>
                  </div>

                  {/* Live Automatic Price Calculation Box */}
                  <div className="rounded-xl bg-[#064E3B] text-[#FFFFFF] p-4 space-y-2 border border-[#C6A15B]/60">
                    <p className="text-[10px] tracking-wider uppercase text-[#C6A15B] font-semibold inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      Live Price Calculation Preview
                    </p>
                    <div className="flex justify-between text-xs text-[#FAF8F2]/80">
                      <span>Combined Individual Price ({livePreviewPricing.resolved.reduce((s, r) => s + r.qty, 0)} pieces)</span>
                      <span className="tabular-nums font-medium">
                        {formatINR(livePreviewPricing.individualTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-[#C6A15B]">
                      <span>Combo Discount ({livePreviewPricing.discountBadgeLabel})</span>
                      <span className="tabular-nums font-medium">
                        −{formatINR(livePreviewPricing.discountAmount)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#FFFFFF]/20 flex justify-between items-baseline">
                      <span className="text-xs font-semibold">Final Combo Price</span>
                      <span className="text-xl font-bold tabular-nums">
                        {formatINR(livePreviewPricing.finalPrice)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <label className="space-y-1 block">
                      <span className="font-medium flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#C6A15B]" /> Start Date
                      </span>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="font-medium flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#C6A15B]" /> Expiry Date
                      </span>
                      <input
                        type="date"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
                      />
                    </label>
                    <label className="space-y-1 block col-span-2 sm:col-span-1">
                      <span className="font-medium">Combo Stock Limit</span>
                      <input
                        type="number"
                        min={0}
                        value={stockQuantity}
                        onChange={(e) => setStockQuantity(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] tabular-nums"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                      className="w-4 h-4 accent-[#064E3B]"
                    />
                    <span className="font-medium text-[#25251F]">
                      Offer Active (Display on customer website within scheduled dates)
                    </span>
                  </label>
                </div>
              </div>

              {/* Right Select Products from Existing Catalogue */}
              <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#F1EDE3] pb-2">
                  <h3 className="text-sm font-semibold text-[#064E3B] inline-flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#C6A15B]" />
                    3. Select Jewellery Products ({selectedItems.length} selected)
                  </h3>
                </div>

                {/* Selected Items List with Quantities */}
                {livePreviewPricing.resolved.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                      Included in Combo
                    </p>
                    <ul className="divide-y divide-[#F1EDE3] border border-[#E6E1D6] rounded-lg bg-[#FAF8F2]">
                      {livePreviewPricing.resolved.map(({prod, qty}) => (
                        <li
                          key={prod.id}
                          className="p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={prod.image}
                              alt={prod.name}
                              className="w-9 h-9 rounded-md object-contain bg-[#FFFFFF] border border-[#E6E1D6] p-0.5 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-[#25251F] truncate">
                                {prod.name}
                              </p>
                              <p className="text-[10px] text-[#064E3B] tabular-nums">
                                {formatINR(prod.price)} × {qty} ={' '}
                                <strong>{formatINR(prod.price * qty)}</strong>
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <input
                              type="number"
                              min={1}
                              max={20}
                              aria-label={`Quantity for ${prod.name}`}
                              value={qty}
                              onChange={(e) =>
                                handleItemQtyChange(prod.id, Number(e.target.value))
                              }
                              className="w-14 h-8 px-2 rounded-md bg-[#FFFFFF] border border-[#E6E1D6] text-center tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => handleToggleSelectProduct(prod.id)}
                              className="p-1.5 rounded-md text-[#991B1B] hover:bg-[#FEF2F2]"
                              title="Remove from combo"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Product Catalogue Picker */}
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={productPickerQuery}
                      onChange={(e) => setProductPickerQuery(e.target.value)}
                      placeholder="Filter existing ornaments to add to combo..."
                      className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
                    />
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F1EDE3] border border-[#E6E1D6] rounded-lg">
                    {pickerProducts.map((prod) => {
                      const picked = selectedItems.some(
                        (s) => s.productId === prod.id
                      );
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => handleToggleSelectProduct(prod.id)}
                          className={`w-full text-left p-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                            picked ? 'bg-[#ECFDF5]' : 'hover:bg-[#FAF8F2]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={prod.image}
                              alt={prod.name}
                              className="w-9 h-9 rounded-md object-contain bg-[#FFFFFF] border border-[#E6E1D6] p-0.5 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-[#25251F] truncate">
                                {prod.name}
                              </p>
                              <p className="text-[10px] text-[#77766F] tabular-nums">
                                {prod.category} · {formatINR(prod.price)}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-md text-[10px] font-semibold shrink-0 ${
                              picked
                                ? 'bg-[#064E3B] text-[#FFFFFF]'
                                : 'border border-[#E6E1D6] bg-[#FFFFFF] text-[#064E3B]'
                            }`}
                          >
                            {picked ? 'Selected ✓' : '+ Add'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6E1D6]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2.5 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] font-medium text-[#25251F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCombo || uploadingImage}
                className="px-6 py-2.5 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4 text-[#C6A15B]" />
                {savingCombo
                  ? 'Saving Combo...'
                  : editingId
                  ? 'Save Combo Changes'
                  : 'Save & Publish Combo Offer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Combo Details Modal */}
      {viewingCombo && (
        <div
          className="fixed inset-0 z-50 bg-[#022C22]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingCombo(null)}
        >
          {(() => {
            const vp = calculateComboPricing(viewingCombo, products, todayIST);
            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-lg w-full bg-[#FFFFFF] rounded-2xl border border-[#C6A15B] p-6 space-y-4 shadow-2xl text-xs animate-admin-in"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#F1EDE3] pb-3">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#064E3B]">
                      Combo Offer Preview · {vp.statusLabel}
                    </span>
                    <h3 className="text-lg font-semibold text-[#25251F] mt-0.5">
                      {viewingCombo.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingCombo(null)}
                    className="p-1 text-[#77766F] hover:text-[#25251F]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-[#77766F] leading-relaxed">
                  {viewingCombo.description}
                </p>

                <div className="rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] p-3.5 space-y-2">
                  <p className="font-semibold text-[#064E3B]">
                    Included Products ({vp.totalPieceCount})
                  </p>
                  <ul className="space-y-1.5">
                    {vp.resolvedItems.map((i) => (
                      <li key={i.productId} className="flex justify-between">
                        <span>
                          • {i.name} ×{i.quantity}
                        </span>
                        <span className="tabular-nums">
                          {formatINR(i.price * i.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex justify-between items-center p-3.5 rounded-xl bg-[#064E3B] text-[#FFFFFF]">
                  <div>
                    <p className="text-[10px] text-[#C6A15B]">
                      Individual Total: <span className="line-through">{formatINR(vp.individualTotal)}</span>
                    </p>
                    <p className="text-lg font-semibold tabular-nums">
                      Combo Price: {formatINR(vp.finalPrice)}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#C6A15B] text-[#022C22] font-bold">
                    Save {formatINR(vp.discountAmount)}
                  </span>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#022C22]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[#FFFFFF] rounded-2xl border border-[#C6A15B]/70 p-6 space-y-4 shadow-2xl text-xs animate-admin-in"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#991B1B] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-[#25251F]">
                  Delete &ldquo;{deleteTarget.name}&rdquo;?
                </h3>
                <p className="text-[#77766F] leading-relaxed">
                  This removes the combo offer from your storefront immediately. Individual jewellery products inside the combo remain unaffected.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E6E1D6] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCombo}
                onClick={async () => {
                  if (!deleteTarget) return;
                  setDeletingCombo(true);
                  try {
                    const delName = deleteTarget.name;
                    await deleteComboOffer(deleteTarget.id);
                    setDeleteTarget(null);
                    onSuccess(`Deleted combo offer "${delName}".`);
                  } catch (err) {
                    onError(
                      err instanceof Error
                        ? err.message
                        : 'Unable to delete combo offer.'
                    );
                  } finally {
                    setDeletingCombo(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-[#FFFFFF] font-semibold disabled:opacity-60"
              >
                {deletingCombo ? 'Deleting...' : 'Yes, Delete Combo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
