import React from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useT } from '../../utils/i18n';

const ITEMS = [
  { path: '/field/customers', icon: '📇', label: 'Customers', sub: 'Doctor, chemist, distributor, farmer' },
  { path: '/field/follow-ups', icon: '📅', label: 'Follow-ups', sub: 'Overdue, today, upcoming' },
  { path: '/field/catalogue', icon: '💊', label: 'Product catalogue', sub: 'Photo, composition, rate, brochure' },
  { path: '/field/expenses', icon: '🧾', label: 'Expenses (TA/DA)', sub: 'Claim and attach the receipt' },
  { path: '/field/collections', icon: '💰', label: 'Collections', sub: 'Payments and outstanding' },
  { path: '/field/stock', icon: '📦', label: 'Stock statements', sub: "Stockist's monthly stock and sale" },
  { path: '/field/leave', icon: '📝', label: 'Attendance & Leave', sub: 'Your attendance, leave requests' },
];

export default function FieldMorePage() {
  const navigate = useNavigate();
  const { isManager } = useOutletContext();
  const { t, lang, setLang } = useT();
  const items = isManager ? [{ path: '/field/team', icon: '👥', label: 'My team', sub: 'Live map, attendance, approvals' }, ...ITEMS] : ITEMS;
  return (
    <div className="p-4 max-w-lg mx-auto">
      <h1 className="text-xl font-bold text-white mb-4">{t('Menu')}</h1>
      <div className="space-y-2">
        {items.map((i) => (
          <button key={i.path} onClick={() => navigate(i.path)} className="w-full flex items-center gap-3 bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3 text-left">
            <span className="text-2xl w-9 text-center">{i.icon}</span>
            <div className="flex-1 min-w-0"><div className="text-white text-sm font-medium">{t(i.label)}</div><div className="text-slate-400 text-xs truncate">{t(i.sub)}</div></div>
            <span className="text-slate-500">›</span>
          </button>
        ))}
      </div>
      <div className="mt-5 bg-slate-800 border border-slate-700 rounded-xl p-3 flex items-center justify-between">
        <span className="text-white text-sm">🌐 {t('Language')}</span>
        <div className="flex rounded-lg overflow-hidden border border-slate-600 text-sm">
          {[['en', 'English'], ['hi', 'हिन्दी']].map(([k, label]) => (
            <button key={k} onClick={() => setLang(k)} className={`px-3 py-1 ${lang === k ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
