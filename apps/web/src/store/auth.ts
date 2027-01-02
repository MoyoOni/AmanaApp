'use client';

import { create } from 'zustand';
import type { UserProfile } from '@/types';

interface AuthState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isHydrated: boolean;

  hydrate: () => void;
  setAuth: (user: UserProfile, accessToken: string, refreshToken: string) => void;
  updateUser: (user: UserProfile) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  isAuthenticated: false,
  isHydrated: false,

  hydrate: () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    set({ isHydrated: true, isAuthenticated: !!token });
  },

  setAuth: (user, accessToken, refreshToken) => {
    localStorage.setItem('access_token', accessToken);
    localStorage.setItem('refresh_token', refreshToken);
    set({ user, isAuthenticated: true });
  },

  updateUser: (user) => set({ user }),

  logout: () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    set({ user: null, isAuthenticated: false });
  },
}));

// Finance can look at the pages that Admin works on, and the other way round
export const useIsAdmin = () => useAuthStore(({ user }) => user?.role === 'ADMIN');
