import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';

export function AdminServicesPage() {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name:'', description:'', durationMin:'', price:'' });
  async function load(){ setLoading(true); try { setServices(await api('/services')); } catch(e){ setError(e.message); } finally { setLoading(false); } }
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
      {loading ? <p className="muted">Загрузка…</p> : services.length === 0 ? <p className="muted">Услуги не найдены.</p> : (
      <table><thead><tr><th>Название</th><th>Длительность</th><th>Цена</th><th>Активна</th><th></th></tr></thead>
      <tbody>{services.map(s=><tr key={s.id}><td>{s.name}</td><td>{s.duration_min}</td><td>{s.price}</td><td>{s.is_active?'да':'нет'}</td><td>{(user.role==='admin'||user.role==='moderator')&&<button className="secondary" onClick={()=>toggle(s.id,s.is_active)}>{s.is_active?'Выключить':'Включить'}</button>}</td></tr>)}</tbody></table>)}
    </div>
  </div>;
}

export function AdminBoxesPage() {
  const { user } = useAuth();
  const [boxes, setBoxes] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [isActive, setIsActive] = useState(''); // '', '1', '0'
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(6);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [form, setForm] = useState({ name: '', description: '', imageUrl: '' });

  // Debounce search input and reset to first page.
  useEffect(() => {
    const t = setTimeout(() => { setQ(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  async function load(targetPage = page) {
    setError(''); setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(targetPage), limit: String(limit) });
      if (q) params.set('q', q);
      if (isActive) params.set('isActive', isActive);
      const res = await api(`/boxes?${params.toString()}`);
      setBoxes(Array.isArray(res) ? res : (res.data || []));
      setTotal(res.total ?? (Array.isArray(res) ? res.length : 0));
      setTotalPages(res.totalPages ?? 1);
      if (res.page && res.page !== targetPage) setPage(res.page);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [page, q, isActive, limit]); // eslint-disable-line react-hooks/exhaustive-deps

  async function create(e) {
    e.preventDefault(); setError('');
    try {
      await api('/boxes', { method: 'POST', body: JSON.stringify({ name: form.name, description: form.description || null, imageUrl: form.imageUrl || null }) });
      setForm({ name: '', description: '', imageUrl: '' });
      setPage(1);
      load(1);
    } catch (e) { setError(e.message); }
  }
  async function toggle(id, cur) {
    setError('');
    try { await api(`/boxes/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive: cur ? 0 : 1 }) }); load(page); }
    catch (e) { setError(e.message); }
  }
  function changeFilter(value) { setIsActive(value); setPage(1); }
  function changeLimit(value) { setLimit(Number(value)); setPage(1); }

  if (user?.role !== 'admin' && user?.role !== 'moderator') return <div className="card">Forbidden</div>;

  return <div>
    <div className="card"><h2>Боксы</h2>
      <form onSubmit={create} className="row">
        <div><label>Название</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
        <div><label>Описание</label><input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
        <div><label>URL картинки</label><input value={form.imageUrl} onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))} placeholder="https://…" /></div>
        <div style={{ alignSelf: 'end' }}><button>Добавить</button></div>
      </form>
    </div>

    <div className="card">
      <div className="row">
        <div>
          <label>Поиск по названию</label>
          <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="Например: Box 1" />
        </div>
        <div>
          <label>Фильтр: активность</label>
          <select value={isActive} onChange={e => changeFilter(e.target.value)}>
            <option value="">Все</option>
            <option value="1">Только активные</option>
            <option value="0">Только неактивные</option>
          </select>
        </div>
        <div>
          <label>На странице</label>
          <select value={limit} onChange={e => changeLimit(e.target.value)}>
            <option value="6">6</option>
            <option value="12">12</option>
            <option value="24">24</option>
          </select>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      <p className="muted">Всего боксов: {total} • Страница {page} из {totalPages}</p>

      {loading ? <p className="muted">Загрузка…</p> : boxes.length === 0 ? <p className="muted">Боксы не найдены.</p> : (
        <div className="boxes-grid">
          {boxes.map(b => (
            <article className="box-card" key={b.id}>
              <img
                src={b.image_url || `https://picsum.photos/seed/box-${b.id}/800/500`}
                alt={b.name}
                loading="lazy"
                onError={(e) => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = '1'; e.currentTarget.src = `https://picsum.photos/seed/box-${b.id}/800/500`; } }}
              />
              <div className="box-card-body">
                <h3>{b.name}</h3>
                <span className={`badge ${b.is_active ? 'active' : 'inactive'}`}>{b.is_active ? 'Активен' : 'Неактивен'}</span>
                {b.description && <p className="muted" style={{ margin: 0 }}>{b.description}</p>}
                <div style={{ marginTop: 'auto' }}>
                  <button className="secondary" onClick={() => toggle(b.id, b.is_active)}>{b.is_active ? 'Выключить' : 'Включить'}</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="pagination">
        <button className="secondary" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Назад</button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
          <button key={p} className={p === page ? 'active' : 'secondary'} onClick={() => setPage(p)}>{p}</button>
        ))}
        <button className="secondary" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>Вперёд</button>
      </div>
    </div>
  </div>;
}
