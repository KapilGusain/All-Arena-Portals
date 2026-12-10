'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface UserSession {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: string;
}

export interface SendOtpResponse {
  success: boolean;
  message: string;
  cooldownSeconds?: number;
  attemptsUsed?: number;
  remainingAttempts?: number;
  expiresInMinutes?: number;
}

interface AuthContextType {
  user: UserSession | null;
  loading: boolean;

  /** Step-1 of registration: create account and send verification OTP */
  register: (name: string, email: string, phone: string, password: string) => Promise<{ email: string }>;

  /** Step-2 of registration: verify the OTP sent to email */
  verifyRegistrationOtp: (email: string, otp: string) => Promise<UserSession>;

  /** Email + password login */
  loginWithPassword: (email: string, password: string) => Promise<UserSession>;

  /** Send OTP for forgotten-password / OTP-only login */
  sendOtp: (email: string, phone?: string, name?: string) => Promise<SendOtpResponse>;

  /** Verify OTP for login (forgot-password / OTP login) */
  verifyOtp: (email: string, otp: string, phone?: string, name?: string) => Promise<UserSession>;

  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const STORAGE_KEY = 'turf_user_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  // ── Restore session & clear stale data if expired/revoked ──────────────────
  useEffect(() => {
    async function initSession() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          try {
            setUser(JSON.parse(saved));
          } catch {
            localStorage.removeItem(STORAGE_KEY);
          }
        }

        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user));
          } else {
            // Session/cookie/token expired or revoked — always clear stale user data
            setUser(null);
            localStorage.removeItem(STORAGE_KEY);
          }
        } else {
          setUser(null);
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch (e) {
        console.error('Failed to restore session', e);
      } finally {
        setLoading(false);
      }
    }
    initSession();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        if (!e.newValue) {
          setUser(null);
        } else {
          try {
            setUser(JSON.parse(e.newValue));
          } catch {
            setUser(null);
          }
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // ── Register (step 1): create account + send OTP ──────────────────────────
  const register = async (
    name: string,
    email: string,
    phone: string,
    password: string
  ): Promise<{ email: string }> => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, phone, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed');
    return { email: data.email };
  };

  // ── Verify OTP (registration) ─────────────────────────────────────────────
  const verifyRegistrationOtp = async (email: string, otp: string): Promise<UserSession> => {
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, purpose: 'register' }),
    });
    const data = await res.json();
    if (!res.ok || !data.user) throw new Error(data.error || 'Verification failed');
    const session: UserSession = data.user;
    setUser(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  };

  // ── Email + Password login ────────────────────────────────────────────────
  const loginWithPassword = async (email: string, password: string): Promise<UserSession> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.user) {
      const err = new Error(data.error || 'Login failed');
      (err as any).notFound = data.notFound;
      (err as any).useOtp = data.useOtp;
      throw err;
    }
    const session: UserSession = data.user;
    setUser(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  };

  // ── Send OTP (login — existing accounts only) ─────────────────────────────
  const sendOtp = async (email: string, phone?: string, name?: string): Promise<SendOtpResponse> => {
    const res = await fetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || 'Failed to send verification code');
      (err as any).retryAfter = data.retryAfter;
      (err as any).locked = data.locked;
      (err as any).notFound = data.notFound;
      (err as any).isOwner = data.isOwner;
      (err as any).isAdmin = data.isAdmin;
      throw err;
    }
    return data;
  };

  // ── Verify OTP (login) ────────────────────────────────────────────────────
  const verifyOtp = async (
    email: string,
    otp: string,
    phone?: string,
    name?: string
  ): Promise<UserSession> => {
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, phone, name, purpose: 'login' }),
    });
    const data = await res.json();
    if (!res.ok || !data.user) throw new Error(data.error || 'Verification failed');
    const session: UserSession = data.user;
    setUser(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  };

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      console.warn('Logout network error', e);
    }
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, register, verifyRegistrationOtp, loginWithPassword, sendOtp, verifyOtp, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
