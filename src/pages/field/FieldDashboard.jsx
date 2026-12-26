import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { localYmd, money, monthLabel } from '../../utils/fieldForce';
import { useT } from '../../utils/i18n';

export default function FieldDashboard() {
  const { t: tr } = useT();
  const { user } = useAuth();
  const { hasActiveSession } = useOutletContext();
  const { t } = useT();
  const [todayPlans, setTodayPlans] = useState([]);
  const [todayVisits, setTodayVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [due, setDue] = useState({ overdue: 0, today: 0 });
  const [target, setTarget] = useState(null);
  const [showProducts, setShowProducts] = useState(false);
  const navigate = useNavigate();
  const today = localYmd();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [p, v] = await Promise.all([
          api.get('/visit-plans', { params: { date: today, status: 'planned', worker_id: user.id } }),
          api.get('/field/visits', { params: { date_from: today, date_to: today, worker_id: user.id } }),
        ]);
        setTodayPlans(p.data);
        setTodayVisits(v.data);
      } catch {}
      api.get('/targets/my').then((r) => setTarget(r.data)).catch(() => {});
      api.get('/follow-ups', { params: { status: 'open', worker_id: user.id } }).then((r) => {
        setDue({ overdue: r.data.filter((x) => x.bucket === 'overdue').length, today: r.data.filter((x) => x.bucket === 'today').length });
      }).catch(() => {});
      setLoading(false);
    };
    load();
  }, [today, user.id]);

  return (
    <div className="p-4 max-w-lg mx-auto">
      {/* Greeting */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white">{t('Namaste')}, {user?.name?.split(' ')[0]}! 👋</h1>
        <p className="text-slate-400 text-sm">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div>

      {/* Session Status Card */}
      <div className={`rounded-2xl p-5 mb-5 ${hasActiveSession ? 'bg-green-900/30 border border-green-700/50' : 'bg-slate-800 border border-slate-700'}`}>
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              {hasActiveSession ? (
                <><span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse inline-block" /><span className="text-green-400 font-semibold">{t('Checked in')}</span></>
              ) : (
                <><span className="text-3xl">📍</span><span className="text-white font-semibold">{t('Not checked in')}</span></>
              )}
            </div>
            <p className="text-slate-400 text-sm">
              {hasActiveSession ? t('GPS tracking is on (duty time)') : t('Check in with a selfie before starting work')}
            </p>
          </div>
          <button onClick={() => navigate('/field/session')}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition ${hasActiveSession ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}>
            {hasActiveSession ? t('View') : t('Check-in')}
          </button>
        </div>
      </div>

      {/* Monthly target */}
      {target && (target.mine?.target_amount || target.mine?.products?.length || target.team?.target) ? (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 mb-5">
          <div className="flex items-center justify-between mb-2">
            <div className="text-white font-semibold text-sm">🎯 Target · {monthLabel(target.month)}</div>
            <span className="text-slate-500 text-[11px]">{target.basis === 'primary' ? 'on invoices' : 'on approved orders'}</span>
          </div>
          {[['Mera', target.mine && { target: target.mine.target_amount, achieved: target.mine.achieved, percent: target.mine.percent }],
            ['Team', target.team && target.team.target ? target.team : null]].filter(([, v]) => v && v.target).map(([label, v]) => (
            <div key={label} className="mb-2">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">{label}: {money(v.achieved)} / {money(v.target)}</span>
                <span className={v.percent >= 100 ? 'text-emerald-300 font-semibold' : 'text-slate-300'}>{v.percent ?? 0}%</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${v.percent >= 100 ? 'bg-emerald-500' : v.percent >= 60 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, v.percent || 0)}%` }} />
              </div>
            </div>
          ))}
          {target.mine?.products?.length > 0 && (
            <>
              <button onClick={() => setShowProducts(!showProducts)} className="text-blue-300 text-xs">{showProducts ? 'Hide' : 'Show'} product targets ({target.mine.products.length})</button>
              {showProducts && target.mine.products.map((p) => (
                <div key={p.drug_id} className="flex justify-between text-xs py-1 border-t border-slate-700/60 mt-1">
                  <span className="text-slate-300 truncate pr-2">{p.name}</span>
                  <span className="text-slate-400 shrink-0">{p.target_qty ? `${p.achieved_qty}/${p.target_qty} pcs` : `${money(p.achieved_amount)}/${money(p.target_amount)}`} · {p.percent ?? 0}%</span>
                </div>
              ))}
            </>
          )}
        </div>
      ) : null}

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <button onClick={() => navigate('/field/follow-ups')} className="bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3 text-left">
          <div className="text-white text-sm font-medium">📅 Follow-ups</div>
          <div className="text-xs mt-0.5">
            <span className={due.overdue ? 'text-red-300' : 'text-slate-400'}>{due.overdue} overdue</span>
            <span className="text-slate-500"> · </span>
            <span className={due.today ? 'text-amber-300' : 'text-slate-400'}>{due.today} aaj</span>
          </div>
        </button>
        <button onClick={() => navigate('/field/orders?new=1')} className="bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3 text-left">
          <div className="text-white text-sm font-medium">🛒 New order</div>
          <div className="text-slate-400 text-xs mt-0.5">Customer / stockist ka order book karo</div>
        </button>
        <button onClick={() => navigate('/field/expenses')} className="bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3 text-left">
          <div className="text-white text-sm font-medium">🧾 Expense claim</div>
          <div className="text-slate-400 text-xs mt-0.5">TA / DA, receipt ke saath</div>
        </button>
        <button onClick={() => navigate('/field/leave')} className="bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3 text-left">
          <div className="text-white text-sm font-medium">📝 Attendance & Leave</div>
          <div className="text-slate-400 text-xs mt-0.5">Apni attendance dekhein, leave lein</div>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
          <div className="text-2xl font-bold text-white">{todayVisits.length}</div>
          <div className="text-slate-400 text-xs mt-0.5">{tr('Aaj ke Visits')}</div>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
          <div className="text-2xl font-bold text-white">{todayPlans.length}</div>
          <div className="text-slate-400 text-xs mt-0.5">Pending Plans</div>
        </div>
      </div>

      {/* Today's Visit Plans */}
      <div className="mb-5">
        <h2 className="text-white font-semibold mb-3">{tr('Aaj ke Plans')}</h2>
        {loading ? (
          <div className="flex justify-center py-4"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : todayPlans.length === 0 ? (
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center">
            <p className="text-slate-400 text-sm">Aaj ke liye koi plan nahi hai</p>
          </div>
        ) : (
          <div className="space-y-2">
            {todayPlans.map(p => (
              <div key={p.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3">
                <div className="font-medium text-white text-sm">👨‍⚕️ {p.doctor_name}</div>
                <div className="text-slate-400 text-xs mt-0.5">{p.clinic_name} · {p.area_name}</div>
                {p.sample_products && <div className="text-blue-400 text-xs mt-1">🧪 {p.sample_products}</div>}
                {p.purpose && <div className="text-slate-400 text-xs mt-0.5 italic">{p.purpose}</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Today's completed visits */}
      {todayVisits.length > 0 && (
        <div>
          <h2 className="text-white font-semibold mb-3">{tr('Aaj ke Visits')} ✅</h2>
          <div className="space-y-2">
            {todayVisits.map(v => (
              <div key={v.id} className="bg-slate-800 border border-slate-700 rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <div className="font-medium text-white text-sm">👨‍⚕️ {v.doctor_name}</div>
                  <span className="text-xs font-medium" style={{ color: getOutcomeColor(v.outcome) }}>
                    {v.outcome?.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-slate-400 text-xs mt-0.5">
                  {new Date(v.arrival_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  {v.duration_minutes > 0 && ` · ${v.duration_minutes} min`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function getOutcomeColor(outcome) {
  const map = { interested: '#22c55e', not_interested: '#ef4444', follow_up: '#f59e0b', sample_given: '#3b82f6', order_placed: '#8b5cf6', not_available: '#6b7280' };
  return map[outcome] || '#6b7280';
}
