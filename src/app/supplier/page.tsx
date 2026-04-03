'use client';

import { useState, useEffect } from 'react';
import { Package, DollarSign, Star, Clock } from 'lucide-react';

interface DashboardData {
  activeOrders: number;
  monthlyRevenue: number;
  rating: number;
  pendingShipments: number;
}

export default function SupplierDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await fetch('/api/supplier/dashboard');
        if (res.ok) {
          const json = await res.json();
          setData(json);
        } else {
          // Use fallback data if API not ready
          setData({
            activeOrders: 0,
            monthlyRevenue: 0,
            rating: 0,
            pendingShipments: 0,
          });
        }
      } catch (err) {
        setData({
          activeOrders: 0,
          monthlyRevenue: 0,
          rating: 0,
          pendingShipments: 0,
        });
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const cards = [
    {
      label: 'Активные заказы',
      value: data?.activeOrders ?? 0,
      icon: Package,
      color: 'bg-blue-500',
      iconBg: 'bg-blue-100',
      iconColor: 'text-blue-600',
    },
    {
      label: 'Доход за месяц',
      value: `${(data?.monthlyRevenue ?? 0).toLocaleString('ru-RU')} ₸`,
      icon: DollarSign,
      color: 'bg-green-500',
      iconBg: 'bg-green-100',
      iconColor: 'text-green-600',
    },
    {
      label: 'Рейтинг',
      value: data?.rating ? `${data.rating.toFixed(1)} / 5.0` : '—',
      icon: Star,
      color: 'bg-amber-500',
      iconBg: 'bg-amber-100',
      iconColor: 'text-amber-600',
    },
    {
      label: 'Ожидают отправки',
      value: data?.pendingShipments ?? 0,
      icon: Clock,
      color: 'bg-purple-500',
      iconBg: 'bg-purple-100',
      iconColor: 'text-purple-600',
    },
  ];

  return (
    <div className="p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Дэшборд поставщика</h1>
        <p className="text-gray-500 mt-1">Обзор ключевых показателей</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-xl border border-gray-200 p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className={`w-9 h-9 ${card.iconBg} rounded-lg flex items-center justify-center ${card.iconColor}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{card.value}</p>
              <p className="text-sm text-gray-500 mt-0.5">{card.label}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
