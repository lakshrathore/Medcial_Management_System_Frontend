import React, { useEffect, useState } from 'react';
import api from '../../../utils/api';
import { cms, CrudManager, PageTitle, Tabs } from './ui';

const LOCATIONS = [
  ['header', 'Header menu'],
  ['footer_col1', 'Footer column 1'],
  ['footer_col2', 'Footer column 2'],
  ['mobile_bar', 'Mobile bottom bar'],
];

export default function NavigationPage() {
  const [loc, setLoc] = useState('header');
  const [parents, setParents] = useState([]);
  const [pages, setPages] = useState([]);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api.get(cms('/nav-items?location=header&parent_id=null')).then((r) => setParents(r.data)).catch(() => {});
  }, [version]);
  useEffect(() => { api.get(cms('/pages')).then((r) => setPages(r.data)).catch(() => {}); }, []);

  const pageHint = pages.map((p) => (p.slug === 'home' ? '/' : `/${p.slug}`)).join('  ');

  const fields = [
    { name: 'label', label: 'Label', required: true, half: true },
    { name: 'url', label: 'Link', required: true, half: true, placeholder: '/products', help: `Pages: ${pageHint}  ·  also tel:…, https://…` },
    ...(loc === 'header' ? [{
      name: 'parent_id', label: 'Show inside dropdown of', type: 'select', emptyLabel: '— Top level —',
      options: parents.map((p) => ({ value: p.id, label: p.label })),
    }] : []),
    { name: 'open_new_tab', label: 'Open in new tab', type: 'bool', half: true },
  ];

  return (
    <div className="max-w-3xl">
      <PageTitle title="Menus" subtitle="Header menu (with dropdowns), footer link columns and the mobile bottom bar. Footer column titles are in Site Settings → Footer." />
      <Tabs tabs={LOCATIONS} value={loc} onChange={setLoc} />
      <CrudManager
        key={loc}
        entity="nav-items"
        query={{ location: loc }}
        fields={fields}
        title={LOCATIONS.find(([k]) => k === loc)[1]}
        addLabel="+ Add link"
        modalSize="md"
        onChange={() => setVersion((v) => v + 1)}
        itemTitle={(i) => `${i.parent_id ? '↳ ' : ''}${i.label}`}
        itemSubtitle={(i) => i.url}
      />
      {loc === 'header' && <p className="text-slate-500 text-xs mt-3">Dropdown items are listed right after their parent. Drag to change order.</p>}
    </div>
  );
}
