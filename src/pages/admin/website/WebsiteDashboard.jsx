import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../../utils/api';
import { card, cms, PageTitle, Spinner } from './ui';

const TILES = [
  ['banners', 'Active banners', '/admin/website/banners', '🖼️'],
  ['pages', 'Pages', '/admin/website/pages', '📄'],
  ['products', 'Active products', '/admin/website/products', '💊'],
  ['categories', 'Categories', '/admin/website/products', '🏷️'],
  ['albums', 'Gallery albums', '/admin/website/gallery', '📁'],
  ['images', 'Gallery photos', '/admin/website/gallery', '📷'],
  ['posts', 'News & articles', '/admin/website/posts', '📰'],
  ['testimonials', 'Testimonials', '/admin/website/testimonials', '💬'],
];

export default function WebsiteDashboard() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get(cms('/overview')).then((r) => setData(r.data)).catch(() => setData({})); }, []);
  if (!data) return <Spinner />;

  return (
    <div>
      <PageTitle title="Website" subtitle="Everything on the public website is edited here: banners, page text, products, gallery, menus and contact details.">
        <a href="/" target="_blank" rel="noreferrer" className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition">View website ↗</a>
      </PageTitle>

      <div className="grid sm:grid-cols-2 gap-3 mb-3">
        <Link to="/admin/website/shop-orders" className={`${card} p-5 flex items-center justify-between hover:border-blue-500 transition`}>
          <div>
            <div className="text-slate-400 text-sm">New shop orders</div>
            <div className="text-3xl font-bold text-white">{data.orders_new ?? 0}<span className="text-slate-500 text-base font-normal"> / {data.orders_total ?? 0} total</span></div>
          </div>
          <span className="text-4xl">🛒</span>
        </Link>
        <Link to="/admin/website/shop-orders" className={`${card} p-5 flex items-center justify-between hover:border-amber-500 transition ${data.orders_to_verify ? '!border-amber-500/60' : ''}`}>
          <div>
            <div className="text-slate-400 text-sm">Payments to verify</div>
            <div className={`text-3xl font-bold ${data.orders_to_verify ? 'text-amber-300' : 'text-white'}`}>{data.orders_to_verify ?? 0}</div>
          </div>
          <span className="text-4xl">💳</span>
        </Link>
      </div>

      <Link to="/admin/website/enquiries" className={`${card} p-5 flex items-center justify-between mb-5 hover:border-blue-500 transition`}>
        <div>
          <div className="text-slate-400 text-sm">New enquiries</div>
          <div className="text-3xl font-bold text-white">{data.enquiries_new ?? 0}<span className="text-slate-500 text-base font-normal"> / {data.enquiries_total ?? 0} total</span></div>
        </div>
        <span className="text-4xl">📨</span>
      </Link>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {TILES.map(([k, label, to, icon]) => (
          <Link key={k} to={to} className={`${card} p-4 hover:border-blue-500 transition`}>
            <div className="text-2xl mb-1">{icon}</div>
            <div className="text-2xl font-bold text-white">{data[k] ?? 0}</div>
            <div className="text-slate-400 text-xs">{label}</div>
          </Link>
        ))}
      </div>

      <div className={`${card} p-5`}>
        <h2 className="text-white font-semibold mb-3">Latest enquiries</h2>
        {!data.recent_enquiries?.length ? <p className="text-slate-500 text-sm">No enquiries yet.</p> : (
          <div className="divide-y divide-slate-700">
            {data.recent_enquiries.map((e) => (
              <div key={e.id} className="py-2.5 flex flex-wrap justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <span className="text-white font-medium">{e.name}</span>
                  <span className="text-slate-400"> · {e.phone}{e.city ? ` · ${e.city}` : ''}</span>
                  {e.message && <div className="text-slate-500 truncate max-w-xl">{e.message}</div>}
                </div>
                <div className="text-slate-500 text-xs">{new Date(e.created_at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
