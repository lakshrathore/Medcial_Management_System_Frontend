import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import {
  ATTENDANCE_STATUS, downloadCsv, fmtDate, fmtMinutes, fmtTime, localYmd,
} from '../../utils/fieldForce';

const selectCls = 'bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-500';
const mapLink = (lat, lng) => (lat && lng ? `https://www.google.com/maps?q=${lat},${lng}` : null);
const lastDay = (month) => {
  const [y, m] = month.split('-').map(Number);
  return localYmd(new Date(y, m, 0));
};

function Badge({ status }) {
  const s = ATTENDANCE_STATUS[status] || ATTENDANCE_STATUS.absent;
  return <span className={`text-xs px-2 py-0.5 rounded-full ${s.dark}`}>{s.label}</span>;
}

function Register() {
  const [mode, setMode] = useState('day'); // day | month
  const [day, setDay] = useState(localYmd());
  const [month, setMonth] = useState(localYmd().slice(0, 7));
  const [workerId, setWorkerId] = useState('');
  const [people, setPeople] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selfie, setSelfie] = useState(null);

  useEffect(() => {
    api.get('/workers').then((r) => setPeople(r.data.filter((w) => w.role === 'field_worker' || w.role === 'manager'))).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const from = mode === 'day' ? day : `${month}-01`;
    const to = mode === 'day' ? day : lastDay(month);
    try {
      const r = await api.get('/attendance', { params: { from, to, worker_id: workerId || undefined } });
      setData(r.data);
    } catch (err) { toast.error(err.response?.data?.message || 'Attendance load failed'); }
    setLoading(false);
  }, [mode, day, month, workerId]);
  useEffect(() => { load(); }, [load]);

  const showSelfie = async (sessionId, which, name, time) => {
    try {
      const r = await api.get(`/attendance/selfie/${sessionId}`, { params: { which } });
      setSelfie({ url: r.data.url, title: `${name} · ${which === 'end' ? 'Check-out' : 'Check-in'} ${fmtTime(time)}` });
    } catch (err) { toast.error(err.response?.data?.message || 'No selfie'); }
  };

  const exportCsv = () => {
    if (!data) return;
    if (mode === 'day') {
      downloadCsv(`attendance-${day}.csv`,
        ['Name', 'Code', 'Manager', 'Status', 'Check-in', 'Check-out', 'Hours', 'Visits', 'Check-in location', 'Leave'],
        data.people.map((p) => {
          const d = p.days[0];
          const s0 = d.sessions[0];
          return [p.name, p.code || '', p.manager_name || '', ATTENDANCE_STATUS[d.status]?.label, fmtTime(d.first_in), d.checked_in_now ? 'Still on duty' : fmtTime(d.last_out),
            fmtMinutes(d.minutes), d.visits, s0 ? mapLink(s0.start_location_lat, s0.start_location_lng) || '' : '', d.leave ? `${d.leave.type}${d.leave.half_day ? ' (half)' : ''}` : ''];
        }));
    } else {
      downloadCsv(`attendance-${month}.csv`,
        ['Name', 'Code', 'Manager', ...data.days.map((d) => d.slice(8)), 'Present', 'Half day', 'Leave', 'Absent', 'Hours'],
        data.people.map((p) => [p.name, p.code || '', p.manager_name || '', ...p.days.map((d) => ATTENDANCE_STATUS[d.status]?.short),
          p.totals.present, p.totals.half_day, p.totals.leave, p.totals.absent, fmtMinutes(p.totals.minutes)]));
    }
  };

  const totals = data ? data.people.reduce((a, p) => {
    if (mode === 'day') { const st = p.days[0]?.status; a[st] = (a[st] || 0) + 1; }
    return a;
  }, {}) : {};

  return (
    <div>
      <div className="flex flex-wrap gap-2 items-center mb-4">
        <div className="flex bg-slate-800 border border-slate-700 rounded-xl p-0.5 text-sm">
          {[['day', 'Day'], ['month', 'Month']].map(([k, l]) => (
            <button key={k} onClick={() => setMode(k)} className={`px-3 py-1.5 rounded-lg ${mode === k ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{l}</button>
          ))}
        </div>
        {mode === 'day'
          ? <input type="date" className={selectCls} value={day} max={localYmd()} onChange={(e) => setDay(e.target.value)} />
          : <input type="month" className={selectCls} value={month} max={localYmd().slice(0, 7)} onChange={(e) => setMonth(e.target.value)} />}
        <select className={selectCls} value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
          <option value="">Everyone</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.role === 'manager' ? ' (Manager)' : ''}</option>)}
        </select>
        <button onClick={exportCsv} className="ml-auto bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-xl text-sm">⬇ Export Excel</button>
      </div>

      {mode === 'day' && data && (
        <div className="flex flex-wrap gap-2 mb-3 text-sm">
          {['present', 'half_day', 'leave', 'absent', 'off'].filter((k) => totals[k]).map((k) => (
            <span key={k} className={`px-3 py-1 rounded-full ${ATTENDANCE_STATUS[k].dark}`}>{ATTENDANCE_STATUS[k].label}: {totals[k]}</span>
          ))}
        </div>
      )}

      {loading && !data ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : !data || data.people.length === 0 ? (
        <div className="text-slate-400 text-center py-12">No salesmen found</div>
      ) : mode === 'day' ? (
        <div className="overflow-x-auto bg-slate-800 border border-slate-700 rounded-2xl">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase">
              <tr className="border-b border-slate-700">
                {['Name', 'Status', 'Check-in', 'Check-out', 'Hours', 'Visits', 'Location'].map((h) => <th key={h} className="text-left px-3 py-2 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.people.map((p) => {
                const d = p.days[0];
                return (
                  <tr key={p.id} className="border-b border-slate-700/50 align-top">
                    <td className="px-3 py-2">
                      <div className="text-white">{p.name} {p.role === 'manager' && <span className="text-[10px] text-blue-300">Manager</span>}</div>
                      <div className="text-slate-500 text-xs">{[p.code, p.manager_name && `→ ${p.manager_name}`].filter(Boolean).join(' ')}</div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge status={d.status} />
                      {d.leave && <div className="text-amber-300/80 text-xs mt-1 capitalize">{d.leave.type} leave{d.leave.half_day ? ' (half)' : ''}</div>}
                    </td>
                    <td className="px-3 py-2 text-slate-200">
                      {d.sessions.map((x) => (
                        <div key={x.id} className="flex items-center gap-1.5">
                          {fmtTime(x.start_time)}
                          {x.has_start_selfie && <button onClick={() => showSelfie(x.id, 'start', p.name, x.start_time)} title="Check-in selfie" className="hover:scale-110">🤳</button>}
                        </div>
                      ))}
                      {!d.sessions.length && '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-200">
                      {d.sessions.map((x) => (
                        <div key={x.id} className="flex items-center gap-1.5">
                          {x.end_time ? fmtTime(x.end_time) : <span className="text-green-400 text-xs">● on duty</span>}
                          {x.has_end_selfie && <button onClick={() => showSelfie(x.id, 'end', p.name, x.end_time)} title="Check-out selfie" className="hover:scale-110">🤳</button>}
                        </div>
                      ))}
                      {!d.sessions.length && '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-200">{fmtMinutes(d.minutes)}</td>
                    <td className="px-3 py-2 text-slate-200">{d.visits || '—'}</td>
                    <td className="px-3 py-2 text-xs">
                      {d.sessions.map((x) => (
                        <div key={x.id} className="space-x-2">
                          {mapLink(x.start_location_lat, x.start_location_lng) && <a className="text-blue-400 hover:underline" target="_blank" rel="noreferrer" href={mapLink(x.start_location_lat, x.start_location_lng)}>In 📍</a>}
                          {mapLink(x.end_location_lat, x.end_location_lng) && <a className="text-blue-400 hover:underline" target="_blank" rel="noreferrer" href={mapLink(x.end_location_lat, x.end_location_lng)}>Out 📍</a>}
                        </div>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto bg-slate-800 border border-slate-700 rounded-2xl">
          <table className="text-xs">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th className="text-left px-3 py-2 sticky left-0 bg-slate-800 min-w-[160px]">Name</th>
                {data.days.map((d) => <th key={d} className={`px-1 py-2 font-medium ${new Date(`${d}T00:00:00`).getDay() === 0 ? 'text-slate-600' : ''}`}>{Number(d.slice(8))}</th>)}
                {['P', 'H', 'L', 'A', 'Hours'].map((h) => <th key={h} className="px-2 py-2">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.people.map((p) => (
                <tr key={p.id} className="border-b border-slate-700/50">
                  <td className="px-3 py-1.5 sticky left-0 bg-slate-800 text-white whitespace-nowrap">{p.name}</td>
                  {p.days.map((d) => {
                    const s = ATTENDANCE_STATUS[d.status] || ATTENDANCE_STATUS.absent;
                    return (
                      <td key={d.date} className="px-0.5 py-1 text-center">
                        <span title={`${fmtDate(d.date)} · ${s.label}${d.first_in ? ` · ${fmtTime(d.first_in)}–${d.last_out ? fmtTime(d.last_out) : 'on duty'}` : ''}`}
                          className={`inline-block w-6 py-0.5 rounded ${s.dark}`}>{s.short}</span>
                      </td>
                    );
                  })}
                  <td className="px-2 text-emerald-300 text-center">{p.totals.present}</td>
                  <td className="px-2 text-lime-300 text-center">{p.totals.half_day}</td>
                  <td className="px-2 text-amber-300 text-center">{p.totals.leave}</td>
                  <td className="px-2 text-red-300 text-center">{p.totals.absent}</td>
                  <td className="px-2 text-slate-200 whitespace-nowrap">{fmtMinutes(p.totals.minutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-slate-500 text-xs p-3">P present · H half-day leave + worked · L leave · A absent · S Sunday · Hover a day for times.</p>
        </div>
      )}

      {selfie && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelfie(null)}>
          <div className="text-center">
            <img src={selfie.url} alt="Selfie" className="max-h-[75vh] max-w-full rounded-2xl mx-auto" />
            <div className="text-white text-sm mt-2">{selfie.title}</div>
            <div className="text-slate-400 text-xs">Link expires in 5 minutes · click anywhere to close</div>
          </div>
        </div>
      )}
    </div>
  );
}

function LeaveRequests() {
  const [status, setStatus] = useState('pending');
  const [rows, setRows] = useState([]);
  const load = useCallback(async () => {
    try {
      const r = await api.get('/leave', { params: { scope: 'team', status: status || undefined } });
      setRows(r.data);
    } catch { toast.error('Load failed'); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const decide = async (l, s) => {
    const note = window.prompt(s === 'approved' ? 'Note (optional):' : 'Reason for rejecting (optional):', '');
    if (note === null) return;
    try { await api.put(`/leave/${l.id}/decision`, { status: s, note }); toast.success(s === 'approved' ? 'Approved' : 'Rejected'); load(); } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
  };

  return (
    <div>
      <div className="flex gap-2 mb-4 flex-wrap">
        {[['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled'], ['', 'All']].map(([k, l]) => (
          <button key={k} onClick={() => setStatus(k)} className={`px-3 py-2 rounded-xl text-sm ${status === k ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>{l}</button>
        ))}
      </div>
      {rows.length === 0 ? <div className="text-slate-400 text-center py-12">No leave requests</div> : (
        <div className="overflow-x-auto bg-slate-800 border border-slate-700 rounded-2xl">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-xs uppercase"><tr className="border-b border-slate-700">
              {['Name', 'Dates', 'Type', 'Reason', 'Status', ''].map((h) => <th key={h} className="text-left px-3 py-2 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className="border-b border-slate-700/50 align-top">
                  <td className="px-3 py-2 text-white">{l.user_name}<div className="text-slate-500 text-xs">{l.user_code}</div></td>
                  <td className="px-3 py-2 text-slate-200">{fmtDate(l.from_date)}{l.to_date !== l.from_date ? ` – ${fmtDate(l.to_date)}` : ''}<div className="text-slate-500 text-xs">{l.half_day ? 'Half day' : `${l.days} day(s)`}</div></td>
                  <td className="px-3 py-2 text-slate-200 capitalize">{l.leave_type}</td>
                  <td className="px-3 py-2 text-slate-300 max-w-xs">{l.reason || '—'}</td>
                  <td className="px-3 py-2 capitalize text-slate-200">{l.status}{l.decided_by_name && <div className="text-slate-500 text-xs normal-case">by {l.decided_by_name}{l.decision_note ? `: ${l.decision_note}` : ''}</div>}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {l.status !== 'cancelled' && l.status !== 'approved' && <button onClick={() => decide(l, 'approved')} className="text-emerald-400 hover:underline text-xs mr-3">✓ Approve</button>}
                    {l.status !== 'cancelled' && l.status !== 'rejected' && <button onClick={() => decide(l, 'rejected')} className="text-red-400 hover:underline text-xs">✕ Reject</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AttendancePage() {
  const [tab, setTab] = useState('register');
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold text-white">Attendance & Leave</h1>
      </div>
      <p className="text-slate-400 text-sm mb-4">Salesmen check in and out in the field app with a selfie and GPS. Selfies are private: they open only here (and for the person's manager), through a link that expires in 5 minutes.</p>
      <div className="flex gap-2 mb-5">
        {[['register', '🗓️ Register'], ['leave', '📝 Leave requests']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-xl text-sm font-medium ${tab === k ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>{l}</button>
        ))}
      </div>
      {tab === 'register' ? <Register /> : <LeaveRequests />}
    </div>
  );
}
