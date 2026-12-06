import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import {
  btn, card, cms, errMsg, inputCls, PageTitle, Spinner, Tabs,
} from './ui';

const STATUS = [['', 'All'], ['new', 'New'], ['read', 'Read'], ['replied', 'Replied'], ['archived', 'Archived']];
const BADGE = {
  new: 'bg-blue-500/20 text-blue-300', read: 'bg-slate-600 text-slate-200', replied: 'bg-emerald-500/20 text-emerald-300', archived: 'bg-slate-700 text-slate-400',
};

const waLink = (phone, name) => {
  let digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(`Hello ${name}, `)}`;
};

export default function EnquiriesPage() {
  const [status, setStatus] = useState('new');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (q.trim()) params.set('q', q.trim());
    try { const r = await api.get(cms(`/enquiries?${params}`)); setRows(r.data); } catch (e) { toast.error(errMsg(e)); setRows([]); }
  }, [status, q]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const setStatusOf = async (e, s) => {
    try { await api.patch(cms(`/enquiries/${e.id}`), { status: s }); load(); } catch (err) { toast.error(errMsg(err)); }
  };
  const remove = async (e) => {
    if (!window.confirm(`Delete enquiry from ${e.name}?`)) return;
    try { await api.delete(cms(`/enquiries/${e.id}`)); toast.success('Deleted'); load(); } catch (err) { toast.error(errMsg(err)); }
  };

  const exportCsv = () => {
    const head = ['Date', 'Name', 'Phone', 'City', 'Message', 'Status', 'Page'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [head, ...(rows || []).map((e) => [new Date(e.created_at).toLocaleString(), e.name, e.phone, e.city, e.message, e.status, e.source])]
      .map((r) => r.map(esc).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv' }));
    a.download = `enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div className="max-w-5xl">
      <PageTitle title="Website Enquiries" subtitle="Messages sent from the contact form on the website.">
        <button className={btn.ghost} onClick={exportCsv} disabled={!rows?.length}>Export CSV</button>
      </PageTitle>
      <div className="flex flex-wrap gap-3 items-start">
        <Tabs tabs={STATUS} value={status} onChange={setStatus} />
        <input className={`${inputCls} max-w-xs`} placeholder="Search name, phone, city…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!rows ? <Spinner /> : !rows.length ? (
        <div className="border-2 border-dashed border-slate-700 rounded-2xl p-8 text-center text-slate-500 text-sm">No enquiries.</div>
      ) : (
        <div className="space-y-3">
          {rows.map((e) => (
            <div key={e.id} className={`${card} p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-white font-semibold">{e.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${BADGE[e.status] || BADGE.read}`}>{e.status}</span>
                  </div>
                  <div className="text-slate-400 text-sm mt-0.5">
                    <a className="hover:text-white" href={`tel:${e.phone}`}>{e.phone}</a>{e.city ? ` · ${e.city}` : ''}
                    <span className="text-slate-500"> · {new Date(e.created_at).toLocaleString()}{e.source ? ` · from ${e.source}` : ''}</span>
                  </div>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  <a className={btn.ghost} href={waLink(e.phone, e.name)} target="_blank" rel="noreferrer" onClick={() => e.status === 'new' && setStatusOf(e, 'replied')}>WhatsApp</a>
                  <select className={`${inputCls} !w-auto !py-2`} value={e.status} onChange={(ev) => setStatusOf(e, ev.target.value)}>
                    {STATUS.slice(1).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <button className={btn.icon} onClick={() => remove(e)} title="Delete">🗑️</button>
                </div>
              </div>
              {e.message && <p className="text-slate-300 text-sm mt-3 whitespace-pre-wrap">{e.message}</p>}
              {e.status === 'new' && <button className="text-blue-400 hover:text-blue-300 text-xs mt-2" onClick={() => setStatusOf(e, 'read')}>Mark as read</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
