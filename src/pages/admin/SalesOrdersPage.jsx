import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { ORDER_STATUS, customerType, downloadCsv, fmtDate, localYmd, money } from '../../utils/fieldForce';
import { downloadPdf, companyInfo } from '../../utils/exporters';

export const selectCls = 'bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-500';
export const inputCls = 'w-full bg-slate-900 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500';
export const Spinner = () => <div className="flex justify-center py-10"><div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
export const useFieldPeople = () => {
  const [people, setPeople] = useState([]);
  useEffect(() => {
    api.get('/workers').then((r) => setPeople(r.data.filter((w) => w.role === 'field_worker' || w.role === 'manager'))).catch(() => {});
  }, []);
  return people;
};
export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`bg-slate-800 border border-slate-700 rounded-2xl w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] overflow-auto`} onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-slate-800 border-b border-slate-700 px-5 py-3 flex items-center justify-between z-10">
          <h2 className="text-white font-semibold">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl leading-none">×</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

const STATUSES = ['', 'pending', 'changes_requested', 'approved', 'dispatched', 'delivered', 'rejected', 'cancelled'];

export default function SalesOrdersPage() {
  const people = useFieldPeople();
  const [f, setF] = useState({ status: 'pending', worker_id: '', from: '', to: '' });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/sales-orders', { params: Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });
      setRows(r.data);
    } catch (err) { toast.error(err.response?.data?.message || 'Load failed'); }
    setLoading(false);
  }, [f]);
  useEffect(() => { load(); }, [load]);
  const close = useCallback(() => setOpenId(null), []);

  const total = rows.reduce((a, o) => a + Number(o.total), 0);
  const exportCsv = () => downloadCsv('sales-orders.csv',
    ['Order no', 'Date', 'Status', 'Salesman', 'Customer', 'Type', 'City', 'Stockist', 'Qty', 'Subtotal', 'Discount %', 'Total', 'Invoice', 'Note'],
    rows.map((o) => [o.order_no, o.order_date, ORDER_STATUS[o.status]?.label, o.worker_name, o.customer_name || '', o.customer_name ? customerType(o.customer_type).label : '',
      o.customer_city || o.stockist_city || '', o.stockist_name || '', o.total_qty, o.subtotal, o.discount_pct, o.total, o.invoice_no || '', o.notes || '']));

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Sales Orders</h1>
      <p className="text-slate-400 text-sm mb-4">Orders booked by salesmen from the field app. Managers approve their team's orders; the admin can approve any, then invoice and dispatch.</p>
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        <select className={selectCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          {STATUSES.map((s) => <option key={s} value={s}>{s ? ORDER_STATUS[s].label : 'All statuses'}</option>)}
        </select>
        <select className={selectCls} value={f.worker_id} onChange={(e) => setF({ ...f, worker_id: e.target.value })}>
          <option value="">All salesmen</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input type="date" className={selectCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input type="date" className={selectCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        <button onClick={exportCsv} disabled={!rows.length} className="ml-auto px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
      </div>
      <div className="text-slate-400 text-sm mb-2">{rows.length} orders · {money(total)}</div>
      {loading ? <Spinner /> : (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              <th className="text-left p-3">Order</th><th className="text-left p-3">Buyer</th><th className="text-left p-3">Salesman</th>
              <th className="text-right p-3">Total</th><th className="text-left p-3">Status</th>
            </tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} onClick={() => setOpenId(o.id)} className="border-b border-slate-700/60 hover:bg-slate-700/30 cursor-pointer">
                  <td className="p-3"><div className="text-white">{o.order_no}</div><div className="text-slate-500 text-xs">{fmtDate(o.order_date)}</div></td>
                  <td className="p-3"><div className="text-white">{o.customer_name ? `${customerType(o.customer_type).icon} ${o.customer_name}` : `🏬 ${o.stockist_name}`}</div>
                    <div className="text-slate-500 text-xs">{o.customer_city || o.stockist_city || ''}{o.customer_name && o.stockist_name ? ` · via ${o.stockist_name}` : ''}</div></td>
                  <td className="p-3 text-slate-300">{o.worker_name}</td>
                  <td className="p-3 text-right text-white">{money(o.total)}</td>
                  <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${ORDER_STATUS[o.status].dark}`}>{ORDER_STATUS[o.status].label}</span>
                    {o.invoice_no && <div className="text-slate-500 text-xs mt-0.5">Inv {o.invoice_no}</div>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={5} className="p-6 text-center text-slate-500">No orders</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {openId && <AdminOrderDetail id={openId} onClose={close} onChanged={load} />}
    </div>
  );
}

async function orderPdf(o) {
  const c = await companyInfo();
  await downloadPdf({
    ...c, filename: `order-${o.order_no}.pdf`, title: `Sales order ${o.order_no}`, subtitle: `${fmtDate(o.order_date)} · ${ORDER_STATUS[o.status].label}`,
    info: [['Buyer', o.customer_name || o.stockist_name], ['Supply via', o.stockist_name || '-'], ['Salesman', o.worker_name], ['Price list', o.price_type.toUpperCase()]],
    header: ['#', 'Product', 'Qty', 'Free', 'Rate', 'Amount'],
    rows: o.items.map((i, n) => [n + 1, i.name, i.qty, i.free_qty || '', money(i.rate), money(i.amount)]),
    foot: [['', '', '', '', 'Subtotal', money(o.subtotal)], ...(Number(o.discount_pct) ? [['', '', '', '', `Discount ${Number(o.discount_pct)}%`, `-${money(o.subtotal - o.total)}`]] : []),
      ['', '', '', '', 'Total', money(o.total)]],
    columnStyles: { 0: { cellWidth: 10 }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    note: o.notes || '',
  });
}

function AdminOrderDetail({ id, onClose, onChanged }) {
  const [o, setO] = useState(null);
  const [note, setNote] = useState('');
  const [inv, setInv] = useState(null); // invoice form
  const [busy, setBusy] = useState(false);
  const [stockists, setStockists] = useState([]);
  useEffect(() => { if (inv && !stockists.length) api.get('/stockists').then((r) => setStockists(r.data)).catch(() => {}); }, [inv, stockists.length]);

  const load = useCallback(() => {
    api.get(`/sales-orders/${id}`).then((r) => setO(r.data)).catch(() => { toast.error('Order not found'); onClose(); });
  }, [id, onClose]);
  useEffect(() => { load(); }, [load]);

  const act = async (status) => {
    if (['rejected', 'changes_requested'].includes(status) && !note.trim()) return toast.error('Write a reason in the note');
    if (status === 'cancelled' && !window.confirm('Cancel this order?')) return;
    setBusy(true);
    try {
      const r = await api.put(`/sales-orders/${id}/status`, { status, note });
      toast.success(r.data.message); setNote(''); onChanged(); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    setBusy(false);
  };
  const createInvoice = async () => {
    if (!inv.invoice_no.trim()) return toast.error('Enter the invoice number');
    setBusy(true);
    try {
      const r = await api.post(`/sales-orders/${id}/invoice`, inv);
      toast.success(`${r.data.message} (${money(r.data.total)})`); setInv(null); onChanged(); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    setBusy(false);
  };

  return (
    <Modal title={o ? `${o.order_no} · ${ORDER_STATUS[o.status].label}` : 'Order'} onClose={onClose} wide>
      {!o ? <Spinner /> : (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <div><div className="text-slate-500 text-xs">Buyer</div><div className="text-white">{o.customer_name || o.stockist_name}</div>
              <div className="text-slate-400 text-xs">{o.customer_city || o.stockist_city || ''}{o.customer_phone ? ` · ${o.customer_phone}` : ''}</div></div>
            <div><div className="text-slate-500 text-xs">Supply via</div><div className="text-white">{o.stockist_name || '—'}</div></div>
            <div><div className="text-slate-500 text-xs">Salesman · date</div><div className="text-white">{o.worker_name}</div><div className="text-slate-400 text-xs">{fmtDate(o.order_date)}</div></div>
          </div>
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs"><tr className="border-b border-slate-700"><th className="text-left py-2">Product</th><th className="text-right">Qty</th><th className="text-right">Free</th><th className="text-right">Rate ({o.price_type.toUpperCase()})</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {o.items.map((i) => (
                <tr key={i.id} className="border-b border-slate-700/50"><td className="py-2 text-white">{i.name}</td><td className="text-right text-slate-300">{i.qty}</td>
                  <td className="text-right text-slate-300">{i.free_qty || ''}</td><td className="text-right text-slate-300">{money(i.rate)}</td><td className="text-right text-white">{money(i.amount)}</td></tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={4} className="text-right text-slate-400 py-1">Subtotal</td><td className="text-right text-white">{money(o.subtotal)}</td></tr>
              {Number(o.discount_pct) > 0 && <tr><td colSpan={4} className="text-right text-slate-400">Discount {Number(o.discount_pct)}%</td><td className="text-right text-white">−{money(o.subtotal - o.total)}</td></tr>}
              <tr><td colSpan={4} className="text-right text-white font-semibold py-1">Total</td><td className="text-right text-white font-bold">{money(o.total)}</td></tr>
            </tfoot>
          </table>
          {o.notes && <div className="text-slate-300 text-sm">📝 {o.notes}</div>}
          {o.invoice_no && <div className="text-slate-300 text-sm">🧾 Invoice {o.invoice_no}</div>}
          <button onClick={() => orderPdf(o).catch(() => toast.error('PDF failed'))} className="px-3 py-1.5 rounded-lg text-sm bg-slate-700 text-white">⬇ PDF</button>
          <div>
            <div className="text-slate-400 text-xs mb-1">History</div>
            {o.events.map((e) => (
              <div key={e.id} className="text-xs text-slate-300 py-0.5">
                <span className="text-slate-500">{new Date(e.created_at).toLocaleString('en-IN')}</span> · {ORDER_STATUS[e.status]?.label || e.status} · {e.user_name}{e.note ? ` — ${e.note}` : ''}
              </div>
            ))}
          </div>

          {o.status === 'pending' && (
            <div className="flex flex-wrap gap-2 items-center">
              <input className={`${inputCls} flex-1 min-w-[200px]`} placeholder="Note (needed to reject or ask for changes)" value={note} onChange={(e) => setNote(e.target.value)} />
              <button disabled={busy} onClick={() => act('approved')} className="bg-emerald-600 text-white text-sm px-4 py-2 rounded-lg">Approve</button>
              <button disabled={busy} onClick={() => act('changes_requested')} className="bg-orange-600 text-white text-sm px-4 py-2 rounded-lg">Ask changes</button>
              <button disabled={busy} onClick={() => act('rejected')} className="bg-red-600 text-white text-sm px-4 py-2 rounded-lg">Reject</button>
            </div>
          )}
          {o.status === 'approved' && !inv && (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setInv({ invoice_no: '', invoice_date: localYmd(), due_date: '', tax_amount: '' })} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg">🧾 Create invoice & dispatch</button>
              <button disabled={busy} onClick={() => act('dispatched')} className="bg-indigo-600 text-white text-sm px-4 py-2 rounded-lg">Mark dispatched (no invoice)</button>
            </div>
          )}
          {o.status === 'dispatched' && <button disabled={busy} onClick={() => act('delivered')} className="bg-emerald-600 text-white text-sm px-4 py-2 rounded-lg">Mark delivered</button>}
          {['pending', 'changes_requested', 'approved'].includes(o.status) && (
            <button disabled={busy} onClick={() => act('cancelled')} className="text-red-300 text-sm ml-1">Cancel order</button>
          )}
          {inv && (
            <div className="bg-slate-900/60 border border-slate-700 rounded-xl p-4 space-y-3">
              <div className="text-white text-sm font-medium">Primary invoice for this order</div>
              {!o.stockist_id && (
                <div><label className="text-slate-400 text-xs">Billed to stockist * (the order has none)</label>
                  <select className={inputCls} value={inv.stockist_id || ''} onChange={(e) => setInv({ ...inv, stockist_id: e.target.value })}>
                    <option value="">— choose —</option>
                    {stockists.map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` · ${s.city}` : ''}</option>)}
                  </select></div>
              )}
              <div className="grid sm:grid-cols-4 gap-3">
                <div><label className="text-slate-400 text-xs">Invoice no *</label><input className={inputCls} value={inv.invoice_no} onChange={(e) => setInv({ ...inv, invoice_no: e.target.value })} /></div>
                <div><label className="text-slate-400 text-xs">Invoice date</label><input type="date" className={inputCls} value={inv.invoice_date} onChange={(e) => setInv({ ...inv, invoice_date: e.target.value })} /></div>
                <div><label className="text-slate-400 text-xs">Due date</label><input type="date" className={inputCls} value={inv.due_date} onChange={(e) => setInv({ ...inv, due_date: e.target.value })} /></div>
                <div><label className="text-slate-400 text-xs">Tax amount (₹)</label><input className={inputCls} value={inv.tax_amount} onChange={(e) => setInv({ ...inv, tax_amount: e.target.value.replace(/[^\d.]/g, '') })} /></div>
              </div>
              <div className="text-slate-400 text-xs">Products, quantities and rates (after the order's discount) are copied from the order.</div>
              <div className="flex gap-2">
                <button disabled={busy || !(o.stockist_id || inv.stockist_id)} onClick={createInvoice} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-40">Save invoice</button>
                <button onClick={() => setInv(null)} className="text-slate-300 text-sm px-3">Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
