import { describe, expect, it } from 'vitest';
import { rolesFromAccessToken, withTokenRoles } from './jwtRoles';
import type { User } from '../api/auth.api';

const token = (payload: unknown) =>
  `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;

const baseUser: User = {
  id: '2',
  email: 'teacher.qa@stockvn.vn',
  displayName: 'Giáo viên QA',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('rolesFromAccessToken', () => {
  it('reads the roles claim from a base64url JWT payload', () => {
    expect(rolesFromAccessToken(token({ sub: 2, roles: ['teacher', 'principal'] }))).toEqual(['teacher', 'principal']);
  });

  it('returns an empty list for missing, malformed or role-less tokens', () => {
    expect(rolesFromAccessToken(null)).toEqual([]);
    expect(rolesFromAccessToken('')).toEqual([]);
    expect(rolesFromAccessToken('not-a-jwt')).toEqual([]);
    expect(rolesFromAccessToken('h.%%%invalid%%%.s')).toEqual([]);
    expect(rolesFromAccessToken(token({ sub: 2 }))).toEqual([]);
    expect(rolesFromAccessToken(token({ roles: 'teacher' }))).toEqual([]);
    expect(rolesFromAccessToken(token({ roles: ['teacher', 7, ''] }))).toEqual(['teacher']);
  });
});

describe('withTokenRoles', () => {
  it('fills user.roles from the token when the user payload has none', () => {
    const user = withTokenRoles(baseUser, token({ roles: ['teacher', 'admin'] }));
    expect(user?.roles).toEqual(['teacher', 'admin']);
    expect(user?.email).toBe(baseUser.email);
  });

  it('keeps existing user.roles and prefers them over the token', () => {
    const user = withTokenRoles({ ...baseUser, roles: ['student'] }, token({ roles: ['teacher'] }));
    expect(user?.roles).toEqual(['student']);
  });

  it('returns null for a null user and leaves the user without roles when the token has none', () => {
    expect(withTokenRoles(null, token({ roles: ['teacher'] }))).toBeNull();
    expect(withTokenRoles(baseUser, token({}))).toEqual(baseUser);
  });
});
