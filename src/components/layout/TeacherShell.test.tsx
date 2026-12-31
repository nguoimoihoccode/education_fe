import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TeacherShell } from './TeacherShell';
import { useAuthStore } from '@/store/auth.store';
import { useSettingsStore } from '@/store/settings.store';

function renderShell() {
  return render(
    <MemoryRouter initialEntries={['/teaching/assessments']}>
      <Routes>
        <Route element={<TeacherShell />}>
          <Route path="/teaching/assessments" element={<div>Nội dung chấm bài</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-theme');
  useAuthStore.setState({ user: null, isAuthenticated: false, accessToken: null });
});

describe('TeacherShell', () => {
  it('shows the grading navigation, the active item and the outlet content', () => {
    renderShell();
    expect(screen.getByText('Nội dung chấm bài')).toBeInTheDocument();
    const active = screen.getByRole('link', { name: 'Chấm bài AI' });
    expect(active).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Tổng quan lớp' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Đường dẫn' })).toBeInTheDocument();
  });

  it('opens the mobile menu sheet and shows the signed-in teacher', async () => {
    useAuthStore.setState({
      user: { id: '7', email: 'gv@truong.edu.vn', displayName: 'Cô Lan', roles: ['teacher'], createdAt: '', updatedAt: '' },
      isAuthenticated: true,
      accessToken: 'token',
    });
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText('Cô Lan').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Đăng xuất' }).length).toBeGreaterThan(0);
  });

  it('toggles between light and dark theme', () => {
    useSettingsStore.setState({ theme: 'dark' });
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'Chuyển sang giao diện sáng' }));
    expect(useSettingsStore.getState().theme).toBe('light');
    fireEvent.click(screen.getByRole('button', { name: 'Chuyển sang giao diện tối' }));
    expect(useSettingsStore.getState().theme).toBe('dark');
  });
});
