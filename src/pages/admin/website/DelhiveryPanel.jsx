import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import { btn, card, cms, errMsg, inputCls, Modal } from './ui';
import { code128Svg } from './code128';

const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const rs = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const GROUP = {
  booked: ['bg-blue-500/20 text-blue-300', 'Booked · waiting for pickup'],
  in_transit: ['bg-cyan-500/20 text-cyan-300', 'In transit'],
  out_for_delivery: ['bg-amber-500/20 text-amber-300', 'Out for delivery'],
  delivered: ['bg-emerald-500/20 text-emerald-300', '✓ Delivered'],
  returning: ['bg-red-500/20 text-red-300', '↩ Returning to us'],
  returned: ['bg-red-500/20 text-red-300', '↩ Returned to us'],
  cancelled: ['bg-slate-700 text-slate-400', 'Cancelled'],
};
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Opens a printable 4×6 inch label in a new window. */
export function printLabel(d) {
  const w = window.open('', '_blank', 'width=520,height=760');
  if (!w) { toast.error('Allow pop-ups for this site to print the label'); return; }
  let barcode;
  try { barcode = d.barcode_image ? `<img src="${esc(d.barcode_image)}" alt="" style="max-width:100%;height:70px">` : code128Svg(d.awb, { height: 70, module: 2 }); } catch { barcode = ''; }
  const cod = d.payment_mode === 'COD';
  const to = d.to || {};
  const from = d.from || {};
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Label ${esc(d.awb)}</title>
<style>
@page{size:4in 6in;margin:0}
*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#000}
.l{width:4in;min-height:6in;padding:.14in;border:1px solid #000}
.r{display:flex;justify-content:space-between;align-items:center;gap:8px}
.b{border-top:1.5px solid #000;padding:6px 0}
h1{font-size:18px;margin:0}.big{font-size:22px;font-weight:700}.s{font-size:11px}.m{font-size:13px;line-height:1.35}
.bc{text-align:center;padding:6px 0}.bc svg{max-width:100%;height:70px}
.pm{font-size:20px;font-weight:800;border:2px solid #000;padding:2px 8px}
table{width:100%;border-collapse:collapse;font-size:11px}td{padding:2px 0;vertical-align:top}td.q{text-align:right;width:40px}
@media screen{body{background:#eee;padding:10px}.l{background:#fff;margin:auto}}
</style></head><body><div class="l">
<div class="r"><h1>Delhivery</h1><span class="s">${esc(d.mode || '')}</span></div>
<div class="bc">${barcode}<div class="big" style="letter-spacing:2px">${esc(d.awb)}</div></div>
<div class="r b"><span class="pm">${cod ? 'COD' : 'PREPAID'}</span><span class="big">${cod ? `Collect ${esc(rs(d.cod_amount))}` : ''}</span>
<span class="big">${esc(d.sort_code || d.destination || '')}</span></div>
<div class="b m"><b>Deliver to:</b><br><b style="font-size:15px">${esc(to.name)}</b><br>${esc(to.address)}<br>${esc([to.city, to.state].filter(Boolean).join(', '))}
<br><b style="font-size:16px">PIN ${esc(to.pincode)}</b> &nbsp; Ph: ${esc(to.phone)}</div>
<div class="b s"><b>Order</b> ${esc(d.order_no)} · ${esc(new Date(d.order_date).toLocaleDateString('en-IN'))} · ${d.weight_g ? `${esc(d.weight_g)} g` : ''} · Value ${esc(rs(d.total))}
<table>${(d.items || []).map((i) => `<tr><td>${esc(i.name)}</td><td class="q">× ${esc(i.qty)}</td></tr>`).join('')}</table></div>
<div class="b s"><b>Return to:</b> ${esc(from.name)}<br>${esc(from.address)}${from.phone ? `<br>Ph: ${esc(from.phone)}` : ''}</div>
</div><script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`);
  w.document.close();
}

function Badge({ group }) {
  const [cls, label] = GROUP[group] || ['bg-slate-600 text-slate-200', group || 'Unknown'];
  return <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${cls}`}>{label}</span>;
}

/** Delhivery section of the order window: check PIN, book, label, track, cancel. */
export function DelhiveryPanel({ o, onChanged }) {
  const dl = o.delhivery || { enabled: false };
  const shipments = o.shipments || [];
  const active = shipments.find((s) => s.status_group !== 'cancelled');
  const old = shipments.filter((s) => s !== active);
  const [box, setBox] = useState({ weight_g: dl.default_weight_g || 500, length_cm: '', breadth_cm: '', height_cm: '' });
  const [busy, setBusy] = useState('');
  const [pin, setPin] = useState(null);

  if (!dl.enabled) {
    return (
      <div className={`${card} p-4 text-sm text-slate-400`}>
        <span className="text-white font-semibold">Delhivery</span> is not connected. Set <code className="text-slate-300">DELHIVERY_API_TOKEN</code> and{' '}
        <code className="text-slate-300">DELHIVERY_PICKUP_LOCATION</code> on the backend to book shipments from here.
      </div>
    );
  }

  const run = async (key, fn, ok) => {
    setBusy(key);
    try { const r = await fn(); if (ok) toast.success(typeof ok === 'function' ? ok(r.data) : ok); await onChanged(); } catch (e) { toast.error(errMsg(e)); }
    setBusy('');
  };
  const checkPin = async () => {
    setBusy('pin');
    try { const r = await api.get(cms(`/shipping/pincode/${encodeURIComponent(o.pincode || '')}`)); setPin(r.data); } catch (e) { toast.error(errMsg(e)); }
    setBusy('');
  };
  const book = () => {
    const cod = o.payment_method === 'cod' && o.payment_status === 'cod_pending';
    if (!window.confirm(`Book this order with Delhivery as ${cod ? `COD (collect ${rs(o.total)})` : 'PREPAID'}? Delhivery charges your wallet for the shipment.`)) return;
    run('book', () => api.post(cms(`/orders/${o.id}/shipment`), box), (d) => d.message);
  };
  const label = async () => {
    setBusy('label');
    try { const r = await api.get(cms(`/orders/${o.id}/shipment/label`)); printLabel(r.data); } catch (e) { toast.error(errMsg(e)); }
    setBusy('');
  };
  const cancel = () => {
    if (!window.confirm(`Cancel Delhivery shipment ${active.awb}?`)) return;
    run('cancel', () => api.post(cms(`/orders/${o.id}/shipment/cancel`)), (d) => d.message || 'Shipment cancelled');
  };
  const num = (k) => (e) => setBox((b) => ({ ...b, [k]: e.target.value }));

  return (
    <div className={`${card} p-4 space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-white font-semibold">🚚 Delhivery{dl.mode === 'staging' && <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-orange-500/25 text-orange-300">STAGING</span>}</div>
        {active && <Badge group={active.status_group} />}
      </div>

      {active ? (
        <>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <div className="text-slate-400">AWB <span className="text-white font-mono font-semibold">{active.awb}</span></div>
            <div className="text-slate-400">Mode <span className="text-white">{active.payment_mode === 'COD' ? `COD · collect ${rs(active.cod_amount)}` : 'Prepaid'}</span></div>
            <div className="text-slate-400">Latest <span className="text-white">{active.status || '—'}</span>{active.location ? <span className="text-slate-400"> · {active.location}</span> : null}</div>
            <div className="text-slate-400">Updated <span className="text-slate-300">{when(active.status_at || active.created_at)}</span></div>
            {active.instructions && <div className="sm:col-span-2 text-slate-400">Note <span className="text-slate-300">{active.instructions}</span></div>}
            {active.pickup_id && <div className="text-slate-400">Pickup ID <span className="text-slate-300">{active.pickup_id}</span></div>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={btn.primary} disabled={!!busy} onClick={label}>{busy === 'label' ? 'Preparing…' : '🖨 Print label'}</button>
            <button className={btn.ghost} disabled={!!busy} onClick={() => run('refresh', () => api.post(cms(`/orders/${o.id}/shipment/refresh`)), 'Tracking updated')}>
              {busy === 'refresh' ? 'Updating…' : '↻ Refresh tracking'}
            </button>
            <a className={btn.ghost} href={active.track_url} target="_blank" rel="noreferrer">Open on Delhivery ↗</a>
            {['booked', 'in_transit'].includes(active.status_group) && (
              <button className={btn.danger} disabled={!!busy} onClick={cancel}>{busy === 'cancel' ? 'Cancelling…' : 'Cancel shipment'}</button>
            )}
          </div>
          {active.scans?.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-300">Tracking history ({active.scans.length})</summary>
              <ol className="mt-2 space-y-1.5 border-l border-slate-600 pl-3">
                {[...active.scans].reverse().map((s, i) => (
                  <li key={`${s.at}-${i}`} className="text-slate-400">
                    <span className="text-white">{s.status}</span>{s.location ? ` · ${s.location}` : ''}
                    <span className="text-slate-500"> · {when(s.at)}</span>
                    {s.note ? <div className="text-slate-500 text-xs">{s.note}</div> : null}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>
      ) : o.status === 'cancelled' ? (
        <div className="text-slate-400 text-sm">The order is cancelled.</div>
      ) : (
        <>
          <div className="text-slate-400 text-sm">
            Ship to PIN <span className="text-white font-mono">{o.pincode || '—'}</span>
            {' · '}{o.payment_method === 'cod' && o.payment_status === 'cod_pending' ? `COD (Delhivery collects ${rs(o.total)})` : 'Prepaid'}
            <button className="ml-3 text-blue-400 hover:text-blue-300 disabled:opacity-50" disabled={!!busy || !o.pincode} onClick={checkPin}>
              {busy === 'pin' ? 'Checking…' : 'Check PIN'}
            </button>
          </div>
          {pin && (
            <div className={`text-sm ${pin.serviceable ? 'text-emerald-300' : 'text-red-300'}`}>
              {pin.serviceable
                ? `✓ Delhivery delivers to ${pin.pin}${pin.city ? ` (${pin.city}${pin.state ? `, ${pin.state}` : ''})` : ''}. Prepaid ${pin.prepaid ? '✓' : '✗'} · COD ${pin.cod ? '✓' : '✗'}${pin.remote_area ? ' · remote area (extra charge)' : ''}`
                : `✗ Delhivery does not deliver to ${pin.pin}.`}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="text-xs text-slate-400">Weight (g) *<input className={inputCls} type="number" min="1" value={box.weight_g} onChange={num('weight_g')} /></label>
            <label className="text-xs text-slate-400">Length (cm)<input className={inputCls} type="number" min="0" value={box.length_cm} onChange={num('length_cm')} /></label>
            <label className="text-xs text-slate-400">Breadth (cm)<input className={inputCls} type="number" min="0" value={box.breadth_cm} onChange={num('breadth_cm')} /></label>
            <label className="text-xs text-slate-400">Height (cm)<input className={inputCls} type="number" min="0" value={box.height_cm} onChange={num('height_cm')} /></label>
          </div>
          <button className={btn.primary} disabled={!!busy} onClick={book}>{busy === 'book' ? 'Booking…' : 'Create Delhivery shipment'}</button>
          <div className="text-slate-500 text-xs">Online and UPI orders must be paid (verified) first. Booking moves the order to “Packed”; tracking then updates it to Shipped and Delivered by itself.</div>
        </>
      )}

      {old.length > 0 && (
        <div className="text-xs text-slate-500">
          Earlier: {old.map((s) => `${s.awb} (${s.status || s.status_group}${s.cancelled_at ? `, ${when(s.cancelled_at)}` : ''})`).join(' · ')}
        </div>
      )}
    </div>
  );
}

/** Page-header buttons: ask Delhivery to collect parcels, refresh all tracking. */
export function DelhiveryHeaderButtons({ onChanged }) {
  const [st, setSt] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    api.get(cms('/shipping/status')).then((r) => { if (live) setSt(r.data); }).catch(() => { if (live) setSt(null); });
    return () => { live = false; };
  }, []);
  if (!st?.enabled) return null;

  const openPickup = () => {
    const now = new Date();
    const tomorrow = now.getHours() >= 14;
    const d = new Date(now.getTime() + (tomorrow ? 86400000 : 0));
    const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setForm({ date: ymd, time: tomorrow ? '11:00' : '16:00', count: Math.max(1, st.awaiting_pickup || 1) });
    setOpen(true);
  };
  const submit = async () => {
    setBusy(true);
    try { const r = await api.post(cms('/shipping/pickup'), form); toast.success(r.data.message); setOpen(false); } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  const syncAll = async () => {
    setBusy(true);
    try { const r = await api.post(cms('/shipping/sync')); toast.success(r.data.message); onChanged(); } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };

  return (
    <>
      <button className={btn.ghost} disabled={busy} onClick={syncAll}>↻ Update tracking</button>
      <button className={btn.ghost} onClick={openPickup}>🚚 Request pickup{st.awaiting_pickup ? ` (${st.awaiting_pickup})` : ''}</button>
      {open && (
        <Modal size="md" title="Request Delhivery pickup" onClose={() => setOpen(false)}
          footer={<><button className={btn.ghost} onClick={() => setOpen(false)}>Close</button>
            <button className={btn.primary} disabled={busy} onClick={submit}>{busy ? 'Requesting…' : 'Request pickup'}</button></>}>
          <div className="space-y-3 text-sm">
            <p className="text-slate-400">Delhivery will collect from <span className="text-white">{st.pickup_location}</span>. {st.awaiting_pickup} booked parcel(s) are waiting.</p>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-slate-400">Date<input className={inputCls} type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} /></label>
              <label className="text-xs text-slate-400">Time<input className={inputCls} type="time" value={form.time} onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))} /></label>
              <label className="text-xs text-slate-400">Parcels<input className={inputCls} type="number" min="1" value={form.count} onChange={(e) => setForm((f) => ({ ...f, count: e.target.value }))} /></label>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
