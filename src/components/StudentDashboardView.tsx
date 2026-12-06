import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  Compass,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  RefreshCw,
  Send,
  Sun,
  Timer,
  Trophy,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  ApexUser,
  Profile,
  SatAttemptRecord,
  SatQuestion,
  TaskType,
  UserProgress,
} from '../types';
import {
  fetchCustomSatQuestions,
  fetchStudentSatAttempts,
  submitStudentTask,
  type StudentDashboardData,
} from '../utils/api';
import { getFirstName, getUserInitials } from '../utils/storage';
import { ApexLogo } from './ApexLogo';
import { DesmosCalculator } from './DesmosCalculator';
import { SimulationPage } from './ExamAndCommunityPages';
import { AssessmentPage, RoadmapPage, VocabularyPage } from './LearnPages';
import { PWAInstallButton } from './PWAInstallButton';

interface StudentDashboardViewProps {
  profile: Profile;
  studentData: StudentDashboardData | null;
  loadingStudentData: boolean;
  onRefreshStudentData: () => Promise<void>;
  progress: UserProgress;
  onUpdateProgress: (updater: (prev: UserProgress) => UserProgress) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onToast: (message: string) => void;
}

type StudentTab = 'tasks' | 'leaderboard' | 'sat-practice';
type PracticeSubView = 'simulation' | 'desmos' | 'drills' | 'roadmap' | 'vocab';

const TAB_ITEMS: { id: StudentTab; label: string; shortLabel: string; icon: typeof ClipboardList }[] =
  [
    {
      id: 'tasks',
      label: 'Vazifalar (Classwork & Homework)',
      shortLabel: 'Vazifalar',
      icon: ClipboardList,
    },
    {
      id: 'leaderboard',
      label: 'Sinf Reytingi',
      shortLabel: 'Sinf Reytingi',
      icon: Trophy,
    },
    {
      id: 'sat-practice',
      label: 'SAT Practice & Desmos',
      shortLabel: 'SAT Practice',
      icon: Timer,
    },
  ];

export function StudentDashboardView({
  profile,
  studentData,
  loadingStudentData,
  onRefreshStudentData,
  progress,
  onUpdateProgress,
  isDark,
  onToggleTheme,
  onSignOut,
  onToast,
}: StudentDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<StudentTab>('tasks');
  const [practiceSubView, setPracticeSubView] = useState<PracticeSubView>('simulation');
  const [taskFilter, setTaskFilter] = useState<'All' | TaskType>('All');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [fileDraft, setFileDraft] = useState<Record<string, File | null>>({});
  const [submittingTaskId, setSubmittingTaskId] = useState<string | null>(null);

  const [customQuestions, setCustomQuestions] = useState<SatQuestion[]>([]);
  const [satAttempts, setSatAttempts] = useState<SatAttemptRecord[]>([]);
  const [checkingSatAccess, setCheckingSatAccess] = useState(false);

  const liveProfile = studentData?.profile ?? profile;
  const satUnlocked = Boolean(liveProfile.sat_access);
  const displayCoins = liveProfile.coins;
  const firstName = getFirstName(liveProfile.full_name);
  const initials = getUserInitials(liveProfile.full_name);
  const assignedGroup = studentData?.groups[0] ?? null;

  const reloadSatResources = useCallback(async () => {
    if (!satUnlocked) return;
    try {
      const [qs, atts] = await Promise.all([
        fetchCustomSatQuestions(),
        fetchStudentSatAttempts(liveProfile.id),
      ]);
      setCustomQuestions(qs);
      setSatAttempts(atts);
    } catch {
      // Fallback to built-in SAT bank if offline or access changed
    }
  }, [liveProfile.id, satUnlocked]);

  useEffect(() => {
    if (!satUnlocked) {
      setCustomQuestions([]);
      setSatAttempts([]);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const [qs, atts] = await Promise.all([
          fetchCustomSatQuestions(),
          fetchStudentSatAttempts(liveProfile.id),
        ]);
        if (active) {
          setCustomQuestions(qs);
          setSatAttempts(atts);
        }
      } catch {
        // Ignore transient permission refresh mismatch
      }
    })();
    return () => {
      active = false;
    };
  }, [liveProfile.id, satUnlocked]);

  const rankedPeers = useMemo(() => {
    const peers = studentData?.classPeers ?? [];
    return [...peers].sort(
      (a, b) => b.coins - a.coins || a.full_name.localeCompare(b.full_name),
    );
  }, [studentData?.classPeers]);

  const myRankIndex = useMemo(
    () => rankedPeers.findIndex((peer) => peer.id === liveProfile.id),
    [rankedPeers, liveProfile.id],
  );

  const rankDisplay =
    myRankIndex >= 0 ? `#${myRankIndex + 1} / ${rankedPeers.length}` : '—';

  const filteredTasks = useMemo(() => {
    const allTasks = studentData?.tasks ?? [];
    if (taskFilter === 'All') return allTasks;
    return allTasks.filter((t) => t.type === taskFilter);
  }, [studentData?.tasks, taskFilter]);

  const legacyUser: ApexUser = useMemo(() => {
    const isEmail = liveProfile.email_or_phone.includes('@');
    return {
      id: liveProfile.id,
      name: liveProfile.full_name,
      phone: isEmail ? '' : liveProfile.email_or_phone,
      email: isEmail ? liveProfile.email_or_phone : '',
      g: assignedGroup?.name ?? 'Apex SAT',
    };
  }, [liveProfile, assignedGroup?.name]);

  const bestScore = useMemo(() => {
    if (satAttempts.length > 0) {
      return Math.max(...satAttempts.map((a) => a.total_score));
    }
    if (progress.simulationHistory.length > 0) {
      return Math.max(...progress.simulationHistory.map((h) => h.totalScore));
    }
    return null;
  }, [progress.simulationHistory, satAttempts]);

  const latestRwScore = satAttempts[0]?.rw_score ?? progress.simulationHistory[0]?.rwScore ?? null;
  const latestMathScore =
    satAttempts[0]?.math_score ?? progress.simulationHistory[0]?.mathScore ?? null;

  async function handleTaskSubmit(taskId: string) {
    if (!assignedGroup) {
      onToast('Sizga guruh biriktirilmagan.');
      return;
    }
    const existingSub = studentData?.submissions.find((s) => s.task_id === taskId);
    const notesText = (notesDraft[taskId] ?? existingSub?.notes ?? '').trim();
    const chosenFile = fileDraft[taskId] ?? null;

    if (!notesText && !chosenFile && !existingSub?.file_url) {
      onToast('Iltimos, javob matnini yozing yoki fayl/rasm yuklang.');
      return;
    }

    setSubmittingTaskId(taskId);
    try {
      await submitStudentTask(assignedGroup.id, taskId, liveProfile.full_name, {
        notes: notesText,
        file: chosenFile,
      });
      setFileDraft((prev) => ({ ...prev, [taskId]: null }));
      onToast('Vazifa javobi muvaffaqiyatli yuborildi!');
      await onRefreshStudentData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Vazifani yuborishda xatolik.');
    } finally {
      setSubmittingTaskId(null);
    }
  }

  async function handleCheckAccess() {
    setCheckingSatAccess(true);
    try {
      await onRefreshStudentData();
      onToast('Ruxsat holati yangilandi.');
    } finally {
      setCheckingSatAccess(false);
    }
  }

  function selectTab(tab: StudentTab) {
    setActiveTab(tab);
    setSidebarOpen(false);
  }

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-[270px_1fr] bg-[var(--bg)] text-[var(--ink)]">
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
            aria-label="Menyuni yopish"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden w-9 h-9 rounded-[10px] grid place-items-center hover:bg-[var(--tint)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-xs font-bold text-[var(--muted)] px-3 mb-2">
          O‘quvchi kabineti
        </div>

        <nav className="flex-1 overflow-auto grid gap-1.5 content-start">
          {TAB_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const lockedSat = item.id === 'sat-practice' && !satUnlocked;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold transition ${
                  active ? 'bg-[var(--brand)] text-[var(--on)]' : 'hover:bg-[var(--tint)]'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-[11px] grid place-items-center shrink-0 ${
                    active ? 'bg-transparent' : 'bg-[var(--bg)]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span className="truncate flex-1">{item.shortLabel}</span>
                {lockedSat && <Lock className="w-4 h-4 opacity-75 shrink-0" />}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--line)] pt-3.5 mt-3 grid gap-2">
          <div className="px-3 py-2.5 rounded-[14px] bg-[var(--tint)] flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--muted)]">Coin balans</span>
            <span className="text-sm font-extrabold text-[var(--brand)] tabular-nums">
              {displayCoins} 🪙
            </span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center gap-3 py-2 px-3 font-semibold w-full text-left rounded-[12px] hover:bg-[var(--tint)] hover:text-[var(--brand)] transition"
          >
            <LogOut className="w-5 h-5" />
            <span>Chiqish</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 pb-12">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[var(--surface)] border-b border-[var(--line)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Menyuni ochish"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 rounded-[10px] hover:bg-[var(--tint)] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <b className="text-[16px] block truncate">O‘quvchi kabineti</b>
              <span className="text-xs text-[var(--muted)] block truncate">
                {liveProfile.full_name}
                {assignedGroup ? ` · ${assignedGroup.name}` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton compact />
            <div className="flex items-center gap-1.5 bg-[var(--tint)] border border-[var(--brand)]/30 rounded-[12px] py-2 px-3 font-extrabold text-sm text-[var(--brand)] tabular-nums whitespace-nowrap shrink-0">
              <span>Mening Coinlarim: {displayCoins} 🪙</span>
            </div>
            <button
              type="button"
              aria-label="Mavzuni almashtirish"
              onClick={onToggleTheme}
              className="p-2 rounded-[12px] hover:bg-[var(--tint)] transition shrink-0"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <div className="w-10 h-10 rounded-full bg-[var(--tint)] text-[var(--brand)] font-extrabold grid place-items-center text-sm shrink-0">
              {initials}
            </div>
          </div>
        </header>

        <div className="apex-marquee" role="note">
          <span>
            Apex SAT O‘quvchi Portaliga xush kelibsiz! Topshiriqlarni o‘z vaqtida bajaring, +5 🪙
            yig‘ing va Sinf Reytingida yetakchi bo‘ling.
          </span>
        </div>

        <div className="px-4 sm:px-6 pt-6 max-w-[1180px]">
          {/* Top Header / Summary Card */}
          <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 mb-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[var(--line)]">
              <div>
                <span className="text-xs font-bold text-[var(--brand)] uppercase tracking-wider">
                  Apex SAT · Shaxsiy kabinet
                </span>
                <h1 className="text-[26px] sm:text-[34px] font-extrabold tracking-[-0.03em] m-0 mt-1">
                  Salom, {firstName}!
                </h1>
                <p className="text-sm text-[var(--muted)] m-0 mt-1">
                  {assignedGroup
                    ? `${assignedGroup.name} guruhi o‘quvchisi`
                    : 'Sizga tez orada guruh va o‘qituvchi biriktiriladi.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-[16px] px-4 py-3 border border-[var(--brand)]/40 bg-[var(--tint)]">
                  <small className="block text-[11px] font-bold text-[var(--muted)]">
                    Mening Coinlarim
                  </small>
                  <b className="text-[20px] font-extrabold text-[var(--brand)] tabular-nums whitespace-nowrap">
                    Mening Coinlarim: {displayCoins} 🪙
                  </b>
                </div>

                <div
                  className="rounded-[16px] px-4 py-3 text-white"
                  style={{
                    background: 'linear-gradient(150deg, #7a38e6, var(--brand2))',
                  }}
                >
                  <small className="block text-[11px] font-bold opacity-85">
                    Sinfdagi reyting
                  </small>
                  <b className="text-[20px] font-extrabold tabular-nums whitespace-nowrap">
                    Sinfdagi o‘rningiz: {rankDisplay}
                  </b>
                </div>
              </div>
            </div>

            {/* Assigned Teacher, Group, Days, Time Grid */}
            {loadingStudentData && !studentData ? (
              <div className="pt-5 text-sm text-[var(--muted)]">Ma’lumotlar yuklanmoqda...</div>
            ) : assignedGroup ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-5">
                <div className="rounded-[14px] border border-[var(--line)] bg-[var(--bg)] p-3.5 flex items-center gap-3">
                  <span className="w-10 h-10 rounded-[11px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <small className="block text-xs font-semibold text-[var(--muted)]">
                      O‘qituvchi
                    </small>
                    <b className="block text-sm truncate">
                      {assignedGroup.teacher_name || 'Tayinlanmagan'}
                    </b>
                  </div>
                </div>

                <div className="rounded-[14px] border border-[var(--line)] bg-[var(--bg)] p-3.5 flex items-center gap-3">
                  <span className="w-10 h-10 rounded-[11px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center shrink-0">
                    <Users className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <small className="block text-xs font-semibold text-[var(--muted)]">
                      Guruh nomi
                    </small>
                    <b className="block text-sm truncate">{assignedGroup.name}</b>
                  </div>
                </div>

                <div className="rounded-[14px] border border-[var(--line)] bg-[var(--bg)] p-3.5 flex items-center gap-3">
                  <span className="w-10 h-10 rounded-[11px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <small className="block text-xs font-semibold text-[var(--muted)]">
                      Dars kunlari
                    </small>
                    <b className="block text-sm truncate">{assignedGroup.lesson_days}</b>
                  </div>
                </div>

                <div className="rounded-[14px] border border-[var(--line)] bg-[var(--bg)] p-3.5 flex items-center gap-3">
                  <span className="w-10 h-10 rounded-[11px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <small className="block text-xs font-semibold text-[var(--muted)]">
                      Dars vaqti
                    </small>
                    <b className="block text-sm tabular-nums truncate">
                      {assignedGroup.lesson_time}
                    </b>
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-5 text-sm text-[var(--muted)]">
                Administrator sizni guruhga biriktirgandan so‘ng dars kunlari, vaqti va
                o‘qituvchingiz shu yerda ko‘rinadi.
              </div>
            )}
          </section>

          {/* 3 Main Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1.5 bg-[var(--surface)] border border-[var(--line)] rounded-[16px] mb-6 w-fit">
            {TAB_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              const lockedSat = id === 'sat-practice' && !satUnlocked;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-[12px] font-bold text-sm transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--brand)] text-[var(--on)]'
                      : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--tint)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                  {lockedSat && <Lock className="w-3.5 h-3.5 opacity-80" />}
                </button>
              );
            })}
          </div>

          {/* TAB 1: VAZIFALAR (CLASSWORK & HOMEWORK) */}
          {activeTab === 'tasks' && (
            <div className="grid gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[22px] font-extrabold m-0">
                    Vazifalar (Classwork & Homework)
                  </h2>
                  <p className="text-sm text-[var(--muted)] m-0 mt-0.5">
                    O‘qituvchi bergan materiallarni yuklab oling va bajargan ishingizni topshiring.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[var(--surface)] border border-[var(--line)] rounded-[14px]">
                  {(['All', 'Classwork', 'Homework'] as const).map((filterVal) => (
                    <button
                      key={filterVal}
                      type="button"
                      onClick={() => setTaskFilter(filterVal)}
                      className={`px-3.5 py-2 rounded-[10px] text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 ${
                        taskFilter === filterVal
                          ? 'bg-[var(--brand)] text-[var(--on)]'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {filterVal === 'All' ? 'Barchasi' : filterVal}
                    </button>
                  ))}
                </div>
              </div>

              {!assignedGroup ? (
                <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center text-[var(--muted)]">
                  Vazifalarni ko‘rish uchun avval guruhga biriktirilishingiz kerak.
                </div>
              ) : filteredTasks.length === 0 ? (
                <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center text-[var(--muted)]">
                  Guruhingiz uchun hozircha topshiriqlar joylanmagan.
                </div>
              ) : (
                <div className="grid gap-5">
                  {filteredTasks.map((task) => {
                    const sub = studentData?.submissions.find((s) => s.task_id === task.id);
                    const isUploading = submittingTaskId === task.id;
                    const chosenFile = fileDraft[task.id] ?? null;

                    return (
                      <article
                        key={task.id}
                        className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--line)]">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                              <span
                                className={`text-xs font-extrabold px-2.5 py-1 rounded-[8px] whitespace-nowrap ${
                                  task.type === 'Homework'
                                    ? 'bg-[var(--tint)] text-[var(--brand)]'
                                    : 'bg-[#fff6e0] text-[#8a5200]'
                                }`}
                              >
                                {task.type}
                              </span>
                              {task.due_date && (
                                <span className="text-xs font-semibold text-[var(--muted)]">
                                  Muddat: {task.due_date}
                                </span>
                              )}
                              {sub?.coins_awarded && (
                                <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1 rounded-[8px] bg-[#e9faf1] text-[#0a8f5b] whitespace-nowrap">
                                  <Coins className="w-3.5 h-3.5" />
                                  <span>+5 🪙</span>
                                </span>
                              )}
                            </div>

                            <h3 className="text-[20px] font-bold m-0">{task.title}</h3>
                            {task.instructions && (
                              <p className="text-sm text-[var(--muted)] m-0 mt-1.5 leading-relaxed">
                                {task.instructions}
                              </p>
                            )}
                          </div>

                          {task.file_url && (
                            <a
                              href={task.file_url}
                              download={task.file_name || undefined}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-4 py-2.5 rounded-[12px] bg-[var(--tint)] text-[var(--brand)] font-bold text-xs sm:text-sm inline-flex items-center gap-2 hover:brightness-95 transition whitespace-nowrap shrink-0"
                            >
                              <Download className="w-4 h-4" />
                              <span>{task.file_name || 'Faylni yuklab olish'}</span>
                            </a>
                          )}
                        </div>

                        {/* Existing Submission Feedback, Grade & Badge */}
                        {sub && (
                          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--bg)] p-4 grid gap-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-sm font-bold text-[#0a8f5b]">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Topshirilgan</span>
                                <span className="text-xs font-semibold text-[var(--muted)]">
                                  · {new Date(sub.submitted_at).toLocaleDateString('uz-UZ')}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {sub.grade && (
                                  <span className="text-xs font-extrabold px-3 py-1 rounded-[8px] bg-[var(--tint)] text-[var(--brand)]">
                                    Baho: {sub.grade}
                                  </span>
                                )}
                                {sub.coins_awarded && (
                                  <span className="text-xs font-extrabold px-3 py-1 rounded-[8px] bg-[#e9faf1] text-[#0a8f5b]">
                                    Tasdiqlandi · +5 🪙
                                  </span>
                                )}
                              </div>
                            </div>

                            {sub.notes && (
                              <p className="text-sm m-0 text-[var(--ink)]">
                                <b className="text-xs text-[var(--muted)]">Sizning javobingiz: </b>
                                {sub.notes}
                              </p>
                            )}

                            {sub.file_url && (
                              <div>
                                <a
                                  href={sub.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand)] hover:underline"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Yuklangan fayl: {sub.file_name || 'Fayl'}</span>
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            )}

                            {sub.teacher_feedback && (
                              <div className="mt-1 rounded-[12px] border border-[var(--brand)]/25 bg-[var(--tint)] px-3.5 py-2.5 text-sm flex items-start gap-2">
                                <MessageSquare className="w-4 h-4 text-[var(--brand)] shrink-0 mt-0.5" />
                                <div>
                                  <b className="block text-xs text-[var(--brand)]">
                                    O‘qituvchi izohi:
                                  </b>
                                  <span>{sub.teacher_feedback}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Submit / Resubmit Form */}
                        <div className="grid gap-3">
                          <textarea
                            rows={2}
                            placeholder="Javob matnini yozing yoki izoh qoldiring..."
                            value={notesDraft[task.id] ?? sub?.notes ?? ''}
                            onChange={(e) =>
                              setNotesDraft((prev) => ({
                                ...prev,
                                [task.id]: e.target.value,
                              }))
                            }
                            className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5 text-sm"
                          />

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--bg)] text-xs sm:text-sm font-bold cursor-pointer hover:bg-[var(--tint)] transition">
                              <Upload className="w-4 h-4 text-[var(--brand)]" />
                              <span className="truncate max-w-[240px]">
                                {chosenFile
                                  ? chosenFile.name
                                  : 'Fayl yoki daftar rasmini yuklash (PDF, DOC, Rasm)'}
                              </span>
                              <input
                                type="file"
                                accept="image/*,.pdf,.doc,.docx"
                                className="hidden"
                                onChange={(e) =>
                                  setFileDraft((prev) => ({
                                    ...prev,
                                    [task.id]: e.target.files?.[0] ?? null,
                                  }))
                                }
                              />
                            </label>

                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() => handleTaskSubmit(task.id)}
                              className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm inline-flex items-center gap-2 hover:brightness-95 disabled:opacity-60 transition whitespace-nowrap shrink-0"
                            >
                              <Send className="w-4 h-4" />
                              <span>
                                {isUploading
                                  ? 'Yuborilmoqda...'
                                  : sub
                                    ? 'Javobni yangilash'
                                    : 'Vazifani topshirish'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SINF REYTINGI */}
          {activeTab === 'leaderboard' && (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[22px] font-extrabold m-0">Sinf Reytingi</h2>
                  <p className="text-sm text-[var(--muted)] m-0 mt-0.5">
                    {assignedGroup
                      ? `${assignedGroup.name} guruhi o‘quvchilarining coinlar bo‘yicha jadvali`
                      : 'Guruh reytingi'}
                  </p>
                </div>
                {myRankIndex >= 0 && (
                  <div className="px-4 py-2 rounded-[12px] bg-[var(--tint)] border border-[var(--brand)]/30 text-sm font-extrabold text-[var(--brand)] tabular-nums">
                    Sinfdagi o‘rningiz: {rankDisplay}
                  </div>
                )}
              </div>

              <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] overflow-hidden">
                {rankedPeers.length === 0 ? (
                  <div className="p-8 text-center text-[var(--muted)]">
                    Guruhda hali o‘quvchilar ro‘yxati shakllanmagan.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--line)] text-xs text-[var(--muted)] font-bold">
                          <th className="py-3.5 px-5">O‘rin</th>
                          <th className="py-3.5 px-5">O‘quvchi</th>
                          <th className="py-3.5 px-5 text-right">Coinlar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)] text-sm">
                        {rankedPeers.map((peer, idx) => {
                          const isMe = peer.id === liveProfile.id;
                          const medal =
                            idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : null;
                          return (
                            <tr
                              key={peer.id}
                              className={
                                isMe ? 'bg-[var(--tint)] font-bold' : 'hover:bg-[var(--bg)]/60'
                              }
                            >
                              <td className="py-3.5 px-5 font-extrabold tabular-nums whitespace-nowrap">
                                <span className="inline-flex items-center gap-2">
                                  <span>#{idx + 1}</span>
                                  {medal && <span className="text-base">{medal}</span>}
                                </span>
                              </td>
                              <td className="py-3.5 px-5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={isMe ? 'font-extrabold' : 'font-semibold'}>
                                    {peer.full_name}
                                  </span>
                                  {isMe && (
                                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--brand)] bg-[var(--surface)] border border-[var(--brand)]/40 px-2 py-0.5 rounded-[8px]">
                                      <UserCheck className="w-3 h-3" />
                                      <span>Siz</span>
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-5 text-right font-extrabold text-[var(--brand)] tabular-nums whitespace-nowrap">
                                {peer.coins} 🪙
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SAT PRACTICE & DESMOS (ADMIN-GATED) */}
          {activeTab === 'sat-practice' && (
            <div className="grid gap-5">
              {!satUnlocked ? (
                <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 sm:p-10 text-center max-w-[680px] mx-auto grid gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--tint)] text-[var(--brand)] grid place-items-center mx-auto">
                    <Lock className="w-7 h-7" />
                  </div>
                  <h2 className="text-[24px] font-extrabold m-0">
                    SAT Practice va Desmos Lab yopiq
                  </h2>
                  <p className="text-sm text-[var(--muted)] m-0 leading-relaxed">
                    <b>Bluebook Adaptive Mock Test</b>, <b>Desmos Grafik Kalkulyatori</b>,{' '}
                    <b>SAT Savollar Banki</b> va <b>O‘quv Yo‘l Xaritasi</b> bo‘limlaridan
                    foydalanish uchun <b>Admin ruxsati</b> talab qilinadi. Administrator hisobingizga
                    SAT ruxsatini yoqqanidan so‘ng barcha bo‘limlar avtomatik ochiladi.
                  </p>
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      disabled={checkingSatAccess}
                      onClick={handleCheckAccess}
                      className="px-5 py-3 rounded-[14px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm inline-flex items-center gap-2 hover:brightness-95 disabled:opacity-60 transition whitespace-nowrap shrink-0"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${checkingSatAccess ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {checkingSatAccess ? 'Tekshirilmoqda...' : 'Ruxsat holatini tekshirish'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* MasterSAT Analytics Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[18px] p-4">
                      <small className="text-xs font-bold text-[var(--muted)] block">
                        Eng yuqori Mock ball
                      </small>
                      <b className="text-[24px] font-extrabold text-[var(--brand)] tabular-nums">
                        {bestScore !== null ? `${bestScore} / 1600` : '—'}
                      </b>
                    </div>
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[18px] p-4">
                      <small className="text-xs font-bold text-[var(--muted)] block">
                        Reading & Writing
                      </small>
                      <b className="text-[24px] font-extrabold tabular-nums">
                        {latestRwScore !== null ? `${latestRwScore} / 800` : '—'}
                      </b>
                    </div>
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[18px] p-4">
                      <small className="text-xs font-bold text-[var(--muted)] block">
                        Math + Desmos
                      </small>
                      <b className="text-[24px] font-extrabold tabular-nums">
                        {latestMathScore !== null ? `${latestMathScore} / 800` : '—'}
                      </b>
                    </div>
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[18px] p-4">
                      <small className="text-xs font-bold text-[var(--muted)] block">
                        Yakunlangan testlar
                      </small>
                      <b className="text-[24px] font-extrabold tabular-nums">
                        {Math.max(satAttempts.length, progress.simulationHistory.length)} ta
                      </b>
                    </div>
                  </div>

                  {/* MasterSAT Sub-Navigation */}
                  <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-[20px] font-extrabold m-0">
                        MasterSAT Tayyorlov Platformasi
                      </h2>
                      <p className="text-sm text-[var(--muted)] m-0 mt-0.5">
                        Bluebook adaptiv imtihonlar, Desmos kalkulyator laboratoriyasi, savollar
                        banki va lug‘at.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[var(--bg)] border border-[var(--line)] rounded-[14px]">
                      {(
                        [
                          ['simulation', 'Bluebook Mock Test', Timer],
                          ['desmos', 'Desmos Lab', Calculator],
                          ['drills', 'Savollar Banki', ClipboardList],
                          ['roadmap', 'Yo‘l Xaritasi', Compass],
                          ['vocab', 'SAT Vocabulary', BookOpen],
                        ] as const
                      ).map(([id, label, Icon]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setPracticeSubView(id)}
                          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 ${
                            practiceSubView === id
                              ? 'bg-[var(--brand)] text-[var(--on)]'
                              : 'text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {practiceSubView === 'simulation' && (
                    <SimulationPage
                      user={legacyUser}
                      progress={progress}
                      onUpdateProgress={onUpdateProgress}
                      onToast={onToast}
                      customQuestions={customQuestions}
                      satAttempts={satAttempts}
                      onAttemptSaved={reloadSatResources}
                    />
                  )}

                  {practiceSubView === 'desmos' && (
                    <div className="grid gap-4">
                      <div>
                        <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] m-0">
                          Desmos SAT Laboratoriyasi
                        </h1>
                        <p className="text-sm text-[var(--muted)] m-0 mt-1">
                          Grafik chizish, parametr slayderlari, jadval regressiyasi, ilmiy
                          kalkulyator va rasmiy SAT formulalari
                        </p>
                      </div>
                      <DesmosCalculator />
                    </div>
                  )}

                  {practiceSubView === 'drills' && (
                    <AssessmentPage
                      progress={progress}
                      onUpdateProgress={onUpdateProgress}
                      onToast={onToast}
                      customQuestions={customQuestions}
                    />
                  )}

                  {practiceSubView === 'roadmap' && (
                    <RoadmapPage
                      progress={progress}
                      onUpdateProgress={onUpdateProgress}
                      onToast={onToast}
                    />
                  )}

                  {practiceSubView === 'vocab' && (
                    <VocabularyPage
                      progress={progress}
                      onUpdateProgress={onUpdateProgress}
                      onToast={onToast}
                    />
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
