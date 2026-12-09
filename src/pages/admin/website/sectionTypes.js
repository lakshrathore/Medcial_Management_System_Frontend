// Describes every page-section type: which fields the editor shows, which extra
// options live in the section's `settings` JSON, and how its items are edited.

const F = {
  eyebrow: { name: 'eyebrow', label: 'Small label above heading', half: true },
  heading: { name: 'heading', label: 'Heading', half: true },
  body: { name: 'body', label: 'Text', type: 'richtext' },
  image: { name: 'image', label: 'Image', type: 'image' },
  imagePos: {
    name: 'image_position', label: 'Image position', type: 'select', half: true, allowEmpty: false,
    options: [{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }],
  },
  centered: { name: 'centered', label: 'Center the heading', type: 'bool', half: true },
  b1l: { name: 'button_label', label: 'Button text', half: true },
  b1u: { name: 'button_link', label: 'Button link', half: true, placeholder: '/products or https://… or tel:…' },
  b2l: { name: 'button2_label', label: 'Second button text', half: true },
  b2u: { name: 'button2_link', label: 'Second button link', half: true },
};
const S = (key, label, extra = {}) => ({ name: `settings.${key}`, label, half: true, ...extra });
const head = [F.eyebrow, F.heading, F.body];
const buttons = [F.b1l, F.b1u];
const buttons2 = [F.b1l, F.b1u, F.b2l, F.b2u];

const cardStyle = S('card_style', 'Card style', {
  type: 'select', allowEmpty: false,
  options: [{ value: 'normal', label: 'Normal card' }, { value: 'placeholder', label: 'Dashed placeholder (“to be provided”)' }],
});

export const SECTION_TYPES = {
  'hero-slider': {
    label: 'Hero banner slider',
    note: 'Slides come from Website → Banners / Slider.',
    fields: [S('interval', 'Seconds per slide', { type: 'number', placeholder: '6.5' })],
  },
  stats: {
    label: 'Stats strip',
    note: 'White box of numbers. It overlaps the block above it.',
    fields: [],
    items: { label: 'Stats', title: 'Number', fields: [{ name: 'title', label: 'Number (e.g. 35+)', half: true, required: true }, { name: 'body', label: 'Label', half: true }] },
  },
  categories: {
    label: 'Product category tiles',
    note: 'Tiles come from Website Products → Categories.',
    fields: [...head, S('count_suffix', 'Text after product count', { placeholder: 'products →' }), ...buttons],
  },
  'featured-products': {
    label: 'Featured products',
    note: 'Shows products marked “Featured” in Website Products.',
    fields: [...head, F.centered, ...buttons, S('details_label', '“View details” link text'), S('enquire_label', '“Ask on WhatsApp” link text')],
  },
  'products-catalog': {
    label: 'Product catalogue (search + filters)',
    note: 'All active products with search and category filter.',
    fields: [...head, S('search_placeholder', 'Search placeholder'), S('all_label', '“All” filter label'),
      S('empty_text', 'Text when nothing matches'), S('details_label', '“View details” link text'), S('enquire_label', '“Ask on WhatsApp” link text')],
  },
  split: {
    label: 'Text + image',
    fields: [...head, S('muted_body', 'Grey text colour', { type: 'bool' }), { ...F.image, size: 'splitImage' }, F.imagePos, ...buttons2],
    items: { label: 'Tick list (optional)', title: 'Point', fields: [{ name: 'title', label: 'Point', required: true }] },
  },
  band: {
    label: 'Scrolling words band',
    fields: [S('separator', 'Separator symbol', { placeholder: '✦' })],
    items: { label: 'Words', title: 'Word', fields: [{ name: 'title', label: 'Word / phrase', required: true }] },
  },
  cards: {
    label: 'Cards grid',
    fields: [...head, F.centered, S('numbered', 'Show numbers 01, 02…', { type: 'bool' }), cardStyle, ...buttons],
    items: {
      label: 'Cards',
      title: 'Card',
      fields: [
        { name: 'title', label: 'Title', half: true, required: true }, { name: 'subtitle', label: 'Subtitle (bold line)', half: true },
        { name: 'body', label: 'Text', type: 'richtext' }, { name: 'list_text', label: 'Tick list', type: 'list' },
        { name: 'image', label: 'Image (optional)', type: 'image', size: 'cardImage' },
        { name: 'link_label', label: 'Link text', half: true }, { name: 'link', label: 'Link', half: true },
      ],
    },
  },
  gallery: {
    label: 'Photo grid',
    fields: [...head, S('source', 'Photos from', {
      type: 'select', allowEmpty: false,
      options: [{ value: 'items', label: 'Photos added below' }, { value: 'home', label: 'Gallery photos marked “Show on home”' }],
    }), ...buttons],
    items: {
      label: 'Photos', title: 'Photo', layout: 'grid', thumb: 'image',
      hidden: (section) => section.settings?.source === 'home',
      fields: [{ name: 'image', label: 'Photo', type: 'image', required: true, size: 'gallery' }, { name: 'title', label: 'Caption' }],
    },
  },
  'gallery-albums': { label: 'All gallery albums', note: 'Albums come from Website → Gallery.', fields: head },
  testimonials: { label: 'Testimonials', note: 'Comes from Website → Testimonials.', fields: [...head, F.centered, ...buttons] },
  'partners-table': {
    label: 'Partners table',
    note: 'Rows come from Website → Partners.',
    fields: [...head, S('col1', 'Column 1 heading'), S('col2', 'Column 2 heading'), S('col3', 'Column 3 heading')],
  },
  certificates: { label: 'Certificates', note: 'Comes from Website → Certificates.', fields: head },
  posts: {
    label: 'News / events / articles',
    note: 'Comes from Website → News & Articles.',
    fields: [...head, F.centered, S('post_type', 'Show', {
      type: 'select', allowEmpty: false,
      options: [{ value: 'event', label: 'Events' }, { value: 'article', label: 'Articles' }, { value: 'news', label: 'News' }],
    }), S('limit', 'Max items (empty = all)', { type: 'number' }), cardStyle, ...buttons],
  },
  contact: {
    label: 'Contact form + details',
    note: 'Phone, email and address come from Site Settings → Contact. Enquiries go to Website → Enquiries.',
    fields: [...head, { name: 'button_label', label: 'Submit button text' },
      S('name_placeholder', 'Name placeholder'), S('phone_placeholder', 'Phone placeholder'),
      S('city_placeholder', 'City placeholder'), S('message_placeholder', 'Message placeholder'),
      S('visit_title', 'Address card title'), S('call_title', 'Phone card title'),
      S('email_title', 'Email card title'), S('hours_title', 'Hours card title (empty = hidden)')],
  },
  map: {
    label: 'Google map',
    fields: [S('query', 'Search text (empty = Site Settings map text)'), S('height', 'Height (px)', { type: 'number' }), S('zoom', 'Zoom (1-20)', { type: 'number' })],
  },
  cta: {
    label: 'Call-to-action box',
    note: 'Empty fields use the global CTA from Site Settings.',
    fields: [F.heading, { name: 'body', label: 'Text' }, ...buttons2],
  },
  'rich-text': { label: 'Free text', fields: [...head.slice(0, 2), F.body, { ...F.image, size: 'richText' }, F.centered, ...buttons2] },
  image: { label: 'Wide image', fields: [...head, { ...F.image, size: 'wideImage' }, ...buttons] },
};

const COMMON = [
  { name: 'admin_label', label: 'Admin label (only you see this)', half: true },
  {
    name: 'background', label: 'Background', type: 'select', half: true, allowEmpty: false,
    options: [{ value: 'default', label: 'White' }, { value: 'mint', label: 'Light green' }, { value: 'dark', label: 'Dark green' }],
  },
];

export const TYPE_OPTIONS = Object.entries(SECTION_TYPES).map(([value, t]) => ({ value, label: t.label }));

export function sectionFields(values) {
  const t = SECTION_TYPES[values.type];
  const typeField = { name: 'type', label: 'Block type', type: 'select', options: TYPE_OPTIONS, required: true, emptyLabel: '— Choose a block type —' };
  if (!t) return [typeField];
  return [
    { ...typeField, help: t.note },
    ...COMMON,
    ...t.fields,
  ];
}

export const sectionTitle = (s) => s.admin_label || s.heading || SECTION_TYPES[s.type]?.label || s.type;
