'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Star,
  MapPin,
  Package,
  Truck,
  Plus,
  X,
  Filter,
  Clock,
  MessageSquare,
  Trash2,
  Building2,
  Pencil,
  Zap,
  Shield,
  Check,
  ShoppingCart,
} from 'lucide-react';
import { useAuth, canAccessAdmin } from '@/lib/auth';

/* ───── Types ───── */

interface Supplier {
  id: number;
  name: string;
  company_name: string;
  city: string;
  categories: string[];
  rating: number;
  orders_count: number;
  reviews_count: number;
  delivery_days: number;
  avatar_color?: string;
}

interface Review {
  id: number;
  author: string;
  date: string;
  rating: number;
  comment: string;
}

interface OrderHistoryItem {
  id: number;
  supplier: string;
  items: string;
  delivery_date: string;
  delivery_status: string;
  timing_status: string;
  route: string;
  created_at: string;
}

interface SupplierDetail {
  id: number;
  name: string;
  company_name: string;
  city: string;
  categories: string[];
  rating: number;
  orders_count: number;
  reviews_count: number;
  delivery_days: number;
  reviews: Review[];
  order_history: OrderHistoryItem[];
}

interface OrderLineItem {
  name: string;
  amount: string;
  unit: string;
}

interface SupplierProduct {
  id: number;
  name: string;
  category: string;
  price: number;
  unit: string;
  image_url: string | null;
  in_stock: boolean;
  min_order: number;
  description: string;
}

interface AiBadge {
  icon: string;
  text: string;
  color: string;
}

interface AiRecommendation {
  score: number;
  summary: string;
  badges: AiBadge[];
}

/* ───── Constants ───── */

const CITIES = ['Все города', 'Астана', 'Алматы', 'Караганда', 'Костанай'];
const CATEGORIES = ['Все категории', 'Мясо', 'Рыба', 'Молочные', 'Овощи', 'Фрукты', 'Бакалея', 'Специи', 'Хлеб'];
const MIN_RATINGS = [
  { label: 'Любой', value: '' },
  { label: '4+', value: '4' },
  { label: '4.5+', value: '4.5' },
  { label: '4.8+', value: '4.8' },
];
const SORT_OPTIONS = [
  { label: 'По рейтингу', value: 'rating' },
  { label: 'По заказам', value: 'orders' },
  { label: 'По имени', value: 'name' },
];
const UNITS = ['кг', 'л', 'шт'];
const AVATAR_COLORS = [
  'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-amber-500',
  'bg-pink-500', 'bg-cyan-500', 'bg-rose-500', 'bg-indigo-500',
];

function getAvatarColor(id: number) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

const AI_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  star: Star,
  zap: Zap,
  truck: Truck,
  shield: Shield,
  check: Check,
  message: MessageSquare,
  package: Package,
};

const AI_COLOR_MAP: Record<string, { bg: string; text: string }> = {
  amber: { bg: 'bg-amber-50', text: 'text-amber-700' },
  green: { bg: 'bg-green-50', text: 'text-green-700' },
  blue: { bg: 'bg-blue-50', text: 'text-blue-700' },
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-700' },
  teal: { bg: 'bg-teal-50', text: 'text-teal-700' },
  purple: { bg: 'bg-purple-50', text: 'text-purple-700' },
  cyan: { bg: 'bg-cyan-50', text: 'text-cyan-700' },
};

function StarRating({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'lg' }) {
  const cls = size === 'lg' ? 'w-5 h-5' : 'w-3.5 h-3.5';
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${cls} ${n <= Math.round(rating ?? 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`}
        />
      ))}
      <span className={`font-semibold text-gray-900 ${size === 'lg' ? 'text-lg ml-1' : 'text-xs ml-0.5'}`}>
        {(rating ?? 0).toFixed(1)}
      </span>
    </div>
  );
}

/* ───── Main Page ───── */

export default function SuppliersCatalogPage() {
  const { user } = useAuth();
  const router = useRouter();

  /* Catalog state */
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('Все города');
  const [category, setCategory] = useState('Все категории');
  const [ratingMin, setRatingMin] = useState('');
  const [sort, setSort] = useState('rating');

  /* Detail modal state */
  const [detail, setDetail] = useState<SupplierDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'products' | 'reviews' | 'history' | 'order'>('products');

  /* Editing state */
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', city: '', categories: '', delivery_days: '' });
  const [editSaving, setEditSaving] = useState(false);

  /* AI recommendation state */
  const [aiRec, setAiRec] = useState<AiRecommendation | null>(null);
  const [aiRecLoading, setAiRecLoading] = useState(false);

  /* Products tab state */
  const [products, setProducts] = useState<SupplierProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productCategories, setProductCategories] = useState<string[]>([]);
  const [prodSearch, setProdSearch] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodInStock, setProdInStock] = useState(false);
  const [prodSort, setProdSort] = useState('');

  /* New order form state */
  const [orderItems, setOrderItems] = useState<OrderLineItem[]>([{ name: '', amount: '', unit: 'кг' }]);
  const [orderDate, setOrderDate] = useState('');
  const [orderTime, setOrderTime] = useState('');
  const [orderComment, setOrderComment] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  /* Toast */
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  /* ── Access check ── */
  useEffect(() => {
    if (user && !canAccessAdmin(user)) {
      router.replace('/recipes');
    }
  }, [user, router]);

  /* ── Fetch suppliers ── */
  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (city !== 'Все города') params.set('city', city);
      if (category !== 'Все категории') params.set('category', category);
      if (ratingMin) params.set('rating_min', ratingMin);
      if (sort) params.set('sort', sort);
      const q = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`/api/suppliers${q}`);
      if (res.ok) {
        const json = await res.json();
        const list = json.data || json.suppliers || json || [];
        setSuppliers(Array.isArray(list) ? list : []);
      } else {
        setSuppliers([]);
      }
    } catch {
      setSuppliers([]);
    } finally {
      setLoading(false);
    }
  }, [search, city, category, ratingMin, sort]);

  useEffect(() => {
    const t = setTimeout(fetchSuppliers, 300);
    return () => clearTimeout(t);
  }, [fetchSuppliers]);

  /* ── Fetch detail ── */
  const openDetail = async (supplier: Supplier) => {
    setDetail(null);
    setDetailLoading(true);
    setActiveTab('products');
    setIsEditing(false);
    setAiRec(null);
    setProducts([]);
    setProductCategories([]);
    setProdSearch('');
    setProdCategory('');
    setProdInStock(false);
    setProdSort('');
    setOrderItems([{ name: '', amount: '', unit: 'кг' }]);
    setOrderDate('');
    setOrderTime('');
    setOrderComment('');
    try {
      const res = await fetch(`/api/suppliers/${supplier.id}`);
      if (res.ok) {
        const json = await res.json();
        const d = json.data || json;
        // API возвращает { supplier, reviews, orderHistory, stats } — разворачиваем
        if (d.supplier) {
          setDetail({
            ...d.supplier,
            reviews: d.reviews || [],
            order_history: d.orderHistory || d.order_history || [],
            stats: d.stats,
          });
        } else {
          setDetail(d);
        }
      } else {
        setDetail({
          ...supplier,
          reviews: [],
          order_history: [],
        } as SupplierDetail);
      }
    } catch {
      setDetail({
        ...supplier,
        reviews: [],
        order_history: [],
      } as SupplierDetail);
    } finally {
      setDetailLoading(false);
    }

    // Fetch AI recommendation
    setAiRecLoading(true);
    try {
      const aiRes = await fetch(`/api/suppliers/${supplier.id}/ai-recommendation`);
      if (aiRes.ok) {
        const aiJson = await aiRes.json();
        setAiRec(aiJson.data || aiJson);
      }
    } catch {
      // AI recommendation is optional
    } finally {
      setAiRecLoading(false);
    }
  };

  /* ── Edit supplier ── */
  const startEditing = () => {
    if (!detail) return;
    const d = (detail as any).supplier ? (detail as any).supplier : detail;
    setEditForm({
      name: d.company_name || d.name || '',
      city: d.city || '',
      categories: (d.categories || []).join(', '),
      delivery_days: String(d.delivery_days ?? ''),
    });
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
  };

  const saveEditing = async () => {
    if (!detail) return;
    setEditSaving(true);
    try {
      const res = await fetch(`/api/suppliers/${detail.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name,
          city: editForm.city,
          categories: editForm.categories.split(',').map((c) => c.trim()).filter(Boolean),
          delivery_days: Number(editForm.delivery_days) || 0,
        }),
      });
      if (res.ok) {
        showToast('Поставщик обновлён', 'success');
        setIsEditing(false);
        // Обновляем detail
        const json = await res.json();
        const updated = json.data || json.supplier || json;
        setDetail((prev) => prev ? { ...prev, ...updated } : prev);
        // Перезагрузить список
        fetchSuppliers();
      } else {
        const err = await res.json().catch(() => ({ error: 'Ошибка сервера' }));
        showToast(err.error || 'Ошибка при сохранении', 'error');
      }
    } catch {
      showToast('Ошибка сети', 'error');
    } finally {
      setEditSaving(false);
    }
  };

  /* ── Fetch products ── */
  const fetchProducts = useCallback(async (supplierId: number) => {
    setProductsLoading(true);
    try {
      const params = new URLSearchParams();
      if (prodSearch) params.set('search', prodSearch);
      if (prodCategory) params.set('category', prodCategory);
      if (prodInStock) params.set('in_stock', 'true');
      if (prodSort) params.set('sort', prodSort);
      const q = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`/api/suppliers/${supplierId}/products${q}`);
      if (res.ok) {
        const json = await res.json();
        const d = json.data || json;
        const list = d.products || d || [];
        setProducts(Array.isArray(list) ? list : []);
        const cats = d.categories || json.categories;
        if (cats && Array.isArray(cats)) {
          setProductCategories(cats);
        }
      } else {
        setProducts([]);
      }
    } catch {
      setProducts([]);
    } finally {
      setProductsLoading(false);
    }
  }, [prodSearch, prodCategory, prodInStock, prodSort]);

  // Refetch products when filters change or tab opens
  useEffect(() => {
    if (detail && activeTab === 'products') {
      const t = setTimeout(() => fetchProducts(detail.id), 200);
      return () => clearTimeout(t);
    }
  }, [detail, activeTab, fetchProducts]);

  const addProductToOrder = (product: SupplierProduct) => {
    setOrderItems((prev) => {
      const existing = prev.find((i) => i.name === product.name);
      if (existing) return prev;
      const items = prev.filter((i) => i.name || i.amount);
      return [...items, { name: product.name, amount: String(product.min_order || 1), unit: product.unit || 'кг' }];
    });
    setActiveTab('order');
    showToast(`«${product.name}» добавлен в заказ`, 'success');
  };

  /* ── Order form helpers ── */
  const addOrderItem = () => {
    setOrderItems((prev) => [...prev, { name: '', amount: '', unit: 'кг' }]);
  };

  const removeOrderItem = (idx: number) => {
    setOrderItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateOrderItem = (idx: number, field: keyof OrderLineItem, value: string) => {
    setOrderItems((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  };

  const submitOrder = async () => {
    if (!detail) return;
    const validItems = orderItems.filter((i) => i.name.trim() && i.amount);
    if (validItems.length === 0) {
      showToast('Добавьте хотя бы один товар', 'error');
      return;
    }
    if (!orderDate) {
      showToast('Укажите дату доставки', 'error');
      return;
    }
    setOrderSubmitting(true);
    try {
      const res = await fetch(`/api/suppliers/${detail.id}/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: validItems,
          delivery_date: orderDate,
          delivery_time: orderTime,
          comment: orderComment,
        }),
      });
      if (res.ok) {
        showToast('Заказ успешно оформлен', 'success');
        setOrderItems([{ name: '', amount: '', unit: 'кг' }]);
        setOrderDate('');
        setOrderTime('');
        setOrderComment('');
        setActiveTab('history');
        // Refresh detail
        openDetail(detail as Supplier);
      } else {
        const err = await res.json().catch(() => ({ error: 'Ошибка сервера' }));
        showToast(err.error || 'Ошибка при оформлении заказа', 'error');
      }
    } catch {
      showToast('Ошибка сети', 'error');
    } finally {
      setOrderSubmitting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCity('Все города');
    setCategory('Все категории');
    setRatingMin('');
    setSort('rating');
  };

  const formatAmount = (v: number) => (v ?? 0).toLocaleString('ru-RU');
  const formatDate = (d: string) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const hasFilters = search || city !== 'Все города' || category !== 'Все категории' || ratingMin;

  /* ───── Render ───── */

  return (
    <div className="p-6 md:p-8">
      {/* ── Header ── */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Каталог поставщиков</h1>
        <p className="text-gray-500 mt-1">Найдите надёжных поставщиков для вашей кухни</p>
      </div>

      {/* ── Search + Filters ── */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск поставщиков..."
            className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-400"
          />
        </div>

        {/* Filter row */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-gray-400">
            <Filter className="w-4 h-4" />
            <span className="text-xs font-medium">Фильтры:</span>
          </div>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={ratingMin}
            onChange={(e) => setRatingMin(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {MIN_RATINGS.map((r) => (
              <option key={r.label} value={r.value}>{r.label}</option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {SORT_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>

          {hasFilters && (
            <button
              onClick={resetFilters}
              className="px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium"
            >
              Сбросить
            </button>
          )}
        </div>
      </div>

      {/* ── Supplier Grid ── */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      ) : suppliers.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 text-lg font-medium">Поставщики не найдены</p>
          <p className="text-gray-400 text-sm mt-1">
            {hasFilters ? 'Попробуйте изменить фильтры' : 'Каталог пока пуст'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {suppliers.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => openDetail(s)}
            >
              {/* Top: avatar + name + city */}
              <div className="flex items-start gap-3 mb-3">
                <div className={`w-11 h-11 ${getAvatarColor(s.id)} rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0`}>
                  {(s.company_name || s.name).charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base font-bold text-gray-900 truncate">{s.company_name || s.name}</p>
                  <div className="flex items-center gap-1 text-xs text-gray-500 mt-0.5">
                    <MapPin className="w-3 h-3" />
                    {s.city}
                  </div>
                </div>
              </div>

              {/* Categories */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {(s.categories || []).slice(0, 4).map((cat) => (
                  <span
                    key={cat}
                    className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[11px] font-medium"
                  >
                    {cat}
                  </span>
                ))}
                {(s.categories || []).length > 4 && (
                  <span className="px-2 py-0.5 bg-gray-100 text-gray-500 rounded text-[11px] font-medium">
                    +{s.categories.length - 4}
                  </span>
                )}
              </div>

              {/* Rating + stats */}
              <div className="flex items-center justify-between mb-3">
                <StarRating rating={s.rating} />
                <span className="text-xs text-gray-400">{s.reviews_count} отзывов</span>
              </div>

              {/* Bottom row */}
              <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                <div className="flex items-center gap-1 text-xs text-gray-500">
                  <Package className="w-3.5 h-3.5" />
                  {s.orders_count} заказов
                </div>
                <div className="flex items-center gap-1 text-xs text-gray-500">
                  <Truck className="w-3.5 h-3.5" />
                  {s.delivery_days} дн.
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    openDetail(s);
                  }}
                  className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium hover:bg-blue-100 transition-colors"
                >
                  Подробнее
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ═══════════════ Detail Modal ═══════════════ */}
      {(detail || detailLoading) && (
        <div
          className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4"
          onClick={() => { setDetail(null); setDetailLoading(false); setIsEditing(false); }}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {detailLoading && !detail ? (
              <div className="flex items-center justify-center h-48">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
              </div>
            ) : detail ? (
              (() => {
                // Гарантируем что поля есть (API может вернуть вложенный supplier)
                const raw = detail as any;
                const d = raw.supplier ? { ...raw.supplier, reviews: raw.reviews, order_history: raw.orderHistory || raw.order_history, stats: raw.stats } : raw;
                const dName = d.company_name || d.name || '—';
                const dCity = d.city || '—';
                const dCategories = d.categories || [];
                const dRating = d.rating ?? 0;
                const dReviews = d.reviews || detail.reviews || [];
                const dOrderHistory = d.order_history || detail.order_history || [];
                const dDeliveryDays = d.delivery_days ?? 0;
                const dTotalOrders = d.total_orders ?? 0;
                return <>
                {/* Modal header */}
                <div className="p-6 border-b border-gray-200 shrink-0">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className={`w-12 h-12 ${getAvatarColor(detail.id)} rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0`}>
                        {(isEditing ? editForm.name : dName).charAt(0).toUpperCase()}
                      </div>
                      <div>
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editForm.name}
                              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                              placeholder="Название"
                              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-base font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                            <div className="flex items-center gap-2">
                              <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                              <input
                                type="text"
                                value={editForm.city}
                                onChange={(e) => setEditForm((f) => ({ ...f, city: e.target.value }))}
                                placeholder="Город"
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              />
                            </div>
                            <input
                              type="text"
                              value={editForm.categories}
                              onChange={(e) => setEditForm((f) => ({ ...f, categories: e.target.value }))}
                              placeholder="Категории через запятую"
                              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                            <div className="flex items-center gap-2">
                              <Truck className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                              <input
                                type="number"
                                value={editForm.delivery_days}
                                onChange={(e) => setEditForm((f) => ({ ...f, delivery_days: e.target.value }))}
                                placeholder="Дней доставки"
                                min="0"
                                className="w-32 px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              />
                              <span className="text-sm text-gray-500">дн.</span>
                            </div>
                          </div>
                        ) : (
                          <>
                            <h2 className="text-xl font-bold text-gray-900">{dName}</h2>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="flex items-center gap-1 text-sm text-gray-500">
                                <MapPin className="w-3.5 h-3.5" />
                                {dCity}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {dCategories.map((cat: string) => (
                                <span key={cat} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[11px] font-medium">
                                  {cat}
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isEditing ? (
                        <>
                          <button
                            onClick={saveEditing}
                            disabled={editSaving}
                            className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 disabled:bg-blue-300 transition-colors"
                          >
                            {editSaving ? 'Сохранение...' : 'Сохранить'}
                          </button>
                          <button
                            onClick={cancelEditing}
                            className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors"
                          >
                            Отмена
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={startEditing}
                          className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Редактировать"
                        >
                          <Pencil className="w-4.5 h-4.5 text-gray-400" />
                        </button>
                      )}
                      <button
                        onClick={() => { setDetail(null); setIsEditing(false); }}
                        className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                      >
                        <X className="w-5 h-5 text-gray-400" />
                      </button>
                    </div>
                  </div>

                  {/* Stat cards */}
                  <div className="grid grid-cols-3 gap-3 mt-5">
                    <div className="bg-gray-50 rounded-lg p-3 border border-gray-100 text-center">
                      <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">Всего заказов</p>
                      <p className="text-xl font-bold text-gray-900 mt-1">{detail.orders_count}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 border border-gray-100 text-center">
                      <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">Рейтинг</p>
                      <div className="mt-1">
                        <StarRating rating={dRating} size="lg" />
                      </div>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 border border-gray-100 text-center">
                      <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">Срок доставки</p>
                      <p className="text-xl font-bold text-gray-900 mt-1">{dDeliveryDays} дн.</p>
                    </div>
                  </div>

                  {/* AI Recommendation block */}
                  {aiRecLoading ? (
                    <div className="mt-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-4 border border-indigo-100">
                      <div className="flex items-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600"></div>
                        <span className="text-sm text-indigo-600 font-medium">Загрузка AI-рекомендации...</span>
                      </div>
                    </div>
                  ) : aiRec ? (
                    <div className="mt-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-4 border border-indigo-100">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-bold text-indigo-900 flex items-center gap-1.5">
                          <Zap className="w-4 h-4 text-indigo-600" />
                          AI-рекомендация
                        </h3>
                        {/* Score badge */}
                        <div className="flex items-center gap-2">
                          <div className="relative w-10 h-10">
                            <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                              <circle cx="18" cy="18" r="15" fill="none" stroke="#e0e7ff" strokeWidth="3" />
                              <circle
                                cx="18" cy="18" r="15" fill="none"
                                stroke={aiRec.score >= 70 ? '#22c55e' : aiRec.score >= 40 ? '#f59e0b' : '#ef4444'}
                                strokeWidth="3"
                                strokeDasharray={`${(aiRec.score / 100) * 94.2} 94.2`}
                                strokeLinecap="round"
                              />
                            </svg>
                            <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-gray-900">
                              {aiRec.score}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Badges */}
                      {aiRec.badges && aiRec.badges.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {aiRec.badges.map((badge, idx) => {
                            const IconComp = AI_ICON_MAP[badge.icon] || Star;
                            const colorKey = badge.color || 'blue';
                            const colors = AI_COLOR_MAP[colorKey] || AI_COLOR_MAP.blue;
                            return (
                              <span
                                key={idx}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${colors.bg} ${colors.text}`}
                              >
                                <IconComp className="w-3 h-3" />
                                {badge.text}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Summary */}
                      {aiRec.summary && (
                        <p className="text-sm text-indigo-800 italic">{aiRec.summary}</p>
                      )}
                    </div>
                  ) : null}
                </div>

                {/* Tabs */}
                <div className="flex border-b border-gray-200 shrink-0">
                  {([
                    { key: 'products' as const, label: 'Товары' },
                    { key: 'reviews' as const, label: 'Отзывы' },
                    { key: 'history' as const, label: 'История заказов' },
                    { key: 'order' as const, label: 'Новый заказ' },
                  ]).map((tab) => (
                    <button
                      key={tab.key}
                      onClick={() => setActiveTab(tab.key)}
                      className={`flex-1 py-3 text-sm font-medium transition-colors ${
                        activeTab === tab.key
                          ? 'text-blue-600 border-b-2 border-blue-600'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Tab content — scrollable */}
                <div className="flex-1 overflow-y-auto p-6">
                  {/* ── Products tab ── */}
                  {activeTab === 'products' && (
                    <div>
                      {/* Filters row */}
                      <div className="flex flex-wrap items-center gap-2 mb-4">
                        <div className="relative flex-1 min-w-[160px]">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type="text"
                            value={prodSearch}
                            onChange={(e) => setProdSearch(e.target.value)}
                            placeholder="Поиск товара..."
                            className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                        <select
                          value={prodCategory}
                          onChange={(e) => setProdCategory(e.target.value)}
                          className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">Все категории</option>
                          {productCategories.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                        <label className="flex items-center gap-1.5 text-sm text-gray-600 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={prodInStock}
                            onChange={(e) => setProdInStock(e.target.checked)}
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          В наличии
                        </label>
                        <select
                          value={prodSort}
                          onChange={(e) => setProdSort(e.target.value)}
                          className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">Сортировка</option>
                          <option value="price_asc">По цене ↑</option>
                          <option value="price_desc">По цене ↓</option>
                          <option value="name">По названию</option>
                        </select>
                      </div>

                      {/* Products grid */}
                      {productsLoading ? (
                        <div className="flex items-center justify-center py-12">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                        </div>
                      ) : products.length === 0 ? (
                        <div className="text-center py-12">
                          <Package className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                          <p className="text-gray-400 text-sm">Каталог товаров пуст</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3">
                          {products.map((p) => (
                            <div key={p.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
                              {/* Image */}
                              {p.image_url ? (
                                <img
                                  src={p.image_url}
                                  alt={p.name}
                                  className="w-full h-[140px] object-cover rounded-t-xl"
                                />
                              ) : (
                                <div className="w-full h-[140px] bg-gray-100 rounded-t-xl flex items-center justify-center">
                                  <Package className="w-10 h-10 text-gray-300" />
                                </div>
                              )}

                              {/* Content */}
                              <div className="p-3">
                                <p className="text-sm font-bold text-gray-900 truncate">{p.name}</p>

                                {p.category && (
                                  <span className="inline-block mt-1 px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[11px] font-medium">
                                    {p.category}
                                  </span>
                                )}

                                <p className="text-lg font-bold text-green-600 mt-2">
                                  {(p.price ?? 0).toLocaleString('ru-RU')} ₸/{p.unit || 'кг'}
                                </p>

                                {p.min_order != null && (
                                  <p className="text-xs text-gray-400 mt-0.5">от {p.min_order} {p.unit || 'кг'}</p>
                                )}

                                <div className="flex items-center justify-between mt-2">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`w-2 h-2 rounded-full ${p.in_stock ? 'bg-green-500' : 'bg-red-400'}`} />
                                    <span className={`text-xs ${p.in_stock ? 'text-green-600' : 'text-red-500'}`}>
                                      {p.in_stock ? 'В наличии' : 'Нет в наличии'}
                                    </span>
                                  </div>
                                </div>

                                <button
                                  onClick={() => addProductToOrder(p)}
                                  disabled={!p.in_stock}
                                  className="w-full mt-2.5 flex items-center justify-center gap-1.5 py-2 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 disabled:bg-gray-200 disabled:text-gray-400 transition-colors"
                                >
                                  <ShoppingCart className="w-3.5 h-3.5" />
                                  Добавить в заказ
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── Reviews tab ── */}
                  {activeTab === 'reviews' && (
                    <div className="space-y-4">
                      {dReviews.length === 0 ? (
                        <div className="text-center py-8">
                          <MessageSquare className="w-10 h-10 text-gray-200 mx-auto mb-2" />
                          <p className="text-gray-400 text-sm">Пока нет отзывов</p>
                        </div>
                      ) : (
                        dReviews.map((review: any) => (
                          <div key={review.id} className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-semibold text-gray-900">{review.author}</span>
                              <span className="text-xs text-gray-400">{formatDate(review.date)}</span>
                            </div>
                            <StarRating rating={review.rating} />
                            {review.comment && (
                              <p className="text-sm text-gray-600 mt-2">{review.comment}</p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* ── History tab ── */}
                  {activeTab === 'history' && (
                    <>
                      {dOrderHistory.length === 0 ? (
                        <div className="text-center py-8">
                          <Clock className="w-10 h-10 text-gray-200 mx-auto mb-2" />
                          <p className="text-gray-400 text-sm">Нет истории заказов</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="bg-gray-50 border-b border-gray-200">
                                <th className="text-left px-3 py-2 font-semibold text-gray-600">Доставка</th>
                                <th className="text-left px-3 py-2 font-semibold text-gray-600">Товары</th>
                                <th className="text-left px-3 py-2 font-semibold text-gray-600">Дата создания</th>
                                <th className="text-center px-3 py-2 font-semibold text-gray-600">Статус</th>
                              </tr>
                            </thead>
                            <tbody>
                              {dOrderHistory.map((o: any) => (
                                <tr key={o.id} className="border-b border-gray-100">
                                  <td className="px-3 py-2.5 text-gray-700">{formatDate(o.delivery_date || o.created_at)}</td>
                                  <td className="px-3 py-2.5 text-gray-700 max-w-[200px] truncate">{o.items}</td>
                                  <td className="px-3 py-2.5 text-gray-500">{formatDate(o.created_at)}</td>
                                  <td className="px-3 py-2.5 text-center">
                                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                      o.delivery_status === 'delivered' ? 'bg-green-100 text-green-700' :
                                      o.delivery_status === 'in_transit' ? 'bg-purple-100 text-purple-700' :
                                      o.delivery_status === 'confirmed' ? 'bg-blue-100 text-blue-700' :
                                      o.delivery_status === 'pending' ? 'bg-amber-100 text-amber-700' :
                                      'bg-gray-100 text-gray-600'
                                    }`}>
                                      {o.delivery_status === 'delivered' ? 'Доставлен' :
                                       o.delivery_status === 'in_transit' ? 'В пути' :
                                       o.delivery_status === 'confirmed' ? 'Подтверждён' :
                                       o.delivery_status === 'pending' ? 'Ожидает' :
                                       o.delivery_status || '—'}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}

                  {/* ── New order tab ── */}
                  {activeTab === 'order' && (
                    <div className="space-y-4">
                      {/* Items list */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-sm font-medium text-gray-700">Товары</label>
                          <button
                            onClick={addOrderItem}
                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Добавить товар
                          </button>
                        </div>
                        <div className="space-y-2">
                          {orderItems.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) => updateOrderItem(idx, 'name', e.target.value)}
                                placeholder="Название товара"
                                className="flex-1 px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              />
                              <input
                                type="number"
                                value={item.amount}
                                onChange={(e) => updateOrderItem(idx, 'amount', e.target.value)}
                                placeholder="Кол-во"
                                min="0"
                                step="0.1"
                                className="w-24 px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              />
                              <select
                                value={item.unit}
                                onChange={(e) => updateOrderItem(idx, 'unit', e.target.value)}
                                className="w-20 px-2 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                {UNITS.map((u) => (
                                  <option key={u} value={u}>{u}</option>
                                ))}
                              </select>
                              {orderItems.length > 1 && (
                                <button
                                  onClick={() => removeOrderItem(idx)}
                                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Delivery date + time */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Дата и время доставки</label>
                        <div className="flex items-center gap-3">
                          <input
                            type="date"
                            value={orderDate}
                            onChange={(e) => setOrderDate(e.target.value)}
                            className="flex-1 px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                          <input
                            type="time"
                            value={orderTime}
                            onChange={(e) => setOrderTime(e.target.value)}
                            className="w-36 px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                      </div>

                      {/* Comment */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Комментарий</label>
                        <textarea
                          value={orderComment}
                          onChange={(e) => setOrderComment(e.target.value)}
                          placeholder="Дополнительные пожелания..."
                          rows={3}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </div>

                      {/* Submit */}
                      <button
                        onClick={submitOrder}
                        disabled={orderSubmitting}
                        className="w-full flex items-center justify-center gap-2 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-blue-300 transition-colors font-medium text-sm"
                      >
                        <Package className="w-4 h-4" />
                        {orderSubmitting ? 'Оформление...' : 'Оформить заказ'}
                      </button>
                    </div>
                  )}
                </div>
              </>;
              })()
            ) : null}
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-[60] px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium ${
            toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
