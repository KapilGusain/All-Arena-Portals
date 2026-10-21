'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface AdminSession {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'ADMIN';
  createdAt?: string;
}

interface AuthContextType {
  admin: AdminSession | null;
  loading: boolean;
  loginWithPassword: (email: string, password: string) => Promise<AdminSession>;
  sendOtp: (email: string) => Promise<{ success: boolean; message: string; cooldownSeconds?: number }>;
  verifyOtp: (email: string, otp: string) => Promise<AdminSession>;
  logout: () => Promise<void>;
  updateProfile: (data: { name: string; currentPassword?: string; newPassword?: string }) => Promise<AdminSession>;
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const STORAGE_KEY = 'turf_admin_session';

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore session on mount
  const checkSession = useCallback(async () => {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (saved) {
        try {
          setAdmin(JSON.parse(saved));
        } catch {
          // invalid json
        }
      }

      const res = await fetch('/api/admin/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.admin) {
          setAdmin(data.admin);
          if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.admin));
          }
        } else {
          setAdmin(null);
          if (typeof window !== 'undefined') {
            localStorage.removeItem(STORAGE_KEY);
          }
        }
      } else {
        setAdmin(null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch (err) {
      console.error('Failed to restore admin session:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Login with Password
  const loginWithPassword = async (email: string, password: string): Promise<AdminSession> => {
    const res = await fetch('/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }
    setAdmin(data.admin);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.admin));
    }
    return data.admin;
  };

  // Send OTP
  const sendOtp = async (email: string) => {
    const res = await fetch('/api/admin/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
      const err: any = new Error(data.error || 'Failed to send verification code');
      if (data.locked) err.locked = true;
      throw err;
    }
    return data;
  };

  // Verify OTP
  const verifyOtp = async (email: string, otp: string): Promise<AdminSession> => {
    const res = await fetch('/api/admin/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Verification failed');
    }
    setAdmin(data.admin);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.admin));
    }
    return data.admin;
  };

  // Logout
  const logout = async () => {
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      setAdmin(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
      window.location.href = '/login';
    }
  };

  // Update profile
  const updateProfile = async (data: { name: string; currentPassword?: string; newPassword?: string }): Promise<AdminSession> => {
    const res = await fetch('/api/admin/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (!res.ok) {
      throw new Error(result.error || 'Failed to update profile');
    }
    setAdmin(result.admin);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(result.admin));
    }
    return result.admin;
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        loading,
        loginWithPassword,
        sendOtp,
        verifyOtp,
        logout,
        updateProfile,
        refreshAdmin: checkSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return ctx;
}
