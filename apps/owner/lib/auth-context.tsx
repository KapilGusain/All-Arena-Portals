'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface OwnerSession {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: string;
  turfs: { id: string; name: string }[];
}

interface OwnerAuthContextType {
  owner: OwnerSession | null;
  loading: boolean;
  login: (phone: string, email?: string) => Promise<OwnerSession>;
  register: (name: string, phone: string, email: string) => Promise<OwnerSession>;
  logout: () => void;
  refreshSession: (updated: Partial<OwnerSession>) => void;
}

const OwnerAuthContext = createContext<OwnerAuthContextType | undefined>(undefined);

const STORAGE_KEY = 'turf_owner_session';

export function OwnerAuthProvider({ children }: { children: React.ReactNode }) {
  const [owner, setOwner] = useState<OwnerSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setOwner(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load owner session', e);
    } finally {
      setLoading(false);
    }
  }, []);

  const login = async (phone: string, email?: string): Promise<OwnerSession> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, email }),
    });

    const data = await res.json();
    if (!res.ok || !data.owner) {
      throw new Error(data.error || 'Login failed');
    }

    const session: OwnerSession = data.owner;
    setOwner(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  };

  const register = async (name: string, phone: string, email: string): Promise<OwnerSession> => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone, email }),
    });

    const data = await res.json();
    if (!res.ok || !data.owner) {
      throw new Error(data.error || 'Registration failed');
    }

    const session: OwnerSession = data.owner;
    setOwner(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  };

  const logout = () => {
    setOwner(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const refreshSession = (updated: Partial<OwnerSession>) => {
    setOwner((prev) => {
      if (!prev) return prev;
      const merged = { ...prev, ...updated };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      return merged;
    });
  };

  return (
    <OwnerAuthContext.Provider value={{ owner, loading, login, register, logout, refreshSession }}>
      {children}
    </OwnerAuthContext.Provider>
  );
}

export function useOwnerAuth() {
  const context = useContext(OwnerAuthContext);
  if (!context) {
    throw new Error('useOwnerAuth must be used within an OwnerAuthProvider');
  }
  return context;
}
