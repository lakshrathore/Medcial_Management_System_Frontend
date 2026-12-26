// Excel (.xlsx) and PDF downloads for the admin and field screens.
// The .xlsx writer is built in (a few XML files in a zip), so no spreadsheet library is needed.
// PDFs use jsPDF, loaded only when someone asks for a PDF.

const enc = new TextEncoder();

// ─── zip (stored, no compression: the files are small) ───────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true); local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
    cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cenSize = central.reduce((a, p) => a + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// ─── xlsx ────────────────────────────────────────────────────────────────────
// characters Excel refuses (control codes except tab / new line)
const dropControl = (t) => Array.from(t).filter((ch) => { const c = ch.charCodeAt(0); return c >= 32 || c === 9 || c === 10 || c === 13; }).join('');
const xml = (v) => dropControl(String(v)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = (i) => {
  let s = ''; let n = i + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};
/** Numbers stay numbers in Excel; phone numbers, codes with leading zeros and long digit strings stay text */
const asNumber = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (!/^-?(0|[1-9]\d{0,8})(\.\d+)?$/.test(t)) return null;
  return Number(t);
};

export function xlsxBlob(header, rows, sheetName = 'Sheet1') {
  const all = [header, ...rows];
  const widths = header.map((_, c) => Math.min(60, Math.max(8, ...all.map((r) => String(r[c] ?? '').length + 2))));
  const sheetRows = all.map((r, ri) => {
    const cells = r.map((v, ci) => {
      if (v === null || v === undefined || v === '') return '';
      const ref = `${colName(ci)}${ri + 1}`;
      const n = ri > 0 ? asNumber(v) : null;
      if (n !== null) return `<c r="${ref}"><v>${n}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
    }).join('');
    return `<row r="${ri + 1}">${cells}</row>`;
  }).join('');
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${sheetRows}</sheetData>${rows.length ? `<autoFilter ref="A1:${colName(header.length - 1)}${rows.length + 1}"/>` : ''}</worksheet>`;
  const safeName = xml(String(sheetName).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet1');
  return zip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${safeName}" sheetId="1" r:id="rId1"/></sheets>${rows.length ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${safeName}'!$A$1:$${colName(header.length - 1)}$${rows.length + 1}</definedName></definedNames>` : ''}</workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>' },
    { name: 'xl/worksheets/sheet1.xml', data: sheet },
  ]);
}

export function saveBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function downloadXlsx(filename, header, rows, sheetName) {
  saveBlob(xlsxBlob(header, rows, sheetName || filename.replace(/\.\w+$/, '')), filename.replace(/\.(csv|xlsx)$/i, '') + '.xlsx');
}

// ─── PDF ─────────────────────────────────────────────────────────────────────
const pdfText = (v) => (v === null || v === undefined ? '' : String(v).replace(/₹\s?/g, 'Rs. ').replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, ''));

/**
 * A simple A4 report: title, info lines, one table, totals and a footer.
 * opts: { filename, title, subtitle, info: [[label, value]], header, rows, foot: [[...]], note, landscape, company }
 */
export async function downloadPdf(opts) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: opts.landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  let y = 14;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text(pdfText(opts.company || 'Brio Vet Pharma'), 14, y);
  doc.setFontSize(12);
  doc.text(pdfText(opts.title), W - 14, y, { align: 'right' });
  y += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90);
  if (opts.companyLine) { doc.text(pdfText(opts.companyLine), 14, y); }
  if (opts.subtitle) doc.text(pdfText(opts.subtitle), W - 14, y, { align: 'right' });
  y += 4;
  doc.setDrawColor(200); doc.line(14, y, W - 14, y);
  y += 6;
  doc.setTextColor(20); doc.setFontSize(10);
  const info = opts.info || [];
  const half = Math.ceil(info.length / 2);
  info.forEach(([l, v], i) => {
    const x = i < half ? 14 : W / 2 + 4;
    const yy = y + (i % half) * 5.5;
    doc.setFont('helvetica', 'bold'); doc.text(`${pdfText(l)}:`, x, yy);
    doc.setFont('helvetica', 'normal'); doc.text(pdfText(v), x + 30, yy);
  });
  y += half * 5.5 + 3;
  autoTable(doc, {
    startY: y,
    head: [opts.header.map(pdfText)],
    body: opts.rows.map((r) => r.map(pdfText)),
    foot: opts.foot ? opts.foot.map((r) => r.map(pdfText)) : undefined,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [5, 35, 25], textColor: 255 },
    footStyles: { fillColor: [241, 245, 249], textColor: 20, fontStyle: 'bold' },
    columnStyles: opts.columnStyles || {},
    margin: { left: 14, right: 14 },
  });
  let end = doc.lastAutoTable.finalY + 8;
  if (opts.note) {
    doc.setFontSize(9); doc.setTextColor(90);
    doc.text(doc.splitTextToSize(pdfText(opts.note), W - 28), 14, end);
    end += 10;
  }
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8); doc.setTextColor(130);
    doc.text(`Printed ${new Date().toLocaleString('en-IN')}  ·  Page ${i} of ${pages}`, W / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
  }
  doc.save(opts.filename);
}

// Company name / address for PDF headers (Website → Site Settings), fetched once
let companyCache = null;
export async function companyInfo() {
  if (companyCache) return companyCache;
  try {
    const { publicApi } = await import('../site/lib');
    const s = (await publicApi.get('/site')).data.settings || {};
    companyCache = {
      company: s.site_name || 'Brio Vet Pharma',
      companyLine: [s.address, s.phone_primary, s.email].filter(Boolean).join('  ·  '),
    };
  } catch {
    companyCache = { company: 'Brio Vet Pharma', companyLine: '' };
  }
  return companyCache;
}
