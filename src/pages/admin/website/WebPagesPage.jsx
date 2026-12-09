import React from 'react';
import { useNavigate } from 'react-router-dom';
import { btn, CrudManager, PageTitle } from './ui';

export const pageFields = [
  { name: 'title', label: 'Page title', required: true, half: true },
  { name: 'slug', label: 'Address (URL)', half: true, hidden: (v) => !!v.is_system, help: 'Becomes yoursite.com/address. Leave empty to generate from the title.', placeholder: 'about-us' },
  { name: 'header_eyebrow', label: 'Small label above title', half: true },
  { name: 'header_subtitle', label: 'Subtitle under title', half: true },
  { name: 'header_image', label: 'Header background image (optional)', type: 'image', size: 'pageHeader', help: 'Empty = default from Site Settings.' },
  { name: 'show_header', label: 'Show title header', type: 'bool', half: true },
  { name: 'show_cta', label: 'Show “Talk to us” box at bottom', type: 'bool', half: true },
  { name: 'meta_title', label: 'SEO title (browser tab)', half: true },
  { name: 'meta_description', label: 'SEO description', half: true },
];

export const pageUrl = (p) => (p.slug === 'home' ? '/' : `/${p.slug}`);

export default function WebPagesPage() {
  const navigate = useNavigate();
  return (
    <div>
      <PageTitle title="Pages & Sections"
        subtitle="Each page is built from blocks (sections). Open a page to edit, reorder, hide or add its blocks. New pages appear at yoursite.com/address – add them to a menu in Website → Menus." />
      <CrudManager
        entity="pages"
        fields={pageFields}
        defaults={{ show_header: 1, show_cta: 1, header_eyebrow: '' }}
        title="Pages"
        addLabel="+ New page"
        itemTitle={(p) => p.title}
        itemSubtitle={(p) => `${pageUrl(p)} · ${p.section_count} block(s)${p.is_system ? ' · built-in' : ''}`}
        canDelete={(p) => !p.is_system}
        headerExtra={null}
      >
        {(p) => (
          <div className="flex flex-wrap gap-2">
            <button className={btn.primary} onClick={() => navigate(`/admin/website/pages/${p.id}`)}>Edit page blocks →</button>
            <a className={btn.ghost} href={pageUrl(p)} target="_blank" rel="noreferrer">View page ↗</a>
          </div>
        )}
      </CrudManager>
    </div>
  );
}
