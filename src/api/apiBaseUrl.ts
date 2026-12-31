/**
 * Resolve the API base URL for the page the SPA is served from.
 *
 * Production builds are served over HTTPS behind nginx, which proxies `/api/`
 * to the backend (same origin). A build-time `VITE_API_URL` that still points
 * at a plain-HTTP origin (an old deploy secret) would make every XHR a
 * mixed-content request that the browser blocks, so over HTTPS an insecure
 * configured URL falls back to `${origin}/api`. Local development on
 * `http://localhost` keeps using the configured value (or the Nest dev port).
 */
export function resolveApiBaseUrl(
  configured: string | undefined,
  location: { protocol: string; origin: string },
): string {
  const raw = (configured ?? '').trim();
  if (location.protocol === 'https:') {
    if (!raw || raw.startsWith('http://')) return `${location.origin}/api`;
    return raw.replace(/\/+$/, '');
  }
  if (!raw) return 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}
