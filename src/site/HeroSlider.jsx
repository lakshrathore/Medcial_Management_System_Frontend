import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SmartLink } from './components';
import { img } from './lib';

const FALLBACK = `${process.env.PUBLIC_URL || ''}/site/landscape.svg`;

/** Muted looping background video; only the visible slide plays. */
function HeroVideo({ src, poster, active }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (active) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause();
  }, [active]);
  return (
    <video ref={ref} className="bg vid" src={src} poster={poster || undefined}
      muted loop playsInline autoPlay={active} preload={active ? 'auto' : 'metadata'} aria-hidden="true" />
  );
}

export default function HeroSlider({ banners, interval = 6500 }) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 820px)').matches);
  const touch = useRef(null);
  const count = banners.length;

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 820px)');
    const fn = (e) => setMobile(e.matches);
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, []);

  const go = useCallback((d) => setIdx((i) => (i + d + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const t = setTimeout(() => go(1), interval);
    return () => clearTimeout(t);
  }, [idx, count, paused, go, interval]);

  if (!count) return null;
  const cur = banners[idx] || banners[0];
  const natural = !!cur?.video && cur.video_fit === 'full';

  return (
    <div className={`h2x ${natural ? 'natural' : ''}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}>
      {banners.map((b, i) => {
        const src = img(mobile && b.mobile_image ? b.mobile_image : b.image);
        const Title = i === 0 ? 'h1' : 'h2';
        const cls = ['slide', i === idx && 'act', b.video && b.video_fit === 'full' && 'natural', b.video && !Number(b.show_overlay) && 'no-ov']
          .filter(Boolean).join(' ');
        return (
          <div key={b.id} className={cls} aria-hidden={i !== idx}>
            {b.video
              ? <HeroVideo src={img(b.video)} poster={b.image ? src : ''} active={i === idx} />
              : <div className="bg" style={{ backgroundImage: `url("${src}"), url("${FALLBACK}")` }} />}
            <div className="ov" />
            <div className="w">
              {b.pill_text && <span className="pill"><i />{b.pill_text}</span>}
              {(b.title || b.highlight) && (
                <Title className="hero-title">
                  {b.title}{b.title && b.highlight && <br />}{b.highlight && <em>{b.highlight}</em>}
                </Title>
              )}
              {b.subtitle && <p>{b.subtitle}</p>}
              {(b.button_label || b.button2_label) && (
                <div className="row">
                  {b.button_label && <SmartLink className="btn" to={b.button_link} tabIndex={i === idx ? 0 : -1}>{b.button_label}</SmartLink>}
                  {b.button2_label && <SmartLink className="btn line" to={b.button2_link} tabIndex={i === idx ? 0 : -1}>{b.button2_label}</SmartLink>}
                </div>
              )}
            </div>
          </div>
        );
      })}
      {count > 1 && (
        <>
          <button className="arr l" aria-label="Previous slide" onClick={() => go(-1)}>‹</button>
          <button className="arr r" aria-label="Next slide" onClick={() => go(1)}>›</button>
          <div className="dots"><div className="w">
            {banners.map((b, i) => (
              <button key={b.id} className={i === idx ? 'on' : ''} aria-label={`Slide ${i + 1}`} onClick={() => setIdx(i)} />
            ))}
          </div></div>
        </>
      )}
    </div>
  );
}
