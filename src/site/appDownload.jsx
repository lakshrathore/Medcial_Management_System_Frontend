import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useSite } from './SiteContext';
import { PageHeader, useMeta } from './PageView';

/**
 * The Android staff app appends "BrioVetApp/<version>" to its user agent (mobile-app/capacitor.config.json).
 * Inside the app the public website is not shown: App.jsx sends those routes to the staff login.
 */
export const isInApp = () => typeof navigator !== 'undefined' && /BrioVetApp\//.test(navigator.userAgent);

export const APP_PAGE = '/download-app';

function useAppDownload() {
  const { settings: s } = useSite();
  const url = String(s.app_download_url || '').trim();
  return {
    enabled: s.app_download_enabled === '1' && !!url,
    url,
    absoluteUrl: url ? new URL(url, window.location.origin).href : '',
    version: s.app_version,
    size: s.app_size,
    title: s.app_download_title || 'Brio Vet staff app',
    text: s.app_download_text,
  };
}

const AndroidIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path fill="currentColor" d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.66-.38l-1.86 3.22A11.4 11.4 0 0 0 12 8.15c-1.77 0-3.43.38-4.92 1L5.22 5.92a.38.38 0 0 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52ZM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z" />
  </svg>
);

const STEPS = [
  ['Download', 'Tap “Download Android app”. The file is about {size}.'],
  ['Open the file', 'When the download finishes, tap “Open” (or find it in Downloads).'],
  ['Allow install', 'If Android asks, allow “Install unknown apps” for your browser, then go back and tap Install.'],
  ['Log in', 'Open the app and log in with the username and password your admin gave you. Field staff: allow location when asked.'],
];

/** /download-app: for staff (admin, production workers, field team). Not linked from the customer website. */
export function DownloadAppPage() {
  const app = useAppDownload();
  const [qr, setQr] = useState('');
  useMeta(app.title, app.text);

  useEffect(() => {
    if (!app.absoluteUrl) return;
    QRCode.toDataURL(app.absoluteUrl, { width: 400, margin: 1, color: { dark: '#052319', light: '#ffffff' } }).then(setQr).catch(() => setQr(''));
  }, [app.absoluteUrl]);

  if (isInApp()) {
    return (
      <>
        <PageHeader title="You are using the app" />
        <section className="s"><div className="w center"><Link className="btn dark" to="/login">Open →</Link></div></section>
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow="For our team" title={app.title} subtitle={app.text} />
      <section className="s"><div className="w">
        {!app.enabled ? (
          <div className="empty"><h3>The app is not available right now</h3><p>Please log in from the browser instead.</p>
            <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}><a className="btn dark" href="/login">Staff login</a></div>
          </div>
        ) : (
          <div className="split top app-dl">
            <div>
              <div className="row" style={{ alignItems: 'center' }}>
                <a className="btn dark big apk-btn" href={app.url} download="brio-vet-manager.apk" rel="noopener"><AndroidIcon /> Download Android app</a>
                <span className="mut small">{[app.version && `Version ${app.version}`, app.size].filter(Boolean).join(' · ')} · Android 6 or newer</span>
              </div>
              <ol className="app-steps">
                {STEPS.map(([t, d], i) => (
                  <li key={t}><span className="num">{i + 1}</span><div><h3>{t}</h3><p>{d.replace('{size}', app.size || '6 MB')}</p></div></li>
                ))}
              </ol>
              <div className="msg ok" style={{ marginTop: 22 }}>
                Safe to install: the app comes directly from Brio Vet Pharma and is not on the Play Store, so Android may call it an
                “unknown app”. If you see “Blocked by Play Protect”, tap <b>More details → Install anyway</b>.
              </div>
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
