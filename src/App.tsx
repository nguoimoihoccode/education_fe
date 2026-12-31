import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { Layout } from '@/components/layout';
import { TeacherShell } from '@/components/layout/TeacherShell';
import { ProtectedRoute } from '@/components/auth';
import { queryClient } from '@/config';
import type { User } from '@/api/auth.api';
import { useAuthStore } from '@/store/auth.store';
import { SCHOOL_WRITE_ROLES } from '@/hooks/useCanWriteSchool';
import { shouldEnableQuizOfflineAuth } from '@/store/quizOfflineAuth';
import { useSettingsStore } from '@/store/settings.store';
import { useEffect, lazy, Suspense } from 'react';

// ============================================
// Lazy-loaded route components
// Mỗi page sẽ được tách thành chunk riêng,
// chỉ tải khi user navigate đến route đó
// ============================================

// Auth pages (nhỏ, load nhanh)
const Login = lazy(() => import('@/pages/Login').then(m => ({ default: m.Login })));
const Register = lazy(() => import('@/pages/Register').then(m => ({ default: m.Register })));
const GoogleCallback = lazy(() => import('@/pages/GoogleCallback').then(m => ({ default: m.GoogleCallback })));

// Landing pages
const LandingPageNew = lazy(() => import('@/pages/landing/LandingPageNew'));
const DashboardLanding = lazy(() => import('@/pages/DashboardLanding'));

// Education core
const Education = lazy(() => import('@/pages/Education'));
const Today = lazy(() => import('@/pages/Today'));
const LearningCoach = lazy(() => import('@/pages/LearningCoach'));
const CourseDetail = lazy(() => import('@/pages/CourseDetail'));
const LessonView = lazy(() => import('@/pages/LessonView'));

// Flashcards
const FlashcardDecks = lazy(() => import('@/pages/FlashcardDecks'));
const FlashcardReview = lazy(() => import('@/pages/FlashcardReview'));
const FlashcardStatsPage = lazy(() => import('@/pages/FlashcardStatsPage'));
const DocumentImportPage = lazy(() => import('@/pages/DocumentImport'));

// Quiz
const QuizListPage = lazy(() => import('@/pages/quiz/QuizListPage'));
const QuizDetailPage = lazy(() => import('@/pages/quiz/QuizDetailPage'));
const QuizSessionPage = lazy(() => import('@/pages/quiz/QuizSessionPage'));
const QuizResultPage = lazy(() => import('@/pages/quiz/QuizResultPage'));
const QuizStatsPage = lazy(() => import('@/pages/quiz/QuizStatsPage'));

// Social & Community
const UserProfile = lazy(() => import('@/pages/UserProfile'));
const AiTutor = lazy(() => import('@/pages/AiTutor'));
const ScholarProfile = lazy(() => import('@/pages/ScholarProfile'));

// Settings & Misc
const PremiumUpgrade = lazy(() => import('@/pages/PremiumUpgrade'));
const AdvancedSettings = lazy(() => import('@/pages/AdvancedSettings'));
const SessionManagement = lazy(() => import('@/pages/SessionManagement'));
const AdminSessions = lazy(() => import('@/pages/AdminSessions'));
const AdminCosts = lazy(() => import('@/pages/admin/AdminCosts'));
const AdminAssessmentPilot = lazy(() => import('@/pages/admin/AdminAssessmentPilot'));
const PrincipalAssessmentCosts = lazy(() => import('@/pages/principal/AssessmentCostsPage'));

// School administration (principal area — Phase 1)
const PrincipalDashboard = lazy(() => import('@/pages/principal/PrincipalDashboard'));
const SubjectsPage = lazy(() => import('@/pages/principal/SubjectsPage'));
const ClassesPage = lazy(() => import('@/pages/principal/ClassesPage'));
const TeachersPage = lazy(() => import('@/pages/principal/TeachersPage'));
// Teaching hub + parent portal (Phase 2)
const TeacherClassesPage = lazy(() => import('@/pages/teacher/TeacherClassesPage'));
const TeacherClassDetailPage = lazy(() => import('@/pages/teacher/TeacherClassDetailPage'));
const ParentChildrenPage = lazy(() => import('@/pages/parent/ParentChildrenPage'));
const ParentChildPage = lazy(() => import('@/pages/parent/ParentChildPage'));
// Timetable + attendance (Phase 3)
const TimetablePage = lazy(() => import('@/pages/principal/TimetablePage'));
const MyTimetablePage = lazy(() => import('@/pages/teacher/MyTimetablePage'));
const ClassAttendancePage = lazy(() => import('@/pages/teacher/ClassAttendancePage'));
const MySchoolPage = lazy(() => import('@/pages/student/MySchoolPage'));
const AssessmentsPage = lazy(() => import('@/pages/teacher/AssessmentsPage'));
const AssessmentRunPage = lazy(() => import('@/pages/teacher/AssessmentRunPage'));
const AssessmentSubmissionPage = lazy(() => import('@/pages/teacher/AssessmentSubmissionPage'));
const GradebookPage = lazy(() => import('@/pages/teacher/GradebookPage'));
const HomeworkPage = lazy(() => import('@/pages/teacher/HomeworkPage'));
const Onboarding = lazy(() => import('@/pages/Onboarding'));
const DataExportLogs = lazy(() => import('@/pages/DataExportLogs'));
const ComingSoon = lazy(() => import('@/pages/ComingSoon'));
const Unauthorized = lazy(() => import('@/pages/Unauthorized'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

// ============================================
// Loading Fallback
// ============================================
function PageLoader() {
  return (
    <div className="min-h-[72vh] px-4 py-8 sm:px-6" role="status" aria-live="polite">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 rounded-[2rem] p-5 backdrop-blur-xl sm:p-8" style={{ background: 'var(--app-glass-bg)', border: '1px solid var(--app-border)', boxShadow: 'var(--app-glass-shadow)' }}>
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-violet-500 shadow-lg shadow-emerald-500/20" />
          <div className="min-w-0 flex-1">
            <div className="h-4 w-28 rounded-full" style={{ background: 'var(--app-border-strong)' }} />
            <div className="mt-3 h-3 w-44 max-w-full rounded-full" style={{ background: 'var(--app-border)' }} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-28 rounded-3xl" style={{ background: 'var(--app-surface)' }} />
          <div className="h-28 rounded-3xl" style={{ background: 'var(--app-surface)' }} />
          <div className="h-28 rounded-3xl" style={{ background: 'var(--app-surface)' }} />
        </div>
        <div className="space-y-3 rounded-3xl p-4" style={{ background: 'var(--app-surface)', border: '1px solid var(--app-border)' }}>
          <div className="h-3 w-5/6 rounded-full" style={{ background: 'var(--app-border)' }} />
          <div className="h-3 w-3/5 rounded-full" style={{ background: 'var(--app-border)' }} />
          <div className="h-3 w-4/5 rounded-full" style={{ background: 'var(--app-border)' }} />
        </div>
        <span className="sr-only">Đang tải nội dung...</span>
      </div>
    </div>
  );
}

// ============================================
// Settings Effect (theme, accent, font size)
// ============================================
function SettingsEffect() {
  const { theme, accentColor, fontSize, reducedMotion, compactMode, highContrast } = useSettingsStore();

  useEffect(() => {
    const root = document.documentElement;

    // Handle Theme
    // 'system' is resolved here rather than in CSS so the `data-theme`
    // attribute stays the single source of truth: the media query only decides
    // which value 'system' resolves to, and the two explicit options stay
    // immune to an OS change. Before this, 'system' fell through to
    // removeAttribute and was indistinguishable from 'dark'.
    const prefersLight = window.matchMedia('(prefers-color-scheme: light)');
    const applyTheme = () => {
      const resolved = theme === 'system' ? (prefersLight.matches ? 'light' : 'dark') : theme;
      if (resolved === 'light') {
        root.setAttribute('data-theme', 'light');
      } else {
        root.removeAttribute('data-theme');
      }
    };
    applyTheme();

    // Handle High Contrast
    if (highContrast) {
      root.setAttribute('data-high-contrast', 'true');
    } else {
      root.removeAttribute('data-high-contrast');
    }

    // Handle Font Size
    root.setAttribute('data-font-size', fontSize);

    // Handle Reduced Motion
    if (reducedMotion) {
      root.setAttribute('data-reduced-motion', 'true');
    } else {
      root.removeAttribute('data-reduced-motion');
    }

    // Handle Compact Mode
    if (compactMode) {
      root.setAttribute('data-compact', 'true');
    } else {
      root.removeAttribute('data-compact');
    }

    // Handle Accent Color Mapping (Tailwind RGB format)
    const palettes: Record<string, Record<string, string>> = {
      violet: {
        '50': '245 243 255', '100': '237 233 254', '200': '221 214 254', '300': '196 181 253',
        '400': '167 139 250', '500': '139 92 246', '600': '124 58 237', '700': '109 40 217',
        '800': '91 33 182', '900': '76 29 149', '950': '46 16 101'
      },
      emerald: {
        '50': '236 253 245', '100': '209 250 229', '200': '167 243 208', '300': '110 231 183',
        '400': '52 211 153', '500': '16 185 129', '600': '5 150 105', '700': '4 120 87',
        '800': '6 95 70', '900': '6 78 59', '950': '2 44 34'
      },
      amber: {
        '50': '255 251 235', '100': '254 243 199', '200': '253 230 138', '300': '252 211 77',
        '400': '251 191 36', '500': '245 158 11', '600': '217 119 6', '700': '180 83 9',
        '800': '146 64 14', '900': '120 53 15', '950': '69 26 3'
      },
      fuchsia: {
        '50': '253 244 255', '100': '250 232 255', '200': '245 208 254', '300': '240 171 252',
        '400': '232 121 249', '500': '217 70 239', '600': '192 38 211', '700': '162 28 175',
        '800': '134 25 143', '900': '112 26 117', '950': '74 4 78'
      },
      rose: {
        '50': '255 241 242', '100': '255 228 230', '200': '254 205 211', '300': '253 164 175',
        '400': '251 113 133', '500': '244 63 94', '600': '225 29 72', '700': '190 18 60',
        '800': '159 18 57', '900': '136 19 55', '950': '76 5 25'
      },
      blue: {
        '50': '239 246 255', '100': '219 234 254', '200': '191 219 254', '300': '147 197 253',
        '400': '96 165 250', '500': '59 130 246', '600': '37 99 235', '700': '29 78 216',
        '800': '30 64 175', '900': '30 58 138', '950': '23 37 84'
      }
    };

    const activePalette = palettes[accentColor] || palettes.violet;
    Object.entries(activePalette).forEach(([shade, rgbString]) => {
      root.style.setProperty(`--color-accent-${shade}`, rgbString);
    });

    // Follow the OS live, but only while 'system' is selected -- an explicit
    // dark/light choice must not be overridden when the OS flips.
    if (theme === 'system') {
      prefersLight.addEventListener('change', applyTheme);
      return () => prefersLight.removeEventListener('change', applyTheme);
    }
  }, [theme, accentColor, fontSize, reducedMotion, compactMode, highContrast]);

  return null;
}

function QuizOfflineAuthBootstrap() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const setTokens = useAuthStore((state) => state.setTokens);

  useEffect(() => {
    const enabled = import.meta.env.VITE_QUIZ_OFFLINE_MODE === 'true';

    if (shouldEnableQuizOfflineAuth(enabled, isAuthenticated)) {
      const mockUser: User = {
        id: 'offline-user',
        email: 'offline@quiz.local',
        displayName: 'Offline Learner',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setTokens('offline-access-token', 'offline-refresh-token', mockUser);
    }
  }, [isAuthenticated, setTokens]);

  return null;
}

// ============================================
// App Component
// ============================================
function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsEffect />
      <QuizOfflineAuthBootstrap />
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              duration: 3000,
              iconTheme: {
                primary: '#10b981',
                secondary: '#fff',
              },
            },
            error: {
              duration: 4000,
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route element={<LayoutShell />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ComingSoon />} />
              <Route path="/auth/callback" element={<GoogleCallback />} />
              <Route
                path="/today"
                element={
                  <ProtectedRoute>
                    <Today />
                  </ProtectedRoute>
                }
              />
              <Route path="/education" element={<Education />} />
              <Route
                path="/learning-coach"
                element={
                  <ProtectedRoute>
                    <LearningCoach />
                  </ProtectedRoute>
                }
              />
              <Route path="/education/courses/:id" element={<CourseDetail />} />
              <Route
                path="/education/lessons/:id"
                element={
                  <ProtectedRoute>
                    <LessonView />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/flashcards"
                element={
                  <ProtectedRoute>
                    <FlashcardDecks />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/flashcards/decks"
                element={
                  <ProtectedRoute>
                    <FlashcardDecks />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/flashcards/review"
                element={
                  <ProtectedRoute>
                    <FlashcardReview />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/flashcards/stats"
                element={
                  <ProtectedRoute>
                    <FlashcardStatsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/flashcards/document-import"
                element={
                  <ProtectedRoute>
                    <DocumentImportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/quiz"
                element={
                  <ProtectedRoute>
                    <QuizListPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/quiz/stats"
                element={
                  <ProtectedRoute>
                    <QuizStatsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/quiz/history"
                element={
                  <ProtectedRoute>
                    <QuizStatsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/quiz/:quizId/session"
                element={
                  <ProtectedRoute>
                    <QuizSessionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/quiz/session/:sessionId/result"
                element={
                  <ProtectedRoute>
                    <QuizResultPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/quiz/:id"
                element={
                  <ProtectedRoute>
                    <QuizDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <UserProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai-tutor"
                element={
                  <ProtectedRoute>
                    <AiTutor />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/premium"
                element={
                  <ProtectedRoute>
                    <PremiumUpgrade />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <AdvancedSettings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings/sessions"
                element={
                  <ProtectedRoute>
                    <SessionManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/costs"
                element={
                  <ProtectedRoute roles={['admin', 'education_admin']}>
                    <AdminCosts />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/assessment-pilot"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <AdminAssessmentPilot />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/principal/assessment-costs"
                element={
                  <ProtectedRoute roles={['principal', 'admin']}>
                    <PrincipalAssessmentCosts />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/sessions"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <AdminSessions />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/principal"
                element={
                  <ProtectedRoute roles={['principal', 'admin']}>
                    <PrincipalDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/principal/subjects"
                element={
                  <ProtectedRoute roles={['principal', 'admin']}>
                    <SubjectsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/principal/classes"
                element={
                  <ProtectedRoute roles={['principal', 'admin']}>
                    <ClassesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/principal/teachers"
                element={
                  <ProtectedRoute roles={['principal', 'admin']}>
                    <TeachersPage />
                  </ProtectedRoute>
                }
              />
              {/* Timetable builder — Phase 3 (only principal/admin writes slots). */}
              <Route
                path="/principal/timetable"
                element={
                  <ProtectedRoute roles={['principal', 'admin']}>
                    <TimetablePage />
                  </ProtectedRoute>
                }
              />
              {/* Teaching hub (GVCN) — Phase 2. Open to any signed-in user: the
                  pages scope to "my classes" and the server confines every
                  read per class, so a non-GVCN gets an empty notice. */}
              <Route
                path="/teaching"
                element={
                  <ProtectedRoute>
                    <TeacherClassesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teaching/classes/:id"
                element={
                  <ProtectedRoute>
                    <TeacherClassDetailPage />
                  </ProtectedRoute>
                }
              />
              {/* My weekly grid + quick attendance — Phase 3. */}
              <Route
                path="/teaching/timetable"
                element={
                  <ProtectedRoute>
                    <MyTimetablePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teaching/classes/:id/attendance"
                element={
                  <ProtectedRoute>
                    <ClassAttendancePage />
                  </ProtectedRoute>
                }
              />
              {/* Sổ điểm + giao BTVN theo lớp — Phase 4. */}
              <Route
                path="/teaching/classes/:id/grades"
                element={
                  <ProtectedRoute>
                    <GradebookPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teaching/classes/:id/homework"
                element={
                  <ProtectedRoute>
                    <HomeworkPage />
                  </ProtectedRoute>
                }
              />
              {/* Parent portal — plain ProtectedRoute: a fresh account claiming
                  an invite code does not have the `parent` role yet. */}
              <Route
                path="/parent"
                element={
                  <ProtectedRoute>
                    <ParentChildrenPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/parent/children/:studentId"
                element={
                  <ProtectedRoute>
                    <ParentChildPage />
                  </ProtectedRoute>
                }
              />
              {/* Student: own timetable + attendance summary — Phase 3. */}
              <Route
                path="/me/school"
                element={
                  <ProtectedRoute>
                    <MySchoolPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/data-logs"
                element={
                  <ProtectedRoute>
                    <DataExportLogs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute>
                    <Onboarding />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/scholar/:username"
                element={<ScholarProfile />}
              />
              <Route
                path="/coming-soon"
                element={<ComingSoon />}
              />
              <Route path="/dashboard-landing" element={<DashboardLanding />} />
              <Route path="/unauthorized" element={<Unauthorized />} />
              <Route path="/" element={<LandingPageNew />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Grading workspace: its own modern shell (sidebar + header),
                outside the legacy Layout. Paths are unchanged. */}
            <Route
              element={
                <ProtectedRoute roles={SCHOOL_WRITE_ROLES}>
                  <TeacherShell />
                </ProtectedRoute>
              }
            >
              <Route path="/teaching/assessments" element={<AssessmentsPage />} />
              <Route path="/teaching/assessments/:assessmentId" element={<AssessmentRunPage />} />
              <Route path="/teaching/assessments/:assessmentId/submissions/:submissionId" element={<AssessmentSubmissionPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

/** Legacy app shell for every route that is not part of the grading workspace. */
function LayoutShell() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export default App;
