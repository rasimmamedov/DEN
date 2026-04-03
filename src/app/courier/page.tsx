'use client';

import { useState, useEffect, useRef } from 'react';
import {
  MapPin,
  Clock,
  Camera,
  Navigation,
  Package,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface Delivery {
  id: number;
  order_number: string;
  address: string;
  status: 'Назначена' | 'Забрана' | 'В пути' | 'Доставлена';
  deadline: string;
  kitchen_name: string;
  customer_name: string;
  customer_phone: string;
  items_count: number;
  total: number;
}

const STATUS_COLORS: Record<string, string> = {
  'Назначена': 'bg-blue-100 text-blue-700',
  'Забрана': 'bg-amber-100 text-amber-700',
  'В пути': 'bg-purple-100 text-purple-700',
  'Доставлена': 'bg-green-100 text-green-700',
};

export default function CourierDeliveriesPage() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [activeDelivery, setActiveDelivery] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchDeliveries();
  }, []);

  const fetchDeliveries = async () => {
    try {
      const res = await fetch('/api/courier/deliveries');
      if (res.ok) {
        const data = await res.json();
        setDeliveries(data.deliveries || data || []);
      } else {
        setDeliveries([]);
      }
    } catch {
      setDeliveries([]);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (deliveryId: number, newStatus: string, extraData?: { comment?: string; photo?: string }) => {
    try {
      const res = await fetch('/api/courier/deliveries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deliveryId, status: newStatus, ...extraData }),
      });
      if (res.ok) {
        setDeliveries((prev) =>
          prev.map((d) => (d.id === deliveryId ? { ...d, status: newStatus as Delivery['status'] } : d))
        );
        showToast(`Статус обновлён: ${newStatus}`, 'success');
        setActiveDelivery(null);
        setComment('');
        setPhotoPreview(null);
      } else {
        showToast('Ошибка при обновлении', 'error');
      }
    } catch {
      showToast('Ошибка сети', 'error');
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setPhotoPreview(ev.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const getTimeRemaining = (deadline: string) => {
    if (!deadline) return null;
    const diff = new Date(deadline).getTime() - Date.now();
    if (diff <= 0) return { text: 'Просрочено', urgent: true };
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return { text: `${mins} мин`, urgent: mins < 15 };
    const hours = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return { text: `${hours}ч ${remainMins}м`, urgent: false };
  };

  const formatAmount = (amount: number) => amount.toLocaleString('ru-RU');

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const activeDeliveries = deliveries.filter((d) => d.status !== 'Доставлена');
  const hasDeliveries = activeDeliveries.length > 0;

  return (
    <div className="px-4 py-5">
      {/* Header */}
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Активные доставки</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {hasDeliveries ? `${activeDeliveries.length} доставок` : 'Нет активных доставок'}
        </p>
      </div>

      {/* Delivery cards */}
      {!hasDeliveries ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">Нет активных доставок</p>
          <p className="text-gray-400 text-sm mt-1">Новые заказы появятся здесь</p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeDeliveries.map((delivery) => {
            const timeInfo = getTimeRemaining(delivery.deadline);
            const isExpanded = activeDelivery === delivery.id;

            return (
              <div
                key={delivery.id}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden"
              >
                {/* Card header */}
                <div
                  className="p-4 cursor-pointer active:bg-gray-50"
                  onClick={() => setActiveDelivery(isExpanded ? null : delivery.id)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-gray-900">
                        #{delivery.order_number}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          STATUS_COLORS[delivery.status] || 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {delivery.status}
                      </span>
                    </div>
                    {timeInfo && (
                      <div
                        className={`flex items-center gap-1 text-xs font-medium ${
                          timeInfo.urgent ? 'text-red-600' : 'text-gray-500'
                        }`}
                      >
                        {timeInfo.urgent ? (
                          <AlertCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {timeInfo.text}
                      </div>
                    )}
                  </div>

                  <div className="flex items-start gap-2 mb-2">
                    <MapPin className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
                    <p className="text-sm text-gray-700">{delivery.address}</p>
                  </div>

                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>{delivery.kitchen_name}</span>
                    <span className="font-semibold text-gray-900">
                      {formatAmount(delivery.total)} ₸
                    </span>
                  </div>
                </div>

                {/* Expanded actions */}
                {isExpanded && (
                  <div className="border-t border-gray-100 p-4 space-y-3">
                    {/* Customer info */}
                    <div className="bg-gray-50 rounded-xl p-3">
                      <p className="text-xs text-gray-500 mb-1">Клиент</p>
                      <p className="text-sm font-medium text-gray-900">{delivery.customer_name}</p>
                      <a
                        href={`tel:${delivery.customer_phone}`}
                        className="text-sm text-blue-600 font-medium"
                      >
                        {delivery.customer_phone}
                      </a>
                    </div>

                    {/* Action buttons based on status */}
                    {delivery.status === 'Назначена' && (
                      <div className="space-y-2">
                        {/* Photo for pickup */}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={handlePhotoSelect}
                        />
                        {photoPreview && (
                          <div className="relative">
                            <img
                              src={photoPreview}
                              alt="Фото"
                              className="w-full h-32 object-cover rounded-xl"
                            />
                            <button
                              onClick={() => setPhotoPreview(null)}
                              className="absolute top-2 right-2 w-6 h-6 bg-black/50 rounded-full flex items-center justify-center text-white text-xs"
                            >
                              ✕
                            </button>
                          </div>
                        )}
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium active:bg-gray-200 transition-colors"
                        >
                          <Camera className="w-4 h-4" />
                          Сделать фото при получении
                        </button>
                        <button
                          onClick={() => updateStatus(delivery.id, 'Забрана', { photo: photoPreview || undefined })}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-xl text-sm font-semibold active:bg-blue-700 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Забрал заказ
                        </button>
                      </div>
                    )}

                    {delivery.status === 'Забрана' && (
                      <button
                        onClick={() => updateStatus(delivery.id, 'В пути')}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-purple-600 text-white rounded-xl text-sm font-semibold active:bg-purple-700 transition-colors"
                      >
                        <Navigation className="w-4 h-4" />
                        В пути
                      </button>
                    )}

                    {delivery.status === 'В пути' && (
                      <div className="space-y-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={handlePhotoSelect}
                        />
                        {photoPreview && (
                          <div className="relative">
                            <img
                              src={photoPreview}
                              alt="Фото"
                              className="w-full h-32 object-cover rounded-xl"
                            />
                            <button
                              onClick={() => setPhotoPreview(null)}
                              className="absolute top-2 right-2 w-6 h-6 bg-black/50 rounded-full flex items-center justify-center text-white text-xs"
                            >
                              ✕
                            </button>
                          </div>
                        )}
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium active:bg-gray-200 transition-colors"
                        >
                          <Camera className="w-4 h-4" />
                          Фото доставки
                        </button>
                        <textarea
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Комментарий к доставке..."
                          className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm resize-none h-20 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        />
                        <button
                          onClick={() =>
                            updateStatus(delivery.id, 'Доставлена', {
                              comment: comment || undefined,
                              photo: photoPreview || undefined,
                            })
                          }
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-xl text-sm font-semibold active:bg-green-700 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Доставил
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 left-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium text-center ${
            toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
