import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';

const transitions = {
  created: ['confirmed','cancelled'], confirmed:['in_progress','cancelled'], in_progress:['completed','cancelled'], completed:[], cancelled:[]
};

export function BookingsPage() {
  const { user } = useAuth();
  const isStaff = ['admin','moderator'].includes(user?.role);
  const [rows, setRows] = useState([]);
  const [boxes, setBoxes] = useState([]);
  const [services, setServices] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ boxId:'', serviceId:'', carInfo:'', startAt:'', notes:'' });

  async function load() {
    setLoading(true);
    try {
      const [b, bxRes, sv] = await Promise.all([api('/bookings'), api('/boxes?limit=100'), api('/services')]);
      setRows(b); setBoxes(Array.isArray(bxRes) ? bxRes : (bxRes.data || [])); setServices(sv);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(()=>{ load(); }, []);

  async function create(e){ e.preventDefault(); setError('');
    try {
      const payload = { ...form, boxId:Number(form.boxId), serviceId:Number(form.serviceId), startAt: form.startAt.includes('T') ? form.startAt.replace('T',' ') + ':00' : form.startAt };
      await api('/bookings', { method:'POST', body: JSON.stringify(payload) });
      setForm({ boxId:'', serviceId:'', carInfo:'', startAt:'', notes:'' }); load();
    } catch(e){ setError(e.message); }
  }
  async function setStatus(id, status){ setError(''); try { await api(`/bookings/${id}/status`, { method:'PATCH', body: JSON.stringify({ status }) }); load(); } catch(e){ setError(e.message); } }

  return <div>
    <div className="card"><h2>Новая запись</h2>
      <form onSubmit={create} className="row">
        <div><label>Бокс</label><select value={form.boxId} onChange={e=>setForm(f=>({...f,boxId:e.target.value}))}><option value="">Выберите</option>{boxes.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
        <div><label>Услуга</label><select value={form.serviceId} onChange={e=>setForm(f=>({...f,serviceId:e.target.value}))}><option value="">Выберите</option>{services.map(s=><option key={s.id} value={s.id}>{s.name} ({s.price} ₽, {s.duration_min} мин)</option>)}</select></div>
        <div><label>Авто (марка/номер)</label><input value={form.carInfo} onChange={e=>setForm(f=>({...f,carInfo:e.target.value}))} /></div>
        <div><label>Начало</label><input type="datetime-local" value={form.startAt} onChange={e=>setForm(f=>({...f,startAt:e.target.value}))} /></div>
        <div style={{alignSelf:'end'}}><button>Записаться</button></div>
      </form>
      <p className="muted">Конец рассчитывается автоматически на сервере: начало + длительность выбранной услуги. Создание записи защищено на backend (транзакция + проверка пересечений, 409 при конфликте). IDOR-защита: пользователь видит только свои записи.</p>
      {error && <p className="error">{error}</p>}
    </div>
    <div className="card"><h2>Записи</h2>
      {loading ? <p className="muted">Загрузка…</p> : rows.length === 0 ? <p className="muted">Записей пока нет.</p> : (
      <table><thead><tr><th>ID</th>{isStaff && <th>Клиент</th>}<th>Бокс</th><th>Услуга</th><th>Авто</th><th>Время</th><th>Статус</th><th>Действия</th></tr></thead>
      <tbody>{rows.map(r=> <tr key={r.id}>
        <td>{r.id}</td>{isStaff && <td>{r.user_name}<div className="muted">{r.user_email}</div></td>}
        <td>{r.box_name}</td><td>{r.service_name}</td><td>{r.car_info}</td>
        <td>{String(r.start_at).replace('T',' ').slice(0,16)}<br/>— {String(r.end_at).replace('T',' ').slice(0,16)}</td>
        <td>{r.status}</td>
        <td>{(isStaff ? transitions[r.status] : (r.status!=='cancelled'&&r.status!=='completed'?['cancelled']:[])).map(s=> <button key={s} className="secondary" onClick={()=>setStatus(r.id,s)} style={{marginRight:6, marginBottom:6}}>{s}</button>)}</td>
      </tr>)}</tbody></table>)}
    </div>
  </div>;
}

