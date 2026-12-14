import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';

export function AdminUsersPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function load(){ setLoading(true); try { setRows(await api('/users')); } catch(e){ setError(e.message); } finally { setLoading(false); } }
  useEffect(()=>{ load(); }, []);
  async function setRole(id, role){ setError(''); try { await api(`/users/${id}/role`, { method:'PATCH', body: JSON.stringify({ role }) }); load(); } catch(e){ setError(e.message); } }
  if (user?.role !== 'admin') return <div className="card">Forbidden</div>;
  return <div className="card"><h2>Пользователи (admin)</h2>
    {error && <p className="error">{error}</p>}
    {loading ? <p className="muted">Загрузка…</p> : rows.length === 0 ? <p className="muted">Пользователи не найдены.</p> : (
    <table><thead><tr><th>ID</th><th>Имя</th><th>Email</th><th>Роль</th><th>Действие</th></tr></thead>
    <tbody>{rows.map(r=> <tr key={r.id}><td>{r.id}</td><td>{r.name}</td><td>{r.email}</td><td>{r.role}</td>
      <td><select defaultValue={r.role} onChange={e=>setRole(r.id, e.target.value)}>{['admin','moderator','user'].map(role=> <option key={role} value={role}>{role}</option>)}</select></td>
    </tr>)}</tbody></table>)}
  </div>;
}
