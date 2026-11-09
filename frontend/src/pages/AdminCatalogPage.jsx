import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';

export function AdminServicesPage() {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name:'', description:'', durationMin:'', price:'' });
  async function load(){ try { setServices(await api('/services')); } catch(e){ setError(e.message); } }
  useEffect(()=>{ load(); }, []);
  async function create(e){ e.preventDefault(); setError(''); try { await api('/services',{method:'POST',body:JSON.stringify({...form,durationMin:Number(form.durationMin),price:Number(form.price||0)})}); setForm({name:'',description:'',durationMin:'',price:''}); load(); } catch(e){ setError(e.message); } }
  async function toggle(id, cur){ try { await api(`/services/${id}`,{method:'PATCH',body:JSON.stringify({isActive: cur?0:1})}); load(); } catch(e){ setError(e.message); } }
  if (user?.role !== 'admin' && user?.role !== 'moderator') return <div className="card">Forbidden</div>;
  return <div>
    <div className="card"><h2>Услуги</h2>
      {(user.role==='admin'||user.role==='moderator') && <form onSubmit={create} className="row">
        <div><label>Название</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/></div>
        <div><label>Длительность (мин)</label><input type="number" value={form.durationMin} onChange={e=>setForm(f=>({...f,durationMin:e.target.value}))}/></div>
        <div><label>Цена</label><input type="number" step="0.01" value={form.price} onChange={e=>setForm(f=>({...f,price:e.target.value}))}/></div>
        <div style={{alignSelf:'end'}}><button>Добавить</button></div>
      </form>}
      {error && <p className="error">{error}</p>}
      <table><thead><tr><th>Название</th><th>Длительность</th><th>Цена</th><th>Активна</th><th></th></tr></thead>
      <tbody>{services.map(s=><tr key={s.id}><td>{s.name}</td><td>{s.duration_min}</td><td>{s.price}</td><td>{s.is_active?'да':'нет'}</td><td>{(user.role==='admin'||user.role==='moderator')&&<button className="secondary" onClick={()=>toggle(s.id,s.is_active)}>{s.is_active?'Выключить':'Включить'}</button>}</td></tr>)}</tbody></table>
    </div>
  </div>;
}

export function AdminBoxesPage() {
  const { user } = useAuth();
  const [boxes, setBoxes] = useState([]);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  async function load(){ try { setBoxes(await api('/boxes')); } catch(e){ setError(e.message); } }
  useEffect(()=>{ load(); }, []);
  async function create(e){ e.preventDefault(); setError(''); try { await api('/boxes',{method:'POST',body:JSON.stringify({name})}); setName(''); load(); } catch(e){ setError(e.message); } }
  async function toggle(id, cur){ try { await api(`/boxes/${id}`,{method:'PATCH',body:JSON.stringify({isActive: cur?0:1})}); load(); } catch(e){ setError(e.message); } }
  if (user?.role !== 'admin' && user?.role !== 'moderator') return <div className="card">Forbidden</div>;
  return <div className="card"><h2>Боксы</h2>
    <form onSubmit={create} className="row"><div><label>Название</label><input value={name} onChange={e=>setName(e.target.value)}/></div><div style={{alignSelf:'end'}}><button>Добавить</button></div></form>
    {error && <p className="error">{error}</p>}
    <table><thead><tr><th>Название</th><th>Активен</th><th></th></tr></thead>
    <tbody>{boxes.map(b=><tr key={b.id}><td>{b.name}</td><td>{b.is_active?'да':'нет'}</td><td><button className="secondary" onClick={()=>toggle(b.id,b.is_active)}>{b.is_active?'Выключить':'Включить'}</button></td></tr>)}</tbody></table>
  </div>;
}
