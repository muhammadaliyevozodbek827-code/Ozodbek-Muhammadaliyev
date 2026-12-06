import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Coins,
  ExternalLink,
  LogOut,
  Moon,
  Plus,
  Shield,
  Sun,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import type {
  AttendanceStatus,
  GroupRecord,
  Profile,
  SubmissionRecord,
  TaskRecord,
  TaskType,
} from '../types';
import {
  createTeacherTask,
  fetchGroupAttendance,
  fetchTeacherGroupDetail,
  fetchTeacherGroups,
  gradeSubmission,
  saveGroupAttendance,
} from '../utils/api';
import { ApexLogo } from './ApexLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface TeacherDashboardViewProps {
  profile: Profile;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onOpenAdminPanel?: () => void;
  onToast: (message: string) => void;
}

type GroupTab = 'students' | 'attendance' | 'tasks' | 'leaderboard';

export function TeacherDashboardView({
  profile,
  isDark,
  onToggleTheme,
  onSignOut,
  onOpenAdminPanel,
  onToast,
}: TeacherDashboardViewProps) {
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [loadingGroups, setLoadingGroups] = useState(true);

  const [activeTab, setActiveTab] = useState<GroupTab>('students');
  const [groupDetail, setGroupDetail] = useState<{
    group: GroupRecord;
    students: Profile[];
    tasks: TaskRecord[];
    submissions: SubmissionRecord[];
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Attendance state
  const [attendanceDate, setAttendanceDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceStatus>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);

  // New Task Form state
  const [taskType, setTaskType] = useState<TaskType>('Homework');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskInstructions, setTaskInstructions] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskFile, setTaskFile] = useState<File | null>(null);
  const [creatingTask, setCreatingTask] = useState(false);

  // Submission Grading Drafts
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, string>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [gradingId, setGradingId] = useState<string | null>(null);

  const loadGroups = useCallback(async () => {
    setLoadingGroups(true);
    try {
      const res = await fetchTeacherGroups();
      setGroups(res.groups);
      if (res.groups.length > 0) {
        setSelectedGroupId((prev) =>
          prev && res.groups.some((g) => g.id === prev) ? prev : res.groups[0].id,
        );
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Guruhlarni yuklashda xatolik.');
    } finally {
      setLoadingGroups(false);
    }
  }, [onToast]);

  const loadDetail = useCallback(
    async (gid: string) => {
      if (!gid) return;
      setLoadingDetail(true);
      try {
        const res = await fetchTeacherGroupDetail(gid);
        setGroupDetail(res);
        const drafts: Record<string, string> = {};
        const fbDrafts: Record<string, string> = {};
        res.submissions.forEach((s) => {
          drafts[s.id] = s.grade ?? '';
          fbDrafts[s.id] = s.teacher_feedback ?? '';
        });
        setGradeDrafts(drafts);
        setFeedbackDrafts(fbDrafts);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Guruh ma’lumotlarini yuklashda xatolik.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [onToast],
  );

  const loadAttendance = useCallback(
    async (gid: string, date: string, students: Profile[]) => {
      if (!gid) return;
      try {
        const res = await fetchGroupAttendance(gid, date);
        const nextMap: Record<string, AttendanceStatus> = {};
        students.forEach((st) => {
          const found = res.records.find((r) => r.student_id === st.id);
          nextMap[st.id] = found?.status ?? 'Keldi';
        });
        setAttendanceMap(nextMap);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Davomatni yuklashda xatolik.');
      }
    },
    [onToast],
  );

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    if (selectedGroupId) {
      void loadDetail(selectedGroupId);
    }
  }, [selectedGroupId, loadDetail]);

  useEffect(() => {
    if (groupDetail && activeTab === 'attendance') {
      void loadAttendance(groupDetail.group.id, attendanceDate, groupDetail.students);
    }
  }, [groupDetail, activeTab, attendanceDate, loadAttendance]);

  async function handleSaveAttendance() {
    if (!groupDetail) return;
    setSavingAttendance(true);
    try {
      const records = groupDetail.students.map((st) => ({
        student_id: st.id,
        status: attendanceMap[st.id] ?? 'Keldi',
      }));
      await saveGroupAttendance(groupDetail.group.id, attendanceDate, records);
      onToast('Davomat saqlandi!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Davomatni saqlashda xatolik.');
    } finally {
      setSavingAttendance(false);
    }
  }

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!groupDetail || !taskTitle.trim()) {
      onToast('Topshiriq sarlavhasini kiriting.');
      return;
    }
    setCreatingTask(true);
    try {
      await createTeacherTask(groupDetail.group.id, {
        type: taskType,
        title: taskTitle.trim(),
        instructions: taskInstructions.trim(),
        due_date: taskDueDate,
        file: taskFile,
      });
      setTaskTitle('');
      setTaskInstructions('');
      setTaskDueDate('');
      setTaskFile(null);
      onToast('Topshiriq muvaffaqiyatli joylandi!');
      await loadDetail(groupDetail.group.id);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Topshiriq joylashda xatolik.');
    } finally {
      setCreatingTask(false);
    }
  }

  async function handleGradeAndAward(sub: SubmissionRecord) {
    if (!groupDetail) return;
    setGradingId(sub.id);
    try {
      const grade = gradeDrafts[sub.id] ?? '';
      const feedback = feedbackDrafts[sub.id] ?? '';
      const res = await gradeSubmission(
        groupDetail.group.id,
        sub.id,
        grade,
        feedback,
        !sub.coins_awarded,
      );
      onToast(
        res.coinsAdded > 0
          ? `Tasdiqlandi va +${res.coinsAdded} Coin berildi!`
          : 'Baho va izoh yangilandi.',
      );
      await loadDetail(groupDetail.group.id);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Baholashda xatolik.');
    } finally {
      setGradingId(null);
    }
  }

  const studentById = useMemo(() => {
    const map = new Map<string, Profile>();
    groupDetail?.students.forEach((s) => map.set(s.id, s));
    return map;
  }, [groupDetail]);

  const rankedStudents = useMemo(() => {
    if (!groupDetail) return [];
    return [...groupDetail.students].sort((a, b) => b.coins - a.coins);
  }, [groupDetail]);

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-[270px_1fr] bg-[var(--bg)] text-[var(--ink)]">
      {/* Sidebar */}
      <aside className="bg-[var(--surface)] border-r border-[var(--line)] md:sticky md:top-0 md:h-screen flex flex-col py-4 px-3.5 z-20">
        <div className="px-1.5 pb-4">
          <ApexLogo size="sm" />
        </div>

        <div className="text-xs font-bold text-[var(--muted)] px-3 mb-2">Mening guruhlarim</div>

        <nav className="flex-1 overflow-auto grid gap-1.5 content-start">
          {loadingGroups ? (
            <p className="text-sm text-[var(--muted)] px-3">Yuklanmoqda...</p>
          ) : groups.length === 0 ? (
            <p className="text-sm text-[var(--muted)] px-3">
              Sizga hali guruh biriktirilmagan.
            </p>
          ) : (
            groups.map((grp) => {
              const active = grp.id === selectedGroupId;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setSelectedGroupId(grp.id)}
                  className={`flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold transition ${
                    active ? 'bg-[var(--brand)] text-[var(--on)]' : 'hover:bg-[var(--tint)]'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-[11px] grid place-items-center shrink-0 ${
                      active ? 'bg-transparent' : 'bg-[var(--bg)]'
                    }`}
                  >
                    <BookOpen className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate">{grp.name}</span>
                    <small className="block text-[11px] opacity-80 truncate">
                      {grp.lesson_time} · {grp.studentCount ?? 0} o‘quvchi
                    </small>
                  </div>
                </button>
              );
            })
          )}

          {onOpenAdminPanel && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="flex items-center gap-3 w-full text-left rounded-[14px] py-2.5 px-3 font-semibold hover:bg-[var(--tint)] transition mt-3 border border-[var(--line)]"
            >
              <span className="w-9 h-9 rounded-[11px] bg-[var(--bg)] grid place-items-center shrink-0">
                <Shield className="w-5 h-5" />
              </span>
              <span>Admin Panel</span>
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
            <b className="text-[16px]">O‘qituvchi kabineti</b>
            <span className="text-xs text-[var(--muted)] block">{profile.full_name}</span>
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
            Apex SAT O‘qituvchi Paneli · Faqat sizga biriktirilgan guruhlar, davomat va vazifalar
            boshqaruvi.
          </span>
        </div>

        <div className="px-4 sm:px-6 pt-6 max-w-[1180px]">
          {groups.length === 0 && !loadingGroups ? (
            <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center">
              <h1 className="text-[24px] font-extrabold m-0 mb-2">Guruhlar biriktirilmagan</h1>
              <p className="text-[var(--muted)] m-0 text-sm">
                Administrator sizga guruh biriktirgandan so‘ng o‘quvchilar va dars jadvali shu yerda
                ochiladi.
              </p>
            </div>
          ) : loadingDetail || !groupDetail ? (
            <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center text-[var(--muted)]">
              Guruh ma’lumotlari yuklanmoqda...
            </div>
          ) : (
            <div>
              {/* Group Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.03em] m-0">
                    {groupDetail.group.name}
                  </h1>
                  <p className="text-[var(--muted)] m-0 mt-1 text-sm">
                    Dars kunlari: <b>{groupDetail.group.lesson_days}</b> · Vaqti:{' '}
                    <b className="tabular-nums">{groupDetail.group.lesson_time}</b>
                  </p>
                </div>
              </div>

              {/* 4 Group Tabs */}
              <div className="flex flex-wrap gap-1.5 p-1.5 bg-[var(--surface)] border border-[var(--line)] rounded-[16px] mb-6 w-fit">
                {(
                  [
                    ['students', "O'quvchilar", Users],
                    ['attendance', 'Davomat', CalendarCheck],
                    ['tasks', 'Classwork va Homework', ClipboardList],
                    ['leaderboard', 'Sinf Reytingi', Trophy],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-[12px] font-bold text-sm transition whitespace-nowrap ${
                      activeTab === id
                        ? 'bg-[var(--brand)] text-[var(--on)]'
                        : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--tint)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* TAB 1: O'QUVCHILAR */}
              {activeTab === 'students' && (
                <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] overflow-hidden">
                  {groupDetail.students.length === 0 ? (
                    <div className="p-8 text-center text-[var(--muted)]">
                      Bu guruhda hali o‘quvchi yo‘q.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[var(--line)] text-xs text-[var(--muted)] font-bold">
                            <th className="py-3.5 px-5">O‘quvchi</th>
                            <th className="py-3.5 px-5">Dars kunlari</th>
                            <th className="py-3.5 px-5">Dars vaqti</th>
                            <th className="py-3.5 px-5 text-right">Coinlar</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--line)] text-sm">
                          {groupDetail.students.map((st) => (
                            <tr key={st.id} className="hover:bg-[var(--bg)]/60">
                              <td className="py-3.5 px-5 font-bold">{st.full_name}</td>
                              <td className="py-3.5 px-5">{groupDetail.group.lesson_days}</td>
                              <td className="py-3.5 px-5 tabular-nums">
                                {groupDetail.group.lesson_time}
                              </td>
                              <td className="py-3.5 px-5 text-right font-extrabold text-[var(--brand)] tabular-nums">
                                {st.coins}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: DAVOMAT */}
              {activeTab === 'attendance' && (
                <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                    <div>
                      <h2 className="text-[20px] font-bold m-0">Kunlik davomat</h2>
                      <p className="text-sm text-[var(--muted)] m-0 mt-0.5">
                        Sanani tanlang va har bir o‘quvchining holatini belgilang.
                      </p>
                    </div>
                    <input
                      type="date"
                      value={attendanceDate}
                      onChange={(e) => setAttendanceDate(e.target.value)}
                      className="bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5 font-bold text-sm"
                    />
                  </div>

                  {groupDetail.students.length === 0 ? (
                    <p className="text-sm text-[var(--muted)]">Guruhda o‘quvchi yo‘q.</p>
                  ) : (
                    <>
                      <div className="divide-y divide-[var(--line)]">
                        {groupDetail.students.map((st) => {
                          const currentStatus = attendanceMap[st.id] ?? 'Keldi';
                          return (
                            <div
                              key={st.id}
                              className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                            >
                              <div>
                                <b className="block text-[15px]">{st.full_name}</b>
                              </div>
                              <div className="flex gap-2">
                                {(['Keldi', 'Kelmadi', 'Sababli'] as const).map((statusOption) => {
                                  const active = currentStatus === statusOption;
                                  let activeStyle =
                                    'bg-[var(--brand)] text-[var(--on)] border-[var(--brand)]';
                                  if (active && statusOption === 'Keldi') {
                                    activeStyle = 'bg-[#0a8f5b] text-white border-[#0a8f5b]';
                                  } else if (active && statusOption === 'Kelmadi') {
                                    activeStyle =
                                      'bg-[var(--err)] text-white border-[var(--err)]';
                                  } else if (active && statusOption === 'Sababli') {
                                    activeStyle = 'bg-[#f0a81a] text-[#150f26] border-[#f0a81a]';
                                  }
                                  return (
                                    <button
                                      key={statusOption}
                                      type="button"
                                      onClick={() =>
                                        setAttendanceMap((prev) => ({
                                          ...prev,
                                          [st.id]: statusOption,
                                        }))
                                      }
                                      className={`px-3.5 py-2 rounded-[10px] border text-xs sm:text-sm font-bold transition ${
                                        active
                                          ? activeStyle
                                          : 'border-[var(--line)] hover:bg-[var(--tint)]'
                                      }`}
                                    >
                                      {statusOption}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex justify-end mt-5 pt-4 border-t border-[var(--line)]">
                        <button
                          type="button"
                          disabled={savingAttendance}
                          onClick={handleSaveAttendance}
                          className="px-6 py-3 rounded-[14px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm hover:brightness-95 disabled:opacity-60 transition"
                        >
                          {savingAttendance ? 'Saqlanmoqda...' : 'Davomatni saqlash'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 3: CLASSWORK VA HOMEWORK */}
              {activeTab === 'tasks' && (
                <div className="grid gap-6">
                  <form
                    onSubmit={handleCreateTask}
                    className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-4"
                  >
                    <h2 className="text-[19px] font-bold m-0">Yangi topshiriq joylash</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Turi
                        </label>
                        <select
                          value={taskType}
                          onChange={(e) => setTaskType(e.target.value as TaskType)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        >
                          <option value="Homework">Homework</option>
                          <option value="Classwork">Classwork</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Sarlavha
                        </label>
                        <input
                          type="text"
                          placeholder="Masalan: Reading Module 2 Practice"
                          value={taskTitle}
                          onChange={(e) => setTaskTitle(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                          Topshirish muddati
                        </label>
                        <input
                          type="date"
                          value={taskDueDate}
                          onChange={(e) => setTaskDueDate(e.target.value)}
                          className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2.5 text-sm font-semibold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
                        Ko‘rsatmalar
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Topshiriq shartlari va tushuntirish..."
                        value={taskInstructions}
                        onChange={(e) => setTaskInstructions(e.target.value)}
                        className="w-full bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] p-3 text-sm"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--bg)] text-sm font-bold cursor-pointer hover:bg-[var(--tint)] transition">
                        <Upload className="w-4 h-4 text-[var(--brand)]" />
                        <span>
                          {taskFile ? taskFile.name : 'Fayl biriktirish (PDF, DOC, Rasm)'}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,image/*"
                          className="hidden"
                          onChange={(e) => setTaskFile(e.target.files?.[0] ?? null)}
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={creatingTask}
                        className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm flex items-center gap-2 hover:brightness-95 disabled:opacity-60 transition"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{creatingTask ? 'Yuklanmoqda...' : 'Topshiriqni joylash'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Posted Tasks & Submissions */}
                  {groupDetail.tasks.length === 0 ? (
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center text-[var(--muted)]">
                      Hozircha topshiriq joylanmagan.
                    </div>
                  ) : (
                    <div className="grid gap-5">
                      {groupDetail.tasks.map((task) => {
                        const taskSubs = groupDetail.submissions.filter(
                          (s) => s.task_id === task.id,
                        );
                        return (
                          <div
                            key={task.id}
                            className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--line)]">
                              <div>
                                <div className="text-xs font-bold text-[var(--brand)] mb-1">
                                  {task.type}
                                  {task.due_date ? ` · Muddat: ${task.due_date}` : ''}
                                </div>
                                <h3 className="text-[20px] font-bold m-0">{task.title}</h3>
                                {task.instructions && (
                                  <p className="text-sm text-[var(--muted)] mt-1 mb-0">
                                    {task.instructions}
                                  </p>
                                )}
                              </div>

                              {task.file_url && (
                                <a
                                  href={task.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3.5 py-2 rounded-[12px] bg-[var(--tint)] text-[var(--brand)] font-bold text-xs flex items-center gap-1.5 hover:brightness-95"
                                >
                                  <span>{task.file_name || 'Biriktirilgan fayl'}</span>
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>

                            <div className="mt-4">
                              <b className="text-sm block mb-2.5">
                                O‘quvchilar javoblari ({taskSubs.length})
                              </b>
                              {taskSubs.length === 0 ? (
                                <p className="text-sm text-[var(--muted)] m-0">
                                  Hali javob yuborilmagan.
                                </p>
                              ) : (
                                <div className="grid gap-3">
                                  {taskSubs.map((sub) => {
                                    const st = studentById.get(sub.student_id);
                                    return (
                                      <div
                                        key={sub.id}
                                        className="border border-[var(--line)] rounded-[14px] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                                      >
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <b>{st?.full_name ?? 'O‘quvchi'}</b>
                                            {sub.coins_awarded && (
                                              <span className="text-xs font-bold text-[#0a8f5b] bg-[#e9faf1] px-2 py-0.5 rounded-md">
                                                +5 Coin berilgan
                                              </span>
                                            )}
                                          </div>
                                          {sub.notes && (
                                            <p className="text-sm text-[var(--muted)] m-0 mt-1">
                                              {sub.notes}
                                            </p>
                                          )}
                                          {sub.file_url && (
                                            <a
                                              href={sub.file_url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand)] mt-1.5 hover:underline"
                                            >
                                              <span>
                                                Yuklangan faylni ochish:{' '}
                                                {sub.file_name || 'Fayl'}
                                              </span>
                                              <ExternalLink className="w-3.5 h-3.5" />
                                            </a>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                                          <input
                                            type="text"
                                            placeholder="Baho (masalan: 95%)"
                                            value={gradeDrafts[sub.id] ?? ''}
                                            onChange={(e) =>
                                              setGradeDrafts((prev) => ({
                                                ...prev,
                                                [sub.id]: e.target.value,
                                              }))
                                            }
                                            className="w-36 bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[10px] px-3 py-2 text-sm font-semibold"
                                          />
                                          <input
                                            type="text"
                                            placeholder="O‘qituvchi izohi..."
                                            value={feedbackDrafts[sub.id] ?? ''}
                                            onChange={(e) =>
                                              setFeedbackDrafts((prev) => ({
                                                ...prev,
                                                [sub.id]: e.target.value,
                                              }))
                                            }
                                            className="w-52 bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[10px] px-3 py-2 text-sm"
                                          />
                                          <button
                                            type="button"
                                            disabled={gradingId === sub.id}
                                            onClick={() => handleGradeAndAward(sub)}
                                            className={`px-4 py-2 rounded-[10px] font-bold text-xs sm:text-sm flex items-center gap-1.5 transition whitespace-nowrap ${
                                              sub.coins_awarded
                                                ? 'bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)]'
                                                : 'bg-[#0a8f5b] text-white hover:brightness-95'
                                            }`}
                                          >
                                            {sub.coins_awarded ? (
                                              <>
                                                <CheckCircle2 className="w-4 h-4" />
                                                <span>Bahoni saqlash</span>
                                              </>
                                            ) : (
                                              <>
                                                <Coins className="w-4 h-4" />
                                                <span>Tasdiqlash va +5 Coin berish</span>
                                              </>
                                            )}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: SINF REYTINGI */}
              {activeTab === 'leaderboard' && (
                <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] overflow-hidden">
                  {rankedStudents.length === 0 ? (
                    <div className="p-8 text-center text-[var(--muted)]">
                      Guruhda hali o‘quvchilar yo‘q.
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
                          {rankedStudents.map((st, idx) => (
                            <tr key={st.id} className="hover:bg-[var(--bg)]/60">
                              <td className="py-3.5 px-5 font-extrabold tabular-nums">
                                <span className="inline-flex items-center gap-1.5">
                                  #{idx + 1}
                                  {idx === 0 && <Award className="w-4 h-4 text-[#f0a81a]" />}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 font-bold">{st.full_name}</td>
                              <td className="py-3.5 px-5 text-right font-extrabold text-[var(--brand)] tabular-nums">
                                {st.coins} coins
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
