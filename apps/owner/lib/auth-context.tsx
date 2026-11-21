'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface OwnerSession {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: string;
  turfs: { id: string; name: string; slug?: string | null; approvalStatus?: string; isActive?: boolean }[];
}

export interface SendOtpResponse {
  success: boolean;
  message: string;
  cooldownSeconds?: number;
  remainingAttempts?: number;
  expiresInMinutes?: number;
}

interface OwnerAuthContextType {
  owner: OwnerSession | null;
  loading: boolean;

  /** Step 1 of registration: create account + send OTP */
  register: (name: string, email: string, phone: string, password: string) => Promise<{ email: string }>;

  /** Step 2 of registration: verify OTP */
  verifyRegistrationOtp: (email: string, otp: string) => Promise<OwnerSession>;

  /** Email + password login */
  loginWithPassword: (email: string, password: string) => Promise<OwnerSession>;

  /** Send OTP for OTP-based login (legacy / forgot-password) */
  sendOtp: (email: string) => Promise<SendOtpResponse>;

  /** Verify OTP for login */
  verifyOtp: (email: string, otp: string) => Promise<OwnerSession>;

  logout: () => Promise<void>;
  refreshSession: (updated: Partial<OwnerSession>) => void;
  refreshAuth: () => Promise<OwnerSession | null>;
}

const OwnerAuthContext = createContext<OwnerAuthContextType | undefined>(undefined);
const STORAGE_KEY = 'turf_owner_session';

export function OwnerAuthProvider({ children }: { children: React.ReactNode }) {
  const [owner, setOwner] = useState<OwnerSession | null>(null);
  const [loading, setLoading] = useState(true);

  // ── Restore session ────────────────────────────────────────────────────────
  useEffect(() => {
    async function init() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          try {
            setOwner(JSON.parse(saved));
          } catch {
            localStorage.removeItem(STORAGE_KEY);
          }
        }

        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          if (data.owner) {
            setOwner(data.owner);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.owner));
          } else {
            setOwner(null);
            localStorage.removeItem(STORAGE_KEY);
          }
        } else {
          setOwner(null);
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch (e) {
        console.error('Failed to restore owner session', e);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // ── Register (step 1) ─────────────────────────────────────────────────────
  const register = useCallback(async (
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
  }, []);

  // ── Verify OTP (registration) ─────────────────────────────────────────────
  const verifyRegistrationOtp = useCallback(async (email: string, otp: string): Promise<OwnerSession> => {
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, purpose: 'register' }),
    });
    const data = await res.json();
    if (!res.ok || !data.owner) throw new Error(data.error || 'Verification failed');
    setOwner(data.owner);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data.owner));
    return data.owner;
  }, []);

  // ── Email + password login ────────────────────────────────────────────────
  const loginWithPassword = useCallback(async (email: string, password: string): Promise<OwnerSession> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.owner) {
      const err = new Error(data.error || 'Login failed');
      (err as any).notFound = data.notFound;
      (err as any).useOtp = data.useOtp;
      throw err;
    }
    setOwner(data.owner);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data.owner));
    return data.owner;
  }, []);

  // ── Send OTP (OTP login) ──────────────────────────────────────────────────
  const sendOtp = useCallback(async (email: string): Promise<SendOtpResponse> => {
    const res = await fetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || 'Failed to send code');
      (err as any).retryAfter = data.retryAfter;
      (err as any).locked = data.locked;
      (err as any).notFound = data.notFound;
      throw err;
    }
    return data;
  }, []);

  // ── Verify OTP (login) ────────────────────────────────────────────────────
  const verifyOtp = useCallback(async (email: string, otp: string): Promise<OwnerSession> => {
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, purpose: 'login' }),
    });
    const data = await res.json();
    if (!res.ok || !data.owner) throw new Error(data.error || 'Verification failed');
    setOwner(data.owner);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data.owner));
    return data.owner;
  }, []);

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    try { await fetch('/api/auth/logout', { method: 'POST' }); } catch {}
    setOwner(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const refreshSession = useCallback((updated: Partial<OwnerSession>) => {
    setOwner((prev) => {
      if (!prev) return prev;
      const merged = { ...prev, ...updated };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      return merged;
    });
  }, []);

  const refreshAuth = useCallback(async (): Promise<OwnerSession | null> => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.owner) {
          setOwner(data.owner);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data.owner));
          return data.owner;
        } else {
          setOwner(null);
          localStorage.removeItem(STORAGE_KEY);
        }
      } else {
        setOwner(null);
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {
      console.error('Failed to refresh owner session', e);
    }
    return null;
  }, []);

  return (
    <OwnerAuthContext.Provider
      value={{ owner, loading, register, verifyRegistrationOtp, loginWithPassword, sendOtp, verifyOtp, logout, refreshSession, refreshAuth }}
    >
      {children}
    </OwnerAuthContext.Provider>
  );
}

export function useOwnerAuth() {
  const ctx = useContext(OwnerAuthContext);
  if (!ctx) throw new Error('useOwnerAuth must be used within an OwnerAuthProvider');
  return ctx;
}
