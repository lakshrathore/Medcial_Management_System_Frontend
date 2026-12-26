import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import {
  btn, card, errMsg, inputCls, Modal, PageTitle, Spinner, Tabs,
} from './website/ui';
import { ImportButtons } from './import/DataImport';

const EMPTY = {
  name: '', contact_person: '', contact_number: '', email: '', address: '', city: '', divisions: '', zones: '', type: 'stockist', worker_id: '',
};
const FIELDS = [
  ['name', 'Stockist / chemist name *'], ['contact_person', 'Contact person'], ['contact_number', 'Contact number'], ['email', 'Email'],
  ['city', 'City *'], ['divisions', 'Division names'], ['zones', 'Zone names'],
];

/** Admin → Stockists: stockists and chemists the company supplies. */
export default function StockistsPage() {
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [people, setPeople] = useState([]);

  const load = () => api.get('/stockists').then((r) => setRows(r.data)).catch((e) => { toast.error(errMsg(e, 'Load failed')); setRows([]); });
  useEffect(() => {
    load();
    api.get('/workers').then((r) => setPeople(r.data.filter((w) => w.role === 'field_worker' || w.role === 'manager'))).catch(() => {});
  }, []);

  const save = async () => {
    if (!editing.name.trim() || !editing.city.trim()) return toast.error('Name and city are required');
    setSaving(true);
    try {
      if (editing.id) await api.put(`/stockists/${editing.id}`, editing);
      else await api.post('/stockists', editing);
      toast.success('Saved');
      setEditing(null); load();
    } catch (e) { toast.error(errMsg(e, 'Could not save')); }
    setSaving(false);
  };

  const remove = async (t) => {
    if (!window.confirm(`Remove “${t.name}”?`)) return;
    try { await api.delete(`/stockists/${t.id}`); toast.success('Removed'); load(); } catch (e) { toast.error(errMsg(e, 'Could not remove')); }
  };

  const q = search.trim().toLowerCase();
  const all = rows || [];
  const list = all.filter((t) => (tab === 'all' || t.type === tab)
    && (!q || [t.name, t.city, t.contact_person, t.contact_number].some((v) => (v || '').toLowerCase().includes(q))));
  const set = (k) => (e) => setEditing((p) => ({ ...p, [k]: e.target.value }));
  const count = (type) => all.filter((t) => t.type === type).length;

  return (
    <div>
      <PageTitle title="Stockists & Chemists">
        <ImportButtons type="stockists" onImported={load} />
        <button className={btn.primary} onClick={() => setEditing({ ...EMPTY, type: tab === 'chemist' ? 'chemist' : 'stockist' })}>+ Add</button>
      </PageTitle>

      <div className="flex flex-wrap items-center gap-3 mb-1">
        <Tabs tabs={[['all', `All (${all.length})`], ['stockist', `Stockists (${count('stockist')})`], ['chemist', `Chemists (${count('chemist')})`]]} value={tab} onChange={setTab} />
        <input type="text" placeholder="Search name, city, contact…" value={search} onChange={(e) => setSearch(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-blue-500 w-full sm:w-64 mb-5" />
      </div>

      {!rows ? <Spinner /> : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 text-left border-b border-slate-700">
                {['Name', 'Type', 'City', 'Contact', 'Division / Zone', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.length === 0 && (
                <tr><td colSpan={6} className="text-center text-slate-400 py-10">{q ? 'No match' : 'Nothing here yet. Add one, or use ⬆ Import.'}</td></tr>
              )}
              {list.map((t) => (
                <tr key={t.id} className="border-t border-slate-700/60 hover:bg-slate-700/30 align-top">
                  <td className="px-4 py-2.5">
                    <div className="text-white">{t.name}</div>
                    {t.address && <div className="text-slate-500 text-xs">{t.address}</div>}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${t.type === 'chemist' ? 'bg-purple-600/25 text-purple-200' : 'bg-blue-600/25 text-blue-200'}`}>
                      {t.type === 'chemist' ? 'Chemist' : 'Stockist'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">{t.city}</td>
                  <td className="px-4 py-2.5 text-slate-300">
                    {t.contact_person && <div>{t.contact_person}</div>}
                    {t.contact_number && <a href={`tel:${t.contact_number}`} className="text-slate-400 text-xs hover:text-white">📞 {t.contact_number}</a>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-400 text-xs">{[t.divisions, t.zones].filter(Boolean).join(' · ') || '–'}{t.worker_name && <div className="text-blue-300">👤 {t.worker_name}</div>}</td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <button className={btn.icon} onClick={() => setEditing({ ...EMPTY, ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v ?? ''])) })} aria-label="Edit">✏️</button>
                    <button className={btn.icon} onClick={() => remove(t)} aria-label="Remove">🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit stockist' : 'Add stockist / chemist'} onClose={() => setEditing(null)} size="md"
          footer={(
            <>
              <button className={btn.ghost} onClick={() => setEditing(null)}>Cancel</button>
              <button className={btn.primary} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </>
          )}>
          <div className="space-y-4">
            <div>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">Type</label>
              <select className={inputCls} value={editing.type} onChange={set('type')}>
                <option value="stockist">Stockist</option>
                <option value="chemist">Chemist</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {FIELDS.map(([k, l]) => (
                <div key={k} className={k === 'name' ? 'sm:col-span-2' : ''}>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">{l}</label>
                  <input className={inputCls} type={k === 'email' ? 'email' : 'text'} value={editing[k]} onChange={set(k)} />
                </div>
              ))}
            </div>
            <div>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">Looked after by (salesman)</label>
              <select className={inputCls} value={editing.worker_id || ''} onChange={set('worker_id')}>
                <option value="">— nobody —</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.role === 'manager' ? ' (manager)' : ''}</option>)}
              </select>
              <p className="text-slate-500 text-xs mt-1">This salesman sees the stockist's outstanding and collects payments. New invoices are credited to them by default.</p>
            </div>
            <div>
              <label className="text-slate-300 text-sm font-medium block mb-1.5">Address</label>
              <textarea className={`${inputCls} resize-none`} rows={2} value={editing.address} onChange={set('address')} />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
