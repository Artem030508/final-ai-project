import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getSession, setSession } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSessionState] = useState(getSession());

  useEffect(() => { setSession(session); }, [session]);

  async function login(email, password) {
    const next = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, false);
    setSessionState(next);
  }
  async function register(payload) {
    const next = await api('/auth/register', { method: 'POST', body: JSON.stringify(payload) }, false);
    setSessionState(next);
  }
  async function logout() {
    try { await api('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: session?.refreshToken }) }, false); } catch {}
    setSessionState(null);
  }

  return <AuthContext.Provider value={{ session, user: session?.user, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }
