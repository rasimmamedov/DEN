'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  AlertTriangle,
  Lightbulb,
  Trash2,
  ShoppingCart,
  Package,
  ChefHat,
} from 'lucide-react';
import { useAuth, canAccessAnalytics } from '@/lib/auth';

/* ───── Types ───── */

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

interface DailyOrderTrend {
  date: string;
  orders: number;
  revenue: number;
}

interface InventoryAlert {
  name: string;
  amount: number;
  unit: string;
  min_stock: number;
}

interface RecipeSuggestion {
  name: string;
  cost: number;
  price: number;
  margin: number;
}

interface CategoryBreakdown {
  category: string;
  count: number;
  revenue: number;
}

interface WasteStat {
  name: string;
  total_wasted: number;
  unit: string;
}

interface ChefAnalytics {
  average_margin: number;
  top_dishes: TopDish[];
  cost_dishes: CostDish[];
  margin_distribution: { name: string; value: number }[];
  daily_orders_trend: DailyOrderTrend[];
  inventory_alerts: InventoryAlert[];
  recipe_suggestions: RecipeSuggestion[];
  category_breakdown: CategoryBreakdown[];
  waste_stats: WasteStat[];
}

const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
const BAR_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#ef4444', '#f97316'];

const EMPTY_DATA: ChefAnalytics = {
  average_margin: 0,
  top_dishes: [],
  cost_dishes: [],
  margin_distribution: [],
  daily_orders_trend: [],
  inventory_alerts: [],
  recipe_suggestions: [],
  category_breakdown: [],
  waste_stats: [],
};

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
          const json = await res.json();
          setData({ ...EMPTY_DATA, ...json });
        } else {
          setData(EMPTY_DATA);
        }
      } catch {
        setData(EMPTY_DATA);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, router]);

  const formatAmount = (v: number) => (v ?? 0).toLocaleString('ru-RU');
  const formatShortDate = (d: string) => {
    if (!d) return '';
    const date = new Date(d);
    return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  };

  /* Computed KPIs */
  const totalOrders14d = (data?.daily_orders_trend ?? []).reduce((s, d) => s + (d.orders ?? 0), 0);
  const totalRevenue14d = (data?.daily_orders_trend ?? []).reduce((s, d) => s + (d.revenue ?? 0), 0);
  const lowMarginCount = (data?.recipe_suggestions ?? []).length;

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
        <p className="text-gray-500 mt-1">Калькуляции, маржинальность, тренды и рекомендации</p>
      </div>

      {/* ═══ 1. KPI Summary Row ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Average Margin */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-sm text-gray-500 font-medium">Средняя маржа</span>
          </div>
          <p className={`text-3xl font-bold ${(data?.average_margin ?? 0) >= 25 ? 'text-green-600' : (data?.average_margin ?? 0) >= 15 ? 'text-amber-600' : 'text-red-600'}`}>
            {(data?.average_margin ?? 0).toFixed(1)}%
          </p>
        </div>

        {/* Total Orders 14d */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <ShoppingCart className="w-5 h-5 text-green-600" />
            </div>
            <span className="text-sm text-gray-500 font-medium">Заказов за 14 дн.</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{formatAmount(totalOrders14d)}</p>
        </div>

        {/* Revenue 14d */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-purple-600" />
            </div>
            <span className="text-sm text-gray-500 font-medium">Выручка за 14 дн.</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{formatAmount(totalRevenue14d)} <span className="text-lg text-gray-400">₸</span></p>
        </div>

        {/* Low Margin Dishes */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${lowMarginCount > 0 ? 'bg-red-100' : 'bg-gray-100'}`}>
              <TrendingDown className={`w-5 h-5 ${lowMarginCount > 0 ? 'text-red-600' : 'text-gray-400'}`} />
            </div>
            <span className="text-sm text-gray-500 font-medium">Низкая маржа</span>
          </div>
          <p className={`text-3xl font-bold ${lowMarginCount > 0 ? 'text-red-600' : 'text-gray-900'}`}>
            {lowMarginCount} <span className="text-lg text-gray-400">блюд</span>
          </p>
        </div>
      </div>

      {/* ═══ 2. Orders Trend AreaChart ═══ */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Тренд заказов за 14 дней</h2>
        {(data?.daily_orders_trend?.length ?? 0) > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={data!.daily_orders_trend}>
              <defs>
                <linearGradient id="gradOrders" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="date"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatShortDate}
              />
              <YAxis
                yAxisId="left"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '13px' }}
                labelFormatter={formatShortDate}
                formatter={(value: number, name: string) => [
                  name === 'orders' ? `${value} заказов` : `${formatAmount(value)} ₸`,
                  name === 'orders' ? 'Заказы' : 'Выручка',
                ]}
              />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="orders"
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#gradOrders)"
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="revenue"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#gradRevenue)"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex items-center justify-center h-[300px] text-gray-400 text-sm">
            Нет данных за последние 14 дней
          </div>
        )}
        {(data?.daily_orders_trend?.length ?? 0) > 0 && (
          <div className="flex items-center gap-6 mt-3 justify-center">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-xs text-gray-500">Заказы</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-xs text-gray-500">Выручка</span>
            </div>
          </div>
        )}
      </div>

      {/* ═══ 3. Alerts + Suggestions row ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Inventory Alerts */}
        <div className="bg-white rounded-xl border-2 border-amber-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold text-gray-900">Внимание: низкие остатки</h2>
          </div>
          {(data?.inventory_alerts?.length ?? 0) === 0 ? (
            <div className="text-center py-6">
              <Package className="w-10 h-10 text-gray-200 mx-auto mb-2" />
              <p className="text-gray-400 text-sm">Все остатки в норме</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data!.inventory_alerts.map((item, i) => {
                const pct = item.min_stock > 0 ? Math.min((item.amount / item.min_stock) * 100, 100) : 100;
                const barColor = pct < 30 ? 'bg-red-500' : pct < 60 ? 'bg-amber-500' : 'bg-green-500';
                const textColor = pct < 30 ? 'text-red-600' : pct < 60 ? 'text-amber-600' : 'text-green-600';
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-gray-900">{item.name}</span>
                      <span className={`text-xs font-semibold ${textColor}`}>
                        {item.amount} / {item.min_stock} {item.unit}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recipe Suggestions */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold text-gray-900">Рецепты для оптимизации</h2>
          </div>
          {(data?.recipe_suggestions?.length ?? 0) === 0 ? (
            <div className="text-center py-6">
              <ChefHat className="w-10 h-10 text-gray-200 mx-auto mb-2" />
              <p className="text-gray-400 text-sm">Все рецепты в хорошей марже</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data!.recipe_suggestions.map((r, i) => (
                <div key={i} className="bg-red-50 rounded-lg p-3 border border-red-100">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold text-gray-900">{r.name}</span>
                    <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-semibold">
                      {(r.margin ?? 0).toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-500 mb-1.5">
                    <span>Себестоимость: {formatAmount(r.cost ?? 0)} ₸</span>
                    <span>Цена: {formatAmount(r.price ?? 0)} ₸</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <TrendingDown className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <p className="text-xs text-red-600 italic">Рассмотрите повышение цены или снижение себестоимости</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ═══ 4. Charts Row: Category + Margin Distribution ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Category Breakdown Horizontal BarChart */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Выручка по категориям</h2>
          {(data?.category_breakdown?.length ?? 0) > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data!.category_breakdown} layout="vertical" barSize={22}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="#9ca3af"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  stroke="#9ca3af"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  width={100}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '13px' }}
                  formatter={(value: number, name: string) => [
                    name === 'revenue' ? `${formatAmount(value)} ₸` : `${value} заказов`,
                    name === 'revenue' ? 'Выручка' : 'Заказы',
                  ]}
                />
                <Bar dataKey="revenue" radius={[0, 6, 6, 0]}>
                  {data!.category_breakdown.map((_, i) => (
                    <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                  ))}
                </Bar>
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

      {/* ═══ 5. Top Dishes Bar Chart + Table ═══ */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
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
                        {(dish.margin ?? 0).toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ═══ 6. Waste Stats + Cost Calculation row ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Waste Stats */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Trash2 className="w-5 h-5 text-red-400" />
            <h2 className="text-lg font-bold text-gray-900">Списания / потери</h2>
          </div>
          {(data?.waste_stats?.length ?? 0) === 0 ? (
            <div className="text-center py-8">
              <Trash2 className="w-10 h-10 text-gray-200 mx-auto mb-2" />
              <p className="text-gray-400 text-sm">Списаний не зафиксировано</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left px-4 py-2.5 font-semibold text-gray-600">#</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Продукт</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-gray-600">Списано</th>
                  </tr>
                </thead>
                <tbody>
                  {data!.waste_stats.slice(0, 10).map((w, i) => (
                    <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-2.5 text-gray-400 text-xs">{i + 1}</td>
                      <td className="px-4 py-2.5 font-medium text-gray-900">{w.name}</td>
                      <td className="px-4 py-2.5 text-right text-red-600 font-semibold">
                        {(w.total_wasted ?? 0).toLocaleString('ru-RU')} {w.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Cost Calculation Table */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Калькуляции рецептов</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-2.5 font-semibold text-gray-600">Блюдо</th>
                  <th className="text-right px-4 py-2.5 font-semibold text-gray-600">Себест.</th>
                  <th className="text-right px-4 py-2.5 font-semibold text-gray-600">Цена</th>
                  <th className="text-right px-4 py-2.5 font-semibold text-gray-600">Маржа %</th>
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
                      <td className="px-4 py-2.5 font-medium text-gray-900">{dish.name}</td>
                      <td className="px-4 py-2.5 text-right text-gray-700">{formatAmount(dish.cost)} ₸</td>
                      <td className="px-4 py-2.5 text-right text-gray-700">{formatAmount(dish.price)} ₸</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${(dish.margin_pct ?? 0) >= 30 ? 'bg-green-500' : (dish.margin_pct ?? 0) >= 15 ? 'bg-amber-500' : 'bg-red-500'}`}
                              style={{ width: `${Math.min(dish.margin_pct ?? 0, 100)}%` }}
                            />
                          </div>
                          <span className={`font-semibold ${(dish.margin_pct ?? 0) >= 30 ? 'text-green-600' : (dish.margin_pct ?? 0) >= 15 ? 'text-amber-600' : 'text-red-600'}`}>
                            {(dish.margin_pct ?? 0).toFixed(1)}%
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
    </div>
  );
}
