import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import {
  btn, card, errMsg, inputCls, Modal, PageTitle, Spinner, Tabs,
} from './website/ui';
import { ImportButtons } from './import/DataImport';

const EMPTY = { name: '', mrp: '', pts: '', ptr: '', ptd: '', division: '', is_sample: 0 };
const rs = (v) => (v === null || v === undefined || v === '' ? '–' : `₹${Number(v).toLocaleString('en-IN')}`);

/** Admin → Drugs: the company's product list with MRP and trade prices (PTS / PTR / PTD), plus free samples. */
export default function DrugsPage() {
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState('products');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // { id?, ...form }
  const [saving, setSaving] = useState(false);

  const load = () => api.get('/drugs').then((r) => setRows(r.data)).catch((e) => { toast.error(errMsg(e, 'Load failed')); setRows([]); });
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!editing.name.trim()) return toast.error('Product name is required');
    setSaving(true);
    try {
      if (editing.id) await api.put(`/drugs/${editing.id}`, editing);
      else await api.post('/drugs', editing);
      toast.success('Saved');
      setEditing(null); load();
    } catch (e) { toast.error(errMsg(e, 'Could not save')); }
    setSaving(false);
  };

  const remove = async (d) => {
    if (!window.confirm(`Remove “${d.name}” from the drug list?`)) return;
    try { await api.delete(`/drugs/${d.id}`); toast.success('Removed'); load(); } catch (e) { toast.error(errMsg(e, 'Could not remove')); }
  };

  const q = search.trim().toLowerCase();
  const list = (rows || []).filter((d) => (tab === 'samples' ? d.is_sample : !d.is_sample)
    && (!q || d.name.toLowerCase().includes(q) || (d.division || '').toLowerCase().includes(q)));
  const counts = { products: (rows || []).filter((d) => !d.is_sample).length, samples: (rows || []).filter((d) => d.is_sample).length };
  const set = (k) => (e) => setEditing((p) => ({ ...p, [k]: e.target.value }));

  return (
    <div>
      <PageTitle title="Drugs" subtitle="Product list with MRP and trade prices. PTS = price to stockist, PTR = price to retailer, PTD = price to distributor.">
        <ImportButtons type="drugs" onImported={load} />
        <button className={btn.primary} onClick={() => setEditing({ ...EMPTY, is_sample: tab === 'samples' ? 1 : 0 })}>+ Add drug</button>
      </PageTitle>

      <div className="flex flex-wrap items-center gap-3 mb-1">
        <Tabs tabs={[['products', `Products (${counts.products})`], ['samples', `Free samples (${counts.samples})`]]} value={tab} onChange={setTab} />
        <input type="text" placeholder="Search name or division…" value={search} onChange={(e) => setSearch(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-blue-500 w-full sm:w-64 mb-5" />
      </div>

      {!rows ? <Spinner /> : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 text-left border-b border-slate-700">
                <th className="px-4 py-3 font-medium">Product</th>
                {tab === 'products' && ['MRP', 'PTS', 'PTR', 'PTD'].map((h) => <th key={h} className="px-3 py-3 font-medium text-right">{h}</th>)}
                <th className="px-3 py-3 font-medium">Division</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {list.length === 0 && (
                <tr><td colSpan={7} className="text-center text-slate-400 py-10">{q ? 'No match' : 'Nothing here yet. Add one, or use ⬆ Import.'}</td></tr>
              )}
              {list.map((d) => (
                <tr key={d.id} className="border-t border-slate-700/60 hover:bg-slate-700/30">
                  <td className="px-4 py-2.5 text-white">{d.name}</td>
                  {tab === 'products' && [d.mrp, d.pts, d.ptr, d.ptd].map((v, i) => <td key={i} className="px-3 py-2.5 text-right text-slate-300 whitespace-nowrap">{rs(v)}</td>)}
                  <td className="px-3 py-2.5 text-slate-400">{d.division || '–'}</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <button className={btn.icon} onClick={() => setEditing({ ...EMPTY, ...d, mrp: d.mrp ?? '', pts: d.pts ?? '', ptr: d.ptr ?? '', ptd: d.ptd ?? '', division: d.division || '' })} aria-label="Edit">✏️</button>
                    <button className={btn.icon} onClick={() => remove(d)} aria-label="Remove">🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tab === 'samples' && (
        <p className="text-slate-500 text-xs mt-3">Free samples you import are also added to the sample list the field staff choose from in visit plans and visits (Settings → Sample Products).</p>
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit drug' : 'Add drug'} onClose={() => setEditing(null)} size="md"
          footer={(
            <>
              <button className={btn.ghost} onClick={() => setEditing(null)}>Cancel</button>
              <button className={btn.primary} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </>
          )}>
          <div className="space-y-4">
            <div>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">Product name with pack size *</label>
              <input className={inputCls} value={editing.name} onChange={set('name')} placeholder="e.g. STRESS-LIV LIQ. 500ML." autoFocus />
            </div>
            <label className="flex items-center gap-2 text-slate-300 text-sm">
              <input type="checkbox" checked={!!Number(editing.is_sample)} onChange={(e) => setEditing((p) => ({ ...p, is_sample: e.target.checked ? 1 : 0 }))} />
              Free sample (no MRP needed)
            </label>
            <div className="grid grid-cols-2 gap-3">
              {[['mrp', `MRP (₹)${Number(editing.is_sample) ? '' : ' *'}`], ['pts', 'PTS (₹)'], ['ptr', 'PTR (₹)'], ['ptd', 'PTD (₹)']].map(([k, l]) => (
                <div key={k}>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">{l}</label>
                  <input className={inputCls} type="number" min="0" step="0.01" value={editing[k]} onChange={set(k)} />
                </div>
              ))}
            </div>
            <div>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">Division</label>
              <input className={inputCls} value={editing.division} onChange={set('division')} placeholder="e.g. BRIO VET PHARMA" />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
