import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { money } from '../../utils/fieldForce';
import { useT } from '../../utils/i18n';

export default function FieldCatalogPage() {
  const { t: tr } = useT();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(null);

  useEffect(() => {
    api.get('/catalogue').then((r) => setRows(r.data)).catch(() => toast.error('Catalogue load nahi hua')).finally(() => setLoading(false));
  }, []);

  const q = search.trim().toLowerCase();
  const shown = rows.filter((p) => !q || [p.name, p.composition, p.category, p.division].some((v) => v && v.toLowerCase().includes(q)));

  const share = (p) => {
    const lines = [
      `*${p.name}*`, p.composition && `Composition: ${p.composition}`, p.pack_size && `Pack: ${p.pack_size}`,
      p.mrp && `MRP: ${money(p.mrp)}`, p.description, p.brochure_url && `Brochure: ${p.brochure_url}`,
    ].filter(Boolean);
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
  };

  return (
    <div className="p-4 max-w-lg mx-auto">
      <h1 className="text-xl font-bold text-white mb-3">{tr('Product catalogue')}</h1>
      <input className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm mb-4 focus:outline-none focus:border-blue-500"
        placeholder="Search name, composition…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {loading ? (
        <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : shown.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center text-slate-400 text-sm">Koi product nahi mila</div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {shown.map((p) => (
            <button key={p.id} onClick={() => setOpen(p)} className="bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl overflow-hidden text-left">
              <div className="aspect-square bg-slate-900 flex items-center justify-center">
                {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" className="w-full h-full object-contain" /> : <span className="text-4xl">💊</span>}
              </div>
              <div className="p-2.5">
                <div className="text-white text-sm font-medium line-clamp-2">{p.name}</div>
                <div className="text-slate-400 text-[11px] truncate">{p.pack_size || p.category || ''}</div>
                {p.mrp && <div className="text-blue-300 text-xs mt-0.5">MRP {money(p.mrp)}</div>}
              </div>
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={() => setOpen(null)}>
          <div className="bg-slate-800 w-full sm:max-w-lg max-h-[90vh] overflow-auto rounded-t-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            {open.image_url && <img src={open.image_url} alt={open.name} className="w-full max-h-72 object-contain bg-slate-900" />}
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-white text-lg font-semibold">{open.name}</h2>
                <button onClick={() => setOpen(null)} className="text-slate-400 text-2xl leading-none">×</button>
              </div>
              {open.composition && <div className="text-slate-300 text-sm mt-1"><span className="text-slate-500">Composition:</span> {open.composition}</div>}
              <div className="flex flex-wrap gap-2 mt-2 text-xs">
                {open.pack_size && <span className="bg-slate-700 text-slate-200 px-2 py-1 rounded-lg">📦 {open.pack_size}</span>}
                {open.category && <span className="bg-slate-700 text-slate-200 px-2 py-1 rounded-lg">{open.category}</span>}
                {open.division && <span className="bg-slate-700 text-slate-200 px-2 py-1 rounded-lg">{open.division}</span>}
                {open.gst_percent !== null && open.gst_percent !== undefined && <span className="bg-slate-700 text-slate-200 px-2 py-1 rounded-lg">GST {Number(open.gst_percent)}%</span>}
              </div>
              <div className="grid grid-cols-4 gap-2 mt-3">
                {[['MRP', open.mrp], ['PTR', open.ptr], ['PTS', open.pts], ['PTD', open.ptd]].map(([l, v]) => (
                  <div key={l} className="bg-slate-900 rounded-lg p-2 text-center">
                    <div className="text-slate-500 text-[10px]">{l}</div>
                    <div className="text-white text-sm">{v ? money(v) : '—'}</div>
                  </div>
                ))}
              </div>
              {open.description && <p className="text-slate-300 text-sm mt-3 whitespace-pre-line">{open.description}</p>}
              <div className="grid grid-cols-2 gap-2 mt-4">
                {open.brochure_url ? (
                  <a href={open.brochure_url} target="_blank" rel="noopener noreferrer" className="bg-blue-600 text-white text-sm text-center py-2.5 rounded-xl">📄 Brochure</a>
                ) : <span className="bg-slate-700 text-slate-500 text-sm text-center py-2.5 rounded-xl">No brochure</span>}
                <button onClick={() => share(open)} className="bg-emerald-600 text-white text-sm py-2.5 rounded-xl">Share on WhatsApp</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
