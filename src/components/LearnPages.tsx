import { useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  MapPin,
  RotateCw,
  Sparkles,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { ROADMAP_TOPICS, SAT_QUESTIONS, VOCAB_CARDS } from '../utils/satBank';
import type { ApexUser, NavPage, SatQuestion, UserProgress } from '../types';
import { submitStudentTask, type StudentDashboardData } from '../utils/api';
import { getLessonsForDate, getNextLessonDate } from '../utils/storage';
import { DesmosCalculator } from './DesmosCalculator';

interface ProgressUpdateProps {
  progress: UserProgress;
  onUpdateProgress: (updater: (prev: UserProgress) => UserProgress) => void;
  onToast: (message: string) => void;
}

interface AssessmentPageProps extends ProgressUpdateProps {
  customQuestions?: SatQuestion[];
}

/* ---------------- 1. ROADMAP PAGE ---------------- */
export function RoadmapPage({ progress, onUpdateProgress, onToast }: ProgressUpdateProps) {
  const [domainFilter, setDomainFilter] = useState<'All' | 'Reading & Writing' | 'Math'>('All');

  const filteredTopics = useMemo(
    () =>
      domainFilter === 'All'
        ? ROADMAP_TOPICS
        : ROADMAP_TOPICS.filter((t) => t.domain === domainFilter),
    [domainFilter],
  );

  const completedCount = progress.completedTopicIds.length;
  const pct = Math.round((completedCount / ROADMAP_TOPICS.length) * 100);

  function toggleTopic(topicId: string, xpReward: number, pointsReward: number) {
    const alreadyDone = progress.completedTopicIds.includes(topicId);
    onUpdateProgress((prev) => {
      if (alreadyDone) {
        return {
          ...prev,
          xp: Math.max(0, prev.xp - xpReward),
          points: Math.max(0, prev.points - pointsReward),
          completedTopicIds: prev.completedTopicIds.filter((id) => id !== topicId),
        };
      }
      return {
        ...prev,
        xp: prev.xp + xpReward,
        points: prev.points + pointsReward,
        coins: prev.coins + pointsReward,
        streak: Math.max(1, prev.streak),
        completedTopicIds: [...prev.completedTopicIds, topicId],
      };
    });
    onToast(
      alreadyDone
        ? 'Mavzu belgisi olib tashlandi.'
        : `Mavzu yakunlandi! +${xpReward} XP va +${pointsReward} Points`,
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] m-0">
            SAT O‘quv Yo‘l Xaritasi
          </h1>
          <p className="text-[var(--muted)] m-0 mt-1 text-sm">
            Digital SAT dasturi · {ROADMAP_TOPICS.length} ta moduldan {completedCount} tasi
            yakunlandi ({pct}%)
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[var(--surface)] border border-[var(--line)] rounded-[14px]">
          {(['All', 'Reading & Writing', 'Math'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setDomainFilter(tab)}
              className={`px-3.5 py-2 rounded-[10px] text-sm font-bold transition whitespace-nowrap shrink-0 ${
                domainFilter === tab
                  ? 'bg-[var(--brand)] text-[var(--on)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {tab === 'All' ? 'Barchasi' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 mb-5">
        <div className="flex items-center justify-between text-sm font-bold mb-2">
          <span>Umumiy o‘zlashtirish darajasi</span>
          <span className="tabular-nums text-[var(--brand)]">{pct}%</span>
        </div>
        <div className="h-3 rounded-full bg-[var(--tint)] overflow-hidden">
          <div
            className="h-full bg-[var(--brand)] rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTopics.map((topic, index) => {
          const done = progress.completedTopicIds.includes(topic.id);
          return (
            <div
              key={topic.id}
              className={`bg-[var(--surface)] border rounded-[22px] p-5 flex flex-col justify-between gap-4 ${
                done ? 'border-[var(--brand)]' : 'border-[var(--line)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)] font-semibold mb-2">
                  <span>
                    {String(index + 1).padStart(2, '0')} · {topic.domain} · {topic.duration}
                  </span>
                  <span className="text-[var(--brand)] font-bold tabular-nums">
                    +{topic.xpReward} XP
                  </span>
                </div>
                <h2 className="text-[19px] font-bold m-0">{topic.title}</h2>
                <p className="text-sm text-[var(--muted)] mt-1 mb-3">{topic.subtitle}</p>
                <ul className="grid gap-1.5 text-sm text-[var(--ink)]/90 pl-4 list-disc m-0">
                  {topic.keyTakeaways.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => toggleTopic(topic.id, topic.xpReward, topic.pointsReward)}
                className={`w-full rounded-[14px] py-2.5 px-4 font-bold text-sm flex items-center justify-center gap-2 transition ${
                  done
                    ? 'bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)]'
                    : 'bg-[var(--brand)] text-[var(--on)] hover:brightness-95'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{done ? 'Tugatildi' : 'Tugatilgan deb belgilash'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- 2. CLASSROOM PAGE ---------------- */
interface ClassroomPageProps extends ProgressUpdateProps {
  user: ApexUser;
  studentData?: StudentDashboardData | null;
  onRefreshStudentData?: () => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

export function ClassroomPage({
  user,
  studentData,
  onRefreshStudentData,
  progress,
  onUpdateProgress,
  onNavigate,
  onToast,
}: ClassroomPageProps) {
  const [checkedIn, setCheckedIn] = useState(false);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [fileDraft, setFileDraft] = useState<Record<string, File | null>>({});
  const [submittingTaskId, setSubmittingTaskId] = useState<string | null>(null);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const nextDate = useMemo(() => getNextLessonDate(today, user.g), [today, user.g]);
  const nextLessons = useMemo(() => getLessonsForDate(nextDate, user.g), [nextDate, user.g]);
  const upcoming = nextLessons[0];

  const weeklyClasses = useMemo(() => {
    const items: { date: Date; label: string; lesson: ReturnType<typeof getLessonsForDate>[0] }[] =
      [];
    for (let i = 0; i < 14; i += 1) {
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const list = getLessonsForDate(dt, user.g);
      if (list.length > 0) {
        items.push({
          date: dt,
          label: dt.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }),
          lesson: list[0],
        });
      }
    }
    return items.slice(0, 5);
  }, [today, user.g]);

  function handleCheckIn() {
    if (checkedIn) return;
    setCheckedIn(true);
    onUpdateProgress((prev) => ({
      ...prev,
      xp: prev.xp + 30,
      points: prev.points + 15,
      coins: prev.coins + 15,
      streak: prev.streak + 1,
    }));
    onToast('Attendance recorded! +30 XP, Streak updated.');
  }

  function toggleHomework(key: string) {
    const done = progress.completedHomeworkKeys.includes(key);
    onUpdateProgress((prev) => ({
      ...prev,
      xp: done ? Math.max(0, prev.xp - 20) : prev.xp + 20,
      points: done ? Math.max(0, prev.points - 10) : prev.points + 10,
      completedHomeworkKeys: done
        ? prev.completedHomeworkKeys.filter((k) => k !== key)
        : [...prev.completedHomeworkKeys, key],
    }));
    if (!done) onToast('Homework marked complete! +20 XP');
  }

  async function handleTaskSubmit(taskId: string) {
    const targetGroupId = studentData?.groups[0]?.id;
    if (!targetGroupId) return;
    setSubmittingTaskId(taskId);
    try {
      await submitStudentTask(targetGroupId, taskId, user.name, {
        notes: notesDraft[taskId] ?? '',
        file: fileDraft[taskId] ?? null,
      });
      setFileDraft((prev) => ({ ...prev, [taskId]: null }));
      onToast('Topshiriq javobi yuborildi!');
      if (onRefreshStudentData) await onRefreshStudentData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Yuborishda xatolik.');
    } finally {
      setSubmittingTaskId(null);
    }
  }

  const assignedGroup = studentData?.groups[0];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.03em] m-0">
            Classroom
          </h1>
          <p className="text-[var(--muted)] m-0 mt-1">
            {assignedGroup
              ? `${assignedGroup.name} · ${assignedGroup.lesson_days} · ${assignedGroup.lesson_time}`
              : `${user.g || 'Group A'} · Schedule, live room check-in, and homework checklist`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('assessment')}
          className="bg-[var(--surface)] border border-[var(--line)] rounded-[14px] px-4 py-2.5 font-bold text-sm hover:bg-[var(--tint)] transition"
        >
          Open practice drills
        </button>
      </div>

      {/* Teacher-posted Classwork & Homework */}
      {studentData && (
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 mb-5">
          <h2 className="text-[19px] font-bold mt-0 mb-3">Classwork & Homework Tasks</h2>
          {studentData.tasks.length === 0 ? (
            <p className="text-sm text-[var(--muted)] m-0">
              O‘qituvchi tomonidan hali topshiriq joylanmagan.
            </p>
          ) : (
            <div className="grid gap-4">
              {studentData.tasks.map((task) => {
                const sub = studentData.submissions.find((s) => s.task_id === task.id);
                return (
                  <div
                    key={task.id}
                    className="border border-[var(--line)] rounded-[16px] p-4 grid gap-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-[var(--brand)] block mb-0.5">
                          {task.type}
                          {task.due_date ? ` · Due: ${task.due_date}` : ''}
                        </span>
                        <b className="text-[16px]">{task.title}</b>
                        {task.instructions && (
                          <p className="text-sm text-[var(--muted)] m-0 mt-1">
                            {task.instructions}
                          </p>
                        )}
                      </div>

                      {task.file_url && (
                        <a
                          href={task.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-[10px] bg-[var(--tint)] text-[var(--brand)] font-bold text-xs flex items-center gap-1.5"
                        >
                          <span>{task.file_name || 'Material'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    {sub && (
                      <div className="text-xs bg-[var(--bg)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <b>Yuborilgan</b>
                          {sub.file_name ? ` · ${sub.file_name}` : ''}
                          {sub.grade ? ` · Baho: ${sub.grade}` : ''}
                        </span>
                        {sub.coins_awarded && (
                          <span className="font-bold text-[#0a8f5b]">+5 Coin olindi!</span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        placeholder="Izoh yoki javob..."
                        value={notesDraft[task.id] ?? sub?.notes ?? ''}
                        onChange={(e) =>
                          setNotesDraft((prev) => ({ ...prev, [task.id]: e.target.value }))
                        }
                        className="flex-1 min-w-[180px] bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2 text-sm"
                      />
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-[var(--line)] bg-[var(--bg)] text-xs font-bold cursor-pointer hover:bg-[var(--tint)]">
                        <Upload className="w-3.5 h-3.5 text-[var(--brand)]" />
                        <span>{fileDraft[task.id]?.name ?? 'Fayl tanlash'}</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,image/*"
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
                        disabled={submittingTaskId === task.id}
                        onClick={() => handleTaskSubmit(task.id)}
                        className="px-4 py-2 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-xs sm:text-sm hover:brightness-95 disabled:opacity-60"
                      >
                        {submittingTaskId === task.id
                          ? 'Yuklanmoqda...'
                          : sub
                            ? 'Qayta yuborish'
                            : 'Topshirish'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {upcoming && (
        <div
          className="rounded-[22px] p-6 text-white mb-5 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5 items-center"
          style={{
            background: 'linear-gradient(150deg, #7a38e6, var(--brand2))',
          }}
        >
          <div>
            <small className="font-bold opacity-90 flex items-center gap-2 text-xs">
              <Video className="w-4 h-4" />
              <span>Upcoming Session</span>
            </small>
            <h2 className="text-[24px] sm:text-[30px] font-extrabold mt-2 mb-1">{upcoming.ti}</h2>
            <p className="opacity-90 m-0 text-sm">{upcoming.su}</p>
            <div className="flex flex-wrap gap-4 mt-4 text-sm font-semibold opacity-95">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                {nextDate.toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })}{' '}
                · {upcoming.tm}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                {upcoming.room}
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                {upcoming.instructor}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3">
            <button
              type="button"
              onClick={handleCheckIn}
              className="rounded-[14px] py-3.5 px-5 bg-white text-[#4A1BA6] font-bold text-sm hover:brightness-95 transition flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{checkedIn ? 'Checked in for class' : 'Check in & earn +30 XP'}</span>
            </button>
            <a
              href="https://t.me/Xvlseta"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-[14px] py-3 px-5 bg-white/15 border border-white/30 text-white font-bold text-sm hover:bg-white/25 transition flex items-center justify-center gap-2"
            >
              <span>Message instructor on Telegram</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      )}

      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6">
        <h2 className="text-[19px] font-bold mt-0 mb-4">Upcoming Classes & Homework</h2>
        <div className="divide-y divide-[var(--line)]">
          {weeklyClasses.map(({ date, label, lesson }) => {
            const hwKey = date.toISOString().slice(0, 10);
            const hwDone = progress.completedHomeworkKeys.includes(hwKey);
            return (
              <div
                key={hwKey}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[var(--muted)] font-semibold mb-1">
                    {label} · {lesson.tm} · {lesson.room}
                  </div>
                  <b className="block text-[16px]">{lesson.ti}</b>
                  <small className="text-[var(--muted)] block mt-0.5">
                    Homework: {lesson.homework}
                  </small>
                </div>
                <button
                  type="button"
                  onClick={() => toggleHomework(hwKey)}
                  className={`px-4 py-2 rounded-[12px] font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 transition ${
                    hwDone
                      ? 'bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)]'
                      : 'border border-[var(--line)] hover:bg-[var(--tint)]'
                  }`}
                >
                  {hwDone ? 'Homework done' : 'Complete homework (+20 XP)'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 3. ASSESSMENT / QUESTION BANK PAGE ---------------- */
export function AssessmentPage({
  progress,
  onUpdateProgress,
  onToast,
  customQuestions = [],
}: AssessmentPageProps) {
  const [sectionFilter, setSectionFilter] = useState<'All' | 'Reading & Writing' | 'Math'>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<
    'All' | 'Foundation' | 'Medium' | 'Hard'
  >('All');
  const [onlyMistakes, setOnlyMistakes] = useState(false);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});
  const [eliminated, setEliminated] = useState<Record<string, number[]>>({});
  const [openDesmosId, setOpenDesmosId] = useState<string | null>(null);

  const allQuestions = useMemo(() => {
    const map = new Map<string, SatQuestion>();
    customQuestions.forEach((q) => map.set(q.id, q));
    SAT_QUESTIONS.forEach((q) => {
      if (!map.has(q.id)) map.set(q.id, q);
    });
    return Array.from(map.values());
  }, [customQuestions]);

  const questions = useMemo(() => {
    return allQuestions.filter((q) => {
      if (sectionFilter !== 'All' && q.section !== sectionFilter) return false;
      if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter) return false;
      if (onlyMistakes) {
        if (!submitted[q.id] || answers[q.id] === q.correctIndex) return false;
      }
      return true;
    });
  }, [allQuestions, answers, difficultyFilter, onlyMistakes, sectionFilter, submitted]);

  function submitQuestion(qId: string, correctIndex: number) {
    if (answers[qId] === undefined) {
      onToast('Avval javob variantini tanlang.');
      return;
    }
    if (submitted[qId]) return;
    const isCorrect = answers[qId] === correctIndex;
    setSubmitted((prev) => ({ ...prev, [qId]: true }));
    if (isCorrect) {
      onUpdateProgress((prev) => ({
        ...prev,
        xp: prev.xp + 25,
        points: prev.points + 15,
        coins: prev.coins + 15,
      }));
      onToast('To‘g‘ri javob! +25 XP va +15 Points');
    } else {
      onUpdateProgress((prev) => ({
        ...prev,
        xp: prev.xp + 5,
      }));
      onToast('Izohni o‘rganib chiqing (+5 XP mashq uchun).');
    }
  }

  function toggleEliminate(qId: string, optIdx: number) {
    setEliminated((prev) => {
      const list = prev[qId] ?? [];
      return {
        ...prev,
        [qId]: list.includes(optIdx) ? list.filter((i) => i !== optIdx) : [...list, optIdx],
      };
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] m-0">
            SAT Savollar Banki & Mashqlar
          </h1>
          <p className="text-[var(--muted)] m-0 mt-1 text-sm">
            {allQuestions.length} ta Digital SAT savoli · Desmos yechimi va qadam-baqadam izohlar ·
            XP: {progress.xp}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[var(--surface)] border border-[var(--line)] rounded-[14px]">
            {(['All', 'Reading & Writing', 'Math'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSectionFilter(tab)}
                className={`px-3 py-1.5 rounded-[10px] text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 ${
                  sectionFilter === tab
                    ? 'bg-[var(--brand)] text-[var(--on)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {tab === 'All' ? 'Barchasi' : tab}
              </button>
            ))}
          </div>

          <select
            value={difficultyFilter}
            onChange={(e) =>
              setDifficultyFilter(e.target.value as 'All' | 'Foundation' | 'Medium' | 'Hard')
            }
            className="bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3 py-2 text-xs sm:text-sm font-bold"
          >
            <option value="All">Barcha daraja</option>
            <option value="Foundation">Foundation</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyMistakes((v) => !v)}
            className={`px-3 py-2 rounded-[12px] border text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 ${
              onlyMistakes
                ? 'bg-[#fdecec] border-[var(--err)] text-[var(--err)]'
                : 'bg-[var(--surface)] border-[var(--line)] text-[var(--muted)]'
            }`}
          >
            Faqat xatolar
          </button>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center text-[var(--muted)]">
          Tanlangan filtr bo‘yicha savollar topilmadi.
        </div>
      ) : (
        <div className="grid gap-5">
          {questions.map((q, idx) => {
            const picked = answers[q.id];
            const isChecked = !!submitted[q.id];
            const isRight = picked === q.correctIndex;
            const desmosOpen = openDesmosId === q.id;

            return (
              <div
                key={q.id}
                className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)] font-semibold mb-3">
                  <span>
                    Savol {idx + 1} · {q.section} · {q.domain}
                    {q.isCustom ? ' · Admin qo‘shgan' : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    {q.section === 'Math' && (
                      <button
                        type="button"
                        onClick={() => setOpenDesmosId(desmosOpen ? null : q.id)}
                        className="px-2.5 py-1 rounded-[8px] bg-[var(--tint)] text-[var(--brand)] font-bold inline-flex items-center gap-1"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                        <span>{desmosOpen ? 'Desmosni yopish' : 'Desmosda yechish'}</span>
                      </button>
                    )}
                    <span className="font-bold">{q.difficulty}</span>
                  </div>
                </div>

                {desmosOpen && (
                  <div className="mb-4 p-3.5 rounded-[16px] border border-[var(--brand)]/40 bg-[var(--bg)]">
                    <DesmosCalculator
                      initialExpressions={
                        q.desmosExpr ? q.desmosExpr.split('\n').filter(Boolean) : undefined
                      }
                      compact
                    />
                  </div>
                )}

                {q.passage && (
                  <blockquote className="m-0 mb-4 p-4 rounded-[14px] bg-[var(--bg)] border border-[var(--line)] text-[15px] leading-relaxed whitespace-pre-line">
                    {q.passage}
                  </blockquote>
                )}

                <p className="font-bold text-[16px] m-0 mb-4">{q.prompt}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
                  {q.options.map((opt, optIdx) => {
                    const selected = picked === optIdx;
                    const isCrossed = (eliminated[q.id] ?? []).includes(optIdx);
                    const letter = String.fromCharCode(65 + optIdx);
                    let style = isCrossed
                      ? 'border-[var(--line)] opacity-45 line-through'
                      : 'border-[var(--line)] hover:bg-[var(--tint)]';
                    if (selected && !isChecked) {
                      style = 'border-[var(--brand)] bg-[var(--tint)]';
                    } else if (isChecked && optIdx === q.correctIndex) {
                      style = 'border-[#0a8f5b] bg-[#e9faf1] text-[#065f3d]';
                    } else if (isChecked && selected && optIdx !== q.correctIndex) {
                      style = 'border-[var(--err)] bg-[#fdecec] text-[#8f2424]';
                    }

                    return (
                      <div key={`${q.id}-opt-${optIdx}`} className="flex items-stretch gap-1.5">
                        <button
                          type="button"
                          disabled={isChecked}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={`flex-1 text-left border rounded-[14px] px-4 py-3 font-semibold text-sm flex items-center gap-3 transition ${style}`}
                        >
                          <span className="w-7 h-7 rounded-lg border border-current/25 grid place-items-center text-xs font-extrabold shrink-0">
                            {letter}
                          </span>
                          <span>{opt}</span>
                        </button>
                        {!isChecked && (
                          <button
                            type="button"
                            title="Variantni chizib tashlash"
                            onClick={() => toggleEliminate(q.id, optIdx)}
                            className={`px-2 rounded-[12px] border text-xs transition shrink-0 ${
                              isCrossed
                                ? 'bg-[#fdecec] border-[var(--err)] text-[var(--err)]'
                                : 'border-[var(--line)] text-[var(--muted)] hover:bg-[var(--bg)]'
                            }`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <button
                    type="button"
                    disabled={isChecked}
                    onClick={() => submitQuestion(q.id, q.correctIndex)}
                    className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm disabled:opacity-50 hover:brightness-95 transition flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>{isChecked ? 'Tekshirildi' : 'Javobni tekshirish'}</span>
                  </button>
                </div>

                {isChecked && (
                  <div className="mt-4 p-4 rounded-[14px] bg-[var(--bg)] border border-[var(--line)] text-sm">
                    <b className={isRight ? 'text-[#0a8f5b]' : 'text-[var(--err)]'}>
                      {isRight ? 'To‘g‘ri javob (+25 XP)' : 'Noto‘g‘ri javob'}
                    </b>
                    <p className="m-0 mt-1 text-[var(--muted)]">{q.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- 4. VOCABULARY PAGE ---------------- */
export function VocabularyPage({ progress, onUpdateProgress, onToast }: ProgressUpdateProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card = VOCAB_CARDS[index];
  const isMastered = progress.masteredWordIds.includes(card.id);

  function toggleMastered() {
    onUpdateProgress((prev) => {
      if (isMastered) {
        return {
          ...prev,
          xp: Math.max(0, prev.xp - 15),
          points: Math.max(0, prev.points - 10),
          masteredWordIds: prev.masteredWordIds.filter((id) => id !== card.id),
        };
      }
      return {
        ...prev,
        xp: prev.xp + 15,
        points: prev.points + 10,
        coins: prev.coins + 10,
        masteredWordIds: [...prev.masteredWordIds, card.id],
      };
    });
    if (!isMastered) onToast(`"${card.word}" so‘zi o‘zlashtirildi! +15 XP`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] m-0">
            SAT Vocabulary
          </h1>
          <p className="text-[var(--muted)] m-0 mt-1 text-sm">
            Words in Context uchun muhim so‘zlar · {VOCAB_CARDS.length} tadan{' '}
            {progress.masteredWordIds.length} tasi o‘zlashtirildi
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-5">
        {/* Flashcard */}
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-6 flex flex-col justify-between min-h-[320px]">
          <div className="flex items-center justify-between text-xs text-[var(--muted)] font-semibold">
            <span>
              Karta {index + 1} / {VOCAB_CARDS.length} · {card.pos}
            </span>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="text-[var(--brand)] font-bold flex items-center gap-1.5 hover:underline"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{flipped ? 'So‘zni ko‘rish' : 'Ma’nosini ochish'}</span>
            </button>
          </div>

          <div
            onClick={() => setFlipped((f) => !f)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFlipped((f) => !f);
              }
            }}
            className="my-6 py-8 px-5 rounded-[18px] bg-[var(--tint)] border border-[var(--brand)]/30 text-center cursor-pointer select-none"
          >
            {!flipped ? (
              <>
                <h2 className="text-[32px] sm:text-[40px] font-extrabold tracking-tight m-0">
                  {card.word}
                </h2>
                <p className="text-sm text-[var(--muted)] mt-2 mb-0">
                  Tarif va SAT kontekst gapini ko‘rish uchun bosing
                </p>
              </>
            ) : (
              <div className="text-left max-w-lg mx-auto">
                <h3 className="text-xl font-extrabold m-0 mb-2">{card.word}</h3>
                <p className="font-semibold m-0 mb-3">{card.definition}</p>
                <p className="text-sm text-[var(--muted)] italic m-0 mb-3">“{card.example}”</p>
                <p className="text-xs font-bold text-[var(--brand)] m-0">
                  Sinonimlar: {card.synonyms.join(' · ')}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setIndex((i) => (i - 1 + VOCAB_CARDS.length) % VOCAB_CARDS.length);
                }}
                className="px-4 py-2.5 rounded-[12px] border border-[var(--line)] font-bold text-sm hover:bg-[var(--tint)]"
              >
                Oldingi
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setIndex((i) => (i + 1) % VOCAB_CARDS.length);
                }}
                className="px-4 py-2.5 rounded-[12px] border border-[var(--line)] font-bold text-sm hover:bg-[var(--tint)]"
              >
                Keyingi
              </button>
            </div>

            <button
              type="button"
              onClick={toggleMastered}
              className={`px-4 py-2.5 rounded-[12px] font-bold text-sm flex items-center gap-2 transition ${
                isMastered
                  ? 'bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)]'
                  : 'bg-[var(--brand)] text-[var(--on)] hover:brightness-95'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{isMastered ? 'O‘zlashtirildi' : 'O‘zlashtirildi (+15 XP)'}</span>
            </button>
          </div>
        </div>

        {/* Word Deck List */}
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5">
          <div className="flex items-center gap-2.5 mb-3">
            <BookOpen className="w-5 h-5 text-[var(--brand)]" />
            <h2 className="text-[18px] font-bold m-0">So‘zlar ro‘yxati</h2>
          </div>
          <div className="grid gap-1.5">
            {VOCAB_CARDS.map((item, idx) => {
              const active = idx === index;
              const mastered = progress.masteredWordIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setIndex(idx);
                    setFlipped(false);
                  }}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-[12px] text-left font-semibold text-sm transition ${
                    active ? 'bg-[var(--brand)] text-[var(--on)]' : 'hover:bg-[var(--tint)]'
                  }`}
                >
                  <span>{item.word}</span>
                  <span className="text-xs opacity-80">{mastered ? 'O‘zlashtirildi' : item.pos}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
