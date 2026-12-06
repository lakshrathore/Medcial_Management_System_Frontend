import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import {
  btn, card, cms, CrudManager, errMsg, FormFields, PageTitle, Spinner,
} from './ui';
import { SECTION_TYPES, sectionFields, sectionTitle } from './sectionTypes';
import { pageFields, pageUrl } from './WebPagesPage';

function SectionItems({ section }) {
  const t = SECTION_TYPES[section.type];
  if (!t?.items) return <p className="text-slate-500 text-xs">This block has no list items. Its content is set above{t?.note ? ` – ${t.note}` : '.'}</p>;
  if (t.items.hidden?.(section)) return <p className="text-slate-500 text-xs">Photos come from the Gallery (marked “Show on home”).</p>;
  const it = t.items;
  return (
    <CrudManager
      entity="section-items"
      query={{ section_id: section.id }}
      fields={it.fields}
      title={it.label}
      addLabel={`+ Add ${it.title.toLowerCase()}`}
      layout={it.layout || 'list'}
      thumb={it.thumb || (it.fields.some((f) => f.name === 'image') ? 'image' : undefined)}
      itemTitle={(i) => i.title || i.body || ''}
      itemSubtitle={(i) => (i.title ? i.body || i.subtitle || '' : '')}
      modalSize="md"
    />
  );
}

export default function PageEditorPage() {
  const { id } = useParams();
  const [page, setPage] = useState(null);
  const [form, setForm] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(cms(`/pages/${id}`)).then((r) => { setPage(r.data); setForm(r.data); }).catch((e) => toast.error(errMsg(e)));
  }, [id]);

  const savePage = async () => {
    setSaving(true);
    try {
      const payload = Object.fromEntries(pageFields.map((f) => [f.name, form[f.name]]));
      const r = await api.put(cms(`/pages/${id}`), { ...payload, is_active: form.is_active });
      setPage(r.data); setForm(r.data);
      toast.success('Page saved');
    } catch (e) { toast.error(errMsg(e)); }
    setSaving(false);
  };

  if (!page) return <Spinner />;

  return (
    <div className="max-w-4xl">
      <Link to="/admin/website/pages" className="text-slate-400 hover:text-white text-sm">← All pages</Link>
      <PageTitle title={page.title} subtitle={`yoursite.com${pageUrl(page)} — drag blocks to reorder, switch off to hide, click to edit.`}>
        <a className={btn.ghost} href={pageUrl(page)} target="_blank" rel="noreferrer">View page ↗</a>
        <button className={btn.ghost} onClick={() => setShowSettings((s) => !s)}>{showSettings ? 'Hide' : 'Page'} settings</button>
      </PageTitle>

      {showSettings && (
        <div className={`${card} p-5 mb-6`}>
          <FormFields fields={pageFields} values={form} onChange={setForm} />
          <div className="flex justify-end mt-4">
            <button className={btn.primary} onClick={savePage} disabled={saving}>{saving ? 'Saving…' : 'Save page settings'}</button>
          </div>
        </div>
      )}

      <CrudManager
        entity="sections"
        query={{ page_id: page.id }}
        fields={sectionFields}
        defaults={{ background: 'default', image_position: 'right', settings: {} }}
        title="Page blocks"
        addLabel="+ Add block"
        modalSize="xl"
        itemTitle={sectionTitle}
        itemSubtitle={(s) => [SECTION_TYPES[s.type]?.label || s.type, s.item_count ? `${s.item_count} item(s)` : '', s.background !== 'default' ? s.background : ''].filter(Boolean).join(' · ')}
      >
        {(section) => <SectionItems section={section} />}
      </CrudManager>
    </div>
  );
}
