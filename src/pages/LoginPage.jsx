import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { isInApp, APP_PAGE } from '../site/appDownload';

export default function LoginPage() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [ticket, setTicket] = useState(null); // two-step login: password was right, code next
  const [code, setCode] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const finish = (data) => {
    login(data.user, data.token);
    const role = data.user.role;
    if (role === 'admin') navigate('/admin');
    else if (role === 'worker') navigate('/worker');
    else navigate('/field');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (ticket) {
        const res = await api.post('/auth/2fa', { ticket, code });
        finish(res.data);
      } else {
        const res = await api.post('/auth/login', form);
        if (res.data.two_factor_required) { setTicket(res.data.ticket); setCode(''); }
        else finish(res.data);
      }
    } catch (err) {
      if (!err.response) toast.error('No internet connection. Please try again.');
      else toast.error(err.response?.data?.message || 'Login failed');
      if (ticket && /again/i.test(err.response?.data?.message || '')) setTicket(null); // ticket expired
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 mb-4 shadow-lg">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white">Medical Manager</h1>
          <p className="text-slate-400 text-sm mt-1">Manufacturing & Field Tracking</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-slate-800 rounded-2xl p-6 shadow-xl border border-slate-700">
          {ticket ? (
            <div className="mb-6">
              <div className="text-white font-medium mb-1">Two-step login</div>
              <p className="text-slate-400 text-sm mb-4">Open your authenticator app and type the 6-digit code for Brio Vet Pharma. Lost your phone? Type one of your recovery codes.</p>
              <input value={code} onChange={(e) => setCode(e.target.value)} autoFocus inputMode="numeric" autoComplete="one-time-code"
                className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-3 text-white text-center text-xl tracking-widest focus:outline-none focus:border-blue-500"
                placeholder="123456" required />
              <button type="button" onClick={() => setTicket(null)} className="text-slate-400 text-xs mt-3 hover:text-white">← Back to password</button>
            </div>
          ) : (<>
          <div className="mb-4">
            <label className="block text-slate-300 text-sm font-medium mb-2">Username</label>
            <input
              type="text"
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
              className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
              placeholder="Enter username"
              required
            />
          </div>
          <div className="mb-6">
            <label className="block text-slate-300 text-sm font-medium mb-2">Password</label>
            <input
              type="password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
              placeholder="Enter password"
              required
            />
          </div>
          </>)}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition flex items-center justify-center gap-2"
          >
            {loading ? (
              <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Logging in...</>
            ) : ticket ? 'Verify' : 'Login'}
          </button>
        </form>
        {!isInApp() && (
          <a href={APP_PAGE} className="mt-5 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-white transition">
            <span aria-hidden="true">📱</span> Download the Android app for staff
          </a>
        )}
      </div>
    </div>
  );
}
