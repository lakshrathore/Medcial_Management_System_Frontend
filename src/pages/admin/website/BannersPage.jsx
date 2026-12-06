import React from 'react';
import { CrudManager, PageTitle } from './ui';

const fields = [
  { name: 'image', label: 'Banner image (desktop)', type: 'image', required: true, help: 'Wide landscape photo, ideally 1920×1080 or larger, under 5 MB.' },
  { name: 'mobile_image', label: 'Mobile image (optional)', type: 'image', aspect: 'aspect-[3/4]', help: 'Portrait version for phones. If empty, the desktop image is used.' },
  { name: 'pill_text', label: 'Small badge text', placeholder: 'Animal health partner since 2013' },
  { name: 'title', label: 'Heading (white)', half: true, placeholder: 'Healthier cattle.' },
  { name: 'highlight', label: 'Heading line 2 (gold)', half: true, placeholder: 'Stronger dairy farms.' },
  { name: 'subtitle', label: 'Sub-text', type: 'textarea', rows: 3 },
  { name: 'button_label', label: 'Button 1 text', half: true },
  { name: 'button_link', label: 'Button 1 link', half: true, placeholder: '/products' },
  { name: 'button2_label', label: 'Button 2 text', half: true },
  { name: 'button2_link', label: 'Button 2 link', half: true, placeholder: '/contact' },
];

export default function BannersPage() {
  return (
    <div>
      <PageTitle title="Banners / Hero Slider"
        subtitle="Slides shown at the top of the home page. Drag to change order, switch off to hide, or click a slide to replace its image and text. With more than one active slide the banner slides automatically." />
      <CrudManager
        entity="banners"
        fields={fields}
        layout="grid"
        thumb="image"
        title="Slides"
        addLabel="+ Add slide"
        emptyText="No slides yet. Add one to show the hero banner."
        itemTitle={(b) => [b.title, b.highlight].filter(Boolean).join(' ') || 'Untitled slide'}
        itemSubtitle={(b) => b.pill_text || b.subtitle || ''}
      />
    </div>
  );
}
