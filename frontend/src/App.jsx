import React from 'react';
import { Routes, Route, Link, Navigate } from 'react-router-dom';
import { useAuth } from './auth/AuthContext.jsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.jsx';
import { BookingsPage } from './pages/BookingsPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { AdminUsersPage } from './pages/AdminUsersPage.jsx';
import { AdminStatusHistoryPage } from './pages/AdminStatusHistoryPage.jsx';
import { AdminServicesPage, AdminBoxesPage } from './pages/AdminCatalogPage.jsx';

function Protected({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function App() {
  const { user, logout } = useAuth();
  const isStaff = ['admin','moderator'].includes(user?.role);
  return <div className="container">
    <nav>
      <strong>AutoService</strong>
      {user ? <>
        <Link to="/">Записи</Link>
        {isStaff && <Link to="/reports">Отчёты</Link>}
        {isStaff && <Link to="/catalog/services">Услуги</Link>}
        {isStaff && <Link to="/catalog/boxes">Боксы</Link>}
        {user.role === 'admin' && <Link to="/admin/users">Пользователи</Link>}
        {user.role === 'admin' && <Link to="/admin/status-history">Журнал статусов</Link>}
        <span className="muted">{user.name} ({user.role})</span>
        <button className="secondary" onClick={logout}>Выйти</button>
      </> : <>
        <Link to="/login">Вход</Link>
        <Link to="/register">Регистрация</Link>
      </>}
    </nav>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/reports" element={<Protected>{isStaff ? <ReportsPage /> : <Navigate to="/" />}</Protected>} />
      <Route path="/catalog/services" element={<Protected>{isStaff ? <AdminServicesPage /> : <Navigate to="/" />}</Protected>} />
      <Route path="/catalog/boxes" element={<Protected>{isStaff ? <AdminBoxesPage /> : <Navigate to="/" />}</Protected>} />
      <Route path="/admin/users" element={<Protected>{user?.role === 'admin' ? <AdminUsersPage /> : <Navigate to="/" />}</Protected>} />
      <Route path="/admin/status-history" element={<Protected>{user?.role === 'admin' ? <AdminStatusHistoryPage /> : <Navigate to="/" />}</Protected>} />
      <Route path="/" element={<Protected><BookingsPage /></Protected>} />
    </Routes>
  </div>;
}
