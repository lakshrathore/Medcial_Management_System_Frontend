import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import {
  EXPENSE_TYPES, DA_TYPES, CLAIM_STATUS, expenseType, fmtDate, localYmd, money, compressImage, openSigned, thisMonth, monthBounds,
} from '../../utils/fieldForce';
import { sendOrQueue, cachedGet } from '../../utils/offline';
import { useT } from '../../utils/i18n';

const input = 'w-full bg-slate-900 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500';

export default function FieldExpensesPage() {
  const { t: tr } = useT();
  const { isManager } = useOutletContext();
  const [tab, setTab] = useState('mine');
  const [month, setMonth] = useState(thisMonth());
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [deciding, setDeciding] = useState(null); // { row, amount, note }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = tab === 'approvals' ? { scope: 'team', status: 'pending' } : { scope: 'mine', from: monthBounds(month)[0], to: monthBounds(month)[1] };
      const r = await api.get('/expenses', { params });
      setRows(r.data);
    } catch { toast.error('Expenses load nahi hue'); }
    setLoading(false);
  }, [tab, month]);
  useEffect(() => { load(); }, [load]);

  const total = (st) => rows.filter((r) => !st || r.status === st).reduce((a, r) => a + Number(st === 'approved' ? r.approved_amount : r.amount), 0);
  const viewReceipt = (r) => openSigned(api, `/expenses/${r.id}/receipt`).catch(() => toast.error('Receipt nahi khula'));
  const del = async (r) => {
    if (!window.confirm('Claim delete karein?')) return;
    try { await api.delete(`/expenses/${r.id}`); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const decide = async (status) => {
    const d = deciding;
    if (status === 'rejected' && !d.note.trim()) return toast.error('Reject ka reason likho');
    try {
      await api.put(`/expenses/${d.row.id}/decision`, { status, approved_amount: d.amount, note: d.note });
      toast.success(status === 'approved' ? 'Approved' : 'Rejected');
      setDeciding(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-xl font-bold text-white">{tr('Expenses (TA/DA)')}</h1>
        <button onClick={() => setAdding(true)} className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-xl">+ Claim</button>
      </div>
      {isManager && (
        <div className="flex bg-slate-800 border border-slate-700 rounded-xl p-0.5 text-xs mb-3">
          {[['mine', 'Mere claims'], ['approvals', 'Team approvals']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex-1 py-2 rounded-lg ${tab === k ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{l}</button>
          ))}
        </div>
      )}
      {tab === 'mine' && (
        <>
          <input type="month" className={`${input} mb-3`} value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value || thisMonth())} />
          <div className="grid grid-cols-3 gap-2 mb-4 text-center">
            {[['Claimed', total(), 'text-white'], ['Approved', total('approved'), 'text-emerald-300'], ['Pending', total('pending'), 'text-amber-300']].map(([l, v, c]) => (
              <div key={l} className="bg-slate-800 border border-slate-700 rounded-xl p-2">
                <div className={`font-bold ${c}`}>{money(v)}</div><div className="text-slate-400 text-[11px]">{l}</div>
              </div>
            ))}
          </div>
        </>
      )}
      {loading ? (
        <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : rows.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center text-slate-400 text-sm">
          {tab === 'approvals' ? 'Koi claim pending nahi hai 👍' : 'Is mahine koi claim nahi'}
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => {
            const t = expenseType(r.expense_type);
            const st = CLAIM_STATUS[r.status];
            return (
              <div key={r.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-white text-sm font-medium">{t.icon} {t.label.split(' (')[0]}
                      {r.da_type && <span className="text-slate-400 text-xs"> · {DA_TYPES.find((d) => d.value === r.da_type)?.label}</span>}
                      {r.km && <span className="text-slate-400 text-xs"> · {Number(r.km)} km × {money(r.rate)}</span>}
                    </div>
                    <div className="text-slate-400 text-xs mt-0.5">{fmtDate(r.claim_date)}{tab === 'approvals' && ` · ${r.user_name}`}</div>
                    {r.description && <div className="text-slate-300 text-xs mt-0.5">{r.description}</div>}
                    {r.decision_note && <div className="text-slate-400 text-xs mt-0.5 italic">“{r.decision_note}” — {r.decided_by_name}</div>}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-white text-sm font-semibold">{money(r.amount)}</div>
                    {r.status === 'approved' && Number(r.approved_amount) !== Number(r.amount) && <div className="text-emerald-300 text-xs">✓ {money(r.approved_amount)}</div>}
                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${st.dark}`}>{st.label}</span>
                  </div>
                </div>
                <div className="flex gap-3 mt-2 text-xs">
                  {r.has_receipt && <button onClick={() => viewReceipt(r)} className="text-blue-300">🧾 Receipt</button>}
                  {tab === 'mine' && r.status === 'pending' && <button onClick={() => del(r)} className="text-red-300">Delete</button>}
                  {tab === 'approvals' && (
                    <button onClick={() => setDeciding({ row: r, amount: String(Number(r.amount)), note: '' })} className="text-emerald-300 font-medium">Approve / Reject</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {adding && <ClaimForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setTab('mine'); load(); }} />}

      {deciding && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={() => setDeciding(null)}>
          <div className="bg-slate-800 w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="text-white font-semibold">{deciding.row.user_name} · {expenseType(deciding.row.expense_type).label}</div>
            <div className="text-slate-400 text-sm">Claimed {money(deciding.row.amount)} on {fmtDate(deciding.row.claim_date)}</div>
            <div>
              <label className="text-slate-300 text-xs">Approved amount</label>
              <input inputMode="decimal" className={input} value={deciding.amount} onChange={(e) => setDeciding({ ...deciding, amount: e.target.value.replace(/[^\d.]/g, '') })} />
            </div>
            <input className={input} placeholder="Note (reject ke liye zaroori)" value={deciding.note} onChange={(e) => setDeciding({ ...deciding, note: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => decide('approved')} className="bg-emerald-600 text-white text-sm py-2.5 rounded-xl">Approve</button>
              <button onClick={() => decide('rejected')} className="bg-red-600 text-white text-sm py-2.5 rounded-xl">Reject</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ClaimForm({ onClose, onSaved }) {
  const [cfg, setCfg] = useState(null);
  const [f, setF] = useState({ claim_date: localYmd(), expense_type: 'da', da_type: 'headquarter', km: '', amount: '', description: '' });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { cachedGet('/expenses/config').then((r) => setCfg(r.data)).catch(() => setCfg({ ta_rate_per_km: 0, da_rates: {} })); }, []);

  const daRate = cfg?.da_rates?.[f.da_type];
  const computed = f.expense_type === 'da' && daRate !== null && daRate !== undefined ? daRate
    : f.expense_type === 'travel' && Number(f.km) ? Math.round(Number(f.km) * (cfg?.ta_rate_per_km || 0) * 100) / 100 : null;
  const minDate = localYmd(new Date(Date.now() - 60 * 86400000));

  const save = async () => {
    if (computed === null && !(Number(f.amount) > 0)) return toast.error('Amount daalo');
    setSaving(true);
    try {
      const receipt = file ? await compressImage(file) : null;
      const r = await sendOrQueue('post', '/expenses', {
        kind: 'expense', label: `${expenseType(f.expense_type).label.split(' (')[0]} ${f.claim_date}`,
        form: f, files: receipt ? { receipt: { blob: receipt, name: receipt.name || 'receipt.jpg' } } : undefined,
      });
      if (r.queued) toast.success('📴 Network nahi hai: claim phone mein save hai, network aate hi bhej denge', { duration: 5000 });
      else toast.success(`Claim ho gaya: ${money(r.data.amount)}`);
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Claim save nahi hua'); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-slate-800 w-full sm:max-w-md max-h-[92vh] overflow-auto rounded-t-2xl sm:rounded-2xl p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 className="text-white font-semibold">New expense claim</h2>
          <button onClick={onClose} className="text-slate-400 text-2xl leading-none">×</button></div>
        <div>
          <label className="text-slate-300 text-xs">Date</label>
          <input type="date" className={input} value={f.claim_date} min={minDate} max={localYmd()} onChange={(e) => setF({ ...f, claim_date: e.target.value })} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {EXPENSE_TYPES.map((t) => (
            <button key={t.value} onClick={() => setF({ ...f, expense_type: t.value })}
              className={`rounded-xl border py-2 text-xs ${f.expense_type === t.value ? 'border-blue-500 bg-blue-500/15 text-white' : 'border-slate-700 text-slate-300'}`}>
              <div className="text-lg">{t.icon}</div>{t.label.split(' (')[0]}
            </button>
          ))}
        </div>
        {f.expense_type === 'da' && (
          <div>
            <label className="text-slate-300 text-xs">DA type</label>
            <select className={input} value={f.da_type} onChange={(e) => setF({ ...f, da_type: e.target.value })}>
              {DA_TYPES.map((d) => {
                const r = cfg?.da_rates?.[d.value];
                return <option key={d.value} value={d.value}>{d.label}{r !== null && r !== undefined ? ` — ${money(r)}` : ''}</option>;
              })}
            </select>
            {daRate !== null && daRate !== undefined ? <div className="text-emerald-300 text-xs mt-1">Company rate: {money(daRate)} (apne aap lagega)</div>
              : <div className="text-slate-400 text-xs mt-1">Aapka DA rate set nahi hai, amount daalo</div>}
          </div>
        )}
        {f.expense_type === 'travel' && (
          <div>
            <label className="text-slate-300 text-xs">Kilometres (rate {money(cfg?.ta_rate_per_km)}/km)</label>
            <input inputMode="decimal" className={input} value={f.km} onChange={(e) => setF({ ...f, km: e.target.value.replace(/[^\d.]/g, '') })} placeholder="e.g. 45" />
            <div className="text-slate-400 text-xs mt-1">Ya km khali chhodkar amount daalo (bus / train ticket)</div>
          </div>
        )}
        {computed === null && (
          <div>
            <label className="text-slate-300 text-xs">Amount (₹)</label>
            <input inputMode="decimal" className={input} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, '') })} />
          </div>
        )}
        {computed !== null && <div className="bg-slate-900 rounded-xl p-3 text-center"><span className="text-slate-400 text-sm">Claim amount </span><span className="text-white font-bold">{money(computed)}</span></div>}
        <input className={input} placeholder="Details (route, purpose…)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div>
          <label className="text-slate-300 text-xs">Receipt / bill photo {f.expense_type === 'hotel' ? '*' : '(optional)'}</label>
          <input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white" />
        </div>
        <button onClick={save} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-3 rounded-xl">
          {saving ? 'Saving…' : 'Submit claim'}
        </button>
      </div>
    </div>
  );
}
