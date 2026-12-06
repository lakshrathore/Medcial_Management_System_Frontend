import React, { useEffect, useState, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import './site.css';
import { SiteProvider, useSite } from './SiteContext';
import { SmartLink, InlineHtml, Loading } from './components';
import { img, telHref, waHref } from './lib';
import { CartProvider } from './CartContext';
import { CartLink } from './shop';
import { AppBanner, FooterApp, isInApp } from './appDownload';

const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';

function useFonts() {
  useEffect(() => {
    if (document.querySelector('link[data-site-fonts]')) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = FONT_HREF;
    l.dataset.siteFonts = '1';
    document.head.appendChild(l);
  }, []);
}

function Logo({ settings, eager }) {
  const [failed, setFailed] = useState(false);
  if (!settings.logo || failed) return <InlineHtml className="word" html={settings.logo_text || settings.site_short_name || settings.site_name} />;
  return <img src={img(settings.logo)} alt={settings.site_name || ''} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />;
}

const isActive = (url, path) => {
  if (!url || !url.startsWith('/')) return false;
  if (url === '/') return path === '/';
  return path === url || path.startsWith(`${url}/`);
};

function Header() {
  const { settings, nav } = useSite();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="hd">
      <div className="w">
        <SmartLink className="logo" to="/" aria-label={settings.site_name}><Logo settings={settings} eager /></SmartLink>
        <CartLink />
        <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>☰</button>
        <nav className={`mn ${open ? 'open' : ''}`}>
          {(nav.header || []).map((item) => {
            const childActive = item.children.some((c) => isActive(c.url, pathname));
            if (!item.children.length) {
              return (
                <SmartLink key={item.id} to={item.url} newTab={!!item.open_new_tab}
                  className={isActive(item.url, pathname) ? 'on' : ''}>{item.label}</SmartLink>
              );
            }
            return (
              <span className="dd" key={item.id}>
                <SmartLink to={item.url} newTab={!!item.open_new_tab} className={childActive ? 'on' : ''}>{item.label} ▾</SmartLink>
                <div>
                  {item.children.map((c) => (
                    <SmartLink key={c.id} to={c.url} newTab={!!c.open_new_tab} className={isActive(c.url, pathname) ? 'on' : ''}
                      onClick={(e) => e.currentTarget.blur()}>{c.label}</SmartLink>
                  ))}
                </div>
              </span>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

const SOCIALS = [
  ['social_facebook', 'Facebook'], ['social_instagram', 'Instagram'], ['social_youtube', 'YouTube'],
  ['social_linkedin', 'LinkedIn'], ['social_twitter', 'X'],
];

function Footer() {
  const { settings: s, nav } = useSite();
  const socials = SOCIALS.filter(([k]) => s[k]);
  const col = (title, items) => (items?.length ? (
    <div>
      {title && <h3>{title}</h3>}
      {items.map((i) => <SmartLink key={i.id} to={i.url} newTab={!!i.open_new_tab}>{i.label}</SmartLink>)}
    </div>
  ) : null);
  return (
    <footer className="ft">
      <div className="w">
        <div className="grid">
          <div>
            <SmartLink className="logo" to="/"><Logo settings={s} /></SmartLink>
            {s.tagline && <p>{s.tagline}</p>}
            {!!socials.length && (
              <div className="soc">{socials.map(([k, label]) => <a key={k} href={s[k]} target="_blank" rel="noopener noreferrer">{label}</a>)}</div>
            )}
          </div>
          {col(s.footer_col1_title, nav.footer_col1)}
          {col(s.footer_col2_title, nav.footer_col2)}
          <div>
            {s.footer_contact_title && <h3>{s.footer_contact_title}</h3>}
            {s.phone_primary && <a href={telHref(s.phone_primary)}>{s.phone_primary}</a>}
            {s.phone_secondary && <a href={telHref(s.phone_secondary)}>{s.phone_secondary}</a>}
            {s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}
            {s.address && <p>{s.address}</p>}
            <FooterApp />
          </div>
        </div>
        {s.copyright && <p className="copy">{s.copyright}</p>}
      </div>
    </footer>
  );
}

function Lightbox() {
  const { lightbox, setLightbox } = useSite();
  const close = useCallback(() => setLightbox(null), [setLightbox]);
  const step = useCallback((d) => setLightbox((lb) => lb && ({ ...lb, index: (lb.index + d + lb.images.length) % lb.images.length })), [setLightbox]);
  useEffect(() => {
    if (!lightbox) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, close, step]);
  if (!lightbox) return null;
  const cur = lightbox.images[lightbox.index];
  const many = lightbox.images.length > 1;
  return (
    <div className="lb" onClick={close} role="dialog" aria-modal="true">
      <img src={img(cur.src)} alt={cur.caption || ''} onClick={(e) => { if (many) { e.stopPropagation(); step(1); } }} />
      {many && <button className="l" aria-label="Previous" onClick={(e) => { e.stopPropagation(); step(-1); }}>‹</button>}
      {many && <button className="r" aria-label="Next" onClick={(e) => { e.stopPropagation(); step(1); }}>›</button>}
      {cur.caption && <div className="cap">{cur.caption}{many ? ` · ${lightbox.index + 1}/${lightbox.images.length}` : ''}</div>}
    </div>
  );
}

function Chrome() {
  const { loaded, error, reload, settings: s, nav } = useSite();
  const { pathname } = useLocation();
  useFonts();

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);

  useEffect(() => {
    if (!s.favicon) return;
    let link = document.querySelector('link[rel="icon"]');
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    link.href = img(s.favicon);
  }, [s.favicon]);

  const theme = {
    '--g9': s.color_dark, '--g7': s.color_primary, '--g5': s.color_secondary,
    '--gold': s.color_accent, '--mint': s.color_mint, '--cream': s.color_background,
  };
  Object.keys(theme).forEach((k) => { if (!theme[k]) delete theme[k]; });

  const showBar = s.show_mobile_bar === '1' && (nav.mobile_bar || []).length > 0;
  const wa = waHref(s.whatsapp_number, s.whatsapp_message);

  if (error) {
    return (
      <div className="bv"><div className="loading"><div className="center">
        <p>We could not load the website right now.</p>
        <button className="btn dark" style={{ marginTop: 16 }} onClick={reload}>Try again</button>
      </div></div></div>
    );
  }
  if (!loaded) return <div className="bv"><Loading /></div>;

  return (
    <div className={`bv ${showBar ? 'has-bar' : ''} ${isInApp() ? 'in-app' : ''}`} style={theme}>
      <Header />
      <main><Outlet /></main>
      <Footer />
      {s.show_whatsapp_button === '1' && wa && (
        <a className="float" href={wa} target="_blank" rel="noopener noreferrer">{s.whatsapp_button_label || 'WhatsApp'}</a>
      )}
      {showBar && (
        <div className="bar">
          {nav.mobile_bar.map((i) => <SmartLink key={i.id} to={i.url} newTab={!!i.open_new_tab}>{i.label}</SmartLink>)}
        </div>
      )}
      <AppBanner />
      <Lightbox />
    </div>
  );
}

export default function SiteLayout() {
  return <SiteProvider><CartProvider><Chrome /></CartProvider></SiteProvider>;
}
