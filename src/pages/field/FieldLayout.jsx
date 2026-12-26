import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { addPing, startSync, subscribe, flush, flushPings, discardFailed } from '../../utils/offline';
import {
  isApp, hasBackgroundGps, startBackgroundGps, stopBackgroundGps,
  requestNotifications, deviceStatus, requestBatteryExemption, openAppSettings,
  startNativeUploader, stopNativeUploader,
} from '../../utils/native';
import { LangProvider, useT } from '../../utils/i18n';

const metres = (a, b) => {
  const R = 6371000; const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const BATTERY_ASKED = 'brio:battery-asked';

export default function FieldLayout() {
  const { updateUser } = useAuth();
  const onLangSaved = useCallback((language) => updateUser({ language }), [updateUser]);
  return (
    <LangProvider onSaved={onLangSaved}>
      <FieldShell />
    </LangProvider>
  );
}

function FieldShell() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useT();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [sync, setSync] = useState({ pending: 0, pings: 0, failed: [], online: navigator.onLine });
  const [showSync, setShowSync] = useState(false);
  const [notice, setNotice] = useState(null); // 'battery' | 'permission' | 'update'
  const locationInterval = useRef(null);
  const watchId = useRef(null);      // browser watchPosition id
  const nativeWatch = useRef(null);  // app v1.2 background watcher id
  const wakeLock = useRef(null);
  const lastSent = useRef(null);     // { lat, lng, t }
  const nativeUpload = useRef(false); // app v1.2 sends the points itself

  // ─── tracking ─────────────────────────────────────────────────────────────
  // Keep the screen on during a session in a browser: browsers pause GPS when the phone locks
  const keepAwake = async () => {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock.current = await navigator.wakeLock.request('screen'); } catch { /* not supported */ }
  };
  // one stable handler, so removeEventListener really removes it
  const onVisibleRef = useRef(null);
  if (!onVisibleRef.current) onVisibleRef.current = () => { if (document.visibilityState === 'visible' && watchId.current !== null) keepAwake(); };
  const onVisible = onVisibleRef.current;

  const stopLocationTracking = useCallback(() => {
    if (locationInterval.current) clearInterval(locationInterval.current);
    locationInterval.current = null;
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (nativeWatch.current) stopBackgroundGps(nativeWatch.current);
    nativeWatch.current = null;
    if (nativeUpload.current) stopNativeUploader();
    nativeUpload.current = false;
    try { wakeLock.current?.release(); } catch { /* ignore */ }
    wakeLock.current = null;
    document.removeEventListener('visibilitychange', onVisible);
    lastSent.current = null;
    flushPings(); // send what is left (kept on the phone if offline)
  }, [onVisible]);

  // A point is kept when the worker has moved 25 m (with a good fix) or once a minute, at most one per 10 s.
  // Points go into the phone's queue first and are sent in small batches, so nothing is lost offline.
  const makeFilter = (sid) => (c, recordedAt) => {
    const last = lastSent.current;
    const now = Date.now();
    const keep = () => {
      lastSent.current = { lat: c.latitude, lng: c.longitude, t: now };
      if (!nativeUpload.current) addPing(sid, c, recordedAt || new Date());
    };
    if (!last) { if (c.accuracy == null || c.accuracy <= 300) keep(); return; }
    const age = now - last.t;
    if (age < 10000) return;
    const moved = metres(last, { lat: c.latitude, lng: c.longitude });
    if ((c.accuracy <= 50 && moved >= 25) || (c.accuracy <= 100 && moved >= 60) || (age >= 60000 && c.accuracy <= 300)) keep();
  };

  const askBattery = async () => {
    const st = await deviceStatus();
    if (!st || st.batteryExempt) return;
    const asked = Number(localStorage.getItem(BATTERY_ASKED) || 0);
    if (Date.now() - asked > 3 * 86400000) setNotice('battery');
  };

  const startLocationTracking = (sid) => {
    stopLocationTracking();
    const accept = makeFilter(sid);

    if (hasBackgroundGps()) {
      // App v1.2: native GPS in a foreground service, keeps running with the screen locked
      const apiUrl = new URL(`${api.defaults.baseURL || ''}/field/location/batch`, window.location.href).href;
      Promise.all([
        requestNotifications(),
        // the app posts the points itself: Android freezes this page a few minutes after the screen locks
        startNativeUploader(apiUrl, localStorage.getItem('token'), sid).then((ok) => { nativeUpload.current = ok; }),
      ]).finally(() => {
        nativeWatch.current = startBackgroundGps(
          { title: 'Brio Vet: duty on', message: 'Check-out tak location record ho rahi hai', distanceFilter: 10 },
          (loc) => accept({ latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy, speed: loc.speed, heading: loc.bearing }, loc.time ? new Date(loc.time) : new Date()),
          (code) => { if (code === 'NOT_AUTHORIZED') setNotice('permission'); },
        );
        askBattery();
      });
      return;
    }

    if (isApp()) setNotice('update'); // old app (v1.1): GPS stops when the phone locks
    if (!navigator.geolocation) return;
    const onPos = (pos) => accept(pos.coords, new Date(pos.timestamp || Date.now()));
    const opts = { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 };
    watchId.current = navigator.geolocation.watchPosition(onPos, () => {}, opts);
    // safety net: if the watch goes quiet (standing still), still report once a minute
    locationInterval.current = setInterval(() => {
      if (!lastSent.current || Date.now() - lastSent.current.t >= 60000) navigator.geolocation.getCurrentPosition(onPos, () => {}, opts);
    }, 30000);
    keepAwake();
    document.addEventListener('visibilitychange', onVisible);
  };

  // ─── start-up ─────────────────────────────────────────────────────────────
  const startRef = useRef(startLocationTracking);
  startRef.current = startLocationTracking;
  useEffect(() => {
    startSync();
    const unsub = subscribe(setSync);
    api.get('/field/session/active').then((r) => {
      if (r.data) {
        setHasActiveSession(true);
        setSessionId(r.data.id);
        startRef.current(r.data.id);
      }
    }).catch(() => { /* offline: tracking starts again at the next check-in */ });
    return () => { unsub(); stopLocationTracking(); };
  }, [stopLocationTracking]);

  const handleLogout = () => {
    stopLocationTracking();
    logout();
    navigate('/login');
  };

  const isManager = user?.role === 'manager';
  const navLinks = [
    { path: '/field', label: t('Home'), icon: '🏠', end: true },
    { path: '/field/session', label: hasActiveSession ? t('Checked in') : t('Check-in'), icon: hasActiveSession ? '🟢' : '📍' },
    { path: '/field/visits', label: t('Visits'), icon: '🤝' },
    { path: '/field/orders', label: t('Orders'), icon: '🛒' },
    { path: '/field/more', label: t('Menu'), icon: '☰', also: ['/field/customers', '/field/follow-ups', '/field/catalogue', '/field/expenses', '/field/collections', '/field/stock', '/field/leave', '/field/team'] },
  ];
  const waiting = sync.pending + sync.pings;

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="bg-slate-800 border-b border-slate-700 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-sm shrink-0">🏥</div>
          <div className="min-w-0">
            <div className="text-white text-sm font-semibold truncate">{user?.name}</div>
            <div className="text-slate-400 text-xs flex items-center gap-1">
              {hasActiveSession ? (
                <><span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse inline-block" /> {t('Checked in')} · {t('GPS on')}</>
              ) : (isManager ? t('Manager') : t('Field Worker'))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {(!sync.online || waiting > 0 || sync.failed.length > 0) && (
            <button onClick={() => setShowSync(true)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium ${sync.failed.length ? 'bg-red-900/50 text-red-300' : !sync.online ? 'bg-amber-900/50 text-amber-300' : 'bg-blue-900/50 text-blue-300'}`}>
              {!sync.online ? `📴 ${t('Offline')}` : '☁'}{waiting > 0 ? ` ${waiting}` : ''}{sync.failed.length ? ` ⚠${sync.failed.length}` : ''}
            </button>
          )}
          <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} title={t('Language')}
            className="px-2 py-1 rounded-lg text-xs text-slate-300 border border-slate-600 hover:bg-slate-700">
            {lang === 'hi' ? 'EN' : 'हिं'}
          </button>
          <button onClick={handleLogout} title={t('Logout')} className="p-2 text-slate-400 hover:text-red-400 transition rounded-lg hover:bg-slate-700">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </header>

      {/* Background GPS notices */}
      {notice && (
        <div className="bg-amber-900/40 border-b border-amber-700/50 px-4 py-2.5 text-xs text-amber-100">
          {notice === 'battery' && (
            <>
              <div className="font-semibold mb-0.5">🔋 {t('Keep tracking on when the phone is locked')}</div>
              <div className="mb-2">{t('Allow the app to run in the background, otherwise the phone may stop GPS during duty.')}</div>
              <div className="flex gap-2">
                <button onClick={() => { localStorage.setItem(BATTERY_ASKED, String(Date.now())); setNotice(null); requestBatteryExemption(); }}
                  className="px-3 py-1 rounded-lg bg-amber-500 text-slate-900 font-semibold">{t('Allow')}</button>
                <button onClick={() => { localStorage.setItem(BATTERY_ASKED, String(Date.now())); setNotice(null); }}
                  className="px-3 py-1 rounded-lg border border-amber-600">{t('Later')}</button>
              </div>
            </>
          )}
          {notice === 'permission' && (
            <>
              <div className="mb-2">📍 {t('Location permission is off. Allow "Location" for Brio Vet Manager, then check in again.')}</div>
              <div className="flex gap-2">
                <button onClick={() => { setNotice(null); openAppSettings(); }} className="px-3 py-1 rounded-lg bg-amber-500 text-slate-900 font-semibold">{t('Open settings')}</button>
                <button onClick={() => setNotice(null)} className="px-3 py-1 rounded-lg border border-amber-600">{t('Close')}</button>
              </div>
            </>
          )}
          {notice === 'update' && (
            <>
              <div className="mb-2">⬆ {t('Update the app to v1.2 so GPS keeps working when the phone is locked.')}</div>
              <div className="flex gap-2">
                <a href="/downloads/brio-vet-manager.apk" className="px-3 py-1 rounded-lg bg-amber-500 text-slate-900 font-semibold">{t('Download update')}</a>
                <button onClick={() => setNotice(null)} className="px-3 py-1 rounded-lg border border-amber-600">{t('Later')}</button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Content */}
      <main className="flex-1 overflow-auto pb-20">
        <Outlet context={{ hasActiveSession, setHasActiveSession, sessionId, setSessionId, startLocationTracking, stopLocationTracking, isManager }} />
      </main>

      {/* Waiting / failed records */}
      {showSync && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={() => setShowSync(false)}>
          <div className="bg-slate-800 border border-slate-700 rounded-t-2xl sm:rounded-2xl w-full max-w-md p-4 max-h-[75vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-white font-semibold">{sync.online ? '☁' : `📴 ${t('Offline')}`} · {waiting} {t('waiting to send')}</div>
              <button onClick={() => setShowSync(false)} className="text-slate-400 text-sm">✕</button>
            </div>
            <p className="text-slate-400 text-xs mb-3">
              {sync.pending > 0 && <>{sync.pending} visit/claim · </>}{sync.pings} GPS points.{' '}
              {lang === 'hi' ? 'नेटवर्क आते ही अपने आप भेज दिए जाएँगे।' : 'They are sent automatically when the network is back.'}
            </p>
            {sync.failed.length > 0 && (
              <div className="space-y-2 mb-3">
                <div className="text-red-300 text-xs font-semibold">⚠ {t('Could not send')}</div>
                {sync.failed.map((f) => (
                  <div key={f.key} className="bg-slate-900 border border-red-800/50 rounded-lg p-2 text-xs">
                    <div className="text-white">{f.label || f.kind} · {new Date(f.created_at).toLocaleString('en-IN')}</div>
                    <div className="text-red-300 mt-0.5">{f.error}</div>
                    <button onClick={() => discardFailed(f.key)} className="mt-1.5 px-2 py-0.5 rounded border border-red-700 text-red-300">{t('Discard')}</button>
                  </div>
                ))}
              </div>
            )}
            <button disabled={!sync.online} onClick={() => { flush(); flushPings(); }}
              className="w-full py-2 rounded-lg bg-blue-600 disabled:opacity-40 text-white text-sm">{t('Retry now')}</button>
          </div>
        </div>
      )}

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
