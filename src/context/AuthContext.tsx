import React, { createContext, useCallback, useContext, useState } from 'react';
import { api, setAuthToken } from '../services/api';
import type { Crop, User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  recentlyViewed: Crop[];
  searchHistory: string[];
  setSession: (token: string, user: User) => void;
  updateUser: (user: User) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<User | null>;
  recordViewedCrop: (crop: Crop) => void;
  recordSearchTerm: (term: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [recentlyViewed, setRecentlyViewed] = useState<Crop[]>([]);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  const setSession = useCallback((nextToken: string, nextUser: User) => {
    setAuthToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const updateUser = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout cleanup
    } finally {
      setAuthToken(null);
      setToken(null);
      setUser(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return null;
    const res = await api.get<{ user: User }>('/auth/profile');
    setUser(res.data.user);
    return res.data.user;
  }, [token]);

  const recordViewedCrop = useCallback((crop: Crop) => {
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((item) => item.id !== crop.id);
      return [crop, ...filtered].slice(0, 6);
    });
  }, []);

  const recordSearchTerm = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setSearchHistory((prev) => {
      const filtered = prev.filter((t) => t.toLowerCase() !== clean.toLowerCase());
      return [clean, ...filtered].slice(0, 8);
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        recentlyViewed,
        searchHistory,
        setSession,
        updateUser,
        logout,
        refreshProfile,
        recordViewedCrop,
        recordSearchTerm,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
