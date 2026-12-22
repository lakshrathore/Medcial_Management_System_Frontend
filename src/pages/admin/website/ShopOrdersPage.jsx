import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import {
  btn, card, cms, errMsg, imgUrl, inputCls, Modal, PageTitle, Spinner, Tabs,
} from './ui';
import { DelhiveryHeaderButtons, DelhiveryPanel } from './DelhiveryPanel';

const STATUS = [['', 'All'], ['new', 'New'], ['confirmed', 'Confirmed'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
const PAY = [
  ['', 'Any payment'], ['paid', 'Paid online'], ['submitted', 'UPI screenshot to verify'], ['verified', 'UPI paid'], ['pending', 'Not paid'],
  ['failed', 'Online payment failed'], ['rejected', 'UPI rejected'], ['cod_pending', 'COD: to collect'], ['cod_collected', 'COD: collected'],
  ['partially_refunded', 'Partly refunded'], ['refunded', 'Refunded'],
];
const METHOD = { razorpay: '💳 Online', upi: '📱 UPI', cod: '💵 COD' };
const STATUS_BADGE = {
  new: 'bg-blue-500/20 text-blue-300', confirmed: 'bg-indigo-500/20 text-indigo-300', packed: 'bg-amber-500/20 text-amber-300',
  shipped: 'bg-cyan-500/20 text-cyan-300', delivered: 'bg-emerald-500/20 text-emerald-300', cancelled: 'bg-slate-700 text-slate-400',
};
const PAY_BADGE = {
  pending: ['bg-slate-600 text-slate-200', 'Not paid'], submitted: ['bg-amber-500/25 text-amber-300', '⏳ Screenshot to verify'],
  verified: ['bg-emerald-500/20 text-emerald-300', '✓ Paid'], rejected: ['bg-red-500/20 text-red-300', '✗ Payment rejected'],
  paid: ['bg-emerald-500/20 text-emerald-300', '✓ Paid online'], failed: ['bg-red-500/20 text-red-300', '✗ Payment failed'],
  partially_refunded: ['bg-purple-500/20 text-purple-300', '↩ Partly refunded'], refunded: ['bg-purple-500/20 text-purple-300', '↩ Refunded'],
  cod_pending: ['bg-slate-600 text-slate-200', '💵 COD: to collect'], cod_collected: ['bg-emerald-500/20 text-emerald-300', '✓ Cash collected'],
};
const payBadge = (s) => PAY_BADGE[s] || ['bg-slate-600 text-slate-200', s];
const rs = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');

const waCustomer = (o, text) => {
  let digits = String(o.phone).replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
};
const STATUS_TEXT = {
  new: 'we have received your order', confirmed: 'your order is confirmed', packed: 'your order is packed',
  shipped: 'your order has been shipped', delivered: 'your order has been delivered', cancelled: 'your order has been cancelled',
};

function Badge({ cls, children }) { return <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${cls}`}>{children}</span>; }

// The screenshot is a private ImageKit file: the server returns links that work for 5 minutes only.
function Screenshot({ order }) {
  const [links, setLinks] = useState(null);
  const [failed, setFailed] = useState('');
  const [step, setStep] = useState(0); // 0 = JPG preview, 1 = original file, 2 = neither displays
  useEffect(() => {
    if (!order.has_screenshot) return;
    setLinks(null); setFailed(''); setStep(0);
    api.get(cms(`/orders/${order.id}/screenshot`))
      .then((r) => setLinks(r.data))
      .catch((e) => setFailed(errMsg(e, 'Screenshot file not found')));
  }, [order.id, order.has_screenshot, order.payment_screenshot]);
  if (!order.has_screenshot) return <p className="text-slate-500 text-sm">No screenshot uploaded yet.</p>;
  if (failed) return <p className="text-red-300 text-sm">⚠️ {failed}</p>;
  if (!links) return <Spinner />;
  const open = <a href={links.url} target="_blank" rel="noreferrer" className="text-blue-300 underline text-xs">Open / download original (link valid 5 minutes)</a>;
  if (step === 2) return <div className="space-y-1"><p className="text-amber-300 text-sm">This image cannot be previewed here.</p>{open}</div>;
  return (
    <div className="space-y-1">
      <a href={links.url} target="_blank" rel="noreferrer" title="Open full size">
        <img src={step === 0 ? links.preview_url : links.url} alt="Payment screenshot" onError={() => setStep((s) => s + 1)}
          className="max-h-96 rounded-xl border border-slate-600 bg-slate-900" />
      </a>
      {open}
    </div>
  );
}

const RZP_DASH = 'https://dashboard.razorpay.com/app';
const PAY_ROW = {
  captured: 'text-emerald-300', refunded: 'text-purple-300', failed: 'text-red-300', authorized: 'text-amber-300', processed: 'text-emerald-300', pending: 'text-amber-300',
};

/** Razorpay payment: ids, attempts, refunds and the refund form. Paid status is set by the server only. */
function OnlinePayment({ o, onRefunded }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const refund = async () => {
    const value = String(amount).trim() || String(o.refundable);
    if (!window.confirm(`Refund ₹${value} to the customer's original payment method for order ${o.order_no}? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const r = await api.post(cms(`/orders/${o.id}/refund`), { amount: String(amount).trim() || null, note });
      toast.success(r.data.message);
      setAmount(''); setNote('');
      await onRefunded();
    } catch (e) { toast.error(errMsg(e, 'Refund failed')); }
    setBusy(false);
  };
  return (
    <div className={`${card} p-4 space-y-3`}>
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <div className="text-white font-semibold">
            Online payment (Razorpay) · {rs(o.total)}
            {o.razorpay_test_mode && <span className="ml-2 text-xs bg-amber-500/25 text-amber-200 rounded-full px-2 py-0.5">TEST MODE</span>}
          </div>
          <div className="text-slate-400 text-sm">
            {o.paid_at ? `Paid ${when(o.paid_at)}` : 'Not paid yet: the customer can pay from their order page.'}
            {o.refunded_amount > 0 && <span className="text-purple-300"> · refunded {rs(o.refunded_amount)}</span>}
          </div>
        </div>
        <div className="text-xs text-slate-400 space-y-0.5 text-right">
          {o.razorpay_order_id && <div>Order: <a className="font-mono text-blue-300" href={`${RZP_DASH}/orders/${o.razorpay_order_id}`} target="_blank" rel="noreferrer">{o.razorpay_order_id}</a></div>}
          {o.razorpay_payment_id && <div>Payment: <a className="font-mono text-blue-300" href={`${RZP_DASH}/payments/${o.razorpay_payment_id}`} target="_blank" rel="noreferrer">{o.razorpay_payment_id}</a></div>}
        </div>
      </div>

      {o.payments?.length > 0 && (
        <table className="w-full text-xs">
          <thead><tr className="text-slate-500 text-left"><th className="py-1">Payment attempt</th><th>Method</th><th>Status</th><th className="text-right">Amount</th><th className="text-right">When</th></tr></thead>
          <tbody>
            {o.payments.map((p) => (
              <tr key={p.razorpay_payment_id} className="border-t border-slate-700/60 align-top">
                <td className="py-1.5 font-mono text-slate-300">{p.razorpay_payment_id}</td>
                <td className="text-slate-300">{p.method || '–'}</td>
                <td className={PAY_ROW[p.status] || 'text-slate-300'}>
                  {p.status}{p.error_description && <div className="text-slate-400">{p.error_description}</div>}
                </td>
                <td className="text-right text-white">{rs(p.amount)}</td>
                <td className="text-right text-slate-400">{when(p.captured_at || p.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {o.refunds?.length > 0 && (
        <table className="w-full text-xs">
          <thead><tr className="text-slate-500 text-left"><th className="py-1">Refund</th><th>Status</th><th>Note</th><th className="text-right">Amount</th><th className="text-right">When</th></tr></thead>
          <tbody>
            {o.refunds.map((f) => (
              <tr key={f.razorpay_refund_id} className="border-t border-slate-700/60">
                <td className="py-1.5 font-mono text-slate-300">{f.razorpay_refund_id}</td>
                <td className={PAY_ROW[f.status] || 'text-slate-300'}>{f.status === 'pending' ? 'in progress' : f.status}</td>
                <td className="text-slate-400">{[f.note, f.created_by_name && `by ${f.created_by_name}`].filter(Boolean).join(' · ') || '–'}</td>
                <td className="text-right text-white">{rs(f.amount)}</td>
                <td className="text-right text-slate-400">{when(f.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {o.refundable > 0 && (
        <div className="bg-slate-900/50 border border-slate-700 rounded-xl p-3">
          <div className="text-slate-300 text-sm font-medium mb-2">Refund (up to {rs(o.refundable)})</div>
          <div className="flex flex-wrap gap-2">
            <input className={`${inputCls} !w-36`} type="number" min="1" step="0.01" max={o.refundable} value={amount}
              onChange={(e) => setAmount(e.target.value)} placeholder={`${o.refundable} (full)`} aria-label="Refund amount" />
            <input className={`${inputCls} flex-1 min-w-[10rem]`} value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} placeholder="Reason (optional)" />
            <button className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-50" disabled={busy} onClick={refund}>
              {busy ? 'Refunding…' : '↩ Refund'}
            </button>
          </div>
          <p className="text-slate-500 text-xs mt-1.5">Leave the amount empty for a full refund. The money goes back to the customer's original payment method.</p>
        </div>
      )}
    </div>
  );
}

function CodPayment({ o, busy, patch }) {
  return (
    <div className={`${card} p-4 flex flex-wrap justify-between items-center gap-3`}>
      <div>
        <div className="text-white font-semibold">Cash on delivery · {rs(o.total)}</div>
        <div className="text-slate-400 text-sm">{o.payment_status === 'cod_collected' ? 'Cash collected.' : 'Collect the cash on delivery, then mark it here.'}</div>
      </div>
      {o.payment_status === 'cod_collected' ? (
        <button className={btn.ghost} disabled={busy} onClick={() => patch({ payment_status: 'cod_pending' }, 'Marked as not collected')}>Undo</button>
      ) : (
        <button className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-50" disabled={busy}
          onClick={() => patch({ payment_status: 'cod_collected' }, 'Cash marked as collected')}>✓ Mark cash collected</button>
      )}
    </div>
  );
}

function OrderModal({ id, onClose, onChanged }) {
  const [o, setO] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get(cms(`/orders/${id}`)).then((r) => {
    setO(r.data);
    setForm({ status: r.data.status, tracking_info: r.data.tracking_info || '', admin_note: r.data.admin_note || '' });
  }).catch((e) => { toast.error(errMsg(e)); onClose(); }), [id, onClose]);
  useEffect(() => { load(); }, [load]);

  const patch = async (body, msg) => {
    setBusy(true);
    try { await api.patch(cms(`/orders/${id}`), body); toast.success(msg || 'Saved'); await load(); onChanged(); } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  const remove = async () => {
    if (!window.confirm(`Delete order ${o.order_no}? This cannot be undone.`)) return;
    try { await api.delete(cms(`/orders/${id}`)); toast.success('Order deleted'); onChanged(); onClose(); } catch (e) { toast.error(errMsg(e)); }
  };

  const dirty = o && (form.status !== o.status || form.tracking_info !== (o.tracking_info || '') || form.admin_note !== (o.admin_note || ''));
  const orderLink = `${window.location.origin}/order/${o?.order_no}`;
  const waText = o ? `Hello ${o.customer_name}, ${STATUS_TEXT[form.status] || 'update on your order'} (Order ${o.order_no}, total ${rs(o.total)}).${form.tracking_info ? `\n${form.tracking_info}` : ''}\nTrack: ${orderLink}` : '';

  return (
    <Modal size="xl" title={o ? `Order ${o.order_no}` : 'Order'} onClose={onClose}
      footer={o && (
        <>
          <button className={`${btn.danger} mr-auto`} onClick={remove}>Delete</button>
          <a className={btn.ghost} href={waCustomer(o, waText)} target="_blank" rel="noreferrer">WhatsApp customer</a>
          <button className={btn.primary} disabled={busy || !dirty} onClick={() => patch(form)}>{busy ? 'Saving…' : 'Save changes'}</button>
        </>
      )}>
      {!o ? <Spinner /> : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2 items-center">
            <Badge cls={STATUS_BADGE[o.status]}>{o.status}</Badge>
            <Badge cls={payBadge(o.payment_status)[0]}>{payBadge(o.payment_status)[1]}</Badge>
            <span className="text-slate-500 text-xs">Placed {when(o.created_at)}</span>
          </div>

          {/* Payment */}
          {o.payment_method === 'razorpay' && <OnlinePayment o={o} onRefunded={async () => { await load(); onChanged(); }} />}
          {o.payment_method === 'cod' && <CodPayment o={o} busy={busy} patch={patch} />}
          {/* Shipping */}
          <DelhiveryPanel o={o} onChanged={async () => { await load(); onChanged(); }} />

          {o.payment_method === 'upi' && (
          <div className={`${card} p-4 ${o.payment_status === 'submitted' ? '!border-amber-500/60' : ''}`}>
            <div className="flex flex-wrap justify-between gap-3 mb-3">
              <div>
                <div className="text-white font-semibold">UPI payment · {rs(o.total)}</div>
                <div className="text-slate-400 text-sm">
                  {o.payment_ref ? <>Ref / UTR: <span className="text-white font-mono">{o.payment_ref}</span></> : 'No reference entered'}
                  {o.payment_submitted_at && <span className="text-slate-500"> · sent {when(o.payment_submitted_at)}</span>}
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                {o.payment_status !== 'verified' && (
                  <button className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-50" disabled={busy}
                    onClick={() => patch({ payment_status: 'verified', ...(o.status === 'new' ? { status: 'confirmed' } : {}) }, 'Payment verified')}>
                    ✓ Mark as paid
                  </button>
                )}
                {['submitted', 'verified'].includes(o.payment_status) && (
                  <button className={btn.danger} disabled={busy}
                    onClick={() => window.confirm('Mark this payment as NOT received? The customer will be asked to pay again.') && patch({ payment_status: 'rejected' }, 'Payment rejected')}>
                    ✗ Reject
                  </button>
                )}
              </div>
            </div>
            <Screenshot order={o} />
            <p className="text-slate-500 text-xs mt-2">Check the amount and reference in your bank / UPI app before marking as paid.</p>
          </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className={`${card} p-4 text-sm`}>
              <div className="text-slate-400 text-xs uppercase tracking-wider mb-2">Customer</div>
              <div className="text-white font-semibold">{o.customer_name}</div>
              <a className="text-blue-300 hover:text-blue-200" href={`tel:${o.phone}`}>{o.phone}</a>
              {o.email && <div><a className="text-blue-300" href={`mailto:${o.email}`}>{o.email}</a></div>}
              {o.customer_note && <div className="mt-2 text-amber-200 whitespace-pre-wrap">📝 {o.customer_note}</div>}
            </div>
            <div className={`${card} p-4 text-sm`}>
              <div className="text-slate-400 text-xs uppercase tracking-wider mb-2">Delivery · {o.delivery_name}</div>
              {o.address ? (
                <div className="text-slate-200 whitespace-pre-wrap">{o.address}{'\n'}{[o.city, o.state].filter(Boolean).join(', ')}{o.pincode ? ` – ${o.pincode}` : ''}</div>
              ) : <div className="text-slate-400">No address (pickup)</div>}
            </div>
          </div>

          <div className={`${card} overflow-hidden`}>
            <table className="w-full text-sm">
              <thead className="bg-slate-900/60 text-slate-400 text-xs">
                <tr><th className="text-left p-2.5">Item</th><th className="p-2.5">Qty</th><th className="text-right p-2.5">Price</th><th className="text-right p-2.5">Total</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {o.items.map((i) => (
                  <tr key={i.id}>
                    <td className="p-2.5">
                      <div className="flex items-center gap-2">
                        {i.image && <img src={imgUrl(i.image)} alt="" className="w-9 h-9 object-contain bg-white rounded" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                        <div><div className="text-white">{i.product_name}</div><div className="text-slate-400 text-xs">{i.pack_label}</div></div>
                      </div>
                    </td>
                    <td className="p-2.5 text-center text-white">{i.qty}</td>
                    <td className="p-2.5 text-right text-slate-300">{rs(i.unit_price)}</td>
                    <td className="p-2.5 text-right text-white">{rs(i.line_total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="text-slate-300">
                <tr><td colSpan={3} className="p-2 text-right">Items</td><td className="p-2 text-right">{rs(o.subtotal)}</td></tr>
                {o.discount > 0 && <tr><td colSpan={3} className="p-2 text-right">Discount {o.coupon_code && `(${o.coupon_code})`}</td><td className="p-2 text-right text-emerald-300">− {rs(o.discount)}</td></tr>}
                <tr><td colSpan={3} className="p-2 text-right">Delivery</td><td className="p-2 text-right">{o.delivery_charge ? rs(o.delivery_charge) : 'Free'}</td></tr>
                <tr className="text-white font-bold text-base"><td colSpan={3} className="p-2.5 text-right">Total</td><td className="p-2.5 text-right">{rs(o.total)}</td></tr>
              </tfoot>
            </table>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">Order status</label>
              <select className={inputCls} value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                {STATUS.slice(1).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">Tracking / message for customer</label>
              <input className={inputCls} value={form.tracking_info} maxLength={500} placeholder="e.g. DTDC AWB 123456789"
                onChange={(e) => setForm((f) => ({ ...f, tracking_info: e.target.value }))} />
              <p className="text-slate-500 text-xs mt-1">Shown on the customer’s order page.</p>
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-300 text-sm font-medium block mb-1.5">Private note (only admins see this)</label>
              <textarea className={inputCls} rows={2} value={form.admin_note} maxLength={2000}
                onChange={(e) => setForm((f) => ({ ...f, admin_note: e.target.value }))} />
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function ShopOrdersPage() {
  const [status, setStatus] = useState('');
  const [pay, setPay] = useState('');
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (pay) params.set('payment_status', pay);
    if (q.trim()) params.set('q', q.trim());
    try { const r = await api.get(cms(`/orders?${params}`)); setData(r.data); } catch (e) { toast.error(errMsg(e)); setData({ orders: [], counts: {} }); }
  }, [status, pay, q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const close = useCallback(() => setOpen(null), []);

  const exportCsv = () => {
    const head = ['Date', 'Order', 'Name', 'Phone', 'City', 'Delivery', 'Items', 'Total', 'Status', 'Payment method', 'Payment', 'AWB'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [head, ...data.orders.map((o) => [when(o.created_at), o.order_no, o.customer_name, o.phone, o.city, o.delivery_name, o.item_count, o.total, o.status, o.payment_method, o.payment_status, o.awb])]
      .map((r) => r.map(esc).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv' }));
    a.download = `shop-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div className="max-w-5xl">
      <PageTitle title="Shop Orders" subtitle="Orders placed on the website. Online (Razorpay) payments are confirmed automatically; check UPI screenshots and collect COD by hand. Then update the status as you pack and ship.">
        <DelhiveryHeaderButtons onChanged={load} />
        <button className={btn.ghost} onClick={exportCsv} disabled={!data?.orders?.length}>Export CSV</button>
      </PageTitle>
      {data && (data.counts.to_verify > 0 || data.counts.new_orders > 0) && (
        <div className="flex flex-wrap gap-3 mb-4">
          {data.counts.to_verify > 0 && (
            <button className="bg-amber-500/15 border border-amber-500/40 text-amber-200 rounded-xl px-4 py-2 text-sm" onClick={() => { setPay('submitted'); setStatus(''); }}>
              ⏳ {data.counts.to_verify} payment screenshot(s) to verify
            </button>
          )}
          {data.counts.new_orders > 0 && (
            <button className="bg-blue-500/15 border border-blue-500/40 text-blue-200 rounded-xl px-4 py-2 text-sm" onClick={() => { setStatus('new'); setPay(''); }}>
              🆕 {data.counts.new_orders} new order(s)
            </button>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-3 items-start">
        <Tabs tabs={STATUS} value={status} onChange={setStatus} />
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        <select className={`${inputCls} !w-auto`} value={pay} onChange={(e) => setPay(e.target.value)}>
          {PAY.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <input className={`${inputCls} max-w-xs`} placeholder="Search order no., name, phone, city…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!data ? <Spinner /> : !data.orders.length ? (
        <div className="border-2 border-dashed border-slate-700 rounded-2xl p-8 text-center text-slate-500 text-sm">No orders.</div>
      ) : (
        <div className="space-y-2">
          {data.orders.map((o) => (
            <button key={o.id} className={`${card} w-full text-left px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 hover:border-blue-500 transition ${o.status === 'cancelled' ? 'opacity-60' : ''}`}
              onClick={() => setOpen(o.id)}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-white font-semibold font-mono">{o.order_no}</span>
                  <Badge cls={STATUS_BADGE[o.status]}>{o.status}</Badge>
                  <Badge cls={payBadge(o.payment_status)[0]}>{payBadge(o.payment_status)[1]}</Badge>
                  <span className="text-slate-500 text-xs">{METHOD[o.payment_method] || ''}</span>
                  {o.awb && <span className="text-cyan-300/80 text-xs font-mono">🚚 {o.awb}</span>}
                </div>
                <div className="text-slate-400 text-sm truncate">
                  {o.customer_name} · {o.phone}{o.city ? ` · ${o.city}` : ''} · {o.delivery_name}
                  <span className="text-slate-500"> · {when(o.created_at)}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-white font-bold">{rs(o.total)}</div>
                <div className="text-slate-500 text-xs">{o.item_count} item(s)</div>
              </div>
            </button>
          ))}
        </div>
      )}
      {open && <OrderModal id={open} onClose={close} onChanged={load} />}
    </div>
  );
}
