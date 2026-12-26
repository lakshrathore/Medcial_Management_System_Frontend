import React, { useState, useEffect, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import { compressImage, getPosition } from '../../utils/fieldForce';
import { useT } from '../../utils/i18n';
import { hasBackgroundGps } from '../../utils/native';

// Front-camera selfie: on phones `capture="user"` opens the selfie camera directly
function SelfieInput({ label, file, setFile, required }) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <label className="block cursor-pointer">
      <input type="file" accept="image/*" capture="user" className="hidden"
        onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setFile(await compressImage(f)); }} />
      {preview ? (
        <div className="relative">
          <img src={preview} alt="Selfie" className="w-40 h-40 object-cover rounded-full mx-auto border-4 border-green-600" />
          <div className="text-center text-xs text-slate-400 mt-2">Tap to take again</div>
        </div>
      ) : (
        <div className="w-40 h-40 rounded-full mx-auto border-2 border-dashed border-slate-500 flex flex-col items-center justify-center text-slate-300 hover:border-blue-400">
          <span className="text-4xl">🤳</span>
          <span className="text-xs mt-1">{label}{required ? ' *' : ''}</span>
        </div>
      )}
    </label>
  );
}

export default function FieldSessionPage() {
  const { t: tr } = useT();
  const { hasActiveSession, setHasActiveSession, sessionId, setSessionId, startLocationTracking, stopLocationTracking } = useOutletContext();
  const [sessionDetail, setSessionDetail] = useState(null);
  const [visits, setVisits] = useState([]);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [elapsed, setElapsed] = useState('');
  const [startTime, setStartTime] = useState(null);
  const timerRef = useRef(null);
  const [selfieMode, setSelfieMode] = useState('required');
  const [selfie, setSelfie] = useState(null);
  const [outSelfie, setOutSelfie] = useState(null);
  const [showCheckout, setShowCheckout] = useState(false);

  useEffect(() => {
    api.get('/field/attendance-config').then((r) => setSelfieMode(r.data.selfie)).catch(() => {});
  }, []);

  useEffect(() => {
    if (hasActiveSession && sessionId) {
      loadSessionDetail();
      loadVisits();
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [hasActiveSession, sessionId]);

  const loadSessionDetail = async () => {
    try {
      const r = await api.get(`/field/sessions/${sessionId}`);
      setSessionDetail(r.data);
      const st = new Date(r.data.start_time);
      setStartTime(st);
      startTimer(st);
    } catch {}
  };

  const loadVisits = async () => {
    if (!sessionId) return;
    try {
      const r = await api.get(`/field/sessions/${sessionId}`);
      setVisits(r.data.visits || []);
    } catch {}
  };

  const startTimer = (st) => {
    if (timerRef.current) clearInterval(timerRef.current);
    const update = () => {
      const diff = Math.floor((Date.now() - st.getTime()) / 1000);
      const h = Math.floor(diff / 3600), m = Math.floor((diff % 3600) / 60), s = diff % 60;
      setElapsed(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    update();
    timerRef.current = setInterval(update, 1000);
  };

  const sendForm = (loc, photo, extra = {}) => {
    const fd = new FormData();
    Object.entries({ ...loc, ...extra }).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') fd.append(k, v); });
    if (photo) fd.append('selfie', photo);
    return fd;
  };

  const handleStartSession = async () => {
    if (selfieMode === 'required' && !selfie) return toast.error('Pehle selfie lijiye 🤳');
    setGettingLocation(true);
    try {
      const loc = await getPosition();
      if (loc.latitude === undefined) {
        toast.error('Location nahi mili. Phone ki Location (GPS) on karke try karo.');
        setGettingLocation(false);
        return;
      }
      setCurrentLocation(loc);
      const r = await api.post('/field/session/start', sendForm(loc, selfieMode === 'off' ? null : selfie));
      setHasActiveSession(true);
      setSessionId(r.data.session_id);
      startLocationTracking(r.data.session_id);
      setSelfie(null);
      toast.success('Check-in ho gaya! 🚀');
      setTimeout(() => loadSessionDetail(), 500);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Check-in nahi hua. Dobara try karo.');
    }
    setGettingLocation(false);
  };

  const handleEndSession = async () => {
    setGettingLocation(true);
    try {
      const loc = await getPosition(10000);
      await api.post('/field/session/end', sendForm(loc, selfieMode === 'off' ? null : outSelfie, { notes: '' }));
      stopLocationTracking?.();
      setHasActiveSession(false);
      setSessionId(null);
      setSessionDetail(null);
      setElapsed('');
      setOutSelfie(null);
      setShowCheckout(false);
      if (timerRef.current) clearInterval(timerRef.current);
      toast.success('Check-out ho gaya! 👋');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error');
    }
    setGettingLocation(false);
  };

  if (!hasActiveSession) {
    return (
      <div className="p-4 max-w-lg mx-auto">
        <h1 className="text-xl font-bold text-white mb-1">{tr('Attendance — Check-in')}</h1>
        <p className="text-slate-400 text-sm mb-5">Kaam shuru karne se pehle check-in karo</p>

        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 text-center">
          {selfieMode !== 'off' && (
            <div className="mb-5">
              <SelfieInput label="Selfie lijiye" file={selfie} setFile={setSelfie} required={selfieMode === 'required'} />
            </div>
          )}
          <button
            onClick={handleStartSession}
            disabled={gettingLocation || (selfieMode === 'required' && !selfie)}
            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white py-4 rounded-xl font-semibold text-lg flex items-center justify-center gap-3 transition"
          >
            {gettingLocation ? (
              <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Location le raha hai...</>
            ) : (
              <><span className="text-2xl">✅</span> Check-in</>
            )}
          </button>
          <p className="text-slate-400 text-xs mt-3">Selfie, GPS location aur time ke saath attendance lagegi.</p>
        </div>

        <div className="mt-4 bg-blue-900/20 border border-blue-800/50 rounded-xl p-4">
          <h3 className="text-blue-300 text-sm font-medium mb-2">📍 Location tracking</h3>
          <ul className="space-y-1.5 text-slate-300 text-sm">
            <li>• Aapki location <b>sirf check-in se check-out tak</b> record hoti hai (duty time).</li>
            <li>• Aapke manager aur admin route aur visits dekh sakte hain.</li>
            <li>• Check-out ke baad koi tracking nahi hoti.</li>
            <li>• {hasBackgroundGps()
              ? 'Phone lock kar sakte hain, GPS chalta rahega (notification dikhega). Location (precise) on rakhein.'
              : 'Duty ke dauraan app khula rakhein aur phone ki Location (precise) on rakhein.'}</li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 max-w-lg mx-auto">
      {/* Active Session Banner */}
      <div className="bg-green-900/30 border border-green-700/50 rounded-2xl p-4 mb-5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse inline-block" />
            <span className="text-green-400 font-semibold">Checked in · GPS on</span>
          </div>
          <div className="text-green-300 font-mono text-lg font-bold">{elapsed}</div>
        </div>
        {sessionDetail && (
          <p className="text-slate-400 text-xs">
            Check-in: {new Date(sessionDetail.start_time).toLocaleTimeString('en-IN')} · {visits.length} visits
          </p>
        )}
      </div>

      {/* Visits in this session */}
      <div className="mb-5">
        <h2 className="text-white font-semibold mb-3">{tr('Aaj ke Visits')} ({visits.length})</h2>
        {visits.length === 0 ? (
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center text-slate-400 text-sm">
            Abhi tak koi visit nahi hui. Visit page pe jao.
          </div>
        ) : (
          <div className="space-y-2">
            {visits.map((v, i) => (
              <div key={v.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3 flex items-start gap-3">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                  style={{ background: getOutcomeColor(v.outcome) }}>{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-white text-sm font-medium">{v.doctor_name}</div>
                  <div className="text-slate-400 text-xs">{v.clinic_name}</div>
                  <div className="flex gap-3 text-xs text-slate-500 mt-0.5 flex-wrap">
                    <span>{new Date(v.arrival_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                    {v.duration_minutes > 0 && <span>⏱ {v.duration_minutes} min</span>}
                    {v.distance_from_prev_km > 0 && <span>📍 {v.distance_from_prev_km} km</span>}
                  </div>
                </div>
                <span className="text-xs font-medium flex-shrink-0" style={{ color: getOutcomeColor(v.outcome) }}>
                  {v.outcome?.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Check-out */}
      {!showCheckout ? (
        <button
          onClick={() => setShowCheckout(true)}
          className="w-full bg-red-600/20 hover:bg-red-600/40 border border-red-700/50 text-red-400 py-4 rounded-xl font-semibold flex items-center justify-center gap-3 transition"
        >
          <span className="text-2xl">🏁</span> Check-out
        </button>
      ) : (
        <div className="bg-slate-800 border border-red-800/60 rounded-2xl p-5 text-center">
          <h3 className="text-white font-semibold mb-3">Check-out karein?</h3>
          {selfieMode !== 'off' && (
            <div className="mb-4">
              <SelfieInput label="Check-out selfie" file={outSelfie} setFile={setOutSelfie} />
            </div>
          )}
          <p className="text-slate-400 text-xs mb-4">Check-out ke baad GPS tracking band ho jayegi.</p>
          <div className="flex gap-3">
            <button onClick={() => { setShowCheckout(false); setOutSelfie(null); }} disabled={gettingLocation}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-xl text-sm">Cancel</button>
            <button onClick={handleEndSession} disabled={gettingLocation}
              className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2">
              {gettingLocation ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : '🏁'} Check-out
            </button>
          </div>
        </div>
      )}
      <p className="text-slate-500 text-xs text-center mt-2">Din ka kaam khatam hone par check-out karo</p>
    </div>
  );
}

function getOutcomeColor(outcome) {
  const map = { interested: '#22c55e', not_interested: '#ef4444', follow_up: '#f59e0b', sample_given: '#3b82f6', order_placed: '#8b5cf6', not_available: '#6b7280' };
  return map[outcome] || '#6b7280';
}
