import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '@/store/auth.store';
import { ProtectedRoute } from './ProtectedRoute';

const renderProtectedRoute = (roles?: string[]) =>
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={roles}>
              <div>Admin content</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login page</div>} />
        <Route path="/unauthorized" element={<div>Unauthorized page</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe('ProtectedRoute', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    useAuthStore.setState({
      accessToken: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  });

  it('redirects unauthenticated users to login', () => {
    renderProtectedRoute();

    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Admin content')).not.toBeInTheDocument();
  });

  it('renders authenticated users when no roles are required', () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'access-token' });

    renderProtectedRoute();

    expect(screen.getByText('Admin content')).toBeInTheDocument();
  });

  it('renders authenticated users with a matching role', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      accessToken: 'access-token',
      user: { roles: ['admin'] } as never,
    });

    renderProtectedRoute(['admin']);

    expect(screen.getByText('Admin content')).toBeInTheDocument();
  });

  it('redirects authenticated users without a required role', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      accessToken: 'access-token',
      user: { roles: ['student'] } as never,
    });

    renderProtectedRoute(['admin']);

    expect(screen.getByText('Unauthorized page')).toBeInTheDocument();
    expect(screen.queryByText('Admin content')).not.toBeInTheDocument();
  });

  it('falls back to the roles claim in the access token when user.roles is missing (BUG-QT-02)', () => {
    const jwt = `header.${Buffer.from(JSON.stringify({ sub: 2, roles: ['teacher'] })).toString('base64url')}.sig`;
    useAuthStore.setState({
      isAuthenticated: true,
      accessToken: jwt,
      user: { id: '2', email: 'teacher.qa@stockvn.vn', displayName: 'Giáo viên QA' } as never,
    });

    renderProtectedRoute(['teacher', 'principal', 'admin']);

    expect(screen.getByText('Admin content')).toBeInTheDocument();
  });

  it('still redirects when neither user.roles nor the token carries a required role', () => {
    const jwt = `header.${Buffer.from(JSON.stringify({ sub: 3, roles: ['student'] })).toString('base64url')}.sig`;
    useAuthStore.setState({
      isAuthenticated: true,
      accessToken: jwt,
      user: { id: '3', email: 'student.qa@stockvn.vn', displayName: 'Học sinh QA' } as never,
    });

    renderProtectedRoute(['teacher']);

    expect(screen.getByText('Unauthorized page')).toBeInTheDocument();
  });
});
