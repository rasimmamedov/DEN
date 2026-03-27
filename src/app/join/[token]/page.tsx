'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ChefHat, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';

interface InviteInfo {
  email: string;
  role: string;
  kitchen_name: string;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Владелец',
  chef: 'Шеф-повар',
  cook: 'Повар',
};

export default function JoinByInvitePage() {
  const params = useParams();
  const router = useRouter();
  const token = params.token as string;

  const [loading, setLoading] = useState(true);
  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    async function validateToken() {
      try {
        const res = await fetch(`/api/auth/join-by-invite?token=${token}`);
        if (res.ok) {
          const data = await res.json();
          setInviteInfo(data);
        } else {
          const err = await res.json();
          setError(err.error || 'Приглашение недействительно');
        }
      } catch {
        setError('Ошибка сети');
      } finally {
        setLoading(false);
      }
    }
    if (token) validateToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !password) return;
    setSubmitting(true);
    setSubmitError('');

    try {
      const res = await fetch('/api/auth/join-by-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, name: name.trim(), password }),
      });
      if (res.ok) {
        router.push('/recipes');
      } else {
        const err = await res.json();
        setSubmitError(err.error || 'Ошибка регистрации');
      }
    } catch {
      setSubmitError('Ошибка сети');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-gray-900 mb-2">Приглашение недействительно</h1>
          <p className="text-gray-500 mb-6">{error}</p>
          <a
            href="/login"
            className="inline-flex px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Войти в систему
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-blue-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <ChefHat className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Digital Eating</h1>
          <p className="text-gray-500 mt-1">Присоединяйтесь к команде</p>
        </div>

        {/* Invite info card */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-semibold text-blue-900">Вас пригласили!</span>
          </div>
          <p className="text-sm text-blue-800">
            Заведение: <strong>{inviteInfo?.kitchen_name}</strong>
          </p>
          <p className="text-sm text-blue-800">
            Роль: <strong>{ROLE_LABELS[inviteInfo?.role || ''] || inviteInfo?.role}</strong>
          </p>
          <p className="text-sm text-blue-700 mt-1">
            Email: {inviteInfo?.email}
          </p>
        </div>

        {/* Registration form */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Завершите регистрацию</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ваше имя</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Иван Иванов"
                required
                className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={inviteInfo?.email || ''}
                readOnly
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 text-gray-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Пароль</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Минимум 6 символов"
                required
                minLength={6}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {submitError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !name.trim() || password.length < 6}
              className="w-full px-5 py-3 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:bg-blue-300 transition-colors"
            >
              {submitting ? 'Регистрация...' : 'Присоединиться'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-400 mt-4">
          Уже есть аккаунт? <a href="/login" className="text-blue-500 hover:underline">Войти</a>
        </p>
      </div>
    </div>
  );
}
