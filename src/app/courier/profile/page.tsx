'use client';

import { useAuth } from '@/lib/auth';
import { User, Phone, Mail, LogOut } from 'lucide-react';

export default function CourierProfilePage() {
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <div className="px-4 py-5">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Профиль</h1>
      </div>

      {/* Avatar and name */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 text-center mb-5">
        <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-2xl mx-auto mb-3">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <h2 className="text-xl font-bold text-gray-900">{user.name}</h2>
        <p className="text-sm text-gray-500">Курьер</p>
      </div>

      {/* Info */}
      <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 mb-5">
        <div className="flex items-center gap-3 px-4 py-4">
          <Mail className="w-5 h-5 text-gray-400" />
          <div>
            <p className="text-xs text-gray-500">Email</p>
            <p className="text-sm font-medium text-gray-900">{user.email}</p>
          </div>
        </div>
      </div>

      {/* Logout */}
      <button
        onClick={logout}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-50 text-red-600 rounded-2xl text-sm font-semibold active:bg-red-100 transition-colors border border-red-200"
      >
        <LogOut className="w-4 h-4" />
        Выйти из аккаунта
      </button>
    </div>
  );
}
