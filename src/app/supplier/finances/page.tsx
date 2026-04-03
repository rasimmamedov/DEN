'use client';

import { useState, useEffect } from 'react';
import { DollarSign, AlertCircle, Wallet, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

interface Payment {
  id: number;
  date: string;
  amount: number;
  type: 'income' | 'expense';
  description: string;
}

interface FinancesData {
  total_income: number;
  debts: number;
  payout_balance: number;
  payments: Payment[];
}

export default function SupplierFinancesPage() {
  const [data, setData] = useState<FinancesData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/supplier/finances');
        if (res.ok) {
          setData(await res.json());
        } else {
          setData({ total_income: 0, debts: 0, payout_balance: 0, payments: [] });
        }
      } catch {
        setData({ total_income: 0, debts: 0, payout_balance: 0, payments: [] });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const formatAmount = (v: number) => v.toLocaleString('ru-RU');

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const cards = [
    {
      label: 'Общий доход',
      value: `${formatAmount(data?.total_income ?? 0)} ₸`,
      icon: DollarSign,
      iconBg: 'bg-green-100',
      iconColor: 'text-green-600',
    },
    {
      label: 'Задолженности',
      value: `${formatAmount(data?.debts ?? 0)} ₸`,
      icon: AlertCircle,
      iconBg: 'bg-red-100',
      iconColor: 'text-red-600',
    },
    {
      label: 'Баланс к выплате',
      value: `${formatAmount(data?.payout_balance ?? 0)} ₸`,
      icon: Wallet,
      iconBg: 'bg-blue-100',
      iconColor: 'text-blue-600',
    },
  ];

  return (
    <div className="p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Финансы</h1>
        <p className="text-gray-500 mt-1">Доходы, задолженности и история платежей</p>
      </div>

      {/* KPI Cards */}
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
              <p className="text-2xl font-bold text-gray-900">{card.value}</p>
              <p className="text-sm text-gray-500 mt-0.5">{card.label}</p>
            </div>
          );
        })}
      </div>

      {/* Payments table */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-lg font-bold text-gray-900 mb-4">История платежей</h2>

        {(!data?.payments || data.payments.length === 0) ? (
          <div className="text-center py-8 text-gray-400">Нет платежей</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Дата</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Сумма</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Тип</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Описание</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-700">{formatDate(payment.date)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {payment.type === 'income' ? (
                          <ArrowDownLeft className="w-3.5 h-3.5 text-green-500" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5 text-red-500" />
                        )}
                        <span className={`font-semibold ${payment.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                          {payment.type === 'income' ? '+' : '-'}{formatAmount(Math.abs(payment.amount))} ₸
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        payment.type === 'income' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {payment.type === 'income' ? 'Приход' : 'Расход'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{payment.description}</td>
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
