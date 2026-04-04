'use client';

import { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ShoppingCart,
  DollarSign,
  BarChart3,
} from 'lucide-react';

interface WeeklyForecastDay {
  day: string;
  expectedOrders: number;
  expectedRevenue: number;
}

interface TopProduct {
  name: string;
  expectedQty: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
}

interface ForecastSummary {
  totalExpectedOrders: number;
  totalExpectedRevenue: number;
  growthPercent: number;
}

interface ForecastData {
  weeklyForecast: WeeklyForecastDay[];
  topProducts: TopProduct[];
  summary: ForecastSummary;
}

const EMPTY_DATA: ForecastData = {
  weeklyForecast: [],
  topProducts: [],
  summary: { totalExpectedOrders: 0, totalExpectedRevenue: 0, growthPercent: 0 },
};

export default function SupplierForecastsPage() {
  const [data, setData] = useState<ForecastData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/supplier/forecasts');
        if (res.ok) {
          const json = await res.json();
          setData(json.data ?? EMPTY_DATA);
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
  }, []);

  const formatAmount = (v: number) => v.toLocaleString('ru-RU');

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const summary = data?.summary ?? EMPTY_DATA.summary;
  const growthPositive = summary.growthPercent >= 0;

  const cards = [
    {
      label: 'Ожидаемых заказов',
      value: formatAmount(summary.totalExpectedOrders),
      icon: ShoppingCart,
      iconBg: 'bg-blue-100',
      iconColor: 'text-blue-600',
    },
    {
      label: 'Ожидаемый доход',
      value: `${formatAmount(summary.totalExpectedRevenue)} \u20B8`,
      icon: DollarSign,
      iconBg: 'bg-green-100',
      iconColor: 'text-green-600',
    },
    {
      label: 'Рост',
      value: `${growthPositive ? '+' : ''}${summary.growthPercent}%`,
      icon: growthPositive ? TrendingUp : TrendingDown,
      iconBg: growthPositive ? 'bg-green-100' : 'bg-red-100',
      iconColor: growthPositive ? 'text-green-600' : 'text-red-600',
      valueColor: growthPositive ? 'text-green-600' : 'text-red-600',
    },
  ];

  const trendIcon = (trend: string) => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'down':
        return <TrendingDown className="w-4 h-4 text-red-500" />;
      default:
        return <Minus className="w-4 h-4 text-gray-400" />;
    }
  };

  const trendLabel = (trend: string) => {
    switch (trend) {
      case 'up':
        return <span className="text-green-600 text-xs font-medium">Рост</span>;
      case 'down':
        return <span className="text-red-600 text-xs font-medium">Снижение</span>;
      default:
        return <span className="text-gray-500 text-xs font-medium">Стабильно</span>;
    }
  };

  return (
    <div className="p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Прогноз спроса</h1>
        <p className="text-gray-500 mt-1">Ожидаемые заказы на следующую неделю</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <div className={`w-9 h-9 ${card.iconBg} rounded-lg flex items-center justify-center ${card.iconColor}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className={`text-2xl font-bold ${'valueColor' in card && card.valueColor ? card.valueColor : 'text-gray-900'}`}>
                {card.value}
              </p>
              <p className="text-sm text-gray-500 mt-0.5">{card.label}</p>
            </div>
          );
        })}
      </div>

      {/* Weekly chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-5 h-5 text-gray-600" />
          <h2 className="text-lg font-bold text-gray-900">Прогноз по дням</h2>
        </div>

        {(!data?.weeklyForecast || data.weeklyForecast.length === 0) ? (
          <div className="text-center py-8 text-gray-400">Нет данных для прогноза</div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.weeklyForecast} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize: 13, fill: '#6b7280' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 13, fill: '#6b7280' }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 13, fill: '#6b7280' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid #e5e7eb',
                  fontSize: '13px',
                }}
                formatter={(value: number, name: string) => {
                  if (name === 'expectedOrders') return [value, 'Заказы'];
                  return [`${formatAmount(value)} \u20B8`, 'Доход'];
                }}
              />
              <Bar yAxisId="left" dataKey="expectedOrders" name="expectedOrders" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              <Bar yAxisId="right" dataKey="expectedRevenue" name="expectedRevenue" fill="#10B981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Top products table */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Топ товаров</h2>

        {(!data?.topProducts || data.topProducts.length === 0) ? (
          <div className="text-center py-8 text-gray-400">Нет данных</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Товар</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Ожидаемый объём</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Ед.изм</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Тренд</th>
                </tr>
              </thead>
              <tbody>
                {data.topProducts.map((product, idx) => (
                  <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-900 font-medium">{product.name}</td>
                    <td className="px-4 py-3 text-right text-gray-700">{formatAmount(product.expectedQty)}</td>
                    <td className="px-4 py-3 text-gray-500">{product.unit}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {trendIcon(product.trend)}
                        {trendLabel(product.trend)}
                      </div>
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
