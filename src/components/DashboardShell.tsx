import { useState, type ReactNode } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  ChevronRight,
  ClipboardCheck,
  Coins,
  FileText,
  GraduationCap,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Route,
  Search,
  Settings,
  ShoppingBag,
  Sun,
  Timer,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { SCHOOL_EVENTS } from '../utils/satBank';
import type { ApexUser, NavPage, UserProgress } from '../types';
import { getUserInitials } from '../utils/storage';
import { ApexLogo } from './ApexLogo';

interface DashboardShellProps {
  user: ApexUser;
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  onSignOut: () => void;
  progress: UserProgress;
  profileCoins?: number;
  isDark: boolean;
  onToggleTheme: () => void;
  children: ReactNode;
}

interface NavItemConfig {
  id: NavPage;
  label: string;
  icon: typeof LayoutGrid;
  isNew?: boolean;
  hasArrow?: boolean;
}

const LEARN_CHILDREN: NavItemConfig[] = [
  { id: 'roadmap', label: 'Roadmap', icon: Route, isNew: true },
  { id: 'classroom', label: 'Classroom', icon: Users },
  { id: 'assessment', label: 'Assessment', icon: ClipboardCheck },
  { id: 'vocabulary', label: 'Vocabulary', icon: BookOpen },
];

const SECONDARY_ITEMS: NavItemConfig[] = [
  { id: 'simulation', label: 'Simulation', icon: Timer, hasArrow: true },
  { id: 'midterm', label: 'Midterm', icon: FileText },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy, isNew: true },
  { id: 'shop', label: 'Shop', icon: ShoppingBag, isNew: true },
  { id: 'services', label: 'Services', icon: Settings, isNew: true },
];

export function DashboardShell({
  user,
  activePage,
  onSelectPage,
  onSignOut,
  progress,
  profileCoins = 0,
  isDark,
  onToggleTheme,
  children,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [learnOpen, setLearnOpen] = useState(true);
  const [menuFilter, setMenuFilter] = useState('');
  const [eventsOpen, setEventsOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const initials = getUserInitials(user.name);
  const q = menuFilter.trim().toLowerCase();

  const showDashboard = !q || 'dashboard'.includes(q);
  const visibleLearnChildren = LEARN_CHILDREN.filter(
    (item) => !q || item.label.toLowerCase().includes(q) || 'learn'.includes(q),
  );
  const showLearnGroup = !q || 'learn'.includes(q) || visibleLearnChildren.length > 0;
  const visibleSecondary = SECONDARY_ITEMS.filter(
    (item) => !q || item.label.toLowerCase().includes(q),
  );

  function selectNav(page: NavPage) {
    onSelectPage(page);
    setSidebarOpen(false);
  }

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-[270px_1fr] bg-[var(--bg)] text-[var(--ink)]">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/45 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`bg-[var(--surface)] border-r border-[var(--line)] fixed md:sticky top-0 bottom-0 left-0 w-[280px] md:w-auto h-screen flex flex-col py-4 px-3.5 z-30 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-[105%] md:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between px-1.5 pb-4">
          <ApexLogo size="sm" />
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden w-9 h-9 rounded-[10px] grid place-items-center hover:bg-[var(--tint)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Filter menu"
            placeholder="Filter menu…"
            value={menuFilter}
            onChange={(e) => setMenuFilter(e.target.value)}
            className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] py-2.5 pl-9 pr-3 text-sm"
          />
        </div>

        <nav className="flex-1 overflow-auto grid gap-1.5 content-start">
          {showDashboard && (
            <button
              type="button"
              onClick={() => selectNav('dashboard')}
              className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold transition whitespace-nowrap ${
                activePage === 'dashboard'
                  ? 'bg-[var(--brand)] text-[var(--on)]'
                  : 'hover:bg-[var(--tint)]'
              }`}
            >
              <span
                className={`w-[38px] h-[38px] rounded-[11px] grid place-items-center shrink-0 ${
                  activePage === 'dashboard' ? 'bg-transparent' : 'bg-[var(--bg)]'
                }`}
              >
                <LayoutGrid className="w-5 h-5" />
              </span>
              <span>Dashboard</span>
            </button>
          )}

          {showLearnGroup && (
            <>
              <button
                type="button"
                onClick={() => setLearnOpen((o) => !o)}
                className="flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold hover:bg-[var(--tint)] transition whitespace-nowrap"
              >
                <span className="w-[38px] h-[38px] rounded-[11px] bg-[var(--bg)] grid place-items-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <span>Learn</span>
                <ChevronRight
                  className={`w-4 h-4 ml-auto transition-transform duration-200 ${
                    learnOpen || q ? 'rotate-90' : ''
                  }`}
                />
              </button>

              {(learnOpen || Boolean(q)) && (
                <div className="grid gap-1 pl-3.5">
                  {visibleLearnChildren.map((child) => {
                    const Icon = child.icon;
                    const active = activePage === child.id;
                    return (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => selectNav(child.id)}
                        className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2 px-3 font-semibold transition whitespace-nowrap ${
                          active
                            ? 'bg-[var(--brand)] text-[var(--on)]'
                            : 'hover:bg-[var(--tint)]'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-[10px] grid place-items-center shrink-0 ${
                            active ? 'bg-transparent' : 'bg-[var(--bg)]'
                          }`}
                        >
                          <Icon className="w-[18px] h-[18px]" />
                        </span>
                        <span>{child.label}</span>
                        {child.isNew && (
                          <span className="ml-auto text-[11px] font-bold text-[#0a8f5b] bg-[#dff6ec] rounded-md px-2 py-0.5">
                            NEW
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {visibleSecondary.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectNav(item.id)}
                className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold transition whitespace-nowrap ${
                  active ? 'bg-[var(--brand)] text-[var(--on)]' : 'hover:bg-[var(--tint)]'
                }`}
              >
                <span
                  className={`w-[38px] h-[38px] rounded-[11px] grid place-items-center shrink-0 ${
                    active ? 'bg-transparent' : 'bg-[var(--bg)]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span>{item.label}</span>
                {item.isNew && (
                  <span className="ml-auto text-[11px] font-bold text-[#0a8f5b] bg-[#dff6ec] rounded-md px-2 py-0.5">
                    NEW
                  </span>
                )}
                {item.hasArrow && <ChevronRight className="w-4 h-4 ml-auto" />}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onSignOut}
          className="flex items-center gap-3 border-t border-[var(--line)] pt-4 pb-1.5 px-3 font-semibold w-full text-left hover:text-[var(--brand)] transition"
        >
          <LogOut className="w-5 h-5" />
          <span>Sign out</span>
        </button>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 pb-10">
        {/* Top Bar */}
        <header className="relative flex items-center gap-3 px-3.5 sm:px-6 py-3.5 bg-[var(--surface)] border-b border-[var(--line)]">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setSidebarOpen(true)}
            className="md:hidden p-2 rounded-[10px] hover:bg-[var(--tint)]"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative flex-1 max-w-[460px]">
            <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search pages"
              placeholder="Search pages…"
              value={menuFilter}
              onChange={(e) => setMenuFilter(e.target.value)}
              className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] py-2.5 pl-9 pr-3 text-sm"
            />
          </div>

          <div className="flex-1 hidden sm:block" />

          <button
            type="button"
            onClick={() => {
              setEventsOpen((v) => !v);
              setNotificationsOpen(false);
            }}
            className="hidden md:flex items-center gap-2 bg-[var(--surface)] border border-[var(--line)] rounded-[12px] py-2 px-3 font-bold text-sm hover:bg-[var(--tint)] transition whitespace-nowrap shrink-0"
          >
            <Calendar className="w-4 h-4" />
            <span>Events</span>
          </button>

          <button
            type="button"
            title="Points"
            onClick={() => selectNav('shop')}
            className="flex items-center gap-2 bg-[var(--surface)] border border-[var(--line)] rounded-[12px] py-2 px-3 font-bold text-sm tabular-nums hover:bg-[var(--tint)] transition whitespace-nowrap shrink-0"
          >
            <Coins className="w-4 h-4 text-[var(--brand)]" />
            <span>{progress.points + profileCoins}</span>
          </button>

          <button
            type="button"
            aria-label="Notifications"
            onClick={() => {
              setNotificationsOpen((v) => !v);
              setEventsOpen(false);
            }}
            className="p-2 rounded-[12px] hover:bg-[var(--tint)] transition shrink-0"
          >
            <Bell className="w-5 h-5" />
          </button>

          <button
            type="button"
            aria-label="Switch theme"
            onClick={onToggleTheme}
            className="p-2 rounded-[12px] hover:bg-[var(--tint)] transition shrink-0"
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            type="button"
            aria-label="Your profile"
            onClick={() => selectNav('dashboard')}
            className="w-10 h-10 rounded-full bg-[var(--tint)] text-[var(--brand)] font-extrabold grid place-items-center shrink-0 text-sm"
          >
            {initials}
          </button>

          {/* Events Popover */}
          {eventsOpen && (
            <div className="absolute right-4 sm:right-24 top-16 z-40 w-[320px] sm:w-[360px] bg-[var(--surface)] border border-[var(--line)] rounded-[18px] p-4 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <b className="text-sm">Upcoming Apex SAT Events</b>
                <button
                  type="button"
                  onClick={() => setEventsOpen(false)}
                  aria-label="Close events"
                  className="p-1 rounded-lg hover:bg-[var(--tint)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid gap-2.5">
                {SCHOOL_EVENTS.map((ev) => (
                  <div
                    key={ev.id}
                    className="border border-[var(--line)] rounded-[12px] p-3 text-sm"
                  >
                    <div className="text-xs font-semibold text-[var(--brand)] mb-0.5">
                      {ev.category} · {ev.dateLabel}
                    </div>
                    <b className="block">{ev.title}</b>
                    <small className="text-[var(--muted)]">
                      {ev.time} · {ev.location}
                    </small>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notifications Popover */}
          {notificationsOpen && (
            <div className="absolute right-4 top-16 z-40 w-[300px] sm:w-[340px] bg-[var(--surface)] border border-[var(--line)] rounded-[18px] p-4 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <b className="text-sm">Notifications</b>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  aria-label="Close notifications"
                  className="p-1 rounded-lg hover:bg-[var(--tint)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid gap-2 text-sm">
                <div className="border border-[var(--line)] rounded-[12px] p-3">
                  <b className="block">Monthly Full-Length Mock Test</b>
                  <small className="text-[var(--muted)]">
                    Held on the 4th Saturday at 10:00 in Main Hall.
                  </small>
                </div>
                <div className="border border-[var(--line)] rounded-[12px] p-3">
                  <b className="block">New Roadmap & Vocabulary Modules</b>
                  <small className="text-[var(--muted)]">
                    Complete topics and flashcards to earn XP and Points.
                  </small>
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Marquee Announcement Bar */}
        <div className="apex-marquee" role="note">
          <span>
            Welcome to Apex SAT! Midterm dates and school news will appear here. Monthly mock test
            every 4th Saturday at 10:00.
          </span>
        </div>

        {/* Viewport Container */}
        <div className="px-3.5 sm:px-6 pt-6 sm:pt-7 max-w-[1180px]">{children}</div>
      </div>
    </div>
  );
}
