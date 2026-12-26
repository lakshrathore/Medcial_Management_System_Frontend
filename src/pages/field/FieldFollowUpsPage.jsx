import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { customerType, fmtDate } from '../../utils/fieldForce';
import { CustomerHistoryModal } from './FieldCustomersPage';
import { useT } from '../../utils/i18n';

const TABS = [
  { key: 'overdue', label: 'Overdue', color: 'text-red-300' },
  { key: 'today', label: 'Aaj', color: 'text-amber-300' },
  { key: 'upcoming', label: 'Aage', color: 'text-blue-300' },
  { key: 'done', label: 'Done', color: 'text-emerald-300' },
];

export default function FieldFollowUpsPage() {
  const { t: tr } = useT();
  const { user } = useAuth();
  const { isManager } = useOutletContext();
  const [tab, setTab] = useState('today');
  const [whose, setWhose] = useState('mine'); // mine | team (managers)
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState(null);
  const [doneFor, setDoneFor] = useState(null); // { row, note }

  const params = useCallback((status) => ({ status, ...(whose === 'mine' ? { worker_id: user.id } : {}) }), [whose, user.id]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, open] = await Promise.all([
        api.get('/follow-ups', { params: params(tab) }),
        api.get('/follow-ups', { params: params('open') }),
      ]);
      setRows(list.data);
      const c = { overdue: 0, today: 0, upcoming: 0 };
      open.data.forEach((r) => { c[r.bucket] = (c[r.bucket] || 0) + 1; });
      setCounts(c);
    } catch { toast.error('Follow-ups load nahi hue'); }
    setLoading(false);
  }, [tab, params]);
  useEffect(() => { load(); }, [load]);

  const markDone = async () => {
    try {
      await api.put(`/follow-ups/${doneFor.row.visit_id}/done`, { note: doneFor.note });
      toast.success('Follow-up done ✅');
      setDoneFor(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const reopen = async (r) => {
    try { await api.put(`/follow-ups/${r.visit_id}/done`, { undo: true }); load(); } catch { toast.error('Error'); }
  };
  const closeHistory = useCallback(() => setHistory(null), []);

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-xl font-bold text-white">{tr('Follow-ups')}</h1>
        {isManager && (
          <div className="flex bg-slate-800 border border-slate-700 rounded-xl p-0.5 text-xs">
            {[['mine', 'Mere'], ['team', 'Team']].map(([k, l]) => (
              <button key={k} onClick={() => setWhose(k)} className={`px-3 py-1.5 rounded-lg ${whose === k ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{l}</button>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-4 gap-2 mb-4">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`rounded-xl py-2 text-xs border ${tab === t.key ? 'border-blue-500 bg-blue-500/15' : 'border-slate-700 bg-slate-800'}`}>
            <div className={`text-lg font-bold ${t.color}`}>{t.key === 'done' ? '✓' : counts[t.key] || 0}</div>
            <div className="text-slate-300">{t.label}</div>
          </button>
        ))}
      </div>
      {loading ? (
        <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : rows.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center text-slate-400 text-sm">
          Koi follow-up nahi. Visit record karte waqt "Next follow-up" date daalein.
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.visit_id} className="bg-slate-800 border border-slate-700 rounded-xl p-3">
              <button className="w-full text-left" onClick={() => setHistory(r.doctor_id)}>
                <div className="flex justify-between gap-2">
                  <span className="text-white text-sm font-medium">{customerType(r.customer_type).icon} {r.customer_name}</span>
                  <span className={`text-xs font-semibold ${r.bucket === 'overdue' ? 'text-red-300' : r.bucket === 'today' ? 'text-amber-300' : r.bucket === 'done' ? 'text-emerald-300' : 'text-blue-300'}`}>
                    {fmtDate(r.next_follow_up)}{r.bucket === 'overdue' ? ` (${r.days_late} din late)` : ''}
                  </span>
                </div>
                <div className="text-slate-400 text-xs mt-0.5">{[r.clinic_name, r.area_name || r.city, r.phone].filter(Boolean).join(' · ')}</div>
                <div className="text-slate-500 text-xs mt-1">
                  Last visit {fmtDate(r.visit_time)}{whose === 'team' ? ` · ${r.worker_name}` : ''}{r.purpose ? ` · ${r.purpose}` : ''}
                </div>
                {r.doctor_feedback && <div className="text-slate-300 text-xs italic mt-0.5">"{r.doctor_feedback}"</div>}
                {r.bucket === 'done' && <div className="text-emerald-400 text-xs mt-1">✓ {r.follow_up_note || 'Done'}</div>}
              </button>
              <div className="flex gap-2 mt-2">
                {r.phone && <a href={`tel:${r.phone}`} className="flex-1 text-center bg-slate-700 hover:bg-slate-600 text-white text-xs py-2 rounded-lg">📞 Call</a>}
                {r.bucket !== 'done' ? (
                  <button onClick={() => setDoneFor({ row: r, note: '' })} className="flex-1 bg-emerald-700 hover:bg-emerald-600 text-white text-xs py-2 rounded-lg">✓ Done</button>
                ) : (
                  <button onClick={() => reopen(r)} className="flex-1 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs py-2 rounded-lg">↺ Wapas kholein</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {doneFor && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60">
          <div className="bg-slate-800 border border-slate-700 rounded-t-3xl sm:rounded-2xl w-full max-w-lg p-4">
            <h2 className="text-white font-semibold mb-1">Follow-up done</h2>
            <div className="text-slate-400 text-xs mb-3">{doneFor.row.customer_name}</div>
            <input autoFocus className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm" placeholder="Kya hua? (e.g. phone pe baat hui)"
              value={doneFor.note} onChange={(e) => setDoneFor((d) => ({ ...d, note: e.target.value }))} />
            <p className="text-slate-500 text-xs mt-2">Tip: customer ke paas dobara visit record karne par follow-up apne aap done ho jata hai.</p>
            <div className="flex gap-3 mt-4">
              <button onClick={() => setDoneFor(null)} className="flex-1 bg-slate-700 text-white py-3 rounded-xl text-sm">Cancel</button>
              <button onClick={markDone} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-sm font-semibold">Save</button>
            </div>
          </div>
        </div>
      )}
      {history && <CustomerHistoryModal customerId={history} onClose={closeHistory} />}
    </div>
  );
}
