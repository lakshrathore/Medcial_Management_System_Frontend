import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { useSite } from './SiteContext';
import { useCart, rupees, rememberOrder, rememberedPhone } from './CartContext';
import { Img, Loading, SmartLink, RichText } from './components';
import { PageHeader, useMeta } from './PageView';
import { publicApi, waHref } from './lib';

const errText = (e, fallback = 'Something went wrong. Please try again or call us.') => e?.response?.data?.message || fallback;
const PHONE_RE = /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/;
const cleanPhone = (v) => String(v || '').replace(/[\s-]/g, '');

export const ORDER_STATUS = {
  new: 'Order placed', confirmed: 'Confirmed', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled',
};
export const PAYMENT_STATUS = {
  pending: 'Payment pending', submitted: 'Payment under verification', verified: 'Payment received', rejected: 'Payment not received',
  paid: 'Paid online', failed: 'Payment failed', partially_refunded: 'Partly refunded', refunded: 'Refunded',
  cod_pending: 'Cash on delivery', cod_collected: 'Paid in cash',
};
const STEPS = ['new', 'confirmed', 'packed', 'shipped', 'delivered'];

// ─── Price display ──────────────────────────────────────────────────────────
export function Price({ price, mrp, from }) {
  if (price === null || price === undefined) return null;
  const off = mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return (
    <span className="price">
      {from && <small>from </small>}
      <b>{rupees(price)}</b>
      {off > 0 && <><s>{rupees(mrp)}</s><em>{off}% off</em></>}
    </span>
  );
}

// ─── Product page: pack picker + add to cart ────────────────────────────────
export function BuyBox({ product, onPackChange }) {
  const cart = useCart();
  const { settings } = useSite();
  const navigate = useNavigate();
  const packs = product.packs || [];
  const first = packs.find((k) => k.in_stock) || packs[0];
  const [packId, setPackId] = useState(first?.id);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const pack = packs.find((k) => k.id === packId) || first;
  const enabled = !!cart?.enabled && !!packs.length;
  // tell the product page which pack is chosen, so it can show that pack's image
  useEffect(() => { onPackChange?.(enabled ? pack : null); }, [enabled, pack, onPackChange]);
  if (!enabled) return null;

  const add = (go) => {
    cart.add({
      pack_id: pack.id, product_name: product.name, pack_label: pack.label, image: pack.image || product.image, slug: product.slug, price: pack.price,
    }, qty);
    if (go) navigate('/cart');
    else { setAdded(true); setTimeout(() => setAdded(false), 2500); }
  };

  return (
    <div className="buy">
      {packs.length > 1 && (
        <div className="packs" role="radiogroup" aria-label="Pack size">
          {packs.map((k) => (
            <button key={k.id} type="button" role="radio" aria-checked={k.id === pack.id}
              className={`pk ${k.id === pack.id ? 'on' : ''} ${k.in_stock ? '' : 'oos'}`} onClick={() => setPackId(k.id)}>
              <b>{k.label}</b><span>{k.in_stock ? rupees(k.price) : 'Out of stock'}</span>
            </button>
          ))}
        </div>
      )}
      <div className="buy-row">
        <div>
          {packs.length === 1 && <div className="pk-label">{pack.label}</div>}
          <Price price={pack.price} mrp={pack.mrp} />
          {pack.mrp > pack.price && <div className="tax">MRP inclusive of all taxes</div>}
        </div>
        {pack.in_stock && <Qty value={qty} onChange={setQty} />}
      </div>
      {pack.in_stock ? (
        <div className="row">
          <button type="button" className="btn dark" onClick={() => add(false)}>{settings.cart_button_label || 'Add to cart'}</button>
          <button type="button" className="btn" onClick={() => add(true)}>Buy now</button>
        </div>
      ) : <div className="msg err">This pack is out of stock right now.</div>}
      {added && <div className="msg ok">Added to cart. <Link to="/cart"><u>View cart →</u></Link></div>}
    </div>
  );
}

function Qty({ value, onChange, small }) {
  return (
    <div className={`qty ${small ? 'sm' : ''}`}>
      <button type="button" aria-label="Less" onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1}>−</button>
      <input inputMode="numeric" aria-label="Quantity" value={value}
        onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, ''), 10); onChange(Math.max(1, Math.min(999, n || 1))); }} />
      <button type="button" aria-label="More" onClick={() => onChange(Math.min(999, value + 1))}>+</button>
    </div>
  );
}

// ─── Live price quote from the server ───────────────────────────────────────
function useQuote(extra) {
  const cart = useCart();
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const body = JSON.stringify(cart.payload(extra));
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      publicApi.post('/cart/quote', JSON.parse(body))
        .then((r) => { if (alive) { setQuote(r.data); setError(''); } })
        .catch((e) => alive && setError(errText(e, 'Could not load prices. Please refresh.')));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [body]);
  return { quote, error };
}

function Summary({ q, top, children }) {
  return (
    <div className="card sum">
      <h3>Order summary</h3>
      {top}
      <dl>
        <dt>Items</dt><dd>{rupees(q.subtotal)}</dd>
        {q.discount > 0 && <><dt>Discount{q.coupon ? ` (${q.coupon.code})` : ''}</dt><dd className="save">− {rupees(q.discount)}</dd></>}
        {q.delivery && <><dt>Delivery</dt><dd>{q.delivery_charge ? rupees(q.delivery_charge) : 'Free'}</dd></>}
        <dt className="tot">Total</dt><dd className="tot">{rupees(q.total)}</dd>
      </dl>
      {children}
    </div>
  );
}

function ShopClosed() {
  const { settings } = useSite();
  const wa = waHref(settings.whatsapp_number, settings.whatsapp_message);
  return (
    <div className="empty">
      <h3>Online ordering is not available right now</h3>
      <p>Please call us{wa ? ' or message us on WhatsApp' : ''} to place your order.</p>
      <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
        {wa && <a className="btn dark" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp us</a>}
        <Link className="btn line" to="/">Home</Link>
      </div>
    </div>
  );
}

// ─── /cart ──────────────────────────────────────────────────────────────────
export function CartPage() {
  const cart = useCart();
  const navigate = useNavigate();
  const [code, setCode] = useState(cart.coupon);
  const { quote: q, error } = useQuote();
  useMeta('Your cart');

  const lineFor = (packId) => q?.lines.find((l) => l.pack_id === packId);
  const errFor = (packId) => q?.errors.find((e) => e.pack_id === packId)?.message;
  const blocked = !q || q.errors.length > 0 || !q.lines.length || !!q.min_order_error;

  return (
    <>
      <PageHeader title="Your cart" subtitle={cart.count ? `${cart.count} item(s)` : ''} />
      <section className="s"><div className="w">
        {!cart.enabled ? <ShopClosed /> : !cart.items.length ? (
          <div className="empty"><h3>Your cart is empty</h3><p>Browse our products and add what you need.</p>
            <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}><Link className="btn dark" to="/products">Shop products</Link></div>
          </div>
        ) : (
          <div className="shop2">
            <div className="lines">
              {cart.items.map((it) => {
                const l = lineFor(it.pack_id);
                const err = errFor(it.pack_id);
                return (
                  <div key={it.pack_id} className={`card cline ${err ? 'bad' : ''}`}>
                    <Link to={`/products/${it.slug}`} className="th"><Img src={it.image} alt={it.product_name} w={200} /></Link>
                    <div className="info">
                      <Link to={`/products/${it.slug}`}><h3>{l?.product_name || it.product_name}</h3></Link>
                      <div className="mut">{l?.pack_label || it.pack_label} · {rupees(l?.unit_price ?? it.price)} each</div>
                      {err && <div className="msg err">{err}</div>}
                      <div className="ctl">
                        <Qty small value={it.qty} onChange={(n) => cart.setQty(it.pack_id, n)} />
                        <button type="button" className="lnk" onClick={() => cart.remove(it.pack_id)}>Remove</button>
                      </div>
                    </div>
                    <b className="lt">{l ? rupees(l.line_total) : ''}</b>
                  </div>
                );
              })}
            </div>
            <div>
              {error && <div className="msg err">{error}</div>}
              {!q ? <Loading /> : (
                <Summary q={q}>
                  <form className="coupon" onSubmit={(e) => { e.preventDefault(); cart.setCoupon(code.trim().toUpperCase()); }}>
                    <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" aria-label="Coupon code" maxLength={40} />
                    {cart.coupon && cart.coupon === code.trim().toUpperCase()
                      ? <button type="button" className="btn line" onClick={() => { setCode(''); cart.setCoupon(''); }}>Remove</button>
                      : <button className="btn line" disabled={!code.trim()}>Apply</button>}
                  </form>
                  {q.coupon && <div className="msg ok">Coupon {q.coupon.code} applied{q.coupon.description ? `: ${q.coupon.description}` : ''}</div>}
                  {q.coupon_error && <div className="msg err">{q.coupon_error}</div>}
                  {q.min_order_error && <div className="msg err">{q.min_order_error}</div>}
                  <p className="mut small">Delivery charges are added at checkout.</p>
                  <button type="button" className="btn dark wide" disabled={blocked} onClick={() => navigate('/checkout')}>Checkout →</button>
                  <Link className="lnk center" to="/products">← Continue shopping</Link>
                </Summary>
              )}
            </div>
          </div>
        )}
      </div></section>
    </>
  );
}

// ─── /checkout ──────────────────────────────────────────────────────────────
// Delhivery PIN code check at checkout. Information only: the order can still be placed.
function usePincodeCheck(pin, on) {
  const [res, setRes] = useState(null);
  useEffect(() => {
    const p = String(pin || '').trim();
    if (!on || !/^\d{6}$/.test(p)) { setRes(null); return undefined; }
    let live = true;
    setRes({ pin: p, loading: true });
    const t = setTimeout(() => {
      publicApi.get(`/delivery/pincode/${p}`)
        .then(({ data }) => { if (live) setRes(data?.checked ? { ...data, pin: p } : null); })
        .catch(() => { if (live) setRes(null); });
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [pin, on]);
  return res;
}

function PincodeNote({ res, payMethod }) {
  if (!res) return null;
  if (res.loading) return <p className="pin-note mut">Checking delivery to {res.pin}…</p>;
  if (!res.serviceable) {
    return <p className="pin-note bad">Our courier does not deliver to PIN {res.pin} yet. You can still place the order and we will contact you about delivery.</p>;
  }
  const place = [res.city, res.state].filter(Boolean).join(', ');
  return (
    <p className="pin-note good">
      ✓ Delivery available{place ? ` to ${place}` : ''}.
      {payMethod === 'cod' && !res.cod && <b> Cash on delivery is not available for this PIN code. Please choose another payment method.</b>}
    </p>
  );
}

export function CheckoutPage() {
  const cart = useCart();
  const { settings } = useSite();
  const navigate = useNavigate();
  const { quote: q, error } = useQuote();
  const [form, setForm] = useState(() => {
    try { return { ...JSON.parse(localStorage.getItem('bv_customer_v1')), customer_note: '', website: '' }; } catch { return {}; }
  });
  const [state, setState] = useState({ busy: false, err: '' });
  const [payMethod, setPayMethod] = useState('');
  const [step, setStep] = useState('details'); // details (delivery + address) → pay
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  useMeta('Checkout');

  // first available payment method unless the customer chose one that is still offered
  const payOptions = q?.payment_methods || [];
  const chosenPay = payOptions.some((m) => m.id === payMethod) ? payMethod : payOptions[0]?.id || '';
  const pinRes = usePincodeCheck(form.pincode, settings?.pincode_check === '1');

  // pick the first available option if none (or an unavailable one) is chosen
  useEffect(() => {
    if (!q?.methods?.length) return;
    const cur = q.methods.find((m) => m.id === cart.deliveryId && m.available);
    if (!cur) { const m = q.methods.find((x) => x.available); if (m && m.id !== cart.deliveryId) cart.setDeliveryId(m.id); }
  }, [q, cart]);

  if (!cart.enabled) return <><PageHeader title="Checkout" /><section className="s"><div className="w"><ShopClosed /></div></section></>;
  if (!cart.items.length) {
    return (
      <><PageHeader title="Checkout" /><section className="s"><div className="w"><div className="empty"><h3>Your cart is empty</h3>
        <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}><Link className="btn dark" to="/products">Shop products</Link></div>
      </div></div></section></>
    );
  }

  const method = q?.delivery;
  const needsAddress = method ? method.needs_address : true;

  const detailsError = () => {
    if (String(form.customer_name || '').trim().length < 2) return 'Please enter your full name';
    if (!PHONE_RE.test(cleanPhone(form.phone))) return 'Please enter a valid 10-digit mobile number';
    if (needsAddress && String(form.address || '').trim().length < 5) return 'Please enter your full delivery address';
    if (needsAddress && !String(form.city || '').trim()) return 'Please enter your city';
    if (needsAddress && !/^\d{6}$/.test(String(form.pincode || '').trim())) return 'Please enter a valid 6-digit PIN code';
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    const bad = detailsError();
    if (bad) { setStep('details'); return setState({ busy: false, err: bad }); }
    if (step === 'details') {
      setState({ busy: false, err: '' });
      setStep('pay');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return undefined;
    }
    if (!chosenPay) return setState({ busy: false, err: 'Please choose a payment method' });
    setState({ busy: true, err: '' });
    try {
      const r = await publicApi.post('/orders', cart.payload({
        payment_method: chosenPay,
        customer_name: form.customer_name, phone: form.phone, email: form.email, address: needsAddress ? form.address : '',
        city: form.city, state: form.state, pincode: needsAddress ? form.pincode : '', customer_note: form.customer_note, website: form.website,
      }));
      const { customer_name: n, phone, email, address, city, state: st, pincode } = form;
      try { localStorage.setItem('bv_customer_v1', JSON.stringify({ customer_name: n, phone, email, address, city, state: st, pincode })); } catch { /* ignore */ }
      rememberOrder(r.data.order_no, r.data.phone);
      cart.clear();
      // online payment: the order page opens Razorpay Checkout straight away (and offers "Pay now" again later)
      navigate(`/order/${r.data.order_no}?new=1${r.data.payment_method === 'razorpay' ? '&pay=1' : ''}`, { replace: true });
    } catch (err) {
      setState({ busy: false, err: errText(err) });
    }
    return undefined;
  };

  return (
    <>
      <PageHeader title="Checkout" subtitle={step === 'details' ? 'Step 1 of 2: delivery and address' : 'Step 2 of 2: payment'} />
      <section className="s"><div className="w">
        <form className="shop2" onSubmit={submit}>
          <div className="stack">
            {step === 'pay' ? (
              <div className="card">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0 }}>Delivering to</h3>
                  <button type="button" className="lnk" onClick={() => { setStep('details'); setState({ busy: false, err: '' }); }}>Change</button>
                </div>
                <p style={{ marginTop: 10 }}><b>{form.customer_name}</b> · {form.phone}{form.email ? ` · ${form.email}` : ''}</p>
                {needsAddress
                  ? <p className="mut">{form.address}, {form.city}{form.state ? `, ${form.state}` : ''} – {form.pincode}</p>
                  : <p className="mut">{method?.name}</p>}
                {needsAddress && <PincodeNote res={pinRes} payMethod={chosenPay} />}
                <p className="mut small">Delivery: {method?.name}</p>
              </div>
            ) : <>
            <div className="card">
              <h3>1. Delivery option</h3>
              {!q ? <Loading /> : (
                <div className="opts">
                  {q.methods.map((m) => (
                    <label key={m.id} className={`opt ${cart.deliveryId === m.id ? 'on' : ''} ${m.available ? '' : 'off'}`}>
                      <input type="radio" name="dm" checked={cart.deliveryId === m.id} disabled={!m.available} onChange={() => cart.setDeliveryId(m.id)} />
                      <span>
                        <b>{m.name}</b>
                        {m.description && <small>{m.description}</small>}
                        {!m.available && <small className="bad">Needs an order of {rupees(m.min_order)} or more</small>}
                        {m.available && m.free_above !== null && m.applied_charge > 0 && <small>Free above {rupees(m.free_above)}</small>}
                      </span>
                      <em>{m.applied_charge ? rupees(m.applied_charge) : 'Free'}</em>
                    </label>
                  ))}
                  {!q.methods.length && <div className="msg err">No delivery options are set up. Please call us to order.</div>}
                </div>
              )}
            </div>
            <div className="card">
              <h3>2. Your details</h3>
              <div className="fgrid">
                <input className="hp" tabIndex={-1} autoComplete="off" value={form.website || ''} onChange={set('website')} aria-hidden="true" />
                <label className="full">Full name *<input value={form.customer_name || ''} onChange={set('customer_name')} required minLength={2} maxLength={150} autoComplete="name" /></label>
                <label>Mobile number *<input value={form.phone || ''} onChange={set('phone')} required type="tel" inputMode="tel" maxLength={16} autoComplete="tel" placeholder="10-digit mobile" /></label>
                <label>Email (optional)<input value={form.email || ''} onChange={set('email')} type="email" maxLength={150} autoComplete="email" /></label>
                {needsAddress && <>
                  <label className="full">Address *<textarea value={form.address || ''} onChange={set('address')} required minLength={5} maxLength={1000} rows={3} autoComplete="street-address" placeholder="House / shop no., street, area, landmark" /></label>
                  <label>City *<input value={form.city || ''} onChange={set('city')} required maxLength={120} autoComplete="address-level2" /></label>
                  <label>PIN code *<input value={form.pincode || ''} onChange={set('pincode')} required inputMode="numeric" maxLength={6} autoComplete="postal-code" /></label>
                  <label>State<input value={form.state || ''} onChange={set('state')} maxLength={120} autoComplete="address-level1" /></label>
                  <div className="full"><PincodeNote res={pinRes} payMethod={chosenPay} /></div>
                </>}
                <label className="full">Note for us (optional)<textarea value={form.customer_note || ''} onChange={set('customer_note')} maxLength={1000} rows={2} /></label>
              </div>
            </div>
            </>}
          </div>
          <div>
            {error && <div className="msg err">{error}</div>}
            {!q ? <Loading /> : (
              <Summary q={q} top={(
                <div className="mini">
                  {q.lines.map((l) => <div key={l.pack_id}><span>{l.product_name} <small>({l.pack_label}) × {l.qty}</small></span><b>{rupees(l.line_total)}</b></div>)}
                </div>
              )}>
                {q.errors.map((x) => <div key={x.pack_id} className="msg err">{x.message}</div>)}
                {q.coupon_error && <div className="msg err">Coupon: {q.coupon_error}</div>}
                {q.delivery_error && <div className="msg err">{q.delivery_error}</div>}
                {q.min_order_error && <div className="msg err">{q.min_order_error}</div>}
                {step === 'pay' && <div className="pay-pick">
                  <b>Payment</b>
                  <div className="opts">
                    {payOptions.map((m) => (
                      <label key={m.id} className={`opt ${chosenPay === m.id ? 'on' : ''}`}>
                        <input type="radio" name="pm" checked={chosenPay === m.id} onChange={() => setPayMethod(m.id)} />
                        <span><b>{m.label}</b><small>{m.description}</small></span>
                      </label>
                    ))}
                    {!payOptions.length && <div className="msg err">No payment method is available right now. Please call us to order.</div>}
                  </div>
                </div>}
                {settings.checkout_note && <RichText text={settings.checkout_note} className="mut small" />}
                {state.err && <div className="msg err">{state.err}</div>}
                <button className="btn dark wide" disabled={state.busy || (step === 'pay' && !chosenPay) || !q.delivery || q.errors.length > 0 || !!q.min_order_error || !!q.coupon_error}>
                  {state.busy ? 'Placing order…' : step === 'details' ? 'Continue to payment →'
                    : chosenPay === 'razorpay' ? `Pay ${rupees(q.total)}` : `Place order · ${rupees(q.total)}`}
                </button>
                {step === 'pay'
                  ? <button type="button" className="lnk center" onClick={() => { setStep('details'); setState({ busy: false, err: '' }); }}>← Back to address</button>
                  : <Link className="lnk center" to="/cart">← Back to cart</Link>}
              </Summary>
            )}
          </div>
        </form>
      </div></section>
    </>
  );
}

// ─── /order/:orderNo ────────────────────────────────────────────────────────
function UpiPay({ order, phone, onPaid }) {
  const { settings } = useSite();
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const [file, setFile] = useState(null);
  const [ref, setRef] = useState('');
  const [state, setState] = useState({ busy: false, err: '' });
  const fileRef = useRef(null);
  const { upi } = order;
  const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  useEffect(() => {
    QRCode.toDataURL(upi.uri, { width: 520, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#052319', light: '#ffffff' } })
      .then(setQr).catch(() => setQr(''));
  }, [upi.uri]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(upi.upi_id); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };

  const send = async (e) => {
    e.preventDefault();
    if (!file) return setState({ busy: false, err: 'Please choose the payment screenshot' });
    if (file.size > 8 * 1024 * 1024) return setState({ busy: false, err: 'The screenshot must be smaller than 8 MB' });
    setState({ busy: true, err: '' });
    const fd = new FormData();
    fd.append('screenshot', file);
    fd.append('phone', phone);
    fd.append('payment_ref', ref);
    try {
      const r = await publicApi.post(`/orders/${encodeURIComponent(order.order_no)}/payment`, fd);
      onPaid(r.data);
    } catch (err) {
      setState({ busy: false, err: errText(err) });
    }
    return undefined;
  };

  return (
    <div className="card upi">
      <h3>{order.payment_status === 'rejected' ? 'Please pay again' : 'Pay by UPI'}</h3>
      {order.payment_status === 'rejected' && <div className="msg err">We could not confirm your last payment. Please pay again and upload the new screenshot, or call us.</div>}
      <div className="upi-grid">
        <div className="qr">
          {qr ? <img src={qr} alt={`UPI QR code for ${rupees(upi.amount)}`} /> : <div className="noimg">QR code</div>}
          <small>Scan with any UPI app</small>
        </div>
        <div>
          <div className="amt">{rupees(upi.amount)}</div>
          <div className="mut">Pay to <b>{upi.payee}</b></div>
          <div className="upi-id"><code>{upi.upi_id}</code><button type="button" className="lnk" onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button></div>
          {isMobile && <a className="btn dark" href={upi.uri}>Pay in UPI app</a>}
          <ol className="steps">
            <li>Pay <b>{rupees(upi.amount)}</b> using the QR code or the UPI ID.</li>
            <li>Take a screenshot of the successful payment.</li>
            <li>Upload it below so we can confirm your order.</li>
          </ol>
          {settings.payment_instructions && <RichText text={settings.payment_instructions} className="mut small" />}
        </div>
      </div>
      <form className="form" onSubmit={send}>
        <label className="file">
          <input ref={fileRef} type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0] || null)} />
          <span>{file ? `📎 ${file.name}` : '📷 Choose payment screenshot'}</span>
        </label>
        <input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={100} placeholder="UPI transaction ID / UTR (optional)" aria-label="UPI transaction ID" />
        {state.err && <div className="msg err">{state.err}</div>}
        <button className="btn dark" disabled={state.busy}>{state.busy ? 'Uploading…' : 'Send payment screenshot'}</button>
      </form>
    </div>
  );
}

// Razorpay Standard Checkout. The server creates the Razorpay order for the stored order
// total and marks the order paid only after checking the payment itself.
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay did not load')));
    s.onerror = () => { s.remove(); reject(new Error('Razorpay did not load')); };
    document.body.appendChild(s);
  });
}

function OnlinePay({ order, phone, autoOpen, onPaid }) {
  const [state, setState] = useState({ busy: false, err: '', info: '' });
  const opened = useRef(false);
  const orderNo = order.order_no;

  const pay = useCallback(async () => {
    setState({ busy: true, err: '', info: '' });
    try {
      const path = `/orders/${encodeURIComponent(orderNo)}/razorpay`;
      const [Razorpay, r] = await Promise.all([loadRazorpay(), publicApi.post(path, { phone })]);
      const c = r.data;
      const checkout = new Razorpay({
        key: c.key_id,
        order_id: c.razorpay_order_id,
        amount: c.amount,
        currency: c.currency,
        name: c.name,
        description: c.description,
        prefill: c.prefill,
        notes: { order_no: orderNo },
        theme: { color: '#0b5d3b' },
        handler: async (resp) => {
          setState({ busy: true, err: '', info: 'Confirming your payment…' });
          try {
            const v = await publicApi.post(`${path}/verify`, { phone, ...resp });
            onPaid(v.data);
          } catch (e) {
            setState({ busy: false, info: '', err: errText(e, 'We could not confirm the payment yet. If money was deducted, this page will update within a few minutes: please refresh it.') });
          }
        },
        modal: { ondismiss: () => setState((s) => (s.info ? s : { busy: false, err: '', info: '' })) },
      });
      checkout.on('payment.failed', (resp) => setState({ busy: false, info: '', err: `Payment failed: ${resp?.error?.description || 'please try again'}` }));
      checkout.open();
    } catch (e) {
      setState({ busy: false, info: '', err: e?.response ? errText(e) : 'Could not open the payment window. Check your internet and try again.' });
    }
  }, [orderNo, phone, onPaid]);

  useEffect(() => {
    if (autoOpen && !opened.current) { opened.current = true; pay(); }
  }, [autoOpen, pay]);

  return (
    <div className="card upi">
      <h3>{order.payment_status === 'failed' ? 'Payment failed: please try again' : 'Complete your payment'}</h3>
      <div className="amt">{rupees(order.total)}</div>
      <p className="mut">Pay securely with UPI, card, net banking or a wallet. Your order is confirmed as soon as the payment goes through.</p>
      {state.info && <div className="msg ok">{state.info}</div>}
      {state.err && <div className="msg err">{state.err}</div>}
      <button type="button" className="btn dark" onClick={pay} disabled={state.busy}>{state.busy ? 'Please wait…' : `Pay now · ${rupees(order.total)}`}</button>
    </div>
  );
}

function Track({ order }) {
  if (order.status === 'cancelled') return <div className="msg err">This order was cancelled. Please contact us if you have any questions.</div>;
  const at = STEPS.indexOf(order.status);
  return (
    <ol className="track">
      {STEPS.map((s, i) => <li key={s} className={i <= at ? 'done' : ''}><i />{ORDER_STATUS[s]}</li>)}
    </ol>
  );
}

function PhoneGate({ orderNo, onPhone, err }) {
  const [phone, setPhone] = useState('');
  return (
    <form className="card form narrow" onSubmit={(e) => { e.preventDefault(); onPhone(phone); }}>
      <h3>Order {orderNo}</h3>
      <p className="mut">Enter the mobile number used for this order.</p>
      <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" required placeholder="Mobile number" aria-label="Mobile number" />
      {err && <div className="msg err">{err}</div>}
      <button className="btn dark">View order</button>
    </form>
  );
}

export function OrderPage() {
  const { orderNo } = useParams();
  const [params] = useSearchParams();
  const { settings } = useSite();
  const [phone, setPhone] = useState(() => rememberedPhone(orderNo));
  const [state, setState] = useState({ loading: !!rememberedPhone(orderNo), order: null, err: '' });
  const [justPaid, setJustPaid] = useState(false);
  const onlinePaid = useCallback((next) => setState((s) => ({ ...s, order: next })), []);
  useMeta(`Order ${orderNo}`);

  useEffect(() => {
    if (!phone) return undefined;
    let alive = true;
    setState((s) => ({ ...s, loading: true, err: '' }));
    publicApi.get(`/orders/${encodeURIComponent(orderNo)}`, { params: { phone } })
      .then((r) => { if (alive) { rememberOrder(orderNo, r.data.phone); setState({ loading: false, order: r.data, err: '' }); } })
      .catch((e) => alive && setState({ loading: false, order: null, err: errText(e, 'Could not load the order') }));
    return () => { alive = false; };
  }, [orderNo, phone]);

  const o = state.order;
  const waText = useMemo(() => {
    if (!o) return '';
    const items = o.items.map((i) => `• ${i.product_name} (${i.pack_label}) × ${i.qty} = ${rupees(i.line_total)}`).join('\n');
    return `Hello, I placed order ${o.order_no}.\n${items}\nTotal: ${rupees(o.total)}\nName: ${o.customer_name}\nMobile: ${o.phone}`;
  }, [o]);
  const wa = settings.order_whatsapp_button === '1' ? waHref(settings.whatsapp_number, waText) : '';

  return (
    <>
      <PageHeader title={o && params.get('new') ? 'Thank you for your order!' : `Order ${orderNo}`}
        subtitle={o ? `${ORDER_STATUS[o.status] || o.status} · ${PAYMENT_STATUS[o.payment_status] || o.payment_status}` : ''} />
      <section className="s"><div className="w">
        {state.loading ? <Loading /> : !o ? (
          <PhoneGate orderNo={orderNo} err={state.err} onPhone={(p) => { setPhone(p); }} />
        ) : (
          <div className="shop2">
            <div className="stack">
              {params.get('new') && (
                <div className="msg ok big">
                  {settings.order_success_message || 'Your order has been placed.'} Your order number is <b>{o.order_no}</b>.
                </div>
              )}
              {o.upi && !justPaid && <UpiPay order={o} phone={phone} onPaid={(next) => { setJustPaid(true); setState((s) => ({ ...s, order: next })); }} />}
              {o.payment_status === 'submitted' && (
                <div className="card"><h3>Payment received for checking ✓</h3>
                  <p className="mut">Thank you! We will check your payment and confirm the order soon.{o.payment_ref ? ` Reference: ${o.payment_ref}` : ''}</p>
                </div>
              )}
              {o.pay_online && <OnlinePay order={o} phone={phone} autoOpen={params.get('pay') === '1'} onPaid={onlinePaid} />}
              {['verified', 'paid'].includes(o.payment_status) && <div className="msg ok">Payment of {rupees(o.total)} received. Thank you!</div>}
              {['refunded', 'partially_refunded'].includes(o.payment_status) && (
                <div className="msg ok">{rupees(o.refunded_amount)} has been refunded to your original payment method. It can take 5–7 working days to show in your account.</div>
              )}
              {o.payment_status === 'cod_pending' && o.status !== 'cancelled' && (
                <div className="card"><h3>Cash on delivery</h3><p className="mut">Please keep <b>{rupees(o.total)}</b> ready to pay when your order is delivered.</p></div>
              )}
              {o.payment_status === 'cod_collected' && <div className="msg ok">Cash payment of {rupees(o.total)} received. Thank you!</div>}
              <div className="card">
                <h3>Order status</h3>
                <Track order={o} />
                {o.tracking_info && <div className="msg ok" style={{ marginTop: 14 }}>{o.tracking_info}</div>}
                {o.shipment && (
                  <div className="ship-box">
                    <div><span className="mut">Courier</span> <b>{o.shipment.courier || 'Delhivery'}</b></div>
                    <div><span className="mut">Tracking no. (AWB)</span> <b>{o.shipment.awb}</b></div>
                    {o.shipment.status && <div><span className="mut">Latest</span> {o.shipment.status}{o.shipment.location ? ` · ${o.shipment.location}` : ''}
                      {o.shipment.status_at ? <span className="mut"> · {new Date(o.shipment.status_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span> : null}</div>}
                    {o.shipment.track_url && <a className="btn line" href={o.shipment.track_url} target="_blank" rel="noopener noreferrer">Track on Delhivery ↗</a>}
                  </div>
                )}
              </div>
              <div className="card">
                <h3>Delivery</h3>
                <p><b>{o.delivery_name}</b></p>
                <p className="mut">{o.customer_name} · {o.phone}</p>
                {o.address && <p className="mut">{o.address}{o.city ? `, ${o.city}` : ''}{o.state ? `, ${o.state}` : ''}{o.pincode ? ` – ${o.pincode}` : ''}</p>}
              </div>
            </div>
            <div className="stack">
              <div className="card sum">
                <h3>Items</h3>
                <div className="mini">
                  {o.items.map((i, n) => <div key={n}><span>{i.product_name} <small>({i.pack_label}) × {i.qty}</small></span><b>{rupees(i.line_total)}</b></div>)}
                </div>
                <dl>
                  <dt>Items</dt><dd>{rupees(o.subtotal)}</dd>
                  {o.discount > 0 && <><dt>Discount{o.coupon_code ? ` (${o.coupon_code})` : ''}</dt><dd className="save">− {rupees(o.discount)}</dd></>}
                  <dt>Delivery</dt><dd>{o.delivery_charge ? rupees(o.delivery_charge) : 'Free'}</dd>
                  <dt className="tot">Total</dt><dd className="tot">{rupees(o.total)}</dd>
                </dl>
                <p className="mut small">Placed on {new Date(o.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              </div>
              {wa && <a className="btn wa wide" href={wa} target="_blank" rel="noopener noreferrer">Send order on WhatsApp</a>}
              <p className="mut small center">Save your order number <b>{o.order_no}</b> to check the status later on the <Link to="/track-order"><u>Track order</u></Link> page.</p>
            </div>
          </div>
        )}
      </div></section>
    </>
  );
}

// ─── /track-order ───────────────────────────────────────────────────────────
export function TrackOrderPage() {
  const navigate = useNavigate();
  const [orderNo, setOrderNo] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState({ busy: false, err: '' });
  useMeta('Track your order');

  const submit = async (e) => {
    e.preventDefault();
    const no = orderNo.trim().toUpperCase();
    setState({ busy: true, err: '' });
    try {
      const r = await publicApi.get(`/orders/${encodeURIComponent(no)}`, { params: { phone } });
      rememberOrder(r.data.order_no, r.data.phone);
      navigate(`/order/${r.data.order_no}`);
    } catch (err) {
      setState({ busy: false, err: errText(err, 'No order found with these details') });
    }
  };

  return (
    <>
      <PageHeader title="Track your order" subtitle="Enter your order number and the mobile number used for the order." />
      <section className="s"><div className="w">
        <form className="card form narrow" onSubmit={submit}>
          <input value={orderNo} onChange={(e) => setOrderNo(e.target.value)} required placeholder="Order number, e.g. BV-261206-12345" aria-label="Order number" maxLength={40} />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} required type="tel" placeholder="Mobile number" aria-label="Mobile number" maxLength={16} />
          {state.err && <div className="msg err">{state.err}</div>}
          <button className="btn dark" disabled={state.busy}>{state.busy ? 'Checking…' : 'Track order'}</button>
        </form>
      </div></section>
    </>
  );
}

export function CartLink() {
  const cart = useCart();
  if (!cart?.enabled) return null;
  return (
    <SmartLink to="/cart" className="cartbtn" aria-label={`Cart, ${cart.count} item(s)`}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1.003 1.003 0 0 0 20 4H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z" /></svg>
      {cart.count > 0 && <span>{cart.count > 99 ? '99+' : cart.count}</span>}
    </SmartLink>
  );
}
