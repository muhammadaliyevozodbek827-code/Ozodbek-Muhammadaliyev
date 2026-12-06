import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Calculator,
  CalendarClock,
  CheckCircle2,
  GraduationCap,
  Lock,
  LogOut,
  Moon,
  Plus,
  Search,
  Shield,
  Sun,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Profile, SatAttemptRecord, SatQuestion } from '../types';
import {
  addStudentToGroup,
  approvePendingUser,
  createAdminGroup,
  createSatQuestion,
  deleteSatQuestion,
  fetchAdminOverview,
  fetchAllSatAttemptsForAdmin,
  fetchCustomSatQuestions,
  rejectPendingUser,
  removeStudentFromGroup,
  toggleStudentSatAccess,
  toggleTeacherAdmin,
  type AdminOverviewData,
} from '../utils/api';
import { ApexLogo } from './ApexLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface AdminPanelViewProps {
  profile: Profile;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onOpenTeacherView?: () => void;
  onToast: (message: string) => void;
}

type AdminTab = 'pending' | 'groups' | 'staff' | 'sat';

const LESSON_DAY_PRESETS = [
  'Dushanba-Chorshanba-Juma',
  'Seshanba-Payshanba-Shanba',
  'Har kuni (Dushanba-Shanba)',
];

const RW_DOMAINS = [
  'Craft and Structure',
  'Information and Ideas',
  'Standard English Conventions',
  'Expression of Ideas',
];

const MATH_DOMAINS = [
  'Algebra',
  'Advanced Math',
  'Problem-Solving and Data Analysis',
  'Geometry and Trigonometry',
];

export function AdminPanelView({
  profile,
  isDark,
  onToggleTheme,
  onSignOut,
  onOpenTeacherView,
  onToast,
}: AdminPanelViewProps) {
  const [tab, setTab] = useState<AdminTab>('pending');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [customQuestions, setCustomQuestions] = useState<SatQuestion[]>([]);
  const [satAttempts, setSatAttempts] = useState<SatAttemptRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Per-pending user draft selections
  const [roleChoices, setRoleChoices] = useState<Record<string, 'teacher' | 'student'>>({});
  const [teacherChoices, setTeacherChoices] = useState<Record<string, string>>({});
  const [groupChoices, setGroupChoices] = useState<Record<string, string>>({});
  const [satChoices, setSatChoices] = useState<Record<string, boolean>>({});

  // Create group form
  const [newGroupTeacherId, setNewGroupTeacherId] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDays, setNewGroupDays] = useState(LESSON_DAY_PRESETS[0]);
  const [newGroupTime, setNewGroupTime] = useState('14:00 - 16:00');
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Add student to group selection
  const [addStudentPick, setAddStudentPick] = useState<Record<string, string>>({});

  // SAT & Desmos management state
  const [studentSearch, setStudentSearch] = useState('');
  const [qSection, setQSection] = useState<'Reading & Writing' | 'Math'>('Math');
  const [qDomain, setQDomain] = useState(MATH_DOMAINS[0]);
  const [qDifficulty, setQDifficulty] = useState<'Foundation' | 'Medium' | 'Hard'>('Medium');
  const [qPassage, setQPassage] = useState('');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrectIndex, setQCorrectIndex] = useState(0);
  const [qExplanation, setQExplanation] = useState('');
  const [qDesmosExpr, setQDesmosExpr] = useState('');
  const [creatingQuestion, setCreatingQuestion] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, questionsRes, attemptsRes] = await Promise.all([
        fetchAdminOverview(),
        fetchCustomSatQuestions().catch(() => [] as SatQuestion[]),
        fetchAllSatAttemptsForAdmin().catch(() => [] as SatAttemptRecord[]),
      ]);
      setData(overviewRes);
      setCustomQuestions(questionsRes);
      setSatAttempts(attemptsRes);
      if (overviewRes.approvedTeachers.length > 0) {
        setNewGroupTeacherId((prev) => prev || overviewRes.approvedTeachers[0].id);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Ma’lumotlarni yuklashda xatolik.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const teacherMap = useMemo(() => {
    const map = new Map<string, Profile>();
    data?.approvedTeachers.forEach((t) => map.set(t.id, t));
    return map;
  }, [data]);

  const studentMap = useMemo(() => {
    const map = new Map<string, Profile>();
    data?.approvedStudents.forEach((s) => map.set(s.id, s));
    return map;
  }, [data]);

  const filteredSatStudents = useMemo(() => {
    const list = data?.approvedStudents ?? [];
    const q = studentSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (st) =>
        st.full_name.toLowerCase().includes(q) || st.email_or_phone.toLowerCase().includes(q),
    );
  }, [data?.approvedStudents, studentSearch]);

  const unlockedSatCount = useMemo(
    () => (data?.approvedStudents ?? []).filter((s) => s.sat_access).length,
    [data?.approvedStudents],
  );

  async function handleApprove(userId: string) {
    const selectedRole = roleChoices[userId] ?? 'student';
    const selectedGroupId = groupChoices[userId] ?? '';
    if (selectedRole === 'student' && !selectedGroupId) {
      onToast('O‘quvchi uchun o‘qituvchi va guruhni tanlang.');
      return;
    }
    setBusyId(userId);
    try {
      await approvePendingUser({
        userId,
        role: selectedRole,
        groupId: selectedRole === 'student' ? selectedGroupId : undefined,
        satAccess: selectedRole === 'teacher' ? true : Boolean(satChoices[userId]),
      });
      onToast('Foydalanuvchi tasdiqlandi!');
      await loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Tasdiqlashda xatolik.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(userId: string) {
    setBusyId(userId);
    try {
      await rejectPendingUser(userId);
      onToast('Ariza o‘chirildi.');
      await loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'O‘chirishda xatolik.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    if (!newGroupTeacherId || !newGroupName.trim() || !newGroupDays.trim() || !newGroupTime.trim()) {
      onToast('Guruh ma’lumotlarini to‘liq kiriting.');
      return;
    }
    setCreatingGroup(true);
    try {
      await createAdminGroup({
        teacher_id: newGroupTeacherId,
        name: newGroupName.trim(),
        lesson_days: newGroupDays.trim(),
        lesson_time: newGroupTime.trim(),
      });
      setNewGroupName('');
      onToast('Yangi guruh yaratildi!');
      await loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Guruh yaratishda xatolik.');
    } finally {
      setCreatingGroup(false);
    }
  }

  async function handleAddStudent(groupId: string) {
    const studentId = addStudentPick[groupId];
    if (!studentId) {
      onToast('Qo‘shish uchun o‘quvchini tanlang.');
      return;
    }
    setBusyId(`add-${groupId}`);
    try {
      await addStudentToGroup(groupId, studentId);
      setAddStudentPick((prev) => ({ ...prev, [groupId]: '' }));
      onToast('O‘quvchi guruhga qo‘shildi.');
      await loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveStudent(groupId: string, studentId: string) {
    setBusyId(`rm-${groupId}-${studentId}`);
    try {
      await removeStudentFromGroup(groupId, studentId);
      onToast('O‘quvchi guruhdan chiqarildi.');
      await loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleAdmin(teacher: Profile) {
    setBusyId(`adm-${teacher.id}`);
    try {
      await toggleTeacherAdmin(teacher.id, !teacher.is_admin);
      onToast(
        !teacher.is_admin
          ? `${teacher.full_name} admin qilindi.`
          : `${teacher.full_name}dan admin huquqi olindi.`,
      );
      await loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Yangilashda xatolik.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleSatAccess(student: Profile) {
    const nextVal = !student.sat_access;
    setBusyId(`sat-${student.id}`);
    try {
      await toggleStudentSatAccess(student.id, nextVal);
      onToast(
        nextVal
          ? `${student.full_name} uchun SAT & Desmos ruxsati ochildi.`
          : `${student.full_name} uchun SAT & Desmos ruxsati yopildi.`,
      );
      await loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Ruxsatni o‘zgartirishda xatolik.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateSatQuestion(e: FormEvent) {
    e.preventDefault();
    if (!qPrompt.trim() || !qOptA.trim() || !qOptB.trim() || !qOptC.trim() || !qOptD.trim() || !qExplanation.trim()) {
      onToast('Savol matni, 4 ta variant va izohni to‘liq kiriting.');
      return;
    }
    setCreatingQuestion(true);
    try {
      const created = await createSatQuestion({
        section: qSection,
        domain: qDomain,
        difficulty: qDifficulty,
        passage: qPassage,
        prompt: qPrompt,
        options: [qOptA, qOptB, qOptC, qOptD],
        correctIndex: qCorrectIndex,
        explanation: qExplanation,
        desmosExpr: qSection === 'Math' ? qDesmosExpr : '',
      });
      setCustomQuestions((prev) => [created, ...prev]);
      setQPassage('');
      setQPrompt('');
      setQOptA('');
      setQOptB('');
      setQOptC('');
      setQOptD('');
      setQExplanation('');
      setQDesmosExpr('');
      onToast('Yangi SAT savoli bankka qo‘shildi!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Savol qo‘shishda xatolik.');
    } finally {
      setCreatingQuestion(false);
    }
  }

  async function handleDeleteQuestion(qId: string) {
    setBusyId(`delq-${qId}`);
    try {
      await deleteSatQuestion(qId);
      setCustomQuestions((prev) => prev.filter((q) => q.id !== qId));
      onToast('Savol o‘chirildi.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'O‘chirishda xatolik.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-[270px_1fr] bg-[var(--bg)] text-[var(--ink)]">
      {/* Sidebar */}
      <aside className="bg-[var(--surface)] border-r border-[var(--line)] md:sticky md:top-0 md:h-screen flex flex-col py-4 px-3.5 z-20">
        <div className="px-1.5 pb-4">
          <ApexLogo size="sm" />
        </div>

        <nav className="flex-1 grid gap-1.5 content-start">
          <button
            type="button"
            onClick={() => setTab('pending')}
            className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold transition ${
              tab === 'pending' ? 'bg-[var(--brand)] text-[var(--on)]' : 'hover:bg-[var(--tint)]'
            }`}
          >
            <span
              className={`w-9 h-9 rounded-[11px] grid place-items-center shrink-0 ${
                tab === 'pending' ? 'bg-transparent' : 'bg-[var(--bg)]'
              }`}
            >
              <UserCheck className="w-5 h-5" />
            </span>
            <span>Yangi arizalar</span>
            {data && data.pendingUsers.length > 0 && (
              <span className="ml-auto text-xs font-extrabold px-2 py-0.5 rounded-md bg-[#ffc93c] text-[#150f26] tabular-nums">
                {data.pendingUsers.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('groups')}
            className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold transition ${
              tab === 'groups' ? 'bg-[var(--brand)] text-[var(--on)]' : 'hover:bg-[var(--tint)]'
            }`}
          >
            <span
              className={`w-9 h-9 rounded-[11px] grid place-items-center shrink-0 ${
                tab === 'groups' ? 'bg-transparent' : 'bg-[var(--bg)]'
              }`}
            >
              <CalendarClock className="w-5 h-5" />
            </span>
            <span>Guruhlar va Jadval</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('sat')}
            className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold transition ${
              tab === 'sat' ? 'bg-[var(--brand)] text-[var(--on)]' : 'hover:bg-[var(--tint)]'
            }`}
          >
            <span
              className={`w-9 h-9 rounded-[11px] grid place-items-center shrink-0 ${
                tab === 'sat' ? 'bg-transparent' : 'bg-[var(--bg)]'
              }`}
            >
              <Calculator className="w-5 h-5" />
            </span>
            <span>SAT & Desmos</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('staff')}
            className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold transition ${
              tab === 'staff' ? 'bg-[var(--brand)] text-[var(--on)]' : 'hover:bg-[var(--tint)]'
            }`}
          >
            <span
              className={`w-9 h-9 rounded-[11px] grid place-items-center shrink-0 ${
                tab === 'staff' ? 'bg-transparent' : 'bg-[var(--bg)]'
              }`}
            >
              <Shield className="w-5 h-5" />
            </span>
            <span>Xodimlar boshqaruvi</span>
          </button>

          {onOpenTeacherView && (
            <button
              type="button"
              onClick={onOpenTeacherView}
              className="flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold hover:bg-[var(--tint)] transition mt-2 border border-[var(--line)]"
            >
              <span className="w-9 h-9 rounded-[11px] bg-[var(--bg)] grid place-items-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <span>O‘qituvchi paneli</span>
            </button>
          )}
        </nav>

        <button
          type="button"
          onClick={onSignOut}
          className="flex items-center gap-3 border-t border-[var(--line)] pt-4 pb-1.5 px-3 font-semibold w-full text-left hover:text-[var(--brand)] transition"
        >
          <LogOut className="w-5 h-5" />
          <span>Chiqish</span>
        </button>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 pb-12">
        <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 bg-[var(--surface)] border-b border-[var(--line)]">
          <div>
            <b className="text-[16px]">Admin Panel</b>
            <span className="text-xs text-[var(--muted)] block">
              {profile.full_name} · {profile.role === 'super_admin' ? 'Super Admin' : 'Admin'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <PWAInstallButton compact />
            <button
              type="button"
              aria-label="Mavzuni almashtirish"
              onClick={onToggleTheme}
              className="p-2 rounded-[12px] hover:bg-[var(--tint)] transition"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <div className="w-10 h-10 rounded-full bg-[var(--tint)] text-[var(--brand)] font-extrabold grid place-items-center text-sm">
              {profile.full_name.slice(0, 2).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="apex-marquee" role="note">
          <span>
            Apex SAT Admin Boshqaruvi · Arizalarni tasdiqlang, guruhlarni sozlang hamda SAT Practice
            va Desmos ruxsatlarini boshqaring.
          </span>
        </div>

        <div className="px-4 sm:px-6 pt-6 max-w-[1180px]">
          {/* Mobile Tab Bar */}
          <div className="flex md:hidden gap-1.5 mb-5 overflow-x-auto pb-1">
            {(
              [
                ['pending', 'Yangi arizalar'],
                ['groups', 'Guruhlar'],
                ['sat', 'SAT & Desmos'],
                ['staff', 'Xodimlar'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3.5 py-2 rounded-[12px] text-sm font-bold whitespace-nowrap shrink-0 ${
                  tab === id
                    ? 'bg-[var(--brand)] text-[var(--on)]'
                    : 'bg-[var(--surface)] border border-[var(--line)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center text-[var(--muted)] font-semibold">
              Yuklanmoqda...
            </div>
          ) : !data ? null : (
            <>
              {/* TAB 1: YANGI ARIZALAR */}
              {tab === 'pending' && (
                <div>
                  <div className="mb-5">
                    <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-[-0.03em] m-0">
                      Yangi arizalar
                    </h1>
                    <p className="text-[var(--muted)] m-0 mt-1 text-sm">
                      Ro‘yxatdan o‘tgan foydalanuvchilarni rolga ajrating, guruhga biriktiring va
                      SAT/Desmos ruxsatini belgilang.
                    </p>
                  </div>

                  {data.pendingUsers.length === 0 ? (
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center">
                      <p className="font-bold m-0 mb-1">Kutilayotgan arizalar yo‘q</p>
                      <p className="text-sm text-[var(--muted)] m-0">
                        Yangi foydalanuvchilar ro‘yxatdan o‘tganda shu yerda ko‘rinadi.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4">
                      {data.pendingUsers.map((pending) => {
                        const selectedRole = roleChoices[pending.id] ?? 'student';
                        const selectedTeacherId =
                          teacherChoices[pending.id] ?? data.approvedTeachers[0]?.id ?? '';
                        const teacherGroups = data.groups.filter(
                          (g) => !selectedTeacherId || g.teacher_id === selectedTeacherId,
                        );
                        const selectedGroupId = groupChoices[pending.id] ?? '';

                        return (
                          <div
                            key={pending.id}
                            className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h2 className="text-[19px] font-bold m-0">{pending.full_name}</h2>
                                <span className="text-sm text-[var(--muted)]">
                                  {pending.email_or_phone}
                                </span>
                              </div>
                              <span className="text-xs font-bold px-3 py-1 rounded-[10px] bg-[#fff6e0] text-[#8a5200]">
                                Kutilmoqda
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                                  Rolni tanlang
                                </label>
                                <select
                                  value={selectedRole}
                                  onChange={(e) =>
                                    setRoleChoices((prev) => ({
                                      ...prev,
                                      [pending.id]: e.target.value as 'teacher' | 'student',
                                    }))
                                  }
                                  className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                                >
                                  <option value="student">O‘quvchi</option>
                                  <option value="teacher">O‘qituvchi</option>
                                </select>
                              </div>

                              {selectedRole === 'student' && (
                                <>
                                  <div>
                                    <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                                      O‘qituvchini tanlang
                                    </label>
                                    <select
                                      value={selectedTeacherId}
                                      onChange={(e) => {
                                        const nextT = e.target.value;
                                        setTeacherChoices((prev) => ({
                                          ...prev,
                                          [pending.id]: nextT,
                                        }));
                                        setGroupChoices((prev) => ({
                                          ...prev,
                                          [pending.id]: '',
                                        }));
                                      }}
                                      className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                                    >
                                      {data.approvedTeachers.length === 0 ? (
                                        <option value="">Tasdiqlangan o‘qituvchi yo‘q</option>
                                      ) : (
                                        data.approvedTeachers.map((t) => (
                                          <option key={t.id} value={t.id}>
                                            {t.full_name}
                                          </option>
                                        ))
                                      )}
                                    </select>
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                                      Guruh va dars vaqti
                                    </label>
                                    <select
                                      value={selectedGroupId}
                                      onChange={(e) =>
                                        setGroupChoices((prev) => ({
                                          ...prev,
                                          [pending.id]: e.target.value,
                                        }))
                                      }
                                      className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                                    >
                                      <option value="">Guruhni tanlang...</option>
                                      {teacherGroups.map((grp) => (
                                        <option key={grp.id} value={grp.id}>
                                          {grp.name} ({grp.lesson_days} · {grp.lesson_time})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </>
                              )}
                            </div>

                            {selectedRole === 'student' && (
                              <label className="inline-flex items-center gap-2.5 text-sm font-semibold cursor-pointer w-fit bg-[var(--bg)] border border-[var(--line)] rounded-[12px] px-3.5 py-2">
                                <input
                                  type="checkbox"
                                  checked={Boolean(satChoices[pending.id])}
                                  onChange={(e) =>
                                    setSatChoices((prev) => ({
                                      ...prev,
                                      [pending.id]: e.target.checked,
                                    }))
                                  }
                                  className="w-4 h-4 accent-[var(--brand)]"
                                />
                                <span>SAT Practice, Mock Test va Desmos ruxsatini ochish</span>
                              </label>
                            )}

                            {selectedRole === 'student' && teacherGroups.length === 0 && (
                              <p className="text-xs text-[var(--muted)] m-0">
                                Tanlangan o‘qituvchida hali guruh yo‘q. Avval “Guruhlar va Jadval”
                                bo‘limida guruh yarating.
                              </p>
                            )}

                            <div className="flex flex-wrap gap-2.5 justify-end pt-1">
                              <button
                                type="button"
                                disabled={busyId === pending.id}
                                onClick={() => handleReject(pending.id)}
                                className="px-4 py-2.5 rounded-[12px] border border-[var(--line)] font-bold text-sm hover:bg-[#fdecec] hover:text-[var(--err)] transition whitespace-nowrap shrink-0"
                              >
                                Rad etish
                              </button>
                              <button
                                type="button"
                                disabled={busyId === pending.id}
                                onClick={() => handleApprove(pending.id)}
                                className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm hover:brightness-95 transition flex items-center gap-2 whitespace-nowrap shrink-0"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Tasdiqlash</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: GURUHLAR VA JADVAL */}
              {tab === 'groups' && (
                <div className="grid gap-6">
                  <div>
                    <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-[-0.03em] m-0">
                      Guruhlar va Jadval
                    </h1>
                    <p className="text-[var(--muted)] m-0 mt-1 text-sm">
                      O‘qituvchilarga guruh yarating, dars kunlari va vaqtini belgilang hamda
                      o‘quvchilarni biriktiring.
                    </p>
                  </div>

                  {/* Create Group Card */}
                  <form
                    onSubmit={handleCreateGroup}
                    className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-4"
                  >
                    <h2 className="text-[19px] font-bold m-0">Yangi guruh yaratish</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          O‘qituvchi
                        </label>
                        <select
                          value={newGroupTeacherId}
                          onChange={(e) => setNewGroupTeacherId(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        >
                          {data.approvedTeachers.length === 0 ? (
                            <option value="">Tasdiqlangan o‘qituvchi yo‘q</option>
                          ) : (
                            data.approvedTeachers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.full_name}
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Guruh nomi
                        </label>
                        <input
                          type="text"
                          placeholder="Masalan: SAT Alpha 1"
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Dars kunlari
                        </label>
                        <input
                          type="text"
                          list="lesson-day-presets"
                          placeholder="Dushanba-Chorshanba-Juma"
                          value={newGroupDays}
                          onChange={(e) => setNewGroupDays(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        />
                        <datalist id="lesson-day-presets">
                          {LESSON_DAY_PRESETS.map((p) => (
                            <option key={p} value={p} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Dars vaqti
                        </label>
                        <input
                          type="text"
                          placeholder="14:00 - 16:00"
                          value={newGroupTime}
                          onChange={(e) => setNewGroupTime(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={creatingGroup || data.approvedTeachers.length === 0}
                        className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm flex items-center gap-2 hover:brightness-95 disabled:opacity-50 transition whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{creatingGroup ? 'Saqlanmoqda...' : 'Guruh yaratish'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Groups List */}
                  {data.groups.length === 0 ? (
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center text-[var(--muted)]">
                      Hozircha guruhlar yaratilmagan.
                    </div>
                  ) : (
                    <div className="grid gap-4">
                      {data.groups.map((group) => {
                        const teacher = teacherMap.get(group.teacher_id);
                        const memberIds = new Set(
                          data.groupStudents
                            .filter((gs) => gs.group_id === group.id)
                            .map((gs) => gs.student_id),
                        );
                        const members = data.approvedStudents.filter((s) => memberIds.has(s.id));
                        const availableStudents = data.approvedStudents.filter(
                          (s) => !memberIds.has(s.id),
                        );

                        return (
                          <div
                            key={group.id}
                            className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--line)]">
                              <div>
                                <h3 className="text-[20px] font-bold m-0">{group.name}</h3>
                                <p className="text-sm text-[var(--muted)] m-0 mt-0.5">
                                  O‘qituvchi: <b>{teacher?.full_name ?? 'Biriktirilmagan'}</b> ·{' '}
                                  {group.lesson_days} ·{' '}
                                  <span className="tabular-nums font-semibold">
                                    {group.lesson_time}
                                  </span>
                                </p>
                              </div>
                              <span className="text-sm font-bold text-[var(--brand)] tabular-nums">
                                {members.length} ta o‘quvchi
                              </span>
                            </div>

                            {/* Add student bar */}
                            <div className="flex flex-wrap gap-2.5 items-center my-4">
                              <select
                                value={addStudentPick[group.id] ?? ''}
                                onChange={(e) =>
                                  setAddStudentPick((prev) => ({
                                    ...prev,
                                    [group.id]: e.target.value,
                                  }))
                                }
                                className="flex-1 min-w-[220px] bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                              >
                                <option value="">O‘quvchi qo‘shish...</option>
                                {availableStudents.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.full_name} ({st.email_or_phone})
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={busyId === `add-${group.id}`}
                                onClick={() => handleAddStudent(group.id)}
                                className="px-4 py-2.5 rounded-[12px] bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)] font-bold text-sm flex items-center gap-1.5 hover:brightness-95 transition whitespace-nowrap shrink-0"
                              >
                                <UserPlus className="w-4 h-4" />
                                <span>Qo‘shish</span>
                              </button>
                            </div>

                            {members.length === 0 ? (
                              <p className="text-sm text-[var(--muted)] m-0">
                                Bu guruhda hali o‘quvchi yo‘q.
                              </p>
                            ) : (
                              <div className="divide-y divide-[var(--line)]">
                                {members.map((st) => (
                                  <div
                                    key={st.id}
                                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                                  >
                                    <div>
                                      <b>{studentMap.get(st.id)?.full_name ?? st.full_name}</b>
                                      <span className="text-[var(--muted)] ml-2 text-xs">
                                        {st.email_or_phone}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={busyId === `rm-${group.id}-${st.id}`}
                                      onClick={() => handleRemoveStudent(group.id, st.id)}
                                      className="px-3 py-1.5 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--err)] hover:bg-[#fdecec] flex items-center gap-1 transition whitespace-nowrap shrink-0"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>O‘chirish</span>
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SAT & DESMOS BOSHQARUVI */}
              {tab === 'sat' && (
                <div className="grid gap-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-[-0.03em] m-0">
                        SAT Practice & Desmos Boshqaruvi
                      </h1>
                      <p className="text-[var(--muted)] m-0 mt-1 text-sm">
                        O‘quvchilarga Bluebook Mock Test, Desmos Lab va Savollar Banki ruxsatini
                        boshqaring hamda yangi SAT savollari qo‘shing.
                      </p>
                    </div>
                    <div className="px-4 py-2 rounded-[12px] bg-[var(--tint)] border border-[var(--brand)]/30 text-sm font-extrabold text-[var(--brand)] tabular-nums">
                      SAT Ruxsati ochiq: {unlockedSatCount} / {data.approvedStudents.length}
                    </div>
                  </div>

                  {/* Student SAT Access Permissions */}
                  <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-[19px] font-bold m-0">
                          O‘quvchilar uchun SAT & Desmos ruxsati
                        </h2>
                        <p className="text-xs text-[var(--muted)] m-0 mt-0.5">
                          Faqat ruxsat berilgan o‘quvchilar Mock Exam, Desmos va Savollar Bankiga
                          kira oladi.
                        </p>
                      </div>
                      <div className="relative min-w-[230px]">
                        <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="O‘quvchini qidirish..."
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] pl-9 pr-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    {filteredSatStudents.length === 0 ? (
                      <p className="text-sm text-[var(--muted)] m-0">
                        Tasdiqlangan o‘quvchilar topilmadi.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--line)]">
                        {filteredSatStudents.map((st) => (
                          <div
                            key={st.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <b className="text-sm block">{st.full_name}</b>
                              <small className="text-xs text-[var(--muted)]">
                                {st.email_or_phone} · {st.coins} 🪙
                              </small>
                            </div>
                            <button
                              type="button"
                              disabled={busyId === `sat-${st.id}`}
                              onClick={() => handleToggleSatAccess(st)}
                              className={`px-4 py-2 rounded-[12px] font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition whitespace-nowrap shrink-0 ${
                                st.sat_access
                                  ? 'bg-[#e9faf1] text-[#065f3d] border border-[#0a8f5b]/40'
                                  : 'bg-[var(--bg)] text-[var(--muted)] border border-[var(--line)] hover:bg-[var(--tint)] hover:text-[var(--brand)]'
                              }`}
                            >
                              {st.sat_access ? (
                                <>
                                  <Unlock className="w-4 h-4" />
                                  <span>SAT & Desmos: Ochiq</span>
                                </>
                              ) : (
                                <>
                                  <Lock className="w-4 h-4" />
                                  <span>Yopiq · Ruxsat berish</span>
                                </>
                              )}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Add Custom SAT Question */}
                  <form
                    onSubmit={handleCreateSatQuestion}
                    className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-4"
                  >
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-5 h-5 text-[var(--brand)]" />
                      <h2 className="text-[19px] font-bold m-0">SAT Savol Bankiga qo‘shish</h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Bo‘lim
                        </label>
                        <select
                          value={qSection}
                          onChange={(e) => {
                            const nextSec = e.target.value as 'Reading & Writing' | 'Math';
                            setQSection(nextSec);
                            setQDomain(nextSec === 'Math' ? MATH_DOMAINS[0] : RW_DOMAINS[0]);
                          }}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        >
                          <option value="Math">Math</option>
                          <option value="Reading & Writing">Reading & Writing</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Mavzu (Domain)
                        </label>
                        <select
                          value={qDomain}
                          onChange={(e) => setQDomain(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        >
                          {(qSection === 'Math' ? MATH_DOMAINS : RW_DOMAINS).map((dom) => (
                            <option key={dom} value={dom}>
                              {dom}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Qiyinlik darajasi
                        </label>
                        <select
                          value={qDifficulty}
                          onChange={(e) =>
                            setQDifficulty(
                              e.target.value as 'Foundation' | 'Medium' | 'Hard',
                            )
                          }
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        >
                          <option value="Foundation">Foundation</option>
                          <option value="Medium">Medium</option>
                          <option value="Hard">Hard</option>
                        </select>
                      </div>
                    </div>

                    {qSection === 'Reading & Writing' && (
                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Matn / Passage (ixtiyoriy)
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Passage matnini kiriting..."
                          value={qPassage}
                          onChange={(e) => setQPassage(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5 text-sm"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                        Savol matni
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Savolni kiriting..."
                        value={qPrompt}
                        onChange={(e) => setQPrompt(e.target.value)}
                        className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="A variant"
                        value={qOptA}
                        onChange={(e) => setQOptA(e.target.value)}
                        className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="B variant"
                        value={qOptB}
                        onChange={(e) => setQOptB(e.target.value)}
                        className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="C variant"
                        value={qOptC}
                        onChange={(e) => setQOptC(e.target.value)}
                        className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="D variant"
                        value={qOptD}
                        onChange={(e) => setQOptD(e.target.value)}
                        className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          To‘g‘ri javob
                        </label>
                        <select
                          value={qCorrectIndex}
                          onChange={(e) => setQCorrectIndex(Number(e.target.value))}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        >
                          <option value={0}>A varianti</option>
                          <option value={1}>B varianti</option>
                          <option value={2}>C varianti</option>
                          <option value={3}>D varianti</option>
                        </select>
                      </div>

                      {qSection === 'Math' && (
                        <div>
                          <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                            Desmos formula (ixtiyoriy, har satrda 1 ta)
                          </label>
                          <input
                            type="text"
                            placeholder="y = 2x + 1"
                            value={qDesmosExpr}
                            onChange={(e) => setQDesmosExpr(e.target.value)}
                            className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-mono"
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                        Yechim va izoh
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Bosqichma-bosqich tushuntirish..."
                        value={qExplanation}
                        onChange={(e) => setQExplanation(e.target.value)}
                        className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={creatingQuestion}
                        className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm flex items-center gap-2 hover:brightness-95 disabled:opacity-50 transition whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{creatingQuestion ? 'Saqlanmoqda...' : 'Savol qo‘shish'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Custom Questions List */}
                  <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-3">
                    <h2 className="text-[19px] font-bold m-0">
                      Qo‘shilgan SAT savollari ({customQuestions.length})
                    </h2>
                    {customQuestions.length === 0 ? (
                      <p className="text-sm text-[var(--muted)] m-0">
                        Hozircha qo‘shimcha savollar qo‘shilmagan (asosiy 20 ta Digital SAT savol
                        banki faol).
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--line)]">
                        {customQuestions.map((q) => (
                          <div
                            key={q.id}
                            className="py-3 flex flex-wrap items-start justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-bold text-[var(--brand)] block">
                                {q.section} · {q.domain} · {q.difficulty}
                              </span>
                              <p className="text-sm font-semibold m-0 mt-0.5">{q.prompt}</p>
                            </div>
                            <button
                              type="button"
                              disabled={busyId === `delq-${q.id}`}
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="px-3 py-1.5 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--err)] hover:bg-[#fdecec] flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>O‘chirish</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Student SAT Attempts */}
                  {satAttempts.length > 0 && (
                    <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-3">
                      <h2 className="text-[19px] font-bold m-0">
                        O‘quvchilar Mock Test Natijalari ({satAttempts.length})
                      </h2>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-[var(--line)] text-xs text-[var(--muted)]">
                              <th className="py-2.5 pr-4">O‘quvchi</th>
                              <th className="py-2.5 px-3">Bo‘lim</th>
                              <th className="py-2.5 px-3">Modul 2</th>
                              <th className="py-2.5 px-3 text-right">RW / Math</th>
                              <th className="py-2.5 pl-3 text-right">Umumiy ball</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--line)]">
                            {satAttempts.slice(0, 20).map((att) => (
                              <tr key={att.id}>
                                <td className="py-2.5 pr-4 font-bold">{att.student_name}</td>
                                <td className="py-2.5 px-3 text-[var(--muted)]">{att.section}</td>
                                <td className="py-2.5 px-3 font-semibold">{att.module2_track}</td>
                                <td className="py-2.5 px-3 text-right tabular-nums">
                                  {att.rw_score} / {att.math_score}
                                </td>
                                <td className="py-2.5 pl-3 text-right font-extrabold text-[var(--brand)] tabular-nums">
                                  {att.total_score}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}
                </div>
              )}

              {/* TAB 4: XODIMLAR BOSHQARUVI */}
              {tab === 'staff' && (
                <div>
                  <div className="mb-5">
                    <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-[-0.03em] m-0">
                      Xodimlar boshqaruvi
                    </h1>
                    <p className="text-[var(--muted)] m-0 mt-1 text-sm">
                      Tasdiqlangan o‘qituvchilarga admin huquqini bering yoki oling.
                    </p>
                  </div>

                  {data.approvedTeachers.length === 0 ? (
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center text-[var(--muted)]">
                      Hozircha tasdiqlangan o‘qituvchilar yo‘q. “Yangi arizalar” bo‘limidan
                      o‘qituvchilarni tasdiqlang.
                    </div>
                  ) : (
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] overflow-hidden">
                      <div className="divide-y divide-[var(--line)]">
                        {data.approvedTeachers.map((teacher) => (
                          <div
                            key={teacher.id}
                            className="p-5 flex flex-wrap items-center justify-between gap-4"
                          >
                            <div>
                              <b className="text-[16px] block">{teacher.full_name}</b>
                              <small className="text-[var(--muted)]">
                                {teacher.email_or_phone} ·{' '}
                                {teacher.is_admin ? 'Admin huquqiga ega' : 'Oddiy o‘qituvchi'}
                              </small>
                            </div>

                            <button
                              type="button"
                              disabled={busyId === `adm-${teacher.id}`}
                              onClick={() => handleToggleAdmin(teacher)}
                              className={`px-4 py-2.5 rounded-[12px] font-bold text-sm flex items-center gap-2 transition whitespace-nowrap shrink-0 ${
                                teacher.is_admin
                                  ? 'bg-[var(--brand)] text-[var(--on)]'
                                  : 'bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)]'
                              }`}
                            >
                              <Shield className="w-4 h-4" />
                              <span>{teacher.is_admin ? 'Admin (faol)' : 'Admin qilish'}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
