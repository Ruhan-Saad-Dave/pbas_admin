/**
 * Safer Analytics Portal handoff using a URL hash fragment (`#token=...`).
 * Hash fragments are never transmitted in HTTP requests, so tokens never leak
 * into Nginx/proxy access logs or Referer headers.
 */

export function buildAnalyticsHandoffUrl() {
  const configured =
    (typeof window !== 'undefined' && window.APP_CONFIG && window.APP_CONFIG.VITE_ANALYTICS_URL) ||
    import.meta.env.VITE_ANALYTICS_URL ||
    '';
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const base = (configured || (isLocal ? 'http://localhost:8080/Analytics' : '/Analytics')).replace(/\/+$/, '');
  const token = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : '';
  if (!token) return base;
  return `${base}#token=${encodeURIComponent(token)}`;
}

export function openAnalyticsPortal() {
  const url = buildAnalyticsHandoffUrl();
  window.open(url, '_blank', 'noopener,noreferrer');
}
