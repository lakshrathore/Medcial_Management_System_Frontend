import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import {
  btn, card, errMsg, inputCls, Modal, PageTitle, Spinner, Tabs,
} from './website/ui';

// Free samples: company stock → MRs → doctors. All numbers come from the server's stock ledger.

const TABS = [['stock', '📦 Stock'], ['mr', '🧑‍💼 MR Stock'], ['entries', '📒 Entries'], ['report', '📄 Distribution Report'], ['summary', '📊 MR Summary']];
const TYPE_LABEL = {
  stock_in: ['Stock added', 'bg-emerald-500/20 text-emerald-300'],
  issue: ['Given to MR', 'bg-blue-500/20 text-blue-300'],
  return: ['Returned by MR', 'bg-amber-500/20 text-amber-300'],
  distribute: ['Given to doctor', 'bg-purple-500/20 text-purple-300'],
  adjust: ['Correction', 'bg-slate-600 text-slate-200'],
};
const today = () => new Date().toISOString().slice(0, 10);
const monthStart = () => `${today().slice(0, 8)}01`;
const fmt = (v) => Number(v || 0).toLocaleString('en-IN');
const label = 'text-slate-400 text-xs block mb-1';

function downloadCsv(name, head, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [head, ...rows].map((r) => r.map(esc).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv' }));
  a.download = name;
  a.click();
}

function Stat({ title, value, tone = 'text-white' }) {
  return (
    <div className={`${card} px-4 py-3`}>
      <div className="text-slate-400 text-xs">{title}</div>
      <div className={`text-xl font-bold ${tone}`}>{fmt(value)}</div>
    </div>
  );
}

// ─── Forms ────────────────────────────────────────────────────────────────────
function ItemRows({ items, setItems, samples, maxFor }) {
  const set = (i, k, v) => setItems((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-2">
      {items.map((r, i) => {
        const max = maxFor ? maxFor(r.drug_id) : null;
        return (
          <div key={i} className="flex gap-2 items-center">
            <select className={inputCls} value={r.drug_id} onChange={(e) => set(i, 'drug_id', e.target.value)}>
              <option value="">Choose sample…</option>
              {samples.map((s) => (
                <option key={s.id} value={s.id}>{s.name}{maxFor ? ` (${fmt(maxFor(s.id))} available)` : ''}</option>
              ))}
            </select>
            <input className={`${inputCls} !w-28`} type="number" min="1" max={max ?? undefined} placeholder="Qty" value={r.qty} onChange={(e) => set(i, 'qty', e.target.value)} />
            <button type="button" className={btn.icon} onClick={() => setItems((rows) => rows.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
          </div>
        );
      })}
      <button type="button" className="text-blue-400 text-sm hover:text-blue-300" onClick={() => setItems((rows) => [...rows, { drug_id: '', qty: '' }])}>+ Add another sample</button>
    </div>
  );
}

function StockForm({ mode, samples, workers, mrStock, onClose, onDone }) {
  // mode: stock_in | issue | return | adjust
  const [f, setF] = useState({ drug_id: '', qty: '', worker_id: '', date: today(), note: '' });
  const [items, setItems] = useState([{ drug_id: '', qty: '' }]);
  const [busy, setBusy] = useState(false);
  const companyOf = (id) => samples.find((s) => String(s.id) === String(id))?.company_stock ?? 0;
  const mrOf = (id) => mrStock.find((w) => String(w.worker_id) === String(f.worker_id))?.items.find((i) => String(i.drug_id) === String(id))?.remaining ?? 0;
  const title = { stock_in: 'Add sample stock', issue: 'Give samples to an MR', return: 'Samples returned by an MR', adjust: 'Correct stock' }[mode];

  const save = async () => {
    setBusy(true);
    try {
      const clean = items.filter((r) => r.drug_id && Number(r.qty) > 0).map((r) => ({ drug_id: Number(r.drug_id), qty: Number(r.qty) }));
      let r;
      if (mode === 'stock_in') r = await api.post('/sample-stock/stock-in', { drug_id: f.drug_id, qty: f.qty, date: f.date, note: f.note });
      else if (mode === 'adjust') r = await api.post('/sample-stock/adjust', { drug_id: f.drug_id, qty: f.qty, worker_id: f.worker_id || null, date: f.date, note: f.note });
      else r = await api.post(`/sample-stock/${mode}`, { worker_id: f.worker_id, items: clean, date: f.date, note: f.note });
      toast.success(r.data.message || 'Saved');
      onDone();
      onClose();
    } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };

  return (
    <Modal size="md" title={title} onClose={onClose}
      footer={<><button className={btn.ghost} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <div className="space-y-3 text-sm">
        {(mode === 'issue' || mode === 'return' || mode === 'adjust') && (
          <div>
            <label className={label}>{mode === 'adjust' ? 'Whose stock (empty = company stock)' : 'Salesman (MR) *'}</label>
            <select className={inputCls} value={f.worker_id} onChange={(e) => setF((p) => ({ ...p, worker_id: e.target.value }))}>
              <option value="">{mode === 'adjust' ? 'Company stock' : 'Choose MR…'}</option>
              {workers.map((w) => <option key={w.id} value={w.id}>{w.name}{w.code ? ` (${w.code})` : ''}</option>)}
            </select>
          </div>
        )}
        {(mode === 'stock_in' || mode === 'adjust') ? (
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className={label}>Sample *</label>
              <select className={inputCls} value={f.drug_id} onChange={(e) => setF((p) => ({ ...p, drug_id: e.target.value }))}>
                <option value="">Choose sample…</option>
                {samples.map((s) => <option key={s.id} value={s.id}>{s.name} ({fmt(mode === 'adjust' && f.worker_id ? mrOf(s.id) : s.company_stock)} in stock)</option>)}
              </select>
            </div>
            <div>
              <label className={label}>{mode === 'adjust' ? 'Qty (+ / −) *' : 'Quantity *'}</label>
              <input className={inputCls} type="number" min={mode === 'adjust' ? undefined : 1} value={f.qty} onChange={(e) => setF((p) => ({ ...p, qty: e.target.value }))} />
            </div>
          </div>
        ) : (
          <div>
            <label className={label}>Samples *</label>
            <ItemRows items={items} setItems={setItems} samples={samples} maxFor={mode === 'issue' ? companyOf : (f.worker_id ? mrOf : null)} />
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={label}>Date</label>
            <input className={inputCls} type="date" value={f.date} onChange={(e) => setF((p) => ({ ...p, date: e.target.value }))} />
          </div>
          <div className="col-span-2">
            <label className={label}>{mode === 'adjust' ? 'Reason *' : 'Note'}</label>
            <input className={inputCls} maxLength={255} value={f.note} placeholder={mode === 'stock_in' ? 'e.g. Batch no., supplier' : mode === 'adjust' ? 'e.g. damaged, lost, stock count' : ''}
              onChange={(e) => setF((p) => ({ ...p, note: e.target.value }))} />
          </div>
        </div>
        {mode === 'issue' && <p className="text-slate-500 text-xs">Samples move from company stock to the MR. The MR's stock goes down automatically when they give samples on a doctor visit.</p>}
      </div>
    </Modal>
  );
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
function StockTab({ samples, open }) {
  const totals = samples.reduce((a, s) => ({
    received: a.received + s.received, company: a.company + s.company_stock, mrs: a.mrs + s.with_mrs, given: a.given + s.distributed,
  }), { received: 0, company: 0, mrs: 0, given: 0 });
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        <button className={btn.primary} onClick={() => open('stock_in')}>+ Add stock</button>
        <button className={btn.ghost} onClick={() => open('issue')}>➡ Give to MR</button>
        <button className={btn.ghost} onClick={() => open('return')}>↩ Return from MR</button>
        <button className={btn.ghost} onClick={() => open('adjust')}>✎ Correct stock</button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Stat title="Total received" value={totals.received} />
        <Stat title="In company stock" value={totals.company} tone="text-emerald-300" />
        <Stat title="With MRs" value={totals.mrs} tone="text-blue-300" />
        <Stat title="Given to doctors" value={totals.given} tone="text-purple-300" />
      </div>
      {!samples.length ? (
        <div className="border-2 border-dashed border-slate-700 rounded-2xl p-8 text-center text-slate-500 text-sm">
          No sample items yet. Mark drugs as “Sample” in Drugs → Samples (or import the drug sheet).
        </div>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              <th className="text-left p-3">Sample</th><th className="text-right p-3">Received</th><th className="text-right p-3">Company stock</th>
              <th className="text-right p-3">With MRs</th><th className="text-right p-3">Given to doctors</th>
            </tr></thead>
            <tbody>
              {samples.map((s) => (
                <tr key={s.id} className="border-b border-slate-700/50">
                  <td className="p-3 text-white">{s.name}{s.division ? <span className="text-slate-500 text-xs"> · {s.division}</span> : null}</td>
                  <td className="p-3 text-right text-slate-300">{fmt(s.received)}</td>
                  <td className={`p-3 text-right font-semibold ${s.company_stock > 0 ? 'text-emerald-300' : 'text-slate-500'}`}>{fmt(s.company_stock)}</td>
                  <td className="p-3 text-right text-blue-300">{fmt(s.with_mrs)}</td>
                  <td className="p-3 text-right text-purple-300">{fmt(s.distributed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function MrTab({ mrStock }) {
  const [openId, setOpenId] = useState(null);
  if (!mrStock.length) return <p className="text-slate-500 text-sm">No salesmen yet.</p>;
  return (
    <div className="space-y-2">
      {mrStock.map((w) => (
        <div key={w.worker_id} className={card}>
          <button className="w-full text-left px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-1" onClick={() => setOpenId(openId === w.worker_id ? null : w.worker_id)}>
            <span className="text-white font-semibold flex-1 min-w-[10rem]">{w.name} <span className="text-slate-500 text-xs font-normal">{w.code}</span></span>
            <span className="text-xs text-slate-400">Received <b className="text-white">{fmt(w.assigned)}</b></span>
            <span className="text-xs text-slate-400">Given to doctors <b className="text-purple-300">{fmt(w.distributed)}</b></span>
            {w.returned > 0 && <span className="text-xs text-slate-400">Returned <b className="text-amber-300">{fmt(w.returned)}</b></span>}
            <span className="text-xs text-slate-400">Remaining <b className="text-emerald-300">{fmt(w.remaining)}</b></span>
            <span className="text-slate-500 text-xs">{openId === w.worker_id ? '▲' : '▼'}</span>
          </button>
          {openId === w.worker_id && (
            <div className="px-4 pb-3 overflow-x-auto">
              {!w.items.length ? <p className="text-slate-500 text-sm">No samples given to this MR yet.</p> : (
                <table className="w-full text-sm">
                  <thead className="text-slate-400 text-xs"><tr><th className="text-left py-1">Sample</th><th className="text-right">Received</th><th className="text-right">Given</th><th className="text-right">Returned</th><th className="text-right">Correction</th><th className="text-right">Remaining</th></tr></thead>
                  <tbody>{w.items.map((i) => (
                    <tr key={i.drug_id} className="border-t border-slate-700/50">
                      <td className="py-1.5 text-white">{i.name}</td><td className="text-right text-slate-300">{fmt(i.assigned)}</td><td className="text-right text-purple-300">{fmt(i.distributed)}</td>
                      <td className="text-right text-amber-300">{fmt(i.returned)}</td><td className="text-right text-slate-400">{i.adjusted ? fmt(i.adjusted) : '—'}</td>
                      <td className="text-right font-semibold text-emerald-300">{fmt(i.remaining)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function EntriesTab({ samples, workers, reloadAll }) {
  const [filt, setFilt] = useState({ worker_id: '', drug_id: '', type: '', date_from: '', date_to: '' });
  const [rows, setRows] = useState(null);
  const load = useCallback(async () => {
    try { const r = await api.get('/sample-stock/transactions', { params: filt }); setRows(r.data); } catch (e) { toast.error(errMsg(e)); setRows([]); }
  }, [filt]);
  useEffect(() => { load(); }, [load]);
  const undo = async (t) => {
    if (!window.confirm(`Remove this entry (${TYPE_LABEL[t.txn_type][0]}: ${t.drug_name} × ${t.qty})?`)) return;
    try { await api.delete(`/sample-stock/transactions/${t.id}`); toast.success('Entry removed'); load(); reloadAll(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-3">
        <select className={`${inputCls} !w-auto`} value={filt.worker_id} onChange={(e) => setFilt((p) => ({ ...p, worker_id: e.target.value }))}>
          <option value="">Everyone</option><option value="company">Company stock only</option>
          {workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <select className={`${inputCls} !w-auto`} value={filt.drug_id} onChange={(e) => setFilt((p) => ({ ...p, drug_id: e.target.value }))}>
          <option value="">All samples</option>{samples.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className={`${inputCls} !w-auto`} value={filt.type} onChange={(e) => setFilt((p) => ({ ...p, type: e.target.value }))}>
          <option value="">All entries</option>{Object.entries(TYPE_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <input className={`${inputCls} !w-auto`} type="date" value={filt.date_from} onChange={(e) => setFilt((p) => ({ ...p, date_from: e.target.value }))} />
        <input className={`${inputCls} !w-auto`} type="date" value={filt.date_to} onChange={(e) => setFilt((p) => ({ ...p, date_to: e.target.value }))} />
      </div>
      {!rows ? <Spinner /> : !rows.length ? <p className="text-slate-500 text-sm">No entries.</p> : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              <th className="text-left p-2.5">Date</th><th className="text-left p-2.5">Entry</th><th className="text-left p-2.5">Sample</th><th className="text-right p-2.5">Qty</th>
              <th className="text-left p-2.5">MR</th><th className="text-left p-2.5">Doctor / note</th><th className="p-2.5" />
            </tr></thead>
            <tbody>{rows.map((t) => (
              <tr key={t.id} className="border-b border-slate-700/50">
                <td className="p-2.5 text-slate-300 whitespace-nowrap">{t.txn_date}</td>
                <td className="p-2.5"><span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${TYPE_LABEL[t.txn_type][1]}`}>{TYPE_LABEL[t.txn_type][0]}</span></td>
                <td className="p-2.5 text-white">{t.drug_name}</td>
                <td className="p-2.5 text-right text-white font-semibold">{fmt(t.qty)}</td>
                <td className="p-2.5 text-slate-300">{t.worker_name || <span className="text-slate-500">Company</span>}</td>
                <td className="p-2.5 text-slate-400">{t.doctor_name || t.note || ''}{t.created_by_name ? <span className="text-slate-600 text-xs"> · by {t.created_by_name}</span> : null}</td>
                <td className="p-2.5 text-right">{t.txn_type !== 'distribute' && <button className="text-red-400 hover:text-red-300 text-xs" onClick={() => undo(t)}>Undo</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

function ReportFilters({ filt, setFilt, workers, samples, doctors }) {
  const set = (k) => (e) => setFilt((p) => ({ ...p, [k]: e.target.value }));
  return (
    <div className="flex flex-wrap gap-2 mb-3 items-end">
      <div><label className={label}>From</label><input className={`${inputCls} !w-auto`} type="date" value={filt.date_from} onChange={set('date_from')} /></div>
      <div><label className={label}>To</label><input className={`${inputCls} !w-auto`} type="date" value={filt.date_to} onChange={set('date_to')} /></div>
      <div><label className={label}>MR</label>
        <select className={`${inputCls} !w-auto`} value={filt.worker_id} onChange={set('worker_id')}><option value="">All MRs</option>{workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
      {doctors && <div><label className={label}>Doctor</label>
        <select className={`${inputCls} !w-auto max-w-[14rem]`} value={filt.doctor_id} onChange={set('doctor_id')}><option value="">All doctors</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.name}{d.city ? ` (${d.city})` : ''}</option>)}</select></div>}
      {samples && <div><label className={label}>Sample</label>
        <select className={`${inputCls} !w-auto`} value={filt.drug_id} onChange={set('drug_id')}><option value="">All samples</option>{samples.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>}
    </div>
  );
}

function DistributionTab({ samples, workers }) {
  const [filt, setFilt] = useState({ date_from: monthStart(), date_to: today(), worker_id: '', doctor_id: '', drug_id: '' });
  const [doctors, setDoctors] = useState([]);
  const [rows, setRows] = useState(null);
  useEffect(() => { api.get('/doctors').then((r) => setDoctors(r.data)).catch(() => setDoctors([])); }, []);
  useEffect(() => {
    setRows(null);
    api.get('/sample-stock/report/distribution', { params: filt }).then((r) => setRows(r.data)).catch((e) => { toast.error(errMsg(e)); setRows([]); });
  }, [filt]);
  const total = (rows || []).reduce((a, r) => a + r.qty, 0);
  const exportCsv = () => downloadCsv(`sample-distribution-${filt.date_from}-to-${filt.date_to}.csv`,
    ['MR Name', 'MR Code', 'Doctor Name', 'Doctor City', 'Visit Date', 'Sample Name', 'Quantity Given', 'Sample Assigned to MR', 'Sample Distributed by MR', 'Sample Remaining with MR', 'Total Samples Assigned to MR', 'Total Samples Distributed', 'Remaining Samples with MR'],
    rows.map((r) => [r.mr_name, r.mr_code, r.doctor_name, r.doctor_city, r.visit_date, r.sample_name, r.qty, r.item_assigned, r.item_distributed, r.item_remaining, r.mr_assigned, r.mr_distributed, r.mr_remaining]));
  return (
    <>
      <div className="flex flex-wrap justify-between items-start gap-2">
        <ReportFilters filt={filt} setFilt={setFilt} workers={workers} samples={samples} doctors={doctors} />
        <button className={btn.ghost} disabled={!rows?.length} onClick={exportCsv}>Export CSV</button>
      </div>
      <p className="text-slate-500 text-xs mb-2">“Assigned / distributed / remaining” columns are the MR's stock totals to date. {rows ? `${rows.length} row(s), ${fmt(total)} samples given in this period.` : ''}</p>
      {!rows ? <Spinner /> : !rows.length ? <p className="text-slate-500 text-sm">No samples given in this period.</p> : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              <th className="text-left p-2.5">MR</th><th className="text-left p-2.5">Doctor</th><th className="text-left p-2.5">Visit date</th><th className="text-left p-2.5">Sample</th>
              <th className="text-right p-2.5">Qty given</th><th className="text-right p-2.5">MR assigned</th><th className="text-right p-2.5">MR distributed</th><th className="text-right p-2.5">MR remaining</th>
            </tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-700/50">
                <td className="p-2.5 text-white">{r.mr_name}</td>
                <td className="p-2.5 text-slate-300">{r.doctor_name}{r.doctor_city ? <span className="text-slate-500 text-xs"> · {r.doctor_city}</span> : null}</td>
                <td className="p-2.5 text-slate-300 whitespace-nowrap">{r.visit_date}</td>
                <td className="p-2.5 text-white">{r.sample_name}</td>
                <td className="p-2.5 text-right font-semibold text-purple-300">{fmt(r.qty)}</td>
                <td className="p-2.5 text-right text-slate-300" title={`This sample: ${r.item_assigned}`}>{fmt(r.mr_assigned)}</td>
                <td className="p-2.5 text-right text-slate-300" title={`This sample: ${r.item_distributed}`}>{fmt(r.mr_distributed)}</td>
                <td className="p-2.5 text-right text-emerald-300" title={`This sample: ${r.item_remaining}`}>{fmt(r.mr_remaining)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

function SummaryTab({ workers }) {
  const [filt, setFilt] = useState({ date_from: monthStart(), date_to: today(), worker_id: '' });
  const [rows, setRows] = useState(null);
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    setRows(null);
    api.get('/sample-stock/report/summary', { params: filt }).then((r) => setRows(r.data)).catch((e) => { toast.error(errMsg(e)); setRows([]); });
  }, [filt]);
  const exportCsv = () => {
    const out = [];
    rows.forEach((w) => {
      if (!w.doctors.length) out.push([w.name, w.code, w.assigned, w.distributed, w.remaining, w.period_distributed, '', '', '', '']);
      w.doctors.forEach((d) => out.push([w.name, w.code, w.assigned, w.distributed, w.remaining, w.period_distributed, d.doctor_name, d.city, d.qty, d.items.map((i) => `${i.name} × ${i.qty}`).join('; ')]));
    });
    downloadCsv(`mr-sample-summary-${filt.date_from}-to-${filt.date_to}.csv`,
      ['MR Name', 'MR Code', 'Total Assigned', 'Total Distributed', 'Remaining', 'Distributed in Period', 'Doctor', 'Doctor City', 'Qty to Doctor (Period)', 'Samples'], out);
  };
  return (
    <>
      <div className="flex flex-wrap justify-between items-start gap-2">
        <ReportFilters filt={filt} setFilt={setFilt} workers={workers} />
        <button className={btn.ghost} disabled={!rows?.length} onClick={exportCsv}>Export CSV</button>
      </div>
      <p className="text-slate-500 text-xs mb-2">Assigned / distributed / remaining are totals to date; doctor-wise detail is for the chosen period.</p>
      {!rows ? <Spinner /> : !rows.length ? <p className="text-slate-500 text-sm">No salesmen.</p> : (
        <div className="space-y-2">
          {rows.map((w) => (
            <div key={w.worker_id} className={card}>
              <button className="w-full text-left px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-1" onClick={() => setOpenId(openId === w.worker_id ? null : w.worker_id)}>
                <span className="text-white font-semibold flex-1 min-w-[10rem]">{w.name} <span className="text-slate-500 text-xs font-normal">{w.code}</span></span>
                <span className="text-xs text-slate-400">Assigned <b className="text-white">{fmt(w.assigned)}</b></span>
                <span className="text-xs text-slate-400">Distributed <b className="text-purple-300">{fmt(w.distributed)}</b></span>
                <span className="text-xs text-slate-400">Remaining <b className="text-emerald-300">{fmt(w.remaining)}</b></span>
                <span className="text-xs text-slate-400">In period <b className="text-white">{fmt(w.period_distributed)}</b> to {w.doctors.length} doctor(s)</span>
                <span className="text-slate-500 text-xs">{openId === w.worker_id ? '▲' : '▼'}</span>
              </button>
              {openId === w.worker_id && (
                <div className="px-4 pb-3 overflow-x-auto">
                  {!w.doctors.length ? <p className="text-slate-500 text-sm">No samples given to doctors in this period.</p> : (
                    <table className="w-full text-sm">
                      <thead className="text-slate-400 text-xs"><tr><th className="text-left py-1">Doctor</th><th className="text-left">City</th><th className="text-left">Samples</th><th className="text-right">Visits</th><th className="text-right">Total qty</th></tr></thead>
                      <tbody>{w.doctors.map((d) => (
                        <tr key={d.doctor_id} className="border-t border-slate-700/50">
                          <td className="py-1.5 text-white">{d.doctor_name}</td><td className="text-slate-400">{d.city || ''}</td>
                          <td className="text-slate-300">{d.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</td>
                          <td className="text-right text-slate-300">{d.visits}</td><td className="text-right font-semibold text-purple-300">{fmt(d.qty)}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function SampleStockPage() {
  const [tab, setTab] = useState('stock');
  const [samples, setSamples] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [mrStock, setMrStock] = useState([]);
  const [form, setForm] = useState(null);

  const reloadAll = useCallback(async () => {
    try {
      const [s, m] = await Promise.all([api.get('/sample-stock/items'), api.get('/sample-stock/mr')]);
      setSamples(s.data); setMrStock(m.data);
    } catch (e) { toast.error(errMsg(e)); setSamples([]); }
  }, []);
  useEffect(() => {
    reloadAll();
    api.get('/workers', { params: { role: 'field_worker' } }).then((r) => setWorkers(r.data.filter((w) => w.is_active))).catch(() => setWorkers([]));
  }, [reloadAll]);
  const sampleList = useMemo(() => samples || [], [samples]);

  return (
    <div className="max-w-6xl">
      <PageTitle title="Sample Stock" subtitle="Free samples: add company stock, give samples to MRs, and see what each MR gave to which doctor. MR stock goes down automatically when they record samples on a doctor visit." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {!samples ? <Spinner /> : (
        <>
          {tab === 'stock' && <StockTab samples={sampleList} open={setForm} />}
          {tab === 'mr' && <MrTab mrStock={mrStock} />}
          {tab === 'entries' && <EntriesTab samples={sampleList} workers={workers} reloadAll={reloadAll} />}
          {tab === 'report' && <DistributionTab samples={sampleList} workers={workers} />}
          {tab === 'summary' && <SummaryTab workers={workers} />}
        </>
      )}
      {form && <StockForm mode={form} samples={sampleList} workers={workers} mrStock={mrStock} onClose={() => setForm(null)} onDone={reloadAll} />}
    </div>
  );
}
