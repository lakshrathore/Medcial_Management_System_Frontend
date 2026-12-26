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
  const [catalogue, setCatalogue] = useState(null);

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
                    {!d.is_sample && <button className={btn.icon} onClick={() => setCatalogue(d)} aria-label="Catalogue" title="Catalogue: photo, composition, brochure">{d.image_url ? '🖼️' : '📷'}</button>}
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

      {catalogue && <CatalogueModal drug={catalogue} onClose={() => setCatalogue(null)} onSaved={load} />}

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

/** Catalogue details the salesmen see in the field app (photo, composition, brochure …) */
function CatalogueModal({ drug, onClose, onSaved }) {
  const [f, setF] = useState({
    composition: drug.composition || '', pack_size: drug.pack_size || '', category: drug.category || '',
    gst_percent: drug.gst_percent ?? '', description: drug.description || '', brochure_url: drug.brochure_url || '',
  });
  const [image, setImage] = useState(drug.image_url || '');
  const [busy, setBusy] = useState('');
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    setBusy('save');
    try { await api.put(`/drugs/${drug.id}/catalogue`, f); toast.success('Catalogue saved'); onSaved(); onClose(); } catch (e) { toast.error(errMsg(e, 'Save failed')); }
    setBusy('');
  };
  const upload = async (kind, file) => {
    if (!file) return;
    setBusy(kind);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await api.post(`/drugs/${drug.id}/${kind}`, fd);
      if (kind === 'image') setImage(r.data.url); else setF((p) => ({ ...p, brochure_url: r.data.url }));
      toast.success(kind === 'image' ? 'Photo uploaded' : 'Brochure uploaded');
      onSaved();
    } catch (e) { toast.error(errMsg(e, 'Upload failed')); }
    setBusy('');
  };
  const removeImage = async () => {
    try { await api.delete(`/drugs/${drug.id}/image`); setImage(''); onSaved(); } catch (e) { toast.error(errMsg(e, 'Error')); }
  };
  const label = 'text-slate-300 text-sm font-medium block mb-1.5';

  return (
    <Modal title={`Catalogue · ${drug.name}`} onClose={onClose} size="lg"
      footer={(
        <>
          <button className={btn.ghost} onClick={onClose}>Cancel</button>
          <button className={btn.primary} onClick={save} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save'}</button>
        </>
      )}>
      <div className="space-y-4">
        <div className="flex gap-4 items-start">
          <div className="w-28 h-28 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
            {image ? <img src={image} alt="" className="w-full h-full object-contain" /> : <span className="text-3xl">💊</span>}
          </div>
          <div className="space-y-2 text-sm">
            <label className={`${btn.ghost} cursor-pointer inline-block`}>
              {busy === 'image' ? 'Uploading…' : image ? 'Change photo' : 'Upload photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload('image', e.target.files?.[0])} />
            </label>
            {image && <button className="text-red-300 text-xs block" onClick={removeImage}>Remove photo</button>}
            <div className="text-slate-500 text-xs">JPG / PNG / WebP up to 5 MB. Shown to salesmen in the catalogue.</div>
          </div>
        </div>
        <div>
          <label className={label}>Composition</label>
          <input className={inputCls} value={f.composition} onChange={set('composition')} placeholder="e.g. Calcium 500 mg, Vitamin D3 …" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div><label className={label}>Pack size</label><input className={inputCls} value={f.pack_size} onChange={set('pack_size')} placeholder="1 L" /></div>
          <div><label className={label}>Category</label><input className={inputCls} value={f.category} onChange={set('category')} placeholder="Liver tonic" /></div>
          <div><label className={label}>GST %</label><input className={inputCls} type="number" min="0" max="100" value={f.gst_percent} onChange={set('gst_percent')} /></div>
        </div>
        <div>
          <label className={label}>Description / benefits</label>
          <textarea className={inputCls} rows={4} value={f.description} onChange={set('description')} />
        </div>
        <div>
          <label className={label}>Brochure (PDF)</label>
          <div className="flex gap-2 items-center">
            <input className={inputCls} value={f.brochure_url} onChange={set('brochure_url')} placeholder="https://… or upload a PDF" />
            <label className={`${btn.ghost} cursor-pointer whitespace-nowrap`}>
              {busy === 'brochure' ? 'Uploading…' : 'Upload PDF'}
              <input type="file" accept="application/pdf" className="hidden" onChange={(e) => upload('brochure', e.target.files?.[0])} />
            </label>
          </div>
          {f.brochure_url && <a href={f.brochure_url} target="_blank" rel="noopener noreferrer" className="text-blue-300 text-xs">Open brochure</a>}
        </div>
      </div>
    </Modal>
  );
}
