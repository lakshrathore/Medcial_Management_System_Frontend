const IMAGEKIT = /^https:\/\/ik\.imagekit\.io\//i;
const RESIZABLE = /\.(jpe?g|png|webp|avif)(\?|$)/i;

/**
 * Asks ImageKit for a copy no wider than `width` px, in the best format the browser supports
 * (WebP/AVIF). Only for ImageKit photos without their own transformation; everything else
 * (old /uploads paths, other domains, SVG, GIF, ICO, videos) is returned unchanged.
 * c-at_max never upscales, so small originals stay as they are.
 */
export function resizedUrl(url, width) {
  if (!width || !IMAGEKIT.test(url) || !RESIZABLE.test(url)) return url;
  if (/[?&](tr|ik-s)=/.test(url) || /\/tr:/.test(url)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}tr=w-${Math.round(width)},c-at_max,f-auto`;
}

export function getFileUrl(filePath, width) {
  if (!filePath) return '';
  if (/^https?:\/\//i.test(filePath)) return resizedUrl(filePath, width);

  const apiUrl = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
  const uploadPath = String(filePath).replace(/^\/+/, '');
  return `${apiUrl}/uploads/${uploadPath}`;
}
