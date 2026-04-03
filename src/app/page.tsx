'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    if (user.role === 'supplier') {
      router.replace('/supplier');
    } else if (user.role === 'courier') {
      router.replace('/courier');
    } else if (!user.onboarding_completed) {
      router.replace('/onboarding');
    } else {
      router.replace('/recipes');
    }
  }, [user, loading, router]);

  return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="w-10 h-10 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-400">Загрузка...</p>
      </div>
    </div>
  );
}
