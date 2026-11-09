import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault(); setError('');
    try { await login(email, password); nav('/'); }
    catch (err) { setError(err.message); }
  }

  return <div className="card"><h2>Вход</h2>
    <form onSubmit={submit} className="row">
      <div><label>Email</label><input value={email} onChange={e=>setEmail(e.target.value)} /></div>
      <div><label>Пароль</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} /></div>
      <div style={{alignSelf:'end'}}><button>Войти</button></div>
    </form>
    {error && <p className="error">{error}</p>}
    <p className="muted">Нет аккаунта? <Link to="/register">Регистрация</Link></p>
  </div>;
}

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name:'', email:'', password:'' });
  const [error, setError] = useState('');
  function set(k,v){ setForm(f=>({...f,[k]:v})); }
  async function submit(e){
    e.preventDefault(); setError('');
    try { await register(form); nav('/'); } catch(err){ setError(err.message); }
  }
  return <div className="card"><h2>Регистрация</h2>
    <form onSubmit={submit} className="row">
      <div><label>Имя</label><input value={form.name} onChange={e=>set('name',e.target.value)} /></div>
      <div><label>Email</label><input value={form.email} onChange={e=>set('email',e.target.value)} /></div>
      <div><label>Пароль</label><input type="password" value={form.password} onChange={e=>set('password',e.target.value)} /></div>
      <div style={{alignSelf:'end'}}><button>Создать аккаунт</button></div>
    </form>
    {error && <p className="error">{error}</p>}
  </div>;
}
