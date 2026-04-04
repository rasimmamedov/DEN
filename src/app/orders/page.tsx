'use client';

import { useState, useEffect } from 'react';
import { ShoppingCart, Plus, Clock, ChevronRight, X, Check } from 'lucide-react';
import { useAuth } from '@/lib/auth';
const ToastNotification = ({ message, type }: { message: string; type: 'success' | 'error' }) => (
  <div className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium transition-all ${type === 'success' ? 'bg-green-500' : 'bg-red-500'}`}>
    {message}
  </div>
);

interface OrderItem {
  name: string;
  quantity: number;
  price: number;
}

interface Order {
  id: string;
  number: string;
  items: OrderItem[];
  total: number;
  status: 'Новый' | 'Готовится' | 'Готов' | 'Выдан' | 'Отменён';
  createdAt: string;
}


const STATUS_COLORS: Record<string, string> = {
  'Новый': 'bg-blue-100 text-blue-800 border-blue-300',
  'Готовится': 'bg-amber-100 text-amber-800 border-amber-300',
  'Готов': 'bg-purple-100 text-purple-800 border-purple-300',
  'Выдан': 'bg-green-100 text-green-800 border-green-300',
  'Отменён': 'bg-red-100 text-red-800 border-red-300',
};

const STATUS_BG_COLORS: Record<string, string> = {
  'Новый': '#3B82F6',
  'Готовится': '#F59E0B',
  'Готов': '#8B5CF6',
  'Выдан': '#10B981',
  'Отменён': '#EF4444',
};

const STATUS_FLOW: Record<string, string | null> = {
  'Новый': 'Готовится',
  'Готовится': 'Готов',
  'Готов': 'Выдан',
  'Выдан': null,
  'Отменён': null,
};

const STATUS_LABELS: Record<string, string> = {
  'Новый': 'Подтвердить заказ',
  'Готовится': 'Готов к выдаче',
  'Готов': 'Выдать заказ',
};

export default function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [loading, setLoading] = useState(true);
  const [dishes, setDishes] = useState<{ name: string; price: number }[]>([]);

  useEffect(() => {
    fetchOrders();
    fetchDishes();
  }, []);

  const fetchDishes = async () => {
    try {
      const res = await fetch('/api/config/dishes');
      if (res.ok) {
        const data = await res.json();
        setDishes(data.map((d: any) => ({ name: d.name, price: d.price })));
      }
    } catch {
      // Will use empty dishes array
    }
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/orders');
      if (response.ok) {
        const data = await response.json();
        const mapped = data.map((o: any) => ({
          id: String(o.id),
          number: o.number || o.order_number || `D-${o.id}`,
          items: o.items || [],
          total: o.total,
          status: o.status,
          createdAt: o.createdAt || o.created_at || new Date().toISOString(),
        }));
        setOrders(mapped);
        if (mapped.length > 0) {
          setSelectedOrder(mapped[0]);
        }
      }
    } catch (error) {
      console.error('Failed to fetch orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const simulateNewOrder = async () => {
    if (dishes.length === 0) return;
    try {
      let nextNumber = '1';
      try {
        const numberResponse = await fetch('/api/orders/next-number');
        if (numberResponse.ok) {
          const data = await numberResponse.json();
          nextNumber = data.next || data.number || String(orders.length + 4);
        } else {
          nextNumber = String((orders.length + 1).toString().padStart(3, '0'));
        }
      } catch {
        nextNumber = String((orders.length + 1).toString().padStart(3, '0'));
      }

      const numDishes = Math.floor(Math.random() * 3) + 1;
      const selectedDishes: OrderItem[] = [];
      let total = 0;

      for (let i = 0; i < numDishes; i++) {
        if (dishes.length === 0) return;
        const dish = dishes[Math.floor(Math.random() * dishes.length)];
        const quantity = Math.floor(Math.random() * 4) + 1;
        selectedDishes.push({
          name: dish.name,
          quantity,
          price: dish.price,
        });
        total += dish.price * quantity;
      }

      const orderNumber = typeof nextNumber === 'string' && nextNumber.startsWith('D-') ? nextNumber : `D-${String(nextNumber).padStart(3, '0')}`;

      const newOrder: Order = {
        id: Date.now().toString(),
        number: orderNumber,
        items: selectedDishes,
        total,
        status: 'Новый',
        createdAt: new Date().toISOString(),
      };

      const postResponse = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_number: orderNumber,
          table_info: 'Доставка',
          items: selectedDishes,
          total,
          status: 'Новый',
        }),
      });

      if (postResponse.ok) {
        setOrders([newOrder, ...orders]);
        setSelectedOrder(newOrder);
        showToast('Новый заказ создан!', 'success');
      }
    } catch (error) {
      console.error('Failed to create order:', error);
      showToast('Ошибка при создании заказа', 'error');
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/orders`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status: newStatus }),
      });

      if (response.ok) {
        setOrders(
          orders.map((order) =>
            order.id === orderId
              ? { ...order, status: newStatus as Order['status'] }
              : order
          )
        );
        setSelectedOrder(
          selectedOrder && selectedOrder.id === orderId
            ? { ...selectedOrder, status: newStatus as Order['status'] }
            : selectedOrder
        );
      }
    } catch (error) {
      console.error('Failed to update order:', error);
      showToast('Ошибка при обновлении заказа', 'error');
    }
  };

  const cancelOrder = async (orderId: string) => {
    try {
      const response = await fetch(`/api/orders`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status: 'Отменён' }),
      });

      if (response.ok) {
        setOrders(
          orders.map((order) =>
            order.id === orderId
              ? { ...order, status: 'Отменён' }
              : order
          )
        );
        if (selectedOrder?.id === orderId) {
          setSelectedOrder({ ...selectedOrder, status: 'Отменён' });
        }
      }
    } catch (error) {
      console.error('Failed to cancel order:', error);
      showToast('Ошибка при отмене заказа', 'error');
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('ru-KZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (user?.role === 'supplier' || user?.role === 'courier') {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Нет доступа.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">Загрузка...</div>
      </div>
    );
  }

  const formatAmount = (amount: number) => {
    return amount.toLocaleString('ru-RU');
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'Готов': return 'text-green-600';
      case 'Выдан': return 'text-gray-500';
      case 'Готовится':
      case 'В работе': return 'text-orange-500';
      case 'Новый': return 'text-blue-600';
      case 'Отменён': return 'text-red-500';
      default: return 'text-gray-600';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Готов': return '✓';
      case 'Выдан': return '↪';
      case 'Готовится':
      case 'В работе': return '→';
      case 'Новый': return '•';
      default: return '';
    }
  };

  const getTableInfo = (order: Order) => {
    // Try to extract table info from order data
    const tableNum = Math.floor(Math.random() * 15) + 1;
    return order.number.includes('D-') ? 'Доставка' : `Стол ${tableNum}`;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="p-6 md:p-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Заказы от клиентов</h1>
            <p className="text-gray-500 mt-1">Управление заказами и контроль остатков</p>
          </div>
          <button
            onClick={simulateNewOrder}
            className="flex items-center gap-2 px-5 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <Plus className="w-5 h-5" />
            Симулировать новый заказ
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex h-[calc(100vh-180px)]">
        {/* Orders List */}
        <div className="flex-1 overflow-y-auto border-r border-gray-200 bg-gray-50">
          <div className="p-6 md:p-8">
            <div className="space-y-3 max-w-2xl">
              {orders.length === 0 ? (
                <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-500">
                  Нет заказов
                </div>
              ) : (
                orders.map((order) => {
                  const orderNum = String(order.number || '');
                  const tableInfo = (order as any).table_info || (orderNum.includes('D-') ? 'Доставка' : `Стол ${(parseInt(order.id) || 1) + 5}`);
                  return (
                    <div
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className={`bg-white rounded-xl border-2 p-5 cursor-pointer hover:shadow-md transition-all ${
                        selectedOrder?.id === order.id
                          ? 'border-blue-500 shadow-md'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <span className="text-lg font-bold text-gray-900">#{order.number}</span>
                            <span className="px-2.5 py-0.5 bg-gray-100 text-gray-700 rounded text-sm font-medium">
                              {tableInfo}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600">
                            {Array.isArray(order.items)
                              ? order.items.map((item) => `${item.name} x${item.quantity}`).join(', ')
                              : String(order.items)}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0 ml-4">
                          <div className={`text-sm font-medium mb-1 ${getStatusStyle(order.status)}`}>
                            {getStatusIcon(order.status)} {order.status === 'Готовится' ? 'В работе' : order.status}
                          </div>
                          <div className="text-lg font-bold text-gray-900">
                            {formatAmount(order.total)} ₸
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Panel - Order Details */}
        {selectedOrder && (
          <div className="w-96 bg-white border-l border-gray-200 overflow-y-auto">
            <div className="p-6">
              {/* Order Header */}
              <div className="mb-6">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-2xl font-bold text-gray-900">#{selectedOrder.number}</span>
                  <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium">
                    {(() => {
                      const orderNum = String(selectedOrder.number || '');
                      const tableInfo = (selectedOrder as any).table_info || (orderNum.includes('D-') ? 'Доставка' : `Стол ${(parseInt(selectedOrder.id) || 1) + 5}`);
                      return tableInfo;
                    })()}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="mb-6 space-y-3 border-t border-gray-200 pt-4">
                {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 ? (
                  selectedOrder.items.map((item, idx) => {
                    const itemTotal = item.price * item.quantity;
                    return (
                      <div key={idx} className="flex items-center justify-between text-sm">
                        <div className="flex-1">
                          <p className="text-gray-900 font-medium">{item.name}</p>
                          <p className="text-gray-500 text-xs">x{item.quantity}</p>
                        </div>
                        <p className="text-gray-900 font-semibold">
                          {formatAmount(itemTotal)} ₸
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-gray-500 text-sm">Нет товаров в заказе</p>
                )}
              </div>

              {/* Total */}
              <div className="border-t border-gray-200 pt-4 mb-6">
                <div className="flex items-center justify-between">
                  <p className="text-gray-600 font-medium">Итого</p>
                  <p className="text-xl font-bold text-gray-900">
                    {formatAmount(selectedOrder.total)} ₸
                  </p>
                </div>
              </div>

              {/* Status and Actions */}
              <div className="space-y-3 border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-gray-600 font-medium">Статус</p>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${STATUS_COLORS[selectedOrder.status]}`}>
                    {selectedOrder.status === 'Готовится' ? 'В работе' : selectedOrder.status}
                  </span>
                </div>

                {STATUS_FLOW[selectedOrder.status] && (
                  <button
                    onClick={() => {
                      const nextStatus = STATUS_FLOW[selectedOrder.status];
                      if (nextStatus) {
                        updateOrderStatus(selectedOrder.id, nextStatus);
                      }
                    }}
                    className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm"
                  >
                    {STATUS_LABELS[selectedOrder.status] || 'Обновить статус'}
                  </button>
                )}

                {selectedOrder.status !== 'Отменён' && selectedOrder.status !== 'Выдан' && (
                  <button
                    onClick={() => cancelOrder(selectedOrder.id)}
                    className="w-full px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors font-medium text-sm"
                  >
                    Отменить заказ
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {toast && <ToastNotification message={toast.message} type={toast.type} />}
    </div>
  );
}
