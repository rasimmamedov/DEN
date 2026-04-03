'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Brain, Calendar, TrendingUp } from 'lucide-react';
import { useAuth, canAccessAnalytics } from '@/lib/auth';

interface DayForecast {
  day: string;
  total_orders: number;
  confidence: number;
}

interface DishForecast {
  name: string;
  mon: number;
  tue: number;
  wed: number;
  thu: number;
  fri: number;
  sat: number;
  sun: number;
  confidence: number;
}

interface ForecastData {
  days: DayForecast[];
  dishes: DishForecast[];
  chart_data: { name: string; forecast: number; previous: number }[];
}

const DAY_LABELS: Record<string, string> = {
  mon: 'Пн', tue: 'Вт', wed: 'Ср', thu: 'Чт', fri: 'Пт', sat: 'Сб', sun: 'Вс',
};

function ConfidenceBar({ value }: { value: number }) {
  const color = value >= 70 ? 'bg-green-500' : value >= 40 ? 'bg-amber-500' : 'bg-red-500';
  const textColor = value >= 70 ? 'text-green-700' : value >= 40 ? 'text-amber-700' : 'text-red-700';
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
      <span className={`text-xs font-semibold ${textColor}`}>{value}%</span>
    </div>
  );
}

export default function ForecastPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<ForecastData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && !canAccessAnalytics(user)) {
      router.replace('/recipes');
      return;
    }
    const fetchData = async () => {
      try {
        const res = await fetch('/api/forecast/demand');
        if (res.ok) {
          setData(await res.json());
        } else {
          setData({ days: [], dishes: [], chart_data: [] });
        }
      } catch {
        setData({ days: [], dishes: [], chart_data: [] });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, router]);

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
        <div className="flex items-center gap-3 mb-1">
          <Brain className="w-7 h-7 text-purple-600" />
          <h1 className="text-3xl font-bold text-gray-900">AI-прогноз спроса</h1>
        </div>
        <p className="text-gray-500 mt-1">Прогноз заказов на следующую неделю</p>
      </div>

      {/* Day forecast cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
        {(data?.days ?? []).map((day) => (
          <div key={day.day} className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-xs font-semibold text-gray-500 uppercase mb-1">{day.day}</p>
            <p className="text-2xl font-bold text-gray-900">{day.total_orders}</p>
            <p className="text-xs text-gray-400 mb-2">заказов</p>
            <ConfidenceBar value={day.confidence} />
          </div>
        ))}
        {(data?.days ?? []).length === 0 && (
          <div className="col-span-full bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
            Нет данных для прогноза
          </div>
        )}
      </div>

      {/* Line Chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Прогноз vs прошлая неделя</h2>
        {(data?.chart_data?.length ?? 0) > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data!.chart_data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="name" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '13px' }}
                formatter={(value: number, name: string) => [
                  `${value} заказов`,
                  name === 'forecast' ? 'Прогноз' : 'Прошлая неделя',
                ]}
              />
              <Legend
                formatter={(value) => (value === 'forecast' ? 'Прогноз' : 'Прошлая неделя')}
              />
              <Line
                type="monotone"
                dataKey="previous"
                stroke="#94a3b8"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ r: 3, fill: '#94a3b8' }}
              />
              <Line
                type="monotone"
                dataKey="forecast"
                stroke="#8b5cf6"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#8b5cf6' }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex items-center justify-center h-[300px] text-gray-400 text-sm">
            Нет данных для графика
          </div>
        )}
      </div>

      {/* Dish forecast table */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Прогноз по блюдам</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Блюдо</th>
                <th className="text-center px-3 py-3 font-semibold text-gray-600">Пн</th>
                <th className="text-center px-3 py-3 font-semibold text-gray-600">Вт</th>
                <th className="text-center px-3 py-3 font-semibold text-gray-600">Ср</th>
                <th className="text-center px-3 py-3 font-semibold text-gray-600">Чт</th>
                <th className="text-center px-3 py-3 font-semibold text-gray-600">Пт</th>
                <th className="text-center px-3 py-3 font-semibold text-gray-600">Сб</th>
                <th className="text-center px-3 py-3 font-semibold text-gray-600">Вс</th>
                <th className="text-center px-3 py-3 font-semibold text-gray-600">Уверенность</th>
              </tr>
            </thead>
            <tbody>
              {(data?.dishes ?? []).length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-gray-400">Нет данных</td>
                </tr>
              ) : (
                data!.dishes.map((dish, i) => (
                  <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">{dish.name}</td>
                    <td className="px-3 py-3 text-center text-gray-700">{dish.mon}</td>
                    <td className="px-3 py-3 text-center text-gray-700">{dish.tue}</td>
                    <td className="px-3 py-3 text-center text-gray-700">{dish.wed}</td>
                    <td className="px-3 py-3 text-center text-gray-700">{dish.thu}</td>
                    <td className="px-3 py-3 text-center text-gray-700">{dish.fri}</td>
                    <td className="px-3 py-3 text-center text-gray-700">{dish.sat}</td>
                    <td className="px-3 py-3 text-center text-gray-700">{dish.sun}</td>
                    <td className="px-3 py-3">
                      <ConfidenceBar value={dish.confidence} />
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
