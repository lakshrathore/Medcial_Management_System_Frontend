import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { img, isInternal, paragraphs, sanitizeHtml, lines } from './lib';

/** Internal links use the router; anything else is a normal <a>. */
export function SmartLink({ to, newTab, className, children, onClick, ...rest }) {
  if (!to) return <span className={className}>{children}</span>;
  if (isInternal(to)) return <Link to={to} className={className} onClick={onClick} {...rest}>{children}</Link>;
  const external = /^https?:\/\//i.test(to);
  return (
    <a href={to} className={className} onClick={onClick}
      {...(newTab || external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...rest}>
      {children}
    </a>
  );
}

/** Image that falls back to a labelled placeholder (like the reference site) if it fails to load. */
export function Img({ src, alt, className, lazy = true, fallback, onClick, w }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    if (fallback !== undefined) return fallback;
    return <span className="noimg">{alt || 'Photo'}</span>;
  }
  return (
    <img src={img(src, w)} alt={alt || ''} className={className} loading={lazy ? 'lazy' : 'eager'}
      onError={() => setFailed(true)} onClick={onClick} />
  );
}

const ZOOM = 2.5;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * Product photo with Amazon-style zoom.
 *  • Wide screens + mouse: a lens follows the cursor and a magnified pane opens beside the photo.
 *  • Narrow screens + mouse: the photo zooms in place under the cursor.
 *  • Touch: tap to zoom in, drag to look around, tap again to zoom out.
 */
export function ZoomImg({ src, alt, w = 1000, zoomW = 2000 }) {
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState(null); // { mode: 'pane' | 'inline', fx, fy, bw, bh }
  const boxRef = useRef(null);
  const ptr = useRef({ type: 'mouse', x: 0, y: 0, moved: false });

  if (!src || failed) return <span className="noimg">{alt || 'Photo'}</span>;

  const locate = (e) => {
    const r = boxRef.current.getBoundingClientRect();
    return { fx: clamp01((e.clientX - r.left) / r.width), fy: clamp01((e.clientY - r.top) / r.height), bw: r.width, bh: r.height };
  };
  const wide = () => window.matchMedia('(min-width: 821px)').matches;

  const onPointerDown = (e) => {
    ptr.current = { type: e.pointerType, x: e.clientX, y: e.clientY, moved: false };
  };
  const onPointerMove = (e) => {
    if (e.pointerType === 'mouse') { setView({ mode: wide() ? 'pane' : 'inline', ...locate(e) }); return; }
    if (Math.hypot(e.clientX - ptr.current.x, e.clientY - ptr.current.y) > 10) ptr.current.moved = true;
    if (view) setView({ mode: 'inline', ...locate(e) });
  };
  const onPointerLeave = (e) => { if (e.pointerType === 'mouse') setView(null); };
  const onClick = (e) => {
    if (ptr.current.type === 'mouse' || ptr.current.moved) return;
    setView(view ? null : { mode: 'inline', ...locate(e) });
  };

  let lens = null;
  let pane = null;
  let imgStyle;
  if (view?.mode === 'pane') {
    const lw = view.bw / ZOOM;
    const lh = view.bh / ZOOM;
    const left = Math.min(Math.max(view.fx * view.bw - lw / 2, 0), view.bw - lw);
    const top = Math.min(Math.max(view.fy * view.bh - lh / 2, 0), view.bh - lh);
    lens = <span className="zoom-lens" style={{ width: lw, height: lh, left, top }} />;
    pane = (
      <span className="zoom-pane" aria-hidden="true" style={{
        width: view.bw, height: view.bh,
        backgroundImage: `url("${img(src, zoomW)}")`,
        backgroundSize: `${view.bw * ZOOM}px ${view.bh * ZOOM}px`,
        backgroundPosition: `-${left * ZOOM}px -${top * ZOOM}px`,
      }} />
    );
  } else if (view?.mode === 'inline') {
    imgStyle = { transform: `scale(${ZOOM})`, transformOrigin: `${view.fx * 100}% ${view.fy * 100}%` };
  }

  return (
    <div className="zoom">
      <div ref={boxRef} className="zoom-box" style={{ touchAction: view ? 'none' : undefined }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} onClick={onClick}>
        <img src={img(src, view?.mode === 'inline' ? zoomW : w)} alt={alt || ''} style={imgStyle} draggable={false} onError={() => setFailed(true)} />
        {lens}
      </div>
      {pane}
      <p className="zoom-hint">{view?.mode === 'inline' && ptr.current.type !== 'mouse' ? 'Tap to zoom out · drag to look around' : 'Tap the photo to zoom'}</p>
    </div>
  );
}

export function RichText({ text, className = '' }) {
  const paras = paragraphs(text);
  if (!paras.length) return null;
  return (
    <div className={`rt ${className}`}>
      {paras.map((p, i) => <p key={i} dangerouslySetInnerHTML={{ __html: p }} />)}
    </div>
  );
}

export function InlineHtml({ html, as: Tag = 'span', className }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
}

export function TickList({ items }) {
  if (!items?.length) return null;
  return <ul className="tick">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>;
}

export const TickText = ({ text }) => <TickList items={lines(text)} />;

/** Eyebrow + heading + intro text shared by most sections */
export function SectionHead({ s }) {
  if (!s.eyebrow && !s.heading && !s.body) return null;
  return (
    <>
      {s.eyebrow && <span className="eye">{s.eyebrow}</span>}
      {s.heading && <h2>{s.heading}</h2>}
      {s.body && <RichText text={s.body} className="sub" />}
    </>
  );
}

export function Buttons({ s, dark = true, className = '' }) {
  if (!s.button_label && !s.button2_label) return null;
  return (
    <div className={`row ${className}`} style={{ marginTop: 32, justifyContent: s.centered ? 'center' : undefined }}>
      {s.button_label && <SmartLink className={`btn ${dark ? 'dark' : ''}`} to={s.button_link}>{s.button_label}</SmartLink>}
      {s.button2_label && <SmartLink className="btn line" to={s.button2_link}>{s.button2_label}</SmartLink>}
    </div>
  );
}

export function Loading() {
  return <div className="loading"><div className="spin" /></div>;
}
