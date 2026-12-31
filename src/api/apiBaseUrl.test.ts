import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from './apiBaseUrl';

const HTTPS_PROD = { protocol: 'https:', origin: 'https://education.nguoimoihoccode.io.vn' };
const HTTP_DEV = { protocol: 'http:', origin: 'http://localhost:5173' };

describe('resolveApiBaseUrl', () => {
  it('falls back to same-origin /api on HTTPS when the configured URL is plain http (mixed content)', () => {
    expect(resolveApiBaseUrl('http://nguoimoihoccode.io.vn', HTTPS_PROD)).toBe('https://education.nguoimoihoccode.io.vn/api');
    expect(resolveApiBaseUrl('http://localhost:3000', HTTPS_PROD)).toBe('https://education.nguoimoihoccode.io.vn/api');
  });

  it('falls back to same-origin /api on HTTPS when VITE_API_URL is empty', () => {
    expect(resolveApiBaseUrl('', HTTPS_PROD)).toBe('https://education.nguoimoihoccode.io.vn/api');
    expect(resolveApiBaseUrl(undefined, HTTPS_PROD)).toBe('https://education.nguoimoihoccode.io.vn/api');
    expect(resolveApiBaseUrl('   ', HTTPS_PROD)).toBe('https://education.nguoimoihoccode.io.vn/api');
  });

  it('keeps a secure absolute URL or a relative /api prefix on HTTPS', () => {
    expect(resolveApiBaseUrl('https://education.nguoimoihoccode.io.vn/api/', HTTPS_PROD)).toBe('https://education.nguoimoihoccode.io.vn/api');
    expect(resolveApiBaseUrl('/api', HTTPS_PROD)).toBe('/api');
  });

  it('keeps the configured URL (or the local dev port) on plain http', () => {
    expect(resolveApiBaseUrl('http://localhost:3000', HTTP_DEV)).toBe('http://localhost:3000');
    expect(resolveApiBaseUrl('', HTTP_DEV)).toBe('http://localhost:3000');
    expect(resolveApiBaseUrl('/api/', HTTP_DEV)).toBe('/api');
  });
});
