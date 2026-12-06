import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import {
  btn, card, cms, errMsg, Field, PageTitle, Spinner, Tabs,
} from './ui';

const GROUPS = {
  branding: 'Branding', contact: 'Contact', cta: 'Call to action', footer: 'Footer',
  social: 'Social links', seo: 'SEO', theme: 'Colours', features: 'Features',
};

const TYPE_MAP = { text: 'text', textarea: 'textarea', image: 'image', color: 'color', boolean: 'bool' };

export default function SiteSettingsPage() {
  const [rows, setRows] = useState(null);
  const [values, setValues] = useState({});
  const [initial, setInitial] = useState({});
  const [group, setGroup] = useState('branding');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(cms('/settings')).then((r) => {
      setRows(r.data);
      const v = Object.fromEntries(r.data.map((s) => [s.setting_key, s.setting_value ?? '']));
      setValues(v); setInitial(v);
    }).catch((e) => toast.error(errMsg(e)));
  }, []);

  const groups = useMemo(() => [...new Set((rows || []).map((r) => r.group_name))], [rows]);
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
      <PageTitle title="Site Settings" subtitle="Logo, contact details, footer, SEO, colours and other site-wide options.">
        <button className={btn.primary} onClick={save} disabled={saving || !dirty.length}>
          {saving ? 'Saving…' : dirty.length ? `Save ${dirty.length} change(s)` : 'Saved'}
        </button>
      </PageTitle>
      <Tabs tabs={groups.map((g) => [g, GROUPS[g] || g])} value={group} onChange={setGroup} />
      <div className={`${card} p-5 space-y-5`}>
        {rows.filter((r) => r.group_name === group).map((r) => {
          const type = TYPE_MAP[r.field_type] || 'text';
          return (
            <div key={r.setting_key}>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">{r.label || r.setting_key}</label>
              <Field
                f={{ type, rows: 3 }}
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
