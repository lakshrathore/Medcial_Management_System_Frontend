import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSite } from './SiteContext';

const CART_KEY = 'bv_cart_v1';
const ORDERS_KEY = 'bv_orders_v1';

const read = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
};
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };

/** Remembers the mobile number used for each order on this device, so the order page opens without asking. */
export const rememberOrder = (orderNo, phone) => write(ORDERS_KEY, { ...read(ORDERS_KEY, {}), [orderNo]: phone });
export const rememberedPhone = (orderNo) => read(ORDERS_KEY, {})[orderNo] || '';

export const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const CartContext = createContext(null);

/**
 * Cart lines are kept in localStorage: { pack_id, qty, product_name, pack_label, image, slug, price }.
 * The name/price copy is only for instant display; the server quote is always authoritative.
 */
export function CartProvider({ children }) {
  const { settings } = useSite();
  const [items, setItems] = useState(() => read(CART_KEY, { items: [] }).items || []);
  const [coupon, setCoupon] = useState(() => read(CART_KEY, {}).coupon || '');
  const [deliveryId, setDeliveryId] = useState(() => read(CART_KEY, {}).delivery_method_id || null);

  useEffect(() => { write(CART_KEY, { items, coupon, delivery_method_id: deliveryId }); }, [items, coupon, deliveryId]);

  // keep tabs in sync
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== CART_KEY) return;
      const v = read(CART_KEY, {});
      setItems(v.items || []); setCoupon(v.coupon || ''); setDeliveryId(v.delivery_method_id || null);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((line, qty = 1) => setItems((list) => {
    const found = list.find((l) => l.pack_id === line.pack_id);
    if (found) return list.map((l) => (l.pack_id === line.pack_id ? { ...l, ...line, qty: Math.min(999, l.qty + qty) } : l));
    return [...list, { ...line, qty: Math.min(999, qty) }];
  }), []);
  const setQty = useCallback((packId, qty) => setItems((list) => list.map((l) => (l.pack_id === packId ? { ...l, qty: Math.max(1, Math.min(999, qty)) } : l))), []);
  const remove = useCallback((packId) => setItems((list) => list.filter((l) => l.pack_id !== packId)), []);
  const clear = useCallback(() => { setItems([]); setCoupon(''); }, []);

  const value = useMemo(() => ({
    // open when at least one payment method is on: Razorpay / COD (server env) or the UPI ID
    enabled: settings.shop_enabled === '1'
      && (!!String(settings.upi_id || '').trim() || settings.pay_razorpay === '1' || settings.pay_cod === '1'),
    items, count: items.reduce((s, l) => s + l.qty, 0),
    coupon, setCoupon, deliveryId, setDeliveryId,
    add, setQty, remove, clear,
    payload: (extra = {}) => ({ items: items.map(({ pack_id, qty }) => ({ pack_id, qty })), coupon, delivery_method_id: deliveryId, ...extra }),
  }), [settings.shop_enabled, settings.upi_id, settings.pay_razorpay, settings.pay_cod, items, coupon, deliveryId, add, setQty, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
