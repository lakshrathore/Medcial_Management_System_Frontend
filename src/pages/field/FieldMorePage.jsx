import React from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';

const ITEMS = [
  { path: '/field/customers', icon: '📇', label: 'Customers', sub: 'Doctor, chemist, distributor, farmer' },
  { path: '/field/follow-ups', icon: '📅', label: 'Follow-ups', sub: 'Overdue, aaj, aage' },
  { path: '/field/catalogue', icon: '💊', label: 'Product catalogue', sub: 'Photo, composition, rate, brochure' },
  { path: '/field/expenses', icon: '🧾', label: 'Expenses (TA/DA)', sub: 'Claim karo, receipt lagao' },
  { path: '/field/collections', icon: '💰', label: 'Collections', sub: 'Payment aur outstanding' },
  { path: '/field/stock', icon: '📦', label: 'Stock statements', sub: 'Stockist ka mahine ka stock / sale' },
  { path: '/field/leave', icon: '📝', label: 'Attendance & Leave', sub: 'Apni attendance, leave request' },
];

export default function FieldMorePage() {
  const navigate = useNavigate();
  const { isManager } = useOutletContext();
  const items = isManager ? [{ path: '/field/team', icon: '👥', label: 'My team', sub: 'Live map, attendance, approvals' }, ...ITEMS] : ITEMS;
  return (
    <div className="p-4 max-w-lg mx-auto">
      <h1 className="text-xl font-bold text-white mb-4">Menu</h1>
      <div className="space-y-2">
        {items.map((i) => (
          <button key={i.path} onClick={() => navigate(i.path)} className="w-full flex items-center gap-3 bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl p-3 text-left">
            <span className="text-2xl w-9 text-center">{i.icon}</span>
            <div className="flex-1 min-w-0"><div className="text-white text-sm font-medium">{i.label}</div><div className="text-slate-400 text-xs truncate">{i.sub}</div></div>
            <span className="text-slate-500">›</span>
          </button>
        ))}
      </div>
    </div>
  );
}
