'use client';

import { useState, createContext, useContext, useCallback, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { AuthProvider, useAuth } from '@/lib/auth';

// Toast Context
type ToastType = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  addToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType>({ addToast: () => {} });
export const useToast = () => useContext(ToastContext);

const AUTH_PATHS = ['/login', '/register', '/join'];
const STANDALONE_PREFIXES = ['/super-admin', '/join/', '/supplier', '/courier'];

function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pathname = usePathname();
  const { user, loading } = useAuth();

  const addToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const isAuthPage = AUTH_PATHS.includes(pathname) || pathname.startsWith('/register/');
  const isStandalone = STANDALONE_PREFIXES.some(p => pathname.startsWith(p));

  // Standalone pages (super-admin, invite join) — no sidebar, no auth check
  if (isStandalone) {
    return (
      <ToastContext.Provider value={{ addToast }}>
        {children}
        <ToastContainer toasts={toasts} />
      </ToastContext.Provider>
    );
  }

  // Show loading spinner while checking auth (not for standalone pages)
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-400">Загрузка...</p>
        </div>
      </div>
    );
  }

  // Auth pages — no sidebar, full-screen
  if (isAuthPage) {
    return (
      <ToastContext.Provider value={{ addToast }}>
        {children}
        <ToastContainer toasts={toasts} />
      </ToastContext.Provider>
    );
  }

  // Main app — with sidebar
  return (
    <ToastContext.Provider value={{ addToast }}>
      <div className="flex h-screen bg-white overflow-hidden">
        {/* Mobile overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 overflow-auto bg-gray-50">
          {/* Mobile header */}
          <div className="lg:hidden flex items-center p-4 bg-white border-b">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
            <span className="ml-3 font-semibold text-gray-900">Digital Eating</span>
          </div>

          <div className="p-6 lg:p-8">{children}</div>
        </main>
      </div>

      <ToastContainer toasts={toasts} />
    </ToastContext.Provider>
  );
}

function ToastContainer({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="fixed top-4 right-4 space-y-3 z-50">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`px-5 py-3 rounded-lg text-sm font-medium shadow-lg animate-slide-in flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : toast.type === 'error'
                ? 'bg-red-50 text-red-800 border border-red-200'
                : 'bg-blue-50 text-blue-800 border border-blue-200'
          }`}
        >
          <span className="text-lg">
            {toast.type === 'success'
              ? '✅'
              : toast.type === 'error'
                ? '❌'
                : 'ℹ️'}
          </span>
          {toast.message}
        </div>
      ))}
    </div>
  );
}

export function ClientLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AppShell>{children}</AppShell>
    </AuthProvider>
  );
}
