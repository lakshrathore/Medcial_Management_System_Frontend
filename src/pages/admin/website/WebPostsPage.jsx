import React, { useState } from 'react';
import { CrudManager, PageTitle, Tabs } from './ui';

const TYPES = [['event', 'Events'], ['article', 'Articles'], ['news', 'News']];

const fields = [
  { name: 'title', label: 'Title', required: true, half: true },
  { name: 'date_label', label: 'Date', half: true, placeholder: '14 October 2023' },
  { name: 'summary', label: 'Summary / text', type: 'textarea', rows: 4 },
  { name: 'image', label: 'Image (optional)', type: 'image', size: 'post' },
  { name: 'link_label', label: 'Link text', half: true, placeholder: 'View photos →' },
  { name: 'link', label: 'Link', half: true, placeholder: '/gallery or https://…' },
];

export default function WebPostsPage() {
  const [type, setType] = useState('event');
  return (
    <div className="max-w-4xl">
      <PageTitle title="News, Events & Articles" subtitle="Shown on the News & Events page. Any page can show these lists by adding a “News / events / articles” block." />
      <Tabs tabs={TYPES} value={type} onChange={setType} />
      <CrudManager
        key={type}
        entity="posts"
        query={{ type }}
        fields={fields}
        title={TYPES.find(([k]) => k === type)[1]}
        addLabel="+ Add"
        thumb="image"
        itemTitle={(p) => p.title}
        itemSubtitle={(p) => [p.date_label, p.summary].filter(Boolean).join(' · ')}
      />
    </div>
  );
}
