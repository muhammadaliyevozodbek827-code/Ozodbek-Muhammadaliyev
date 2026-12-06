import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AdminPanelView } from './components/AdminPanelView';
import { AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PendingApprovalView } from './components/PendingApprovalView';
import { StudentDashboardView } from './components/StudentDashboardView';
import { TeacherDashboardView } from './components/TeacherDashboardView';
import { auth } from './firebase';
import type { AuthMode, Profile, UserProgress } from './types';
import {
  ensureSuperAdminProfileIfMatched,
  fetchProfileByUid,
  fetchStudentDashboard,
  logoutUser,
  type StudentDashboardData,
} from './utils/api';
import { DEFAULT_PROGRESS, loadProgress, saveProgress } from './utils/storage';

type AppRoute =
  | '/login'
  | '/register'
  | '/pending'
  | '/admin-panel'
  | '/teacher-dashboard'
  | '/student-dashboard';

function normalizePath(pathname: string): AppRoute {
  if (pathname === '/register') return '/register';
  if (pathname === '/pending') return '/pending';
  if (pathname === '/admin-panel') return '/admin-panel';
  if (pathname === '/teacher-dashboard') return '/teacher-dashboard';
  if (pathname === '/student-dashboard') return '/student-dashboard';
  return '/login';
}

function getDefaultRouteForProfile(profile: Profile): AppRoute {
  if (profile.status === 'pending') return '/pending';
  if (profile.role === 'super_admin' || profile.is_admin) return '/admin-panel';
  if (profile.role === 'teacher') return '/teacher-dashboard';
  return '/student-dashboard';
}

function canAccessRoute(profile: Profile | null, route: AppRoute): boolean {
  if (!profile) {
    return route === '/login' || route === '/register';
  }
  if (profile.status === 'pending') {
    return route === '/pending';
  }
  if (route === '/admin-panel') {
    return profile.role === 'super_admin' || profile.is_admin;
  }
  if (route === '/teacher-dashboard') {
    return profile.role === 'teacher' || profile.role === 'super_admin' || profile.is_admin;
  }
  if (route === '/student-dashboard') {
    return profile.role === 'student';
  }
  return false;
}

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [refreshingPending, setRefreshingPending] = useState(false);

  const [route, setRoute] = useState<AppRoute>(() => normalizePath(window.location.pathname));

  const [progress, setProgress] = useState<UserProgress>(DEFAULT_PROGRESS);
  const [studentData, setStudentData] = useState<StudentDashboardData | null>(null);
  const [loadingStudentData, setLoadingStudentData] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    const stored = document.documentElement.dataset.theme;
    if (stored === 'dark') return true;
    if (stored === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [toastText, setToastText] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastText(message);
    setToastVisible(true);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  }, []);

  const navigateTo = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        if (active) {
          setProfile(null);
          setStudentData(null);
          setAuthLoading(false);
        }
        return;
      }
      try {
        const loaded = await ensureSuperAdminProfileIfMatched();
        if (active) {
          setProfile(loaded);
        }
      } catch {
        if (active) {
          setProfile(null);
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    function handlePopState() {
      setRoute(normalizePath(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!canAccessRoute(profile, route)) {
      const fallback = profile ? getDefaultRouteForProfile(profile) : '/login';
      navigateTo(fallback);
    }
  }, [authLoading, profile, route, navigateTo]);

  const profileId = profile?.id ?? null;
  const profileStatus = profile?.status ?? null;
  const profileRole = profile?.role ?? null;

  const refreshStudentData = useCallback(async () => {
    if (!profileId || profileStatus !== 'approved' || profileRole !== 'student') return;
    setLoadingStudentData(true);
    try {
      const data = await fetchStudentDashboard();
      setStudentData(data);
      setProfile((prev) =>
        prev &&
        prev.id === data.profile.id &&
        (prev.coins !== data.profile.coins ||
          prev.sat_access !== data.profile.sat_access ||
          prev.status !== data.profile.status)
          ? data.profile
          : prev,
      );
    } catch {
      // Ignore transient error if group not assigned yet
    } finally {
      setLoadingStudentData(false);
    }
  }, [profileId, profileStatus, profileRole]);

  useEffect(() => {
    if (!profileId) return;
    setProgress(loadProgress(profileId));
    void refreshStudentData();
  }, [profileId, refreshStudentData]);

  function handleToggleTheme() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.dataset.theme = nextDark ? 'dark' : 'light';
  }

  function handleAuthenticated(nextProfile: Profile) {
    setProfile(nextProfile);
    navigateTo(getDefaultRouteForProfile(nextProfile));
  }

  async function handleSignOut() {
    setProfile(null);
    setStudentData(null);
    navigateTo('/login');
    try {
      await logoutUser();
    } catch {
      // Ignore logout network error
    }
  }

  async function handleRefreshPending() {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    setRefreshingPending(true);
    try {
      const updated = await fetchProfileByUid(fbUser.uid);
      if (updated) {
        setProfile(updated);
        if (updated.status === 'approved') {
          showToast('Arizangiz tasdiqlandi!');
          navigateTo(getDefaultRouteForProfile(updated));
        } else {
          showToast('Arizangiz hali tasdiqlanmagan.');
        }
      } else {
        showToast('Ariza topilmadi.');
      }
    } catch {
      showToast('Holatni tekshirishda xatolik.');
    } finally {
      setRefreshingPending(false);
    }
  }

  const handleUpdateProgress = useCallback(
    (updater: (prev: UserProgress) => UserProgress) => {
      if (!profileId) return;
      setProgress((prev) => {
        const next = updater(prev);
        saveProgress(profileId, next);
        return next;
      });
    },
    [profileId],
  );

  let content: React.ReactNode = null;

  if (authLoading) {
    content = (
      <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--ink)] font-bold">
        Yuklanmoqda...
      </div>
    );
  } else if (!profile) {
    const authMode: AuthMode = route === '/register' ? 'register' : 'login';
    content = (
      <AuthView
        mode={authMode}
        onSwitchMode={(nextMode) => navigateTo(nextMode === 'register' ? '/register' : '/login')}
        onAuthenticated={handleAuthenticated}
        onToast={showToast}
      />
    );
  } else if (profile.status === 'pending' || route === '/pending') {
    content = (
      <PendingApprovalView
        profile={profile}
        onRefresh={handleRefreshPending}
        onSignOut={handleSignOut}
        refreshing={refreshingPending}
      />
    );
  } else if (route === '/admin-panel' && (profile.role === 'super_admin' || profile.is_admin)) {
    content = (
      <AdminPanelView
        profile={profile}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onSignOut={handleSignOut}
        onOpenTeacherView={() => navigateTo('/teacher-dashboard')}
        onToast={showToast}
      />
    );
  } else if (
    route === '/teacher-dashboard' &&
    profile.status === 'approved' &&
    (profile.role === 'teacher' || profile.role === 'super_admin' || profile.is_admin)
  ) {
    content = (
      <TeacherDashboardView
        profile={profile}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onSignOut={handleSignOut}
        onOpenAdminPanel={
          profile.role === 'super_admin' || profile.is_admin
            ? () => navigateTo('/admin-panel')
            : undefined
        }
        onToast={showToast}
      />
    );
  } else if (profile.status === 'approved' && profile.role === 'student') {
    content = (
      <StudentDashboardView
        profile={profile}
        studentData={studentData}
        loadingStudentData={loadingStudentData}
        onRefreshStudentData={refreshStudentData}
        progress={progress}
        onUpdateProgress={handleUpdateProgress}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onSignOut={handleSignOut}
        onToast={showToast}
      />
    );
  }

  return (
    <ErrorBoundary>
      {content}
      <div
        role="status"
        className={`fixed left-1/2 bottom-6 z-50 -translate-x-1/2 bg-[var(--ink)] text-[var(--bg)] px-4 py-2.5 rounded-[12px] font-semibold text-sm pointer-events-none transition-all duration-200 ${
          toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        {toastText}
      </div>
    </ErrorBoundary>
  );
}
