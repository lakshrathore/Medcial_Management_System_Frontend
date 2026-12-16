import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import { btn, card, errMsg, Modal } from '../website/ui';
import { parseCsv } from '../website/ProductImport';
import { IMPORT_TYPES } from './importTypes';

// ─── CSV helpers ─────────────────────────────────────────────────────────────
const cell = (v) => {
  const t = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** Headings in the client's style; BOM so Excel opens ₹ and Hindi text correctly. */
function toCsv(type, rows) {
  const t = IMPORT_TYPES[type];
  const head = t.columns.map(([, h]) => cell(h)).join(',');
  const body = rows.map((r) => t.columns.map(([k]) => cell(r[k])).join(','));
  return `﻿${[head, ...body].join('\r\n')}\r\n`;
}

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

const normHeader = (type, h) => {
  const t = IMPORT_TYPES[type];
  const k = String(h || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!k) return null;
  if (t.columns.some(([c]) => c === k)) return k;
  return t.aliases[k] || null;
};

function fileToRows(type, text) {
  const t = IMPORT_TYPES[type];
  const keys = t.columns.map(([k]) => k);
  const table = parseCsv(text);
  // the heading row is the first row that has the required column (some sheets have a title above it)
  const headIdx = table.findIndex((r) => r.some((h) => normHeader(type, h) === t.required));
  if (headIdx < 0) {
    const label = t.columns.find(([k]) => k === t.required)[1];
    throw new Error(`Column “${label}” not found. Start from the sample file and keep its heading row.`);
  }
  const header = table[headIdx].map((h) => normHeader(type, h));
  const unknown = table[headIdx].filter((h, i) => String(h).trim() && !header[i]);
  const rows = [];
  table.slice(headIdx + 1).forEach((cells, i) => {
    const r = { __row: headIdx + i + 2 };
    header.forEach((k, j) => { if (k && cells[j] !== undefined && r[k] === undefined) r[k] = cells[j]; });
    if (keys.some((k) => String(r[k] ?? '').trim())) rows.push(r);
  });
  if (!rows.length) throw new Error('No data rows found below the heading row.');
  return { rows, unknown };
}

const today = () => new Date().toISOString().slice(0, 10);
const sampleName = (type) => `${type}-import-sample.csv`;
export const downloadSample = (type) => download(sampleName(type), toCsv(type, IMPORT_TYPES[type].sample));

export async function exportData(type) {
  try {
    const r = await api.get(`/imports/${type}/export`);
    if (!r.data.length) toast(`No ${IMPORT_TYPES[type].title.toLowerCase()} yet. Download the sample file instead.`);
    else { download(`${type}-${today()}.csv`, toCsv(type, r.data)); toast.success(`${r.data.length} row(s) exported`); }
  } catch (e) { toast.error(errMsg(e, 'Export failed')); }
}

// ─── Buttons (used on each page and on Admin → Import Data) ──────────────────
export function ImportButtons({ type, onImported, compact }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const runExport = async () => { setBusy(true); await exportData(type); setBusy(false); };
  return (
    <>
      <button className={btn.ghost} onClick={() => downloadSample(type)}>⬇ Sample{compact ? '' : ' file'}</button>
      <button className={btn.ghost} onClick={runExport} disabled={busy}>⬇ Export</button>
      <button className={btn.primary} onClick={() => setOpen(true)}>⬆ Import</button>
      {open && <ImportModal type={type} onClose={() => setOpen(false)} onImported={onImported} onExport={runExport} />}
    </>
  );
}

function ImportModal({ type, onClose, onImported, onExport }) {
  const t = IMPORT_TYPES[type];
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
      toast.error('Please save the sheet as CSV first: in Excel, File → Save As → “CSV UTF-8 (Comma delimited)”.', { duration: 8000 });
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setBusy(true);
    try {
      const parsed = fileToRows(type, await readText(f));
      setFile({ name: f.name, ...parsed });
      const r = await api.post(`/imports/${type}`, { rows: parsed.rows, dry_run: true });
      setCheck(r.data);
    } catch (e) { toast.error(e.response ? errMsg(e, 'Could not check the file') : e.message, { duration: 6000 }); }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const runImport = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/imports/${type}`, { rows: file.rows, dry_run: false });
      if (r.data.saved) {
        setDone(r.data);
        toast.success(`${t.title} imported`);
        onImported?.();
      } else { setCheck(r.data); toast.error('Nothing was saved: fix the rows below and try again.'); }
    } catch (e) { toast.error(errMsg(e, 'Import failed')); }
    setBusy(false);
  };

  const result = done || check;
  const ok = check && !check.error_count && check.stats.rows > 0;
  const label = (k) => t.columns.find(([c]) => c === k)?.[1] || k;

  return (
    <Modal title={`Import ${t.title.toLowerCase()} from a spreadsheet`} onClose={onClose} size="xl"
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
          <StatList type={type} stats={result.stats} />
          {t.note && result.stats.created > 0 && <p className="text-amber-200 text-xs mt-4 max-w-lg mx-auto">{t.note}</p>}
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <ol className="text-slate-300 space-y-1.5 list-decimal pl-5">
            <li>
              Download the <button className="text-blue-400 hover:underline" onClick={() => downloadSample(type)}>sample file</button>
              {' '}(or <button className="text-blue-400 hover:underline" onClick={onExport}>export the current list</button> to change it in bulk) and open it in Excel.
              {' '}The client's own sample sheet works too.
            </li>
            <li>{t.intro}</li>
            <li>Save as <b>CSV UTF-8 (Comma delimited)</b> and choose it below. You will see a check before anything is saved.</li>
          </ol>
          {t.note && <p className="text-amber-200/90 text-xs bg-amber-900/15 border border-amber-800/40 rounded-xl p-3">{t.note}</p>}
          <div className="text-slate-400 text-xs bg-slate-900/50 border border-slate-700 rounded-xl p-3">
            Empty cells keep the current value. Nothing is ever deleted. If any row has a problem, nothing is saved.
            {' '}<button className="text-blue-400 hover:underline" onClick={() => setShowHelp((v) => !v)}>{showHelp ? 'Hide' : 'Show'} all columns</button>
          </div>
          {showHelp && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className="text-slate-400 text-left"><th className="py-1 pr-3">Column</th><th className="py-1 pr-3">What to fill</th><th className="py-1">Example</th></tr></thead>
                <tbody>
                  {t.columns.map(([k, h, d, ex]) => (
                    <tr key={k} className="border-t border-slate-700/60 align-top">
                      <td className="py-1.5 pr-3 font-mono text-blue-300 whitespace-nowrap">{h}</td>
                      <td className="py-1.5 pr-3 text-slate-300">{d}</td>
                      <td className="py-1.5 text-slate-400">{ex}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <label className={`${card} border-dashed flex flex-col items-center justify-center gap-1 py-6 cursor-pointer hover:border-blue-500 transition`}>
            <input ref={fileRef} type="file" accept=".csv,.txt,text/csv,.xls,.xlsx" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
            <span className="text-2xl">📄</span>
            <span className="text-white font-medium">{file ? file.name : 'Choose CSV file'}</span>
            <span className="text-slate-500 text-xs">{busy && !check ? 'Checking…' : file ? `${file.rows.length} row(s) read · click to choose another file` : 'Up to 5000 rows'}</span>
          </label>

          {file?.unknown?.length > 0 && (
            <p className="text-amber-300 text-xs">Ignored unknown column(s): {file.unknown.join(', ')}</p>
          )}

          {check && (
            <div className={`rounded-xl p-4 border ${ok ? 'border-emerald-700/60 bg-emerald-900/15' : 'border-red-700/60 bg-red-900/15'}`}>
              <p className={`font-semibold mb-2 ${ok ? 'text-emerald-300' : 'text-red-300'}`}>
                {ok ? '✓ File looks good. Click “Import” to save:'
                  : check.error_count ? `✕ ${check.error_count} problem(s) found. Fix them in the file and choose it again. Nothing has been saved.`
                    : '✕ No rows to import in this file.'}
              </p>
              {check.error_count ? (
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
              ) : <StatList type={type} stats={check.stats} />}
            </div>
          )}

          {file && (
            <div className="overflow-x-auto">
              <p className="text-slate-400 text-xs mb-1">Preview (first {Math.min(file.rows.length, 8)} rows)</p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 text-left">
                    <th className="py-1 pr-3 font-medium">Row</th>
                    {t.preview.map((k) => <th key={k} className="py-1 pr-3 font-medium">{label(k)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {file.rows.slice(0, 8).map((r) => (
                    <tr key={r.__row} className="border-t border-slate-700/60 text-slate-300">
                      <td className="py-1 pr-3 text-slate-500">{r.__row}</td>
                      {t.preview.map((k, i) => <td key={k} className={`py-1 pr-3 ${i === 0 ? 'text-white' : ''}`}>{r[k]}</td>)}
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

function StatList({ type, stats }) {
  const items = IMPORT_TYPES[type].stats.filter(([k]) => stats?.[k]);
  return (
    <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
      {items.length ? items.map(([k, l]) => (
        <span key={k} className="bg-slate-700/70 text-slate-100 rounded-lg px-2.5 py-1 text-xs"><b>{stats[k]}</b> {l}</span>
      )) : <span className="text-slate-300">No changes.</span>}
      {stats?.skipped > 0 && <span className="text-slate-400 rounded-lg px-2.5 py-1 text-xs">{stats.skipped} empty / heading row(s) skipped</span>}
    </div>
  );
}
