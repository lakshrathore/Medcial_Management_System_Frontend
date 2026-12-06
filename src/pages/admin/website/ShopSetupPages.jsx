import React from 'react';
import { CrudManager, PageTitle } from './ui';

const rs = (v) => (v === null || v === undefined || v === '' ? null : `₹${Number(v).toLocaleString('en-IN')}`);

const deliveryFields = [
  { name: 'name', label: 'Name', required: true, placeholder: 'Local delivery' },
  { name: 'description', label: 'Short description', placeholder: 'Delivered in 1–2 days within the city' },
  { name: 'charge', label: 'Delivery charge', type: 'money', half: true, help: '0 = free' },
  { name: 'free_above', label: 'Free delivery above', type: 'money', half: true, help: 'Empty = never free. Counted after discount.' },
  { name: 'min_order', label: 'Minimum order for this option', type: 'money', half: true, help: 'Empty = no minimum' },
  { name: 'needs_address', label: 'Ask for delivery address', type: 'bool', half: true, help: 'Turn off for store pickup' },
];

export function DeliveryOptionsPage() {
  return (
    <div className="max-w-3xl">
      <PageTitle title="Delivery Options" subtitle="What customers can choose at checkout: local delivery, parcel / courier, store pickup… Drag to change the order." />
      <CrudManager entity="delivery-methods" fields={deliveryFields} title="Delivery options" addLabel="+ Add option" modalSize="md"
        defaults={{ charge: 0, needs_address: 1 }}
        itemTitle={(m) => m.name}
        itemSubtitle={(m) => [
          Number(m.charge) ? `Charge ${rs(m.charge)}` : 'Free',
          m.free_above !== null ? `free above ${rs(m.free_above)}` : '',
          m.min_order !== null ? `min order ${rs(m.min_order)}` : '',
          m.needs_address ? 'needs address' : 'no address (pickup)',
        ].filter(Boolean).join(' · ')} />
    </div>
  );
}

const couponFields = (v) => [
  { name: 'code', label: 'Coupon code', required: true, half: true, placeholder: 'WELCOME10', help: 'Letters, numbers, - and _. Saved in CAPITALS.' },
  {
    name: 'discount_type', label: 'Discount type', type: 'select', half: true, allowEmpty: false,
    options: [{ value: 'percent', label: 'Percentage (%)' }, { value: 'flat', label: 'Flat amount (₹)' }],
  },
  { name: 'value', label: v.discount_type === 'flat' ? 'Discount amount (₹)' : 'Discount (%)', type: 'number', min: 0, required: true, half: true },
  { name: 'max_discount', label: 'Maximum discount', type: 'money', half: true, help: 'Empty = no limit', hidden: (x) => x.discount_type === 'flat' },
  { name: 'min_order', label: 'Minimum order value', type: 'money', half: true, help: 'Empty = any order' },
  { name: 'usage_limit', label: 'Total uses allowed', type: 'number', min: 1, half: true, help: 'Empty = unlimited' },
  { name: 'starts_on', label: 'Valid from', type: 'date', half: true, help: 'Empty = from today' },
  { name: 'ends_on', label: 'Valid until', type: 'date', half: true, help: 'Empty = no end date' },
  { name: 'description', label: 'Shown to the customer when applied', placeholder: '10% off on your first order' },
];

export function CouponsPage() {
  return (
    <div className="max-w-3xl">
      <PageTitle title="Coupons" subtitle="Discount codes customers can enter in the cart. Turn a coupon off to stop it at once." />
      <CrudManager entity="coupons" fields={couponFields} title="Coupons" addLabel="+ Add coupon" modalSize="md" sortable={false}
        defaults={{ discount_type: 'percent' }}
        itemTitle={(c) => c.code}
        itemSubtitle={(c) => [
          c.discount_type === 'flat' ? `${rs(c.value)} off` : `${Number(c.value)}% off${c.max_discount !== null ? ` (max ${rs(c.max_discount)})` : ''}`,
          c.min_order !== null ? `min ${rs(c.min_order)}` : '',
          `used ${c.used_count}${c.usage_limit !== null ? ` / ${c.usage_limit}` : ''}`,
          c.ends_on ? `until ${c.ends_on}` : '',
        ].filter(Boolean).join(' · ')} />
    </div>
  );
}
