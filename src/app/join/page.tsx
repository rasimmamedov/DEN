'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChefHat, Mail, Lock, Eye, EyeOff, User, Ticket, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export default function JoinPage() {
  const { join } = useAuth();
  const [inviteCode, setInviteCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Invite code validation
  const [codeValid, setCodeValid] = useState<boolean | null>(null);
  const [codeInfo, setCodeInfo] = useState<{ kitchen_name: string; role: string; expires_at: string } | null>(null);
  const [validating, setValidating] = useState(false);

  const ROLE_LABELS: Record<string, string> = {
    cook: 'Повар',
    admin: 'Админ',
    owner: 'Владелец',
  };

  // Validate invite code when it's 8 chars
  useEffect(() => {
    const code = inviteCode.replace(/\s/g, '').toUpperCase();
    if (code.length === 8) {
      setValidating(true);
      setCodeValid(null);
      fetch(`/api/invite-codes/validate/${code}`)
        .then(res => res.json())
        .then(data => {
          if (data.valid) {
            setCodeValid(true);
            setCodeInfo(data);
          } else {
            setCodeValid(false);
            setCodeInfo(null);
          }
        })
        .catch(() => {
          setCodeValid(false);
          setCodeInfo(null);
        })
        .finally(() => setValidating(false));
    } else {
      setCodeValid(null);
      setCodeInfo(null);
    }
  }, [inviteCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!codeValid) {
      setError('Введите действительный инвайт-код');
      return;
    }
    if (password !== confirmPassword) {
      setError('Пароли не совпадают');
      return;
    }
    if (password.length < 6) {
      setError('Пароль должен быть не менее 6 символов');
      return;
    }

    setIsLoading(true);
    const result = await join(name, email, password, inviteCode.replace(/\s/g, '').toUpperCase());
    if (result.error) {
      setError(result.error);
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-500 rounded-2xl mb-4 shadow-lg shadow-blue-500/25">
            <ChefHat className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Digital Eating</h1>
          <p className="text-sm text-blue-500 font-medium tracking-wider uppercase mt-1">Network</p>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-2xl shadow-xl shadow-gray-200/50 border border-gray-100 p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-gray-900">Присоединиться к кухне</h2>
            <p className="text-sm text-gray-500 mt-1">Введите инвайт-код от заведения</p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Invite Code */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Инвайт-код</label>
              <div className="relative">
                <Ticket className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  className={`w-full pl-11 pr-12 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:border-transparent text-gray-900 placeholder-gray-400 font-mono text-lg tracking-widest ${
                    codeValid === true
                      ? 'border-green-300 focus:ring-green-500'
                      : codeValid === false
                        ? 'border-red-300 focus:ring-red-500'
                        : 'border-gray-300 focus:ring-blue-500'
                  }`}
                  placeholder="A1B2C3D4"
                  maxLength={8}
                  required
                />
                {validating && (
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                    <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
                {codeValid === true && (
                  <CheckCircle2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />
                )}
              </div>
            </div>

            {/* Kitchen info card */}
            {codeValid && codeInfo && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
                <div className="text-sm font-semibold text-green-800">{codeInfo.kitchen_name}</div>
                <div className="text-xs text-green-600 mt-1">
                  Роль: {ROLE_LABELS[codeInfo.role] || codeInfo.role} · Действителен до {new Date(codeInfo.expires_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            )}

            {codeValid === false && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
                Инвайт-код недействителен или истёк
              </div>
            )}

            {/* Only show registration fields when code is valid */}
            {codeValid && (
              <>
                <div className="border-t border-gray-100 pt-4">
                  <p className="text-xs text-gray-400 mb-3 uppercase font-medium tracking-wide">Создайте аккаунт</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Ваше имя</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                      placeholder="Ваше имя"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                      placeholder="your@email.com"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Пароль</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-11 pr-12 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                      placeholder="Минимум 6 символов"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Подтвердите пароль</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                      placeholder="Повторите пароль"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-blue-300 transition-colors font-medium text-sm shadow-lg shadow-blue-600/25"
                >
                  {isLoading ? 'Присоединение...' : 'Присоединиться'}
                </button>
              </>
            )}
          </form>

          <div className="mt-6 space-y-2 text-center">
            <p className="text-sm text-gray-500">
              Хотите создать своё заведение?{' '}
              <Link href="/register" className="text-blue-600 hover:text-blue-700 font-medium">
                Зарегистрировать кухню
              </Link>
            </p>
            <p className="text-sm text-gray-500">
              Уже есть аккаунт?{' '}
              <Link href="/login" className="text-blue-600 hover:text-blue-700 font-medium">
                Войти
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
