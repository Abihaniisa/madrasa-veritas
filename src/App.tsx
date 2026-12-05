/**
 * Top-level routing and authentication gate.
 * Nothing Veritas-specific lives here.
 */

import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { api } from './api';
import Login from './Login';
import Dashboard from './Dashboard';
import Certificate from './Certificate';

export default function App() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .me()
      .then(() => setAuthed(true))
      .catch(() => setAuthed(false));
  }, []);

  if (authed === null) {
    return <div className="boot">Loading…</div>;
  }

  return (
    <Routes>
      <Route
        path="/"
        element={
          authed ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Login
              onSuccess={() => {
                setAuthed(true);
                navigate('/dashboard');
              }}
            />
          )
        }
      />
      <Route
        path="/dashboard"
        element={
          authed ? (
            <Dashboard
              onLogout={async () => {
                await api.logout();
                setAuthed(false);
                navigate('/');
              }}
            />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route
        path="/students/:id/certificate"
        element={authed ? <Certificate /> : <Navigate to="/" replace />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
