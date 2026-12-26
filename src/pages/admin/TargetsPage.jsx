import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { downloadCsv, money, monthLabel, thisMonth } from '../../utils/fieldForce';
import { selectCls, Spinner } from './SalesOrdersPage';

const cellCls = 'w-28 bg-slate-900 border border-slate-600 text-white rounded-lg px-2 py-1.5 text-sm text-right focus:outline-none focus:border-blue-500';
const prevOf = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`;
};
const Bar = ({ pct }) => (
  <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden w-24">
    <div className={`h-full ${pct >= 100 ? 'bg-emerald-500' : pct >= 60 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, pct || 0)}%` }} />
  </div>
);

export default function TargetsPage() {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [drugs, setDrugs] = useState([]);
  const [edit, setEdit] = useState({}); // worker_id → { amount, products: [{ drug_id, qty, amount }] }
  const [orig, setOrig] = useState({}); // worker_id → [drug_id] saved
  const [expanded, setExpanded] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setData(null);
    try {
      const r = await api.get('/targets', { params: { month } });
      setData(r.data);
      const e = {}; const o = {};
      r.data.people.forEach((p) => {
        e[p.id] = {
          amount: p.target_amount ?? '',
          products: p.products.map((x) => ({ drug_id: x.drug_id, qty: x.target_qty ?? '', amount: x.target_amount ?? '' })),
        };
        o[p.id] = p.products.map((x) => x.drug_id);
      });
      setEdit(e); setOrig(o);
    } catch (err) { toast.error(err.response?.data?.message || 'Load failed'); }
  }, [month]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get('/drugs').then((r) => setDrugs(r.data.filter((d) => !d.is_sample && d.is_active !== 0))).catch(() => {}); }, []);

  const setPerson = (pid, patch) => setEdit((e) => ({ ...e, [pid]: { ...e[pid], ...patch } }));
  const setProduct = (pid, i, patch) => setEdit((e) => ({ ...e, [pid]: { ...e[pid], products: e[pid].products.map((x, j) => (j === i ? { ...x, ...patch } : x)) } }));
  const clean = (v) => String(v).replace(/[^\d.]/g, '');

  const save = async () => {
    const rows = [];
    for (const [pid, v] of Object.entries(edit)) {
      rows.push({ worker_id: Number(pid), drug_id: 0, target_amount: v.amount === '' ? null : v.amount, target_qty: null });
      const now = new Set();
      v.products.filter((x) => x.drug_id).forEach((x) => {
        now.add(Number(x.drug_id));
        rows.push({ worker_id: Number(pid), drug_id: Number(x.drug_id), target_amount: x.amount === '' ? null : x.amount, target_qty: x.qty === '' ? null : x.qty });
      });
      (orig[pid] || []).filter((d) => !now.has(d)).forEach((d) => rows.push({ worker_id: Number(pid), drug_id: d, target_amount: null, target_qty: null }));
    }
    setSaving(true);
    try { await api.put('/targets', { month, rows }); toast.success('Targets saved'); load(); } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
    setSaving(false);
  };
  const copyPrev = async () => {
    if (!window.confirm(`Copy ${monthLabel(prevOf(month))} targets into ${monthLabel(month)}? Targets already set here are kept.`)) return;
    try { const r = await api.post('/targets/copy', { from: prevOf(month), to: month }); toast.success(r.data.message); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };
  const setBasis = async (basis) => {
    try { await api.put('/settings/target-basis', { basis }); toast.success('Saved'); load(); } catch { toast.error('Error'); }
  };
  const exportCsv = () => downloadCsv(`targets-${month}.csv`,
    ['Salesman', 'Code', 'Manager', 'Target ₹', 'Achieved (orders) ₹', 'Achieved (invoices) ₹', '% (basis)', 'Product', 'Product target qty', 'Product target ₹', 'Achieved qty', 'Achieved ₹', 'Product %'],
    data.people.flatMap((p) => {
      const head = [p.name, p.code || '', p.manager_name || '', p.target_amount ?? '', p.achieved_orders, p.achieved_primary, p.percent ?? ''];
      return p.products.length ? p.products.map((x) => [...head, x.name, x.target_qty ?? '', x.target_amount ?? '', x.achieved_qty, x.achieved_amount, x.percent ?? ''])
        : [[...head, '', '', '', '', '', '']];
    }));

  const totals = data ? data.people.reduce((a, p) => ({ t: a.t + Number(p.target_amount || 0), a: a.a + p.achieved }), { t: 0, a: 0 }) : null;

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Sales Targets</h1>
      <p className="text-slate-400 text-sm mb-4">Monthly targets per salesman: an overall amount and, if you want, product-wise quantity or amount. Achievement updates by itself.</p>
      <div className="flex flex-wrap gap-2 items-center mb-4">
        <input type="month" className={selectCls} value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} />
        <button onClick={copyPrev} className="px-3 py-2 rounded-xl text-sm bg-slate-700 text-white">Copy from {monthLabel(prevOf(month))}</button>
        {data && (
          <label className="text-slate-300 text-sm flex items-center gap-2 ml-2">Achievement counts
            <select className={selectCls} value={data.basis} onChange={(e) => setBasis(e.target.value)}>
              <option value="orders">approved orders</option>
              <option value="primary">primary invoices</option>
            </select>
          </label>
        )}
        <div className="ml-auto flex gap-2">
          <button onClick={exportCsv} disabled={!data?.people.length} className="px-3 py-2 rounded-xl text-sm bg-slate-700 text-white disabled:opacity-40">⬇ Excel</button>
          <button onClick={save} disabled={saving || !data} className="px-4 py-2 rounded-xl text-sm bg-blue-600 text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save targets'}</button>
        </div>
      </div>
      {!data ? <Spinner /> : (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[['Total target', money(totals.t)], ['Achieved', money(totals.a)], ['Achievement', totals.t ? `${Math.round((totals.a / totals.t) * 1000) / 10}%` : '—']].map(([l, v]) => (
              <div key={l} className="bg-slate-800 border border-slate-700 rounded-xl p-3"><div className="text-slate-400 text-xs">{l}</div><div className="text-white text-xl font-bold">{v}</div></div>
            ))}
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
                <th className="text-left p-3">Salesman</th><th className="text-right p-3">Target ₹</th><th className="text-right p-3">Orders ₹</th>
                <th className="text-right p-3">Invoices ₹</th><th className="text-left p-3">Achievement</th><th className="p-3" />
              </tr></thead>
              <tbody>
                {data.people.map((p) => {
                  const v = edit[p.id] || { amount: '', products: [] };
                  return (
                    <React.Fragment key={p.id}>
                      <tr className="border-b border-slate-700/60">
                        <td className="p-3"><div className="text-white">{p.name}{p.role === 'manager' && <span className="text-xs text-blue-300"> · manager</span>}</div>
                          <div className="text-slate-500 text-xs">{p.code || ''}{p.manager_name ? ` · under ${p.manager_name}` : ''}</div></td>
                        <td className="p-3 text-right"><input className={cellCls} inputMode="decimal" value={v.amount} placeholder="—" onChange={(e) => setPerson(p.id, { amount: clean(e.target.value) })} /></td>
                        <td className="p-3 text-right text-slate-300">{money(p.achieved_orders)}<div className="text-slate-500 text-xs">{p.orders_count} orders</div></td>
                        <td className="p-3 text-right text-slate-300">{money(p.achieved_primary)}</td>
                        <td className="p-3"><div className="flex items-center gap-2"><Bar pct={p.percent} /><span className="text-white">{p.percent === null ? '—' : `${p.percent}%`}</span></div></td>
                        <td className="p-3 text-right"><button onClick={() => setExpanded({ ...expanded, [p.id]: !expanded[p.id] })} className="text-blue-300 text-xs whitespace-nowrap">
                          {expanded[p.id] ? 'Hide' : 'Products'}{v.products.length ? ` (${v.products.length})` : ''}</button></td>
                      </tr>
                      {expanded[p.id] && (
                        <tr className="bg-slate-900/40 border-b border-slate-700/60"><td colSpan={6} className="p-3">
                          <div className="space-y-2">
                            {v.products.map((x, i) => {
                              const ach = p.products.find((y) => y.drug_id === Number(x.drug_id));
                              return (
                                <div key={i} className="flex flex-wrap items-center gap-2">
                                  <select className={`${selectCls} min-w-[200px]`} value={x.drug_id} onChange={(e) => setProduct(p.id, i, { drug_id: e.target.value })}>
                                    <option value="">— product —</option>
                                    {drugs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                                  </select>
                                  <input className={cellCls} inputMode="numeric" placeholder="Qty" value={x.qty} onChange={(e) => setProduct(p.id, i, { qty: clean(e.target.value).replace('.', '') })} />
                                  <span className="text-slate-500 text-xs">or</span>
                                  <input className={cellCls} inputMode="decimal" placeholder="₹" value={x.amount} onChange={(e) => setProduct(p.id, i, { amount: clean(e.target.value) })} />
                                  {ach && <span className="text-slate-400 text-xs">achieved {ach.achieved_qty} pcs · {money(ach.achieved_amount)} · {ach.percent ?? 0}%</span>}
                                  <button onClick={() => setPerson(p.id, { products: v.products.filter((_, j) => j !== i) })} className="text-red-300 text-xs">Remove</button>
                                </div>
                              );
                            })}
                            <button onClick={() => setPerson(p.id, { products: [...v.products, { drug_id: '', qty: '', amount: '' }] })} className="text-blue-300 text-xs">+ Product target</button>
                          </div>
                        </td></tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {!data.people.length && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No active salesmen</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="text-slate-500 text-xs mt-2">Leave a box empty to remove that target. Remember to press Save targets.</p>
        </>
      )}
    </div>
  );
}
