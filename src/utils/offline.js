// Offline mode for the field app.
// Records made without network (visits, expense claims, GPS points) are kept on the phone in
// IndexedDB and sent when the network is back. Each record carries a client_uid, so the server
// saves it once even if it is sent twice (e.g. the network dropped before the answer came back).
import api from './api';
import { hasPlugin, nativePostJson } from './native';

const DB_NAME = 'brio-field';
const STORE = 'outbox';
const PINGS = 'pings';

export const newUid = () => {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID().replace(/-/g, '');
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
};

// ─── tiny IndexedDB wrapper ──────────────────────────────────────────────────
let dbPromise = null;
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('No IndexedDB')); return; }
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(PINGS)) db.createObjectStore(PINGS, { keyPath: 'client_uid' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((err) => { dbPromise = null; throw err; });
  }
  return dbPromise;
}
async function tx(store, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    Promise.resolve(fn(s)).then((v) => { out = v; });
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
const reqP = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
const all = (store) => tx(store, 'readonly', (s) => reqP(s.getAll()));
const put = (store, v) => tx(store, 'readwrite', (s) => { s.put(v); });
const del = (store, key) => tx(store, 'readwrite', (s) => { s.delete(key); });

// ─── listeners (the "waiting to send" badge) ─────────────────────────────────
const listeners = new Set();
let state = { pending: 0, pings: 0, failed: [], syncing: false, online: navigator.onLine };
const emit = (patch) => { state = { ...state, ...patch }; listeners.forEach((l) => l(state)); };
export const subscribe = (fn) => { listeners.add(fn); fn(state); return () => listeners.delete(fn); };
async function recount() {
  try {
    const [items, pings] = await Promise.all([all(STORE), all(PINGS)]);
    emit({ pending: items.filter((i) => !i.failed).length, failed: items.filter((i) => i.failed), pings: pings.length });
  } catch { /* no IndexedDB: nothing queued */ }
}

const isNetworkError = (err) => !err?.response && err?.code !== 'ERR_CANCELED';
const userId = () => { try { return JSON.parse(localStorage.getItem('user'))?.id || null; } catch { return null; } };

function toForm(fields, files) {
  const fd = new FormData();
  Object.entries(fields || {}).forEach(([k, v]) => { if (v !== '' && v !== null && v !== undefined) fd.append(k, v); });
  Object.entries(files || {}).forEach(([k, f]) => { if (f) fd.append(k, f.blob, f.name || 'photo.jpg'); });
  return fd;
}
async function request(item) {
  const data = item.form ? toForm(item.form, item.files) : item.body;
  return api.request({ method: item.method, url: item.url, data, timeout: 30000 });
}

/**
 * Sends now, or keeps it for later when there is no network.
 * Returns { data } when sent, { queued: true } when kept. Server errors (wrong data) are thrown as usual.
 * opts: { kind, label, body } for JSON or { form, files: { field: { blob, name } } } for uploads
 */
export async function sendOrQueue(method, url, opts) {
  const key = opts.uid || newUid();
  const item = {
    key, method, url, kind: opts.kind, label: opts.label || '', created_at: new Date().toISOString(), user_id: userId(),
    body: opts.body ? { ...opts.body, client_uid: key } : undefined,
    form: opts.form ? { ...opts.form, client_uid: key } : undefined,
    files: opts.files, after: opts.after,
  };
  if (navigator.onLine) {
    try {
      const r = await request(item);
      return { data: r.data, uid: key };
    } catch (err) {
      if (!isNetworkError(err)) throw err;
    }
  }
  await put(STORE, item);
  await recount();
  return { queued: true, uid: key };
}

let flushing = null;
/** Sends everything waiting, oldest first. Stops at the first network error. */
export function flush() {
  if (flushing) return flushing;
  flushing = (async () => {
    if (!navigator.onLine || !localStorage.getItem('token')) return;
    emit({ syncing: true });
    try {
      const me = userId();
      const items = (await all(STORE)).filter((i) => !i.failed && (!i.user_id || i.user_id === me)).sort((a, b) => a.created_at.localeCompare(b.created_at));
      for (const item of items) {
        try {
          await request(item);
          await del(STORE, item.key);
        } catch (err) {
          if (isNetworkError(err)) break;
          if (err.response?.status === 401) break; // logged out: send after the next login
          // the server refused it (e.g. a deleted customer): keep it aside so the salesman can see why
          await put(STORE, { ...item, failed: true, error: err.response?.data?.message || `Error ${err.response?.status}` });
        }
      }
      await flushPings();
    } finally {
      emit({ syncing: false });
      await recount();
      flushing = null;
    }
  })();
  return flushing;
}

export async function discardFailed(key) { await del(STORE, key); await recount(); }

// ─── GPS points ──────────────────────────────────────────────────────────────
let pingTimer = null;
let lastPingFlush = 0;
/** Keeps a GPS point and sends the waiting points in one request (now, or when back online) */
export async function addPing(sessionId, c, recordedAt = new Date()) {
  const p = {
    client_uid: newUid(), session_id: sessionId, latitude: c.latitude, longitude: c.longitude,
    accuracy: c.accuracy ?? null, speed: c.speed ?? null, heading: c.heading ?? c.bearing ?? null, recorded_at: new Date(recordedAt).toISOString(),
  };
  try { await put(PINGS, p); } catch {
    // no IndexedDB: send straight away, best effort
    api.post('/field/location', p).catch(() => {});
    return;
  }
  // With the screen locked for a few minutes Android stops the page's timers, but new GPS fixes still
  // arrive from the app's background service. So send straight from here when the last send is a while ago,
  // and use the short timer only to group a burst of points into one request.
  if (Date.now() - lastPingFlush > 20000) {
    lastPingFlush = Date.now();
    flushPings().then(recount);
    return;
  }
  clearTimeout(pingTimer);
  pingTimer = setTimeout(() => { lastPingFlush = Date.now(); flushPings().then(recount); }, 1500);
}

// Inside the app, points go through native HTTP: Android throttles the WebView's own requests
// a few minutes after the screen locks, native requests keep working.
function postBatch(body) {
  if (hasPlugin('CapacitorHttp')) {
    const url = new URL(`${api.defaults.baseURL || ''}/field/location/batch`, window.location.href).href;
    return nativePostJson(url, body, localStorage.getItem('token'));
  }
  return api.post('/field/location/batch', body, { timeout: 30000 });
}

let pingFlushing = null;
export function flushPings() {
  if (pingFlushing) return pingFlushing;
  pingFlushing = (async () => {
    try {
      if (!navigator.onLine || !localStorage.getItem('token')) return;
      const points = await all(PINGS);
      const bySession = new Map();
      points.forEach((p) => { const k = p.session_id || 0; if (!bySession.has(k)) bySession.set(k, []); bySession.get(k).push(p); });
      for (const [sid, list] of bySession) {
        list.sort((a, b) => a.recorded_at.localeCompare(b.recorded_at));
        for (let i = 0; i < list.length; i += 500) {
          const chunk = list.slice(i, i + 500);
          try {
            await postBatch({ session_id: sid || null, points: chunk });
          } catch (err) {
            if (isNetworkError(err) || err.response?.status === 401) return;
            // session gone (e.g. deleted): these points can never be saved
          }
          await tx(PINGS, 'readwrite', (s) => { chunk.forEach((p) => s.delete(p.client_uid)); });
        }
      }
    } catch { /* try again later */ } finally {
      pingFlushing = null;
    }
  })();
  return pingFlushing;
}

// ─── cached lists, so the forms still open without network ───────────────────
export async function cachedGet(url, params) {
  const key = `cache:${url}:${JSON.stringify(params || {})}`;
  try {
    const r = await api.get(url, { params });
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), data: r.data })); } catch { /* storage full */ }
    return { data: r.data, cached: false };
  } catch (err) {
    if (!isNetworkError(err)) throw err;
    const hit = localStorage.getItem(key);
    if (!hit) throw err;
    return { data: JSON.parse(hit).data, cached: true };
  }
}

// ─── start ───────────────────────────────────────────────────────────────────
let started = false;
export function startSync() {
  if (started) return;
  started = true;
  window.addEventListener('online', () => { emit({ online: true }); flush(); });
  window.addEventListener('offline', () => emit({ online: false }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flush(); });
  setInterval(() => flush(), 60000);
  recount().then(() => flush());
}
