import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import {
  CLAIM_STATUS, DA_TYPES, EXPENSE_TYPES, expenseType, downloadCsv, fmtDate, money, monthBounds, monthLabel, openSigned, thisMonth,
} from '../../utils/fieldForce';
import { selectCls, inputCls, Spinner, Modal, useFieldPeople } from './SalesOrdersPage';
import { downloadPdf, companyInfo } from '../../utils/exporters';

/** Monthly expense statement of one salesman (every claim, with what was approved) */
async function statementPdf(p, month) {
  const [from, to] = monthBounds(month);
  const [c, r] = await Promise.all([companyInfo(), api.get('/expenses', { params: { scope: 'team', worker_id: p.user_id, from, to } })]);
  const rows = [...r.data].sort((a, b) => String(a.claim_date).localeCompare(String(b.claim_date)));
  await downloadPdf({
    ...c, filename: `expenses-${(p.code || p.name).replace(/\W+/g, '-')}-${month}.pdf`, title: 'Expense statement', subtitle: monthLabel(month),
    info: [['Salesman', p.name], ['Code', p.code || '-'], ['Claimed', money(p.claimed)], ['Approved', money(p.approved)]],
    header: ['Date', 'Expense', 'Details', 'Claimed', 'Status', 'Approved'],
    rows: rows.map((e) => [fmtDate(e.claim_date),
      `${expenseType(e.expense_type).label.split(' (')[0]}${e.da_type ? ` (${DA_TYPES.find((d) => d.value === e.da_type)?.label})` : ''}${e.km ? ` ${Number(e.km)} km` : ''}`,
      [e.description, e.decision_note && `Note: ${e.decision_note}`].filter(Boolean).join(' - '), money(e.amount), CLAIM_STATUS[e.status].label,
      e.status === 'approved' ? money(e.approved_amount) : '-']),
    foot: [['', '', 'Total', money(p.claimed), '', money(p.approved)]],
    columnStyles: { 3: { halign: 'right' }, 5: { halign: 'right' } },
    note: p.pending ? `${money(p.pending)} is still waiting for approval.` : '',
  });
}

export default function ExpensesPage() {
  const people = useFieldPeople();
  const [tab, setTab] = useState('claims');
  const [month, setMonth] = useState(thisMonth());
  const [status, setStatus] = useState('pending');
  const [workerId, setWorkerId] = useState('');
  const [rows, setRows] = useState(null);
  const [summary, setSummary] = useState(null);
  const [rate, setRate] = useState('');
  const [deciding, setDeciding] = useState(null);

  const load = useCallback(async () => {
    setRows(null); setSummary(null);
    try {
      if (tab === 'claims') {
        const [from, to] = monthBounds(month);
        const r = await api.get('/expenses', { params: { scope: 'team', status: status || undefined, worker_id: workerId || undefined, ...(status === 'pending' ? {} : { from, to }) } });
        setRows(r.data);
      } else {
        const r = await api.get('/expenses/summary', { params: { month } });
        setSummary(r.data);
      }
    } catch (err) { toast.error(err.response?.data?.message || 'Load failed'); }
  }, [tab, month, status, workerId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get('/expenses/config').then((r) => setRate(String(r.data.ta_rate_per_km))).catch(() => {}); }, []);

  const saveRate = async () => {
    try { await api.put('/settings/ta-rate', { ta_rate_per_km: rate }); toast.success('TA rate saved'); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const decide = async (st) => {
    if (st === 'rejected' && !deciding.note.trim()) return toast.error('Write the reason');
    try {
      await api.put(`/expenses/${deciding.row.id}/decision`, { status: st, approved_amount: deciding.amount, note: deciding.note });
      toast.success(st === 'approved' ? 'Approved' : 'Rejected'); setDeciding(null); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const exportClaims = () => downloadCsv(`expense-claims-${month}.csv`,
    ['Date', 'Salesman', 'Code', 'Type', 'DA type', 'Km', 'Rate', 'Claimed', 'Status', 'Approved', 'Details', 'Decided by', 'Note'],
    rows.map((r) => [r.claim_date, r.user_name, r.user_code || '', expenseType(r.expense_type).label, r.da_type || '', r.km ?? '', r.rate ?? '', r.amount,
      r.status, r.approved_amount ?? '', r.description || '', r.decided_by_name || '', r.decision_note || '']));
  const exportSummary = () => downloadCsv(`expense-summary-${month}.csv`,
    ['Salesman', 'Code', ...EXPENSE_TYPES.map((t) => t.label), 'Claimed', 'Approved', 'Pending', 'Rejected'],
    summary.people.map((p) => [p.name, p.code || '', ...EXPENSE_TYPES.map((t) => p.by_type[t.value] || 0), p.claimed, p.approved, p.pending, p.rejected]));

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Expenses (TA / DA)</h1>
      <p className="text-slate-400 text-sm mb-4">Claims from salesmen with receipts. DA uses each salesman's DA rates (Workers page); travel is km × the TA rate below. Managers approve their team; you can approve anyone.</p>
      <div className="flex flex-wrap gap-2 items-center mb-4">
        {[['claims', 'Claims'], ['summary', 'Monthly summary']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-2 rounded-xl text-sm ${tab === k ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>{l}</button>
        ))}
        <input type="month" className={selectCls} value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} />
        {tab === 'claims' && (
          <>
            <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="pending">Pending (all months)</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option>
            </select>
            <select className={selectCls} value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
              <option value="">All salesmen</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </>
        )}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-slate-400 text-sm">TA ₹/km</span>
          <input className="w-20 bg-slate-800 border border-slate-700 text-white rounded-xl px-2 py-2 text-sm" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ''))} />
          <button onClick={saveRate} className="px-3 py-2 rounded-xl text-sm bg-slate-700 text-white">Save</button>
        </div>
      </div>

      {tab === 'claims' ? (!rows ? <Spinner /> : (
        <>
          <div className="flex justify-between items-center mb-2">
            <span className="text-slate-400 text-sm">{rows.length} claims · {money(rows.reduce((a, r) => a + Number(r.amount), 0))}</span>
            <button onClick={exportClaims} disabled={!rows.length} className="px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
                <th className="text-left p-3">Date</th><th className="text-left p-3">Salesman</th><th className="text-left p-3">Expense</th>
                <th className="text-right p-3">Claimed</th><th className="text-left p-3">Status</th><th className="p-3" />
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-slate-700/60">
                    <td className="p-3 text-slate-300 whitespace-nowrap">{fmtDate(r.claim_date)}</td>
                    <td className="p-3 text-white">{r.user_name}</td>
                    <td className="p-3"><div className="text-white">{expenseType(r.expense_type).icon} {expenseType(r.expense_type).label.split(' (')[0]}
                      {r.da_type && <span className="text-slate-400"> · {DA_TYPES.find((d) => d.value === r.da_type)?.label}</span>}
                      {r.km && <span className="text-slate-400"> · {Number(r.km)} km × {money(r.rate)}</span>}</div>
                      {r.description && <div className="text-slate-400 text-xs">{r.description}</div>}
                      {r.decision_note && <div className="text-slate-500 text-xs italic">“{r.decision_note}” — {r.decided_by_name}</div>}</td>
                    <td className="p-3 text-right text-white">{money(r.amount)}{r.status === 'approved' && Number(r.approved_amount) !== Number(r.amount) && <div className="text-emerald-300 text-xs">✓ {money(r.approved_amount)}</div>}</td>
                    <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${CLAIM_STATUS[r.status].dark}`}>{CLAIM_STATUS[r.status].label}</span></td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {r.has_receipt && <button onClick={() => openSigned(api, `/expenses/${r.id}/receipt`).catch(() => toast.error('Could not open'))} className="text-blue-300 text-xs mr-3">🧾 Receipt</button>}
                      {r.status === 'pending' && <button onClick={() => setDeciding({ row: r, amount: String(Number(r.amount)), note: '' })} className="text-emerald-300 text-xs">Decide</button>}
                    </td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No claims</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )) : (!summary ? <Spinner /> : (
        <>
          <div className="flex justify-between items-center mb-2">
            <span className="text-slate-400 text-sm">{monthLabel(month)}</span>
            <button onClick={exportSummary} disabled={!summary.people.length} className="px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
                <th className="text-left p-3">Salesman</th>{EXPENSE_TYPES.map((t) => <th key={t.value} className="text-right p-3">{t.label.split(' (')[0]}</th>)}
                <th className="text-right p-3">Claimed</th><th className="text-right p-3">Approved</th><th className="text-right p-3">Pending</th><th className="p-3" />
              </tr></thead>
              <tbody>
                {summary.people.map((p) => (
                  <tr key={p.user_id} className="border-b border-slate-700/60">
                    <td className="p-3 text-white">{p.name}</td>
                    {EXPENSE_TYPES.map((t) => <td key={t.value} className="p-3 text-right text-slate-300">{p.by_type[t.value] ? money(p.by_type[t.value]) : '—'}</td>)}
                    <td className="p-3 text-right text-white">{money(p.claimed)}</td><td className="p-3 text-right text-emerald-300">{money(p.approved)}</td>
                    <td className="p-3 text-right text-amber-300">{money(p.pending)}</td>
                    <td className="p-3 text-right"><button onClick={() => statementPdf(p, month).catch(() => toast.error('PDF failed'))} className="text-blue-300 text-xs whitespace-nowrap">⬇ PDF</button></td>
                  </tr>
                ))}
                {!summary.people.length && <tr><td colSpan={10} className="p-6 text-center text-slate-500">No claims this month</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      ))}

      {deciding && (
        <Modal title={`${deciding.row.user_name} · ${expenseType(deciding.row.expense_type).label}`} onClose={() => setDeciding(null)}>
          <div className="space-y-3">
            <div className="text-slate-300 text-sm">Claimed {money(deciding.row.amount)} on {fmtDate(deciding.row.claim_date)}{deciding.row.description ? ` — ${deciding.row.description}` : ''}</div>
            <div><label className="text-slate-400 text-xs">Approved amount (can be less than claimed)</label>
              <input className={inputCls} value={deciding.amount} onChange={(e) => setDeciding({ ...deciding, amount: e.target.value.replace(/[^\d.]/g, '') })} /></div>
            <input className={inputCls} placeholder="Note (needed to reject)" value={deciding.note} onChange={(e) => setDeciding({ ...deciding, note: e.target.value })} />
            <div className="flex gap-2">
              <button onClick={() => decide('approved')} className="bg-emerald-600 text-white text-sm px-4 py-2 rounded-lg">Approve</button>
              <button onClick={() => decide('rejected')} className="bg-red-600 text-white text-sm px-4 py-2 rounded-lg">Reject</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
