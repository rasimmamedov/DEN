'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';

interface UserPermissions {
  can_edit_recipes?: boolean;
}

interface User {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'cook' | 'chef' | 'supplier' | 'courier';
  kitchen_id: number | null;
  kitchen_name: string | null;
  onboarding_completed: boolean;
  permissions: UserPermissions;
}

// === Role-based access helpers ===
export function canViewCost(user: User | null): boolean {
  return !!user && (user.role === 'owner' || user.role === 'chef');
}

export function canEditPrice(user: User | null): boolean {
  return !!user && user.role === 'owner';
}

export function canEditRecipes(user: User | null): boolean {
  if (!user) return false;
  if (user.role === 'owner' || user.role === 'chef') return true;
  return !!user.permissions?.can_edit_recipes;
}

export function canDeleteRecipes(user: User | null): boolean {
  return !!user && (user.role === 'owner' || user.role === 'chef');
}

export function canAccessAdmin(user: User | null): boolean {
  return !!user && user.role === 'owner';
}

export function canAccessAnalytics(user: User | null): boolean {
  return !!user && (user.role === 'owner' || user.role === 'chef');
}

export function canManageTeam(user: User | null): boolean {
  return !!user && (user.role === 'owner' || user.role === 'chef');
}

export function canManageInventory(user: User | null): boolean {
  return !!user && (user.role === 'owner' || user.role === 'chef');
}

export function isSupplier(user: User | null): boolean {
  return !!user && user.role === 'supplier';
}

export function isCourier(user: User | null): boolean {
  return !!user && user.role === 'courier';
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ error?: string }>;
  register: (name: string, email: string, password: string, kitchenName: string) => Promise<{ error?: string }>;
  join: (name: string, email: string, password: string, inviteCode: string) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => ({}),
  register: async () => ({}),
  join: async () => ({}),
  logout: async () => {},
  refreshUser: async () => {},
});

export const useAuth = () => useContext(AuthContext);

const PUBLIC_PATHS = ['/login', '/register', '/join'];
const PUBLIC_PATH_PREFIXES = ['/join/', '/register/'];
const STANDALONE_PREFIXES = ['/super-admin', '/join/', '/supplier', '/courier'];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const fetchUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  // Route protection
  useEffect(() => {
    if (loading) return;

    // Standalone pages manage their own auth — skip all redirects
    const isStandalone = STANDALONE_PREFIXES.some(p => pathname.startsWith(p));
    if (isStandalone) return;

    const isPublicPath = PUBLIC_PATHS.includes(pathname) || PUBLIC_PATH_PREFIXES.some(p => pathname.startsWith(p));

    if (!user && !isPublicPath) {
      router.replace('/login');
    } else if (user && isPublicPath) {
      if (!user.onboarding_completed) {
        router.replace('/onboarding');
      } else {
        router.replace('/recipes');
      }
    } else if (user && (user.role === 'supplier' || user.role === 'courier')) {
      // Supplier/courier should only access their own portal
      const portal = user.role === 'supplier' ? '/supplier' : '/courier';
      router.replace(portal);
    }
  }, [user, loading, pathname, router]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { error: data.error || 'Ошибка входа' };
      }
      setUser(data.user);
      if (data.user.role === 'supplier') {
        router.push('/supplier');
      } else if (data.user.role === 'courier') {
        router.push('/courier');
      } else if (!data.user.onboarding_completed) {
        router.push('/onboarding');
      } else {
        router.push('/recipes');
      }
      return {};
    } catch {
      return { error: 'Ошибка сети' };
    }
  }, [router]);

  const register = useCallback(async (name: string, email: string, password: string, kitchenName: string) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, password, kitchen_name: kitchenName }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { error: data.error || 'Ошибка регистрации' };
      }
      setUser(data.user);
      router.push('/onboarding');
      return {};
    } catch {
      return { error: 'Ошибка сети' };
    }
  }, [router]);

  const join = useCallback(async (name: string, email: string, password: string, inviteCode: string) => {
    try {
      const res = await fetch('/api/auth/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, password, invite_code: inviteCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { error: data.error || 'Ошибка присоединения' };
      }
      setUser(data.user);
      // Joined users skip onboarding (already completed)
      router.push('/recipes');
      return {};
    } catch {
      return { error: 'Ошибка сети' };
    }
  }, [router]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
    router.push('/login');
  }, [router]);

  const refreshUser = useCallback(async () => {
    await fetchUser();
  }, [fetchUser]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, join, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}
