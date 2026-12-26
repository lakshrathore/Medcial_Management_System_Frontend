import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { CLAIM_STATUS, money, monthLabel, thisMonth } from '../../utils/fieldForce';
import { useT } from '../../utils/i18n';

const input = 'w-full bg-slate-900 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500';
const cell = 'w-full bg-slate-900 border border-slate-600 rounded-md px-1 py-1 text-white text-xs text-center';

/** Secondary sales: the stockist's monthly stock statement (opening + received − sold − returned to company = closing) */
export default function FieldStockPage() {
  const { t: tr } = useT();
  const [list, setList] = useState([]);
  const [stockists, setStockists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // { stockist_id, month }

  const load = useCallback(async () => {
    setLoading(true);
    try { setList((await api.get('/stock-statements')).data); } catch { toast.error('Load nahi hua'); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); api.get('/stockists').then((r) => setStockists(r.data)).catch(() => {}); }, [load]);

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-xl font-bold text-white">{tr('Stock statements')}</h1>
        <button onClick={() => setEditing({ stockist_id: '', month: thisMonth() })} className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-xl">+ New</button>
      </div>
      <p className="text-slate-400 text-xs mb-4">Stockist ka mahine ka stock aur sale (secondary sales). Admin approve karega.</p>
      {loading ? (
        <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : list.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center text-slate-400 text-sm">Abhi koi statement nahi</div>
      ) : (
        <div className="space-y-2">
          {list.map((s) => (
            <button key={s.id} onClick={() => setEditing({ stockist_id: s.stockist_id, month: s.month })}
              className="w-full text-left bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3">
              <div className="flex justify-between gap-2">
                <div className="min-w-0"><div className="text-white text-sm font-medium truncate">🏬 {s.stockist_name}</div>
                  <div className="text-slate-400 text-xs">{monthLabel(s.month)} · sold {s.sales_qty} · closing {s.closing_qty}</div></div>
                <div className="text-right shrink-0"><div className="text-white text-sm font-semibold">{money(s.sales_value)}</div>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full ${CLAIM_STATUS[s.status].dark}`}>{CLAIM_STATUS[s.status].label}</span></div>
              </div>
            </button>
          ))}
        </div>
      )}
      {editing && <StatementForm initial={editing} stockists={stockists} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

export function StatementForm({ initial, stockists, onClose, onSaved, admin = false }) {
  const [stockistId, setStockistId] = useState(initial.stockist_id || '');
  const [month, setMonth] = useState(initial.month || thisMonth());
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [notes, setNotes] = useState('');
  const [onlyUsed, setOnlyUsed] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!stockistId || !month) { setData(null); return; }
    setData(null);
    api.get('/stock-statements/prefill', { params: { stockist_id: stockistId, month } }).then((r) => {
      setData(r.data);
      setNotes(r.data.statement?.notes || '');
      setRows(r.data.items.map((i) => ({ ...i, opening: i.opening || '', received: i.received || '', sales_qty: i.sales_qty || '', returns_qty: i.returns_qty || '' })));
      setOnlyUsed(r.data.items.some((i) => i.opening || i.received || i.sales_qty));
    }).catch((err) => toast.error(err.response?.data?.message || 'Load nahi hua'));
  }, [stockistId, month]);

  const n = (v) => Number(v) || 0;
  const closing = (r) => n(r.opening) + n(r.received) - n(r.sales_qty) - n(r.returns_qty);
  const set = (i, k, v) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v.replace(/[^\d]/g, '') } : r)));
  const locked = data?.statement?.status === 'approved' && !admin;
  const used = (r) => n(r.opening) || n(r.received) || n(r.sales_qty) || n(r.returns_qty) || r.received_invoiced;
  const shown = rows.map((r, i) => [r, i]).filter(([r]) => !onlyUsed || used(r));
  const value = rows.reduce((a, r) => a + n(r.sales_qty) * r.rate, 0);

  const save = async () => {
    if (rows.some((r) => closing(r) < 0)) return toast.error('Kisi product ki closing minus mein hai. Sale, return ya opening check karo.');
    setSaving(true);
    try {
      const items = rows.filter(used).map((r) => ({ drug_id: r.drug_id, opening: n(r.opening), received: n(r.received), sales_qty: n(r.sales_qty), returns_qty: n(r.returns_qty) }));
      await api.put('/stock-statements', { stockist_id: stockistId, month, items, notes });
      toast.success('Statement save ho gaya');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Save nahi hua'); }
    setSaving(false);
  };

  const t = { wrap: 'bg-slate-900', head: 'bg-slate-800 border-b border-slate-700', text: 'text-white', sub: 'text-slate-400', inp: input, cell, row: 'border-slate-700' };

  return (
    <div className={`fixed inset-0 z-50 overflow-auto ${t.wrap}`}>
      <div className={`sticky top-0 px-4 py-3 flex items-center justify-between z-10 ${t.head}`}>
        <h2 className={`font-semibold ${t.text}`}>Stock statement {data?.statement && <span className={`text-[11px] ml-1 px-2 py-0.5 rounded-full ${CLAIM_STATUS[data.statement.status].dark}`}>{CLAIM_STATUS[data.statement.status].label}</span>}</h2>
        <button onClick={onClose} className={`text-2xl leading-none px-2 ${t.sub}`}>×</button>
      </div>
      <div className="p-4 max-w-3xl mx-auto space-y-3 pb-32">
        <div className="grid grid-cols-2 gap-3">
          <select className={t.inp} value={stockistId} onChange={(e) => setStockistId(e.target.value)}>
            <option value="">— stockist —</option>
            {stockists.map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` · ${s.city}` : ''}</option>)}
          </select>
          <input type="month" className={t.inp} value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value)} />
        </div>
        {!stockistId ? <div className={`text-sm text-center py-6 ${t.sub}`}>Stockist choose karo</div> : !data ? (
          <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : (
          <>
            {locked && <div className="bg-emerald-900/30 border border-emerald-700/50 text-emerald-200 text-sm rounded-xl p-3">Ye statement approve ho chuka hai. Badlav sirf admin kar sakta hai.</div>}
            <div className={`text-[11px] ${t.sub}`}>Closing = Opening + Received − Sold − Return (company ko wapas, expiry / damage)</div>
            <label className={`flex items-center gap-2 text-xs ${t.sub}`}>
              <input type="checkbox" checked={onlyUsed} onChange={(e) => setOnlyUsed(e.target.checked)} /> Sirf bhare hue products dikhao
            </label>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className={t.sub}>
                  <th className="text-left py-1 pr-2">Product</th><th className="w-14">Opening</th><th className="w-14">Received</th>
                  <th className="w-14">Sold</th><th className="w-14" title="Returned to the company (expiry / damage)">Return</th><th className="w-14">Closing</th>
                </tr></thead>
                <tbody>
                  {shown.map(([r, i]) => (
                    <tr key={r.drug_id} className={`border-t ${t.row}`}>
                      <td className={`py-1.5 pr-2 ${t.text}`}>{r.name}{r.received_invoiced ? <div className={`text-[10px] ${t.sub}`}>invoiced {r.received_invoiced}</div> : null}</td>
                      {['opening', 'received', 'sales_qty', 'returns_qty'].map((k) => (
                        <td key={k} className="px-0.5"><input inputMode="numeric" disabled={locked} className={t.cell} value={r[k]} onChange={(e) => set(i, k, e.target.value)} /></td>
                      ))}
                      <td className={`text-center font-semibold ${closing(r) < 0 ? 'text-red-400' : t.text}`}>{closing(r)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {onlyUsed && !shown.length && <div className={`text-sm text-center py-4 ${t.sub}`}>Koi product nahi bhara. Checkbox hatao saare products dekhne ke liye.</div>}
            </div>
            <input className={t.inp} placeholder="Note" value={notes} disabled={locked} onChange={(e) => setNotes(e.target.value)} />
          </>
        )}
      </div>
      {data && !locked && (
        <div className={`fixed bottom-0 left-0 right-0 p-4 ${t.head}`}>
          <div className="max-w-3xl mx-auto">
            <div className={`text-sm mb-2 flex justify-between ${t.sub}`}><span>{monthLabel(month)} · secondary sale value (PTS)</span><span className={`font-bold ${t.text}`}>{money(value)}</span></div>
            <button onClick={save} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-3 rounded-xl">{saving ? 'Saving…' : 'Save statement'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
