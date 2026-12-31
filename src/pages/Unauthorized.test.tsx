import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import Unauthorized from './Unauthorized';

describe('Unauthorized page (BUG-QT-S2)', () => {
  afterEach(() => cleanup());

  it('explains the access denial in Vietnamese and links home', () => {
    render(
      <MemoryRouter initialEntries={['/unauthorized']}>
        <Unauthorized />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Bạn không có quyền truy cập trang này/i)).toBeTruthy();
    const home = screen.getByRole('link', { name: /Về trang chủ/i });
    expect(home.getAttribute('href')).toBe('/');
    expect(screen.getByRole('button', { name: /Quay lại/i })).toBeTruthy();
    expect(screen.queryByText(/Something Amazing|UNDER CONSTRUCTION/i)).toBeNull();
  });
});
