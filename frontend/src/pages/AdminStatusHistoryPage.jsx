import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';

export function AdminStatusHistoryPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true);
    try { setRows(await api('/bookings/status-history?limit=200')); } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  if (user?.role !== 'admin') return <div className="card">Forbidden</div>;
  return <div className="card"><h2>Журнал смен статуса (admin)</h2>
    <p className="muted">Каждая смена статуса пишется в журнал в одной транзакции с самой записью: кто, когда, какая запись, старый → новый статус.</p>
    {error && <p className="error">{error}</p>}
    {loading ? <p className="muted">Загрузка…</p> : rows.length === 0 ? <p className="muted">Пока пусто: журнал начнёт заполняться после первой смены статуса.</p> : (
    <table><thead><tr><th>Когда</th><th>Запись</th><th>Клиент</th><th>Кто изменил</th><th>Статус</th></tr></thead>
    <tbody>{rows.map(r => <tr key={r.id}>
      <td>{String(r.created_at).replace('T', ' ')}</td>
      <td>#{r.booking_id}<div className="muted">{r.box_name} · {r.service_name} · {r.car_info}</div></td>
      <td>{r.owner_name}</td>
      <td>{r.actor_name}<div className="muted">{r.actor_email} ({r.actor_role})</div></td>
      <td>{r.old_status} → <strong>{r.new_status}</strong></td>
    </tr>)}</tbody></table>)}
  </div>;
}
