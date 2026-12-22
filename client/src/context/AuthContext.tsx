import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from '../lib/api';
import { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string, password: string, portal?: 'user' | 'admin') => Promise<UserProfile>;
  signup: (payload: { email: string; username: string; password: string; displayName?: string }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  bookmarks: string[];
  toggleBookmark: (problemId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setBookmarks([]);
      setLoading(false);
      return;
    }
    try {
      const data = await api<{ user: UserProfile; bookmarks: string[] }>('/auth/me');
      setUser(data.user);
      setBookmarks(data.bookmarks || []);
    } catch {
      setToken(null);
      setUser(null);
      setBookmarks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string, portal?: 'user' | 'admin'): Promise<UserProfile> => {
    const data = await api<{ token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password, ...(portal ? { portal } : {}) }),
    });
    setToken(data.token);
    setUser(data.user);
    setAuthModalOpen(false);
    await refreshUser();
    return data.user;
  };

  const signup = async (payload: { email: string; username: string; password: string; displayName?: string }): Promise<UserProfile> => {
    const data = await api<{ token: string; user: UserProfile }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: payload.email.trim(),
        username: payload.username.trim(),
        password: payload.password,
        displayName: payload.displayName?.trim() || undefined,
      }),
    });
    setToken(data.token);
    setUser(data.user);
    setAuthModalOpen(false);
    await refreshUser();
    return data.user;
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    setUser(null);
    setBookmarks([]);
  };

  const toggleBookmark = async (problemId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const res = await api<{ bookmarked: boolean }>(`/problems/${problemId}/bookmark`, { method: 'POST' });
    setBookmarks((prev) => (res.bookmarked ? [...new Set([...prev, problemId])] : prev.filter((id) => id !== problemId)));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authModalOpen,
        openAuthModal: () => setAuthModalOpen(true),
        closeAuthModal: () => setAuthModalOpen(false),
        login,
        signup,
        logout,
        refreshUser,
        bookmarks,
        toggleBookmark,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
