import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useT } from '../../utils/i18n';
import {
  ATTENDANCE_STATUS, LEAVE_TYPES, fmtDate, fmtMinutes, fmtTime, localYmd,
} from '../../utils/fieldForce';

const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500';
const STATUS_CLS = {
  pending: 'text-amber-300', approved: 'text-emerald-300', rejected: 'text-red-300', cancelled: 'text-slate-500',
};

export default function FieldLeavePage() {
  const { t: tr } = useT();
  const [month, setMonth] = useState(localYmd().slice(0, 7));
  const [att, setAtt] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [a, l] = await Promise.all([api.get('/field/my-attendance', { params: { month } }), api.get('/leave')]);
      setAtt(a.data); setLeaves(l.data);
    } catch { toast.error('Load nahi hua'); }
  }, [month]);
  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!form.from_date) return toast.error('Date chunein');
    setSaving(true);
    try {
      await api.post('/leave', { ...form, to_date: form.half_day ? form.from_date : (form.to_date || form.from_date) });
      toast.success('Leave request bhej di ✅');
      setForm(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    setSaving(false);
  };
  const cancel = async (l) => {
    if (!window.confirm('Ye leave request cancel karein?')) return;
    try { await api.put(`/leave/${l.id}/cancel`); toast.success('Cancel ho gayi'); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const today = localYmd();
  const t = att?.totals || {};

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-xl font-bold text-white">{tr('Attendance & Leave')}</h1>
        <button onClick={() => setForm({ from_date: today, to_date: today, leave_type: 'casual', half_day: false, reason: '' })}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-2 rounded-xl">📝 Leave</button>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-3 mb-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-white text-sm font-medium">Meri attendance</span>
          <input type="month" value={month} max={today.slice(0, 7)} onChange={(e) => setMonth(e.target.value)}
            className="bg-slate-700 border border-slate-600 rounded-lg px-2 py-1 text-white text-xs" />
        </div>
        <div className="grid grid-cols-4 gap-2 text-center mb-3">
          {[['Present', (t.present || 0) + (t.half_day || 0), 'text-emerald-300'], ['Leave', t.leave || 0, 'text-amber-300'], ['Absent', t.absent || 0, 'text-red-300'], ['Time', fmtMinutes(t.minutes), 'text-white']].map(([l, v, c]) => (
            <div key={l} className="bg-slate-700/50 rounded-xl py-2"><div className={`font-bold text-sm ${c}`}>{v}</div><div className="text-slate-400 text-[11px]">{l}</div></div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {(att?.days || []).map((d) => {
            const s = ATTENDANCE_STATUS[d.status] || ATTENDANCE_STATUS.upcoming;
            return (
              <div key={d.date} title={`${fmtDate(d.date)}: ${s.label}${d.first_in ? ` · in ${fmtTime(d.first_in)}` : ''}${d.last_out ? ` · out ${fmtTime(d.last_out)}` : ''}`}
                className={`rounded-md text-center py-1 text-[11px] ${s.dark} ${d.date === today ? 'ring-1 ring-blue-400' : ''}`}>
                <div className="font-semibold">{Number(d.date.slice(8))}</div>
                <div className="text-[9px]">{s.short}</div>
              </div>
            );
          })}
        </div>
      </div>

      <h2 className="text-slate-300 font-medium text-sm mb-2">{tr('Meri leave requests')}</h2>
      {leaves.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center text-slate-400 text-sm">Koi leave request nahi</div>
      ) : (
        <div className="space-y-2">
          {leaves.map((l) => (
            <div key={l.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3">
              <div className="flex justify-between gap-2">
                <span className="text-white text-sm font-medium">
                  {fmtDate(l.from_date)}{l.to_date !== l.from_date ? ` – ${fmtDate(l.to_date)}` : ''}
                </span>
                <span className={`text-xs font-semibold capitalize ${STATUS_CLS[l.status]}`}>{l.status}</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5 capitalize">
                {l.leave_type} · {l.half_day ? 'Half day' : `${l.days} din`}{l.reason ? ` · ${l.reason}` : ''}
              </div>
              {l.decided_by_name && <div className="text-slate-500 text-xs mt-0.5">{l.status === 'approved' ? 'Approved' : 'Decided'} by {l.decided_by_name}{l.decision_note ? `: ${l.decision_note}` : ''}</div>}
              {(l.status === 'pending' || (l.status === 'approved' && l.from_date > today)) && (
                <button onClick={() => cancel(l)} className="text-xs text-red-300 mt-1">Cancel request</button>
              )}
            </div>
          ))}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60">
          <div className="bg-slate-800 border border-slate-700 rounded-t-3xl sm:rounded-2xl w-full max-w-lg p-4 space-y-3">
            <h2 className="text-white font-semibold">📝 Leave request</h2>
            <div className="grid grid-cols-4 gap-2">
              {LEAVE_TYPES.map((x) => (
                <button key={x.value} type="button" onClick={() => setForm((f) => ({ ...f, leave_type: x.value }))}
                  className={`py-2 rounded-xl text-xs border ${form.leave_type === x.value ? 'border-blue-500 bg-blue-500/20 text-blue-200' : 'border-slate-600 text-slate-300'}`}>{x.label}</button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-slate-300 text-sm">
              <input type="checkbox" checked={form.half_day} onChange={(e) => setForm((f) => ({ ...f, half_day: e.target.checked }))} /> Half day
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div><div className="text-slate-400 text-xs mb-1">From</div>
                <input type="date" className={inputCls} value={form.from_date} onChange={(e) => setForm((f) => ({ ...f, from_date: e.target.value, to_date: f.to_date < e.target.value ? e.target.value : f.to_date }))} /></div>
              {!form.half_day && (
                <div><div className="text-slate-400 text-xs mb-1">To</div>
                  <input type="date" className={inputCls} value={form.to_date} min={form.from_date} onChange={(e) => setForm((f) => ({ ...f, to_date: e.target.value }))} /></div>
              )}
            </div>
            <textarea rows={2} className={`${inputCls} resize-none`} placeholder="Reason" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
            <p className="text-slate-500 text-xs">Aapke manager (ya admin) approve karenge.</p>
            <div className="flex gap-3">
              <button onClick={() => setForm(null)} className="flex-1 bg-slate-700 text-white py-3 rounded-xl text-sm">Cancel</button>
              <button onClick={submit} disabled={saving} className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-semibold">Send</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
