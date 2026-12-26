import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { ImportButtons } from './import/DataImport';

// Salesman (MR) details from the client's SALESMAN sheet (also filled by Import Data → Salesmen)
const SALESMAN_FIELDS = [
  { key: 'code', label: 'Code' }, { key: 'designation', label: 'Designation' }, { key: 'email', label: 'Email', type: 'email' },
  { key: 'headquarter', label: 'Head Quarter' }, { key: 'ex_station', label: 'Ex-Station' }, { key: 'out_station', label: 'Out-Station' },
  { key: 'city', label: 'City' }, { key: 'state', label: 'State' }, { key: 'country', label: 'Country' },
  { key: 'division', label: 'Division' },
];
const isField = (role) => role === 'field_worker' || role === 'manager';
const DA_FIELDS = [
  { key: 'da_headquarter', label: 'DA Head Quarter' }, { key: 'da_ex_station', label: 'DA Ex Station' }, { key: 'da_out_station', label: 'DA Out Station' },
  { key: 'da_intransit', label: 'DA In Transit' }, { key: 'da_other', label: 'DA Other' },
];
const EXTRA_KEYS = [...SALESMAN_FIELDS, ...DA_FIELDS].map((f) => f.key);
const blankExtra = () => Object.fromEntries(EXTRA_KEYS.map((k) => [k, '']));

// usernames compared without any spaces / invisible characters (some were pasted from Excel)
const bareName = (v) => String(v || '').replace(/[\s\u00A0\u200B-\u200D\u2060\uFEFF]/g, '').toLowerCase();

export default function WorkersPage() {
  const [workers, setWorkers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [roleFilter, setRoleFilter] = useState('all');
  const [deleting, setDeleting] = useState(null); // { worker, history } from /delete-check
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', username: '', password: '', phone: '', role: 'worker', hourly_rate: '', department_ids: [], area_ids: [], manager_id: '', ...blankExtra() });

  const load = async () => {
    setLoading(true);
    try {
      const [w, d, a] = await Promise.all([api.get('/workers'), api.get('/departments'), api.get('/areas')]);
      setWorkers(w.data); setDepartments(d.data); setAreas(a.data);
    } catch { toast.error('Load failed'); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', username: '', password: '', phone: '', role: isField(roleFilter) ? roleFilter : 'worker', hourly_rate: '', department_ids: [], area_ids: [], manager_id: '', ...blankExtra() });
    setShowModal(true);
  };

  const openEdit = (w) => {
    setEditing(w);
    setForm({
      name: w.name, username: w.username, password: '', phone: w.phone || '',
      role: w.role, hourly_rate: w.hourly_rate || '',
      department_ids: w.departments?.map(d => d.id) || [],
      area_ids: w.areas?.map(a => a.id) || [],
      manager_id: w.manager_id ? String(w.manager_id) : '',
      ...Object.fromEntries(EXTRA_KEYS.map((k) => [k, w[k] ?? ''])),
    });
    setShowModal(true);
  };

  const toggleArr = (arr, val) => arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val];

  const handleSubmit = async () => {
    if (!form.name.trim() || (!editing && !form.username.trim())) return toast.error('Name aur Username required hain');
    try {
      const body = { ...form, manager_id: isField(form.role) ? (form.manager_id ? Number(form.manager_id) : null) : undefined };
      if (editing) {
        await api.put(`/workers/${editing.id}`, body);
        toast.success('Worker updated!');
      } else {
        if (!form.password.trim()) return toast.error('Password required hai');
        await api.post('/workers', body);
        toast.success('Worker add ho gaya!');
      }
      setShowModal(false); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };

  const handleToggleActive = async (w) => {
    try {
      await api.put(`/workers/${w.id}`, { ...w, manager_id: undefined, is_active: w.is_active ? 0 : 1 });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not update worker'); }
  };

  const openDelete = async (w) => {
    try {
      const r = await api.get(`/workers/${w.id}/delete-check`);
      setConfirmText(''); setDeleting(r.data);
    } catch (err) { toast.error(err.response?.data?.message || 'Could not check this worker'); }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      const r = await api.delete(`/workers/${deleting.worker.id}/permanent`, { data: { confirm_username: confirmText } });
      toast.success(r.data.message || 'Deleted');
      setDeleting(null); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
    setBusy(false);
  };

  const HISTORY_LABEL = {
    field_sessions: 'field duty sessions', location_points: 'GPS location points', doctor_visits: 'doctor visits',
    visit_plans: 'visit plans', time_logs: 'work time logs', expense_claims: 'expense claims',
  };

  const ROLE_LABEL = { worker: '🏭 Production', field_worker: '🏃 Field (MR)', manager: '🧑‍💼 Manager (ASM / RSM)', admin: '⚙️ Admin' };
  const managers = workers.filter((w) => w.role === 'manager' && w.is_active && (!editing || w.id !== editing.id));
  const teamSize = (m) => workers.filter((w) => w.manager_id === m.id).length;
  const filtered = workers.filter(w => roleFilter === 'all' || w.role === roleFilter);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Workers</h1>
        <div className="flex flex-wrap gap-2 justify-end">
        <span className="text-slate-400 text-xs self-center hidden md:inline">Salesmen (MR):</span>
        <ImportButtons type="salesmen" onImported={load} compact />
        <button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition">
          <span>+</span> Add Worker
        </button>
        </div>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {['all', 'worker', 'field_worker', 'manager'].map(r => (
          <button key={r} onClick={() => setRoleFilter(r)}
            className={`px-3 py-2 rounded-xl text-sm font-medium transition capitalize ${roleFilter === r ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700 hover:border-slate-500'}`}>
            {r === 'all' ? 'All' : r === 'worker' ? '🏭 Production' : r === 'manager' ? '🧑‍💼 Managers' : '🏃 Field (MR)'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(w => (
            <div key={w.id} className={`bg-slate-800 border rounded-2xl p-4 ${w.is_active ? 'border-slate-700' : 'border-slate-700/50 opacity-60'}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 bg-blue-600/20 rounded-xl flex items-center justify-center text-xl">
                  {w.role === 'field_worker' ? '🏃' : w.role === 'manager' ? '🧑‍💼' : '👷'}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(w)} className="p-1.5 text-slate-400 hover:text-blue-400 hover:bg-slate-700 rounded-lg text-sm transition">✏️</button>
                  <button onClick={() => handleToggleActive(w)} title={w.is_active ? 'Deactivate (stop login, keep history)' : 'Activate again'} className={`p-1.5 hover:bg-slate-700 rounded-lg text-sm transition ${w.is_active ? 'text-slate-400 hover:text-red-400' : 'text-green-400'}`}>
                    {w.is_active ? '🚫' : '✅'}
                  </button>
                  <button onClick={() => openDelete(w)} title="Delete permanently" aria-label="Delete permanently"
                    className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded-lg text-sm transition">🗑️</button>
                </div>
              </div>
              <h3 className="text-white font-semibold">{w.name}</h3>
              <p className="text-slate-400 text-sm">@{w.username}{w.code && w.code !== w.username ? ` · ${w.code}` : ''}</p>
              <div className="mt-2 space-y-1 text-xs text-slate-500">
                <div>{ROLE_LABEL[w.role]}</div>
                {w.phone && <div>📞 {w.phone}</div>}
                {(w.designation || w.headquarter) && <div>🏢 {[w.designation, w.headquarter && `HQ ${w.headquarter}`].filter(Boolean).join(' · ')}</div>}
                {w.manager_name ? <div>👤 Manager: {w.manager_name}</div> : w.reports_to ? <div className="text-amber-400/80">👤 Reports to {w.reports_to} (not linked)</div> : null}
                {w.role === 'manager' && <div>👥 Team: {teamSize(w)} direct</div>}
                {w.hourly_rate > 0 && <div>💰 ₹{w.hourly_rate}/hr</div>}
              </div>
              {w.departments?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {w.departments.map(d => (
                    <span key={d.id} className="text-xs px-2 py-0.5 rounded-full text-white" style={{ background: d.color + '33', border: `1px solid ${d.color}55` }}>{d.name}</span>
                  ))}
                </div>
              )}
              {w.areas?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {w.areas.map(a => <span key={a.id} className="text-xs px-2 py-0.5 bg-slate-700 text-slate-300 rounded-full">{a.name}</span>)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-slate-800 border border-red-700/60 rounded-2xl w-full max-w-md">
            <div className="p-5 border-b border-slate-700 flex items-center justify-between">
              <h2 className="text-white font-semibold text-lg">Delete worker permanently?</h2>
              <button onClick={() => setDeleting(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <p className="text-slate-300"><b className="text-white">{deleting.worker.name}</b> (@{deleting.worker.username}) will be removed and cannot log in again. <b className="text-red-300">This cannot be undone.</b></p>
              {Object.entries(HISTORY_LABEL).some(([k]) => deleting.history[k] > 0) ? (
                <div className="bg-red-900/20 border border-red-800/50 rounded-xl p-3">
                  <p className="text-red-200 font-medium mb-1">This worker's records will also be deleted:</p>
                  <ul className="text-slate-300 list-disc pl-5">
                    {Object.entries(HISTORY_LABEL).filter(([k]) => deleting.history[k] > 0).map(([k, l]) => <li key={k}>{deleting.history[k]} {l}</li>)}
                  </ul>
                </div>
              ) : <p className="text-slate-400">This worker has no visits, GPS points or time logs.</p>}
              {deleting.history.sales_orders > 0 && (
                <p className="text-amber-300">{deleting.history.sales_orders} sales order(s) were booked by this person, so they cannot be deleted. Deactivate them instead to keep the order history.</p>
              )}
              {deleting.history.tasks_to_unassign > 0 && (
                <p className="text-slate-400">{deleting.history.tasks_to_unassign} production task(s) stay, but become unassigned.</p>
              )}
              <p className="text-slate-400 text-xs">Tip: to keep the history, leave the worker deactivated instead.</p>
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Type <b className="text-white font-mono">{deleting.worker.username}</b> to confirm</label>
                <input value={confirmText} onChange={e => setConfirmText(e.target.value)} autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false}
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-red-500" />
              </div>
            </div>
            <div className="p-5 border-t border-slate-700 flex gap-3">
              <button onClick={() => setDeleting(null)} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-2.5 rounded-xl text-sm transition">Cancel</button>
              <button onClick={handleDelete} disabled={busy || bareName(confirmText) !== bareName(deleting.worker.username)}
                className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white py-2.5 rounded-xl text-sm font-medium transition">{busy ? 'Deleting…' : 'Delete permanently'}</button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-slate-800 p-5 border-b border-slate-700 flex items-center justify-between">
              <h2 className="text-white font-semibold text-lg">{editing ? 'Edit Worker' : 'Add Worker'}</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-5 space-y-4">
              {[
                { key: 'name', label: 'Full Name *' },
                { key: 'username', label: 'Username *', disabled: !!editing },
                { key: 'phone', label: 'Phone' },
                { key: 'hourly_rate', label: 'Hourly Rate (₹)', type: 'number' },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">{f.label}</label>
                  <input type={f.type || 'text'} value={form[f.key]} disabled={f.disabled}
                    onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500 disabled:opacity-50"
                  />
                </div>
              ))}
              {!editing && (
                <div>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">Password *</label>
                  <input type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                    className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}
              <div>
                <label className="text-slate-300 text-sm font-medium block mb-1.5">Role</label>
                <select value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500">
                  <option value="worker">🏭 Production Worker</option>
                  <option value="field_worker">🏃 Field Worker (MR)</option>
                  <option value="manager">🧑‍💼 Manager (ASM / RSM / Sales Head)</option>
                </select>
                {editing && !isField(editing.role) && isField(form.role) && (
                  <p className="text-amber-400 text-xs mt-1">A production worker's role cannot be changed here.</p>
                )}
                {form.role === 'manager' && <p className="text-slate-400 text-xs mt-1">A manager uses the field app with a Team tab: sees their team's attendance, visits, follow-ups and approves leave.</p>}
              </div>
              {isField(form.role) && (
                <div>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">Manager (reports to)</label>
                  <select value={form.manager_id} onChange={e => setForm(p => ({ ...p, manager_id: e.target.value }))}
                    className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500">
                    <option value="">— No manager —</option>
                    {managers.map(m => <option key={m.id} value={m.id}>{m.name}{m.designation ? ` (${m.designation})` : ''}</option>)}
                  </select>
                  {managers.length === 0 && <p className="text-slate-500 text-xs mt-1">No managers yet: give someone the role “Manager” first.</p>}
                  {editing?.reports_to && !form.manager_id && <p className="text-amber-400 text-xs mt-1">Sheet says “{editing.reports_to}”, but no manager with that name was found.</p>}
                </div>
              )}
              {form.role === 'worker' && (
                <div>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">Departments</label>
                  <div className="flex flex-wrap gap-2">
                    {departments.map(d => (
                      <button key={d.id} type="button"
                        onClick={() => setForm(p => ({ ...p, department_ids: toggleArr(p.department_ids, d.id) }))}
                        className={`text-xs px-2.5 py-1.5 rounded-full border transition ${form.department_ids.includes(d.id) ? 'text-white' : 'border-slate-600 text-slate-300'}`}
                        style={form.department_ids.includes(d.id) ? { background: d.color + '33', borderColor: d.color } : {}}>
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {isField(form.role) && (
                <details className="bg-slate-900/40 border border-slate-700 rounded-xl p-3" open={!!(form.code || form.headquarter || form.designation)}>
                  <summary className="text-slate-300 text-sm font-medium cursor-pointer">Salesman (MR) details</summary>
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    {[...SALESMAN_FIELDS, ...DA_FIELDS].map(f => (
                      <div key={f.key}>
                        <label className="text-slate-400 text-xs font-medium block mb-1">{f.label}</label>
                        <input type={f.type || (f.key.startsWith('da_') ? 'number' : 'text')} min="0" value={form[f.key]}
                          onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                          className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500" />
                      </div>
                    ))}
                  </div>
                </details>
              )}
              {isField(form.role) && (
                <div>
                  <label className="text-slate-300 text-sm font-medium block mb-1.5">Assigned Areas</label>
                  <div className="flex flex-wrap gap-2">
                    {areas.map(a => (
                      <button key={a.id} type="button"
                        onClick={() => setForm(p => ({ ...p, area_ids: toggleArr(p.area_ids, a.id) }))}
                        className={`text-xs px-2.5 py-1.5 rounded-full border transition ${form.area_ids.includes(a.id) ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-600 text-slate-300 hover:border-slate-400'}`}>
                        {a.name} - {a.city}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="p-5 border-t border-slate-700 flex gap-3">
              <button onClick={() => setShowModal(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-2.5 rounded-xl text-sm transition">Cancel</button>
              <button onClick={handleSubmit} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl text-sm font-medium transition">{editing ? 'Update' : 'Add Worker'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
