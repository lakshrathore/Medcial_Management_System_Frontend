import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { CUSTOMER_TYPES, customerType, fmtDate, fmtTime } from '../../utils/fieldForce';
import { useT } from '../../utils/i18n';

const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500';

function Sheet({ title, sub, onClose, children, footer }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[92vh] flex flex-col">
        <div className="p-4 border-b border-slate-700 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-white font-semibold truncate">{title}</h2>
            {sub && <div className="text-slate-400 text-xs truncate">{sub}</div>}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-xl" aria-label="Close">✕</button>
        </div>
        <div className="p-4 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="p-4 border-t border-slate-700">{footer}</div>}
      </div>
    </div>
  );
}

/** Add a customer. A possible duplicate (same mobile, or same name in the same city) is shown first. */
export function AddCustomerModal({ onClose, onSaved, defaultType = 'doctor' }) {
  const [f, setF] = useState({
    name: '', customer_type: defaultType, phone: '', clinic_name: '', specialization: '', address: '', city: '', district: '', state: '',
  });
  const [dups, setDups] = useState([]);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const check = useCallback(async () => {
    if (!f.name.trim() && f.phone.replace(/\D/g, '').length < 10) return;
    try {
      const r = await api.get('/customers/duplicates', { params: { name: f.name, phone: f.phone, city: f.city } });
      setDups(r.data);
    } catch { /* the save checks again */ }
  }, [f.name, f.phone, f.city]);

  const save = async (force = false) => {
    if (!f.name.trim()) return toast.error('Naam likhiye');
    setSaving(true);
    try {
      const r = await api.post('/field/customers', { ...f, force });
      toast.success(`${f.name} jud gaya ✅`);
      onSaved?.({ id: r.data.id, ...f });
    } catch (err) {
      if (err.response?.status === 409) {
        setDups(err.response.data.duplicates || []);
        toast.error('Ye customer pehle se ho sakta hai — neeche dekhein');
      } else toast.error(err.response?.data?.message || 'Save nahi hua');
    }
    setSaving(false);
  };

  const t = customerType(f.customer_type);
  return (
    <Sheet title="➕ Naya Customer" onClose={onClose}
      footer={(
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-xl text-sm">Cancel</button>
          {dups.length > 0 ? (
            <button onClick={() => save(true)} disabled={saving} className="flex-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-semibold">Phir bhi save karein</button>
          ) : (
            <button onClick={() => save(false)} disabled={saving} className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-semibold">Save</button>
          )}
        </div>
      )}>
      <div className="space-y-3">
        <div className="grid grid-cols-4 gap-2">
          {CUSTOMER_TYPES.map((x) => (
            <button key={x.value} type="button" onClick={() => setF((v) => ({ ...v, customer_type: x.value }))}
              className={`rounded-xl py-2 text-xs border ${f.customer_type === x.value ? 'border-blue-500 bg-blue-500/20 text-blue-200' : 'border-slate-600 text-slate-300'}`}>
              <div className="text-lg">{x.icon}</div>{x.label}
            </button>
          ))}
        </div>
        <input className={inputCls} placeholder={`${t.label} ka naam *`} value={f.name} onChange={set('name')} onBlur={check} />
        <input className={inputCls} placeholder="Mobile number" inputMode="tel" value={f.phone} onChange={set('phone')} onBlur={check} />
        {f.customer_type === 'doctor' && <input className={inputCls} placeholder="Specialization" value={f.specialization} onChange={set('specialization')} />}
        {f.customer_type !== 'dairy_farmer' && (
          <input className={inputCls} placeholder={f.customer_type === 'doctor' ? 'Clinic / hospital' : 'Firm / shop name'} value={f.clinic_name} onChange={set('clinic_name')} />
        )}
        <input className={inputCls} placeholder="Address / village" value={f.address} onChange={set('address')} />
        <div className="grid grid-cols-2 gap-2">
          <input className={inputCls} placeholder="City / town" value={f.city} onChange={set('city')} onBlur={check} />
          <input className={inputCls} placeholder="District" value={f.district} onChange={set('district')} />
        </div>
        <input className={inputCls} placeholder="State" value={f.state} onChange={set('state')} />

        {dups.length > 0 && (
          <div className="bg-amber-900/30 border border-amber-700/60 rounded-xl p-3">
            <div className="text-amber-300 text-sm font-medium mb-2">⚠️ Ye customer pehle se ho sakta hai:</div>
            {dups.map((d) => (
              <div key={d.id} className="text-xs text-slate-200 py-1 border-t border-amber-800/40 first:border-0">
                <b>{customerType(d.customer_type).icon} {d.name}</b> {d.city && `· ${d.city}`} {d.phone && `· ${d.phone}`}
                <span className="text-amber-400"> ({d.match === 'mobile' ? 'same mobile' : 'same naam + city'})</span>
                {!d.is_active && <span className="text-slate-400"> · inactive</span>}
              </div>
            ))}
            <div className="text-slate-400 text-xs mt-2">Agar ye alag customer hai to "Phir bhi save karein" dabayein.</div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** Every visit, sample and follow-up for one customer */
export function CustomerHistoryModal({ customerId, onClose }) {
  const [data, setData] = useState(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    api.get(`/customers/${customerId}/history`).then((r) => setData(r.data)).catch((e) => {
      toast.error(e.response?.data?.message || 'History load nahi hui');
      closeRef.current();
    });
  }, [customerId]);

  const c = data?.customer;
  const t = customerType(c?.customer_type);
  return (
    <Sheet title={c ? `${t.icon} ${c.name}` : 'History'} sub={c ? [t.label, c.clinic_name, c.city, c.phone].filter(Boolean).join(' · ') : ''} onClose={onClose}>
      {!data ? (
        <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-slate-700/60 rounded-xl p-2"><div className="text-white font-bold">{data.summary.visits}</div><div className="text-slate-400 text-[11px]">Visits</div></div>
            <div className="bg-slate-700/60 rounded-xl p-2"><div className="text-white font-bold text-sm">{data.summary.last_visit ? fmtDate(data.summary.last_visit) : '—'}</div><div className="text-slate-400 text-[11px]">Last visit</div></div>
            <div className="bg-slate-700/60 rounded-xl p-2"><div className="text-amber-300 font-bold">{data.summary.open_follow_ups}</div><div className="text-slate-400 text-[11px]">Open follow-ups</div></div>
          </div>
          {data.summary.samples.length > 0 && (
            <div className="text-xs text-blue-300">🧪 Total samples: {data.summary.samples.map((x) => `${x.name} × ${x.qty}`).join(', ')}</div>
          )}
          {data.visits.length === 0 && <div className="text-slate-400 text-sm text-center py-4">Abhi tak koi visit nahi</div>}
          {data.visits.map((v) => (
            <div key={v.id} className="bg-slate-700/40 border border-slate-700 rounded-xl p-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-white font-medium">{fmtDate(v.arrival_time)} · {fmtTime(v.arrival_time)}</span>
                <span className="text-slate-400 text-xs">{v.worker_name}</span>
              </div>
              {v.purpose && <div className="text-slate-300 text-xs mt-1">🎯 {v.purpose}</div>}
              {v.products_discussed.length > 0 && <div className="text-slate-300 text-xs mt-0.5">💬 {v.products_discussed.map((p) => p.name).join(', ')}</div>}
              {v.samples.length > 0 && <div className="text-blue-300 text-xs mt-0.5">🧪 {v.samples.map((x) => `${x.name} × ${x.qty}`).join(', ')}</div>}
              {v.doctor_feedback && <div className="text-slate-300 text-xs italic mt-0.5">"{v.doctor_feedback}"</div>}
              {v.outcome && <div className="text-slate-400 text-xs mt-0.5">Outcome: {v.outcome.replace(/_/g, ' ')}</div>}
              {v.next_follow_up && (
                <div className={`text-xs mt-1 ${v.follow_up_done_at ? 'text-emerald-400' : 'text-amber-300'}`}>
                  📅 Follow-up {fmtDate(v.next_follow_up)} {v.follow_up_done_at ? `✓ ${v.follow_up_note || 'done'}` : '(open)'}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

export default function FieldCustomersPage() {
  const { t: tr } = useT();
  const [list, setList] = useState([]);
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [history, setHistory] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/doctors', { params: { type: type || undefined } });
      setList(r.data);
    } catch { toast.error('Customers load nahi hue'); }
    setLoading(false);
  }, [type]);
  useEffect(() => { load(); }, [load]);

  const needle = q.trim().toLowerCase();
  const shown = needle ? list.filter((d) => [d.name, d.clinic_name, d.city, d.phone, d.area_name].some((x) => String(x || '').toLowerCase().includes(needle))) : list;
  const closeHistory = useCallback(() => setHistory(null), []);

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-xl font-bold text-white">{tr('Customers')}</h1>
        <button onClick={() => setAdding(true)} className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-2 rounded-xl">➕ Naya</button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-2">
        {[{ value: '', label: 'Sab', icon: '📇' }, ...CUSTOMER_TYPES].map((x) => (
          <button key={x.value} onClick={() => setType(x.value)}
            className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs border ${type === x.value ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-600 text-slate-300'}`}>
            {x.icon} {x.label}
          </button>
        ))}
      </div>
      <input className={`${inputCls} mb-3`} placeholder="🔍 Naam, city, mobile…" value={q} onChange={(e) => setQ(e.target.value)} />
      {loading ? (
        <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : shown.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center text-slate-400 text-sm">Koi customer nahi mila</div>
      ) : (
        <div className="space-y-2">
          <div className="text-slate-500 text-xs">{shown.length} customers</div>
          {shown.map((d) => {
            const t = customerType(d.customer_type);
            return (
              <button key={d.id} onClick={() => setHistory(d.id)} className="w-full text-left bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3">
                <div className="flex justify-between gap-2">
                  <span className="text-white text-sm font-medium">{t.icon} {d.name}</span>
                  <span className="text-slate-500 text-[11px]">{t.label}</span>
                </div>
                <div className="text-slate-400 text-xs mt-0.5">{[d.clinic_name, d.area_name, d.city].filter(Boolean).join(' · ') || '—'}</div>
                {d.phone && <div className="text-slate-500 text-xs">📞 {d.phone}</div>}
              </button>
            );
          })}
        </div>
      )}
      {adding && <AddCustomerModal defaultType={type || 'doctor'} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />}
      {history && <CustomerHistoryModal customerId={history} onClose={closeHistory} />}
    </div>
  );
}
