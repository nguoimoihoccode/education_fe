import type { User } from '../api/auth.api';

/**
 * Read the `roles` claim from an access-token JWT payload.
 *
 * The token is not verified here — the backend authorises every request; this
 * only lets role-gated UI keep working when an auth response omits
 * `user.roles` (BUG-QT-02). Any malformed token yields an empty list.
 */
export function rolesFromAccessToken(token: string | null | undefined): string[] {
  if (!token) return [];
  const segment = token.split('.')[1];
  if (!segment) return [];
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded)) as { roles?: unknown };
    if (!Array.isArray(payload?.roles)) return [];
    return payload.roles.filter((role): role is string => typeof role === 'string' && role.length > 0);
  } catch {
    return [];
  }
}

/**
 * Fill `user.roles` from the access token when the auth response/user payload
 * has none. Existing roles always win; returns the user unchanged when neither
 * source provides roles.
 */
export function withTokenRoles(
  user: User | null | undefined,
  accessToken: string | null | undefined,
): User | null {
  if (!user) return null;
  if (user.roles?.length) return user;
  const roles = rolesFromAccessToken(accessToken);
  return roles.length ? { ...user, roles } : user;
}
