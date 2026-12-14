import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getSession, setSession, onSessionChange } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSessionState] = useState(getSession());

  useEffect(() => onSessionChange((next) => {
    setSessionState((prev) => {
      const a = prev ? JSON.stringify(prev) : 'null';
      const b = next ? JSON.stringify(next) : 'null';
      return a === b ? prev : next;
    });
  }), []);

  async function login(email, password) {
    const next = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, false);
    setSession(next);
  }
  async function register(payload) {
    const next = await api('/auth/register', { method: 'POST', body: JSON.stringify(payload) }, false);
    setSession(next);
  }
  async function logout() {
    const current = getSession();
    try { await api('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: current?.refreshToken }) }, false); } catch {}
    setSession(null);
  }

  return <AuthContext.Provider value={{ session, user: session?.user, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }
