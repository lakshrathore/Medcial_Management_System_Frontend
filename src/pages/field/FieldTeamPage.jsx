import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useT } from '../../utils/i18n';
import {
  ATTENDANCE_STATUS, customerType, fmtDate, fmtMinutes, fmtTime, localYmd,
} from '../../utils/fieldForce';

const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
function loadLeaflet() {
  if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LEAFLET_CSS; document.head.appendChild(l);
  }
  return new Promise((resolve, reject) => {
    if (window.L) return resolve(window.L);
    const existing = document.querySelector(`script[src="${LEAFLET_JS}"]`);
    const s = existing || document.createElement('script');
    s.addEventListener('load', () => resolve(window.L));
    s.addEventListener('error', reject);
    if (!existing) { s.src = LEAFLET_JS; document.head.appendChild(s); }
  });
}

// Where the checked-in team members are now (refreshes every 60 s)
function TeamMap() {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const [count, setCount] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const r = await api.get('/field/location/live');
      setCount(r.data.length);
      const L = window.L;
      if (!L || !map.current) return;
      layer.current.clearLayers();
      const pts = [];
      r.data.forEach((p) => {
        const ll = [Number(p.latitude), Number(p.longitude)];
        pts.push(ll);
        const age = Math.round((Date.now() - new Date(p.recorded_at)) / 60000);
        L.circleMarker(ll, { radius: 8, color: '#fff', weight: 2, fillColor: age > 10 ? '#f59e0b' : '#22c55e', fillOpacity: 1 })
          .bindPopup(`<b>${p.worker_name}</b><br>${age} min pehle`).addTo(layer.current);
      });
      if (pts.length) map.current.fitBounds(pts, { padding: [30, 30], maxZoom: 15 });
    } catch { /* keep the old markers */ }
  }, []);

  useEffect(() => {
    let timer;
    loadLeaflet().then((L) => {
      if (!box.current || map.current) return;
      map.current = L.map(box.current).setView([26.9124, 75.7873], 7);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map.current);
      layer.current = L.layerGroup().addTo(map.current);
      refresh();
      timer = setInterval(refresh, 60000);
    }).catch(() => toast.error('Map load nahi hua'));
    return () => { clearInterval(timer); if (map.current) { map.current.remove(); map.current = null; } };
  }, [refresh]);

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden mb-4">
      <div className="px-3 py-2 text-xs text-slate-300 flex justify-between">
        <span>📍 Team live ({count ?? '…'} checked in)</span>
        <span className="text-slate-500">🟢 live · 🟠 10+ min purana</span>
      </div>
      <div ref={box} style={{ height: 260 }} />
    </div>
  );
}

export default function FieldTeamPage() {
  const { t: tr } = useT();
  const [data, setData] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [open, setOpen] = useState(null); // member id whose visits are shown
  const [visits, setVisits] = useState({});
  const [selfie, setSelfie] = useState(null);
  const [tab, setTab] = useState('today'); // today | leave | map

  const load = useCallback(async () => {
    try {
      const [o, l] = await Promise.all([api.get('/team/overview'), api.get('/leave', { params: { scope: 'team', status: 'pending' } })]);
      setData(o.data); setLeaves(l.data);
    } catch (err) { toast.error(err.response?.data?.message || 'Team load nahi hui'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (m) => {
    if (open === m.id) { setOpen(null); return; }
    setOpen(m.id);
    if (!visits[m.id]) {
      const today = localYmd();
      try {
        const [v, s] = await Promise.all([
          api.get('/field/visits', { params: { worker_id: m.id, date_from: today, date_to: today } }),
          api.get('/field/sessions', { params: { worker_id: m.id, date_from: today, date_to: today } }),
        ]);
        setVisits((x) => ({ ...x, [m.id]: { visits: v.data, sessions: s.data } }));
      } catch { toast.error('Visits load nahi hue'); }
    }
  };
  const showSelfie = async (sessionId, which, name) => {
    try {
      const r = await api.get(`/attendance/selfie/${sessionId}`, { params: { which } });
      setSelfie({ url: r.data.url, title: `${name} · ${which === 'end' ? 'check-out' : 'check-in'}` });
    } catch (err) { toast.error(err.response?.data?.message || 'Selfie nahi mili'); }
  };
  const decide = async (l, status) => {
    const note = status === 'rejected' ? window.prompt('Reject karne ka reason (optional):') : '';
    if (note === null) return;
    try {
      await api.put(`/leave/${l.id}/decision`, { status, note });
      toast.success(status === 'approved' ? 'Approved ✅' : 'Rejected');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };

  if (!data) return <div className="flex justify-center py-10"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
  const s = data.summary;

  return (
    <div className="p-4 max-w-lg mx-auto">
      <h1 className="text-xl font-bold text-white mb-1">{tr('Meri Team')}</h1>
      <p className="text-slate-400 text-xs mb-3">{fmtDate(data.date)} · {s.members} log</p>
      <div className="grid grid-cols-4 gap-2 mb-4 text-center">
        {[['Present', s.present, 'text-emerald-300'], ['Abhi on', s.checked_in_now, 'text-green-300'], ['Leave', s.on_leave, 'text-amber-300'], ['Absent', s.absent, 'text-red-300']].map(([l, v, c]) => (
          <div key={l} className="bg-slate-800 border border-slate-700 rounded-xl py-2"><div className={`font-bold ${c}`}>{v}</div><div className="text-slate-400 text-[11px]">{l}</div></div>
        ))}
      </div>
      <div className="flex bg-slate-800 border border-slate-700 rounded-xl p-0.5 text-xs mb-4">
        {[['today', `Aaj (${s.visits_today} visits)`], ['leave', `Leave (${leaves.length})`], ['map', 'Live map']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 py-2 rounded-lg ${tab === k ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{l}</button>
        ))}
      </div>

      {tab === 'map' && <TeamMap />}

      {tab === 'leave' && (leaves.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center text-slate-400 text-sm">Koi pending leave nahi</div>
      ) : (
        <div className="space-y-2">
          {leaves.map((l) => (
            <div key={l.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3">
              <div className="text-white text-sm font-medium">{l.user_name}</div>
              <div className="text-slate-300 text-xs mt-0.5">{fmtDate(l.from_date)}{l.to_date !== l.from_date ? ` – ${fmtDate(l.to_date)}` : ''} · {l.half_day ? 'Half day' : `${l.days} din`} · <span className="capitalize">{l.leave_type}</span></div>
              {l.reason && <div className="text-slate-400 text-xs italic mt-0.5">"{l.reason}"</div>}
              <div className="flex gap-2 mt-2">
                <button onClick={() => decide(l, 'rejected')} className="flex-1 bg-red-900/50 hover:bg-red-800 text-red-200 text-xs py-2 rounded-lg">✕ Reject</button>
                <button onClick={() => decide(l, 'approved')} className="flex-1 bg-emerald-700 hover:bg-emerald-600 text-white text-xs py-2 rounded-lg">✓ Approve</button>
              </div>
            </div>
          ))}
        </div>
      ))}

      {tab === 'today' && (data.members.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center text-slate-400 text-sm">
          Aapki team mein abhi koi nahi. Admin → Workers mein salesman ka "Manager" aapko chunein.
        </div>
      ) : (
        <div className="space-y-2">
          {data.members.map((m) => {
            const st = ATTENDANCE_STATUS[m.status] || ATTENDANCE_STATUS.absent;
            const detail = visits[m.id];
            return (
              <div key={m.id} className="bg-slate-800 border border-slate-700 rounded-xl">
                <button className="w-full text-left p-3" onClick={() => toggle(m)}>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-white text-sm font-medium">
                      {m.checked_in_now && <span className="inline-block w-2 h-2 bg-green-500 rounded-full animate-pulse mr-1.5" />}
                      {m.name} {m.role === 'manager' && <span className="text-[10px] text-blue-300">(Manager)</span>}
                    </span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${st.dark}`}>{st.label}</span>
                  </div>
                  <div className="text-slate-400 text-xs mt-1 flex flex-wrap gap-x-3">
                    <span>In {fmtTime(m.first_in)}</span><span>Out {m.checked_in_now ? '—' : fmtTime(m.last_out)}</span>
                    <span>{fmtMinutes(m.minutes)}</span><span>🤝 {m.visits_today}</span>
                    {m.overdue_follow_ups > 0 && <span className="text-red-300">📅 {m.overdue_follow_ups} overdue</span>}
                    {m.pending_leaves > 0 && <span className="text-amber-300">📝 leave</span>}
                  </div>
                </button>
                {open === m.id && (
                  <div className="border-t border-slate-700 p-3 space-y-2">
                    {!detail ? <div className="text-slate-500 text-xs">Load ho raha hai…</div> : (
                      <>
                        {detail.sessions.map((x) => (
                          <div key={x.id} className="flex gap-2 text-xs">
                            <button onClick={() => showSelfie(x.id, 'start', m.name)} className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-2 py-1 rounded">🤳 In {fmtTime(x.start_time)}</button>
                            {x.end_time && <button onClick={() => showSelfie(x.id, 'end', m.name)} className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-2 py-1 rounded">🤳 Out {fmtTime(x.end_time)}</button>}
                          </div>
                        ))}
                        {detail.visits.length === 0 ? <div className="text-slate-500 text-xs">Aaj koi visit nahi</div> : detail.visits.map((v) => (
                          <div key={v.id} className="bg-slate-700/40 rounded-lg p-2 text-xs">
                            <div className="text-white">{customerType(v.customer_type).icon} {v.doctor_name} <span className="text-slate-400">· {fmtTime(v.arrival_time)}{v.duration_minutes ? ` · ${v.duration_minutes} min` : ''}</span></div>
                            {v.purpose && <div className="text-slate-300">🎯 {v.purpose}</div>}
                            {v.products_discussed?.length > 0 && <div className="text-slate-300">💬 {v.products_discussed.map((p) => p.name).join(', ')}</div>}
                            {v.samples?.length > 0 && <div className="text-blue-300">🧪 {v.samples.map((x) => `${x.name} × ${x.qty}`).join(', ')}</div>}
                            {v.doctor_feedback && <div className="text-slate-300 italic">"{v.doctor_feedback}"</div>}
                            {v.next_follow_up && <div className="text-amber-300">📅 Follow-up {fmtDate(v.next_follow_up)}</div>}
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {selfie && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelfie(null)}>
          <div className="text-center">
            <img src={selfie.url} alt="Selfie" className="max-h-[70vh] max-w-full rounded-2xl mx-auto" />
            <div className="text-white text-sm mt-2">{selfie.title}</div>
          </div>
        </div>
      )}
    </div>
  );
}
