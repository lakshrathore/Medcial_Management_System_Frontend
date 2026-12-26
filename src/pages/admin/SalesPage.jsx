import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { CLAIM_STATUS, downloadCsv, fmtDate, localYmd, money, monthLabel, thisMonth } from '../../utils/fieldForce';
import { StatementForm } from '../field/FieldStockPage';
import { downloadPdf, companyInfo } from '../../utils/exporters';
import { selectCls, inputCls, Spinner, Modal, useFieldPeople } from './SalesOrdersPage';

const TABS = [['invoices', 'Primary invoices'], ['statements', 'Stock statements'], ['primary', 'Primary sales report'], ['secondary', 'Secondary sales report']];
const yearStart = () => `${localYmd().slice(0, 4)}-01-01`;

export default function SalesPage() {
  const [tab, setTab] = useState('invoices');
  const [stockists, setStockists] = useState([]);
  useEffect(() => { api.get('/stockists').then((r) => setStockists(r.data)).catch(() => {}); }, []);
  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Primary & Secondary Sales</h1>
      <p className="text-slate-400 text-sm mb-4">
        <b className="text-slate-300">Primary</b> = company invoices to stockists. <b className="text-slate-300">Secondary</b> = what stockists sold onwards, from their monthly stock statements.
        The two are reported separately and never added together. Import old invoices from <Link to="/admin/import" className="text-blue-300">Import Data → Primary sales</Link>.
      </p>
      <div className="flex flex-wrap gap-2 mb-4">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-2 rounded-xl text-sm ${tab === k ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>{l}</button>
        ))}
      </div>
      {tab === 'invoices' && <Invoices stockists={stockists} />}
      {tab === 'statements' && <Statements stockists={stockists} />}
      {tab === 'primary' && <PrimaryReport />}
      {tab === 'secondary' && <SecondaryReport />}
    </div>
  );
}

// ─── Primary invoices ────────────────────────────────────────────────────────
function Invoices({ stockists }) {
  const people = useFieldPeople();
  const [f, setF] = useState({ from: yearStart(), to: localYmd(), stockist_id: '', worker_id: '' });
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);

  const load = useCallback(async () => {
    setRows(null);
    try { setRows((await api.get('/sales-invoices', { params: Object.fromEntries(Object.entries(f).filter(([, v]) => v)) })).data); } catch (err) { toast.error(err.response?.data?.message || 'Load failed'); }
  }, [f]);
  useEffect(() => { load(); }, [load]);

  const openEdit = async (v) => {
    try { setEditing((await api.get(`/sales-invoices/${v.id}`)).data); } catch { toast.error('Load failed'); }
  };
  const openView = async (v) => {
    try { setViewing((await api.get(`/sales-invoices/${v.id}`)).data); } catch { toast.error('Load failed'); }
  };
  const del = async (v) => {
    if (!window.confirm(`Delete invoice ${v.invoice_no}?`)) return;
    try { await api.delete(`/sales-invoices/${v.id}`); toast.success('Deleted'); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const exportCsv = () => downloadCsv('primary-invoices.csv', ['Invoice', 'Date', 'Due', 'Stockist', 'Salesman', 'Total', 'Received', 'Pending', 'Balance'],
    rows.map((v) => [v.invoice_no, v.invoice_date, v.due_date || '', v.stockist_name, v.worker_name || '', v.total, v.received, v.pending, v.balance]));

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <input type="date" className={selectCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input type="date" className={selectCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        <select className={selectCls} value={f.stockist_id} onChange={(e) => setF({ ...f, stockist_id: e.target.value })}>
          <option value="">All stockists</option>{stockists.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className={selectCls} value={f.worker_id} onChange={(e) => setF({ ...f, worker_id: e.target.value })}>
          <option value="">All salesmen</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <div className="ml-auto flex gap-2">
          <button onClick={exportCsv} disabled={!rows?.length} className="px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
          <button onClick={() => setEditing({})} className="px-4 py-2 rounded-xl text-sm bg-blue-600 text-white">+ New invoice</button>
        </div>
      </div>
      {!rows ? <Spinner /> : (
        <>
          <div className="text-slate-400 text-sm mb-2">{rows.length} invoices · {money(rows.reduce((a, v) => a + v.total, 0))} · balance {money(rows.reduce((a, v) => a + v.balance, 0))}</div>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
                <th className="text-left p-3">Invoice</th><th className="text-left p-3">Stockist</th><th className="text-left p-3">Salesman</th>
                <th className="text-right p-3">Total</th><th className="text-right p-3">Balance</th><th className="p-3" />
              </tr></thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.id} className="border-b border-slate-700/60">
                    <td className="p-3"><button onClick={() => openView(v)} className="text-white hover:text-blue-300">{v.invoice_no}</button>
                      <div className="text-slate-500 text-xs">{fmtDate(v.invoice_date)}{v.due_date ? ` · due ${fmtDate(v.due_date)}` : ''}</div></td>
                    <td className="p-3 text-white">{v.stockist_name}</td>
                    <td className="p-3 text-slate-300">{v.worker_name || '—'}</td>
                    <td className="p-3 text-right text-white">{money(v.total)}</td>
                    <td className={`p-3 text-right ${v.balance > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>{v.balance > 0 ? money(v.balance) : 'Paid'}</td>
                    <td className="p-3 text-right whitespace-nowrap space-x-3 text-xs">
                      <button onClick={() => openEdit(v)} className="text-blue-300">Edit</button>
                      <button onClick={() => del(v)} className="text-red-300">Delete</button>
                    </td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No invoices in this period</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
      {editing && <InvoiceForm initial={editing} stockists={stockists} people={people} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {viewing && (
        <Modal title={`Invoice ${viewing.invoice_no}`} onClose={() => setViewing(null)} wide>
          <div className="text-slate-300 text-sm mb-3">{viewing.stockist_name} · {fmtDate(viewing.invoice_date)}{viewing.worker_name ? ` · ${viewing.worker_name}` : ''}{viewing.sales_order_id ? ' · from a sales order' : ''}</div>
          <table className="w-full text-sm mb-3">
            <thead className="text-slate-400 text-xs"><tr className="border-b border-slate-700"><th className="text-left py-2">Product</th><th className="text-right">Qty</th><th className="text-right">Free</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
            <tbody>{viewing.items.map((i) => (
              <tr key={i.id} className="border-b border-slate-700/50"><td className="py-1.5 text-white">{i.name}</td><td className="text-right text-slate-300">{i.qty}</td><td className="text-right text-slate-300">{i.free_qty || ''}</td>
                <td className="text-right text-slate-300">{money(i.rate)}</td><td className="text-right text-white">{money(i.amount)}</td></tr>
            ))}</tbody>
            <tfoot>
              <tr><td colSpan={4} className="text-right text-slate-400 py-1">Subtotal</td><td className="text-right text-white">{money(viewing.subtotal)}</td></tr>
              <tr><td colSpan={4} className="text-right text-slate-400">Tax</td><td className="text-right text-white">{money(viewing.tax_amount)}</td></tr>
              <tr><td colSpan={4} className="text-right text-white font-semibold py-1">Total</td><td className="text-right text-white font-bold">{money(viewing.total)}</td></tr>
            </tfoot>
          </table>
          <button onClick={() => invoicePdf(viewing).catch(() => toast.error('PDF failed'))} className="mb-3 px-3 py-2 rounded-lg text-sm bg-slate-700 text-white">⬇ PDF</button>
          <div className="text-slate-400 text-xs mb-1">Payments</div>
          {viewing.collections.length ? viewing.collections.map((c) => (
            <div key={c.id} className="text-sm text-slate-300">{fmtDate(c.collected_on)} · {money(c.amount)} · {c.mode}{c.reference_no ? ` #${c.reference_no}` : ''} · {CLAIM_STATUS[c.status].label}</div>
          )) : <div className="text-slate-500 text-sm">None yet · balance {money(viewing.balance)}</div>}
        </Modal>
      )}
    </>
  );
}

async function invoicePdf(v) {
  const c = await companyInfo();
  await downloadPdf({
    ...c, filename: `invoice-${v.invoice_no}.pdf`, title: `Invoice ${v.invoice_no}`, subtitle: `Date ${fmtDate(v.invoice_date)}`,
    info: [['Billed to', v.stockist_name], ['Salesman', v.worker_name || '-'], ['Invoice date', fmtDate(v.invoice_date)], ['Due date', v.due_date ? fmtDate(v.due_date) : '-']],
    header: ['#', 'Product', 'Qty', 'Free', 'Rate', 'Amount'],
    rows: v.items.map((i, n) => [n + 1, i.name, i.qty, i.free_qty || '', money(i.rate), money(i.amount)]),
    foot: [['', '', '', '', 'Subtotal', money(v.subtotal)], ['', '', '', '', 'Tax', money(v.tax_amount)], ['', '', '', '', 'Total', money(v.total)],
      ['', '', '', '', 'Received', money(v.received)], ['', '', '', '', 'Balance', money(v.balance)]],
    columnStyles: { 0: { cellWidth: 10 }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    note: v.notes || '',
  });
}

function InvoiceForm({ initial, stockists, people, onClose, onSaved }) {
  const editing = !!initial.id;
  const [drugs, setDrugs] = useState([]);
  const [h, setH] = useState({
    invoice_no: initial.invoice_no || '', invoice_date: initial.invoice_date || localYmd(), due_date: initial.due_date || '', stockist_id: initial.stockist_id || '',
    worker_id: initial.worker_id ?? '', tax_amount: initial.tax_amount ? String(Number(initial.tax_amount)) : '', notes: initial.notes || '',
  });
  const [lines, setLines] = useState(initial.items?.length ? initial.items.map((i) => ({ drug_id: i.drug_id, qty: String(i.qty || ''), free_qty: String(i.free_qty || ''), rate: String(Number(i.rate)) }))
    : [{ drug_id: '', qty: '', free_qty: '', rate: '' }]);
  const [saving, setSaving] = useState(false);
  useEffect(() => { api.get('/drugs').then((r) => setDrugs(r.data.filter((d) => !d.is_sample))).catch(() => {}); }, []);

  const setLine = (i, patch) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pick = (i, drugId) => {
    const d = drugs.find((x) => String(x.id) === String(drugId));
    setLine(i, { drug_id: drugId, rate: d?.pts ? String(Number(d.pts)) : lines[i].rate });
  };
  const sub = lines.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);
  const onStockist = (sid) => {
    const s = stockists.find((x) => String(x.id) === String(sid));
    setH({ ...h, stockist_id: sid, worker_id: h.worker_id || s?.worker_id || '' });
  };

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...h, worker_id: h.worker_id || null, items: lines.filter((l) => l.drug_id) };
      if (editing) await api.put(`/sales-invoices/${initial.id}`, body); else await api.post('/sales-invoices', body);
      toast.success('Invoice saved'); onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
    setSaving(false);
  };
  const clean = (v) => v.replace(/[^\d.]/g, '');

  return (
    <Modal title={editing ? `Edit invoice ${initial.invoice_no}` : 'New primary invoice'} onClose={onClose} wide>
      <div className="space-y-3">
        <div className="grid sm:grid-cols-3 gap-3">
          <div><label className="text-slate-400 text-xs">Invoice no *</label><input className={inputCls} value={h.invoice_no} onChange={(e) => setH({ ...h, invoice_no: e.target.value })} /></div>
          <div><label className="text-slate-400 text-xs">Invoice date *</label><input type="date" className={inputCls} value={h.invoice_date} onChange={(e) => setH({ ...h, invoice_date: e.target.value })} /></div>
          <div><label className="text-slate-400 text-xs">Due date</label><input type="date" className={inputCls} value={h.due_date} onChange={(e) => setH({ ...h, due_date: e.target.value })} /></div>
          <div><label className="text-slate-400 text-xs">Stockist *</label>
            <select className={inputCls} value={h.stockist_id} onChange={(e) => onStockist(e.target.value)}>
              <option value="">— choose —</option>{stockists.map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` · ${s.city}` : ''}</option>)}
            </select></div>
          <div><label className="text-slate-400 text-xs">Credit to salesman</label>
            <select className={inputCls} value={h.worker_id} onChange={(e) => setH({ ...h, worker_id: e.target.value })}>
              <option value="">— none —</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></div>
          <div><label className="text-slate-400 text-xs">Tax amount ₹</label><input className={inputCls} value={h.tax_amount} onChange={(e) => setH({ ...h, tax_amount: clean(e.target.value) })} /></div>
        </div>
        <table className="w-full text-sm">
          <thead className="text-slate-400 text-xs"><tr><th className="text-left py-1">Product</th><th className="w-20">Qty</th><th className="w-20">Free</th><th className="w-24">Rate</th><th className="w-24 text-right">Amount</th><th className="w-8" /></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td className="py-1 pr-2"><select className={inputCls} value={l.drug_id} onChange={(e) => pick(i, e.target.value)}>
                  <option value="">— product —</option>{drugs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select></td>
                <td className="px-1"><input className={inputCls} value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value.replace(/\D/g, '') })} /></td>
                <td className="px-1"><input className={inputCls} value={l.free_qty} onChange={(e) => setLine(i, { free_qty: e.target.value.replace(/\D/g, '') })} /></td>
                <td className="px-1"><input className={inputCls} value={l.rate} onChange={(e) => setLine(i, { rate: clean(e.target.value) })} /></td>
                <td className="text-right text-white">{money((Number(l.qty) || 0) * (Number(l.rate) || 0))}</td>
                <td className="text-right"><button onClick={() => setLines(lines.filter((_, j) => j !== i))} className="text-red-300 px-1">×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => setLines([...lines, { drug_id: '', qty: '', free_qty: '', rate: '' }])} className="text-blue-300 text-sm">+ Add product</button>
        <div className="text-right text-sm text-slate-300">Subtotal {money(sub)} + tax {money(h.tax_amount)} = <b className="text-white">{money(sub + (Number(h.tax_amount) || 0))}</b></div>
        <input className={inputCls} placeholder="Note" value={h.notes} onChange={(e) => setH({ ...h, notes: e.target.value })} />
        <div className="text-slate-500 text-xs">Rate fills in from the product's PTS; change it if the invoice used a different rate.</div>
        <button onClick={save} disabled={saving} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50">{saving ? 'Saving…' : 'Save invoice'}</button>
      </div>
    </Modal>
  );
}

// ─── Stock statements (secondary) ────────────────────────────────────────────
function Statements({ stockists }) {
  const [month, setMonth] = useState('');
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const load = useCallback(async () => {
    setRows(null);
    try { setRows((await api.get('/stock-statements', { params: { month: month || undefined } })).data); } catch { toast.error('Load failed'); }
  }, [month]);
  useEffect(() => { load(); }, [load]);
  const approve = async (s, undo) => {
    try { const r = await api.put(`/stock-statements/${s.id}/approve`, { undo }); toast.success(r.data.message); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <input type="month" className={selectCls} value={month} onChange={(e) => setMonth(e.target.value)} />
        {month && <button onClick={() => setMonth('')} className="text-slate-400 text-sm">All months</button>}
        <button onClick={() => setEditing({ stockist_id: '', month: thisMonth() })} className="ml-auto px-4 py-2 rounded-xl text-sm bg-blue-600 text-white">+ Enter statement</button>
      </div>
      {!rows ? <Spinner /> : (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              <th className="text-left p-3">Month</th><th className="text-left p-3">Stockist</th><th className="text-right p-3">Received</th><th className="text-right p-3">Sold</th>
              <th className="text-right p-3">Closing</th><th className="text-right p-3">Sale value</th><th className="text-left p-3">Status</th><th className="p-3" />
            </tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-b border-slate-700/60">
                  <td className="p-3 text-slate-300 whitespace-nowrap">{monthLabel(s.month)}</td>
                  <td className="p-3"><div className="text-white">{s.stockist_name}</div><div className="text-slate-500 text-xs">by {s.submitted_by_name || '—'}</div></td>
                  <td className="p-3 text-right text-slate-300">{s.received_qty}</td><td className="p-3 text-right text-slate-300">{s.sales_qty}</td>
                  <td className="p-3 text-right text-slate-300">{s.closing_qty}</td><td className="p-3 text-right text-white">{money(s.sales_value)}</td>
                  <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${CLAIM_STATUS[s.status].dark}`}>{CLAIM_STATUS[s.status].label}</span></td>
                  <td className="p-3 text-right whitespace-nowrap space-x-3 text-xs">
                    <button onClick={() => setEditing({ stockist_id: s.stockist_id, month: s.month })} className="text-blue-300">Open</button>
                    {s.status !== 'approved' ? <button onClick={() => approve(s, false)} className="text-emerald-300">Approve</button>
                      : <button onClick={() => approve(s, true)} className="text-slate-400">Unapprove</button>}
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={8} className="p-6 text-center text-slate-500">No statements</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {editing && <StatementForm admin initial={editing} stockists={stockists} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}

// ─── Reports ─────────────────────────────────────────────────────────────────
function PrimaryReport() {
  const [f, setF] = useState({ group: 'month', from: yearStart(), to: localYmd() });
  const [d, setD] = useState(null);
  useEffect(() => {
    setD(null);
    api.get('/sales-reports/primary', { params: f }).then((r) => setD(r.data)).catch((err) => toast.error(err.response?.data?.message || 'Load failed'));
  }, [f]);
  const exportCsv = () => downloadCsv(`primary-sales-${f.group}.csv`, [f.group, 'Invoices', 'Qty', 'Free', 'Amount (before tax)'], d.rows.map((r) => [r.label, r.invoices, r.qty, r.free_qty, r.amount]));
  const max = d ? Math.max(1, ...d.rows.map((r) => r.amount)) : 1;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <select className={selectCls} value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })}>
          <option value="month">By month</option><option value="stockist">By stockist</option><option value="product">By product</option><option value="salesman">By salesman</option>
        </select>
        <input type="date" className={selectCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input type="date" className={selectCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        <button onClick={exportCsv} disabled={!d?.rows.length} className="ml-auto px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
      </div>
      {!d ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {[['Invoices', d.totals.invoices], ['Before tax', money(d.totals.subtotal)], ['Tax', money(d.totals.tax)], ['Primary sales (with tax)', money(d.totals.total)]].map(([l, v]) => (
              <div key={l} className="bg-slate-800 border border-slate-700 rounded-xl p-3"><div className="text-slate-400 text-xs">{l}</div><div className="text-white text-lg font-bold">{v}</div></div>
            ))}
          </div>
          <ReportTable rows={d.rows} max={max} value={(r) => r.amount} cols={[['Invoices', 'invoices'], ['Qty', 'qty'], ['Free', 'free_qty']]} label={f.group} />
        </>
      )}
    </>
  );
}

function SecondaryReport() {
  const [f, setF] = useState({ group: 'month', from: `${localYmd().slice(0, 4)}-01`, to: thisMonth(), approved_only: '' });
  const [d, setD] = useState(null);
  useEffect(() => {
    setD(null);
    api.get('/sales-reports/secondary', { params: f }).then((r) => setD(r.data)).catch((err) => toast.error(err.response?.data?.message || 'Load failed'));
  }, [f]);
  const exportCsv = () => downloadCsv(`secondary-sales-${f.group}.csv`, [f.group, 'Statements', 'Opening', 'Received', 'Sold', 'Returned', 'Closing', 'Sale value (PTS)'],
    d.rows.map((r) => [r.label, r.statements, r.opening, r.received, r.sales_qty, r.returns_qty, r.closing, r.sales_value]));
  const max = d ? Math.max(1, ...d.rows.map((r) => r.sales_value)) : 1;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <select className={selectCls} value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })}>
          <option value="month">By month</option><option value="stockist">By stockist</option><option value="product">By product</option>
        </select>
        <input type="month" className={selectCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input type="month" className={selectCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        <label className="text-slate-300 text-sm flex items-center gap-2"><input type="checkbox" checked={f.approved_only === '1'} onChange={(e) => setF({ ...f, approved_only: e.target.checked ? '1' : '' })} /> Approved statements only</label>
        <button onClick={exportCsv} disabled={!d?.rows.length} className="ml-auto px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
      </div>
      {!d ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
            {[['Units sold by stockists', d.rows.reduce((a, r) => a + r.sales_qty, 0)], ['Secondary sales (PTS value)', money(d.rows.reduce((a, r) => a + r.sales_value, 0))],
              ['Closing stock (units)', f.group === 'month' && d.rows.length ? d.rows[d.rows.length - 1].closing : d.rows.reduce((a, r) => a + r.closing, 0)]].map(([l, v]) => (
              <div key={l} className="bg-slate-800 border border-slate-700 rounded-xl p-3"><div className="text-slate-400 text-xs">{l}</div><div className="text-white text-lg font-bold">{v}</div></div>
            ))}
          </div>
          <ReportTable rows={d.rows} max={max} value={(r) => r.sales_value}
            cols={[['Opening', 'opening'], ['Received', 'received'], ['Sold', 'sales_qty'], ['Returned', 'returns_qty'], ['Closing', 'closing']]} label={f.group} />
        </>
      )}
    </>
  );
}

function ReportTable({ rows, max, value, cols, label }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
          <th className="text-left p-3 capitalize">{label}</th>{cols.map(([l]) => <th key={l} className="text-right p-3">{l}</th>)}<th className="text-right p-3">Value</th><th className="p-3 w-40" />
        </tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-slate-700/60">
              <td className="p-3 text-white">{label === 'month' ? monthLabel(r.label) : r.label}</td>
              {cols.map(([l, k]) => <td key={l} className="p-3 text-right text-slate-300">{r[k]}</td>)}
              <td className="p-3 text-right text-white">{money(value(r))}</td>
              <td className="p-3"><div className="h-2 bg-slate-700 rounded-full overflow-hidden"><div className="h-full bg-blue-500" style={{ width: `${(value(r) / max) * 100}%` }} /></div></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={cols.length + 3} className="p-6 text-center text-slate-500">No data in this period</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
