'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function useAuth(requireAuth: boolean = true) {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (requireAuth && status === 'unauthenticated') {
      router.push('/login');
    }
  }, [requireAuth, status, router]);

  return {
    session,
    status,
    isAuthenticated: status === 'authenticated',
    isLoading: status === 'loading',
    user: session?.user,
  };
}

export function useRequireManager() {
  const { session, status, isAuthenticated } = useAuth(true);
  const router = useRouter();

  useEffect(() => {
    if (status === 'authenticated' && session?.user?.role !== 'MANAGER') {
      router.push('/dashboard');
    }
  }, [session, status, router]);

  return {
    session,
    status,
    isAuthenticated,
    isManager: session?.user?.role === 'MANAGER',
  };
}
