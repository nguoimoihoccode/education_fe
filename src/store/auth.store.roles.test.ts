import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../api/auth.api';
import { useAuthStore } from './auth.store';

vi.mock('../api/auth.api', () => ({
  authApi: { login: vi.fn(), register: vi.fn() },
}));

const jwt = (roles: string[]) =>
  `header.${Buffer.from(JSON.stringify({ sub: 2, roles })).toString('base64url')}.sig`;

const userWithoutRoles = {
  id: '2',
  email: 'teacher.qa@stockvn.vn',
  displayName: 'Giáo viên QA',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('auth store roles fallback (BUG-QT-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false, isLoading: false, error: null });
  });

  it('fills user.roles from the access token on login when the response omits roles', async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      accessToken: jwt(['teacher', 'principal']),
      refreshToken: 'refresh',
      user: userWithoutRoles,
    });
    await useAuthStore.getState().login('teacher.qa@stockvn.vn', 'secret');
    expect(useAuthStore.getState().user?.roles).toEqual(['teacher', 'principal']);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('keeps roles returned by the API and fills missing roles on token refresh', async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      accessToken: jwt(['teacher']),
      refreshToken: 'refresh',
      user: { ...userWithoutRoles, roles: ['teacher'] },
    });
    await useAuthStore.getState().login('teacher.qa@stockvn.vn', 'secret');
    expect(useAuthStore.getState().user?.roles).toEqual(['teacher']);

    useAuthStore.getState().setTokens(jwt(['teacher', 'admin']), 'refresh-2', userWithoutRoles);
    expect(useAuthStore.getState().user?.roles).toEqual(['teacher', 'admin']);
    useAuthStore.getState().setTokens(jwt(['admin']), 'refresh-3', { ...userWithoutRoles, roles: ['principal'] });
    expect(useAuthStore.getState().user?.roles).toEqual(['principal']);
  });
});
