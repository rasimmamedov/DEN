'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { TrendingUp, DollarSign } from 'lucide-react';
import { useAuth, canAccessAnalytics } from '@/lib/auth';

interface TopDish {
  name: string;
  orders: number;
  revenue: number;
  margin: number;
}

interface CostDish {
  name: string;
  cost: number;
  price: number;
  margin_pct: number;
}

interface ChefAnalytics {
  average_margin: number;
  top_dishes: TopDish[];
  cost_dishes: CostDish[];
  margin_distribution: { name: string; value: number }[];
}

const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function ChefAnalyticsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<ChefAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && !canAccessAnalytics(user)) {
      router.replace('/recipes');
      return;
    }
    const fetchData = async () => {
      try {
        const res = await fetch('/api/analytics/chef');
        if (res.ok) {
          setData(await res.json());
        } else {
          setData({
            average_margin: 0,
            top_dishes: [],
            cost_dishes: [],
            margin_distribution: [],
          });
        }
      } catch {
        setData({
          average_margin: 0,
          top_dishes: [],
          cost_dishes: [],
          margin_distribution: [],
        });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, router]);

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
        <h1 className="text-3xl font-bold text-gray-900">Аналитика шеф-повара</h1>
        <p className="text-gray-500 mt-1">Калькуляции, маржинальность и топ блюд</p>
      </div>

      {/* Average Margin Card */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-6 text-white mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
          <span className="text-blue-200 font-medium">Средняя маржа по меню</span>
        </div>
        <p className="text-5xl font-bold">{(data?.average_margin ?? 0).toFixed(1)}%</p>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Top Dishes Bar Chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Топ блюд по заказам</h2>
          {(data?.top_dishes?.length ?? 0) > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data!.top_dishes} layout="vertical" barSize={20}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                <XAxis type="number" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  stroke="#9ca3af"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  width={120}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '13px' }}
                  formatter={(value: number, name: string) => [
                    name === 'orders' ? `${value} заказов` : `${formatAmount(value)} ₸`,
                    name === 'orders' ? 'Заказы' : 'Выручка',
                  ]}
                />
                <Bar dataKey="orders" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[300px] text-gray-400 text-sm">
              Нет данных
            </div>
          )}
        </div>

        {/* Margin Distribution Pie Chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Распределение маржи</h2>
          {(data?.margin_distribution?.length ?? 0) > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={data!.margin_distribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={110}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {data!.margin_distribution.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '13px' }}
                  formatter={(value: number) => [`${formatAmount(value)} ₸`, 'Маржа']}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[300px] text-gray-400 text-sm">
              Нет данных
            </div>
          )}
        </div>
      </div>

      {/* Top Dishes Table */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Топ блюд по продажам</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Блюдо</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Заказы</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Выручка</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Маржа</th>
              </tr>
            </thead>
            <tbody>
              {(data?.top_dishes ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-400">Нет данных</td>
                </tr>
              ) : (
                data!.top_dishes.map((dish, i) => (
                  <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{dish.name}</td>
                    <td className="px-4 py-3 text-right text-gray-700">{dish.orders}</td>
                    <td className="px-4 py-3 text-right text-gray-700">{formatAmount(dish.revenue)} ₸</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`font-semibold ${dish.margin >= 30 ? 'text-green-600' : dish.margin >= 15 ? 'text-amber-600' : 'text-red-600'}`}>
                        {dish.margin.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cost Calculation Table */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Калькуляции рецептов</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Блюдо</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Себестоимость</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Цена</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Маржа %</th>
              </tr>
            </thead>
            <tbody>
              {(data?.cost_dishes ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-400">Нет данных</td>
                </tr>
              ) : (
                data!.cost_dishes.map((dish, i) => (
                  <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{dish.name}</td>
                    <td className="px-4 py-3 text-right text-gray-700">{formatAmount(dish.cost)} ₸</td>
                    <td className="px-4 py-3 text-right text-gray-700">{formatAmount(dish.price)} ₸</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${dish.margin_pct >= 30 ? 'bg-green-500' : dish.margin_pct >= 15 ? 'bg-amber-500' : 'bg-red-500'}`}
                            style={{ width: `${Math.min(dish.margin_pct, 100)}%` }}
                          />
                        </div>
                        <span className={`font-semibold ${dish.margin_pct >= 30 ? 'text-green-600' : dish.margin_pct >= 15 ? 'text-amber-600' : 'text-red-600'}`}>
                          {dish.margin_pct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
