'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShoppingCart, AlertTriangle, Package, X, Star,
  Truck, ChevronDown, Check, MapPin, Clock, Loader2,
} from 'lucide-react';
import { useAuth, canAccessAdmin } from '@/lib/auth';

/* ─── Типы ──────────────────────────────────────── */

interface ProcurementItem {
  id: number;
  ingredient: string;
  in_stock: number;
  needed_per_week: number;
  to_buy: number;
  unit: string;
  supplier: string;
  supplier_id?: number;
  estimated_cost: number;
  low_stock: boolean;
}

interface StockSupplier {
  id: number;
  name: string;
  city: string;
  delivery_days: number;
  rating: number;
  in_stock: boolean;
}

/* ─── Компонент выбора поставщика ────────────────── */

function SupplierDropdown({
  ingredient,
  currentSupplier,
  onSelect,
}: {
  ingredient: string;
  currentSupplier: string;
  onSelect: (s: StockSupplier) => void;
}) {
  const [open, setOpen] = useState(false);
  const [suppliers, setSuppliers] = useState<StockSupplier[]>([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Закрытие по клику вне dropdown
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadSuppliers = useCallback(async () => {
    if (suppliers.length > 0) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/suppliers/stock?ingredient=${encodeURIComponent(ingredient)}`);
      if (res.ok) {
        const json = await res.json();
        setSuppliers(json.data || []);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [ingredient, suppliers.length]);

  const handleOpen = () => {
    setOpen(!open);
    if (!open) loadSuppliers();
  };

  const renderStars = (rating: number) => {
    const full = Math.floor(rating);
    const stars = [];
    for (let i = 0; i < 5; i++) {
      stars.push(
        <Star
          key={i}
          className={`w-3 h-3 ${i < full ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
        />
      );
    }
    return stars;
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={handleOpen}
        className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-gray-100 transition-colors text-left w-full group"
      >
        <span className="text-gray-700 group-hover:text-gray-900 truncate flex-1">
          {currentSupplier || '—'}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-50 left-0 top-full mt-1 w-72 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
          <div className="px-3 py-2 bg-gray-50 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Выберите поставщика
            </p>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
            </div>
          ) : suppliers.length === 0 ? (
            <div className="px-3 py-4 text-sm text-gray-500 text-center">
              Поставщики не найдены
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto">
              {(() => {
                // AI-рекомендации
                const fastest = [...suppliers].filter(x => x.in_stock).sort((a, b) => a.delivery_days - b.delivery_days)[0];
                const bestRated = [...suppliers].filter(x => x.in_stock).sort((a, b) => b.rating - a.rating)[0];
                const getAiBadges = (s: StockSupplier) => {
                  const badges: { text: string; color: string }[] = [];
                  if (fastest && s.id === fastest.id && s.delivery_days <= 2)
                    badges.push({ text: 'Быстрая доставка', color: 'bg-purple-100 text-purple-700' });
                  if (bestRated && s.id === bestRated.id && s.rating >= 4)
                    badges.push({ text: 'Лучшие отзывы', color: 'bg-amber-100 text-amber-700' });
                  if (s.rating >= 4.5)
                    badges.push({ text: 'Высокое качество', color: 'bg-emerald-100 text-emerald-700' });
                  if (s.in_stock && s.delivery_days === 1)
                    badges.push({ text: 'Доставка сегодня', color: 'bg-blue-100 text-blue-700' });
                  return badges;
                };
                return suppliers.map((s) => {
                  const isActive = s.name === currentSupplier;
                  const badges = getAiBadges(s);
                  return (
                    <button
                      key={s.id}
                      onClick={() => { onSelect(s); setOpen(false); }}
                      className={`w-full px-3 py-2.5 text-left hover:bg-blue-50 transition-colors border-b border-gray-50 last:border-0 ${
                        isActive ? 'bg-blue-50' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-sm text-gray-900 flex items-center gap-1.5">
                          {s.name}
                          {isActive && <Check className="w-3.5 h-3.5 text-blue-600" />}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium px-1.5 py-0.5 rounded-full ${
                            s.in_stock ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${s.in_stock ? 'bg-green-500' : 'bg-red-500'}`} />
                          {s.in_stock ? 'В наличии' : 'Нет в наличии'}
                        </span>
                      </div>
                      {badges.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-1.5">
                          {badges.map((b, i) => (
                            <span key={i} className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${b.color}`}>
                              <Star className="w-2.5 h-2.5" /> {b.text}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" />
                          {s.city || '—'}
                        </span>
                        <span className="flex items-center gap-0.5">
                          {renderStars(s.rating)}
                          <span className="ml-0.5">{(s.rating || 0).toFixed(1)}</span>
                        </span>
                        <span className="flex items-center gap-0.5">
                          <Clock className="w-3 h-3" />
                          {s.delivery_days} дн.
                        </span>
                      </div>
                    </button>
                  );
                });
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Модалка подтверждения закупки ──────────────── */

function PurchaseModal({
  items,
  onConfirm,
  onClose,
  purchasing,
}: {
  items: ProcurementItem[];
  onConfirm: () => void;
  onClose: () => void;
  purchasing: boolean;
}) {
  // Группировка по поставщику
  const grouped: Record<string, ProcurementItem[]> = {};
  for (const item of items) {
    const key = item.supplier || 'Без поставщика';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(item);
  }

  const totalCost = items.reduce((sum, i) => sum + i.estimated_cost, 0);
  const formatAmount = (v: number) => v.toLocaleString('ru-RU');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col">
        {/* Заголовок */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Подтверждение закупки</h2>
            <p className="text-sm text-gray-500">{items.length} позиций у {Object.keys(grouped).length} поставщиков</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Содержимое */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {Object.entries(grouped).map(([supplierName, supplierItems]) => {
            const supplierTotal = supplierItems.reduce((s, i) => s + i.estimated_cost, 0);
            return (
              <div key={supplierName} className="border border-gray-200 rounded-xl overflow-hidden">
                {/* Шапка поставщика */}
                <div className="flex items-center justify-between px-4 py-3 bg-gray-50">
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-blue-600" />
                    <span className="font-semibold text-sm text-gray-900">{supplierName}</span>
                  </div>
                  <span className="text-sm font-bold text-gray-900">
                    {formatAmount(supplierTotal)} ₸
                  </span>
                </div>
                {/* Товары */}
                <div className="divide-y divide-gray-100">
                  {supplierItems.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between px-4 py-2.5">
                      <div>
                        <span className="text-sm text-gray-900">{item.ingredient}</span>
                        <span className="text-xs text-gray-500 ml-2">
                          {formatAmount(item.to_buy)} {item.unit}
                        </span>
                      </div>
                      <span className="text-sm font-medium text-gray-700">
                        {formatAmount(item.estimated_cost)} ₸
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Подвал */}
        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-600">Итого:</span>
            <span className="text-xl font-bold text-gray-900">{formatAmount(totalCost)} ₸</span>
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors font-medium text-sm"
            >
              Отмена
            </button>
            <button
              onClick={onConfirm}
              disabled={purchasing}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-300 transition-colors font-medium text-sm"
            >
              {purchasing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Оформление...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Подтвердить закупку
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Основная страница ──────────────────────────── */

export default function ProcurementPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<ProcurementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [purchasing, setPurchasing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (user && !canAccessAdmin(user)) {
      router.replace('/recipes');
      return;
    }
    const fetchData = async () => {
      try {
        const res = await fetch('/api/forecast/procurement');
        if (res.ok) {
          const json = await res.json();
          const raw = json.data?.items || json.items || json.data || json || [];
          const list = Array.isArray(raw) ? raw : [];
          setItems(list.map((item: any, idx: number) => ({
            id: item.id ?? idx,
            ingredient: item.ingredient ?? '',
            in_stock: item.in_stock ?? item.currentStock ?? 0,
            needed_per_week: item.needed_per_week ?? item.neededPerWeek ?? 0,
            to_buy: item.to_buy ?? item.toBuy ?? 0,
            unit: item.unit ?? '',
            supplier: item.supplier ?? '',
            supplier_id: item.supplier_id ?? undefined,
            estimated_cost: item.estimated_cost ?? item.estimatedCost ?? 0,
            low_stock: item.low_stock ?? item.lowStock ?? (item.toBuy ?? item.to_buy ?? 0) > 0,
          })));
        } else {
          setItems([]);
        }
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, router]);

  const toggleItem = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((i) => i.id)));
    }
  };

  const handleSupplierChange = (itemId: number, supplier: StockSupplier) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, supplier: supplier.name, supplier_id: supplier.id }
          : item
      )
    );
  };

  const selectedItems = items.filter((i) => selected.has(i.id));

  const handleQuickPurchase = () => {
    if (selected.size === 0) return;
    setShowModal(true);
  };

  const confirmPurchase = async () => {
    setPurchasing(true);
    try {
      const res = await fetch('/api/admin/quick-purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: selectedItems.map((i) => ({
            name: i.ingredient,
            amount: i.to_buy,
            unit: i.unit,
            supplier: i.supplier,
            supplier_id: i.supplier_id,
            estimated_cost: i.estimated_cost,
          })),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const orderCount = json.data?.orders?.length ?? 1;
        showToast(`Создано ${orderCount} заказов на ${selected.size} позиций`, 'success');
        setSelected(new Set());
        setShowModal(false);
      } else {
        const err = await res.json();
        showToast(err.error || 'Ошибка при оформлении закупки', 'error');
      }
    } catch {
      showToast('Ошибка сети', 'error');
    } finally {
      setPurchasing(false);
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const formatAmount = (v: number | undefined | null) => (v ?? 0).toLocaleString('ru-RU');

  const totalCost = selectedItems.reduce((sum, i) => sum + i.estimated_cost, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      {/* Заголовок */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Прогноз закупок</h1>
          <p className="text-gray-500 mt-1">На основе прогноза спроса на неделю</p>
        </div>
        {selected.size > 0 && (
          <button
            onClick={handleQuickPurchase}
            className="flex items-center gap-2 px-5 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-sm"
          >
            <ShoppingCart className="w-5 h-5" />
            Быстрая закупка ({selected.size}) — {formatAmount(totalCost)} ₸
          </button>
        )}
      </div>

      {/* Таблица */}
      {items.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 text-lg font-medium">Нет данных для прогноза</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={selected.size === items.length && items.length > 0}
                      onChange={toggleAll}
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Ингредиент</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">На складе</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Нужно/нед</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Докупить</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Поставщик</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Стоимость</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                      item.low_stock ? 'bg-red-50/50' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(item.id)}
                        onChange={() => toggleItem(item.id)}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {item.low_stock && <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />}
                        <span className={`font-medium ${item.low_stock ? 'text-red-700' : 'text-gray-900'}`}>
                          {item.ingredient}
                        </span>
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-right ${item.low_stock ? 'text-red-600 font-semibold' : 'text-gray-700'}`}>
                      {formatAmount(item.in_stock)} {item.unit}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-700">
                      {formatAmount(item.needed_per_week)} {item.unit}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={`font-semibold ${item.to_buy > 0 ? 'text-amber-600' : 'text-green-600'}`}>
                        {item.to_buy > 0 ? `${formatAmount(item.to_buy)} ${item.unit}` : 'Достаточно'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <SupplierDropdown
                        ingredient={item.ingredient}
                        currentSupplier={item.supplier}
                        onSelect={(s) => handleSupplierChange(item.id, s)}
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">
                      {formatAmount(item.estimated_cost)} ₸
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Модалка подтверждения */}
      {showModal && (
        <PurchaseModal
          items={selectedItems}
          onConfirm={confirmPurchase}
          onClose={() => setShowModal(false)}
          purchasing={purchasing}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium flex items-center gap-2 ${
            toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          }`}
        >
          {toast.type === 'success' ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.message}
        </div>
      )}
    </div>
  );
}
