'use client';

import { useState, useEffect } from 'react';
import { Wallet, ArrowDownLeft, ArrowUpRight, Banknote } from 'lucide-react';

interface Transaction {
  id: number;
  date: string;
  amount: number;
  type: 'income' | 'withdrawal';
  description: string;
}

interface BalanceData {
  balance: number;
  pending: number;
  transactions: Transaction[];
}

export default function CourierBalancePage() {
  const [data, setData] = useState<BalanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchBalance();
  }, []);

  const fetchBalance = async () => {
    try {
      const res = await fetch('/api/courier/balance');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      } else {
        setData({ balance: 0, pending: 0, transactions: [] });
      }
    } catch {
      setData({ balance: 0, pending: 0, transactions: [] });
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!data || data.balance <= 0) return;
    setWithdrawing(true);
    try {
      const res = await fetch('/api/courier/balance/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: data.balance }),
      });
      if (res.ok) {
        showToast('Заявка на вывод отправлена', 'success');
        fetchBalance();
      } else {
        const err = await res.json();
        showToast(err.error || 'Ошибка вывода', 'error');
      }
    } catch {
      showToast('Ошибка сети', 'error');
    } finally {
      setWithdrawing(false);
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const formatAmount = (amount: number) => amount.toLocaleString('ru-RU');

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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="px-4 py-5">
      {/* Balance card */}
      <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-6 text-white mb-5">
        <div className="flex items-center gap-2 mb-1">
          <Wallet className="w-5 h-5 text-blue-200" />
          <span className="text-sm text-blue-200 font-medium">Текущий баланс</span>
        </div>
        <p className="text-4xl font-bold mb-4">
          {formatAmount(data?.balance ?? 0)} ₸
        </p>
        {(data?.pending ?? 0) > 0 && (
          <p className="text-sm text-blue-200 mb-4">
            На рассмотрении: {formatAmount(data?.pending ?? 0)} ₸
          </p>
        )}
        <button
          onClick={handleWithdraw}
          disabled={withdrawing || (data?.balance ?? 0) <= 0}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white/20 backdrop-blur rounded-xl text-sm font-semibold active:bg-white/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Banknote className="w-4 h-4" />
          {withdrawing ? 'Обработка...' : 'Вывести средства'}
        </button>
      </div>

      {/* Transaction history */}
      <div className="mb-4">
        <h2 className="text-lg font-bold text-gray-900">История транзакций</h2>
      </div>

      {(!data?.transactions || data.transactions.length === 0) ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <Wallet className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">Нет транзакций</p>
          <p className="text-gray-400 text-sm mt-1">Транзакции появятся после первой доставки</p>
        </div>
      ) : (
        <div className="space-y-2">
          {data.transactions.map((tx) => (
            <div
              key={tx.id}
              className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-3"
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                  tx.type === 'income'
                    ? 'bg-green-100 text-green-600'
                    : 'bg-red-100 text-red-600'
                }`}
              >
                {tx.type === 'income' ? (
                  <ArrowDownLeft className="w-4 h-4" />
                ) : (
                  <ArrowUpRight className="w-4 h-4" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {tx.description}
                </p>
                <p className="text-xs text-gray-400">{formatDate(tx.date)}</p>
              </div>
              <p
                className={`text-sm font-bold shrink-0 ${
                  tx.type === 'income' ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {tx.type === 'income' ? '+' : '-'}{formatAmount(Math.abs(tx.amount))} ₸
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 left-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium text-center ${
            toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
