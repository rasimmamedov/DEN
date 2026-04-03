'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DollarSign, ShoppingCart, Package, Download, Calendar } from 'lucide-react';
import { useAuth, canAccessAdmin } from '@/lib/auth';

interface ReportCard {
  type: string;
  title: string;
  description: string;
  icon: typeof DollarSign;
  color: string;
  iconBg: string;
}

const REPORTS: ReportCard[] = [
  {
    type: 'revenue',
    title: 'Отчёт по выручке',
    description: 'Детальная выручка по дням, блюдам и категориям за выбранный период',
    icon: DollarSign,
    color: 'text-green-600',
    iconBg: 'bg-green-100',
  },
  {
    type: 'orders',
    title: 'Отчёт по заказам',
    description: 'Количество заказов, средний чек, статусы и динамика за период',
    icon: ShoppingCart,
    color: 'text-blue-600',
    iconBg: 'bg-blue-100',
  },
  {
    type: 'inventory',
    title: 'Отчёт по складу',
    description: 'Движение товаров, остатки, списания и закупки за период',
    icon: Package,
    color: 'text-amber-600',
    iconBg: 'bg-amber-100',
  },
];

export default function AdminReportsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [dates, setDates] = useState<Record<string, { from: string; to: string }>>({
    revenue: { from: '', to: '' },
    orders: { from: '', to: '' },
    inventory: { from: '', to: '' },
  });
  const [downloading, setDownloading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (user && !canAccessAdmin(user)) {
      router.replace('/recipes');
    }
  }, [user, router]);

  const updateDate = (type: string, field: 'from' | 'to', value: string) => {
    setDates((prev) => ({
      ...prev,
      [type]: { ...prev[type], [field]: value },
    }));
  };

  const handleDownload = async (type: string) => {
    const { from, to } = dates[type];
    if (!from || !to) {
      showToast('Укажите период (от и до)', 'error');
      return;
    }

    setDownloading(type);
    try {
      const params = new URLSearchParams({ type, format: 'csv', from, to });
      const res = await fetch(`/api/reports/export?${params.toString()}`);

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Ошибка сервера' }));
        showToast(err.error || 'Ошибка при генерации отчёта', 'error');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report-${type}-${from}-${to}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Отчёт скачан', 'success');
    } catch {
      showToast('Ошибка сети', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Отчёты</h1>
        <p className="text-gray-500 mt-1">Экспорт данных за выбранный период</p>
      </div>

      {/* Report Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {REPORTS.map((report) => {
          const Icon = report.icon;
          const isLoading = downloading === report.type;
          return (
            <div
              key={report.type}
              className="bg-white rounded-xl border border-gray-200 p-6 flex flex-col"
            >
              {/* Icon + title */}
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 ${report.iconBg} rounded-xl flex items-center justify-center ${report.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-gray-900">{report.title}</h2>
              </div>

              <p className="text-sm text-gray-500 mb-5 flex-1">{report.description}</p>

              {/* Date inputs */}
              <div className="space-y-3 mb-4">
                <div>
                  <label className="text-xs text-gray-500 font-medium mb-1 block">От</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="date"
                      value={dates[report.type].from}
                      onChange={(e) => updateDate(report.type, 'from', e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-medium mb-1 block">До</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="date"
                      value={dates[report.type].to}
                      onChange={(e) => updateDate(report.type, 'to', e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
              </div>

              {/* Download button */}
              <button
                onClick={() => handleDownload(report.type)}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-blue-300 transition-colors font-medium text-sm"
              >
                <Download className="w-4 h-4" />
                {isLoading ? 'Генерация...' : 'Скачать CSV'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium ${
            toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
