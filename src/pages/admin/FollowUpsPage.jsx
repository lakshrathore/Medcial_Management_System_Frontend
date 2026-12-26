import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import {
  CUSTOMER_TYPES, customerType, downloadCsv, fmtDate,
} from '../../utils/fieldForce';
import { CustomerHistoryModal } from '../field/FieldCustomersPage';

const selectCls = 'bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-500';
const STATUS = [
  ['open', 'All open'], ['overdue', 'Overdue'], ['today', 'Due today'], ['upcoming', 'Upcoming'], ['done', 'Done'], ['all', 'All'],
];
const BUCKET_CLS = {
  overdue: 'bg-red-900/40 text-red-300', today: 'bg-amber-900/40 text-amber-300', upcoming: 'bg-blue-900/40 text-blue-300', done: 'bg-emerald-900/40 text-emerald-300',
};

export default function FollowUpsPage() {
  const [status, setStatus] = useState('open');
  const [workerId, setWorkerId] = useState('');
  const [type, setType] = useState('');
  const [people, setPeople] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState(null);

  useEffect(() => {
    api.get('/workers').then((r) => setPeople(r.data.filter((w) => w.role === 'field_worker' || w.role === 'manager'))).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/follow-ups', { params: { status, worker_id: workerId || undefined, customer_type: type || undefined } });
      setRows(r.data);
    } catch (err) { toast.error(err.response?.data?.message || 'Load failed'); }
    setLoading(false);
  }, [status, workerId, type]);
  useEffect(() => { load(); }, [load]);

  const markDone = async (r) => {
    const note = window.prompt('What happened? (optional)', '');
    if (note === null) return;
    try { await api.put(`/follow-ups/${r.visit_id}/done`, { note }); toast.success('Marked done'); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const reopen = async (r) => {
    try { await api.put(`/follow-ups/${r.visit_id}/done`, { undo: true }); load(); } catch { toast.error('Error'); }
  };
  const exportCsv = () => downloadCsv(`follow-ups-${status}.csv`,
    ['Follow-up date', 'Status', 'Customer', 'Type', 'Phone', 'City / area', 'Salesman', 'Last visit', 'Purpose', 'Feedback', 'Done note'],
    rows.map((r) => [r.next_follow_up, r.bucket, r.customer_name, customerType(r.customer_type).label, r.phone || '', r.area_name || r.city || '',
      r.worker_name, fmtDate(r.visit_time), r.purpose || '', r.doctor_feedback || '', r.follow_up_note || '']));
  const closeHistory = useCallback(() => setHistory(null), []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-2">Follow-ups</h1>
      <p className="text-slate-400 text-sm mb-4">From the “next follow-up date” a salesman sets on a visit. A follow-up closes by itself when the customer is visited again, or when it is marked done.</p>
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        {STATUS.map(([k, l]) => (
          <button key={k} onClick={() => setStatus(k)} className={`px-3 py-2 rounded-xl text-sm ${status === k ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>{l}</button>
        ))}
        <select className={selectCls} value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
          <option value="">All salesmen</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className={selectCls} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All customer types</option>
          {CUSTOMER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <button onClick={exportCsv} className="ml-auto bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-xl text-sm">⬇ Export Excel</button>
      </div>
      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : rows.length === 0 ? (
        <div className="text-slate-400 text-center py-12">No follow-ups</div>
      ) : (
        <div className="overflow-x-auto bg-slate-800 border border-slate-700 rounded-2xl">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              {['Follow-up', 'Customer', 'Salesman', 'Last visit', ''].map((h) => <th key={h} className="text-left px-3 py-2 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.visit_id} className="border-b border-slate-700/50 align-top">
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="text-white">{fmtDate(r.next_follow_up)}</div>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${BUCKET_CLS[r.bucket]}`}>{r.bucket === 'overdue' ? `${r.days_late}d late` : r.bucket}</span>
                  </td>
                  <td className="px-3 py-2">
                    <button onClick={() => setHistory(r.doctor_id)} className="text-white hover:text-blue-300 text-left">{customerType(r.customer_type).icon} {r.customer_name}</button>
                    <div className="text-slate-500 text-xs">{[r.clinic_name, r.area_name || r.city, r.phone].filter(Boolean).join(' · ')}</div>
                  </td>
                  <td className="px-3 py-2 text-slate-200">{r.worker_name}</td>
                  <td className="px-3 py-2 text-slate-300 text-xs max-w-sm">
                    {fmtDate(r.visit_time)}{r.purpose ? ` · ${r.purpose}` : ''}
                    {r.doctor_feedback && <div className="italic">"{r.doctor_feedback}"</div>}
                    {r.bucket === 'done' && <div className="text-emerald-400">✓ {r.follow_up_note || 'Done'}</div>}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-xs">
                    {r.bucket !== 'done'
                      ? <button onClick={() => markDone(r)} className="text-emerald-400 hover:underline">✓ Done</button>
                      : <button onClick={() => reopen(r)} className="text-slate-400 hover:underline">↺ Reopen</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {history && <CustomerHistoryModal customerId={history} onClose={closeHistory} />}
    </div>
  );
}
