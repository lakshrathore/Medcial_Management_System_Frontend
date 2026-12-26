import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { ImportButtons } from './import/DataImport';
import { CUSTOMER_TYPES, customerType } from '../../utils/fieldForce';
import { CustomerHistoryModal } from '../field/FieldCustomersPage';

const EMPTY_FORM = {
  name: '', specialization: '', clinic_name: '', phone: '', email: '', address: '', area_id: '', latitude: '', longitude: '',
  city: '', state: '', division: '', category: '', assigned_to: '', zone: '', customer_type: 'doctor', district: '',
};
const EXTRA_FIELDS = [
  { key: 'city', label: 'City' }, { key: 'district', label: 'District' }, { key: 'state', label: 'State' }, { key: 'division', label: 'Division' },
  { key: 'category', label: 'Category' }, { key: 'assigned_to', label: 'Assigned To' }, { key: 'zone', label: 'Zone' },
];

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [areas, setAreas] = useState([]);
  const [salesmen, setSalesmen] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [filterArea, setFilterArea] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [type, setType] = useState('');
  const [dups, setDups] = useState([]);
  const [history, setHistory] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [d, a, w] = await Promise.all([
        api.get('/doctors', { params: { search, area_id: filterArea, type: type || undefined } }),
        api.get('/areas'),
        api.get('/workers').catch(() => ({ data: [] })),
      ]);
      setDoctors(d.data); setAreas(a.data);
      setSalesmen(w.data.filter((x) => x.is_active && (x.role === 'field_worker' || x.role === 'manager')));
    } catch { toast.error('Load failed'); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [filterArea, type]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, customer_type: type || 'doctor' });
    setDups([]);
    setShowModal(true);
  };

  const openEdit = (doc) => {
    setEditing(doc);
    setForm({
      ...Object.fromEntries(Object.keys(EMPTY_FORM).map((k) => [k, doc[k] ?? ''])),
      latitude: doc.latitude ?? '', longitude: doc.longitude ?? '',
      customer_type: doc.customer_type || 'doctor',
    });
    setDups([]);
    setShowModal(true);
  };

  // Empty GPS fields are sent as null (MySQL rejects '' for DECIMAL columns); text is caught here first.
  const coord = (v, label, limit) => {
    const s = String(v ?? '').trim();
    if (!s) return { value: null };
    const n = Number(s);
    if (!Number.isFinite(n)) return { error: `${label} must be a number` };
    if (Math.abs(n) > limit) return { error: `${label} must be between -${limit} and ${limit}` };
    return { value: n };
  };

  const handleSubmit = async (force = false) => {
    if (!form.name.trim()) return toast.error('Name required');
    const lat = coord(form.latitude, 'Latitude', 90);
    const lng = coord(form.longitude, 'Longitude', 180);
    if (lat.error || lng.error) return toast.error(lat.error || lng.error);
    const payload = { ...form, area_id: form.area_id || null, latitude: lat.value, longitude: lng.value };
    try {
      if (editing) {
        await api.put(`/doctors/${editing.id}`, { ...payload, is_active: 1 });
        toast.success('Customer updated!');
      } else {
        await api.post('/doctors', { ...payload, force });
        toast.success('Customer added!');
      }
      setShowModal(false); load();
    } catch (err) {
      if (err.response?.status === 409 && err.response.data?.duplicates) {
        setDups(err.response.data.duplicates);
        toast.error('This customer may already exist — see the list below');
        return;
      }
      const msg = err.response?.data?.message
        || (err.response ? `Could not save doctor (error ${err.response.status})` : 'Could not reach the server. Check your internet and try again.');
      toast.error(msg);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Is doctor ko deactivate karna hai?')) return;
    try {
      await api.delete(`/doctors/${id}`);
      toast.success('Deactivated');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not deactivate doctor'); }
  };

  const q = search.toLowerCase();
  const filtered = doctors.filter(d => !search || [d.name, d.clinic_name, d.specialization, d.city, d.assigned_to, d.phone].some(v => v?.toLowerCase().includes(q)));
  const closeHistory = () => setHistory(null);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Customers</h1>
        <div className="flex flex-wrap gap-2 justify-end">
        <ImportButtons type="doctors" onImported={load} compact />
        <button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition">
          <span>+</span> Add Customer
        </button>
        </div>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {[{ value: '', label: 'All', icon: '📇' }, ...CUSTOMER_TYPES].map((t) => (
          <button key={t.value} onClick={() => setType(t.value)}
            className={`px-3 py-2 rounded-xl text-sm font-medium transition ${type === t.value ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700 hover:border-slate-500'}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="text" placeholder="Search name, city, mobile..."
          value={search} onChange={e => setSearch(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-blue-500 w-full sm:w-64"
        />
        <select value={filterArea} onChange={e => setFilterArea(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-blue-500">
          <option value="">All Areas</option>
          {areas.map(a => <option key={a.id} value={a.id}>{a.name} - {a.city}</option>)}
        </select>
        <span className="text-slate-500 text-sm self-center">{filtered.length} customer(s)</span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.length === 0 && <div className="col-span-3 text-slate-400 text-center py-12">No customers found</div>}
          {filtered.map(doc => (
            <div key={doc.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 bg-blue-600/20 rounded-xl flex items-center justify-center text-xl" title={customerType(doc.customer_type).label}>{customerType(doc.customer_type).icon}</div>
                <div className="flex gap-1">
                  <button onClick={() => setHistory(doc.id)} title="History: visits, samples, follow-ups" className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-slate-700 rounded-lg transition">🕘</button>
                  <button onClick={() => openEdit(doc)} className="p-1.5 text-slate-400 hover:text-blue-400 hover:bg-slate-700 rounded-lg transition">✏️</button>
                  <button onClick={() => handleDelete(doc.id)} className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded-lg transition">🗑️</button>
                </div>
              </div>
              <h3 className="text-white font-semibold">{doc.name}</h3>
              <p className="text-slate-500 text-xs">{customerType(doc.customer_type).label}</p>
              {doc.specialization && <p className="text-blue-400 text-sm">{doc.specialization}</p>}
              {doc.clinic_name && <p className="text-slate-400 text-sm mt-1">{doc.clinic_name}</p>}
              <div className="mt-2 space-y-1 text-xs text-slate-500">
                {doc.phone && <div>📞 {doc.phone}</div>}
                {(doc.city || doc.area_name) && <div>📍 {[doc.area_name, doc.city || doc.area_city, doc.district, doc.state].filter(Boolean).join(', ')}</div>}
                {doc.assigned_to && <div>👤 {doc.assigned_to}</div>}
                {(doc.category || doc.division) && <div>🏷️ {[doc.category, doc.division].filter(Boolean).join(' · ')}</div>}
                {doc.address && <div className="truncate">🏠 {doc.address}</div>}
                {doc.latitude && <div className="text-slate-600">GPS: {parseFloat(doc.latitude).toFixed(4)}, {parseFloat(doc.longitude).toFixed(4)}</div>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-slate-800 p-5 border-b border-slate-700 flex items-center justify-between">
              <h2 className="text-white font-semibold text-lg">{editing ? 'Edit Customer' : 'Add Customer'}</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Customer type</label>
                <div className="grid grid-cols-4 gap-2">
                  {CUSTOMER_TYPES.map((t) => (
                    <button key={t.value} type="button" onClick={() => setForm(p => ({ ...p, customer_type: t.value }))}
                      className={`rounded-xl py-2 text-xs border ${form.customer_type === t.value ? 'border-blue-500 bg-blue-500/20 text-blue-200' : 'border-slate-600 text-slate-300'}`}>
                      <div className="text-lg">{t.icon}</div>{t.label}
                    </button>
                  ))}
                </div>
              </div>
              {[
                { key: 'name', label: 'Name *' },
                { key: 'specialization', label: 'Specialization' },
                { key: 'clinic_name', label: form.customer_type === 'doctor' ? 'Clinic / Hospital Name' : 'Firm / Shop Name' },
                { key: 'phone', label: 'Phone' },
                { key: 'email', label: 'Email' },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">{f.label}</label>
                  <input type={f.key === 'email' ? 'email' : 'text'} value={form[f.key]}
                    onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              ))}
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Area</label>
                <select value={form.area_id} onChange={e => setForm(p => ({ ...p, area_id: e.target.value }))}
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500">
                  <option value="">-- Select Area --</option>
                  {areas.map(a => <option key={a.id} value={a.id}>{a.name} - {a.city}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {EXTRA_FIELDS.map(f => (
                  <div key={f.key}>
                    <label className="text-slate-300 text-sm font-medium block mb-1.5">{f.label}</label>
                    <input type="text" value={form[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                      list={f.key === 'assigned_to' ? 'salesman-names' : undefined}
                      placeholder={f.key === 'assigned_to' ? 'Salesman (MR) name' : undefined}
                      className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500" />
                  </div>
                ))}
                <datalist id="salesman-names">
                  {salesmen.map((w) => <option key={w.id} value={w.name}>{w.code || w.username}</option>)}
                </datalist>
              </div>
              <p className="text-slate-500 text-xs">Only the salesman in “Assigned To” (and their managers) sees this customer in the field app. Leave it empty to show it to the salesmen of its area / city.</p>
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Address</label>
                <textarea rows={2} value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))}
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">Latitude (optional)</label>
                  <input type="number" step="0.000001" value={form.latitude} onChange={e => setForm(p => ({ ...p, latitude: e.target.value }))}
                    placeholder="e.g. 26.9124"
                    className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">Longitude (optional)</label>
                  <input type="number" step="0.000001" value={form.longitude} onChange={e => setForm(p => ({ ...p, longitude: e.target.value }))}
                    placeholder="e.g. 75.7873"
                    className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>
            {dups.length > 0 && (
              <div className="mx-5 mb-4 bg-amber-900/30 border border-amber-700/60 rounded-xl p-3 text-sm">
                <div className="text-amber-300 font-medium mb-1">⚠️ Possible duplicate</div>
                {dups.map((d) => (
                  <div key={d.id} className="text-slate-200 text-xs py-0.5">
                    {customerType(d.customer_type).icon} <b>{d.name}</b>{d.city ? ` · ${d.city}` : ''}{d.phone ? ` · ${d.phone}` : ''}
                    <span className="text-amber-400"> ({d.match === 'mobile' ? 'same mobile' : 'same name + city'})</span>{!d.is_active && ' · inactive'}
                  </div>
                ))}
              </div>
            )}
            <div className="p-5 border-t border-slate-700 flex gap-3">
              <button onClick={() => setShowModal(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-2.5 rounded-xl text-sm transition">Cancel</button>
              {dups.length > 0 && !editing ? (
                <button onClick={() => handleSubmit(true)} className="flex-1 bg-amber-600 hover:bg-amber-700 text-white py-2.5 rounded-xl text-sm font-medium transition">Save anyway</button>
              ) : (
                <button onClick={() => handleSubmit(false)} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl text-sm font-medium transition">{editing ? 'Update' : 'Add Customer'}</button>
              )}
            </div>
          </div>
        </div>
      )}
      {history && <CustomerHistoryModal customerId={history} onClose={closeHistory} />}
    </div>
  );
}
