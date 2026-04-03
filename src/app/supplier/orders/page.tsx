'use client';

import { useState, useEffect } from 'react';
import { Package, Check, X, Truck, Filter } from 'lucide-react';

interface SupplierOrder {
  id: number;
  order_number: string;
  kitchen_name: string;
  items: { name: string; quantity: number; unit: string }[];
  total: number;
  status: string;
  delivery_date: string;
  created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
  'Новый': 'bg-blue-100 text-blue-800',
  'Подтверждён': 'bg-green-100 text-green-800',
  'Отклонён': 'bg-red-100 text-red-800',
  'Отправлен': 'bg-purple-100 text-purple-800',
  'Доставлен': 'bg-gray-100 text-gray-800',
};

const ALL_STATUSES = ['Все', 'Новый', 'Подтверждён', 'Отклонён', 'Отправлен', 'Доставлен'];

export default function SupplierOrdersPage() {
  const [orders, setOrders] = useState<SupplierOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('Все');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/supplier/orders');
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || data || []);
      } else {
        setOrders([]);
      }
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (orderId: number, newStatus: string) => {
    try {
      const res = await fetch('/api/supplier/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status: newStatus }),
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
        );
        showToast(`Заказ обновлён: ${newStatus}`, 'success');
      } else {
        showToast('Ошибка при обновлении заказа', 'error');
      }
    } catch {
      showToast('Ошибка сети', 'error');
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const filteredOrders =
    statusFilter === 'Все' ? orders : orders.filter((o) => o.status === statusFilter);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const formatAmount = (amount: number) => {
    return amount.toLocaleString('ru-RU');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Заказы</h1>
          <p className="text-gray-500 mt-1">Управление заказами от кухонь</p>
        </div>
      </div>

      {/* Status Filter */}
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <Filter className="w-4 h-4 text-gray-400" />
        {ALL_STATUSES.map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              statusFilter === status
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 text-lg font-medium">Нет заказов</p>
          <p className="text-gray-400 text-sm mt-1">
            {statusFilter !== 'Все'
              ? `Нет заказов со статусом "${statusFilter}"`
              : 'Заказы от кухонь появятся здесь'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-5 py-3 font-semibold text-gray-600">Номер</th>
                  <th className="text-left px-5 py-3 font-semibold text-gray-600">Кухня</th>
                  <th className="text-left px-5 py-3 font-semibold text-gray-600">Товары</th>
                  <th className="text-right px-5 py-3 font-semibold text-gray-600">Сумма</th>
                  <th className="text-center px-5 py-3 font-semibold text-gray-600">Статус</th>
                  <th className="text-center px-5 py-3 font-semibold text-gray-600">
                    Дата доставки
                  </th>
                  <th className="text-center px-5 py-3 font-semibold text-gray-600">Действия</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-5 py-4 font-medium text-gray-900">
                      #{order.order_number}
                    </td>
                    <td className="px-5 py-4 text-gray-700">{order.kitchen_name}</td>
                    <td className="px-5 py-4 text-gray-600">
                      <div className="max-w-[200px]">
                        {Array.isArray(order.items)
                          ? order.items
                              .map((item) => `${item.name} x${item.quantity} ${item.unit || ''}`.trim())
                              .join(', ')
                          : '—'}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right font-semibold text-gray-900">
                      {formatAmount(order.total)} ₸
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                          STATUS_COLORS[order.status] || 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-center text-gray-600">
                      {formatDate(order.delivery_date)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center gap-2">
                        {order.status === 'Новый' && (
                          <>
                            <button
                              onClick={() => updateStatus(order.id, 'Подтверждён')}
                              className="flex items-center gap-1 px-3 py-1.5 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors text-xs font-medium"
                              title="Подтвердить"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Подтвердить
                            </button>
                            <button
                              onClick={() => updateStatus(order.id, 'Отклонён')}
                              className="flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors text-xs font-medium"
                              title="Отклонить"
                            >
                              <X className="w-3.5 h-3.5" />
                              Отклонить
                            </button>
                          </>
                        )}
                        {order.status === 'Подтверждён' && (
                          <button
                            onClick={() => updateStatus(order.id, 'Отправлен')}
                            className="flex items-center gap-1 px-3 py-1.5 bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition-colors text-xs font-medium"
                            title="Отправить"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            Отправить
                          </button>
                        )}
                        {(order.status === 'Отклонён' ||
                          order.status === 'Отправлен' ||
                          order.status === 'Доставлен') && (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium transition-all ${
            toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
