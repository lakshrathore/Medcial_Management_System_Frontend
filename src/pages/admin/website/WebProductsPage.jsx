import React, { useCallback, useEffect, useState } from 'react';
import api from '../../../utils/api';
import {
  btn, cms, CrudManager, inputCls, PageTitle, Tabs,
} from './ui';
import { ProductImportButtons } from './ProductImport';

const blockFields = [
  { name: 'title', label: 'Card title', required: true, placeholder: 'Indications' },
  { name: 'body', label: 'Text (optional)', type: 'richtext', rows: 3 },
  { name: 'list_text', label: 'Tick list', type: 'list', rows: 7 },
];

const packFields = [
  { name: 'label', label: 'Pack size', required: true, half: true, placeholder: '100 ml / 10 boluses / 1 kg' },
  { name: 'sku', label: 'Code / SKU (optional)', half: true },
  { name: 'price', label: 'Selling price', type: 'money', required: true, half: true },
  { name: 'mrp', label: 'MRP (optional)', type: 'money', half: true, help: 'If higher than the price, shown struck out with % off' },
  { name: 'in_stock', label: 'In stock', type: 'bool', toggleLabel: 'Customers can order this pack' },
  { name: 'image', label: 'Pack image (optional)', type: 'image', aspect: 'aspect-square',
    help: 'Photo of this pack size (e.g. the 30 ml bottle). Empty = the product image is shown.' },
];
const money = (v) => `₹${Number(v).toLocaleString('en-IN')}`;

const categoryFields = [
  { name: 'name', label: 'Name (filter chip / tag)', required: true, half: true, placeholder: 'Injection' },
  { name: 'slug', label: 'Address', half: true, help: 'Used in /products?category=… Empty = from name.' },
  { name: 'tile_title', label: 'Home tile title', half: true, placeholder: 'Injections' },
  { name: 'tile_subtitle', label: 'Home tile subtitle', half: true, help: 'Empty = “N products →”' },
];

function ProductList({ categories, reloadKey }) {
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => setSearch(q), 300); return () => clearTimeout(t); }, [q]);

  const fields = [
    { name: 'name', label: 'Product name', required: true, half: true },
    {
      name: 'category_id', label: 'Category', type: 'select', half: true,
      options: categories.map((c) => ({ value: c.id, label: c.name })),
    },
    { name: 'image', label: 'Product image', type: 'image', aspect: 'aspect-square', help: 'Transparent PNG or white background works best.' },
    { name: 'short_description', label: 'Short description (card text)', type: 'textarea', rows: 2 },
    { name: 'is_featured', label: 'Featured on home page', type: 'bool', half: true },
    { name: 'featured_order', label: 'Featured order', type: 'number', half: true, hidden: (v) => !Number(v.is_featured) },
    { name: 'slug', label: 'Address', half: true, help: 'yoursite.com/products/address. Empty = from name.' },
    { name: 'enquiry_message', label: 'Custom WhatsApp message', half: true, help: 'Empty = Site Settings template.' },
    { name: 'detail_title', label: 'Detail page title (optional)', half: true },
    { name: 'meta_description', label: 'SEO description', half: true },
    { name: 'composition_eyebrow', label: 'Detail: small label', half: true, placeholder: 'Composition' },
    { name: 'composition_heading', label: 'Detail: heading', half: true, placeholder: 'Each bolus contains' },
    { name: 'composition', label: 'Detail: composition (bold line)', type: 'textarea', rows: 2 },
    { name: 'specs', label: 'Detail: tick list (dosage, presentation…)', type: 'list' },
  ];

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <input className={`${inputCls} max-w-xs`} placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inputCls} max-w-[14rem]`} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <p className="text-slate-500 text-xs mb-3">
        A product gets a “View details” page when it has a composition, tick list or detail cards. Otherwise its card shows “Ask on WhatsApp”.
      </p>
      <CrudManager
        entity="products"
        reloadKey={reloadKey}
        query={{ category_id: cat, q: search }}
        fields={fields}
        title="Products"
        addLabel="+ Add product"
        thumb="image"
        modalSize="xl"
        sortable={!cat && !search}
        itemTitle={(p) => p.name}
        itemSubtitle={(p) => [p.category_name || 'No category', p.pack_count ? `🛒 ${p.pack_count} pack(s) from ${money(p.price_from)}` : 'not for sale online', p.is_featured ? '★ Featured' : '', p.block_count ? `${p.block_count} detail card(s)` : ''].filter(Boolean).join(' · ')}
      >
        {(p) => (
          <div>
            <div className="flex justify-between items-center mb-3">
              <span className="text-slate-400 text-xs">Detail page: cards shown under the composition (e.g. Indications, Benefits)</span>
              <a className={btn.ghost} href={`/products/${p.slug}`} target="_blank" rel="noreferrer">View ↗</a>
            </div>
            <div className="mb-6 p-4 rounded-2xl border border-emerald-700/50 bg-emerald-900/10">
              <CrudManager entity="product-packs" query={{ product_id: p.id }} fields={packFields} title="🛒 Pack sizes & prices (online shop)" addLabel="+ Add pack"
                modalSize="md" defaults={{ in_stock: 1 }} emptyText="No packs yet: this product cannot be ordered online. Add a pack size with its price to sell it."
                itemTitle={(k) => k.label} thumb={(k) => k.image || p.image}
                itemSubtitle={(k) => [money(k.price), k.mrp && Number(k.mrp) > Number(k.price) ? `MRP ${money(k.mrp)}` : '', k.in_stock ? 'In stock' : '⛔ Out of stock', k.sku].filter(Boolean).join(' · ')} />
            </div>
            <CrudManager entity="product-blocks" query={{ product_id: p.id }} fields={blockFields} title="Detail cards" addLabel="+ Add card"
              modalSize="md" itemTitle={(b) => b.title} itemSubtitle={(b) => (b.list_text || '').split('\n').filter(Boolean).length + ' point(s)'} />
          </div>
        )}
      </CrudManager>
    </div>
  );
}

export default function WebProductsPage() {
  const [tab, setTab] = useState('products');
  const [categories, setCategories] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);
  const loadCats = useCallback(() => api.get(cms('/categories')).then((r) => setCategories(r.data)), []);
  useEffect(() => { loadCats(); }, [loadCats]);

  return (
    <div className="max-w-5xl">
      <PageTitle title="Website Products" subtitle="Products and categories shown on the public website (separate from production orders).">
        <ProductImportButtons onImported={() => { loadCats(); setReloadKey((k) => k + 1); }} />
      </PageTitle>
      <Tabs tabs={[['products', 'Products'], ['categories', 'Categories']]} value={tab} onChange={setTab} />
      {tab === 'products' ? <ProductList categories={categories} reloadKey={reloadKey} /> : (
        <CrudManager entity="categories" fields={categoryFields} title="Categories" addLabel="+ Add category" modalSize="md"
          onChange={loadCats} reloadKey={reloadKey}
          itemTitle={(c) => c.name} itemSubtitle={(c) => `${c.product_count} product(s) · tile: ${c.tile_title || c.name}`} />
      )}
    </div>
  );
}
