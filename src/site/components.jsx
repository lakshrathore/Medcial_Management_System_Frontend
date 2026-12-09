import React, { useState } from 'react';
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
