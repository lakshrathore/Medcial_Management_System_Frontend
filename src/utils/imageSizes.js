// ═══════════════════════════════════════════════════════════════════════════════
// Recommended upload sizes for every image on the public website.
// Measured from the live site's image boxes at 390, 768, 1024, 1440 and 1920 px
// screens (Dec 2026), then doubled for sharp display on high-density (retina) screens.
//   fit 'cover'   – the box has a fixed shape: images of another shape are cropped
//   fit 'contain' – the whole image is always shown (never cropped)
//   fit 'natural' – shown at its own shape (full width, height follows the image)
// ═══════════════════════════════════════════════════════════════════════════════
export const IMAGE_SIZES = {
  bannerDesktop: {
    w: 1920, h: 1080, ratio: '16:9', fit: 'cover', format: 'JPG or WebP',
    shown: 'Home hero, full width (1024–1920 px wide, 700–1000 px tall)',
    tip: 'Keep the main subject in the centre or right: the heading covers the left side.',
  },
  bannerMobile: {
    w: 1080, h: 1920, ratio: '9:16', fit: 'cover', format: 'JPG or WebP',
    shown: 'Home hero on phones (about 390 × 680 px)',
    tip: 'Keep the subject in the middle: the heading covers the top, the buttons the bottom.',
  },
  bannerVideo: {
    w: 1920, h: 1080, ratio: '16:9', fit: 'cover', kind: 'video', format: 'MP4 (H.264), 5–20 seconds, max 10 MB',
    shown: 'Home hero, full width, behind the heading',
    tip: 'Not played while the homepage showcase is on (Site Settings → Homepage showcase).',
  },
  showcase: {
    w: 1200, h: 1500, ratio: '4:5', fit: 'cover', format: 'JPG or WebP',
    shown: 'Homepage showcase beside the heading (about 470 × 590 px; 4:3 on phones)',
    tip: 'Healthy cattle or dairy-farm photo. Keep the animals in the centre: phones crop the top and bottom.',
  },
  pageHeader: {
    w: 1920, h: 600, ratio: '16:5', fit: 'cover', format: 'JPG or WebP',
    shown: 'Page title background (1920 × 410 px on desktop, 390 × 310 px on phones)',
    tip: 'Wide, calm photo. The title covers the left side; detail in the lower-middle stays visible.',
  },
  logo: {
    w: 600, h: 200, ratio: '3:1', fit: 'contain', format: 'PNG with transparent background',
    shown: 'Header (58 px tall) and footer (72 px tall)',
    tip: 'Crop away empty margins. Anything from square to 4:1 wide works.',
  },
  favicon: {
    w: 512, h: 512, ratio: '1:1', fit: 'contain', format: 'PNG (or ICO, 48 × 48 px)',
    shown: 'Browser tab and phone home-screen icon',
    tip: 'A simple, bold symbol: text is unreadable at this size.',
  },
  product: {
    w: 1000, h: 1000, ratio: '1:1', fit: 'contain', format: 'PNG with transparent or pure white background',
    shown: 'Product cards (about 280–356 × 240 px) and the product page (up to 566 px wide)',
    tip: 'Product centred with a small margin. Never cropped.',
  },
  pack: {
    w: 1000, h: 1000, ratio: '1:1', fit: 'contain', format: 'PNG with transparent or pure white background',
    shown: 'Product page when this pack size is chosen, and the cart',
    tip: 'Same framing as the main product image, so switching packs looks smooth.',
  },
  splitImage: {
    w: 1200, h: 900, ratio: '4:3', fit: 'natural', format: 'JPG, WebP or PNG',
    shown: 'Text + image block (up to 566 px wide on desktop, full width on phones)',
    tip: 'Shown whole, never cropped. 4:3 keeps blocks even; other shapes also work.',
  },
  cardImage: {
    w: 1200, h: 750, ratio: '16:10', fit: 'cover', format: 'JPG or WebP',
    shown: 'Top of a card (cropped to 16:10)',
    tip: 'Keep the subject centred.',
  },
  post: {
    w: 1200, h: 750, ratio: '16:10', fit: 'cover', format: 'JPG or WebP',
    shown: 'News & events cards (cropped to 16:10)',
    tip: 'Keep the subject centred.',
  },
  gallery: {
    w: 1600, h: 1200, ratio: '4:3', fit: 'cover', format: 'JPG or WebP',
    shown: 'Photo grid (cropped to 4:3, 230–360 px wide) and the full-screen viewer',
    tip: 'Landscape photos work best: portrait photos are cropped in the grid.',
  },
  testimonial: {
    w: 400, h: 400, ratio: '1:1', fit: 'cover', format: 'JPG or WebP',
    shown: 'Round photo next to the name (48 px)',
    tip: 'Face in the centre.',
  },
  certificate: {
    w: 1200, h: 1600, ratio: '3:4', fit: 'cover', format: 'JPG or PNG',
    shown: 'Certificate tiles (cropped to 3:4) and the full-screen viewer',
    tip: 'Scan in portrait at good resolution so the text stays readable.',
  },
  richText: {
    w: 1600, h: 900, ratio: 'any', fit: 'natural', format: 'JPG, WebP or PNG',
    shown: 'Inside a free-text block (full text width, height follows the image)',
    tip: 'Never cropped: any shape works.',
  },
  wideImage: {
    w: 2400, h: 1000, ratio: '12:5', fit: 'natural', format: 'JPG or WebP',
    shown: 'Wide image block (full content width, up to 1180 px)',
    tip: 'Never cropped: the height follows the image.',
  },
};

/** Site Settings image keys → size */
export const SETTING_IMAGE_SIZES = {
  logo: 'logo',
  favicon: 'favicon',
  page_header_image: 'pageHeader',
  hero_showcase_photo_1: 'showcase',
  hero_showcase_photo_2: 'showcase',
  hero_showcase_photo_3: 'showcase',
};

export const sizeOf = (key) => (typeof key === 'string' ? IMAGE_SIZES[key] : key) || null;
export const sizeLabel = (s) => `${s.w} × ${s.h} px${s.ratio && s.ratio !== 'any' ? ` (${s.ratio})` : ''}`;
/** CSS aspect-ratio for previews of fixed-shape boxes, e.g. '16 / 9' */
export const cssRatio = (s) => (s && s.fit === 'cover' && /^\d+:\d+$/.test(s.ratio) ? s.ratio.replace(':', ' / ') : null);
