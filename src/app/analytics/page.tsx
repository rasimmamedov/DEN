'use client';

import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  Area,
  AreaChart,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Sparkles,
  DollarSign,
  ShoppingCart,
  BarChart3,
  AlertTriangle,
  X,
  ArrowUpRight,
} from 'lucide-react';

interface DishDetail {
  name: string;
  sales: number;
  revenue: string;
  margin: string;
  marginColor: string;
  trend: number[];
  recommendation?: string;
}

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [selectedDish, setSelectedDish] = useState<DishDetail | null>(null);
  const [analyticsData, setAnalyticsData] = useState<any>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await fetch('/api/analytics');
        if (res.ok) {
          setAnalyticsData(await res.json());
        }
      } catch (error) {
        console.error('Failed to fetch analytics:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  const kpiIcons = [
    <DollarSign key="d" className="w-5 h-5" />,
    <ShoppingCart key="s" className="w-5 h-5" />,
    <BarChart3 key="b" className="w-5 h-5" />,
    <AlertTriangle key="a" className="w-5 h-5" />,
  ];

  const kpis = (analyticsData?.kpis || []).map((k: any, i: number) => ({ ...k, icon: kpiIcons[i] || kpiIcons[0] }));
  const chartData = analyticsData?.chartData || [];
  const days = analyticsData?.heatmapDays || ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const hours = analyticsData?.heatmapHours || [];
  const heatmapGrid = analyticsData?.heatmapGrid || [];
  const topDishes = analyticsData?.topDishes || [];
  const weakDishes = analyticsData?.weakDishes || [];
  const recommendations = analyticsData?.recommendations || [];

  const getHeatColor = (value: number): string => {
    if (value >= 25) return 'bg-blue-800 text-white';
    if (value >= 20) return 'bg-blue-700 text-white';
    if (value >= 16) return 'bg-blue-600 text-white';
    if (value >= 12) return 'bg-blue-500 text-white';
    if (value >= 8) return 'bg-blue-300 text-blue-900';
    return 'bg-blue-100 text-blue-800';
  };

  const getRecBorderColor = (color: string) => {
    const map: Record<string, string> = {
      green: 'border-l-green-400 bg-green-50',
      red: 'border-l-red-400 bg-red-50',
      amber: 'border-l-amber-400 bg-amber-50',
    };
    return map[color] || 'border-l-gray-400 bg-gray-50';
  };

  const openDishModal = (dish: typeof topDishes[0] | typeof weakDishes[0]) => {
    setSelectedDish({
      name: dish.name,
      sales: dish.sales,
      revenue: 'revenue' in dish ? dish.revenue : dish.revenueShort,
      margin: dish.margin,
      marginColor: dish.marginColor,
      trend: dish.trend,
      recommendation: 'recommendation' in dish ? (dish as typeof weakDishes[0]).recommendation : undefined,
    });
  };

  const trendChartData = selectedDish
    ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day, i) => ({
        name: day,
        value: selectedDish.trend[i] || 0,
      }))
    : [];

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
        <h1 className="text-3xl font-bold text-gray-900">Аналитика и рекомендации</h1>
        <p className="text-gray-500 mt-1">Данные за последние 7 дней</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {kpis.map((kpi: any) => (
          <div key={kpi.label} className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center text-gray-500">
                {kpi.icon}
              </div>
              <div className={`flex items-center gap-0.5 text-sm font-medium ${kpi.positive ? 'text-green-600' : 'text-red-500'}`}>
                {kpi.positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                <span>{kpi.change}</span>
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{kpi.value}</p>
            <p className="text-sm text-gray-500 mt-0.5">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Revenue & Expenses Chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Выручка и расходы</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} barGap={2} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="name" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis
                stroke="#9ca3af"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
              />
              <Tooltip
                contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '13px' }}
                formatter={(value: number, name: string) => [
                  `${value.toLocaleString('ru-RU')} ₸`,
                  name === 'revenue' ? 'Выручка' : 'Расходы',
                ]}
              />
              <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} name="revenue" />
              <Bar dataKey="expenses" fill="#93c5fd" radius={[4, 4, 0, 0]} name="expenses" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Heatmap — hours on Y, days on X */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Заказы по часам</h2>
          <div className="overflow-x-auto">
            {/* Day headers */}
            <div className="flex mb-1">
              <div className="w-14 flex-shrink-0"></div>
              {days.map((d: string) => (
                <div key={d} className="flex-1 text-center text-xs text-gray-500 font-medium">{d}</div>
              ))}
            </div>
            {/* Hour rows */}
            {hours.map((hour: string, hi: number) => (
              <div key={hour} className="flex mb-0.5">
                <div className="w-14 flex-shrink-0 text-xs text-gray-500 font-medium flex items-center">{hour}</div>
                <div className="flex-1 grid gap-0.5" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                  {(heatmapGrid[hi] || []).map((v: number, di: number) => (
                    <div
                      key={di}
                      className={`rounded-sm flex items-center justify-center text-[10px] font-semibold h-7 ${getHeatColor(v)}`}
                      title={`${days[di]} ${hour}: ${v} заказов`}
                    >
                      {v}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom 3-column: TOP-5, Weak Positions, Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* TOP-5 */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">ТОП-5 блюд по выручке</h2>
          <div className="space-y-2">
            {topDishes.map((dish: any) => (
              <div
                key={dish.rank}
                onClick={() => openDishModal(dish)}
                className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors"
              >
                <span className="text-lg font-bold text-gray-400 w-5 text-center">{dish.rank}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 text-sm">{dish.name}</p>
                  <p className="text-xs text-gray-500">{dish.sales} продаж</p>
                </div>
                <div className="flex items-center gap-1">
                  <p className="font-bold text-gray-900 text-sm">{dish.revenueShort}</p>
                  {dish.trend[6] > dish.trend[0] ? (
                    <ArrowUpRight className="w-3.5 h-3.5 text-green-500" />
                  ) : (
                    <span className="text-gray-400 text-xs">—</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Weak Positions */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Слабые позиции</h2>
          <div className="space-y-3">
            {weakDishes.map((dish: any, idx: number) => (
              <div
                key={idx}
                onClick={() => openDishModal(dish)}
                className="flex items-center gap-3 p-4 bg-red-50 rounded-lg border border-red-100 cursor-pointer hover:bg-red-100 transition-colors"
              >
                <TrendingDown className="w-5 h-5 text-red-500 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 text-sm">{dish.name}</p>
                  <p className="text-xs text-red-600">{dish.sales} продаж · маржа {dish.margin}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recommendations */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold text-gray-900">Рекомендации</h2>
          </div>
          <div className="space-y-3">
            {recommendations.map((rec: any) => (
              <div key={rec.id} className={`border-l-4 rounded-lg p-3 ${getRecBorderColor(rec.color)}`}>
                <p className="text-xs text-gray-700 leading-relaxed">{rec.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Dish Detail Modal */}
      {selectedDish && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setSelectedDish(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold text-gray-900">{selectedDish.name}</h3>
              <button onClick={() => setSelectedDish(null)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Продажи</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{selectedDish.sales}</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Выручка</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{selectedDish.revenue}</p>
              </div>
              <div className={`rounded-lg p-3 border ${selectedDish.marginColor === 'text-red-600' ? 'bg-red-50 border-red-200' : 'bg-blue-50 border-blue-200'}`}>
                <p className={`text-[10px] font-semibold uppercase tracking-wider ${selectedDish.marginColor === 'text-red-600' ? 'text-red-500' : 'text-blue-500'}`}>Маржа</p>
                <p className={`text-xl font-bold mt-1 ${selectedDish.marginColor}`}>{selectedDish.margin}</p>
              </div>
            </div>

            {/* Trend Chart */}
            <p className="text-sm font-medium text-gray-700 mb-3">Динамика продаж (7 дней)</p>
            <div className="mb-4">
              <ResponsiveContainer width="100%" height={160}>
                <ComposedChart data={trendChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                  <XAxis dataKey="name" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '12px' }}
                    formatter={(value: number) => [`Продажи : ${value}`, '']}
                    labelFormatter={(label) => label}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    fill={selectedDish.marginColor === 'text-red-600' ? '#fee2e2' : '#dbeafe'}
                    stroke="none"
                  />
                  <Bar dataKey="value" fill={selectedDish.marginColor === 'text-red-600' ? '#fecaca' : '#bfdbfe'} radius={[2, 2, 0, 0]} barSize={30} />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={selectedDish.marginColor === 'text-red-600' ? '#dc2626' : '#3b82f6'}
                    strokeWidth={2}
                    dot={{ r: 3, fill: selectedDish.marginColor === 'text-red-600' ? '#dc2626' : '#3b82f6' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Recommendation (only for weak dishes) */}
            {selectedDish.recommendation && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-sm text-gray-700">{selectedDish.recommendation}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
