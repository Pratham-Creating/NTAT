const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const MEDIA_BASE = (import.meta.env.VITE_MEDIA_URL || '').replace(/\/+$/, '');

/**
 * Resolves product and shop image URLs across local dev, Cloud Run API, and Cloudflare R2 CDN.
 */
export function resolveMediaUrl(url, fallback = '/images/taps-hero.jpg') {
  const raw = typeof url === 'string' ? url.trim() : '';
  const target = raw || fallback;
  if (!target) return '';

  if (/^(https?:)?\/\//i.test(target) || target.startsWith('data:') || target.startsWith('blob:')) {
    return target;
  }

  if (target.startsWith('/uploads/')) {
    if (MEDIA_BASE) {
      return `${MEDIA_BASE}/${target.slice('/uploads/'.length)}`;
    }
    if (API_BASE) {
      return `${API_BASE}${target}`;
    }
  }

  return target;
}
