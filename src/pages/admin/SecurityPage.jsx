import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { downloadXlsx } from '../../utils/exporters';
import { selectCls, inputCls, Spinner } from './SalesOrdersPage';

const TABS = [['audit', 'Audit log'], ['devices', 'Logged-in devices'], ['twofa', 'Two-step login']];
const when = (v) => (v ? new Date(v).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export default function SecurityPage() {
  const [tab, setTab] = useState('audit');
  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Security</h1>
      <p className="text-slate-400 text-sm mb-4">Who changed what, which devices are logged in, and two-step login for admin accounts.</p>
      <div className="flex flex-wrap gap-2 mb-4">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-2 rounded-xl text-sm ${tab === k ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>{l}</button>
        ))}
      </div>
      {tab === 'audit' && <AuditLog />}
      {tab === 'devices' && <Devices />}
      {tab === 'twofa' && <TwoFactor />}
    </div>
  );
}

// ─── audit log ───────────────────────────────────────────────────────────────
const ACTION_CLS = {
  create: 'bg-emerald-900/40 text-emerald-300', update: 'bg-blue-900/40 text-blue-300', delete: 'bg-red-900/40 text-red-300',
  login: 'bg-slate-700 text-slate-300', login_failed: 'bg-orange-900/40 text-orange-300', recovery_code: 'bg-amber-900/40 text-amber-300',
};
const ENTITY_LABEL = (e) => (e || '').replace(/^cms\//, 'website/').replace(/-/g, ' ');

function AuditLog() {
  const [people, setPeople] = useState([]);
  const [f, setF] = useState({ user_id: '', action: '', entity: '', from: '', to: '', search: '' });
  const [data, setData] = useState(null);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState(null);

  useEffect(() => { api.get('/workers').then((r) => setPeople(r.data)).catch(() => {}); }, []);
  const params = useCallback((extra = {}) => ({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), limit: 200, ...extra }), [f]);
  const load = useCallback(async () => {
    setData(null);
    try { const r = await api.get('/admin/audit-log', { params: params() }); setData(r.data); setMore(r.data.rows.length === 200); } catch (err) { toast.error(err.response?.data?.message || 'Load failed'); }
  }, [params]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  const loadMore = async () => {
    const last = data.rows[data.rows.length - 1];
    const r = await api.get('/admin/audit-log', { params: params({ before: last.id }) });
    setData({ ...data, rows: [...data.rows, ...r.data.rows] });
    setMore(r.data.rows.length === 200);
  };
  const exportXlsx = () => downloadXlsx('audit-log.xlsx', ['Time', 'User', 'Role', 'Action', 'What', 'Record', 'Path', 'Details', 'IP'],
    data.rows.map((r) => [when(r.created_at), r.user_name || '', r.user_role || '', r.action, ENTITY_LABEL(r.entity), r.entity_id || '', r.path || '', r.details || '', r.ip || '']));

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <select className={selectCls} value={f.user_id} onChange={(e) => setF({ ...f, user_id: e.target.value })}>
          <option value="">Everyone (search a name for admins)</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className={selectCls} value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })}>
          <option value="">All actions</option>
          {['create', 'update', 'delete', 'login', 'login_failed', 'recovery_code'].map((a) => <option key={a} value={a}>{a.replace('_', ' ')}</option>)}
        </select>
        <select className={selectCls} value={f.entity} onChange={(e) => setF({ ...f, entity: e.target.value })}>
          <option value="">Everything</option>
          {(data?.entities || []).map((e) => <option key={e} value={e}>{ENTITY_LABEL(e)}</option>)}
        </select>
        <input type="date" className={selectCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input type="date" className={selectCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        <input className={selectCls} placeholder="Search…" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} />
        <button onClick={exportXlsx} disabled={!data?.rows.length} className="ml-auto px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
      </div>
      {!data ? <Spinner /> : (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              <th className="text-left p-3">Time</th><th className="text-left p-3">Who</th><th className="text-left p-3">Action</th><th className="text-left p-3">What</th><th className="text-left p-3">Details</th>
            </tr></thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} onClick={() => setOpen(open === r.id ? null : r.id)} className="border-b border-slate-700/60 hover:bg-slate-700/30 cursor-pointer align-top">
                  <td className="p-3 text-slate-300 whitespace-nowrap">{when(r.created_at)}</td>
                  <td className="p-3"><div className="text-white">{r.user_name || '—'}</div><div className="text-slate-500 text-xs">{r.user_role || ''}</div></td>
                  <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${ACTION_CLS[r.action] || 'bg-slate-700 text-slate-300'}`}>{r.action.replace('_', ' ')}</span></td>
                  <td className="p-3 text-slate-200 capitalize">{ENTITY_LABEL(r.entity)}{r.entity_id && <span className="text-slate-500"> #{r.entity_id}</span>}</td>
                  <td className="p-3 text-slate-400 text-xs max-w-md">
                    {open === r.id ? <pre className="whitespace-pre-wrap break-all text-slate-300">{prettify(r.details)}{`\n${r.path || ''}  ·  ${r.ip || ''}`}</pre>
                      : <span className="line-clamp-1 break-all">{r.details || r.path || ''}</span>}
                  </td>
                </tr>
              ))}
              {!data.rows.length && <tr><td colSpan={5} className="p-6 text-center text-slate-500">Nothing recorded yet</td></tr>}
            </tbody>
          </table>
          {more && <div className="p-3 text-center"><button onClick={loadMore} className="text-blue-300 text-sm">Load older</button></div>}
        </div>
      )}
      <p className="text-slate-500 text-xs mt-2">Every change saved by a logged-in person is recorded, with passwords and secret codes hidden. GPS points are not listed.</p>
    </>
  );
}
function prettify(d) {
  if (!d) return '';
  try { return JSON.stringify(JSON.parse(d), null, 2); } catch { return d; }
}

// ─── devices ─────────────────────────────────────────────────────────────────
const device = (ua = '') => {
  if (/BrioVetApp/.test(ua)) return '📱 Brio Vet app';
  if (/Android/.test(ua)) return '📱 Android browser';
  if (/iPhone|iPad/.test(ua)) return '📱 iPhone';
  if (/Windows/.test(ua)) return '💻 Windows';
  if (/Macintosh/.test(ua)) return '💻 Mac';
  return '🌐 Browser';
};
function Devices() {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const load = useCallback(async () => {
    try { setRows((await api.get('/admin/sessions')).data); } catch (err) { toast.error(err.response?.data?.message || 'Load failed'); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const out = async (s) => {
    if (!window.confirm(`Log out ${s.user_name} on this device?`)) return;
    try { await api.delete(`/auth/sessions/${s.id}`); toast.success('Logged out'); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const outAll = async (s) => {
    if (!window.confirm(`Log out ${s.user_name} on ALL devices?`)) return;
    try { const r = await api.post('/auth/sessions/revoke-all', { user_id: s.user_id, keep_current: false }); toast.success(r.data.message); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const shown = (rows || []).filter((r) => !q || `${r.user_name} ${r.username}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="flex gap-2 mb-3 items-center">
        <input className={selectCls} placeholder="Search person…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-slate-400 text-sm">{shown.length} active device(s)</span>
      </div>
      {!rows ? <Spinner /> : (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              <th className="text-left p-3">Person</th><th className="text-left p-3">Device</th><th className="text-left p-3">Logged in</th><th className="text-left p-3">Last active</th><th className="p-3" />
            </tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id} className="border-b border-slate-700/60">
                  <td className="p-3"><div className="text-white">{s.user_name}</div><div className="text-slate-500 text-xs">{s.username} · {s.role}</div></td>
                  <td className="p-3 text-slate-300">{device(s.user_agent)}{s.current && <span className="ml-2 text-xs text-emerald-300">this device</span>}<div className="text-slate-500 text-xs">{s.ip}</div></td>
                  <td className="p-3 text-slate-300 whitespace-nowrap">{when(s.created_at)}</td>
                  <td className="p-3 text-slate-300 whitespace-nowrap">{when(s.last_seen)}</td>
                  <td className="p-3 text-right whitespace-nowrap space-x-3 text-xs">
                    {!s.current && <button onClick={() => out(s)} className="text-red-300">Log out</button>}
                    <button onClick={() => outAll(s)} className="text-slate-400 hover:text-red-300">All devices</button>
                  </td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={5} className="p-6 text-center text-slate-500">No devices</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-slate-500 text-xs mt-2">A salesman who left or lost a phone: log them out here (and deactivate them in Workers). People who logged in before this update are not listed until they log in again.</p>
    </>
  );
}

// ─── two-step login ──────────────────────────────────────────────────────────
function TwoFactor() {
  const { user } = useAuth();
  const [status, setStatus] = useState(null);
  const [setup, setSetup] = useState(null); // { secret, qr }
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState(null);
  const [password, setPassword] = useState('');

  const load = useCallback(() => api.get('/auth/2fa/status').then((r) => setStatus(r.data)).catch(() => toast.error('Load failed')), []);
  useEffect(() => { load(); }, [load]);

  const start = async () => {
    try {
      const r = await api.post('/auth/2fa/setup');
      setSetup({ secret: r.data.secret, qr: await QRCode.toDataURL(r.data.otpauth, { width: 220, margin: 1 }) });
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const enable = async () => {
    try { const r = await api.post('/auth/2fa/enable', { code }); setCodes(r.data.recovery_codes); setSetup(null); setCode(''); load(); toast.success(r.data.message); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const disable = async () => {
    try { await api.post('/auth/2fa/disable', { password }); setPassword(''); load(); toast.success('Two-step login is off'); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };

  if (!status) return <Spinner />;
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 max-w-xl space-y-4">
      <div className="text-white font-medium">Your account: {user?.username}</div>
      {codes && (
        <div className="bg-amber-900/30 border border-amber-700/50 rounded-xl p-4">
          <div className="text-amber-200 font-medium mb-2">Save these recovery codes now</div>
          <p className="text-amber-100/80 text-sm mb-3">Each one logs you in once if you lose your phone. They are shown only this time.</p>
          <div className="grid grid-cols-2 gap-2 font-mono text-white">{codes.map((c) => <div key={c} className="bg-slate-900 rounded px-2 py-1 text-center">{c}</div>)}</div>
          <button onClick={() => downloadXlsx('brio-recovery-codes.xlsx', ['Recovery code'], codes.map((c) => [c]))} className="text-blue-300 text-sm mt-3">⬇ Download</button>
        </div>
      )}
      {status.enabled ? (
        <>
          <div className="text-emerald-300">✅ Two-step login is ON. {status.recovery_left} recovery code(s) left.</div>
          <div className="text-slate-400 text-sm">To turn it off (e.g. new phone), enter your password:</div>
          <div className="flex gap-2"><input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
            <button onClick={disable} className="bg-red-600 text-white text-sm px-4 rounded-lg whitespace-nowrap">Turn off</button></div>
        </>
      ) : setup ? (
        <>
          <ol className="text-slate-300 text-sm list-decimal pl-5 space-y-1">
            <li>Install <b>Google Authenticator</b> or <b>Microsoft Authenticator</b> on your phone.</li>
            <li>In the app tap <b>+</b> → <b>Scan a QR code</b> and scan this:</li>
          </ol>
          <img src={setup.qr} alt="QR code" className="bg-white rounded-lg p-2" />
          <div className="text-slate-500 text-xs">Can't scan? Enter this key: <span className="font-mono text-slate-300 break-all">{setup.secret}</span></div>
          <div className="text-slate-300 text-sm">3. Type the 6-digit code the app shows:</div>
          <div className="flex gap-2"><input className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" placeholder="123456" />
            <button onClick={enable} className="bg-emerald-600 text-white text-sm px-4 rounded-lg whitespace-nowrap">Turn on</button></div>
        </>
      ) : (
        <>
          <div className="text-slate-300 text-sm">Two-step login is <b>off</b>. When it is on, logging in as admin needs your password <b>and</b> a code from your phone, so a stolen password alone is not enough.</div>
          <button onClick={start} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg">Set up two-step login</button>
        </>
      )}
    </div>
  );
}
