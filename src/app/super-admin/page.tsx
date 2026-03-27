'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Shield,
  LogOut,
  Store,
  Users,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
} from 'lucide-react';

interface Kitchen {
  id: number;
  name: string;
  created_at: string;
  user_count: string;
  owner_name: string | null;
  owner_email: string | null;
}

interface DashboardData {
  admin: { name: string; email: string };
  kitchens: Kitchen[];
  stats: {
    total_kitchens: number;
    total_users: number;
    total_recipes: number;
  };
}

export default function SuperAdminDashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedKitchen, setExpandedKitchen] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/super-admin', { credentials: 'include' });
      if (res.status === 401) {
        router.push('/super-admin/login');
        return;
      }
      if (res.ok) {
        setData(await res.json());
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleLogout = async () => {
    await fetch('/api/super-admin/logout', { method: 'POST', credentials: 'include' });
    router.push('/super-admin/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <p className="text-gray-400">Ошибка загрузки данных</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Super Admin</h1>
              <p className="text-xs text-gray-400">Digital Eating Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-300">{data.admin.name}</span>
            <button
              onClick={handleLogout}
              className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors"
              title="Выйти"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Stats cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
            <div className="flex items-center gap-3 mb-2">
              <Store className="w-5 h-5 text-indigo-400" />
              <span className="text-sm text-gray-400">Заведений</span>
            </div>
            <p className="text-3xl font-bold text-white">{data.stats.total_kitchens}</p>
          </div>
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
            <div className="flex items-center gap-3 mb-2">
              <Users className="w-5 h-5 text-green-400" />
              <span className="text-sm text-gray-400">Пользователей</span>
            </div>
            <p className="text-3xl font-bold text-white">{data.stats.total_users}</p>
          </div>
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
            <div className="flex items-center gap-3 mb-2">
              <BookOpen className="w-5 h-5 text-amber-400" />
              <span className="text-sm text-gray-400">Рецептов</span>
            </div>
            <p className="text-3xl font-bold text-white">{data.stats.total_recipes}</p>
          </div>
        </div>

        {/* Refresh */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-white">Все заведения</h2>
          <button
            onClick={() => { setLoading(true); fetchData(); }}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
          >
            <RefreshCw className="w-4 h-4" /> Обновить
          </button>
        </div>

        {/* Kitchens list */}
        <div className="space-y-3">
          {data.kitchens.length === 0 ? (
            <div className="bg-gray-800 rounded-xl border border-gray-700 p-8 text-center text-gray-500">
              Нет заведений
            </div>
          ) : (
            data.kitchens.map((kitchen) => (
              <div key={kitchen.id} className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <button
                  onClick={() => setExpandedKitchen(expandedKitchen === kitchen.id ? null : kitchen.id)}
                  className="w-full px-5 py-4 flex items-center justify-between hover:bg-gray-750 transition-colors text-left"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-indigo-900/50 rounded-lg flex items-center justify-center text-indigo-400 font-bold text-sm">
                      {kitchen.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{kitchen.name}</h3>
                      <p className="text-xs text-gray-400">
                        {kitchen.owner_name || 'Без владельца'} · Создано {new Date(kitchen.created_at).toLocaleDateString('ru-RU')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <div className="flex items-center gap-4">
                        <span className="text-xs text-gray-400">
                          <Users className="w-3.5 h-3.5 inline mr-1" />{kitchen.user_count} чел.
                        </span>
                      </div>
                    </div>
                    {expandedKitchen === kitchen.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-500" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-500" />
                    )}
                  </div>
                </button>

                {expandedKitchen === kitchen.id && (
                  <div className="px-5 pb-4 border-t border-gray-700 pt-3">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Владелец:</span>
                        <p className="text-gray-200">{kitchen.owner_name || '—'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Email:</span>
                        <p className="text-gray-200">{kitchen.owner_email || '—'}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Сотрудников:</span>
                        <p className="text-gray-200">{kitchen.user_count}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Создано:</span>
                        <p className="text-gray-200">{new Date(kitchen.created_at).toLocaleDateString('ru-RU')}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
