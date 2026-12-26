import React, { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

export default function FieldLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const locationInterval = useRef(null);
  const watchId = useRef(null);
  const wakeLock = useRef(null);
  const lastSent = useRef(null); // { lat, lng, t }

  useEffect(() => {
    checkActiveSession();
    return () => stopLocationTracking();
  }, []);

  const checkActiveSession = async () => {
    try {
      const r = await api.get('/field/session/active');
      if (r.data) {
        setHasActiveSession(true);
        setSessionId(r.data.id);
        startLocationTracking(r.data.id);
      }
    } catch {}
  };

  // Keep the screen on during a session: browsers pause GPS when the phone locks
  const keepAwake = async () => {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock.current = await navigator.wakeLock.request('screen'); } catch { /* not supported */ }
  };
  // one stable handler, so removeEventListener really removes it
  const onVisibleRef = useRef(null);
  if (!onVisibleRef.current) onVisibleRef.current = () => { if (document.visibilityState === 'visible' && watchId.current !== null) keepAwake(); };
  const onVisible = onVisibleRef.current;

  const stopLocationTracking = () => {
    if (locationInterval.current) clearInterval(locationInterval.current);
    locationInterval.current = null;
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    try { wakeLock.current?.release(); } catch { /* ignore */ }
    wakeLock.current = null;
    document.removeEventListener('visibilitychange', onVisible);
    lastSent.current = null;
  };

  // GPS follows the phone continuously; a point is sent when the worker has moved 25 m
  // (with a good fix) or once a minute, so the route follows the streets closely.
  const startLocationTracking = (sid) => {
    stopLocationTracking();
    if (!navigator.geolocation) return;
    const metres = (a, b) => {
      const R = 6371000; const rad = (d) => (d * Math.PI) / 180;
      const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(h));
    };
    const send = (c) => {
      lastSent.current = { lat: c.latitude, lng: c.longitude, t: Date.now() };
      api.post('/field/location', {
        session_id: sid, latitude: c.latitude, longitude: c.longitude,
        accuracy: c.accuracy, speed: c.speed, heading: c.heading,
      }).catch(() => {});
    };
    const onPos = (pos) => {
      const c = pos.coords;
      const last = lastSent.current;
      const now = Date.now();
      if (!last) { if (c.accuracy <= 300) send(c); return; }
      const age = now - last.t;
      if (age < 10000) return; // at most one point per 10 s
      const moved = metres(last, { lat: c.latitude, lng: c.longitude });
      if ((c.accuracy <= 50 && moved >= 25) || (c.accuracy <= 100 && moved >= 60) || (age >= 60000 && c.accuracy <= 300)) send(c);
    };
    const opts = { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 };
    watchId.current = navigator.geolocation.watchPosition(onPos, () => {}, opts);
    // safety net: if the watch goes quiet (standing still), still report once a minute
    locationInterval.current = setInterval(() => {
      if (!lastSent.current || Date.now() - lastSent.current.t >= 60000) navigator.geolocation.getCurrentPosition(onPos, () => {}, opts);
    }, 30000);
    keepAwake();
    document.addEventListener('visibilitychange', onVisible);
  };

  const handleLogout = () => {
    stopLocationTracking();
    logout();
    navigate('/login');
  };

  const isManager = user?.role === 'manager';
  const navLinks = [
    { path: '/field', label: 'Home', icon: '🏠', end: true },
    { path: '/field/session', label: hasActiveSession ? 'Checked in' : 'Check-in', icon: hasActiveSession ? '🟢' : '📍' },
    { path: '/field/visits', label: 'Visits', icon: '🤝' },
    { path: '/field/orders', label: 'Orders', icon: '🛒' },
    { path: '/field/more', label: 'Menu', icon: '☰', also: ['/field/customers', '/field/follow-ups', '/field/catalogue', '/field/expenses', '/field/collections', '/field/stock', '/field/leave', '/field/team'] },
  ];

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="bg-slate-800 border-b border-slate-700 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-sm">🏥</div>
          <div>
            <div className="text-white text-sm font-semibold">{user?.name}</div>
            <div className="text-slate-400 text-xs flex items-center gap-1">
              {hasActiveSession ? (
                <><span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse inline-block" /> Checked in · GPS on</>
              ) : (isManager ? 'Manager' : 'Field Worker')}
            </div>
          </div>
        </div>
        <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-red-400 transition rounded-lg hover:bg-slate-700">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
        </button>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-auto pb-20">
        <Outlet context={{ hasActiveSession, setHasActiveSession, sessionId, setSessionId, startLocationTracking, stopLocationTracking, isManager }} />
      </main>

      {/* Bottom Nav (Mobile-first) */}
      <nav className="fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-700 flex">
        {navLinks.map(link => (
          <NavLink key={link.path} to={link.path} end={link.end}
            className={({ isActive }) =>
              `flex-1 min-w-0 flex flex-col items-center justify-center py-2.5 text-[10px] sm:text-xs font-medium transition ${isActive || link.also?.some((p) => pathname.startsWith(p)) ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'}`
            }>
            <span className="text-lg sm:text-xl mb-0.5">{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
