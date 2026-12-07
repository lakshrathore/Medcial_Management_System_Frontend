import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import { btn, card, cms, errMsg, Modal } from './ui';

// ─── File format (same order as the backend's productImport.js COLUMNS) ──────
// One row per pack size. Product details only need to be on the product's first row.
export const COLUMNS = [
  ['category', 'Category name. A new name creates the category.', 'Liquid'],
  ['product_name', 'Required. An existing product with this name is updated, otherwise a new one is created.', 'Sample Liver Tonic'],
  ['slug', 'Optional web address (yoursite.com/products/…). Empty = made from the name. If filled, the product is matched by it, so you can rename a product.', 'sample-liver-tonic'],
  ['short_description', 'Card text on the products page.', 'Herbal liver tonic…'],
  ['image', 'Optional. Full image link (https://…) or the file name of an image already uploaded in the admin.', ''],
  ['featured', 'yes / no: show on the home page.', 'no'],
  ['detail_title', 'Detail page title (optional).', ''],
  ['composition_label', 'Detail page small label.', 'Composition'],
  ['composition_heading', 'Detail page heading.', 'Each 10 ml contains'],
  ['composition', 'Detail page bold composition line.', 'Kasni 200 mg · Bhringraj 150 mg'],
  ['specs', 'Detail page tick list. Separate points with |', 'Dose: 50 ml daily | Pack: 1 L bottle'],
  ['whatsapp_message', 'Custom WhatsApp enquiry message (optional).', ''],
  ['seo_description', 'Search engine description (optional).', ''],
  ['active', 'yes / no: no hides the product from the website.', 'yes'],
  ['pack_size', 'Pack size, e.g. 500 ml, 1 L, 10 boluses. Each pack size is its own row.', '1 L'],
  ['sku', 'Optional pack code. If filled, the pack is matched by it.', 'BV-LT-1L'],
  ['price', 'Selling price in ₹. Required for a new pack.', '400'],
  ['mrp', 'Optional MRP in ₹ (not lower than price). Shown struck out with % off.', '480'],
  ['in_stock', 'yes / no: no = customers cannot order this pack.', 'yes'],
];
const KEYS = COLUMNS.map(([k]) => k);

// Clearly named sample products, so importing the sample unchanged never touches real products.
const SAMPLE = [
  {
    category: 'Liquid', product_name: 'Sample Liver Tonic', short_description: 'Herbal liver tonic for better digestion and milk yield',
    featured: 'no', detail_title: 'Sample Liver Tonic (Liquid)', composition_label: 'Composition', composition_heading: 'Each 10 ml contains',
    composition: 'Kasni 200 mg · Bhringraj 150 mg · Punarnava 100 mg', specs: 'Cattle: 50 ml twice daily | Sheep & goat: 10 ml twice daily | Shake well before use',
    whatsapp_message: 'Hello, I want to order Sample Liver Tonic', seo_description: 'Herbal liver tonic for cattle, buffalo, sheep and goat',
    active: 'yes', pack_size: '500 ml', sku: 'SMP-LT-500', price: '220', mrp: '260', in_stock: 'yes',
  },
  { product_name: 'Sample Liver Tonic', pack_size: '1 L', sku: 'SMP-LT-1L', price: '400', mrp: '480', in_stock: 'yes' },
  { product_name: 'Sample Liver Tonic', pack_size: '5 L', sku: 'SMP-LT-5L', price: '1850', mrp: '2200', in_stock: 'yes' },
  {
    category: 'Bolus', product_name: 'Sample Pain Relief Bolus', short_description: 'Fast relief from pain, fever and swelling',
    featured: 'yes', composition_label: 'Composition', composition_heading: 'Each bolus contains', composition: 'Meloxicam 100 mg · Paracetamol 1500 mg',
    specs: 'Administration: Oral | Presentation: 2 boli in a strip | Large animals: 1 bolus BID', active: 'yes',
    pack_size: '10 boluses', sku: 'SMP-PR-10', price: '180', mrp: '210', in_stock: 'yes',
  },
  {
    category: 'Injection', product_name: 'Sample Antibiotic Injection', short_description: 'Broad spectrum antibiotic injection',
    featured: 'no', specs: 'Route: Intramuscular | Dose: as directed by the veterinarian', active: 'yes',
    pack_size: '30 ml', sku: 'SMP-AB-30', price: '145', mrp: '175', in_stock: 'no',
  },
  { product_name: 'Sample Antibiotic Injection', pack_size: '100 ml', sku: 'SMP-AB-100', price: '420', mrp: '495', in_stock: 'yes' },
];

// Other header spellings people use → our column
const ALIASES = {
  name: 'product_name', product: 'product_name', title: 'product_name', category_name: 'category', description: 'short_description',
  web_address: 'slug', address: 'slug', url: 'slug', image_url: 'image', photo: 'image', is_featured: 'featured',
  composition_eyebrow: 'composition_label', tick_list: 'specs', enquiry_message: 'whatsapp_message', meta_description: 'seo_description',
  is_active: 'active', status: 'active', pack: 'pack_size', size: 'pack_size', pack_label: 'pack_size', code: 'sku', pack_code: 'sku',
  selling_price: 'price', sale_price: 'price', rate: 'price', price_rs: 'price', mrp_rs: 'mrp', stock: 'in_stock', instock: 'in_stock',
};
const normHeader = (h) => {
  const k = String(h || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return KEYS.includes(k) ? k : ALIASES[k] || null;
};

// ─── CSV ─────────────────────────────────────────────────────────────────────
export function parseCsv(input) {
  const text = input.replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const cell = (v) => {
  const t = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
// BOM so Excel opens ₹ and other symbols correctly
const toCsv = (rows) => `﻿${[KEYS.join(','), ...rows.map((r) => KEYS.map((k) => cell(r[k])).join(','))].join('\r\n')}\r\n`;

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Excel's plain "CSV" is saved in the Windows code page, "CSV UTF-8" in UTF-8: accept both. */
async function readText(file) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
}

function fileToRows(text) {
  const table = parseCsv(text);
  if (table.length < 2) throw new Error('The file is empty. Keep the header row and add one row per pack size.');
  const header = table[0].map(normHeader);
  const unknown = table[0].filter((h, i) => String(h).trim() && !header[i]);
  if (!header.includes('product_name')) throw new Error('Column “product_name” not found. Start from the sample file and keep its first row (the headings).');
  const rows = [];
  table.slice(1).forEach((cells, i) => {
    const r = { __row: i + 2 };
    header.forEach((k, j) => { if (k && cells[j] !== undefined && r[k] === undefined) r[k] = cells[j]; });
    if (KEYS.some((k) => String(r[k] ?? '').trim())) rows.push(r);
  });
  if (!rows.length) throw new Error('No product rows found below the heading row.');
  return { rows, unknown };
}

const today = () => new Date().toISOString().slice(0, 10);

// ─── UI ──────────────────────────────────────────────────────────────────────
const STAT_LABELS = [
  ['products_created', 'new products'], ['products_updated', 'products updated'], ['categories_created', 'new categories'],
  ['packs_created', 'new packs / prices'], ['packs_updated', 'packs / prices updated'],
];

export function ProductImportButtons({ onImported }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const exportAll = async () => {
    setBusy(true);
    try {
      const r = await api.get(cms('/products/export'));
      if (!r.data.length) toast('No products yet. Download the sample file instead.');
      else { download(`products-${today()}.csv`, toCsv(r.data)); toast.success(`${r.data.length} row(s) exported`); }
    } catch (e) { toast.error(errMsg(e, 'Export failed')); }
    setBusy(false);
  };

  return (
    <>
      <button className={btn.ghost} onClick={() => download('product-import-sample.csv', toCsv(SAMPLE))}>⬇ Sample file</button>
      <button className={btn.ghost} onClick={exportAll} disabled={busy}>⬇ Export products</button>
      <button className={btn.primary} onClick={() => setOpen(true)}>⬆ Import products</button>
      {open && <ImportModal onClose={() => setOpen(false)} onImported={onImported} onExport={exportAll} />}
    </>
  );
}

function ImportModal({ onClose, onImported, onExport }) {
  const fileRef = useRef(null);
  const [file, setFile] = useState(null); // { name, rows, unknown }
  const [check, setCheck] = useState(null); // dry-run result
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [showHelp, setShowHelp] = useState(false);

  const pick = async (f) => {
    setCheck(null); setDone(null); setFile(null);
    if (!f) return;
    if (/\.(xlsx|xls|ods)$/i.test(f.name)) {
      toast.error('Please save the sheet as CSV first: in Excel, File → Save As → “CSV UTF-8 (Comma delimited)”.', { duration: 7000 });
      return;
    }
    setBusy(true);
    try {
      const parsed = fileToRows(await readText(f));
      setFile({ name: f.name, ...parsed });
      const r = await api.post(cms('/products/import'), { rows: parsed.rows, dry_run: true });
      setCheck(r.data);
    } catch (e) { toast.error(e.response ? errMsg(e, 'Could not check the file') : e.message, { duration: 6000 }); }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const runImport = async () => {
    setBusy(true);
    try {
      const r = await api.post(cms('/products/import'), { rows: file.rows, dry_run: false });
      if (r.data.saved) {
        setDone(r.data);
        toast.success('Products imported');
        onImported?.();
      } else { setCheck(r.data); toast.error('Nothing was saved: fix the rows below and try again.'); }
    } catch (e) { toast.error(errMsg(e, 'Import failed')); }
    setBusy(false);
  };

  const stats = (done || check)?.stats;
  const ok = check && !check.error_count;

  return (
    <Modal title="Import products from a spreadsheet" onClose={onClose} size="xl"
      footer={done ? <button className={btn.primary} onClick={onClose}>Done</button> : (
        <>
          <button className={btn.ghost} onClick={onClose}>Cancel</button>
          <button className={btn.primary} disabled={!ok || busy} onClick={runImport}>
            {busy && file ? 'Working…' : ok ? `Import ${check.stats.rows} row(s)` : 'Import'}
          </button>
        </>
      )}>
      {done ? (
        <div className="text-center py-6">
          <div className="text-4xl mb-2">✅</div>
          <h3 className="text-white font-semibold text-lg mb-3">Import complete</h3>
          <StatList stats={stats} />
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <ol className="text-slate-300 space-y-1.5 list-decimal pl-5">
            <li>
              Download the <button className="text-blue-400 hover:underline" onClick={() => download('product-import-sample.csv', toCsv(SAMPLE))}>sample file</button>
              {' '}(or <button className="text-blue-400 hover:underline" onClick={onExport}>export your current products</button> to change prices in bulk) and open it in Excel.
            </li>
            <li><b>One row per pack size.</b> A product with 3 pack sizes has 3 rows; its details only need to be on the first row.</li>
            <li>Save as <b>CSV UTF-8 (Comma delimited)</b> and choose it below. You will see a check before anything is saved.</li>
          </ol>
          <div className="text-slate-400 text-xs bg-slate-900/50 border border-slate-700 rounded-xl p-3">
            Existing products are matched by name (or web address), packs by pack size (or SKU). Empty cells keep the current value.
            Nothing is ever deleted. If any row has a problem, nothing is saved.
            {' '}<button className="text-blue-400 hover:underline" onClick={() => setShowHelp((v) => !v)}>{showHelp ? 'Hide' : 'Show'} all columns</button>
          </div>
          {showHelp && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className="text-slate-400 text-left"><th className="py-1 pr-3">Column</th><th className="py-1 pr-3">What to fill</th><th className="py-1">Example</th></tr></thead>
                <tbody>
                  {COLUMNS.map(([k, d, ex]) => (
                    <tr key={k} className="border-t border-slate-700/60 align-top">
                      <td className="py-1.5 pr-3 font-mono text-blue-300 whitespace-nowrap">{k}</td>
                      <td className="py-1.5 pr-3 text-slate-300">{d}</td>
                      <td className="py-1.5 text-slate-400">{ex}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <label className={`${card} border-dashed flex flex-col items-center justify-center gap-1 py-6 cursor-pointer hover:border-blue-500 transition`}>
            <input ref={fileRef} type="file" accept=".csv,.txt,text/csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
            <span className="text-2xl">📄</span>
            <span className="text-white font-medium">{file ? file.name : 'Choose CSV file'}</span>
            <span className="text-slate-500 text-xs">{busy && !check ? 'Checking…' : file ? `${file.rows.length} row(s) read · click to choose another file` : 'Up to 2000 rows'}</span>
          </label>

          {file?.unknown?.length > 0 && (
            <p className="text-amber-300 text-xs">Ignored unknown column(s): {file.unknown.join(', ')}</p>
          )}

          {check && (
            <div className={`rounded-xl p-4 border ${ok ? 'border-emerald-700/60 bg-emerald-900/15' : 'border-red-700/60 bg-red-900/15'}`}>
              <p className={`font-semibold mb-2 ${ok ? 'text-emerald-300' : 'text-red-300'}`}>
                {ok ? '✓ File looks good. Click “Import” to save:' : `✕ ${check.error_count} problem(s) found. Fix them in the file and choose it again. Nothing has been saved.`}
              </p>
              {ok ? <StatList stats={stats} /> : (
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full text-xs">
                    <tbody>
                      {check.errors.map((e) => (
                        <tr key={`${e.row}-${e.message}`} className="border-t border-red-900/40">
                          <td className="py-1 pr-3 text-red-200 whitespace-nowrap">Row {e.row}</td>
                          <td className="py-1 text-slate-200">{e.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {check.error_count > check.errors.length && <p className="text-slate-400 text-xs mt-2">…and {check.error_count - check.errors.length} more</p>}
                </div>
              )}
            </div>
          )}

          {file && (
            <div className="overflow-x-auto">
              <p className="text-slate-400 text-xs mb-1">Preview (first {Math.min(file.rows.length, 8)} rows)</p>
              <table className="w-full text-xs">
                <thead><tr className="text-slate-400 text-left">{['Row', 'Category', 'Product', 'Pack', 'Price', 'MRP', 'In stock'].map((h) => <th key={h} className="py-1 pr-3 font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {file.rows.slice(0, 8).map((r) => (
                    <tr key={r.__row} className="border-t border-slate-700/60 text-slate-300">
                      <td className="py-1 pr-3 text-slate-500">{r.__row}</td>
                      <td className="py-1 pr-3">{r.category}</td>
                      <td className="py-1 pr-3 text-white">{r.product_name}</td>
                      <td className="py-1 pr-3">{r.pack_size}</td>
                      <td className="py-1 pr-3">{r.price && `₹${r.price}`}</td>
                      <td className="py-1 pr-3">{r.mrp && `₹${r.mrp}`}</td>
                      <td className="py-1 pr-3">{r.in_stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function StatList({ stats }) {
  const items = STAT_LABELS.filter(([k]) => stats?.[k]);
  if (!items.length) return <p className="text-slate-300">No changes.</p>;
  return (
    <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
      {items.map(([k, l]) => (
        <span key={k} className="bg-slate-700/70 text-slate-100 rounded-lg px-2.5 py-1 text-xs"><b>{stats[k]}</b> {l}</span>
      ))}
    </div>
  );
}
