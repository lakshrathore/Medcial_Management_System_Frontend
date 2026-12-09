import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSite } from './SiteContext';
import {
  Buttons, Img, RichText, SectionHead, SmartLink, TickList, TickText,
} from './components';
import HeroSlider from './HeroSlider';
import { useCart } from './CartContext';
import { Price } from './shop';
import { productEnquiry, publicApi, telHref, waHref } from './lib';

const bgClass = (s) => (s.background === 'mint' ? 'mint' : s.background === 'dark' ? 'dark' : '');

function Section({ s, children, center }) {
  return (
    <section className={`s ${bgClass(s)}`}>
      <div className="w">
        {center ?? s.centered ? <div className="center">{children}</div> : children}
      </div>
    </section>
  );
}

// ─── Product card (used by featured + catalogue) ────────────────────────────
export function ProductCard({ p, labels }) {
  const { settings } = useSite();
  const details = labels?.details_label || 'View details →';
  const enquire = labels?.enquire_label || 'Ask on WhatsApp →';
  const shop = useCart()?.enabled;
  return (
    <article className="card prod">
      <div className="im"><Img src={p.image} alt={p.name} w={600} /></div>
      <div className="tx">
        {p.category_name && <span className="tag">{p.category_name}</span>}
        <h3>{p.name}</h3>
        {p.short_description && <p>{p.short_description}</p>}
        {shop && p.price_from !== null && (
          p.stock_count ? <Price price={p.price_from} mrp={p.mrp_from} from={p.pack_count > 1} /> : <span className="oos-tag">Out of stock</span>
        )}
        <div className="row">
          {shop && p.pack_count > 0 && p.stock_count > 0
            ? <SmartLink to={`/products/${p.slug}`}>{labels?.buy_label || 'Buy now →'}</SmartLink>
            : p.has_details || p.pack_count > 0
            ? <SmartLink to={`/products/${p.slug}`}>{details}</SmartLink>
            : <SmartLink to={productEnquiry(settings, p)}>{enquire}</SmartLink>}
        </div>
      </div>
    </article>
  );
}

// ─── Individual section types ───────────────────────────────────────────────
function Stats({ s }) {
  if (!s.items.length) return null;
  return (
    <div className="stats">
      <div className="w">
        {s.items.map((i) => <div key={i.id}><b>{i.title}</b>{i.body}</div>)}
      </div>
    </div>
  );
}

function Categories({ s }) {
  const navigate = useNavigate();
  const suffix = s.settings.count_suffix ?? 'products →';
  return (
    <Section s={s}>
      <SectionHead s={s} />
      <div className="cats">
        {(s.data || []).map((c) => (
          <button key={c.id} className="cat" onClick={() => navigate(`/products?category=${c.slug}`)}>
            <b>{c.tile_title || c.name}</b>
            <span>{c.tile_subtitle || `${c.product_count} ${suffix}`}</span>
          </button>
        ))}
      </div>
      <Buttons s={s} />
    </Section>
  );
}

function FeaturedProducts({ s }) {
  return (
    <Section s={s}>
      <SectionHead s={s} />
      <div className="grid">{(s.data || []).map((p) => <ProductCard key={p.id} p={p} labels={s.settings} />)}</div>
      <Buttons s={s} />
    </Section>
  );
}

function ProductsCatalog({ s }) {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const { categories = [], products = [] } = s.data || {};
  const cat = params.get('category') || '';
  const st = s.settings;

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) => (!cat || p.category_slug === cat)
      && (!term || `${p.name} ${p.short_description || ''}`.toLowerCase().includes(term)));
  }, [products, cat, q]);

  const setCat = (slug) => setParams(slug ? { category: slug } : {}, { replace: true });

  return (
    <Section s={s} center={false}>
      <SectionHead s={s} />
      <div className="tools">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={st.search_placeholder || ''} aria-label={st.search_placeholder || 'Search'} />
        <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => setCat('')}>{st.all_label || 'All'}</button>
        {categories.map((c) => (
          <button key={c.id} className={`chip ${cat === c.slug ? 'on' : ''}`} onClick={() => setCat(c.slug)}>{c.name}</button>
        ))}
      </div>
      <div className="grid">{filtered.map((p) => <ProductCard key={p.id} p={p} labels={st} />)}</div>
      {!filtered.length && <p className="empty" style={{ marginTop: 26 }}>{st.empty_text || ''}</p>}
    </Section>
  );
}

function Split({ s }) {
  const ticks = s.items.map((i) => i.title).filter(Boolean);
  const text = (
    <div>
      {s.eyebrow && <span className="eye">{s.eyebrow}</span>}
      {s.heading && <h2>{s.heading}</h2>}
      <RichText text={s.body} className={s.settings.muted_body ? 'sub' : ''} />
      <TickList items={ticks} />
      {(s.button_label || s.button2_label) && (
        <div className="row actions">
          {s.button_label && <SmartLink className="btn dark" to={s.button_link}>{s.button_label}</SmartLink>}
          {s.button2_label && <SmartLink className="btn line" to={s.button2_link}>{s.button2_label}</SmartLink>}
        </div>
      )}
    </div>
  );
  const pic = s.image ? <Img src={s.image} alt={s.heading} w={1200} /> : null;
  return (
    <section className={`s ${bgClass(s)}`}>
      <div className="w">
        {pic ? (
          <div className="split">{s.image_position === 'left' ? <>{pic}{text}</> : <>{text}{pic}</>}</div>
        ) : text}
      </div>
    </section>
  );
}

function Band({ s }) {
  const words = s.items.map((i) => i.title).filter(Boolean);
  if (!words.length) return null;
  const sep = s.settings.separator ?? '✦';
  const seq = [...words, ...words, ...words, ...words];
  return (
    <div className="band" aria-hidden="true">
      <div>{seq.map((w, i) => <React.Fragment key={i}><span>{w}</span>{sep && <span>{sep}</span>}</React.Fragment>)}</div>
    </div>
  );
}

function Cards({ s }) {
  const placeholder = s.settings.card_style === 'placeholder';
  const hasHead = s.eyebrow || s.heading || s.body;
  return (
    <Section s={s}>
      <SectionHead s={s} />
      <div className={`grid ${hasHead ? '' : 'flush'}`}>
        {s.items.map((i, n) => (
          <div key={i.id} className={placeholder && !i.image ? 'empty' : 'card'}>
            {i.image && <div className="cimg"><Img src={i.image} alt={i.title} w={800} /></div>}
            {s.settings.numbered && <span className="num">{String(n + 1).padStart(2, '0')}</span>}
            {i.title && <h3>{i.title}</h3>}
            {i.subtitle && <p><b>{i.subtitle}</b></p>}
            <RichText text={i.body} />
            <TickText text={i.list_text} />
            {i.link && <SmartLink className="lk" to={i.link}>{i.link_label || i.link}</SmartLink>}
          </div>
        ))}
      </div>
      <Buttons s={s} />
    </Section>
  );
}

function Gallery({ s }) {
  const { openLightbox } = useSite();
  const fromHome = s.settings.source === 'home';
  const images = fromHome
    ? (s.data || []).map((g) => ({ src: g.image, caption: g.caption }))
    : s.items.filter((i) => i.image).map((i) => ({ src: i.image, caption: i.title }));
  return (
    <Section s={s} center={false}>
      <SectionHead s={s} />
      <div className={`gal ${fromHome ? 'four' : ''}`}>
        {images.map((g, i) => <Img key={i} src={g.src} alt={g.caption} w={800} onClick={() => openLightbox(images, i)} />)}
      </div>
      {s.button_label && <SmartLink className="btn dark" to={s.button_link}>{s.button_label}</SmartLink>}
    </Section>
  );
}

function GalleryAlbums({ s }) {
  const { openLightbox } = useSite();
  return (
    <Section s={s} center={false}>
      <SectionHead s={s} />
      {(s.data || []).map((a) => {
        const images = a.images.map((g) => ({ src: g.image, caption: g.caption || a.title }));
        return (
          <div key={a.id}>
            <h3>{a.date_label ? `${a.title} · ${a.date_label}` : a.title}</h3>
            {a.description && <p className="sub">{a.description}</p>}
            <div className="gal">
              {images.map((g, i) => <Img key={i} src={g.src} alt={g.caption} w={800} onClick={() => openLightbox(images, i)} />)}
            </div>
          </div>
        );
      })}
    </Section>
  );
}

function Testimonials({ s }) {
  return (
    <Section s={s}>
      <SectionHead s={s} />
      <div className="grid">
        {(s.data || []).map((t) => (
          <div key={t.id} className="card quote">
            {t.photo ? (
              <div className="who"><Img src={t.photo} alt={t.name} fallback={null} w={160} /><div><h3>{t.name}</h3>{t.location && <small>{t.location}</small>}</div></div>
            ) : <h3>{t.name}</h3>}
            {!!t.rating && <div className="stars">{'★'.repeat(Math.min(5, t.rating))}</div>}
            {!t.photo && t.location && <small className="sub">{t.location}</small>}
            <p>{t.quote}</p>
          </div>
        ))}
      </div>
      <Buttons s={s} />
    </Section>
  );
}

function PartnersTable({ s }) {
  const st = s.settings;
  return (
    <Section s={s} center={false}>
      <SectionHead s={s} />
      <div className="tbl">
        <table>
          <thead><tr><th>{st.col1 || 'Name'}</th><th>{st.col2 || 'Area'}</th><th>{st.col3 || 'Certificates'}</th></tr></thead>
          <tbody>
            {(s.data || []).map((p) => <tr key={p.id}><td>{p.name}</td><td>{p.area}</td><td>{p.certificates}</td></tr>)}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function Certificates({ s }) {
  const { openLightbox } = useSite();
  const withImg = (s.data || []).filter((c) => c.image).map((c) => ({ src: c.image, caption: c.title }));
  return (
    <Section s={s}>
      <SectionHead s={s} />
      <div className="grid">
        {(s.data || []).map((c) => (c.image ? (
          <div key={c.id} className="card">
            <div className="cimg" style={{ aspectRatio: '3/4', cursor: 'zoom-in' }}>
              <Img src={c.image} alt={c.title} w={700} onClick={() => openLightbox(withImg, withImg.findIndex((x) => x.src === c.image))} />
            </div>
            <h3>{c.title}</h3>
            <RichText text={c.description} />
          </div>
        ) : (
          <div key={c.id} className="empty"><h3>{c.title}</h3><RichText text={c.description} /></div>
        )))}
      </div>
    </Section>
  );
}

function Posts({ s }) {
  const placeholder = s.settings.card_style === 'placeholder';
  return (
    <Section s={s}>
      <SectionHead s={s} />
      <div className="grid">
        {(s.data || []).map((p) => (
          <div key={p.id} className={placeholder && !p.image ? 'empty' : 'card'}>
            {p.image && <div className="cimg"><Img src={p.image} alt={p.title} w={800} /></div>}
            <h3>{p.title}</h3>
            <p>
              {p.date_label}
              {p.date_label && (p.summary || p.link) && <br />}
              {p.summary}
            </p>
            {p.link && <SmartLink className="lk" to={p.link}>{p.link_label || p.link}</SmartLink>}
          </div>
        ))}
      </div>
      <Buttons s={s} />
    </Section>
  );
}

const PHONE_RE = /^[+\d][\d\s()-]{5,24}$/;

function Contact({ s }) {
  const { settings } = useSite();
  const st = s.settings;
  const [form, setForm] = useState({ name: '', phone: '', city: '', message: '', website: '' });
  const [state, setState] = useState({ busy: false, ok: '', err: '' });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!PHONE_RE.test(form.phone.trim())) return setState({ busy: false, ok: '', err: st.phone_error || 'Please enter a valid mobile number' });
    setState({ busy: true, ok: '', err: '' });
    if (settings.enquiry_open_whatsapp === '1' && settings.whatsapp_number) {
      // open synchronously so popup blockers allow it
      const text = `Name: ${form.name}\nMobile: ${form.phone}\nCity: ${form.city}\nMessage: ${form.message}`;
      window.open(waHref(settings.whatsapp_number, text), '_blank', 'noopener');
    }
    try {
      await publicApi.post('/enquiries', { ...form, source: window.location.pathname });
      setForm({ name: '', phone: '', city: '', message: '', website: '' });
      setState({ busy: false, ok: settings.enquiry_success_message || 'Thank you!', err: '' });
    } catch (err) {
      setState({ busy: false, ok: '', err: err.response?.data?.message || 'Something went wrong. Please call us.' });
    }
    return undefined;
  };

  const phones = [settings.phone_primary, settings.phone_secondary].filter(Boolean);
  return (
    <section className={`s ${bgClass(s)}`}>
      <div className="w">
        <div className="split top">
          <div>
            <SectionHead s={s} />
            <form className="form" onSubmit={submit}>
              <input className="hp" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} aria-hidden="true" />
              <input value={form.name} onChange={set('name')} placeholder={st.name_placeholder || ''} aria-label={st.name_placeholder || 'Name'} required maxLength={150} />
              <input value={form.phone} onChange={set('phone')} type="tel" placeholder={st.phone_placeholder || ''} aria-label={st.phone_placeholder || 'Phone'} required maxLength={30} />
              <input value={form.city} onChange={set('city')} placeholder={st.city_placeholder || ''} aria-label={st.city_placeholder || 'City'} maxLength={150} />
              <textarea value={form.message} onChange={set('message')} rows={4} placeholder={st.message_placeholder || ''} aria-label={st.message_placeholder || 'Message'} required maxLength={3000} />
              {state.ok && <div className="msg ok">{state.ok}</div>}
              {state.err && <div className="msg err">{state.err}</div>}
              <button className="btn dark" disabled={state.busy}>{s.button_label || 'Send'}</button>
            </form>
          </div>
          <div className="stack">
            {settings.address && <div className="card"><h3>{st.visit_title}</h3><p>{settings.address}</p></div>}
            {!!phones.length && (
              <div className="card"><h3>{st.call_title}</h3>
                <p>{phones.map((p, i) => <React.Fragment key={p}>{i > 0 && <br />}<a href={telHref(p)}>{p}</a></React.Fragment>)}</p>
              </div>
            )}
            {settings.email && <div className="card"><h3>{st.email_title}</h3><p><a href={`mailto:${settings.email}`}>{settings.email}</a></p></div>}
            {settings.business_hours && st.hours_title && <div className="card"><h3>{st.hours_title}</h3><p>{settings.business_hours}</p></div>}
          </div>
        </div>
      </div>
    </section>
  );
}

function MapEmbed({ s }) {
  const { settings } = useSite();
  const query = s.settings.query || settings.map_query || settings.address;
  if (!query) return null;
  return (
    <iframe title="Map" className="map" loading="lazy" style={{ height: Number(s.settings.height) || 380 }}
      src={`https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=${Number(s.settings.zoom) || 13}&output=embed`} />
  );
}

export function Cta({ s }) {
  const { settings } = useSite();
  const heading = s?.heading || settings.cta_heading;
  const text = s?.body || settings.cta_text;
  const b1 = s?.button_label ? [s.button_label, s.button_link] : [settings.cta_button_label, settings.cta_button_link];
  const b2 = s?.button2_label ? [s.button2_label, s.button2_link] : [settings.cta_button2_label, settings.cta_button2_link];
  if (!heading && !text) return null;
  return (
    <div className="w">
      <div className="cta">
        <div>
          {heading && <h2>{heading}</h2>}
          {text && <p>{text}</p>}
        </div>
        <div className="row">
          {b1[0] && <SmartLink className="btn" to={b1[1]}>{b1[0]}</SmartLink>}
          {b2[0] && <SmartLink className="btn line" to={b2[1]}>{b2[0]}</SmartLink>}
        </div>
      </div>
    </div>
  );
}

function RichTextSection({ s }) {
  return (
    <Section s={s}>
      {s.eyebrow && <span className="eye">{s.eyebrow}</span>}
      {s.heading && <h2>{s.heading}</h2>}
      {s.image && <Img src={s.image} alt={s.heading} className="rt-img" w={1600} />}
      <RichText text={s.body} />
      <Buttons s={s} />
    </Section>
  );
}

function ImageBanner({ s }) {
  if (!s.image) return null;
  return (
    <section className={`s ${bgClass(s)}`}>
      <div className="w">
        <SectionHead s={s} />
        <Img src={s.image} alt={s.heading} className="wide-img" w={2000} />
        <Buttons s={s} />
      </div>
    </section>
  );
}

const RENDERERS = {
  'hero-slider': ({ s }) => <HeroSlider banners={s.data || []} interval={Number(s.settings.interval) * 1000 || 6500} />,
  stats: Stats,
  categories: Categories,
  'featured-products': FeaturedProducts,
  'products-catalog': ProductsCatalog,
  split: Split,
  band: Band,
  cards: Cards,
  gallery: Gallery,
  'gallery-albums': GalleryAlbums,
  testimonials: Testimonials,
  'partners-table': PartnersTable,
  certificates: Certificates,
  posts: Posts,
  contact: Contact,
  map: MapEmbed,
  cta: Cta,
  'rich-text': RichTextSection,
  image: ImageBanner,
};

export function RenderSection({ s }) {
  const C = RENDERERS[s.type];
  return C ? <C s={s} /> : null;
}

