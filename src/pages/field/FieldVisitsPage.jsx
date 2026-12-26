import React, { useState, useEffect, useRef } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import {
  VISIT_PURPOSES, compressImage, customerType, fmtDate, localYmd,
} from '../../utils/fieldForce';
import { AddCustomerModal } from './FieldCustomersPage';
import { sendOrQueue, cachedGet, subscribe } from '../../utils/offline';
import { useT } from '../../utils/i18n';

// Products talked about in the visit (from the Drugs list): tap to add / remove
function ProductPicker({ drugs, value, onChange }) {
  const [q, setQ] = useState('');
  const picked = new Set(value.map(String));
  const needle = q.trim().toLowerCase();
  const matches = needle ? drugs.filter((d) => !picked.has(String(d.id)) && d.name.toLowerCase().includes(needle)).slice(0, 8) : [];
  return (
    <div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {value.map((idv) => {
            const d = drugs.find((x) => String(x.id) === String(idv));
            return (
              <button key={idv} type="button" onClick={() => onChange(value.filter((v) => String(v) !== String(idv)))}
                className="bg-blue-600/30 border border-blue-500 text-blue-100 text-xs px-2 py-1 rounded-full">{d?.name || idv} ✕</button>
            );
          })}
        </div>
      )}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Product ka naam likhein…"
        className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500" />
      {matches.length > 0 && (
        <div className="mt-1 bg-slate-900 border border-slate-700 rounded-xl overflow-hidden">
          {matches.map((d) => (
            <button key={d.id} type="button" onClick={() => { onChange([...value, d.id]); setQ(''); }}
              className="w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-slate-700">{d.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}

// Samples from the MR's own stock: rows of { drug_id, qty }
function SamplePicker({ stock, rows, setRows }) {
  const items = stock?.items || [];
  const leftOf = (id) => items.find((i) => String(i.drug_id) === String(id))?.remaining ?? 0;
  const set = (i, k, v) => setRows((list) => list.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  if (!items.some((i) => i.remaining > 0) && !rows.length) {
    return <p className="text-slate-500 text-xs">Aapke paas koi sample stock nahi hai. Admin se samples lein.</p>;
  }
  return (
    <div className="space-y-2">
      {rows.map((r, i) => {
        const over = r.drug_id && Number(r.qty) > leftOf(r.drug_id) + (r.prev || 0);
        return (
          <div key={i} className="flex gap-2 items-center">
            <select value={r.drug_id} onChange={(e) => set(i, 'drug_id', e.target.value)}
              className="flex-1 min-w-0 bg-slate-700 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">Sample chunein…</option>
              {items.filter((it) => it.remaining > 0 || String(it.drug_id) === String(r.drug_id)).map((it) => (
                <option key={it.drug_id} value={it.drug_id}>{it.name} ({it.remaining + (String(it.drug_id) === String(r.drug_id) ? (r.prev || 0) : 0)} bache)</option>
              ))}
            </select>
            <input type="number" inputMode="numeric" min="1" value={r.qty} placeholder="Qty" onChange={(e) => set(i, 'qty', e.target.value)}
              className={`w-20 bg-slate-700 border rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none ${over ? 'border-red-500' : 'border-slate-600 focus:border-blue-500'}`} />
            <button type="button" onClick={() => setRows((list) => list.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-400 px-1" aria-label="Remove">✕</button>
          </div>
        );
      })}
      <button type="button" onClick={() => setRows((list) => [...list, { drug_id: '', qty: '' }])} className="text-blue-400 text-sm">+ Sample jodein</button>
    </div>
  );
}
const sampleRows = (rows) => rows.filter((r) => r.drug_id && Number(r.qty) > 0).map((r) => ({ drug_id: Number(r.drug_id), qty: Number(r.qty) }));

const OUTCOME_OPTIONS = [
  { value: 'sample_given', label: '🧪 Sample Diya', color: '#3b82f6' },
  { value: 'interested', label: '✅ Interested', color: '#22c55e' },
  { value: 'order_placed', label: '🛒 Order Mila', color: '#8b5cf6' },
  { value: 'follow_up', label: '📅 Follow Up', color: '#f59e0b' },
  { value: 'not_interested', label: '❌ Not Interested', color: '#ef4444' },
  { value: 'not_available', label: '🚪 Nahi Mile', color: '#6b7280' },
];

export default function FieldVisitsPage() {
  const { t: tr } = useT();
  const navigate = useNavigate();
  const { hasActiveSession, sessionId } = useOutletContext();
  const { user } = useAuth();
  const [drugs, setDrugs] = useState([]);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [visits, setVisits] = useState([]);
  const [plans, setPlans] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [activeVisit, setActiveVisit] = useState(null); // visit that has arrived but not departed
  const [loading, setLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [arrivalTimer, setArrivalTimer] = useState('');
  const timerRef = useRef(null);
  const today = localYmd();
  const [myStock, setMyStock] = useState(null);
  const [sampleList, setSampleList] = useState([]); // rows for a new visit
  const [editSamples, setEditSamples] = useState(null); // { visit, rows } while changing samples of a visit
  const [showStock, setShowStock] = useState(false);

  const [form, setForm] = useState({
    doctor_id: '', visit_plan_id: '',
    samples_given: '', outcome: 'sample_given',
    doctor_feedback: '', notes: '',
    arrival_lat: '', arrival_lng: '',
    distance_from_prev_km: '', travel_time_minutes: '',
    purpose: '', products_discussed: [], next_follow_up: '',
  });

  useEffect(() => {
    loadData();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [sessionId]);

  // When queued (offline) visits finish sending, reload so the list shows the server's copy
  const lastPending = useRef(0);
  const reloadRef = useRef(null);
  reloadRef.current = () => loadData();
  useEffect(() => subscribe((st) => {
    if (lastPending.current > 0 && st.pending === 0 && st.online && reloadRef.current) reloadRef.current();
    lastPending.current = st.pending;
  }), []);

  useEffect(() => {
    if (activeVisit) startArrivalTimer(new Date(activeVisit.arrival_time));
    else { if (timerRef.current) clearInterval(timerRef.current); setArrivalTimer(''); }
  }, [activeVisit]);

  const loadData = async () => {
    setLoading(true);
    try {
      // cachedGet: without network the last saved lists are used, so visits can still be recorded
      const [v, p, d] = await Promise.all([
        // own visits / plans only (a manager would otherwise get the whole team's)
        cachedGet('/field/visits', { date_from: today, date_to: today, worker_id: user.id }),
        cachedGet('/visit-plans', { date: today, status: 'planned', worker_id: user.id }),
        cachedGet('/doctors'),
      ]);
      setVisits(v.data); setPlans(p.data); setDoctors(d.data);
      // a visit started offline that has now reached the server: use the server's id (photo, samples work again)
      setActiveVisit((cur) => {
        if (!cur) {
          // app was closed during a visit: bring back the open one of this session so it can be ended
          const open = (v.data || []).filter((x) => !x.departure_time && sessionId && String(x.session_id) === String(sessionId))
            .sort((x, y) => new Date(y.arrival_time) - new Date(x.arrival_time))[0];
          return open ? { ...open, offline: false, has_photo: !!open.has_photo } : cur;
        }
        if (!cur.offline) return cur;
        const sent = (v.data || []).find((x) => x.client_uid && x.client_uid === cur.client_uid);
        return sent ? { ...cur, id: sent.id, offline: false } : cur;
      });
    } catch {}
    cachedGet('/drugs').then((r) => setDrugs(r.data)).catch(() => {});
    cachedGet('/sample-stock/my').then((r) => setMyStock(r.data)).catch(() => setMyStock(null));
    setLoading(false);
  };

  const startArrivalTimer = (arrivalTime) => {
    if (timerRef.current) clearInterval(timerRef.current);
    const update = () => {
      const diff = Math.floor((Date.now() - arrivalTime.getTime()) / 1000);
      const m = Math.floor(diff / 60), s = diff % 60;
      setArrivalTimer(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    update(); timerRef.current = setInterval(update, 1000);
  };

  const getLocation = () => new Promise((resolve, reject) => {
    if (!navigator.geolocation) return resolve({});
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  const calcDistanceKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2);
  };

  const handleArrived = async (plan = null) => {
    if (!hasActiveSession) return toast.error('Pehle session start karo!');
    setGettingLocation(true);
    const loc = await getLocation();

    // calculate distance from last visit
    let distKm = 0, travelMin = 0;
    if (visits.length > 0 && loc.lat) {
      const last = visits[0];
      if (last.arrival_lat) {
        distKm = calcDistanceKm(parseFloat(last.arrival_lat), parseFloat(last.arrival_lng), loc.lat, loc.lng);
        const lastDepTime = last.departure_time ? new Date(last.departure_time) : new Date(last.arrival_time);
        travelMin = Math.floor((Date.now() - lastDepTime.getTime()) / 60000);
      }
    }

    setForm(prev => ({
      ...prev,
      doctor_id: plan?.doctor_id || '',
      visit_plan_id: plan?.id || '',
      arrival_lat: loc.lat || '',
      arrival_lng: loc.lng || '',
      distance_from_prev_km: distKm,
      travel_time_minutes: travelMin > 0 ? travelMin : '',
      samples_given: plan?.sample_products || '',
      purpose: plan?.purpose || '',
      products_discussed: [],
      next_follow_up: '',
    }));
    setSampleList([{ drug_id: '', qty: '' }]);
    setGettingLocation(false);
    setShowModal(true);
  };

  const handleRecordArrival = async () => {
    if (!form.doctor_id) return toast.error('Customer select karo');
    try {
      const picked = sampleRows(sampleList);
      const arrival = new Date().toISOString();
      const doc = doctors.find(d => String(d.id) === String(form.doctor_id));
      const r = await sendOrQueue('post', '/field/visits', {
        kind: 'visit', label: doc?.name,
        body: { session_id: sessionId, ...form, ...(picked.length ? { samples: picked } : {}), arrival_time: arrival },
      });
      const newVisit = {
        id: r.queued ? null : r.data.id, client_uid: r.uid, offline: !!r.queued, doctor_id: form.doctor_id, arrival_time: arrival,
        arrival_lat: form.arrival_lat, arrival_lng: form.arrival_lng, outcome: form.outcome, has_photo: false,
      };
      if (doc) { newVisit.doctor_name = doc.name; newVisit.clinic_name = doc.clinic_name; }
      setActiveVisit(newVisit);
      setShowModal(false);
      if (r.queued) toast.success(`📴 Network nahi hai: visit phone mein save hai, network aate hi bhej denge`, { duration: 5000 });
      else toast.success(`${doc?.name} ke paas pahunch gaye! ⏱ Timer shuru`);
      if (!r.queued) loadData();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };

  const handleDepart = async () => {
    if (!activeVisit) return;
    try {
      // by client_uid: works for a visit saved offline too, and is safe to send twice
      const r = activeVisit.id && !activeVisit.client_uid
        ? { data: (await api.put(`/field/visits/${activeVisit.id}/depart`)).data }
        : await sendOrQueue('put', `/field/visits/client/${activeVisit.client_uid}/depart`, { kind: 'depart', label: activeVisit.doctor_name, body: { departure_time: new Date().toISOString() } });
      if (r.queued) toast.success('📴 Visit complete: phone mein save hai, network aate hi bhej denge');
      else toast.success(`Visit complete! ${r.data.duration_minutes} min ruke 👋`);
      setActiveVisit(null);
      if (!r.queued) loadData();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };

  // Optional visit photo (back camera), private: only the MR, their manager and the admin can open it
  const uploadPhoto = async (visitId, file) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const fd = new FormData();
      fd.append('photo', await compressImage(file, 1600));
      await api.post(`/field/visits/${visitId}/photo`, fd);
      toast.success('Photo save ho gayi 📷');
      setActiveVisit((v) => (v && v.id === visitId ? { ...v, has_photo: true } : v));
      loadData();
    } catch (err) { toast.error(err.response?.data?.message || 'Photo upload nahi hui'); }
    setPhotoBusy(false);
  };

  // Change the samples of a visit (during or after it)
  const openEditSamples = (visit) => {
    const full = visits.find((v) => v.id === visit.id) || visit;
    const rows = (full.samples || []).map((x) => ({ drug_id: String(x.drug_id), qty: String(x.qty), prev: x.qty }));
    setEditSamples({ visit: full, rows: rows.length ? rows : [{ drug_id: '', qty: '' }] });
  };
  const saveEditSamples = async () => {
    try {
      await api.put(`/field/visits/${editSamples.visit.id}`, { samples: sampleRows(editSamples.rows) });
      toast.success('Samples save ho gaye');
      if (activeVisit && activeVisit.id === editSamples.visit.id) {
        const names = sampleRows(editSamples.rows).map((x) => `${myStock?.items.find((i) => i.drug_id === x.drug_id)?.name || 'Sample'} × ${x.qty}`).join(', ');
        setActiveVisit((v) => ({ ...v, samples_given: names }));
      }
      setEditSamples(null);
      loadData();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };

  // Prefill from plan
  const handlePlanSelect = (planId) => {
    const plan = plans.find(p => String(p.id) === String(planId));
    if (plan) {
      setForm(prev => ({
        ...prev,
        visit_plan_id: planId,
        doctor_id: plan.doctor_id,
        samples_given: plan.sample_products || prev.samples_given,
      }));
    } else {
      setForm(prev => ({ ...prev, visit_plan_id: planId }));
    }
  };

  return (
    <div className="p-4 max-w-lg mx-auto">
      <h1 className="text-xl font-bold text-white mb-4">{tr('Visits (DCR)')}</h1>

      {/* My sample stock */}
      {myStock && (myStock.assigned > 0 || myStock.items?.length > 0) && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-3 mb-4">
          <button className="w-full flex items-center justify-between text-left" onClick={() => setShowStock((x) => !x)}>
            <span className="text-white text-sm font-medium">🧪 Mere Samples</span>
            <span className="text-xs text-slate-400">Mile <b className="text-white">{myStock.assigned}</b> · Diye <b className="text-purple-300">{myStock.distributed}</b> · Bache <b className="text-emerald-300">{myStock.remaining}</b> {showStock ? '▲' : '▼'}</span>
          </button>
          {showStock && (
            <div className="mt-2 space-y-1">
              {myStock.items.map((i) => (
                <div key={i.drug_id} className="flex justify-between text-xs">
                  <span className="text-slate-300">{i.name}</span>
                  <span className={i.remaining > 0 ? 'text-emerald-300 font-semibold' : 'text-slate-500'}>{i.remaining} bache</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Visit Timer */}
      {activeVisit && (
        <div className="bg-blue-900/30 border border-blue-700/50 rounded-2xl p-4 mb-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="text-blue-400 font-semibold text-sm">Abhi yahan hain:</div>
              <div className="text-white font-bold">{activeVisit.doctor_name}</div>
              <div className="text-slate-400 text-xs">{activeVisit.clinic_name}</div>
            </div>
            <div className="text-center">
              <div className="text-blue-300 font-mono text-2xl font-bold">{arrivalTimer}</div>
              <div className="text-slate-400 text-xs">Time spent</div>
            </div>
          </div>
          {activeVisit.offline ? (
            <div className="text-amber-300 text-xs mt-2">📴 Ye visit network aane par bheja jayega. Photo aur samples badalna tab ho payega.</div>
          ) : (<>
          <button onClick={() => openEditSamples(activeVisit)}
            className="w-full bg-slate-700 hover:bg-slate-600 text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition mt-2">
            🧪 Samples diye{activeVisit.samples_given ? `: ${activeVisit.samples_given}` : ''}
          </button>
          <label className={`w-full bg-slate-700 hover:bg-slate-600 text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition mt-2 cursor-pointer ${photoBusy ? 'opacity-50 pointer-events-none' : ''}`}>
            <input type="file" accept="image/*" capture="environment" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; uploadPhoto(activeVisit.id, f); }} />
            {photoBusy ? 'Upload ho raha hai…' : activeVisit.has_photo ? '📷 Photo badlein' : '📷 Photo lein (optional)'}
          </label>
          </>)}
          <button onClick={handleDepart}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition mt-2">
            <span className="text-xl">🚶</span> Nikal Raha Hoon
          </button>
        </div>
      )}

      {/* Record New Visit */}
      {!activeVisit && (
        <div className="mb-5">
          <h2 className="text-slate-300 font-medium mb-3 text-sm">{tr('Aaj ke Plans')}</h2>
          {plans.length === 0 && (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center text-slate-400 text-sm mb-3">
              Aaj koi plan nahi hai
            </div>
          )}
          {plans.map(p => (
            <div key={p.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3 mb-2 flex items-center justify-between">
              <div>
                <div className="text-white text-sm font-medium">👨‍⚕️ {p.doctor_name}</div>
                <div className="text-slate-400 text-xs">{p.clinic_name} · {p.area_name}</div>
              </div>
              <button onClick={() => handleArrived(p)} disabled={gettingLocation || !hasActiveSession}
                className="bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 transition">
                📍 Pahuncha
              </button>
            </div>
          ))}
          <button onClick={() => handleArrived()} disabled={gettingLocation || !hasActiveSession}
            className="w-full bg-slate-800 border border-slate-700 hover:border-slate-500 disabled:opacity-40 text-white py-3 rounded-xl text-sm flex items-center justify-center gap-2 transition mt-2">
            {gettingLocation ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : '➕'}
            Naya / Unplanned Visit Record Karo
          </button>
          {!hasActiveSession && <p className="text-yellow-400 text-xs text-center mt-2">⚠️ Visit record karne ke liye pehle session start karo</p>}
        </div>
      )}

      {/* Today's Visits History */}
      <div>
        <h2 className="text-slate-300 font-medium mb-3 text-sm">{tr('Aaj ke Visits')} ({visits.length})</h2>
        {loading ? (
          <div className="flex justify-center py-4"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : visits.length === 0 ? (
          <div className="text-slate-400 text-sm text-center py-4">Abhi tak koi visit nahi</div>
        ) : (
          <div className="space-y-2">
            {visits.map((v, i) => (
              <div key={v.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 mt-0.5"
                      style={{ background: getOutcomeColor(v.outcome) }}>{visits.length - i}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-white text-sm font-medium">{customerType(v.customer_type).icon} {v.doctor_name}</div>
                      <div className="text-slate-400 text-xs">{v.clinic_name}</div>
                      <div className="flex flex-wrap gap-2 text-xs text-slate-500 mt-1">
                        <span>🕐 {new Date(v.arrival_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                        {v.duration_minutes > 0 && <span>⏱ {v.duration_minutes} min</span>}
                        {v.distance_from_prev_km > 0 && <span>📍 {v.distance_from_prev_km} km</span>}
                        {v.travel_time_minutes > 0 && <span>🚗 {v.travel_time_minutes} min travel</span>}
                      </div>
                      {v.purpose && <div className="text-slate-300 text-xs mt-1">🎯 {v.purpose}</div>}
                      {v.products_discussed?.length > 0 && <div className="text-slate-300 text-xs">💬 {v.products_discussed.map((x) => x.name).join(', ')}</div>}
                      {v.samples_given && <div className="text-blue-400 text-xs mt-1">🧪 {v.samples_given}</div>}
                      {v.next_follow_up && <div className="text-amber-300 text-xs">📅 Follow-up {fmtDate(v.next_follow_up)}</div>}
                      {v.has_photo && <div className="text-slate-500 text-xs">📷 Photo</div>}
                      {v.arrival_time && String(v.arrival_time).slice(0, 10) === today && (
                        <button onClick={() => openEditSamples(v)} className="text-xs text-slate-400 hover:text-blue-300 mt-1">✎ Samples badlein</button>
                      )}
                      {v.doctor_feedback && <div className="text-slate-300 text-xs italic mt-0.5">"{v.doctor_feedback}"</div>}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="text-xs font-semibold" style={{ color: getOutcomeColor(v.outcome) }}>
                      {OUTCOME_OPTIONS.find(o => o.value === v.outcome)?.label || v.outcome}
                    </span>
                    <button onClick={() => navigate(`/field/orders?new=1&customer=${v.doctor_id}&visit=${v.id}`)} className="block ml-auto mt-1 text-xs text-blue-300">🛒 Book order</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Visit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60">
          <div className="bg-slate-800 border border-slate-700 rounded-t-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-slate-800 p-4 border-b border-slate-700 flex items-center justify-between">
              <h2 className="text-white font-semibold">Visit Record Karo</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white text-xl">✕</button>
            </div>
            <div className="p-4 space-y-4">
              {/* Link to plan */}
              {plans.length > 0 && (
                <div>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">Plan se Link Karo (optional)</label>
                  <select value={form.visit_plan_id} onChange={e => handlePlanSelect(e.target.value)}
                    className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500">
                    <option value="">-- Unplanned Visit --</option>
                    {plans.map(p => <option key={p.id} value={p.id}>{p.doctor_name} - {p.clinic_name}</option>)}
                  </select>
                </div>
              )}

              {/* Doctor Select */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-slate-300 text-sm font-medium">Customer *</label>
                  <button type="button" onClick={() => setAddingCustomer(true)} className="text-blue-400 text-xs">➕ Naya customer</button>
                </div>
                <select value={form.doctor_id} onChange={e => setForm(p => ({ ...p, doctor_id: e.target.value }))}
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500">
                  <option value="">-- Customer chunein --</option>
                  {doctors.map(d => <option key={d.id} value={d.id}>{customerType(d.customer_type).icon} {d.name} — {d.clinic_name || d.city || customerType(d.customer_type).label}</option>)}
                </select>
              </div>

              {/* Location info */}
              {form.arrival_lat && (
                <div className="bg-green-900/20 border border-green-700/30 rounded-xl p-3 text-xs text-green-400">
                  📍 Location: {parseFloat(form.arrival_lat).toFixed(5)}, {parseFloat(form.arrival_lng).toFixed(5)}
                  {form.distance_from_prev_km > 0 && ` · ${form.distance_from_prev_km} km from last`}
                </div>
              )}

              {/* DCR: purpose + products discussed */}
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Meeting ka purpose</label>
                <input list="visit-purposes" value={form.purpose} onChange={e => setForm(p => ({ ...p, purpose: e.target.value }))}
                  placeholder="e.g. Product detailing"
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500" />
                <datalist id="visit-purposes">{VISIT_PURPOSES.map((x) => <option key={x} value={x} />)}</datalist>
              </div>
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Products discuss kiye</label>
                <ProductPicker drugs={drugs} value={form.products_discussed} onChange={(v) => setForm(p => ({ ...p, products_discussed: v }))} />
              </div>

              {/* Samples (from the MR's stock; stock goes down automatically) */}
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Samples Diye</label>
                <SamplePicker stock={myStock} rows={sampleList} setRows={setSampleList} />
                {form.samples_given && !sampleRows(sampleList).length && (
                  <p className="text-slate-500 text-xs mt-1">Plan mein: {form.samples_given}</p>
                )}
              </div>

              {/* Outcome */}
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Visit Outcome *</label>
                <div className="grid grid-cols-2 gap-2">
                  {OUTCOME_OPTIONS.map(o => (
                    <button key={o.value} type="button"
                      onClick={() => setForm(p => ({ ...p, outcome: o.value }))}
                      className={`py-2.5 px-3 rounded-xl text-sm font-medium border transition ${form.outcome === o.value ? 'border-transparent text-white' : 'border-slate-600 text-slate-300 hover:border-slate-400 bg-transparent'}`}
                      style={form.outcome === o.value ? { background: o.color + '33', borderColor: o.color, color: o.color } : {}}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Doctor Feedback */}
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Doctor ka Feedback</label>
                <textarea rows={2} value={form.doctor_feedback} onChange={e => setForm(p => ({ ...p, doctor_feedback: e.target.value }))}
                  placeholder="Doctor ne kya kaha..."
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Next follow-up date</label>
                <input type="date" min={today} value={form.next_follow_up} onChange={e => setForm(p => ({ ...p, next_follow_up: e.target.value }))}
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500" />
                <p className="text-slate-500 text-xs mt-1">Ye date Follow-ups tab mein yaad dilayegi.</p>
              </div>

              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Notes</label>
                <textarea rows={2} value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>
            </div>
            <div className="p-4 border-t border-slate-700 flex gap-3">
              <button onClick={() => setShowModal(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-xl text-sm transition">Cancel</button>
              <button onClick={handleRecordArrival} className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl text-sm font-semibold transition">
                ✅ Pahunch Gaya - Timer Start
              </button>
            </div>
          </div>
        </div>
      )}

      {addingCustomer && (
        <AddCustomerModal onClose={() => setAddingCustomer(false)}
          onSaved={(c) => {
            setAddingCustomer(false);
            setDoctors((list) => [...list, { id: c.id, name: c.name, customer_type: c.customer_type, clinic_name: c.clinic_name, city: c.city }]);
            setForm((p) => ({ ...p, doctor_id: c.id }));
          }} />
      )}

      {/* Change samples of a visit */}
      {editSamples && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60">
          <div className="bg-slate-800 border border-slate-700 rounded-t-3xl sm:rounded-2xl w-full max-w-lg">
            <div className="p-4 border-b border-slate-700 flex items-center justify-between">
              <div>
                <h2 className="text-white font-semibold">🧪 Samples diye</h2>
                <div className="text-slate-400 text-xs">{editSamples.visit.doctor_name}</div>
              </div>
              <button onClick={() => setEditSamples(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-4">
              <SamplePicker stock={myStock} rows={editSamples.rows} setRows={(fn) => setEditSamples((e) => ({ ...e, rows: typeof fn === 'function' ? fn(e.rows) : fn }))} />
              <p className="text-slate-500 text-xs mt-2">Save karne par aapka sample stock apne aap update ho jayega.</p>
            </div>
            <div className="p-4 border-t border-slate-700 flex gap-3">
              <button onClick={() => setEditSamples(null)} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-xl text-sm transition">Cancel</button>
              <button onClick={saveEditSamples} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl text-sm font-semibold transition">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getOutcomeColor(outcome) {
  const map = { interested: '#22c55e', not_interested: '#ef4444', follow_up: '#f59e0b', sample_given: '#3b82f6', order_placed: '#8b5cf6', not_available: '#6b7280' };
  return map[outcome] || '#6b7280';
}
