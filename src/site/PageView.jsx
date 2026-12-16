import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSite } from './SiteContext';
import { Loading, SmartLink, RichText, TickText, Img, ZoomImg } from './components';
import { RenderSection, Cta } from './sections';
import { img, productEnquiry, publicApi } from './lib';
import { BuyBox } from './shop';

const FALLBACK_HEADER = `${process.env.PUBLIC_URL || ''}/site/landscape.svg`;

export function useMeta(title, description) {
  const { settings } = useSite();
  useEffect(() => {
    if (!title) return;
    const suffix = settings.meta_title_suffix || settings.site_name;
    document.title = suffix && title !== suffix ? `${title} | ${suffix}` : title;
    let m = document.querySelector('meta[name="description"]');
    if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.appendChild(m); }
    m.content = description || settings.meta_description || '';
  }, [title, description, settings.meta_title_suffix, settings.site_name, settings.meta_description]);
}

/** Fade-in on scroll, as in the reference site */
export function useReveal(ref, deps) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
      setTimeout(() => e.target.classList.remove('rv', 'in'), 900);
    }), { threshold: 0.08 });
    root.querySelectorAll('section .card, section .empty, section .split > *, section h2, .cat, .cta').forEach((el) => {
      el.classList.add('rv');
      io.observe(el);
    });
    return () => io.disconnect();
  }, deps);
}

export function PageHeader({ eyebrow, title, subtitle, image }) {
  const { settings } = useSite();
  const bg = image || settings.page_header_image;
  return (
    <div className="ph" style={{ backgroundImage: `url("${bg ? img(bg, 1920) : FALLBACK_HEADER}")` }}>
      <div className="w">
        {eyebrow && <span className="eye">{eyebrow}</span>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
  );
}

function NotFound() {
  const { settings } = useSite();
  useMeta('Page not found');
  return (
    <>
      <PageHeader eyebrow={settings.site_short_name} title="Page not found" subtitle="The page you are looking for does not exist or has moved." />
      <section className="s"><div className="w center"><SmartLink className="btn dark" to="/">← Home</SmartLink></div></section>
    </>
  );
}

export default function PageView({ slug: fixedSlug }) {
  const params = useParams();
  const slug = fixedSlug || params.slug;
  const [state, setState] = useState({ loading: true, data: null, notFound: false });
  const ref = useRef(null);

  useEffect(() => {
    let alive = true;
    setState({ loading: true, data: null, notFound: false });
    publicApi.get(`/pages/${encodeURIComponent(slug)}`)
      .then((r) => alive && setState({ loading: false, data: r.data, notFound: false }))
      .catch(() => alive && setState({ loading: false, data: null, notFound: true }));
    return () => { alive = false; };
  }, [slug]);

  const page = state.data?.page;
  useMeta(page ? (page.meta_title || page.title) : null, page?.meta_description);
  useReveal(ref, [state.data]);

  if (state.loading) return <Loading />;
  if (state.notFound || !page) return <NotFound />;

  return (
    <div ref={ref}>
      {!!page.show_header && (
        <PageHeader eyebrow={page.header_eyebrow} title={page.title} subtitle={page.header_subtitle} image={page.header_image} />
      )}
      {state.data.sections.map((s) => <RenderSection key={s.id} s={s} />)}
      {!!page.show_cta && <Cta />}
    </div>
  );
}

export function ProductDetail() {
  const { slug } = useParams();
  const { settings } = useSite();
  const [state, setState] = useState({ loading: true, p: null });
  const [pack, setPack] = useState(null); // the pack chosen in the buy box
  const ref = useRef(null);

  useEffect(() => {
    let alive = true;
    setState({ loading: true, p: null });
    publicApi.get(`/products/${encodeURIComponent(slug)}`)
      .then((r) => alive && setState({ loading: false, p: r.data }))
      .catch(() => alive && setState({ loading: false, p: null }));
    return () => { alive = false; };
  }, [slug]);

  const p = state.p;
  useMeta(p ? (p.detail_title || p.name) : null, p?.meta_description || p?.short_description);
  useReveal(ref, [p]);

  if (state.loading) return <Loading />;
  if (!p) return <NotFound />;

  const enquire = productEnquiry(settings, p);
  return (
    <div ref={ref}>
      <PageHeader eyebrow={settings.site_short_name} title={p.detail_title || p.name} subtitle={p.short_description} />
      <section className="s">
        <div className="w">
          <div className="split">
            <div>
              {p.composition_eyebrow && <span className="eye">{p.composition_eyebrow}</span>}
              {p.composition_heading && <h2>{p.composition_heading}</h2>}
              {p.composition && <RichText text={`<b>${p.composition}</b>`} />}
              <BuyBox product={p} onPackChange={setPack} />
              <TickText text={p.specs} />
              {enquire && settings.product_enquire_button && (
                <p style={{ marginTop: 22 }}><SmartLink className={`btn ${p.packs?.length && settings.shop_enabled === '1' ? 'line' : 'dark'}`} to={enquire}>{settings.product_enquire_button}</SmartLink></p>
              )}
            </div>
            {/* the chosen pack's own image, else the product image (key: a new image gets a fresh error state) */}
            <ZoomImg key={pack?.image || p.image} src={pack?.image || p.image} w={1000}
              alt={[p.detail_title || p.name, pack?.image ? pack.label : ''].filter(Boolean).join(' – ')} />
          </div>
        </div>
      </section>
      {!!p.blocks?.length && (
        <section className="s mint">
          <div className="w">
            <div className="grid flush">
              {p.blocks.map((b) => (
                <div key={b.id} className="card">
                  <h3>{b.title}</h3>
                  <RichText text={b.body} />
                  <TickText text={b.list_text} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      <Cta />
    </div>
  );
}
