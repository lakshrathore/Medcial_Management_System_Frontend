import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { CLAIM_STATUS, PAY_MODES, fmtDate, localYmd, money, compressImage, openSigned } from '../../utils/fieldForce';
import { useT } from '../../utils/i18n';

const input = 'w-full bg-slate-900 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500';
const Spinner = () => <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;

export default function FieldCollectionsPage() {
  const { t: tr } = useT();
  const { user } = useAuth();
  const [tab, setTab] = useState('outstanding');
  const [data, setData] = useState({ stockists: [] });
  const [cols, setCols] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openStockist, setOpenStockist] = useState(null);
  const [collect, setCollect] = useState(null); // { stockist_id, invoice_id }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'outstanding') setData((await api.get('/outstanding')).data);
      else setCols((await api.get('/collections', { params: { worker_id: user.id } })).data);
    } catch { toast.error('Load nahi hua'); }
    setLoading(false);
  }, [tab, user.id]);
  useEffect(() => { load(); }, [load]);

  const totals = data.stockists.reduce((a, s) => ({ out: a.out + s.outstanding, due: a.due + s.overdue }), { out: 0, due: 0 });
  const closeStockist = useCallback(() => setOpenStockist(null), []);

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-xl font-bold text-white">{tr('Collections')}</h1>
        <button onClick={() => setCollect({})} className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-xl">+ Payment</button>
      </div>
      <div className="flex bg-slate-800 border border-slate-700 rounded-xl p-0.5 text-xs mb-4">
        {[['outstanding', 'Outstanding'], ['mine', 'Meri collections']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 py-2 rounded-lg ${tab === k ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{l}</button>
        ))}
      </div>
      {loading ? <Spinner /> : tab === 'outstanding' ? (
        <>
          <div className="grid grid-cols-2 gap-2 mb-4 text-center">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-2"><div className="text-white font-bold">{money(totals.out)}</div><div className="text-slate-400 text-[11px]">Outstanding</div></div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-2"><div className="text-red-300 font-bold">{money(totals.due)}</div><div className="text-slate-400 text-[11px]">Overdue</div></div>
          </div>
          {data.stockists.length === 0 ? (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center text-slate-400 text-sm">Aapke stockists ka koi outstanding nahi hai</div>
          ) : (
            <div className="space-y-2">
              {data.stockists.map((s) => (
                <button key={s.id} onClick={() => setOpenStockist(s.id)} className="w-full text-left bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3">
                  <div className="flex justify-between gap-2">
                    <div className="min-w-0"><div className="text-white text-sm font-medium truncate">🏬 {s.name}</div>
                      <div className="text-slate-400 text-xs">{s.city || ''}{s.pending ? ` · ${money(s.pending)} verify hona baaki` : ''}</div></div>
                    <div className="text-right shrink-0"><div className="text-white text-sm font-semibold">{money(s.outstanding)}</div>
                      {s.overdue > 0 && <div className="text-red-300 text-xs">{money(s.overdue)} overdue</div>}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : cols.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center text-slate-400 text-sm">Abhi koi collection nahi</div>
      ) : (
        <div className="space-y-2">
          {cols.map((c) => (
            <div key={c.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3">
              <div className="flex justify-between gap-2">
                <div className="min-w-0"><div className="text-white text-sm font-medium truncate">{c.stockist_name}</div>
                  <div className="text-slate-400 text-xs">{fmtDate(c.collected_on)} · {PAY_MODES.find((m) => m.value === c.mode)?.label}{c.reference_no ? ` #${c.reference_no}` : ''}{c.invoice_no ? ` · Inv ${c.invoice_no}` : ''}</div>
                  {c.verify_note && <div className="text-slate-400 text-xs italic">“{c.verify_note}”</div>}</div>
                <div className="text-right shrink-0"><div className="text-white text-sm font-semibold">{money(c.amount)}</div>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full ${CLAIM_STATUS[c.status].dark}`}>{CLAIM_STATUS[c.status].label}</span></div>
              </div>
              <div className="flex gap-3 mt-1 text-xs">
                {c.has_proof && <button onClick={() => openSigned(api, `/collections/${c.id}/proof`).catch(() => toast.error('Proof nahi khula'))} className="text-blue-300">📎 Proof</button>}
                {c.status === 'submitted' && (
                  <button onClick={async () => {
                    if (!window.confirm('Delete karein?')) return;
                    try { await api.delete(`/collections/${c.id}`); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
                  }} className="text-red-300">Delete</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {openStockist && <StockistLedger id={openStockist} onClose={closeStockist} onCollect={(inv) => setCollect({ stockist_id: openStockist, invoice_id: inv?.id || '' })} />}
      {collect && <CollectionForm initial={collect} onClose={() => setCollect(null)} onSaved={() => { setCollect(null); setOpenStockist(null); setTab('mine'); load(); }} />}
    </div>
  );
}

function StockistLedger({ id, onClose, onCollect }) {
  const [d, setD] = useState(null);
  useEffect(() => {
    api.get('/outstanding', { params: { stockist_id: id } }).then((r) => setD(r.data)).catch(() => { toast.error('Load nahi hua'); onClose(); });
  }, [id, onClose]);
  const s = d?.stockists[0];
  const open = (d?.invoices || []).filter((v) => v.balance > 0);
  return (
    <div className="fixed inset-0 z-40 bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-slate-800 w-full sm:max-w-lg max-h-[90vh] overflow-auto rounded-t-2xl sm:rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
        {!d ? <Spinner /> : (
          <>
            <div className="flex justify-between items-start mb-3">
              <div><div className="text-white font-semibold">{s?.name}</div><div className="text-slate-400 text-xs">{s?.city}{s?.contact_number ? ` · ${s.contact_number}` : ''}</div></div>
              <button onClick={onClose} className="text-slate-400 text-2xl leading-none">×</button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center mb-3">
              {[['Invoiced', s?.invoiced], ['Received', s?.received], ['Balance', s?.outstanding]].map(([l, v]) => (
                <div key={l} className="bg-slate-900 rounded-lg p-2"><div className="text-white text-sm font-semibold">{money(v)}</div><div className="text-slate-500 text-[10px]">{l}</div></div>
              ))}
            </div>
            <div className="text-slate-400 text-xs mb-1">Open invoices</div>
            {open.length === 0 ? <div className="text-slate-500 text-sm py-3 text-center">Sab invoice clear hain 👍</div> : (
              <div className="space-y-1.5 mb-3">
                {open.map((v) => (
                  <div key={v.id} className={`rounded-xl border p-2.5 flex justify-between items-center ${v.overdue ? 'border-red-700/60 bg-red-900/20' : 'border-slate-700 bg-slate-900/50'}`}>
                    <div><div className="text-white text-sm">{v.invoice_no}</div>
                      <div className="text-slate-400 text-[11px]">{fmtDate(v.invoice_date)}{v.due_date ? ` · due ${fmtDate(v.due_date)}` : ''}{v.pending ? ` · ${money(v.pending)} pending` : ''}</div></div>
                    <div className="text-right"><div className="text-white text-sm font-semibold">{money(v.balance)}</div>
                      <button onClick={() => onCollect(v)} className="text-blue-300 text-xs">Collect</button></div>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => onCollect(null)} className="w-full bg-blue-600 text-white text-sm py-2.5 rounded-xl">+ Payment (on account)</button>
          </>
        )}
      </div>
    </div>
  );
}

function CollectionForm({ initial, onClose, onSaved }) {
  const [stockists, setStockists] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [f, setF] = useState({
    stockist_id: initial.stockist_id || '', invoice_id: initial.invoice_id || '', amount: '', mode: 'cash', reference_no: '', cheque_date: '', collected_on: localYmd(), notes: '',
  });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.get('/stockists').then((r) => setStockists(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    if (!f.stockist_id) { setInvoices([]); return; }
    api.get('/outstanding', { params: { stockist_id: f.stockist_id } }).then((r) => setInvoices(r.data.invoices.filter((v) => v.balance > 0))).catch(() => setInvoices([]));
  }, [f.stockist_id]);
  const inv = invoices.find((v) => String(v.id) === String(f.invoice_id));

  const save = async () => {
    if (!f.stockist_id) return toast.error('Stockist choose karo');
    if (!(Number(f.amount) > 0)) return toast.error('Amount daalo');
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => { if (v !== '') fd.append(k, v); });
      if (file) fd.append('proof', await compressImage(file));
      const r = await api.post('/collections', fd);
      toast.success(r.data.message);
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Save nahi hua'); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-slate-800 w-full sm:max-w-md max-h-[92vh] overflow-auto rounded-t-2xl sm:rounded-2xl p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 className="text-white font-semibold">Payment collected</h2>
          <button onClick={onClose} className="text-slate-400 text-2xl leading-none">×</button></div>
        <div>
          <label className="text-slate-300 text-xs">Stockist *</label>
          <select className={input} value={f.stockist_id} onChange={(e) => setF({ ...f, stockist_id: e.target.value, invoice_id: '' })}>
            <option value="">— choose —</option>
            {stockists.map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` · ${s.city}` : ''}</option>)}
          </select>
        </div>
        <div>
          <label className="text-slate-300 text-xs">Against invoice</label>
          <select className={input} value={f.invoice_id} onChange={(e) => setF({ ...f, invoice_id: e.target.value })}>
            <option value="">On account (no invoice)</option>
            {invoices.map((v) => <option key={v.id} value={v.id}>{v.invoice_no} · balance {money(v.balance - v.pending)}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-slate-300 text-xs">Amount (₹) *</label>
            <input inputMode="decimal" className={input} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, '') })}
              placeholder={inv ? String(Math.max(0, inv.balance - inv.pending)) : ''} />
          </div>
          <div>
            <label className="text-slate-300 text-xs">Date</label>
            <input type="date" className={input} value={f.collected_on} max={localYmd()} onChange={(e) => setF({ ...f, collected_on: e.target.value })} />
          </div>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {PAY_MODES.map((m) => (
            <button key={m.value} onClick={() => setF({ ...f, mode: m.value })}
              className={`rounded-lg border py-2 text-[11px] ${f.mode === m.value ? 'border-blue-500 bg-blue-500/15 text-white' : 'border-slate-700 text-slate-300'}`}>{m.label.split(' ')[0]}</button>
          ))}
        </div>
        {['cheque', 'upi', 'neft'].includes(f.mode) && (
          <div className="grid grid-cols-2 gap-3">
            <div className={f.mode === 'cheque' ? '' : 'col-span-2'}>
              <label className="text-slate-300 text-xs">{f.mode === 'cheque' ? 'Cheque no. *' : 'UTR / transaction no. *'}</label>
              <input className={input} value={f.reference_no} onChange={(e) => setF({ ...f, reference_no: e.target.value })} />
            </div>
            {f.mode === 'cheque' && (
              <div>
                <label className="text-slate-300 text-xs">Cheque date</label>
                <input type="date" className={input} value={f.cheque_date} onChange={(e) => setF({ ...f, cheque_date: e.target.value })} />
              </div>
            )}
          </div>
        )}
        <input className={input} placeholder="Note" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        <div>
          <label className="text-slate-300 text-xs">Proof photo (cheque / receipt / UPI screenshot)</label>
          <input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white" />
        </div>
        <button onClick={save} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-3 rounded-xl">
          {saving ? 'Saving…' : 'Submit for verification'}
        </button>
      </div>
    </div>
  );
}
