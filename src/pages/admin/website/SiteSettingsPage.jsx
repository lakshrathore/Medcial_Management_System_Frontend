import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import api from '../../../utils/api';
import {
  btn, card, cms, errMsg, Field, PageTitle, Spinner, Tabs,
} from './ui';
import { SETTING_IMAGE_SIZES } from '../../../utils/imageSizes';

const GROUPS = {
  branding: 'Branding', contact: 'Contact', cta: 'Call to action', footer: 'Footer',
  social: 'Social links', seo: 'SEO', theme: 'Colours', features: 'Features', shop: 'Online shop', app: 'Mobile app',
  homepage: 'Homepage showcase',
};

const UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

/** Test QR for ₹1 so the admin can scan it and check the UPI ID really reaches their account. */
function UpiPreview({ upiId, payee }) {
  const [qr, setQr] = useState('');
  const id = String(upiId || '').trim();
  const valid = UPI_RE.test(id);
  useEffect(() => {
    if (!valid) { setQr(''); return; }
    const uri = `upi://pay?${new URLSearchParams({ pa: id, pn: payee || id, am: '1.00', cu: 'INR', tn: 'Test payment' })}`;
    QRCode.toDataURL(uri, { width: 320, margin: 1 }).then(setQr).catch(() => setQr(''));
  }, [id, payee, valid]);
  return (
    <div className={`${card} p-5 mb-4 flex flex-wrap gap-5 items-center`}>
      {qr ? <img src={qr} alt="UPI test QR" className="w-40 h-40 rounded-xl bg-white p-1" /> : <div className="w-40 h-40 rounded-xl bg-slate-900 grid place-items-center text-slate-500 text-xs text-center p-3">Enter a UPI ID to see the QR</div>}
      <div className="flex-1 min-w-[14rem] text-sm">
        <div className="text-white font-semibold mb-1">UPI QR preview</div>
        {!id && <p className="text-amber-300">⚠️ No UPI ID set: online ordering stays OFF until you add one below.</p>}
        {id && !valid && <p className="text-red-300">This does not look like a UPI ID (it should look like name@bank).</p>}
        {valid && <p className="text-slate-300">Pays <b className="text-white">{payee || id}</b> at <span className="font-mono text-white">{id}</span>.</p>}
        <p className="text-slate-500 text-xs mt-2">Each order shows a QR like this with the exact order amount. Scan this test QR (₹1) with your phone to check that the name and account are right before going live.</p>
      </div>
    </div>
  );
}

const TYPE_MAP = { text: 'text', textarea: 'textarea', image: 'image', color: 'color', boolean: 'bool' };

export default function SiteSettingsPage({ only }) {
  const [rows, setRows] = useState(null);
  const [values, setValues] = useState({});
  const [initial, setInitial] = useState({});
  const [group, setGroup] = useState(only || 'branding');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(cms('/settings')).then((r) => {
      setRows(r.data);
      const v = Object.fromEntries(r.data.map((s) => [s.setting_key, s.setting_value ?? '']));
      setValues(v); setInitial(v);
    }).catch((e) => toast.error(errMsg(e)));
  }, []);

  const groups = useMemo(() => [...new Set((rows || []).map((r) => r.group_name))].filter((g) => (only ? g === only : g !== 'shop')), [rows, only]);
  const dirty = Object.keys(values).filter((k) => values[k] !== initial[k]);

  const save = async () => {
    setSaving(true);
    try {
      await api.put(cms('/settings'), Object.fromEntries(dirty.map((k) => [k, values[k]])));
      setInitial(values);
      toast.success('Settings saved');
    } catch (e) { toast.error(errMsg(e)); }
    setSaving(false);
  };

  if (!rows) return <Spinner />;

  return (
    <div className="max-w-3xl">
      <PageTitle title={only === 'shop' ? 'Payment & Shop Settings' : 'Site Settings'}
        subtitle={only === 'shop' ? 'Turn online ordering on or off, set your UPI ID for payments, minimum order and the messages customers see.' : 'Logo, contact details, footer, SEO, colours and other site-wide options.'}>
        <button className={btn.primary} onClick={save} disabled={saving || !dirty.length}>
          {saving ? 'Saving…' : dirty.length ? `Save ${dirty.length} change(s)` : 'Saved'}
        </button>
      </PageTitle>
      {!only && <Tabs tabs={groups.map((g) => [g, GROUPS[g] || g])} value={group} onChange={setGroup} />}
      {group === 'shop' && <UpiPreview upiId={values.upi_id} payee={values.upi_payee_name} />}
      <div className={`${card} p-5 space-y-5`}>
        {rows.filter((r) => r.group_name === group).map((r) => {
          const type = TYPE_MAP[r.field_type] || 'text';
          return (
            <div key={r.setting_key}>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">{r.label || r.setting_key}</label>
              <Field
                f={{ type, rows: 3, size: SETTING_IMAGE_SIZES[r.setting_key] }}
                value={type === 'bool' ? values[r.setting_key] === '1' : values[r.setting_key]}
                onChange={(v) => setValues((s) => ({ ...s, [r.setting_key]: type === 'bool' ? (v ? '1' : '0') : String(v ?? '') }))}
              />
              {r.help_text && <p className="text-slate-500 text-xs mt-1">{r.help_text}</p>}
            </div>
          );
        })}
      </div>
      {!!dirty.length && (
        <div className="sticky bottom-4 mt-4 flex justify-end">
          <button className={`${btn.primary} shadow-xl`} onClick={save} disabled={saving}>{saving ? 'Saving…' : `Save ${dirty.length} change(s)`}</button>
        </div>
      )}
    </div>
  );
}
