import React, { useEffect, useMemo, useState } from 'react';
import { SmartLink } from './components';
import { img, publicApi } from './lib';

const PUB = process.env.PUBLIC_URL || '';
/** Used until the admin adds their own photos (Site Settings → Homepage showcase). */
const DEFAULT_PHOTOS = [`${PUB}/assets/images/home_welcom_one.png`];
const STEP = 6500; // ms per photo
const PRODUCT_EVERY = 2; // photos per featured product

const prefersReducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Animated panel for the empty space beside the homepage banner text:
 * slowly cross-fading photos (gentle zoom), a progress hairline and a featured-product card.
 * Purely decorative extras; it never changes the banner heading, text or buttons.
 */
export default function HeroShowcase({ settings }) {
  const photos = useMemo(() => {
    const own = [1, 2, 3].map((n) => settings[`hero_showcase_photo_${n}`]).filter(Boolean).map((p) => img(p, 1000));
    return own.length ? own : DEFAULT_PHOTOS;
  }, [settings]);

  const [products, setProducts] = useState([]);
  const [tick, setTick] = useState(0);
  const [still] = useState(prefersReducedMotion);

  useEffect(() => {
    let live = true;
    publicApi.get('/products', { params: { featured: 1 } })
      .then((r) => { if (live) setProducts((Array.isArray(r.data) ? r.data : []).filter((p) => p.image).slice(0, 8)); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (still) return undefined;
    const t = setInterval(() => setTick((x) => x + 1), STEP);
    return () => clearInterval(t);
  }, [still]);

  const photo = tick % photos.length;
  const product = products.length ? products[Math.floor(tick / PRODUCT_EVERY) % products.length] : null;
  const caption = settings.hero_showcase_caption;

  return (
    <div className="hs" style={{ '--hs-step': `${STEP}ms` }}>
      <div className="hs-frame">
        {photos.map((src, i) => (
          <img key={`${i}-${src}`} src={src} alt="" aria-hidden="true" decoding="async"
            className={`hs-ph k${i % 3} ${i === photo ? 'on' : ''} ${photos.length === 1 ? 'solo' : ''}`} loading={i === 0 ? 'eager' : 'lazy'} />
        ))}
        <span className="hs-shade" />
        {photos.length > 1 && !still && (
          <span className="hs-bars" aria-hidden="true">
            {photos.map((src, i) => <i key={`${i}-${src}`} className={i === photo ? 'on' : i < photo ? 'done' : ''} />)}
          </span>
        )}
        {caption && <span className="hs-cap"><i />{caption}</span>}
        {product && (
          <SmartLink key={product.id} to={`/products/${product.slug}`} className="hs-card">
            <span className="hs-pi"><img src={img(product.image, 200)} alt="" decoding="async" /></span>
            <span className="hs-pt">
              {settings.hero_showcase_product_label && <small>{settings.hero_showcase_product_label}</small>}
              <b>{product.name}</b>
              <em>View product →</em>
            </span>
          </SmartLink>
        )}
      </div>
    </div>
  );
}
