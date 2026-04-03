'use client';

import { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Package } from 'lucide-react';

interface MonthlyOrders {
  month: string;
  orders: number;
  revenue: number;
}

interface TopProduct {
  name: string;
  orders: number;
  revenue: number;
  unit: string;
}

interface MonthlyRating {
  month: string;
  rating: number;
}

interface ReportsData {
  monthly_orders: MonthlyOrders[];
  top_products: TopProduct[];
  monthly_rating: MonthlyRating[];
}

export default function SupplierReportsPage() {
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/supplier/reports');
        if (res.ok) {
          setData(await res.json());
        } else {
          setData({ monthly_orders: [], top_products: [], monthly_rating: [] });
        }
      } catch {
        setData({ monthly_orders: [], top_products: [], monthly_rating: [] });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const formatAmount = (v: number) => v.toLocaleString('ru-RU');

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
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Отчёты</h1>
        <p className="text-gray-500 mt-1">Аналитика заказов, товаров и рейтинга</p>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Orders by month */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Заказы по месяцам</h2>
          {(data?.monthly_orders?.length ?? 0) > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data!.monthly_orders} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="month" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '13px' }}
                  formatter={(value: number, name: string) => [
                    name === 'orders' ? `${value} заказов` : `${formatAmount(value)} ₸`,
                    name === 'orders' ? 'Заказы' : 'Выручка',
                  ]}
                />
                <Bar dataKey="orders" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[300px] text-gray-400 text-sm">
              Нет данных
            </div>
          )}
        </div>

        {/* Rating by month */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Рейтинг по месяцам</h2>
          {(data?.monthly_rating?.length ?? 0) > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={data!.monthly_rating}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="month" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} domain={[0, 5]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '13px' }}
                  formatter={(value: number) => [`${value.toFixed(1)} / 5.0`, 'Рейтинг']}
                />
                <Line
                  type="monotone"
                  dataKey="rating"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#f59e0b' }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[300px] text-gray-400 text-sm">
              Нет данных
            </div>
          )}
        </div>
      </div>

      {/* Top products table */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Топ товаров</h2>
        {(data?.top_products?.length ?? 0) === 0 ? (
          <div className="text-center py-8">
            <Package className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-400 text-sm">Нет данных</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">#</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Товар</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Заказы</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Выручка</th>
                </tr>
              </thead>
              <tbody>
                {data!.top_products.map((product, i) => (
                  <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-400 font-bold">{i + 1}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {product.name}
                      {product.unit && (
                        <span className="text-xs text-gray-400 ml-1">({product.unit})</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-700">{product.orders}</td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">
                      {formatAmount(product.revenue)} ₸
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
