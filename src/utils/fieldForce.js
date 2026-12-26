// Shared helpers for the field force screens (field app + admin)

export const CUSTOMER_TYPES = [
  { value: 'doctor', label: 'Doctor', icon: '👨‍⚕️' },
  { value: 'chemist', label: 'Chemist', icon: '💊' },
  { value: 'distributor', label: 'Distributor', icon: '🏬' },
  { value: 'dairy_farmer', label: 'Dairy Farmer', icon: '🐄' },
];
export const customerType = (v) => CUSTOMER_TYPES.find((t) => t.value === v) || CUSTOMER_TYPES[0];

export const VISIT_PURPOSES = [
  'Product detailing', 'Sample delivery', 'Order collection', 'Payment collection', 'Relationship call', 'Complaint / feedback', 'New customer',
];

export const LEAVE_TYPES = [
  { value: 'casual', label: 'Casual' },
  { value: 'sick', label: 'Sick' },
  { value: 'earned', label: 'Earned' },
  { value: 'other', label: 'Other' },
];

export const ATTENDANCE_STATUS = {
  present: { label: 'Present', short: 'P', cls: 'bg-emerald-100 text-emerald-700', dark: 'bg-emerald-900/40 text-emerald-300' },
  half_day: { label: 'Half day', short: 'H', cls: 'bg-lime-100 text-lime-700', dark: 'bg-lime-900/40 text-lime-300' },
  leave: { label: 'Leave', short: 'L', cls: 'bg-amber-100 text-amber-700', dark: 'bg-amber-900/40 text-amber-300' },
  absent: { label: 'Absent', short: 'A', cls: 'bg-red-100 text-red-700', dark: 'bg-red-900/40 text-red-300' },
  off: { label: 'Sunday', short: 'S', cls: 'bg-slate-100 text-slate-500', dark: 'bg-slate-700/60 text-slate-400' },
  upcoming: { label: '—', short: '·', cls: 'bg-white text-slate-300', dark: 'bg-transparent text-slate-600' },
};

/** Local date as YYYY-MM-DD (not UTC: in India toISOString() gives yesterday before 5:30 am) */
export function localYmd(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const fmtTime = (v) => (v ? new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—');
export const fmtDate = (v) => (v ? new Date(String(v).length === 10 ? `${v}T00:00:00` : v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtMinutes = (m) => {
  const n = Math.round(Number(m) || 0);
  if (!n) return '—';
  return n >= 60 ? `${Math.floor(n / 60)}h ${String(n % 60).padStart(2, '0')}m` : `${n} min`;
};

/**
 * Shrinks a camera photo before upload (phones give 3–8 MB): longest side ≤ maxSide, JPEG.
 * Falls back to the original file if the browser cannot read it (e.g. HEIC on some phones).
 */
export function compressImage(file, maxSide = 1280, quality = 0.8) {
  return new Promise((resolve) => {
    if (!file || !file.type?.startsWith('image/')) return resolve(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob || blob.size >= file.size) return resolve(file);
        resolve(new File([blob], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }));
      }, 'image/jpeg', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

/** Current GPS position: { latitude, longitude, accuracy } or {} when not available */
export function getPosition(timeout = 15000) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({});
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout, maximumAge: 0 },
    );
  });
}

/** Rows → CSV download (Excel opens it) */
export function downloadCsv(filename, header, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ── Phases 2–4: orders, targets, expenses, collections, sales ─────────────────
export const money = (v) => `₹${(Number(v) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const thisMonth = () => localYmd().slice(0, 7);
/** [first day, last day] of a YYYY-MM month */
export const monthBounds = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return [`${m}-01`, `${m}-${String(new Date(y, mo, 0).getDate()).padStart(2, '0')}`];
};
export const monthLabel = (m) => (m ? new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '');

export const ORDER_STATUS = {
  pending: { label: 'Pending approval', cls: 'bg-amber-100 text-amber-700', dark: 'bg-amber-900/40 text-amber-300' },
  changes_requested: { label: 'Changes asked', cls: 'bg-orange-100 text-orange-700', dark: 'bg-orange-900/40 text-orange-300' },
  approved: { label: 'Approved', cls: 'bg-blue-100 text-blue-700', dark: 'bg-blue-900/40 text-blue-300' },
  rejected: { label: 'Rejected', cls: 'bg-red-100 text-red-700', dark: 'bg-red-900/40 text-red-300' },
  dispatched: { label: 'Dispatched', cls: 'bg-indigo-100 text-indigo-700', dark: 'bg-indigo-900/40 text-indigo-300' },
  delivered: { label: 'Delivered', cls: 'bg-emerald-100 text-emerald-700', dark: 'bg-emerald-900/40 text-emerald-300' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-slate-500', dark: 'bg-slate-700/60 text-slate-400' },
};
export const PRICE_TYPES = [
  { value: 'ptr', label: 'PTR (retailer)' }, { value: 'pts', label: 'PTS (stockist)' },
  { value: 'ptd', label: 'PTD (distributor)' }, { value: 'mrp', label: 'MRP' },
];

export const EXPENSE_TYPES = [
  { value: 'da', label: 'DA (daily allowance)', icon: '🍱' },
  { value: 'travel', label: 'Travel (TA, per km)', icon: '🛵' },
  { value: 'hotel', label: 'Hotel', icon: '🏨' },
  { value: 'food', label: 'Food', icon: '🍽️' },
  { value: 'phone', label: 'Phone / internet', icon: '📱' },
  { value: 'other', label: 'Other', icon: '🧾' },
];
export const expenseType = (v) => EXPENSE_TYPES.find((t) => t.value === v) || EXPENSE_TYPES[5];
export const DA_TYPES = [
  { value: 'headquarter', label: 'Headquarter' }, { value: 'ex_station', label: 'Ex-station' },
  { value: 'out_station', label: 'Out-station' }, { value: 'intransit', label: 'In transit' }, { value: 'other', label: 'Other' },
];
export const CLAIM_STATUS = {
  pending: { label: 'Pending', cls: 'bg-amber-100 text-amber-700', dark: 'bg-amber-900/40 text-amber-300' },
  approved: { label: 'Approved', cls: 'bg-emerald-100 text-emerald-700', dark: 'bg-emerald-900/40 text-emerald-300' },
  rejected: { label: 'Rejected', cls: 'bg-red-100 text-red-700', dark: 'bg-red-900/40 text-red-300' },
  submitted: { label: 'To verify', cls: 'bg-amber-100 text-amber-700', dark: 'bg-amber-900/40 text-amber-300' },
  verified: { label: 'Verified', cls: 'bg-emerald-100 text-emerald-700', dark: 'bg-emerald-900/40 text-emerald-300' },
  draft: { label: 'Draft', cls: 'bg-slate-100 text-slate-600', dark: 'bg-slate-700/60 text-slate-300' },
};
export const PAY_MODES = [
  { value: 'cash', label: 'Cash' }, { value: 'cheque', label: 'Cheque' }, { value: 'upi', label: 'UPI' },
  { value: 'neft', label: 'NEFT / RTGS' }, { value: 'other', label: 'Other' },
];

/** Opens a private file (receipt / proof) through a short-lived signed link from the API */
export async function openSigned(api, url) {
  const win = window.open('', '_blank');
  try {
    const r = await api.get(url);
    if (win) win.location.href = r.data.url; else window.location.href = r.data.url;
  } catch (err) {
    if (win) win.close();
    throw err;
  }
}
