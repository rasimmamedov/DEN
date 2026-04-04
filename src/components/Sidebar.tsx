'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChefHat,
  BookOpen,
  Package,
  ShoppingCart,
  AlertTriangle,
  BarChart3,
  Settings,
  LogOut,
  Users,
  Brain,
  Wallet,
  Calculator,
  MessageSquare,
  FileText,
  Building2,
} from 'lucide-react';
import { useAuth, canAccessAdmin, canAccessAnalytics, canManageTeam, canManageInventory } from '@/lib/auth';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Владелец',
  chef: 'Шеф-повар',
  cook: 'Повар',
  supplier: 'Поставщик',
  courier: 'Курьер',
};

const navItems = [
  { label: 'Онбординг кухни', path: '/onboarding', icon: ChefHat, number: 1 },
  { label: 'Рецепты и меню', path: '/recipes', icon: BookOpen, number: 2 },
  { label: 'Склад и остатки', path: '/inventory', icon: Package, number: 3 },
  { label: 'Заказы от клиентов', path: '/orders', icon: ShoppingCart, number: 4 },
  { label: 'Инциденты', path: '/incidents', icon: AlertTriangle, number: 5 },
  { label: 'Аналитика', path: '/analytics', icon: BarChart3, number: 6 },
  { label: 'Аналитика шефа', path: '/analytics/chef', icon: Calculator, number: 7 },
  { label: 'AI-прогноз', path: '/analytics/forecast', icon: Brain, number: 8 },
  { label: 'Сообщения', path: '/messages', icon: MessageSquare, number: 9 },
];

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside
      className={`
      fixed lg:static inset-y-0 left-0 z-40
      w-64 bg-white border-r border-gray-200 flex flex-col
      transition-transform duration-300
      ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
    `}
    >
      {/* Logo */}
      <div className="h-20 flex items-center px-5 border-b border-gray-100">
        <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
          <ChefHat className="w-5 h-5 text-white" />
        </div>
        <div className="ml-3">
          <div className="text-sm font-bold text-gray-900">Digital Eating</div>
          <div className="text-[10px] font-medium text-blue-500 tracking-wider uppercase">
            Network
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          // Hide analytics pages from cook
          if (
            (item.path === '/analytics' || item.path === '/analytics/chef' || item.path === '/analytics/forecast') &&
            !canAccessAnalytics(user)
          ) return null;
          // Hide inventory from cook
          if (item.path === '/inventory' && !canManageInventory(user)) return null;
          // Hide messages from cook
          if (item.path === '/messages' && !(user?.role === 'owner' || user?.role === 'chef')) return null;
          const isActive =
            pathname === item.path || (pathname === '/' && item.path === '/onboarding');
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              href={item.path}
              onClick={onClose}
              className={`
                flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                ${
                  isActive
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-50'
                }
              `}
            >
              <Icon className="w-5 h-5" />
              <span className="flex-1">{item.label}</span>
              <span
                className={`
                text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-md
                ${isActive ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500'}
              `}
              >
                {item.number}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom section: team + admin + user info */}
      <div className="border-t border-gray-100">
        <div className="p-3 space-y-1">
          {canManageTeam(user) && (
            <Link
              href="/admin/team"
              onClick={onClose}
              className={`
                flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                ${
                  pathname === '/admin/team'
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                }
              `}
            >
              <Users className="w-5 h-5" />
              <span>Команда</span>
            </Link>
          )}
          {canAccessAdmin(user) && (
            <>
              <Link
                href="/admin/suppliers"
                onClick={onClose}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                  ${
                    pathname === '/admin/suppliers'
                      ? 'bg-blue-500 text-white shadow-sm'
                      : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                  }
                `}
              >
                <Building2 className="w-5 h-5" />
                <span>Поставщики</span>
              </Link>
              <Link
                href="/admin/reports"
                onClick={onClose}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                  ${
                    pathname === '/admin/reports'
                      ? 'bg-blue-500 text-white shadow-sm'
                      : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                  }
                `}
              >
                <FileText className="w-5 h-5" />
                <span>Отчёты</span>
              </Link>
              <Link
                href="/admin/procurement"
                onClick={onClose}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                  ${
                    pathname === '/admin/procurement'
                      ? 'bg-blue-500 text-white shadow-sm'
                      : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                  }
                `}
              >
                <ShoppingCart className="w-5 h-5" />
                <span>Прогноз закупок</span>
              </Link>
              <Link
                href="/admin/balance"
                onClick={onClose}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                  ${
                    pathname === '/admin/balance'
                      ? 'bg-blue-500 text-white shadow-sm'
                      : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                  }
                `}
              >
                <Wallet className="w-5 h-5" />
                <span>Баланс</span>
              </Link>
              <Link
                href="/admin"
                onClick={onClose}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                  ${
                    pathname === '/admin'
                      ? 'bg-gray-900 text-white'
                      : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                  }
                `}
              >
                <Settings className="w-5 h-5" />
                <span>Admin</span>
              </Link>
            </>
          )}
        </div>

        {/* User card */}
        {user && (
          <div className="px-3 pb-3">
            <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-xl">
              <div className="w-9 h-9 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 font-bold text-sm shrink-0">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-gray-900 truncate">{user.name}</div>
                <div className="text-[11px] text-gray-400">{ROLE_LABELS[user.role] || user.role}</div>
              </div>
              <button
                onClick={logout}
                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                title="Выйти"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
