import React from 'react';
import { CrudManager, PageTitle } from './ui';

const hasVideo = (v) => !!v.video;

const fields = (v) => [
  {
    name: 'video', label: '3D / video banner (optional)', type: 'video', size: 'bannerVideo',
    help: 'MP4 or WEBM, up to 10 MB. Plays automatically, muted and looping, behind the heading. Keep it short (5–20 s) and compressed so it loads fast.',
  },
  {
    name: 'image', label: hasVideo(v) ? 'Cover image (shown while the video loads)' : 'Banner image (desktop)', type: 'image', required: !hasVideo(v),
    size: 'bannerDesktop', help: hasVideo(v) ? 'Optional. Use a frame of the video.' : 'Also used on phones when no mobile image is set.',
  },
  {
    name: 'mobile_image', label: 'Mobile image (optional)', type: 'image', size: 'bannerMobile',
    help: 'Portrait version for phones and small tablets (screens up to 820 px wide). If empty, the desktop image is cropped to fit.', hidden: hasVideo,
  },
  {
    name: 'video_fit', label: 'Video size', type: 'select', allowEmpty: false, half: true, hidden: (x) => !hasVideo(x),
    options: [
      { value: 'cover', label: 'Fill the banner (edges may be cropped)' },
      { value: 'full', label: 'Show the whole video (banner takes the video\'s height)' },
    ],
  },
  {
    name: 'show_overlay', label: 'Dark shade behind the text', type: 'bool', half: true, hidden: (x) => !hasVideo(x),
    help: 'Switch off to show the video in its original colours (best when the slide has no text).',
  },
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
        subtitle="Slides shown at the top of the home page: a photo, or a 3D / animated video. Drag to change order, switch off to hide, or click a slide to replace its image, video and text. With more than one active slide the banner slides automatically. The animated photo panel beside the text is set in Site Settings → Homepage showcase; while it is on, videos are not played behind the text (the banner image is shown instead)." />
      <CrudManager
        entity="banners"
        fields={fields}
        defaults={{ video_fit: 'cover', show_overlay: 1 }}
        layout="grid"
        thumb={(b) => b.video || b.image}
        title="Slides"
        addLabel="+ Add slide"
        emptyText="No slides yet. Add one to show the hero banner."
        itemTitle={(b) => [b.title, b.highlight].filter(Boolean).join(' ') || (b.video ? 'Video slide' : 'Untitled slide')}
        itemSubtitle={(b) => (b.video ? '🎬 Video' : '') + (b.pill_text || b.subtitle ? `${b.video ? ' · ' : ''}${b.pill_text || b.subtitle}` : '')}
      />
    </div>
  );
}
