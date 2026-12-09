import axios from 'axios';
import { getFileUrl } from '../utils/fileUrl';

const API_ROOT = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');

export const publicApi = axios.create({ baseURL: `${API_ROOT}/api/public` });

/** Public URL of an uploaded file. `width` (px) asks ImageKit for a lighter, resized copy. */
export const img = (v, width) => (v ? getFileUrl(v, width) : '');

export const telHref = (phone) => `tel:${String(phone || '').replace(/[^\d+]/g, '')}`;

export function waHref(number, message) {
  const n = String(number || '').replace(/\D/g, '');
  if (!n) return '';
  return `https://wa.me/${n}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export function productEnquiry(settings, product) {
  const name = product.detail_title || product.name;
  const msg = product.enquiry_message
    || (settings.product_enquiry_template || 'I want details of {product}').replace(/\{product\}/g, name);
  return waHref(settings.whatsapp_number, msg);
}

export const lines = (text) => String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

const BLOCKED_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT']);

/** Light sanitiser for admin-authored HTML: strips scripts, event handlers and javascript: URLs. */
export function sanitizeHtml(html) {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') return String(html).replace(/</g, '&lt;');
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const walk = (node) => {
    [...node.children].forEach((el) => {
      if (BLOCKED_TAGS.has(el.tagName)) { el.remove(); return; }
      [...el.attributes].forEach((a) => {
        const name = a.name.toLowerCase();
        if (name.startsWith('on') || name === 'style' || name === 'srcdoc') el.removeAttribute(a.name);
        if ((name === 'href' || name === 'src') && /^\s*(javascript|data|vbscript):/i.test(a.value)) el.removeAttribute(a.name);
      });
      if (el.tagName === 'A' && /^https?:/i.test(el.getAttribute('href') || '')) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
      walk(el);
    });
  };
  const root = doc.body.firstChild;
  walk(root);
  return root.innerHTML;
}

/** Splits text into paragraphs on blank lines; single newlines become <br>. Basic HTML is allowed. */
export function paragraphs(text) {
  return String(text || '')
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => sanitizeHtml(p.replace(/\r?\n/g, '<br>')));
}

export const isInternal = (url) => typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/uploads');
