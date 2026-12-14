import React, { useState } from 'react';
import { api, apiDownload } from '../api.js';

export function ReportsPage() {
  const [dateFrom, setDateFrom] = useState('2026-01-01');
  const [dateTo, setDateTo] = useState('2026-12-31');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function load() {
    setError(''); setLoading(true);
    try { setRows(await api(`/reports/boxes-load?dateFrom=${dateFrom}&dateTo=${dateTo}`)); setLoaded(true); }
    catch(e){ setError(e.message); }
    finally { setLoading(false); }
  }
  async function exportCsv(){
    setError('');
    try {
      await apiDownload(`/reports/boxes-load/export.csv?dateFrom=${dateFrom}&dateTo=${dateTo}`, 'boxes-load.csv');
    } catch (e) { setError(e.message); }
  }

  return <div className="card"><h2>Отчёт: загрузка боксов (SQL aggregation)</h2>
    <div className="row">
      <div><label>Дата от</label><input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)} /></div>
      <div><label>Дата до</label><input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)} /></div>
      <div style={{alignSelf:'end'}}><button onClick={load}>Загрузить</button> <button className="secondary" onClick={exportCsv}>CSV</button></div>
    </div>
    {error && <p className="error">{error}</p>}
    {loading ? <p className="muted">Загрузка…</p> : !loaded ? <p className="muted">Нажмите «Загрузить», чтобы построить отчёт.</p> : rows.length === 0 ? <p className="muted">За выбранный период записей нет.</p> : (
    <table><thead><tr><th>Бокс</th><th>Всего</th><th>Отменено</th><th>Завершено</th></tr></thead>
    <tbody>{rows.map(r=> <tr key={r.id}><td>{r.name}</td><td>{r.total_bookings}</td><td>{r.cancelled_bookings}</td><td>{r.completed_bookings ?? '-'}</td></tr>)}</tbody></table>)}
  </div>;
}
