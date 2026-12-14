const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

const listeners = new Set();
function notify() { listeners.forEach((fn) => { try { fn(getSession()); } catch {} }); }
export function onSessionChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function getSession() {
  try { return JSON.parse(localStorage.getItem('session') || 'null'); } catch { return null; }
}
export function setSession(session) {
  if (session) localStorage.setItem('session', JSON.stringify(session));
  else localStorage.removeItem('session');
  notify();
}

let refreshPromise = null;

async function refreshSession() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const session = getSession();
    if (!session?.refreshToken) return null;
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });
      if (!res.ok) {
        setSession(null);
        return null;
      }
      const next = await res.json();
      setSession(next);
      return next;
    } catch {
      setSession(null);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function api(path, options = {}, retry = true) {
  const session = getSession();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (session?.accessToken) headers.Authorization = `Bearer ${session.accessToken}`;
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (res.status === 401 && retry) {
    const next = await refreshSession();
    if (next) return api(path, options, false);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

export async function apiDownload(path, filename, retry = true) {
  const session = getSession();
  const headers = { ...(session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}) };
  const res = await fetch(`${API_URL}${path}`, { headers });
  if (res.status === 401 && retry) {
    const next = await refreshSession();
    if (next) return apiDownload(path, filename, false);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Request failed: ${res.status}`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'export.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
