'use client';

import { useState, useEffect } from 'react';
import { MapPin, CheckCircle2, Package } from 'lucide-react';

interface HistoryItem {
  id: number;
  order_number: string;
  address: string;
  status: string;
  total: number;
  completed_at: string;
  delivery_fee: number;
}

export default function CourierHistoryPage() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`/api/courier/history${query}`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data.history || data || []);
      } else {
        setHistory([]);
      }
    } catch {
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFilter = () => {
    fetchHistory();
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatAmount = (amount: number) => amount.toLocaleString('ru-RU');

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="px-4 py-5">
      {/* Header */}
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">История доставок</h1>
        <p className="text-sm text-gray-500 mt-0.5">Завершённые доставки</p>
      </div>

      {/* Date filter */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-5">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Фильтр по дате
        </p>
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <label className="text-xs text-gray-500 mb-1 block">От</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex-1">
            <label className="text-xs text-gray-500 mb-1 block">До</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={handleFilter}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium active:bg-blue-700 transition-colors shrink-0"
          >
            Найти
          </button>
        </div>
      </div>

      {/* History list */}
      {history.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">Нет завершённых доставок</p>
          <p className="text-gray-400 text-sm mt-1">История появится после первой доставки</p>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-gray-200 p-4"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  <span className="text-sm font-bold text-gray-900">
                    #{item.order_number}
                  </span>
                </div>
                <span className="text-xs text-gray-400">
                  {formatDate(item.completed_at)}
                </span>
              </div>

              <div className="flex items-start gap-2 mb-3">
                <MapPin className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
                <p className="text-sm text-gray-600">{item.address}</p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <div>
                  <span className="text-xs text-gray-500">Сумма заказа</span>
                  <p className="text-sm font-semibold text-gray-900">
                    {formatAmount(item.total)} ₸
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-gray-500">Ваш доход</span>
                  <p className="text-sm font-semibold text-green-600">
                    +{formatAmount(item.delivery_fee)} ₸
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                    item.status === 'Доставлена'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
