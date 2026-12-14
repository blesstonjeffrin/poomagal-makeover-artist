import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Boxes,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  FileDown,
  FlaskConical,
  FolderKanban,
  Gem,
  Gift,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type {
  AnalyticsDatePreset,
  CategoryRecord,
  OrderOverviewCounts,
  ProductItem,
  ProductUpdateLog,
  SalesAnalyticsResponse,
} from '../../types';
import {useStore} from '../../context/StoreContext';
import {formatINR, usePageMeta} from '../../hooks/usePageMeta';
import {AdminProductForm} from '../../components/admin/AdminProductForm';
import {BrandLogo} from '../../components/BrandLogo';
import {AdminOrdersSection} from '../../components/admin/AdminOrdersSection';
import {AdminCombosSection} from '../../components/admin/AdminCombosSection';
import {AdminSalesSection} from '../../components/admin/AdminSalesSection';
import {AdminReceiptsReportsPanel} from '../../components/admin/AdminReceiptsReportsPanel';
import {AdminCustomersSection} from '../../components/admin/AdminCustomersSection';
import {
  AdminSettingsSection,
  type AdminSettingsTab,
} from '../../components/admin/AdminSettingsSection';
import {isSupabaseConfigured} from '../../lib/supabase';
import {
  signOutUser,
  verifyCurrentSupabaseAdmin,
} from '../../services/authService';
import {
  adminDeleteProduct,
  adminUpdateProduct,
  fetchProducts,
} from '../../services/productService';
import {
  adminCreateCategory,
  adminDeleteCategory,
  adminUpdateCategory,
  fetchCategories,
} from '../../services/categoryService';
import {adminListOrdersSupabase} from '../../services/orderService';
import {adminGetAnalyticsSupabase} from '../../services/adminService';
import {
  adminAdjustProductStock,
  adminFetchInventoryLogs,
} from '../../services/inventoryService';
import {
  InteractiveBarChart,
  PaymentMethodChart,
  ProductPerformanceChart,
} from '../../components/admin/AdminCharts';

type AdminSection =
  | 'dashboard'
  | 'add-product'
  | 'manage-products'
  | 'manage-categories'
  | 'inventory'
  | 'combos'
  | 'orders'
  | 'customers'
  | 'sales'
  | 'reports'
  | 'settings';

interface DashboardStats {
  totalProducts: number;
  activeProducts: number;
  inactiveProducts: number;
  outOfStockProducts: number;
  discountedProducts: number;
  totalCategories: number;
}

const DASHBOARD_DATE_FILTERS: {id: AnalyticsDatePreset; label: string}[] = [
  {id: 'today', label: 'Today'},
  {id: 'last7', label: '7 Days'},
  {id: 'last30', label: '30 Days'},
  {id: 'thisMonth', label: 'This Month'},
  {id: 'last12Months', label: 'Last 12 Months'},
  {id: 'custom', label: 'Custom Range'},
];

const NAV_GROUPS: {
  group: string;
  items: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{className?: string}>;
  }[];
}[] = [
  {
    group: 'OVERVIEW',
    items: [{id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard}],
  },
  {
    group: 'PRODUCT MANAGEMENT',
    items: [
      {id: 'add-product', label: 'Add Product', icon: PlusCircle},
      {id: 'manage-products', label: 'Manage Products', icon: Package},
      {id: 'manage-categories', label: 'Categories', icon: FolderKanban},
      {id: 'inventory', label: 'Inventory', icon: Boxes},
      {id: 'combos', label: 'Combo Offers', icon: Gift},
    ],
  },
  {
    group: 'BUSINESS MANAGEMENT',
    items: [
      {id: 'orders', label: 'Orders', icon: ShoppingBag},
      {id: 'customers', label: 'Customers', icon: Users},
      {id: 'sales', label: 'Sales & Revenue', icon: TrendingUp},
      {id: 'reports', label: 'Download Reports', icon: FileDown},
    ],
  },
  {
    group: 'ACCOUNT',
    items: [{id: 'settings', label: 'Settings', icon: Settings}],
  },
];

function getTodayDisplayIST(): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

export const AdminDashboardPage: React.FC = () => {
  usePageMeta(
    'Admin Dashboard | VILVAH BRIDAL JEWELLERY | SALEM',
    'Enterprise management console for VILVAH BRIDAL JEWELLERY | SALEM.'
  );

  const {pathname} = useLocation();
  const navigate = useNavigate();
  const {refreshCatalog} = useStore();

  const deriveSettingsTabFromPath = (path: string): AdminSettingsTab => {
    if (path === '/admin/settings/security') return 'security';
    if (path === '/admin/settings/account') return 'account';
    return 'profile';
  };

  const [section, setSection] = useState<AdminSection>(() =>
    pathname.startsWith('/admin/settings') ? 'settings' : 'dashboard'
  );
  const [settingsTab, setSettingsTab] = useState<AdminSettingsTab>(() =>
    deriveSettingsTabFromPath(pathname)
  );

  useEffect(() => {
    if (pathname.startsWith('/admin/settings')) {
      setSection('settings');
      setSettingsTab(deriveSettingsTabFromPath(pathname));
    }
  }, [pathname]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  const [stats, setStats] = useState<DashboardStats>({
    totalProducts: 0,
    activeProducts: 0,
    inactiveProducts: 0,
    outOfStockProducts: 0,
    discountedProducts: 0,
    totalCategories: 0,
  });
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [recentUpdates, setRecentUpdates] = useState<ProductUpdateLog[]>([]);
  const [orderOverview, setOrderOverview] = useState<OrderOverviewCounts>({
    totalOrders: 0,
    newOrders: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    shippedOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0,
    returnedOrders: 0,
  });

  // Dashboard Home analytics state
  const [dashPreset, setDashPreset] =
    useState<AnalyticsDatePreset>('last12Months');
  const [dashCustomStart, setDashCustomStart] = useState('');
  const [dashCustomEnd, setDashCustomEnd] = useState('');
  const [dashAppliedCustom, setDashAppliedCustom] = useState<{
    startDate: string;
    endDate: string;
  } | null>(null);
  const [dashAnalytics, setDashAnalytics] =
    useState<SalesAnalyticsResponse | null>(null);
  const [dashChartLoading, setDashChartLoading] = useState(false);
  const [dashGranularity, setDashGranularity] = useState<
    'daily' | 'monthly' | 'yearly'
  >('monthly');
  const [hasDemoData, setHasDemoData] = useState(false);
  const [dashDemoMode, setDashDemoMode] = useState(false);
  const [reportsDemoInitial, setReportsDemoInitial] = useState(false);

  // Topbar UI state
  const [topSearch, setTopSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Manage Products filters, pagination & modals
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'active' | 'inactive'
  >('all');
  const [prodPage, setProdPage] = useState(1);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Manage Categories state
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');

  // Inventory search, filter & inline drafts
  const [invSearch, setInvSearch] = useState('');
  const [invFilter, setInvFilter] = useState<'all' | 'out' | 'low' | 'in'>(
    'all'
  );
  const [invDrafts, setInvDrafts] = useState<
    Record<
      string,
      {
        stockQuantity: string;
        originalPrice: string;
        discountPercent: string;
        status: 'active' | 'inactive';
      }
    >
  >({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);

  const showSuccess = useCallback((text: string) => {
    setBanner({type: 'success', text});
  }, []);

  const showError = useCallback((text: string) => {
    setBanner({type: 'error', text});
  }, []);

  const handleUnauthorized = useCallback(() => {
    navigate('/admin', {replace: true});
  }, [navigate]);

  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 4500);
    return () => window.clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchDashboard = useCallback(async () => {
    try {
      if (isSupabaseConfigured) {
        const isAdmin = await verifyCurrentSupabaseAdmin();
        if (!isAdmin) {
          navigate('/admin', {replace: true});
          return;
        }
        const [sbProducts, sbCats, sbOrdRes, invLogs] = await Promise.all([
          fetchProducts(true),
          fetchCategories(true),
          adminListOrdersSupabase({page: 1, limit: 1}),
          adminFetchInventoryLogs(10),
        ]);

        setAuthorized(true);
        setProducts(sbProducts);
        setCategories(sbCats);
        setOrderOverview(sbOrdRes.overview);
        setStats({
          totalProducts: sbProducts.length,
          activeProducts: sbProducts.filter((p) => p.status !== 'inactive').length,
          inactiveProducts: sbProducts.filter((p) => p.status === 'inactive').length,
          outOfStockProducts: sbProducts.filter((p) => !p.inStock).length,
          discountedProducts: sbProducts.filter((p) => (p.discountPercent ?? 0) > 0)
            .length,
          totalCategories: sbCats.length,
        });
        const nextDrafts: typeof invDrafts = {};
        for (const p of sbProducts) {
          nextDrafts[p.id] = {
            stockQuantity: String(p.stockQuantity ?? 0),
            originalPrice: String(
              p.originalPrice && p.originalPrice > 0 ? p.originalPrice : p.price
            ),
            discountPercent: String(p.discountPercent ?? 0),
            status: p.status === 'inactive' ? 'inactive' : 'active',
          };
        }
        setInvDrafts(nextDrafts);
        setRecentUpdates(
          invLogs.map((l) => ({
            id: l.id,
            action: 'stock',
            title: l.change_type.replace('_', ' '),
            details: `${l.previous_quantity} -> ${l.new_quantity} (${l.notes || 'Adjustment'})`,
            timestamp: l.created_at,
          }))
        );
        return;
      }

      const [dashRes, ordRes, demoRes] = await Promise.all([
        fetch('/api/admin/dashboard', {cache: 'no-store'}),
        fetch('/api/admin/orders?page=1&limit=1', {cache: 'no-store'}),
        fetch('/api/admin/demo-sales/status', {cache: 'no-store'}),
      ]);

      if (dashRes.status === 401) {
        navigate('/admin', {replace: true});
        return;
      }
      const data = (await dashRes.json()) as {
        ok?: boolean;
        stats?: DashboardStats;
        products?: ProductItem[];
        categories?: CategoryRecord[];
        recentUpdates?: ProductUpdateLog[];
      };
      if (!dashRes.ok || !data.ok) {
        navigate('/admin', {replace: true});
        return;
      }

      setAuthorized(true);
      if (data.stats) setStats(data.stats);
      if (data.products) {
        setProducts(data.products);
        const nextDrafts: typeof invDrafts = {};
        for (const p of data.products) {
          nextDrafts[p.id] = {
            stockQuantity: String(p.stockQuantity ?? (p.inStock ? 18 : 0)),
            originalPrice: String(
              p.originalPrice && p.originalPrice > 0
                ? p.originalPrice
                : p.price
            ),
            discountPercent: String(p.discountPercent ?? 0),
            status: p.status === 'inactive' ? 'inactive' : 'active',
          };
        }
        setInvDrafts(nextDrafts);
      }
      if (data.categories) setCategories(data.categories);
      if (data.recentUpdates) setRecentUpdates(data.recentUpdates);

      if (ordRes.ok) {
        const ordData = (await ordRes.json()) as {
          ok?: boolean;
          overview?: OrderOverviewCounts;
        };
        if (ordData.ok && ordData.overview) {
          setOrderOverview(ordData.overview);
        }
      }

      if (demoRes.ok) {
        const demoData = (await demoRes.json()) as {hasDemoData?: boolean};
        setHasDemoData(Boolean(demoData.hasDemoData));
      }
    } catch {
      navigate('/admin', {replace: true});
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const fetchDashAnalytics = useCallback(async () => {
    if (!authorized) return;
    if (dashPreset === 'custom' && !dashAppliedCustom) return;
    setDashChartLoading(true);
    try {
      if (isSupabaseConfigured && !dashDemoMode) {
        const sbAnalytics = await adminGetAnalyticsSupabase(
          dashPreset,
          dashPreset === 'custom' && dashAppliedCustom
            ? dashAppliedCustom.startDate
            : undefined,
          dashPreset === 'custom' && dashAppliedCustom
            ? dashAppliedCustom.endDate
            : undefined
        );
        setDashAnalytics(sbAnalytics);
        return;
      }

      const params = new URLSearchParams();
      params.set('preset', dashPreset);
      if (dashPreset === 'custom' && dashAppliedCustom) {
        params.set('startDate', dashAppliedCustom.startDate);
        params.set('endDate', dashAppliedCustom.endDate);
      }
      if (dashDemoMode) params.set('demo', 'true');

      const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
        cache: 'no-store',
      });
      if (res.status === 401) {
        navigate('/admin', {replace: true});
        return;
      }
      const data = (await res.json()) as SalesAnalyticsResponse & {ok?: boolean};
      if (res.ok && data.ok) {
        setDashAnalytics(data);
      }
    } catch {
      // Non-blocking overview load
    } finally {
      setDashChartLoading(false);
    }
  }, [
    authorized,
    dashPreset,
    dashAppliedCustom,
    dashDemoMode,
    navigate,
  ]);

  useEffect(() => {
    if (authorized && section === 'dashboard') {
      void fetchDashAnalytics();
    }
  }, [authorized, section, fetchDashAnalytics]);

  const handleLogout = async () => {
    try {
      if (isSupabaseConfigured) {
        await signOutUser();
      } else {
        await fetch('/api/admin/logout', {method: 'POST'});
      }
    } finally {
      navigate('/admin', {replace: true});
    }
  };

  const handleMutationSuccess = async (message: string) => {
    await fetchDashboard();
    await refreshCatalog();
    showSuccess(message);
  };

  const handleToggleProductStatus = async (product: ProductItem) => {
    const nextStatus = product.status === 'inactive' ? 'active' : 'inactive';
    try {
      if (isSupabaseConfigured) {
        await adminUpdateProduct(product.id, {status: nextStatus});
      } else {
        const res = await fetch(`/api/admin/products/${product.id}`, {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({status: nextStatus}),
        });
        if (res.status === 401) {
          navigate('/admin', {replace: true});
          return;
        }
        const data = (await res.json()) as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Unable to update product status.');
        }
      }
      await handleMutationSuccess(
        `"${product.name}" is now ${nextStatus === 'active' ? 'Active' : 'Inactive'}.`
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      let name = deleteTarget.name;
      if (isSupabaseConfigured) {
        await adminDeleteProduct(deleteTarget.id);
      } else {
        const res = await fetch(`/api/admin/products/${deleteTarget.id}`, {
          method: 'DELETE',
        });
        if (res.status === 401) {
          navigate('/admin', {replace: true});
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          deletedName?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Failed to delete product.');
        }
        name = data.deletedName ?? deleteTarget.name;
      }
      setDeleteTarget(null);
      await handleMutationSuccess(`Deleted "${name}".`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newCatName.trim().length < 2) {
      showError('Category name must be at least 2 characters.');
      return;
    }
    try {
      if (isSupabaseConfigured) {
        await adminCreateCategory({
          name: newCatName.trim(),
          description: newCatDesc.trim(),
        });
      } else {
        const res = await fetch('/api/admin/categories', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            name: newCatName.trim(),
            description: newCatDesc.trim(),
          }),
        });
        const data = (await res.json()) as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Failed to create category.');
        }
      }
      setNewCatName('');
      setNewCatDesc('');
      await handleMutationSuccess('Category created successfully.');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Category creation failed.');
    }
  };

  const handleSaveCategory = async (catId: string) => {
    try {
      if (isSupabaseConfigured) {
        await adminUpdateCategory(catId, {
          name: editCatName.trim(),
          description: editCatDesc.trim(),
        });
      } else {
        const res = await fetch(`/api/admin/categories/${catId}`, {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            name: editCatName.trim(),
            description: editCatDesc.trim(),
          }),
        });
        const data = (await res.json()) as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Failed to update category.');
        }
      }
      setEditingCatId(null);
      await handleMutationSuccess('Category updated.');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Category update failed.');
    }
  };

  const handleDeleteCategory = async (cat: CategoryRecord) => {
    try {
      if (isSupabaseConfigured) {
        await adminDeleteCategory(cat.id);
      } else {
        const res = await fetch(`/api/admin/categories/${cat.id}`, {
          method: 'DELETE',
        });
        const data = (await res.json()) as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Failed to delete category.');
        }
      }
      await handleMutationSuccess(`Deleted category "${cat.name}".`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Category deletion failed.');
    }
  };

  const handleSaveInventoryRow = async (
    product: ProductItem,
    overrideDiscount?: string
  ) => {
    const draft = invDrafts[product.id];
    if (!draft) return;

    const discountToUse =
      overrideDiscount !== undefined ? overrideDiscount : draft.discountPercent;

    setSavingRowId(product.id);
    try {
      if (isSupabaseConfigured) {
        await adminAdjustProductStock(
          product.id,
          Number(draft.stockQuantity),
          `Admin inline update for ${product.name}`
        );
        await adminUpdateProduct(product.id, {
          originalPrice: Number(draft.originalPrice),
          discountPercent: Number(discountToUse),
          status: draft.status,
        });
      } else {
        const res = await fetch(`/api/admin/products/${product.id}`, {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            stockQuantity: Number(draft.stockQuantity),
            originalPrice: Number(draft.originalPrice),
            discountPercent: Number(discountToUse),
            status: draft.status,
          }),
        });
        if (res.status === 401) {
          navigate('/admin', {replace: true});
          return;
        }
        const data = (await res.json()) as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Unable to update pricing/stock.');
        }
      }
      await handleMutationSuccess(
        overrideDiscount === '0'
          ? `Removed discount and updated "${product.name}".`
          : `Saved stock & pricing for "${product.name}".`
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingRowId(null);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !(p.sku ?? '').toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && p.category !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'active' && p.status === 'inactive') return false;
      if (statusFilter === 'inactive' && p.status !== 'inactive') return false;
      return true;
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const PRODUCTS_PER_PAGE = 12;
  const totalProdPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE)
  );
  const safeProdPage = Math.min(prodPage, totalProdPages);
  const paginatedProducts = filteredProducts.slice(
    (safeProdPage - 1) * PRODUCTS_PER_PAGE,
    safeProdPage * PRODUCTS_PER_PAGE
  );

  useEffect(() => {
    setProdPage(1);
  }, [searchQuery, categoryFilter, statusFilter]);

  const inventoryStats = useMemo(() => {
    let availableUnits = 0;
    let healthyCount = 0;
    let lowCount = 0;
    let outCount = 0;
    for (const p of products) {
      const qty = p.stockQuantity ?? (p.inStock ? 18 : 0);
      availableUnits += Math.max(0, qty);
      if (qty <= 0) outCount += 1;
      else if (qty <= 5) lowCount += 1;
      else healthyCount += 1;
    }
    return {availableUnits, healthyCount, lowCount, outCount};
  }, [products]);

  const inventoryProducts = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return products.filter((p) => {
      const qty = p.stockQuantity ?? (p.inStock ? 18 : 0);
      if (invFilter === 'out' && qty > 0) return false;
      if (invFilter === 'low' && (qty <= 0 || qty > 5)) return false;
      if (invFilter === 'in' && qty <= 5) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q) &&
        !(p.sku ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, invFilter, invSearch]);

  if (loading || !authorized) {
    return (
      <div className="admin-shell min-h-screen bg-[#022C22] text-[#FAF8F2] flex items-center justify-center px-4">
        <div className="text-center space-y-2.5">
          <BrandLogo size="md" className="mx-auto" />
          <p className="text-sm font-semibold tracking-wider text-[#C6A15B] uppercase">
            VILVAH BRIDAL JEWELLERY · SALEM
          </p>
          <p className="text-xs text-[#FAF8F2]/80">
            Verifying administrator session...
          </p>
        </div>
      </div>
    );
  }

  const activeNavMeta = (() => {
    for (const g of NAV_GROUPS) {
      const found = g.items.find((i) => i.id === section);
      if (found) return {group: g.group, label: found.label};
    }
    return {group: 'OVERVIEW', label: 'Dashboard'};
  })();

  const pendingAlertsCount =
    orderOverview.newOrders +
    orderOverview.pendingOrders +
    inventoryStats.outCount +
    inventoryStats.lowCount;

  const handleTopSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topSearch.trim()) return;
    setSearchQuery(topSearch.trim());
    setSection('manage-products');
  };

  const dashChartBuckets = dashAnalytics
    ? dashGranularity === 'daily'
      ? dashAnalytics.dailySeries
      : dashGranularity === 'yearly'
      ? dashAnalytics.yearlySeries
      : dashAnalytics.monthlySeries
    : [];

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="h-full flex flex-col justify-between bg-[#022C22] text-[#FAF8F2] border-r border-[#C6A15B]/25 select-none">
      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {/* Brand Emblem */}
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center px-1' : 'justify-between px-2'
          } pb-4 border-b border-[#FAF8F2]/10`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" />
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wider text-[#FFFFFF] truncate">
                  VILVAH BRIDAL
                </p>
                <p className="text-[10px] tracking-[0.2em] uppercase text-[#C6A15B] font-medium">
                  JEWELLERY · SALEM
                </p>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="hidden lg:inline-flex p-1.5 rounded-lg text-[#FAF8F2]/70 hover:text-[#FFFFFF] hover:bg-[#064E3B]/70 transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden lg:flex justify-center">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-2 rounded-lg text-[#C6A15B] hover:bg-[#064E3B]/70 transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Grouped Navigation */}
        <nav aria-label="Admin Navigation" className="space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.group} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#FAF8F2]/45">
                  {group.group}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={collapsed ? item.label : undefined}
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                      if (item.id === 'settings') {
                        if (!pathname.startsWith('/admin/settings')) {
                          navigate('/admin/settings/profile');
                        }
                      } else if (pathname.startsWith('/admin/settings')) {
                        navigate('/admin/dashboard');
                      }
                    }}
                    className={`group relative w-full flex items-center ${
                      collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                    } py-2.5 rounded-lg text-xs font-medium transition-all text-left ${
                      active
                        ? 'bg-[#064E3B] text-[#FFFFFF] shadow-xs ring-1 ring-[#C6A15B]/50'
                        : 'text-[#FAF8F2]/80 hover:bg-[#064E3B]/55 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        active
                          ? 'text-[#C6A15B]'
                          : 'text-[#FAF8F2]/65 group-hover:text-[#C6A15B]'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {collapsed && (
                      <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute left-full ml-3 px-2.5 py-1.5 rounded-md bg-[#022C22] border border-[#C6A15B]/60 text-[11px] font-medium text-[#FFFFFF] whitespace-nowrap shadow-lg z-50 transition-opacity">
                        {item.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* SYSTEM Footer */}
      <div className="px-3 py-4 border-t border-[#FAF8F2]/10 space-y-1.5">
        {!collapsed && (
          <p className="px-3 pb-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#FAF8F2]/45">
            SYSTEM
          </p>
        )}
        <Link
          to="/"
          title={collapsed ? 'View Storefront' : undefined}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-2' : 'justify-between px-3'
          } py-2 rounded-lg text-xs text-[#C6A15B] hover:bg-[#064E3B]/55 transition-colors`}
        >
          {!collapsed && <span>View Storefront</span>}
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </Link>
        <button
          type="button"
          title={collapsed ? 'Logout' : undefined}
          onClick={handleLogout}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-2' : 'gap-3 px-3'
          } py-2.5 rounded-lg text-xs font-medium text-[#FAF8F2] hover:bg-[#991B1B]/80 transition-colors`}
        >
          <LogOut className="w-4 h-4 text-[#C6A15B] shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-shell min-h-screen bg-[#FAF8F2] text-[#25251F] flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 z-30 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#022C22]/65 backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 max-w-[84vw] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(false)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Enterprise Top Navigation Bar */}
        <header className="sticky top-0 z-20 bg-[#FFFFFF]/95 backdrop-blur-xs border-b border-[#E6E1D6] px-4 sm:px-7 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 rounded-lg text-[#25251F] hover:bg-[#FAF8F2] border border-[#E6E1D6]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <BrandLogo size="xs" className="lg:hidden" />
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#77766F]">
                <span>VILVAH Admin</span>
                <span>/</span>
                <span className="capitalize">
                  {activeNavMeta.group.toLowerCase()}
                </span>
                <span>/</span>
                <span className="text-[#064E3B] font-medium">
                  {activeNavMeta.label}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-[#25251F] truncate">
                {activeNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Global Quick Search */}
            <form
              onSubmit={handleTopSearchSubmit}
              className="hidden md:block relative w-56 lg:w-64"
            >
              <Search className="w-3.5 h-3.5 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={topSearch}
                onChange={(e) => setTopSearch(e.target.value)}
                placeholder="Search ornaments..."
                aria-label="Global product search"
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F] placeholder:text-[#77766F] focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none transition-colors"
              />
            </form>

            {/* Current IST Date */}
            <div className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-[11px] font-medium text-[#77766F] tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#C6A15B]" />
              <span>{getTodayDisplayIST()}</span>
            </div>

            {/* Alerts / Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((p) => !p);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] hover:bg-[#FAF8F2] inline-flex items-center justify-center text-[#25251F] transition-colors"
              >
                <Bell className="w-4 h-4 text-[#064E3B]" />
                {pendingAlertsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#D97706] text-[#FFFFFF] text-[9px] font-bold inline-flex items-center justify-center tabular-nums">
                    {pendingAlertsCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] shadow-xl p-3 space-y-2 z-40 animate-admin-in text-xs">
                  <p className="font-semibold text-[#25251F] px-1">
                    Showroom Attention
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSection('orders');
                      setNotifOpen(false);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-[#FAF8F2] hover:bg-[#F1EDE3] flex items-center justify-between"
                  >
                    <span>New / Pending Orders</span>
                    <strong className="text-[#064E3B] tabular-nums">
                      {orderOverview.newOrders + orderOverview.pendingOrders}
                    </strong>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInvFilter('low');
                      setSection('inventory');
                      setNotifOpen(false);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-[#FAF8F2] hover:bg-[#F1EDE3] flex items-center justify-between"
                  >
                    <span>Low Stock Ornaments (1–5)</span>
                    <strong className="text-[#D97706] tabular-nums">
                      {inventoryStats.lowCount}
                    </strong>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInvFilter('out');
                      setSection('inventory');
                      setNotifOpen(false);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-[#FAF8F2] hover:bg-[#F1EDE3] flex items-center justify-between"
                  >
                    <span>Out of Stock Items</span>
                    <strong className="text-[#991B1B] tabular-nums">
                      {inventoryStats.outCount}
                    </strong>
                  </button>
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((p) => !p);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] hover:bg-[#FAF8F2] transition-colors"
              >
                <BrandLogo size="xs" />
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-semibold text-[#25251F]">Admin</p>
                  <p className="text-[10px] text-[#77766F]">Salem Showroom</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#77766F]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] shadow-xl p-1.5 z-40 animate-admin-in text-xs">
                  <div className="flex items-center gap-2.5 px-3 py-2 border-b border-[#F1EDE3]">
                    <BrandLogo size="xs" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#25251F] truncate">
                        VILVAH BRIDAL JEWELLERY
                      </p>
                      <p className="text-[10px] text-[#77766F]">Salem · Admin Session</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setSection('settings');
                      setSettingsTab('security');
                      navigate('/admin/settings/security');
                    }}
                    className="mt-1 w-full flex items-center justify-between px-3 py-2 rounded-lg text-[#25251F] hover:bg-[#FAF8F2]"
                  >
                    <span>Settings &amp; Security</span>
                    <Settings className="w-3.5 h-3.5 text-[#064E3B]" />
                  </button>
                  <Link
                    to="/"
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[#25251F] hover:bg-[#FAF8F2]"
                  >
                    <span>View Live Store</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#064E3B]" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] font-medium"
                  >
                    <span>Logout</span>
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Scrollable Canvas */}
        <main className="p-4 sm:p-7 max-w-[1400px] w-full mx-auto space-y-6">
          {banner && (
            <div
              role="status"
              className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium shadow-sm animate-admin-in ${
                banner.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#064E3B]/35 text-[#064E3B]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {banner.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{banner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Dismiss notification"
                className="p-1 opacity-70 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 1. DASHBOARD HOMEPAGE */}
          {section === 'dashboard' && (
            <div className="space-y-6 animate-admin-in">
              {/* Welcome Bar & Date Filters */}
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl sm:text-2xl font-semibold text-[#25251F]">
                      Welcome to VILVAH Admin
                    </h2>
                    {dashDemoMode && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold uppercase tracking-wider">
                        DEMO DATA – NOT REAL SALES
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#77766F]">
                    Manage your jewellery business, orders, products and sales from one place.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasDemoData && (
                    <button
                      type="button"
                      onClick={() => setDashDemoMode((p) => !p)}
                      className={`px-3 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                        dashDemoMode
                          ? 'bg-[#D97706] text-[#FFFFFF] border-[#D97706]'
                          : 'bg-[#FFFDF5] text-[#92400E] border-[#C6A15B]/70 hover:border-[#D97706]'
                      }`}
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      {dashDemoMode ? 'Viewing Demo Data' : 'Preview Demo'}
                    </button>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {DASHBOARD_DATE_FILTERS.map((df) => (
                      <button
                        key={df.id}
                        type="button"
                        onClick={() => {
                          setDashPreset(df.id);
                          if (df.id !== 'custom') {
                            setDashAppliedCustom(null);
                          } else if (!dashCustomStart && dashAnalytics) {
                            setDashCustomStart(dashAnalytics.startDate);
                            setDashCustomEnd(dashAnalytics.endDate);
                            setDashAppliedCustom({
                              startDate: dashAnalytics.startDate,
                              endDate: dashAnalytics.endDate,
                            });
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                          dashPreset === df.id
                            ? 'bg-[#064E3B] text-[#FFFFFF] border-[#064E3B]'
                            : 'bg-[#FAF8F2] text-[#25251F] border-[#E6E1D6] hover:border-[#C6A15B]'
                        }`}
                      >
                        {df.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {dashPreset === 'custom' && (
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-4 flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-medium text-[#77766F]">Custom Range:</span>
                  <input
                    type="date"
                    value={dashCustomStart}
                    onChange={(e) => setDashCustomStart(e.target.value)}
                    className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
                  />
                  <span className="text-[#77766F]">to</span>
                  <input
                    type="date"
                    value={dashCustomEnd}
                    onChange={(e) => setDashCustomEnd(e.target.value)}
                    className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!dashCustomStart || !dashCustomEnd) {
                        showError('Choose both Start Date and End Date.');
                        return;
                      }
                      setDashAppliedCustom({
                        startDate: dashCustomStart,
                        endDate: dashCustomEnd,
                      });
                    }}
                    className="px-4 h-9 rounded-lg bg-[#064E3B] text-[#FFFFFF] font-medium"
                  >
                    Apply
                  </button>
                </div>
              )}

              {/* 4 Professional KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {/* 1. Total Revenue */}
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/75 transition-all space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#77766F]">
                      Total Revenue
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
                      <IndianRupee className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-semibold text-[#064E3B] tabular-nums">
                    {formatINR(dashAnalytics?.overview.netRevenue ?? 0)}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-[#77766F]">
                    <span>
                      {dashAnalytics
                        ? `${dashAnalytics.startDate} to ${dashAnalytics.endDate}`
                        : 'Collected − Refunds'}
                    </span>
                    {dashAnalytics?.comparison?.netRevenueChangePct !== undefined &&
                      dashAnalytics?.comparison?.netRevenueChangePct !== null && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                            dashAnalytics.comparison.netRevenueChangePct >= 0
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : 'bg-[#FEF2F2] text-[#991B1B]'
                          }`}
                        >
                          {dashAnalytics.comparison.netRevenueChangePct >= 0 ? '+' : ''}
                          {dashAnalytics.comparison.netRevenueChangePct}% prev
                        </span>
                      )}
                  </div>
                </div>

                {/* 2. Total Orders */}
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/75 transition-all space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#77766F]">
                      Total Orders
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
                      <ShoppingBag className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-semibold text-[#25251F] tabular-nums">
                    {dashAnalytics?.overview.totalOrders ?? orderOverview.totalOrders}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-[#77766F]">
                    <span>
                      {dashAnalytics?.overview.paidOrders ?? 0} verified paid
                    </span>
                    {dashAnalytics?.comparison?.ordersChangePct !== undefined &&
                      dashAnalytics?.comparison?.ordersChangePct !== null && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                            dashAnalytics.comparison.ordersChangePct >= 0
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : 'bg-[#FEF2F2] text-[#991B1B]'
                          }`}
                        >
                          {dashAnalytics.comparison.ordersChangePct >= 0 ? '+' : ''}
                          {dashAnalytics.comparison.ordersChangePct}% prev
                        </span>
                      )}
                  </div>
                </div>

                {/* 3. Total Products */}
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/75 transition-all space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#77766F]">
                      Total Products
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
                      <Package className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-semibold text-[#25251F] tabular-nums">
                    {stats.totalProducts}
                  </p>
                  <p className="text-[11px] text-[#77766F]">
                    {stats.activeProducts} active · {stats.totalCategories} categories
                  </p>
                </div>

                {/* 4. Pending Orders */}
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/75 transition-all space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#77766F]">
                      Pending Orders
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
                      <Clock className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-semibold text-[#064E3B] tabular-nums">
                    {orderOverview.pendingOrders + orderOverview.newOrders}
                  </p>
                  <p className="text-[11px] text-[#77766F]">
                    {orderOverview.newOrders} new · {stats.outOfStockProducts} out-of-stock SKUs
                  </p>
                </div>
              </div>

              {/* Section 5: Large Revenue Chart */}
              <InteractiveBarChart
                buckets={dashChartBuckets}
                loading={dashChartLoading}
                title="Sales Revenue Overview"
                subtitle={
                  dashAnalytics
                    ? `Net revenue performance (${dashAnalytics.startDate} to ${dashAnalytics.endDate})`
                    : 'Verified collected sales in ₹'
                }
                headerRight={
                  <div className="inline-flex rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] p-0.5">
                    {(['daily', 'monthly', 'yearly'] as const).map((view) => (
                      <button
                        key={view}
                        type="button"
                        onClick={() => setDashGranularity(view)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors ${
                          dashGranularity === view
                            ? 'bg-[#064E3B] text-[#FFFFFF]'
                            : 'text-[#77766F] hover:text-[#25251F]'
                        }`}
                      >
                        {view}
                      </button>
                    ))}
                  </div>
                }
              />

              {/* Payment Breakdown & Best-Selling Jewellery */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PaymentMethodChart
                  breakdown={dashAnalytics?.paymentMethodBreakdown ?? []}
                />
                <ProductPerformanceChart
                  products={dashAnalytics?.bestSellingProducts ?? []}
                />
              </div>

              {/* Recent Transactions & Recent Product Activity */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#F1EDE3] flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#25251F]">
                      Recent Transactions
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection('sales')}
                      className="text-xs font-medium text-[#064E3B] hover:underline"
                    >
                      Open Sales &amp; Revenue →
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                          <th className="py-2.5 px-4">Order ID</th>
                          <th className="py-2.5 px-4">Customer</th>
                          <th className="py-2.5 px-4">Method</th>
                          <th className="py-2.5 px-4 text-right">Net</th>
                          <th className="py-2.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1EDE3]">
                        {!dashAnalytics ||
                        dashAnalytics.transactions.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-10 text-center text-[#77766F]"
                            >
                              No transactions recorded in the selected date window.
                            </td>
                          </tr>
                        ) : (
                          dashAnalytics.transactions.slice(0, 6).map((t) => (
                            <tr key={t.orderId} className="hover:bg-[#FAF8F2]/75">
                              <td className="py-2.5 px-4 font-semibold text-[#064E3B] tabular-nums">
                                {t.orderId}
                              </td>
                              <td className="py-2.5 px-4">{t.customerName}</td>
                              <td className="py-2.5 px-4 text-[#77766F]">
                                {t.paymentMethodLabel}
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold tabular-nums">
                                {formatINR(t.netAmount)}
                              </td>
                              <td className="py-2.5 px-4">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                    t.paymentStatus === 'Paid'
                                      ? 'bg-[#ECFDF5] text-[#065F46]'
                                      : t.paymentStatus === 'Pending'
                                      ? 'bg-[#FEF3C7] text-[#92400E]'
                                      : 'bg-[#FEF2F2] text-[#991B1B]'
                                  }`}
                                >
                                  {t.paymentStatus}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-5 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-3.5">
                  <div className="flex items-center justify-between border-b border-[#F1EDE3] pb-3">
                    <h3 className="text-base font-semibold text-[#25251F]">
                      Recent Catalog Activity
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection('manage-products')}
                      className="text-xs font-medium text-[#064E3B] hover:underline"
                    >
                      Manage →
                    </button>
                  </div>

                  {recentUpdates.length === 0 ? (
                    <p className="text-xs text-[#77766F] py-6 text-center">
                      No recent catalog updates recorded yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#F1EDE3]">
                      {recentUpdates.slice(0, 6).map((entry) => (
                        <li
                          key={entry.id}
                          className="py-2.5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-full bg-[#F1EDE3] text-[10px] font-semibold uppercase tracking-wide text-[#064E3B] shrink-0">
                                {entry.action}
                              </span>
                              <span className="font-medium text-[#25251F] truncate">
                                {entry.title}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#77766F] truncate">
                              {entry.details}
                            </p>
                          </div>
                          <span className="text-[10px] text-[#77766F] tabular-nums shrink-0 pt-0.5">
                            {new Date(entry.timestamp).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. ADD PRODUCT */}
          {section === 'add-product' && (
            <div className="space-y-4">
              <AdminProductForm
                mode="create"
                categories={categories}
                onSuccess={async (msg) => {
                  await handleMutationSuccess(msg);
                  setSection('manage-products');
                }}
                onError={showError}
              />
            </div>
          )}

          {/* 3. MANAGE PRODUCTS */}
          {section === 'manage-products' && (
            <div className="space-y-5 animate-admin-in">
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-4 shadow-[0_1px_3px_rgba(2,44,34,0.04)] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#77766F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ornaments by name, category, or SKU..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter by category"
                    className="h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs focus:border-[#064E3B] focus:outline-none"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(
                        e.target.value as 'all' | 'active' | 'inactive'
                      )
                    }
                    aria-label="Filter by status"
                    className="h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs focus:border-[#064E3B] focus:outline-none"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active Only</option>
                    <option value="inactive">Inactive Only</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setSection('add-product')}
                    className="px-4 h-10 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <PlusCircle className="w-3.5 h-3.5 text-[#C6A15B]" />
                    Add Product
                  </button>
                </div>
              </div>

              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                        <th className="py-3.5 px-4">Product</th>
                        <th className="py-3.5 px-4">Category</th>
                        <th className="py-3.5 px-4">Price</th>
                        <th className="py-3.5 px-4">Discount</th>
                        <th className="py-3.5 px-4">Stock</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EDE3]">
                      {paginatedProducts.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-12 text-center text-[#77766F]"
                          >
                            No ornaments match your search or filters.
                          </td>
                        </tr>
                      ) : (
                        paginatedProducts.map((product) => {
                          const qty =
                            product.stockQuantity ?? (product.inStock ? 18 : 0);
                          const orig =
                            product.originalPrice && product.originalPrice > 0
                              ? product.originalPrice
                              : product.price;
                          const disc =
                            product.discountPercent ??
                            (orig > product.price
                              ? Math.round(((orig - product.price) / orig) * 100)
                              : 0);
                          const isActive = product.status !== 'inactive';

                          return (
                            <tr
                              key={product.id}
                              className="hover:bg-[#FAF8F2]/80 transition-colors"
                            >
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3 min-w-[230px]">
                                  <img
                                    src={product.image}
                                    alt={product.name}
                                    className="w-11 h-11 rounded-lg object-cover border border-[#E6E1D6] shrink-0 bg-[#FAF8F2]"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#25251F] truncate max-w-[220px]">
                                      {product.name}
                                    </p>
                                    <div className="flex items-center gap-1.5 text-[10px] text-[#77766F] mt-0.5">
                                      <span>{product.sku}</span>
                                      {product.featured && (
                                        <span className="text-[#064E3B] font-semibold">
                                          · Featured
                                        </span>
                                      )}
                                      {product.isNewArrival && (
                                        <span className="text-[#C6A15B] font-semibold">
                                          · New
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-[#77766F]">
                                {product.category}
                              </td>
                              <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                                <span className="font-semibold text-[#064E3B]">
                                  {formatINR(product.price)}
                                </span>
                                {disc > 0 && orig > product.price && (
                                  <span className="block text-[10px] line-through text-[#77766F]">
                                    {formatINR(orig)}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                                {disc > 0 ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[#F1EDE3] text-[#064E3B] text-[10px] font-semibold border border-[#C6A15B]/50">
                                    {disc}% OFF
                                  </span>
                                ) : (
                                  <span className="text-[#77766F]">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                                    qty <= 0
                                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                                      : qty <= 5
                                      ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                                      : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                                  }`}
                                >
                                  {qty <= 0
                                    ? 'Out of Stock'
                                    : qty <= 5
                                    ? `Low (${qty})`
                                    : `${qty} in stock`}
                                </span>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleProductStatus(product)
                                  }
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide border transition-colors ${
                                    isActive
                                      ? 'bg-[#064E3B] text-[#FFFFFF] border-[#064E3B] hover:bg-[#022C22]'
                                      : 'bg-[#FAF8F2] text-[#77766F] border-[#E6E1D6] hover:border-[#064E3B]'
                                  }`}
                                >
                                  {isActive ? 'Active' : 'Inactive'}
                                </button>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingProduct(product)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FFFFFF] hover:border-[#064E3B] transition-colors inline-flex items-center gap-1 font-medium"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(product)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] hover:bg-[#991B1B] hover:text-[#FFFFFF] transition-colors inline-flex items-center gap-1 font-medium"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="px-5 py-3.5 border-t border-[#F1EDE3] bg-[#FAF8F2]/50 flex flex-wrap items-center justify-between gap-3 text-xs text-[#77766F]">
                  <span className="tabular-nums">
                    Showing page <strong className="text-[#25251F]">{safeProdPage}</strong>{' '}
                    of <strong className="text-[#25251F]">{totalProdPages}</strong> (
                    {filteredProducts.length} ornaments)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeProdPage <= 1}
                      onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] text-[#25251F] disabled:opacity-45 inline-flex items-center gap-1"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Prev
                    </button>
                    <button
                      type="button"
                      disabled={safeProdPage >= totalProdPages}
                      onClick={() =>
                        setProdPage((p) => Math.min(totalProdPages, p + 1))
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] text-[#25251F] disabled:opacity-45 inline-flex items-center gap-1"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. CATEGORIES */}
          {section === 'manage-categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-admin-in">
              <form
                onSubmit={handleCreateCategory}
                className="lg:col-span-4 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4 self-start"
              >
                <h2 className="text-base font-semibold text-[#25251F] border-b border-[#F1EDE3] pb-3">
                  Add Category
                </h2>
                <div className="space-y-1.5">
                  <label htmlFor="new-cat-name" className="block text-xs font-medium">
                    Category Name *
                  </label>
                  <input
                    id="new-cat-name"
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g. Anklets or Maangtikka"
                    className="w-full h-10 px-3.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="new-cat-desc" className="block text-xs font-medium">
                    Description
                  </label>
                  <textarea
                    id="new-cat-desc"
                    rows={3}
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="Short category summary..."
                    className="w-full p-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold transition-colors"
                >
                  Create Category
                </button>
              </form>

              <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4">
                <h2 className="text-base font-semibold text-[#25251F] border-b border-[#F1EDE3] pb-3">
                  Storefront Categories ({categories.length})
                </h2>

                <div className="divide-y divide-[#F1EDE3]">
                  {categories.map((cat) => {
                    const count = products.filter(
                      (p) => p.category.toLowerCase() === cat.name.toLowerCase()
                    ).length;
                    const isEditing = editingCatId === cat.id;

                    return (
                      <div
                        key={cat.id}
                        className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        {isEditing ? (
                          <div className="flex-1 space-y-2">
                            <input
                              type="text"
                              value={editCatName}
                              onChange={(e) => setEditCatName(e.target.value)}
                              className="w-full h-9 px-3 rounded-lg bg-[#FAF8F2] border border-[#064E3B] text-xs"
                            />
                            <input
                              type="text"
                              value={editCatDesc}
                              onChange={(e) => setEditCatDesc(e.target.value)}
                              placeholder="Description"
                              className="w-full h-9 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
                            />
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2.5">
                              <h3 className="text-sm font-semibold text-[#25251F]">
                                {cat.name}
                              </h3>
                              <span className="px-2.5 py-0.5 rounded-full bg-[#F1EDE3] text-[10px] font-medium text-[#064E3B] tabular-nums">
                                {count} {count === 1 ? 'product' : 'products'}
                              </span>
                            </div>
                            {cat.description && (
                              <p className="text-xs text-[#77766F]">{cat.description}</p>
                            )}
                          </div>
                        )}

                        <div className="flex items-center gap-2 shrink-0">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleSaveCategory(cat.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#064E3B] text-[#FFFFFF] text-xs font-medium"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCatId(null)}
                                className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] text-xs"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCatId(cat.id);
                                  setEditCatName(cat.name);
                                  setEditCatDesc(cat.description ?? '');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#064E3B] hover:border-[#C6A15B] transition-colors"
                              >
                                Rename
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteCategory(cat)}
                                className="px-3 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] hover:bg-[#991B1B] hover:text-[#FFFFFF] transition-colors"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 5. INVENTORY */}
          {section === 'inventory' && (
            <div className="space-y-6 animate-admin-in">
              {/* 4 Inventory KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#77766F]">
                      Total Products
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
                      <Package className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-semibold text-[#25251F] tabular-nums">
                    {products.length}
                  </p>
                  <p className="text-[11px] text-[#77766F]">Tracked catalogue SKUs</p>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#77766F]">
                      Available Stock
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#ECFDF5] text-[#065F46] inline-flex items-center justify-center">
                      <PackageCheck className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-semibold text-[#064E3B] tabular-nums">
                    {inventoryStats.availableUnits}
                  </p>
                  <p className="text-[11px] text-[#77766F]">
                    Units across {inventoryStats.healthyCount + inventoryStats.lowCount} stocked SKUs
                  </p>
                </div>

                <div className="bg-[#FFFFFF] border border-[#FCD34D] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#92400E]">
                      Low Stock
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#D97706] inline-flex items-center justify-center">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-semibold text-[#D97706] tabular-nums">
                    {inventoryStats.lowCount}
                  </p>
                  <p className="text-[11px] text-[#92400E]/80">
                    1–5 units remaining · reorder alert
                  </p>
                </div>

                <div className="bg-[#FFFFFF] border border-[#FECACA] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#991B1B]">
                      Out of Stock
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#FEF2F2] text-[#991B1B] inline-flex items-center justify-center">
                      <Boxes className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-semibold text-[#991B1B] tabular-nums">
                    {inventoryStats.outCount}
                  </p>
                  <p className="text-[11px] text-[#991B1B]/80">
                    Requires immediate replenishment
                  </p>
                </div>
              </div>

              {/* Search & Stock Level Filter Bar */}
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-4 shadow-[0_1px_3px_rgba(2,44,34,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#77766F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                    placeholder="Search inventory by ornament name, SKU, or category..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      {id: 'all', label: `All (${products.length})`},
                      {id: 'in', label: `Healthy (${inventoryStats.healthyCount})`},
                      {id: 'low', label: `Low Stock (${inventoryStats.lowCount})`},
                      {id: 'out', label: `Out of Stock (${inventoryStats.outCount})`},
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInvFilter(tab.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        invFilter === tab.id
                          ? 'bg-[#064E3B] text-[#FFFFFF] border-[#064E3B]'
                          : 'bg-[#FAF8F2] text-[#25251F] border-[#E6E1D6] hover:border-[#C6A15B]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Searchable Inventory Table */}
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                        <th className="py-3.5 px-4">Ornament</th>
                        <th className="py-3.5 px-4">Original Price (₹)</th>
                        <th className="py-3.5 px-4">Discount %</th>
                        <th className="py-3.5 px-4">Final Price</th>
                        <th className="py-3.5 px-4">Stock Qty</th>
                        <th className="py-3.5 px-4">Alert / Status</th>
                        <th className="py-3.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EDE3]">
                      {inventoryProducts.map((product) => {
                        const draft = invDrafts[product.id] ?? {
                          stockQuantity: String(product.stockQuantity ?? 0),
                          originalPrice: String(
                            product.originalPrice ?? product.price
                          ),
                          discountPercent: String(product.discountPercent ?? 0),
                          status: product.status ?? 'active',
                        };
                        const orig = Math.max(1, Number(draft.originalPrice) || 0);
                        const disc = Math.min(
                          95,
                          Math.max(0, Number(draft.discountPercent) || 0)
                        );
                        const previewFinal =
                          disc > 0
                            ? Math.max(1, Math.round(orig * (1 - disc / 100)))
                            : Math.round(orig);
                        const stockNum = Number(draft.stockQuantity) || 0;

                        return (
                          <tr
                            key={product.id}
                            className="hover:bg-[#FAF8F2]/80 transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3 min-w-[210px]">
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="w-10 h-10 rounded-lg object-cover border border-[#E6E1D6] shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-medium text-[#25251F] truncate max-w-[200px]">
                                    {product.name}
                                  </p>
                                  <p className="text-[11px] text-[#77766F]">
                                    {product.category} · {product.sku}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="number"
                                min={1}
                                value={draft.originalPrice}
                                onChange={(e) =>
                                  setInvDrafts((prev) => ({
                                    ...prev,
                                    [product.id]: {
                                      ...draft,
                                      originalPrice: e.target.value,
                                    },
                                  }))
                                }
                                className="w-24 h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] tabular-nums"
                              />
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  max={95}
                                  value={draft.discountPercent}
                                  onChange={(e) =>
                                    setInvDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: {
                                        ...draft,
                                        discountPercent: e.target.value,
                                      },
                                    }))
                                  }
                                  className="w-16 h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] tabular-nums"
                                />
                                {disc > 0 && (
                                  <button
                                    type="button"
                                    title="Remove discount"
                                    onClick={() =>
                                      void handleSaveInventoryRow(product, '0')
                                    }
                                    className="px-2 py-1 rounded-md text-[10px] border border-[#E6E1D6] text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FFFFFF]"
                                  >
                                    Clear
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-semibold text-[#064E3B] tabular-nums whitespace-nowrap">
                              {formatINR(previewFinal)}
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="number"
                                min={0}
                                step={1}
                                value={draft.stockQuantity}
                                onChange={(e) =>
                                  setInvDrafts((prev) => ({
                                    ...prev,
                                    [product.id]: {
                                      ...draft,
                                      stockQuantity: e.target.value,
                                    },
                                  }))
                                }
                                className="w-20 h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] tabular-nums"
                              />
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                {stockNum <= 0 ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#991B1B] text-[10px] font-semibold">
                                    Out of Stock
                                  </span>
                                ) : stockNum <= 5 ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-semibold">
                                    Low Stock
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] text-[10px] font-semibold">
                                    Available
                                  </span>
                                )}
                                <select
                                  value={draft.status}
                                  onChange={(e) =>
                                    setInvDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: {
                                        ...draft,
                                        status:
                                          e.target.value === 'inactive'
                                            ? 'inactive'
                                            : 'active',
                                      },
                                    }))
                                  }
                                  aria-label={`Visibility status for ${product.name}`}
                                  className="h-8 px-2 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-[11px]"
                                >
                                  <option value="active">Active</option>
                                  <option value="inactive">Inactive</option>
                                </select>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={savingRowId === product.id}
                                onClick={() => void handleSaveInventoryRow(product)}
                                className="px-3.5 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-[11px] font-medium disabled:opacity-65 transition-colors"
                              >
                                {savingRowId === product.id ? 'Saving...' : 'Update'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {inventoryProducts.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-[#77766F]">
                            No inventory items match the current search or filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5b. COMBO OFFERS */}
          {section === 'combos' && (
            <AdminCombosSection
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {/* 6. ORDER MANAGEMENT */}
          {section === 'orders' && (
            <AdminOrdersSection
              onSuccess={showSuccess}
              onError={showError}
              onUnauthorized={() => navigate('/admin', {replace: true})}
            />
          )}

          {/* 6b. CUSTOMERS DIRECTORY */}
          {section === 'customers' && (
            <AdminCustomersSection onError={showError} />
          )}

          {/* 7. SALES & REVENUE ANALYTICS */}
          {section === 'sales' && (
            <AdminSalesSection
              onSuccess={showSuccess}
              onError={showError}
              onUnauthorized={() => navigate('/admin', {replace: true})}
              onOpenReports={(isDemo) => {
                setReportsDemoInitial(isDemo);
                setSection('reports');
              }}
            />
          )}

          {/* 8. DOWNLOAD REPORTS */}
          {section === 'reports' && (
            <AdminReceiptsReportsPanel
              initialDemoMode={reportsDemoInitial}
              onError={showError}
              onUnauthorized={handleUnauthorized}
            />
          )}

          {/* 9. ADMIN ACCOUNT & SECURITY SETTINGS */}
          {section === 'settings' && (
            <AdminSettingsSection
              activeTab={settingsTab}
              onTabChange={(nextTab) => {
                setSettingsTab(nextTab);
                navigate(`/admin/settings/${nextTab}`);
              }}
              onSuccess={showSuccess}
              onError={showError}
              onUnauthorized={handleUnauthorized}
            />
          )}
        </main>
      </div>

      {/* Edit Product Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-[#022C22]/70 backdrop-blur-xs overflow-y-auto p-4 sm:p-8"
          onClick={() => setEditingProduct(null)}
        >
          <div
            className="max-w-5xl mx-auto bg-[#FAF8F2] rounded-2xl border border-[#C6A15B]/70 shadow-2xl p-6 sm:p-8 space-y-6 animate-admin-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E6E1D6] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#064E3B] font-semibold">
                  Edit Product Details
                </p>
                <h2 className="text-xl sm:text-2xl font-semibold text-[#25251F]">
                  {editingProduct.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Close edit product modal"
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-[#FFFFFF] border border-[#E6E1D6] text-[#77766F] hover:text-[#25251F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <AdminProductForm
              key={editingProduct.id}
              mode="edit"
              initialProduct={editingProduct}
              categories={categories}
              onSuccess={async (msg) => {
                setEditingProduct(null);
                await handleMutationSuccess(msg);
              }}
              onError={showError}
              onCancel={() => setEditingProduct(null)}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#022C22]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="max-w-md w-full bg-[#FFFFFF] rounded-2xl border border-[#C6A15B]/60 p-6 space-y-5 shadow-2xl animate-admin-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#991B1B]">
                Confirm Product Deletion
              </p>
              <h3 className="text-lg font-semibold text-[#25251F]">
                Delete &ldquo;{deleteTarget.name}&rdquo;?
              </h3>
              <p className="text-xs text-[#77766F] leading-relaxed">
                This will permanently remove the ornament from your storefront and catalog. You can also set a product to Inactive instead if you want to hide it temporarily.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-5 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-[#FFFFFF] text-xs font-semibold disabled:opacity-65"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete Ornament'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
