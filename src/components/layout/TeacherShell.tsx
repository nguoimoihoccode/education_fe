import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays, ChevronRight, ClipboardCheck, GraduationCap, LayoutDashboard,
  LogOut, Menu, Moon, Sun,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useSettingsStore } from '@/store/settings.store';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/shadcn';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/shadcn';

type NavItem = { to: string; label: string; icon: ReactNode; active: (pathname: string) => boolean };

const isRunPath = (pathname: string) => pathname === '/teaching/assessments' || pathname.startsWith('/teaching/assessments/');

const SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Lớp của tôi',
    items: [
      { to: '/teaching', label: 'Tổng quan lớp', icon: <LayoutDashboard aria-hidden="true" />, active: pathname => pathname === '/teaching' || pathname.startsWith('/teaching/classes') },
      { to: '/teaching/assessments', label: 'Chấm bài AI', icon: <ClipboardCheck aria-hidden="true" />, active: isRunPath },
      { to: '/teaching/timetable', label: 'Thời khoá biểu', icon: <CalendarDays aria-hidden="true" />, active: pathname => pathname === '/teaching/timetable' },
    ],
  },
  {
    title: 'Khác',
    items: [
      { to: '/dashboard-landing', label: 'Trang học tập', icon: <GraduationCap aria-hidden="true" />, active: pathname => pathname === '/dashboard-landing' },
    ],
  },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'GV';
  return parts.slice(-2).map(part => part[0]?.toUpperCase() ?? '').join('') || 'GV';
}

function useThemeToggle() {
  const updateSetting = useSettingsStore(state => state.updateSetting);
  const [isLight, setIsLight] = useState(() => typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light');
  const toggle = () => {
    const next = !isLight;
    setIsLight(next);
    updateSetting('theme', next ? 'light' : 'dark');
  };
  return { isLight, toggle };
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const user = useAuthStore(state => state.user);
  const logout = useAuthStore(state => state.logout);
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col gap-6 p-4 text-ui-fg">
      <Link to="/teaching/assessments" onClick={onNavigate} className="flex items-center gap-2.5 rounded-md px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50">
        <span className="grid size-9 place-items-center rounded-lg bg-ui-primary text-sm font-bold text-ui-primary-fg" aria-hidden="true">LA</span>
        <span className="flex min-w-0 flex-col leading-tight">
          <strong className="truncate text-sm font-semibold">LinguaAI</strong>
          <span className="text-xs text-ui-muted-fg">Không gian chấm bài</span>
        </span>
      </Link>

      <nav className="flex-1 space-y-5 overflow-y-auto" aria-label="Điều hướng chấm bài">
        {SECTIONS.map(section => (
          <div key={section.title} className="space-y-1">
            <p className="px-2 text-[0.68rem] font-semibold uppercase tracking-wider text-ui-muted-fg">{section.title}</p>
            <ul className="space-y-0.5">
              {section.items.map(item => {
                const active = item.active(pathname);
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50 [&_svg]:size-4 [&_svg]:shrink-0',
                        active ? 'bg-ui-primary/10 text-ui-primary' : 'text-ui-muted-fg hover:bg-ui-accent hover:text-ui-accent-fg',
                      )}
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="rounded-lg border border-ui-border bg-ui-bg p-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ui-secondary text-xs font-semibold text-ui-secondary-fg" aria-hidden="true">{initials(user?.displayName ?? '')}</span>
          <span className="flex min-w-0 flex-col leading-tight">
            <strong className="truncate text-sm">{user?.displayName || 'Giáo viên'}</strong>
            <span className="truncate text-xs text-ui-muted-fg">{user?.email || ''}</span>
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 w-full justify-start text-ui-muted-fg"
          onClick={() => { logout(); navigate('/login'); }}
        >
          <LogOut aria-hidden="true" />Đăng xuất
        </Button>
      </div>
    </div>
  );
}

function SectionCrumb() {
  const { pathname } = useLocation();
  const crumbs: { label: string; to?: string }[] = [{ label: 'Chấm bài AI', to: '/teaching/assessments' }];
  if (pathname.startsWith('/teaching/assessments/')) {
    const rest = pathname.slice('/teaching/assessments/'.length).split('/');
    if (rest[0]) crumbs.push({ label: 'Đợt chấm', to: `/teaching/assessments/${rest[0]}` });
    if (rest[1] === 'submissions' && rest[2]) crumbs.push({ label: 'Duyệt bài' });
  }
  return (
    <nav aria-label="Đường dẫn" className="flex min-w-0 items-center gap-1 text-sm text-ui-muted-fg">
      {crumbs.map((crumb, index) => (
        <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1">
          {index > 0 && <ChevronRight className="size-3.5 shrink-0 text-ui-muted-fg" aria-hidden="true" />}
          {crumb.to && index < crumbs.length - 1
            ? <Link to={crumb.to} className="truncate hover:text-ui-fg">{crumb.label}</Link>
            : <span className="truncate font-medium text-ui-fg">{crumb.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/**
 * Modern shell for the grading workspace (`/teaching/assessments*`).
 * Kept separate from the legacy `Layout` so the rest of the learning app keeps
 * its existing chrome while the teacher grading experience is fully redesigned.
 */
export function TeacherShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isLight, toggle } = useThemeToggle();

  return (
    <div className="min-h-screen bg-ui-bg text-ui-fg">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-ui-border bg-ui-card lg:block" aria-label="Thanh điều hướng">
        <SidebarBody />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 bg-ui-card p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Điều hướng chấm bài</SheetTitle>
            <SheetDescription>Chọn trang trong không gian chấm bài.</SheetDescription>
          </SheetHeader>
          <SidebarBody onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-ui-border bg-ui-bg px-3 sm:px-5 lg:px-8">
          <Button type="button" variant="ghost" size="icon-sm" className="lg:hidden" aria-label="Mở menu" onClick={() => setMobileOpen(true)}>
            <Menu aria-hidden="true" />
          </Button>
          <SectionCrumb />
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={isLight ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
              title={isLight ? 'Giao diện tối' : 'Giao diện sáng'}
              onClick={toggle}
            >
              {isLight ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
            </Button>
          </div>
        </header>
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default TeacherShell;
