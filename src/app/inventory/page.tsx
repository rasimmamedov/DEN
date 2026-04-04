'use client';

import React, { useState, useEffect } from 'react';
import { Package, AlertTriangle, TrendingDown, X, ShoppingCart, MapPin, Check } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuth, canManageInventory } from '@/lib/auth';

interface InventoryItem {
  id: string;
  name: string;
  zone: string;
  amount: number;
  unit: string;
  min_stock: number;
  daily_usage?: number;
  supplier?: string;
  supplyDays?: number;
}

interface SupplierOrder {
  id: string;
  supplier: string;
  items: string;
  deliveryDate: string;
  deliveryStatus: string;
  timingStatus: string;
  route?: string;
}

interface ConsumptionDataPoint {
  day: string;
  amount: number;
}


function generateConsumptionData(amount: number, daysLeft: number, itemId: string): ConsumptionDataPoint[] {
  const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const data: ConsumptionDataPoint[] = [];
  const seed = parseInt(itemId, 10) || itemId.length;
  const dailyUsage = amount / Math.max(daysLeft, 0.5);

  // Generate consistent data using seeded random
  for (let i = 0; i < 7; i++) {
    const variation = 0.8 + seededRandom(seed * 100 + i * 7) * 0.4;
    const dayUsage = dailyUsage * variation;
    data.push({
      day: days[i],
      amount: Math.max(0, +(dayUsage).toFixed(2)),
    });
  }

  return data;
}


function getStatus(item: InventoryItem): 'критично' | 'мало' | '' {
  const minStock = item.min_stock || 0;
  if (minStock > 0) {
    if (item.amount <= minStock * 0.5) return 'критично';
    if (item.amount <= minStock * 1.5) return 'мало';
  }
  if (item.amount <= 3) return 'критично';
  return '';
}

// Deterministic hash for consistent "days left" per item
function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function getDaysLeft(item: InventoryItem): string {
  if (item.daily_usage && item.daily_usage > 0) {
    const days = item.amount / item.daily_usage;
    return days.toFixed(1) + ' дн.';
  }
  // Deterministic daily usage based on item id
  const seed = parseInt(item.id, 10) || item.name.length;
  const baseUsage = 0.5 + seededRandom(seed) * 2.5; // 0.5-3.0 kg/day
  const days = item.amount / Math.max(baseUsage, 0.1);
  return days.toFixed(1) + ' дн.';
}

export default function InventoryPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [supplierOrders, setSupplierOrders] = useState<SupplierOrder[]>([]);
  const [activeTab, setActiveTab] = useState<'stock' | 'orders'>('stock');
  const [filterStatus, setFilterStatus] = useState('Все');
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [consumptionData, setConsumptionData] = useState<ConsumptionDataPoint[]>([]);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [reorderSent, setReorderSent] = useState(false);
  const [showReorderModal, setShowReorderModal] = useState(false);
  const [reorderQuantity, setReorderQuantity] = useState(0);
  const [reorderSupplier, setReorderSupplier] = useState('');
  const [suppliers, setSuppliers] = useState<any[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [invRes, ordRes] = await Promise.all([
        fetch('/api/inventory'),
        fetch('/api/supplier-orders').catch(() => null),
      ]);

      if (invRes.ok) {
        const data = await invRes.json();
        const mapped = data.map((item: any) => ({
          id: String(item.id),
          name: item.name || item.название || '',
          zone: item.zone || item.категория || 'Холодильник',
          amount: item.amount ?? item.количество ?? 0,
          unit: item.unit || item.единица || 'кг',
          min_stock: item.min_stock ?? item.минОстаток ?? 0,
          daily_usage: item.daily_usage,
          supplier: item.supplier || '',
          supplyDays: item.supplyDays || (parseInt(String(item.id), 10) % 5) + 2,
        }));
        setItems(mapped);
      }

      // Fetch supplier orders from API
      if (ordRes && ordRes.ok) {
        const ordData = await ordRes.json();
        setSupplierOrders(ordData.map((o: any) => ({
          id: String(o.id),
          supplier: o.supplier,
          items: o.items,
          deliveryDate: o.delivery_date || '',
          deliveryStatus: o.delivery_status || '',
          timingStatus: o.timing_status || '',
          route: o.route || '',
        })));
      }

      // Fetch suppliers list
      try {
        const suppRes = await fetch('/api/config/suppliers');
        if (suppRes.ok) {
          setSuppliers(await suppRes.json());
        }
      } catch {}
    } catch (error) {
      console.error('Error fetching inventory:', error);
    } finally {
      setLoading(false);
    }
  };

  const criticalCount = items.filter(i => getStatus(i) === 'критично').length;
  const lowCount = items.filter(i => getStatus(i) === 'мало').length;

  const handleSelectItem = (item: InventoryItem) => {
    setSelectedItem(item);
    setReorderSent(false);
    const daysLeft = parseFloat(getDaysLeft(item));
    setConsumptionData(generateConsumptionData(item.amount, daysLeft, item.id));
  };

  const isCritical = (value: number, threshold: number) => value <= threshold * 0.3 || value <= 1;

  if (!user || !canManageInventory(user)) {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Нет доступа. Только владелец и шеф-повар могут управлять складом.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="flex bg-gray-50" style={{ height: 'calc(100vh - 64px)' }}>
      <div className="flex-1 overflow-auto p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Склад и остатки</h1>
        <p className="text-gray-500 mt-1">Контроль и заказы поставщикам</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-3">
            <Package className="w-6 h-6 text-gray-400" />
            <div>
              <p className="text-3xl font-bold text-gray-900">{items.length}</p>
              <p className="text-sm text-gray-500">Всего</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-red-400" />
            <div>
              <p className="text-3xl font-bold text-red-600">{criticalCount}</p>
              <p className="text-sm text-gray-500">Критично</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-3">
            <TrendingDown className="w-6 h-6 text-amber-400" />
            <div>
              <p className="text-3xl font-bold text-amber-600">{lowCount}</p>
              <p className="text-sm text-gray-500">Мало</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-6">
        <button
          onClick={() => setActiveTab('stock')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'stock'
              ? 'bg-gray-900 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Остатки
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
            activeTab === 'orders'
              ? 'bg-gray-900 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Заказы поставщикам
          <span className={`px-1.5 py-0.5 rounded text-xs ${
            activeTab === 'orders' ? 'bg-white text-gray-900' : 'bg-gray-200 text-gray-700'
          }`}>
            {supplierOrders.length}
          </span>
        </button>
      </div>

      {activeTab === 'stock' && (
        <>
          {/* Filter by status */}
          <div className="mb-4">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm"
            >
              <option value="Все">Все</option>
              <option value="Критично">Критично</option>
              <option value="Мало">Мало</option>
            </select>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-500">Товар</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-500">Зона</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-gray-500">Остаток</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-gray-500">Хватит на</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-gray-500">Статус</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items
                  .filter(item => {
                    if (filterStatus === 'Все') return true;
                    const status = getStatus(item);
                    if (filterStatus === 'Критично') return status === 'критично';
                    if (filterStatus === 'Мало') return status === 'мало';
                    return true;
                  })
                  .map((item) => {
                    const status = getStatus(item);
                    const isSelected = selectedItem?.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => handleSelectItem(item)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50 hover:bg-blue-50'
                            : 'hover:bg-gray-50'
                        }`}
                      >
                        <td className="px-6 py-4 text-sm font-medium text-gray-900">{item.name}</td>
                        <td className="px-6 py-4 text-sm text-gray-600">{item.zone}</td>
                        <td className="px-6 py-4 text-sm text-gray-900 text-right font-medium">
                          {item.amount} {item.unit}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 text-right">
                          {getDaysLeft(item)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {status === 'критично' && (
                            <span className="px-2.5 py-1 bg-red-100 text-red-700 text-xs font-semibold rounded-full">
                              критично
                            </span>
                          )}
                          {status === 'мало' && (
                            <span className="px-2.5 py-1 bg-amber-100 text-amber-700 text-xs font-semibold rounded-full">
                              мало
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === 'orders' && (
        <div className="flex flex-col gap-4">
          {supplierOrders.map((order) => {
            const isLate = order.timingStatus === 'задерживаемся';
            const isWaiting = order.deliveryStatus === 'Ожидаем подтверждения';
            const isConfirmed = order.deliveryStatus === 'Подтверждён';
            const isInTransit = order.deliveryStatus === 'В пути';
            const isExpanded = expandedOrder === order.id;

            return (
              <div
                key={order.id}
                className="bg-white rounded-xl border border-gray-200 p-5 cursor-pointer transition-all hover:shadow-sm"
                onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
              >
                {/* Top row: supplier badge + status badges */}
                <div className="flex items-start justify-between mb-2">
                  <span className="inline-block bg-gray-100 text-gray-800 font-semibold text-sm px-3 py-1 rounded-full">
                    {order.supplier}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      isInTransit ? 'bg-blue-100 text-blue-700' :
                      isConfirmed ? 'bg-green-100 text-green-700' :
                      isWaiting ? 'bg-gray-100 text-gray-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {order.deliveryStatus}
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      isLate ? 'bg-red-100 text-red-700' :
                      order.timingStatus === 'успеваем' ? 'bg-green-100 text-green-700' :
                      order.timingStatus === 'по графику' ? 'bg-green-100 text-green-700' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {order.timingStatus}
                    </span>
                  </div>
                </div>

                {/* Items description */}
                <p className="text-sm text-gray-600 mb-1">{order.items}</p>

                {/* Delivery date */}
                {order.deliveryDate && (
                  <p className="text-sm text-gray-500">Ожидаемая доставка: {order.deliveryDate}</p>
                )}

                {/* Expandable map section */}
                {isExpanded && order.route && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <p className="text-sm font-bold text-gray-900 mb-3">{order.route}</p>
                    <div className="w-full h-48 bg-gray-100 rounded-lg overflow-hidden relative">
                      <img
                        src={`https://maps.googleapis.com/maps/api/staticmap?center=Kazakhstan&zoom=5&size=600x200&maptype=roadmap&key=placeholder`}
                        alt="Карта маршрута"
                        className="w-full h-full object-cover opacity-0"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                      {/* Fallback map placeholder */}
                      <div className="absolute inset-0 bg-gradient-to-br from-green-50 via-green-100 to-green-50 flex flex-col items-center justify-center">
                        <MapPin className="w-8 h-8 text-green-600 mb-2" />
                        <p className="text-sm font-medium text-green-800">{order.route}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                          <div className="h-0.5 w-24 bg-blue-400"></div>
                          <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* Right Side Panel */}
      {selectedItem && (
        <div className="w-96 bg-white border-l border-gray-200 flex flex-col h-full overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h2 className="text-lg font-bold text-gray-900">{selectedItem.name}</h2>
            <button
              onClick={() => setSelectedItem(null)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          {/* Subtitle */}
          <div className="px-6 pt-3 pb-1">
            <p className="text-sm text-gray-500">
              {selectedItem.zone} · {selectedItem.supplier}
            </p>
          </div>

          {/* Stat Cards */}
          <div className="px-6 py-3 grid grid-cols-2 gap-3">
            {/* Остаток */}
            <div className="border border-gray-200 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">ОСТАТОК</p>
              <p className={`text-lg font-bold ${
                isCritical(selectedItem.amount, selectedItem.min_stock)
                  ? 'text-red-600'
                  : 'text-gray-900'
              }`}>
                {selectedItem.amount} {selectedItem.unit}
              </p>
            </div>

            {/* Хватит на */}
            <div className="border border-gray-200 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">ХВАТИТ НА</p>
              <p className={`text-lg font-bold ${
                parseFloat(getDaysLeft(selectedItem)) < 3
                  ? 'text-red-600'
                  : 'text-gray-900'
              }`}>
                {getDaysLeft(selectedItem)}
              </p>
            </div>

            {/* Расход/день */}
            <div className="border border-gray-200 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">РАСХОД/ДЕНЬ</p>
              <p className="text-lg font-bold text-gray-900">
                {(selectedItem.amount / Math.max(parseFloat(getDaysLeft(selectedItem)), 0.1)).toFixed(2)}
              </p>
            </div>

            {/* Цикл поставки */}
            <div className="border border-gray-200 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">ЦИКЛ ПОСТАВКИ</p>
              <p className="text-lg font-bold text-gray-900">{selectedItem.supplyDays} дн.</p>
            </div>
          </div>

          {/* Consumption Chart */}
          <div className="px-6 py-2 flex-1 min-h-0 overflow-hidden">
            <h3 className="text-sm font-semibold text-gray-900 mb-2">Потребление</h3>
            {consumptionData.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={consumptionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="day"
                    stroke="#9ca3af"
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis
                    stroke="#9ca3af"
                    style={{ fontSize: '12px' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#fff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number | string) => [`${Number(value).toFixed(2)} ${selectedItem.unit}`, 'Остаток']}
                  />
                  <Line
                    type="monotone"
                    dataKey="amount"
                    stroke="#3b82f6"
                    dot={{ fill: '#3b82f6', r: 4 }}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Button */}
          <div className="px-6 py-4 border-t border-gray-200 shrink-0">
            <button
              onClick={() => {
                if (!selectedItem) return;
                const minStock = selectedItem.min_stock || 10;
                const qty = Math.ceil(minStock * 2 - selectedItem.amount);
                setReorderQuantity(Math.max(qty, 1));
                setReorderSupplier(selectedItem.supplier || '');
                setShowReorderModal(true);
              }}
              className="w-full flex items-center justify-center gap-2 font-semibold py-3 rounded-lg transition-all duration-200 bg-blue-600 hover:bg-blue-700 text-white"
            >
              <ShoppingCart className="w-5 h-5" />
              Дозаказать
            </button>
          </div>
        </div>
      )}

      {/* Reorder Modal */}
      {showReorderModal && selectedItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowReorderModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-900">Дозаказать: {selectedItem.name}</h3>
              <button onClick={() => setShowReorderModal(false)} className="p-1 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Остаток (read-only) */}
              <div>
                <label className="block text-sm text-gray-500 mb-1">Остаток</label>
                <div className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 font-medium">
                  {selectedItem.amount} {selectedItem.unit}
                </div>
              </div>

              {/* Количество */}
              <div>
                <label className="block text-sm text-gray-500 mb-1">Количество</label>
                <input
                  type="number"
                  min="1"
                  value={reorderQuantity}
                  onChange={e => setReorderQuantity(Number(e.target.value))}
                  className="w-full px-4 py-3 border border-gray-200 rounded-lg text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Поставщик */}
              <div>
                <label className="block text-sm text-gray-500 mb-1">Поставщик</label>
                <select
                  value={reorderSupplier}
                  onChange={e => setReorderSupplier(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 rounded-lg text-gray-900 font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none"
                >
                  {suppliers.map((s: any) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.city}, {s.delivery_days} дн.)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Оформить */}
            <button
              onClick={async () => {
                try {
                  const res = await fetch('/api/supplier-orders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      supplier: reorderSupplier,
                      items: `${selectedItem.name} ${reorderQuantity} ${selectedItem.unit}`,
                      item_id: selectedItem.id,
                    }),
                  });
                  if (!res.ok) throw new Error('Failed to create order');
                } catch (err) {
                  console.error('Reorder error:', err);
                }
                setShowReorderModal(false);
                setReorderSent(true);
                setTimeout(() => setReorderSent(false), 3000);
              }}
              className="w-full mt-6 flex items-center justify-center gap-2 font-semibold py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200"
            >
              Оформить
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
