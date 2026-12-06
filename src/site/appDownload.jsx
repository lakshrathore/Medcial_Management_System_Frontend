import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useSite } from './SiteContext';
import { PageHeader, useMeta } from './PageView';

/** The Android app appends "BrioVetApp/<version>" to its user agent (mobile-app/capacitor.config.json). */
export const isInApp = () => typeof navigator !== 'undefined' && /BrioVetApp\//.test(navigator.userAgent);
const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
const DISMISS_KEY = 'bv_app_banner_dismissed';
const DISMISS_DAYS = 14;

export function useAppDownload() {
  const { settings: s } = useSite();
  const url = String(s.app_download_url || '').trim();
  return {
    show: s.app_download_enabled === '1' && !!url && !isInApp(),
    url,
    absoluteUrl: url ? new URL(url, window.location.origin).href : '',
    version: s.app_version,
    size: s.app_size,
    title: s.app_download_title || 'Get our Android app',
    text: s.app_download_text,
    banner: s.app_banner_enabled === '1',
  };
}

const AndroidIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path fill="currentColor" d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.66-.38l-1.86 3.22A11.4 11.4 0 0 0 12 8.15c-1.77 0-3.43.38-4.92 1L5.22 5.92a.38.38 0 0 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52ZM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z" />
  </svg>
);

/** Plain <a download>: the APK is a static file, it must not go through the SPA router. */
export function ApkButton({ className = 'btn', children }) {
  const app = useAppDownload();
  if (!app.show) return null;
  return (
    <a className={`${className} apk-btn`} href={app.url} download="brio-vet-pharma.apk" rel="noopener">
      <AndroidIcon /> {children || 'Download Android app'}
    </a>
  );
}

/** Small dismissible bar for visitors on Android phones. */
export function AppBanner() {
  const app = useAppDownload();
  const [hidden, setHidden] = useState(() => {
    try { return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_DAYS * 86400000; } catch { return false; }
  });
  if (!app.show || !app.banner || hidden || !isAndroid()) return null;
  const close = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* private mode */ }
    setHidden(true);
  };
  return (
    <div className="appbar" role="complementary" aria-label="Get our app">
      <img src={`${process.env.PUBLIC_URL || ''}/assets/faviicon.png`} alt="" />
      <div><b>Brio Vet Pharma app</b><span>Order &amp; track faster on your phone</span></div>
      <Link className="btn" to="/download-app" onClick={close}>Get app</Link>
      <button type="button" aria-label="Close" onClick={close}>✕</button>
    </div>
  );
}

/** Footer block */
export function FooterApp() {
  const app = useAppDownload();
  if (!app.show) return null;
  return (
    <div className="ft-app">
      <ApkButton className="btn">Download Android app</ApkButton>
      <Link to="/download-app">How to install →</Link>
    </div>
  );
}

const STEPS = [
  ['Download', 'Tap “Download Android app”. The file is about {size}.'],
  ['Open the file', 'When the download finishes, tap “Open” (or find it in Downloads).'],
  ['Allow install', 'If Android asks, allow “Install unknown apps” for your browser, then go back and tap Install.'],
  ['Done', 'Open Brio Vet Pharma from your home screen. New products and offers appear automatically, no updates needed.'],
];

export function DownloadAppPage() {
  const app = useAppDownload();
  const { settings } = useSite();
  const [qr, setQr] = useState('');
  useMeta(app.title, app.text);

  useEffect(() => {
    if (!app.absoluteUrl) return;
    QRCode.toDataURL(app.absoluteUrl, { width: 400, margin: 1, color: { dark: '#052319', light: '#ffffff' } }).then(setQr).catch(() => setQr(''));
  }, [app.absoluteUrl]);

  if (isInApp()) {
    return (
      <>
        <PageHeader title="You are using the app" subtitle="Thank you for installing the Brio Vet Pharma app." />
        <section className="s"><div className="w center"><Link className="btn dark" to="/">← Home</Link></div></section>
      </>
    );
  }
  const enabled = settings.app_download_enabled === '1' && app.url;

  return (
    <>
      <PageHeader eyebrow="Android app" title={app.title} subtitle={app.text} />
      <section className="s"><div className="w">
        {!enabled ? (
          <div className="empty"><h3>The app is not available right now</h3><p>Please use this website on your phone.</p></div>
        ) : (
          <div className="split top app-dl">
            <div>
              <div className="row" style={{ alignItems: 'center' }}>
                <ApkButton className="btn dark big" />
                <span className="mut small">{[app.version && `Version ${app.version}`, app.size].filter(Boolean).join(' · ')} · Android 6 or newer</span>
              </div>
              <ol className="app-steps">
                {STEPS.map(([t, d], i) => (
                  <li key={t}><span className="num">{i + 1}</span><div><h3>{t}</h3><p>{d.replace('{size}', app.size || '6 MB')}</p></div></li>
                ))}
              </ol>
              <div className="msg ok" style={{ marginTop: 22 }}>
                Safe to install: this app comes directly from Brio Vet Pharma and is not on the Play Store, so Android may show a warning such as
                “unknown app”. If you see “Blocked by Play Protect”, tap <b>More details → Install anyway</b>.
              </div>
              <p className="mut small" style={{ marginTop: 14 }}>On iPhone? Open this website in Safari and use Share → “Add to Home Screen”.</p>
            </div>
            <div className="card center qr-card">
              {qr ? <img src={qr} alt="QR code to download the Android app" /> : <div className="noimg">QR</div>}
              <h3>On a computer?</h3>
              <p>Scan this code with your Android phone’s camera to download the app.</p>
            </div>
          </div>
        )}
      </div></section>
    </>
  );
}
