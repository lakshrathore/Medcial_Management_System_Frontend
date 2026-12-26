import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { CLAIM_STATUS, PAY_MODES, downloadCsv, fmtDate, localYmd, money, openSigned } from '../../utils/fieldForce';
import { selectCls, inputCls, Spinner, Modal, useFieldPeople } from './SalesOrdersPage';

export default function CollectionsPage() {
  const people = useFieldPeople();
  const [tab, setTab] = useState('collections');
  const [status, setStatus] = useState('submitted');
  const [workerId, setWorkerId] = useState('');
  const [rows, setRows] = useState(null);
  const [out, setOut] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [recording, setRecording] = useState(null);

  const load = useCallback(async () => {
    setRows(null); setOut(null);
    try {
      if (tab === 'collections') setRows((await api.get('/collections', { params: { status: status || undefined, worker_id: workerId || undefined } })).data);
      else setOut((await api.get('/outstanding')).data);
    } catch (err) { toast.error(err.response?.data?.message || 'Load failed'); }
  }, [tab, status, workerId]);
  useEffect(() => { load(); }, [load]);

  const verify = async (c, st) => {
    let note = '';
    if (st === 'rejected') { note = window.prompt('Reason for rejecting?', ''); if (note === null) return; }
    try { const r = await api.put(`/collections/${c.id}/verify`, { status: st, note }); toast.success(r.data.message); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const del = async (c) => {
    if (!window.confirm(`Delete this ${money(c.amount)} collection?`)) return;
    try { await api.delete(`/collections/${c.id}`); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const openLedger = async (s) => {
    try { setLedger((await api.get('/outstanding', { params: { stockist_id: s.id } })).data); } catch { toast.error('Load failed'); }
  };
  const exportCols = () => downloadCsv('collections.csv',
    ['Date', 'Stockist', 'City', 'Salesman', 'Invoice', 'Amount', 'Mode', 'Reference', 'Cheque date', 'Status', 'Verified by', 'Note'],
    rows.map((c) => [c.collected_on, c.stockist_name, c.stockist_city || '', c.worker_name || '', c.invoice_no || '', c.amount, c.mode, c.reference_no || '',
      c.cheque_date || '', c.status, c.verified_by_name || '', c.notes || '']));
  const exportOut = () => downloadCsv(`outstanding-${out.today}.csv`, ['Stockist', 'City', 'Salesman', 'Invoiced', 'Received', 'Pending verification', 'Outstanding', 'Overdue'],
    out.stockists.map((s) => [s.name, s.city || '', s.worker_name || '', s.invoiced, s.received, s.pending, s.outstanding, s.overdue]));

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Collections & Outstanding</h1>
      <p className="text-slate-400 text-sm mb-4">Payments salesmen collect from stockists. Verify them here once the money reaches the bank; only verified payments reduce the outstanding.</p>
      <div className="flex flex-wrap gap-2 items-center mb-4">
        {[['collections', 'Collections'], ['outstanding', 'Outstanding']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-2 rounded-xl text-sm ${tab === k ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>{l}</button>
        ))}
        {tab === 'collections' && (
          <>
            <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="submitted">To verify</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="">All</option>
            </select>
            <select className={selectCls} value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
              <option value="">All salesmen</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </>
        )}
        <div className="ml-auto flex gap-2">
          <button onClick={() => (tab === 'collections' ? exportCols() : exportOut())} disabled={tab === 'collections' ? !rows?.length : !out?.stockists.length}
            className="px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
          <button onClick={() => setRecording({})} className="px-4 py-2 rounded-xl text-sm bg-blue-600 text-white">+ Record payment</button>
        </div>
      </div>

      {tab === 'collections' ? (!rows ? <Spinner /> : (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              <th className="text-left p-3">Date</th><th className="text-left p-3">Stockist</th><th className="text-left p-3">Salesman</th>
              <th className="text-right p-3">Amount</th><th className="text-left p-3">Mode</th><th className="text-left p-3">Status</th><th className="p-3" />
            </tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b border-slate-700/60">
                  <td className="p-3 text-slate-300 whitespace-nowrap">{fmtDate(c.collected_on)}</td>
                  <td className="p-3"><div className="text-white">{c.stockist_name}</div><div className="text-slate-500 text-xs">{c.invoice_no ? `Invoice ${c.invoice_no}` : 'On account'}{c.notes ? ` · ${c.notes}` : ''}</div></td>
                  <td className="p-3 text-slate-300">{c.worker_name || '—'}</td>
                  <td className="p-3 text-right text-white">{money(c.amount)}</td>
                  <td className="p-3 text-slate-300">{PAY_MODES.find((m) => m.value === c.mode)?.label}{c.reference_no && <div className="text-slate-500 text-xs">#{c.reference_no}{c.cheque_date ? ` · ${fmtDate(c.cheque_date)}` : ''}</div>}</td>
                  <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${CLAIM_STATUS[c.status].dark}`}>{CLAIM_STATUS[c.status].label}</span>
                    {c.verify_note && <div className="text-slate-500 text-xs italic">“{c.verify_note}”</div>}</td>
                  <td className="p-3 text-right whitespace-nowrap space-x-3 text-xs">
                    {c.has_proof && <button onClick={() => openSigned(api, `/collections/${c.id}/proof`).catch(() => toast.error('Could not open'))} className="text-blue-300">📎 Proof</button>}
                    {c.status === 'submitted' && <><button onClick={() => verify(c, 'verified')} className="text-emerald-300">Verify</button><button onClick={() => verify(c, 'rejected')} className="text-red-300">Reject</button></>}
                    {c.status !== 'submitted' && <button onClick={() => verify(c, 'submitted')} className="text-slate-400">Undo</button>}
                    <button onClick={() => del(c)} className="text-slate-500 hover:text-red-300">Delete</button>
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={7} className="p-6 text-center text-slate-500">Nothing here</td></tr>}
            </tbody>
          </table>
        </div>
      )) : (!out ? <Spinner /> : (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[['Outstanding', out.stockists.reduce((a, s) => a + s.outstanding, 0), 'text-white'], ['Overdue', out.stockists.reduce((a, s) => a + s.overdue, 0), 'text-red-300'],
              ['Waiting verification', out.stockists.reduce((a, s) => a + s.pending, 0), 'text-amber-300']].map(([l, v, c]) => (
              <div key={l} className="bg-slate-800 border border-slate-700 rounded-xl p-3"><div className="text-slate-400 text-xs">{l}</div><div className={`text-xl font-bold ${c}`}>{money(v)}</div></div>
            ))}
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
                <th className="text-left p-3">Stockist</th><th className="text-left p-3">Salesman</th><th className="text-right p-3">Invoiced</th>
                <th className="text-right p-3">Received</th><th className="text-right p-3">Outstanding</th><th className="text-right p-3">Overdue</th>
              </tr></thead>
              <tbody>
                {out.stockists.map((s) => (
                  <tr key={s.id} onClick={() => openLedger(s)} className="border-b border-slate-700/60 hover:bg-slate-700/30 cursor-pointer">
                    <td className="p-3"><div className="text-white">{s.name}</div><div className="text-slate-500 text-xs">{s.city || ''}</div></td>
                    <td className="p-3 text-slate-300">{s.worker_name || '—'}</td>
                    <td className="p-3 text-right text-slate-300">{money(s.invoiced)}</td>
                    <td className="p-3 text-right text-slate-300">{money(s.received)}{s.pending > 0 && <div className="text-amber-300 text-xs">+{money(s.pending)} pending</div>}</td>
                    <td className="p-3 text-right text-white font-medium">{money(s.outstanding)}</td>
                    <td className={`p-3 text-right ${s.overdue > 0 ? 'text-red-300' : 'text-slate-500'}`}>{s.overdue > 0 ? money(s.overdue) : '—'}</td>
                  </tr>
                ))}
                {!out.stockists.length && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No invoices yet. Add primary sales invoices first.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      ))}

      {ledger && (
        <Modal title={`${ledger.stockists[0]?.name} · invoices`} onClose={() => setLedger(null)} wide>
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs"><tr className="border-b border-slate-700"><th className="text-left py-2">Invoice</th><th className="text-left">Date</th><th className="text-left">Due</th>
              <th className="text-right">Total</th><th className="text-right">Received</th><th className="text-right">Balance</th><th /></tr></thead>
            <tbody>
              {ledger.invoices.map((v) => (
                <tr key={v.id} className={`border-b border-slate-700/50 ${v.overdue ? 'text-red-300' : ''}`}>
                  <td className="py-2 text-white">{v.invoice_no}</td><td className="text-slate-300">{fmtDate(v.invoice_date)}</td><td className="text-slate-300">{v.due_date ? fmtDate(v.due_date) : '—'}</td>
                  <td className="text-right text-slate-300">{money(v.total)}</td><td className="text-right text-slate-300">{money(v.received)}{v.pending > 0 && <div className="text-amber-300 text-xs">+{money(v.pending)}</div>}</td>
                  <td className="text-right text-white">{money(v.balance)}</td>
                  <td className="text-right">{v.balance > 0 && <button onClick={() => { setRecording({ stockist_id: v.stockist_id, invoice_id: v.id }); setLedger(null); }} className="text-blue-300 text-xs">Record</button>}</td>
                </tr>
              ))}
              {!ledger.invoices.length && <tr><td colSpan={7} className="py-4 text-center text-slate-500">No invoices</td></tr>}
            </tbody>
          </table>
        </Modal>
      )}
      {recording && <RecordPayment initial={recording} people={people} onClose={() => setRecording(null)} onSaved={() => { setRecording(null); load(); }} />}
    </div>
  );
}

function RecordPayment({ initial, people, onClose, onSaved }) {
  const [stockists, setStockists] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [f, setF] = useState({ stockist_id: initial.stockist_id || '', invoice_id: initial.invoice_id || '', amount: '', mode: 'neft', reference_no: '', cheque_date: '', collected_on: localYmd(), worker_id: '', notes: '' });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { api.get('/stockists').then((r) => setStockists(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    if (!f.stockist_id) { setInvoices([]); return; }
    api.get('/outstanding', { params: { stockist_id: f.stockist_id } }).then((r) => setInvoices(r.data.invoices.filter((v) => v.balance > 0))).catch(() => setInvoices([]));
  }, [f.stockist_id]);

  const save = async () => {
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => { if (v !== '') fd.append(k, v); });
      if (file) fd.append('proof', file);
      const r = await api.post('/collections', fd);
      toast.success(r.data.message); onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
    setSaving(false);
  };
  return (
    <Modal title="Record a payment received" onClose={onClose}>
      <div className="space-y-3">
        <div><label className="text-slate-400 text-xs">Stockist *</label>
          <select className={inputCls} value={f.stockist_id} onChange={(e) => setF({ ...f, stockist_id: e.target.value, invoice_id: '' })}>
            <option value="">— choose —</option>{stockists.map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` · ${s.city}` : ''}</option>)}
          </select></div>
        <div><label className="text-slate-400 text-xs">Against invoice</label>
          <select className={inputCls} value={f.invoice_id} onChange={(e) => setF({ ...f, invoice_id: e.target.value })}>
            <option value="">On account</option>{invoices.map((v) => <option key={v.id} value={v.id}>{v.invoice_no} · balance {money(v.balance - v.pending)}</option>)}
          </select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="text-slate-400 text-xs">Amount ₹ *</label><input className={inputCls} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, '') })} /></div>
          <div><label className="text-slate-400 text-xs">Date</label><input type="date" className={inputCls} value={f.collected_on} max={localYmd()} onChange={(e) => setF({ ...f, collected_on: e.target.value })} /></div>
          <div><label className="text-slate-400 text-xs">Mode</label>
            <select className={inputCls} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>{PAY_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
          <div><label className="text-slate-400 text-xs">Cheque / UTR no.</label><input className={inputCls} value={f.reference_no} onChange={(e) => setF({ ...f, reference_no: e.target.value })} /></div>
          <div><label className="text-slate-400 text-xs">Credit to salesman</label>
            <select className={inputCls} value={f.worker_id} onChange={(e) => setF({ ...f, worker_id: e.target.value })}>
              <option value="">— none —</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></div>
          {f.mode === 'cheque' && <div><label className="text-slate-400 text-xs">Cheque date</label><input type="date" className={inputCls} value={f.cheque_date} onChange={(e) => setF({ ...f, cheque_date: e.target.value })} /></div>}
        </div>
        <input className={inputCls} placeholder="Note" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        <input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white" />
        <div className="text-slate-500 text-xs">Payments you record here are verified straight away.</div>
        <button onClick={save} disabled={saving} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50">{saving ? 'Saving…' : 'Save payment'}</button>
      </div>
    </Modal>
  );
}
