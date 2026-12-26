import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { ORDER_STATUS, customerType, fmtDate, money } from '../../utils/fieldForce';
import { useT } from '../../utils/i18n';

const input = 'w-full bg-slate-900 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500';
const Spinner = () => <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
const Badge = ({ status }) => {
  const s = ORDER_STATUS[status] || ORDER_STATUS.pending;
  return <span className={`text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap ${s.dark}`}>{s.label}</span>;
};

export default function FieldOrdersPage() {
  const { t: tr } = useT();
  const { user } = useAuth();
  const { isManager } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(isManager ? 'approvals' : 'mine');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null | {} new | order to edit
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = tab === 'approvals' ? { approvals: 1 } : tab === 'mine' ? { worker_id: user.id } : {};
      const r = await api.get('/sales-orders', { params: p });
      setRows(r.data);
    } catch { toast.error('Orders load nahi hue'); }
    setLoading(false);
  }, [tab, user.id]);
  useEffect(() => { load(); }, [load]);

  // /field/orders?new=1&customer=5 (from a visit)
  useEffect(() => {
    if (params.get('new')) {
      setForm({ customer_id: params.get('customer') ? Number(params.get('customer')) : '', visit_id: params.get('visit') || null });
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const closeDetail = useCallback(() => setOpenId(null), []);
  const tabs = [['mine', 'Mere orders'], ...(isManager ? [['approvals', 'Approvals'], ['team', 'Team']] : [])];

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-xl font-bold text-white">{tr('Orders')}</h1>
        <button onClick={() => setForm({})} className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-xl">+ New order</button>
      </div>
      {tabs.length > 1 && (
        <div className="flex bg-slate-800 border border-slate-700 rounded-xl p-0.5 text-xs mb-4">
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex-1 px-3 py-2 rounded-lg ${tab === k ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{l}</button>
          ))}
        </div>
      )}
      {loading ? <Spinner /> : rows.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center text-slate-400 text-sm">
          {tab === 'approvals' ? 'Koi order approval ke liye pending nahi hai 👍' : 'Abhi koi order nahi hai'}
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((o) => (
            <button key={o.id} onClick={() => setOpenId(o.id)} className="w-full text-left bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-white text-sm font-medium truncate">
                    {o.customer_name ? `${customerType(o.customer_type).icon} ${o.customer_name}` : `🏬 ${o.stockist_name}`}
                  </div>
                  <div className="text-slate-400 text-xs mt-0.5">
                    {o.order_no} · {fmtDate(o.order_date)}{tab !== 'mine' && ` · ${o.worker_name}`}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-white text-sm font-semibold">{money(o.total)}</div>
                  <Badge status={o.status} />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      {form && <OrderForm initial={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); setTab('mine'); load(); }} />}
      {openId && (
        <OrderDetail id={openId} onClose={closeDetail} onChanged={load}
          onEdit={(o) => { setOpenId(null); setForm(o); }} />
      )}
    </div>
  );
}

// ─── New / edit order ────────────────────────────────────────────────────────
export function OrderForm({ initial, onClose, onSaved }) {
  const editing = !!initial.id;
  const [buyer, setBuyer] = useState(initial.id && !initial.customer_id ? 'stockist' : 'customer');
  const [customers, setCustomers] = useState([]);
  const [stockists, setStockists] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [f, setF] = useState({
    customer_id: initial.customer_id || '', stockist_id: initial.stockist_id || '', discount_pct: initial.discount_pct ? Number(initial.discount_pct) : '',
    notes: initial.notes || '', visit_id: initial.visit_id || null,
  });
  const [qty, setQty] = useState(() => Object.fromEntries((initial.items || []).map((i) => [i.drug_id, { qty: i.qty || '', free_qty: i.free_qty || '' }])));
  const [quote, setQuote] = useState(null);
  const [quoteErr, setQuoteErr] = useState('');
  const [saving, setSaving] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    api.get('/doctors').then((r) => setCustomers(r.data)).catch(() => {});
    api.get('/stockists').then((r) => setStockists(r.data)).catch(() => {});
    api.get('/catalogue').then((r) => setProducts(r.data)).catch(() => toast.error('Products load nahi hue'));
  }, []);

  const items = Object.entries(qty).map(([drug_id, v]) => ({ drug_id: Number(drug_id), qty: Number(v.qty) || 0, free_qty: Number(v.free_qty) || 0 }))
    .filter((i) => i.qty || i.free_qty);
  const body = {
    customer_id: buyer === 'customer' ? f.customer_id || null : null,
    stockist_id: f.stockist_id || null, discount_pct: f.discount_pct || 0, notes: f.notes, visit_id: f.visit_id, items,
  };
  const bodyKey = JSON.stringify(body);

  // server prices: preview the totals as the salesman types
  useEffect(() => {
    clearTimeout(timer.current);
    const b = JSON.parse(bodyKey);
    if (!b.items.length || (!b.customer_id && !b.stockist_id)) { setQuote(null); setQuoteErr(''); return undefined; }
    timer.current = setTimeout(() => {
      api.post('/sales-orders/quote', b).then((r) => { setQuote(r.data); setQuoteErr(''); })
        .catch((err) => { setQuote(null); setQuoteErr(err.response?.data?.message || 'Price check failed'); });
    }, 400);
    return () => clearTimeout(timer.current);
  }, [bodyKey]);

  const setLine = (drugId, key, v) => setQty((q) => ({ ...q, [drugId]: { ...(q[drugId] || {}), [key]: v.replace(/[^\d]/g, '') } }));
  const priceOf = (p) => {
    const line = quote?.items.find((i) => i.drug_id === p.id);
    if (line) return line.rate;
    const t = quote?.price_type || 'ptr';
    return Number(p[t] ?? p.ptr ?? p.mrp) || null;
  };
  const shown = products.filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()) || qty[p.id]);

  const save = async () => {
    if (buyer === 'customer' && !f.customer_id) return toast.error('Customer choose karo');
    if (buyer === 'stockist' && !f.stockist_id) return toast.error('Stockist choose karo');
    if (!items.length) return toast.error('Kam se kam ek product ki quantity daalo');
    setSaving(true);
    try {
      if (editing) await api.put(`/sales-orders/${initial.id}`, body);
      else await api.post('/sales-orders', body);
      toast.success(editing ? 'Order update ho gaya, dobara approval ke liye gaya' : 'Order approval ke liye bhej diya ✅');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Order save nahi hua'); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900 overflow-auto">
      <div className="sticky top-0 bg-slate-800 border-b border-slate-700 px-4 py-3 flex items-center justify-between z-10">
        <h2 className="text-white font-semibold">{editing ? `Edit ${initial.order_no}` : 'New order'}</h2>
        <button onClick={onClose} className="text-slate-400 text-2xl leading-none px-2">×</button>
      </div>
      <div className="p-4 max-w-lg mx-auto space-y-4 pb-40">
        {initial.decision_note && initial.status === 'changes_requested' && (
          <div className="bg-orange-900/30 border border-orange-700/50 rounded-xl p-3 text-orange-200 text-sm">Manager: {initial.decision_note}</div>
        )}
        <div className="flex bg-slate-800 border border-slate-700 rounded-xl p-0.5 text-xs">
          {[['customer', 'Customer order'], ['stockist', 'Stockist order']].map(([k, l]) => (
            <button key={k} onClick={() => setBuyer(k)} className={`flex-1 py-2 rounded-lg ${buyer === k ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{l}</button>
          ))}
        </div>
        {buyer === 'customer' && (
          <div>
            <label className="text-slate-300 text-xs">Customer *</label>
            <select className={input} value={f.customer_id} onChange={(e) => setF({ ...f, customer_id: e.target.value })}>
              <option value="">— choose —</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{customerType(c.customer_type).icon} {c.name}{c.city ? ` · ${c.city}` : ''}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="text-slate-300 text-xs">{buyer === 'stockist' ? 'Stockist *' : 'Supply through stockist (optional)'}</label>
          <select className={input} value={f.stockist_id} onChange={(e) => setF({ ...f, stockist_id: e.target.value })}>
            <option value="">— {buyer === 'stockist' ? 'choose' : 'none'} —</option>
            {stockists.map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` · ${s.city}` : ''}</option>)}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-slate-300 text-xs">Products {quote && <span className="text-slate-500">· rate: {quote.price_type.toUpperCase()}</span>}</label>
            <input className="bg-slate-900 border border-slate-600 rounded-lg px-2 py-1 text-white text-xs w-36" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            {shown.map((p) => {
              const rate = priceOf(p);
              const v = qty[p.id] || {};
              return (
                <div key={p.id} className={`rounded-xl border px-3 py-2 ${v.qty || v.free_qty ? 'border-blue-500/60 bg-blue-500/10' : 'border-slate-700 bg-slate-800'}`}>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-white text-sm truncate">{p.name}</div>
                      <div className="text-slate-400 text-[11px]">{p.pack_size || ''}{rate ? ` · ${money(rate)}` : ' · no price'}</div>
                    </div>
                    <input inputMode="numeric" className="w-16 bg-slate-900 border border-slate-600 rounded-lg px-2 py-1.5 text-white text-sm text-center" placeholder="Qty"
                      value={v.qty || ''} onChange={(e) => setLine(p.id, 'qty', e.target.value)} />
                    <input inputMode="numeric" className="w-14 bg-slate-900 border border-slate-600 rounded-lg px-2 py-1.5 text-white text-sm text-center" placeholder="Free"
                      value={v.free_qty || ''} onChange={(e) => setLine(p.id, 'free_qty', e.target.value)} />
                  </div>
                </div>
              );
            })}
            {!products.length && <div className="text-slate-500 text-sm text-center py-4">Catalogue khali hai</div>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-slate-300 text-xs">Discount % (max 30)</label>
            <input inputMode="decimal" className={input} value={f.discount_pct} onChange={(e) => setF({ ...f, discount_pct: e.target.value.replace(/[^\d.]/g, '') })} placeholder="0" />
          </div>
          <div>
            <label className="text-slate-300 text-xs">Note</label>
            <input className={input} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Delivery note…" />
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-700 p-4">
        <div className="max-w-lg mx-auto">
          {quoteErr ? <div className="text-red-300 text-xs mb-2">{quoteErr}</div> : quote && (
            <div className="flex justify-between text-sm mb-2">
              <span className="text-slate-400">{quote.total_qty} pcs · subtotal {money(quote.subtotal)}{Number(quote.discount_pct) ? ` − ${quote.discount_pct}%` : ''}</span>
              <span className="text-white font-bold">{money(quote.total)}</span>
            </div>
          )}
          <button onClick={save} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-3 rounded-xl">
            {saving ? 'Saving…' : editing ? 'Update & send for approval' : 'Send for approval'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Order detail with approve / reject / changes ────────────────────────────
function OrderDetail({ id, onClose, onChanged, onEdit }) {
  const { user } = useAuth();
  const [o, setO] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get(`/sales-orders/${id}`).then((r) => setO(r.data)).catch(() => { toast.error('Order nahi mila'); onClose(); });
  }, [id, onClose]);
  useEffect(() => { load(); }, [load]);

  const act = async (status) => {
    if (status !== 'approved' && status !== 'cancelled' && !note.trim()) return toast.error('Reason / note likho');
    if (status === 'cancelled' && !window.confirm('Order cancel karein?')) return;
    setBusy(true);
    try {
      const r = await api.put(`/sales-orders/${id}/status`, { status, note });
      toast.success(r.data.message);
      setNote('');
      onChanged();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-slate-800 w-full sm:max-w-lg max-h-[90vh] overflow-auto rounded-t-2xl sm:rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
        {!o ? <Spinner /> : (
          <>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <div className="text-white font-semibold">{o.customer_name || o.stockist_name}</div>
                <div className="text-slate-400 text-xs">{o.order_no} · {fmtDate(o.order_date)} · {o.worker_name}</div>
                {o.customer_name && o.stockist_name && <div className="text-slate-400 text-xs">via {o.stockist_name}</div>}
              </div>
              <div className="text-right"><Badge status={o.status} /><button onClick={onClose} className="block ml-auto mt-1 text-slate-400 text-xl">×</button></div>
            </div>
            <div className="bg-slate-900/60 rounded-xl divide-y divide-slate-700/60 mb-3">
              {o.items.map((i) => (
                <div key={i.id} className="flex justify-between px-3 py-2 text-sm">
                  <div className="min-w-0"><div className="text-white truncate">{i.name}</div>
                    <div className="text-slate-400 text-xs">{i.qty} × {money(i.rate)}{i.free_qty ? ` + ${i.free_qty} free` : ''}</div></div>
                  <div className="text-white">{money(i.amount)}</div>
                </div>
              ))}
              <div className="px-3 py-2 text-sm flex justify-between">
                <span className="text-slate-400">{o.price_type.toUpperCase()}{Number(o.discount_pct) ? ` · discount ${Number(o.discount_pct)}%` : ''}</span>
                <span className="text-white font-bold">{money(o.total)}</span>
              </div>
            </div>
            {o.notes && <div className="text-slate-300 text-sm mb-2">📝 {o.notes}</div>}
            {o.invoice_no && <div className="text-slate-300 text-sm mb-2">🧾 Invoice {o.invoice_no}</div>}
            <div className="mb-3">
              <div className="text-slate-400 text-xs mb-1">History</div>
              {o.events.map((e) => (
                <div key={e.id} className="text-xs text-slate-300 py-0.5">
                  <span className="text-slate-500">{new Date(e.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  {' '}{ORDER_STATUS[e.status]?.label || e.status} · {e.user_name}{e.note ? ` — ${e.note}` : ''}
                </div>
              ))}
            </div>
            {o.can_decide && (
              <div className="space-y-2">
                <input className={input} placeholder="Note (reject / changes ke liye zaroori)" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="grid grid-cols-3 gap-2">
                  <button disabled={busy} onClick={() => act('approved')} className="bg-emerald-600 text-white text-sm py-2.5 rounded-xl disabled:opacity-50">Approve</button>
                  <button disabled={busy} onClick={() => act('changes_requested')} className="bg-orange-600 text-white text-sm py-2.5 rounded-xl disabled:opacity-50">Changes</button>
                  <button disabled={busy} onClick={() => act('rejected')} className="bg-red-600 text-white text-sm py-2.5 rounded-xl disabled:opacity-50">Reject</button>
                </div>
              </div>
            )}
            {o.worker_id === user.id && ['pending', 'changes_requested'].includes(o.status) && (
              <div className="grid grid-cols-2 gap-2 mt-2">
                <button onClick={() => onEdit(o)} className="bg-blue-600 text-white text-sm py-2.5 rounded-xl">Edit order</button>
                <button disabled={busy} onClick={() => act('cancelled')} className="bg-slate-700 text-slate-200 text-sm py-2.5 rounded-xl">Cancel order</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
