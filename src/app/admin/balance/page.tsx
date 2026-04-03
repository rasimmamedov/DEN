'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wallet, Plus, X, ArrowDownLeft, ArrowUpRight, RotateCcw } from 'lucide-react';
import { useAuth, canAccessAdmin } from '@/lib/auth';

interface Transaction {
  id: number;
  type: 'topup' | 'charge' | 'refund';
  amount: number;
  description: string;
  date: string;
}

interface BalanceData {
  balance: number;
  transactions: Transaction[];
}

const TYPE_LABELS: Record<string, string> = {
  topup: 'Пополнение',
  charge: 'Списание',
  refund: 'Возврат',
};

const TYPE_STYLES: Record<string, { bg: string; text: string; icon: typeof ArrowDownLeft }> = {
  topup: { bg: 'bg-green-100', text: 'text-green-700', icon: ArrowDownLeft },
  charge: { bg: 'bg-red-100', text: 'text-red-700', icon: ArrowUpRight },
  refund: { bg: 'bg-blue-100', text: 'text-blue-700', icon: RotateCcw },
};

export default function AdminBalancePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<BalanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTopup, setShowTopup] = useState(false);
  const [topupAmount, setTopupAmount] = useState('');
  const [topupLoading, setTopupLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (user && !canAccessAdmin(user)) {
      router.replace('/recipes');
      return;
    }
    fetchBalance();
  }, [user, router]);

  const fetchBalance = async () => {
    try {
      const res = await fetch('/api/token/balance');
      if (res.ok) {
        const json = await res.json();
        setData({
          balance: json.balance ?? json.data?.balance ?? 0,
          transactions: json.transactions ?? json.data?.transactions ?? [],
        });
      } else {
        setData({ balance: 0, transactions: [] });
      }
    } catch {
      setData({ balance: 0, transactions: [] });
    } finally {
      setLoading(false);
    }
  };

  const handleTopup = async () => {
    const amount = parseInt(topupAmount);
    if (!amount || amount <= 0) return;
    setTopupLoading(true);
    try {
      const res = await fetch('/api/token/topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      });
      if (res.ok) {
        showToast('Баланс пополнен', 'success');
        setShowTopup(false);
        setTopupAmount('');
        fetchBalance();
      } else {
        const err = await res.json();
        showToast(err.error || 'Ошибка пополнения', 'error');
      }
    } catch {
      showToast('Ошибка сети', 'error');
    } finally {
      setTopupLoading(false);
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const formatAmount = (v: number) => v.toLocaleString('ru-RU');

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
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Баланс токенов</h1>
        <p className="text-gray-500 mt-1">Управление балансом и история операций</p>
      </div>

      {/* Balance Card */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-6 text-white mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-blue-200 font-medium">Текущий баланс</span>
        </div>
        <p className="text-5xl font-bold mb-4">{formatAmount(data?.balance ?? 0)} ₸</p>
        <button
          onClick={() => setShowTopup(true)}
          className="flex items-center gap-2 px-5 py-3 bg-white/20 backdrop-blur rounded-xl text-sm font-semibold hover:bg-white/30 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Пополнить
        </button>
      </div>

      {/* Transactions */}
      <div className="mb-4">
        <h2 className="text-lg font-bold text-gray-900">История операций</h2>
      </div>

      {(!data?.transactions || data.transactions.length === 0) ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          Нет операций
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-5 py-3 font-semibold text-gray-600">Тип</th>
                  <th className="text-right px-5 py-3 font-semibold text-gray-600">Сумма</th>
                  <th className="text-left px-5 py-3 font-semibold text-gray-600">Описание</th>
                  <th className="text-right px-5 py-3 font-semibold text-gray-600">Дата</th>
                </tr>
              </thead>
              <tbody>
                {data.transactions.map((tx) => {
                  const style = TYPE_STYLES[tx.type] || TYPE_STYLES.charge;
                  const Icon = style.icon;
                  return (
                    <tr key={tx.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${style.bg} ${style.text}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className={`font-medium ${style.text}`}>
                            {TYPE_LABELS[tx.type] || tx.type}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span className={`font-bold ${
                          tx.type === 'topup' ? 'text-green-600' : tx.type === 'refund' ? 'text-blue-600' : 'text-red-600'
                        }`}>
                          {tx.type === 'charge' ? '-' : '+'}{formatAmount(Math.abs(tx.amount))} ₸
                        </span>
                      </td>
                      <td className="px-5 py-4 text-gray-700">{tx.description}</td>
                      <td className="px-5 py-4 text-right text-gray-500">{formatDate(tx.date)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Topup Modal */}
      {showTopup && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowTopup(false)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold text-gray-900">Пополнить баланс</h3>
              <button onClick={() => setShowTopup(false)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Сумма (₸)</label>
              <input
                type="number"
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                placeholder="Введите сумму"
                min={1}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-400"
              />
            </div>

            <div className="flex gap-2 mb-3">
              {[5000, 10000, 25000, 50000].map((amount) => (
                <button
                  key={amount}
                  onClick={() => setTopupAmount(String(amount))}
                  className="flex-1 px-2 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
                >
                  {formatAmount(amount)}
                </button>
              ))}
            </div>

            <button
              onClick={handleTopup}
              disabled={topupLoading || !topupAmount || parseInt(topupAmount) <= 0}
              className="w-full py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-blue-300 transition-colors font-medium text-sm"
            >
              {topupLoading ? 'Обработка...' : 'Пополнить'}
            </button>
          </div>
        </div>
      )}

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
