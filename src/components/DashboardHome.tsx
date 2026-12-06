import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coins,
  FileText,
  Flame,
  GraduationCap,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import type { ApexUser, GoalScores, GroupRecord, NavPage, UserProgress } from '../types';
import {
  getEnglishLevel,
  getFirstName,
  getLessonsForDate,
  getNextLessonDate,
  hasHomeworkDue,
} from '../utils/storage';

interface DashboardHomeProps {
  user: ApexUser;
  profileCoins?: number;
  assignedGroups?: GroupRecord[];
  goals: GoalScores;
  onSaveGoals: (goals: GoalScores) => void;
  examDate: string;
  onChangeExamDate: (date: string) => void;
  telegramSent: boolean;
  onDismissTelegram: () => void;
  progress: UserProgress;
  onNavigate: (page: NavPage) => void;
  onToast: (message: string) => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const GOAL_LIMITS: Record<keyof GoalScores, { min: number; max: number; label: string }> = {
  o: { min: 400, max: 1600, label: 'Overall' },
  e: { min: 200, max: 800, label: 'English' },
  m: { min: 200, max: 800, label: 'Math' },
};

export function DashboardHome({
  user,
  profileCoins = 0,
  assignedGroups = [],
  goals,
  onSaveGoals,
  examDate,
  onChangeExamDate,
  telegramSent,
  onDismissTelegram,
  progress,
  onNavigate,
  onToast,
}: DashboardHomeProps) {
  const [editingGoal, setEditingGoal] = useState(false);
  const [draftGoal, setDraftGoal] = useState<GoalScores>(goals);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date(today));

  const firstName = getFirstName(user.name);
  const levelInfo = getEnglishLevel(progress.xp);

  const telegramMessage = `Apex SAT registration\nName: ${user.name}\nPhone: ${user.phone}${
    user.email ? `\nEmail: ${user.email}` : ''
  }\nGroup: ${user.g || '-'}`;
  const telegramHref = `https://t.me/Xvlseta?text=${encodeURIComponent(telegramMessage)}`;

  function handleGoalButton() {
    if (editingGoal) {
      const sanitized: GoalScores = { o: '', e: '', m: '' };
      (Object.keys(GOAL_LIMITS) as (keyof GoalScores)[]).forEach((key) => {
        const parsed = parseInt(String(draftGoal[key]), 10);
        if (!Number.isNaN(parsed)) {
          const { min, max } = GOAL_LIMITS[key];
          sanitized[key] = Math.max(min, Math.min(max, parsed));
        }
      });
      onSaveGoals(sanitized);
      setDraftGoal(sanitized);
      onToast('Goal saved.');
      setEditingGoal(false);
    } else {
      setDraftGoal(goals);
      setEditingGoal(true);
    }
  }

  const countdownCopy = useMemo(() => {
    if (!examDate) {
      return {
        heading: 'Pick your exam date',
        sub: 'We’ll count the days for you.',
      };
    }
    const target = new Date(`${examDate}T00:00:00`);
    const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
    if (diffDays > 1) {
      return {
        heading: `${diffDays} days until your SAT`,
        sub: 'Plan a little every day.',
      };
    }
    if (diffDays === 1) {
      return {
        heading: 'Your SAT is tomorrow',
        sub: 'Rest well tonight.',
      };
    }
    if (diffDays === 0) {
      return {
        heading: 'Today is exam day. Good luck!',
        sub: 'You’ve prepared for this.',
      };
    }
    return {
      heading: 'That date has passed',
      sub: 'Pick your next exam date.',
    };
  }, [examDate, today]);

  const nextLessonDate = useMemo(() => getNextLessonDate(today, user.g), [today, user.g]);
  const nextLessons = useMemo(
    () => getLessonsForDate(nextLessonDate, user.g),
    [nextLessonDate, user.g],
  );
  const nextLesson = nextLessons[0];
  const daysToNextLesson = Math.round((nextLessonDate.getTime() - today.getTime()) / 86400000);

  const selectedLessons = useMemo(
    () => getLessonsForDate(selectedDate, user.g),
    [selectedDate, user.g],
  );

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = calendarMonth.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

    return Array.from({ length: totalCells }, (_, idx) => {
      const date = new Date(year, month, idx - firstWeekday + 1);
      const isOut = date.getMonth() !== month;
      const lessons = getLessonsForDate(date, user.g);
      const isMock = lessons.some((l) => l.t === 'mock');
      const isClass = lessons.some((l) => l.t === 'class');
      const isNext = date.getTime() === nextLessonDate.getTime();
      const isToday = date.getTime() === today.getTime();
      const isSelected = date.getTime() === selectedDate.getTime();
      const hwDue = !isOut && hasHomeworkDue(date, user.g);

      return { date, isOut, isMock, isClass, isNext, isToday, isSelected, hwDue };
    });
  }, [calendarMonth, nextLessonDate, selectedDate, today, user.g]);

  return (
    <div>
      {/* Header Row */}
      <div className="flex justify-between items-center gap-4 mb-5 flex-wrap">
        <h1 className="text-[28px] sm:text-[36px] lg:text-[42px] font-extrabold tracking-[-0.03em] m-0 text-balance">
          Welcome back, {firstName}
        </h1>
        <button
          type="button"
          onClick={handleGoalButton}
          className="bg-[var(--surface)] border border-[var(--line)] rounded-[14px] px-4 py-3 font-bold flex items-center gap-2 hover:bg-[var(--tint)] transition whitespace-nowrap shrink-0"
        >
          <Target className="w-5 h-5" />
          <span>{editingGoal ? 'Save goal' : 'Update goal'}</span>
        </button>
      </div>

      {/* Telegram Notification Banner */}
      {!telegramSent && (
        <div className="bg-[var(--tint)] border border-[var(--brand)] rounded-[22px] p-5 sm:p-6 mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <b className="text-[16px]">Send your details to your teacher</b>
            <p className="text-[var(--muted)] mt-1 mb-2 max-w-[52ch] text-sm">
              This opens Telegram with your name, phone and group already written. You decide
              whether to press Send there.
            </p>
            <small className="block whitespace-pre-line font-semibold text-xs sm:text-[13px] font-mono-num">
              {telegramMessage}
            </small>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 bg-[var(--brand)] text-[var(--on)] font-bold text-[15px] hover:brightness-95 transition whitespace-nowrap"
            >
              Send in Telegram
            </a>
            <button
              type="button"
              onClick={onDismissTelegram}
              className="bg-[var(--surface)] border border-[var(--line)] rounded-[14px] px-4 py-3 font-bold text-sm hover:bg-[var(--bg)] transition whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Row 1: Target Scores + SAT Countdown */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-5 mb-5">
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6">
          <div className="flex items-center gap-3.5 mb-4">
            <span className="w-[42px] h-[42px] rounded-[12px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center shrink-0">
              <Target className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-[19px] font-bold m-0">Target scores</h2>
              <p className="text-[var(--muted)] text-sm m-0">Where you’re aiming on test day</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {(Object.keys(GOAL_LIMITS) as (keyof GoalScores)[]).map((key, index) => {
              const cfg = GOAL_LIMITS[key];
              const isPrimary = index === 0;
              return (
                <div
                  key={key}
                  className={`rounded-[14px] p-2.5 sm:p-3.5 min-h-[92px] border ${
                    isPrimary
                      ? 'border-[var(--brand)] bg-[var(--tint)]'
                      : 'border-[var(--line)] bg-transparent'
                  }`}
                >
                  <small className="text-[var(--muted)] font-semibold text-xs sm:text-[13px]">
                    {cfg.label}
                  </small>
                  {editingGoal ? (
                    <input
                      type="number"
                      min={cfg.min}
                      max={cfg.max}
                      step={10}
                      aria-label={`${cfg.label} target`}
                      value={draftGoal[key]}
                      onChange={(e) =>
                        setDraftGoal((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className="w-full mt-1.5 font-extrabold text-[20px] sm:text-[22px] bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-[10px] px-2 py-1 tabular-nums"
                    />
                  ) : (
                    <b className="block text-[24px] sm:text-[30px] mt-1.5 font-extrabold tabular-nums">
                      {goals[key] || '—'}
                    </b>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="rounded-[22px] p-5 sm:p-6 text-white flex flex-col justify-between gap-3.5"
          style={{
            background: 'linear-gradient(150deg, #7a38e6, var(--brand2))',
          }}
        >
          <div>
            <small className="font-bold opacity-90 flex items-center gap-2 text-[13px]">
              <Calendar className="w-4 h-4" />
              <span>SAT countdown</span>
            </small>
          </div>
          <div>
            <h2 className="text-[24px] sm:text-[30px] leading-[1.12] tracking-[-0.02em] font-extrabold m-0 text-balance">
              {countdownCopy.heading}
            </h2>
            <p className="mt-1.5 mb-0 opacity-85 text-sm">{countdownCopy.sub}</p>
          </div>
          <input
            type="date"
            aria-label="Your exam date"
            value={examDate}
            onChange={(e) => onChangeExamDate(e.target.value)}
            className="w-full font-semibold text-white bg-white/15 border border-white/35 rounded-[12px] px-3.5 py-2.5 [color-scheme:dark]"
          />
        </div>
      </div>

      {/* 4 Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="flex items-center gap-3.5 rounded-[18px] p-4 border border-[#bfdcf7] bg-[#eef6ff] dark:bg-[var(--surface)] dark:border-[var(--line)]">
          <span className="w-[42px] h-[42px] rounded-[12px] grid place-items-center bg-white/70 dark:bg-[var(--tint)] text-[#1d5fa8] dark:text-[#7db7ff] shrink-0">
            <GraduationCap className="w-5 h-5" />
          </span>
          <div>
            <small className="block font-semibold text-[var(--muted)] text-xs">English level</small>
            <b className="block text-[22px] leading-tight text-[#1d5fa8] dark:text-[var(--ink)]">
              {levelInfo.current}
            </b>
            <i className="not-italic text-[13px] text-[var(--muted)]">Next: {levelInfo.next}</i>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[18px] p-4 border border-[#b7e8cf] bg-[#e9faf1] dark:bg-[var(--surface)] dark:border-[var(--line)]">
          <span className="w-[42px] h-[42px] rounded-[12px] grid place-items-center bg-white/70 dark:bg-[var(--tint)] text-[#0a8f5b] dark:text-[#4fe0a2] shrink-0">
            <Trophy className="w-5 h-5" />
          </span>
          <div>
            <small className="block font-semibold text-[var(--muted)] text-xs">XP</small>
            <b className="block text-[22px] leading-tight text-[#0a8f5b] dark:text-[var(--ink)] tabular-nums">
              {progress.xp}
            </b>
            <i className="not-italic text-[13px] text-[var(--muted)]">Earn XP in lessons</i>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[18px] p-4 border border-[#d1bff5] bg-[#efe8fd] dark:bg-[var(--surface)] dark:border-[var(--line)]">
          <span className="w-[42px] h-[42px] rounded-[12px] grid place-items-center bg-white/70 dark:bg-[var(--tint)] text-[var(--brand2)] dark:text-[var(--brand)] shrink-0">
            <Coins className="w-5 h-5" />
          </span>
          <div>
            <small className="block font-semibold text-[var(--muted)] text-xs">Points</small>
            <b className="block text-[22px] leading-tight text-[var(--brand2)] dark:text-[var(--ink)] tabular-nums">
              {progress.points + profileCoins}
            </b>
            <i className="not-italic text-[13px] text-[var(--muted)] tabular-nums">
              {profileCoins} coins
            </i>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[18px] p-4 border border-[#f3dba0] bg-[#fff6e0] dark:bg-[var(--surface)] dark:border-[var(--line)]">
          <span className="w-[42px] h-[42px] rounded-[12px] grid place-items-center bg-white/70 dark:bg-[var(--tint)] text-[#c4640a] dark:text-[#ffc93c] shrink-0">
            <Flame className="w-5 h-5" />
          </span>
          <div>
            <small className="block font-semibold text-[var(--muted)] text-xs">Streak</small>
            <b className="block text-[22px] leading-tight text-[#c4640a] dark:text-[var(--ink)] tabular-nums">
              {progress.streak}
            </b>
            <i className="not-italic text-[13px] text-[var(--muted)]">
              {progress.streak > 0 ? 'Keep learning daily' : 'Attend a lesson to start'}
            </i>
          </div>
        </div>
      </div>

      {/* Row 2: Lesson Calendar + Right Column */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5">
        {/* Lesson Calendar */}
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6">
          <div className="flex justify-between items-center gap-3 mb-4 flex-wrap">
            <div className="flex items-center gap-3.5">
              <span className="w-[42px] h-[42px] rounded-[12px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center shrink-0">
                <Calendar className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-[19px] font-bold m-0">Lesson calendar</h2>
                <p className="text-[var(--muted)] text-sm m-0">Tap a day to see what’s on</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 font-bold">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
                  )
                }
                className="w-[38px] h-[38px] border border-[var(--line)] bg-[var(--surface)] rounded-[10px] grid place-items-center hover:bg-[var(--tint)] transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="min-w-[130px] text-center">
                {MONTH_NAMES[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
                  )
                }
                className="w-[38px] h-[38px] border border-[var(--line)] bg-[var(--surface)] rounded-[10px] grid place-items-center hover:bg-[var(--tint)] transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((dayName) => (
              <b key={dayName} className="text-xs text-[var(--muted)] font-semibold">
                {dayName}
              </b>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {calendarCells.map((cell) => {
              let stateClasses = 'border-transparent bg-transparent hover:bg-[var(--tint)]';
              if (cell.isMock) {
                stateClasses = 'border-[#f0a81a] bg-[#fff6e0] text-[#8a5200]';
              } else if (cell.isClass) {
                stateClasses = 'border-[var(--brand)] bg-[var(--tint)]';
              }
              if (cell.isNext) {
                stateClasses = 'bg-[var(--brand)] border-[var(--brand)] text-[var(--on)]';
              }
              if (cell.isToday && !cell.isNext) {
                stateClasses += ' border-dashed border-[var(--brand)]';
              }

              return (
                <button
                  key={cell.date.getTime()}
                  type="button"
                  onClick={() => setSelectedDate(cell.date)}
                  className={`relative w-full max-w-[44px] mx-auto aspect-square border-2 rounded-full font-bold tabular-nums text-sm transition ${stateClasses} ${
                    cell.isOut ? 'opacity-40' : ''
                  } ${cell.isSelected ? 'ring-3 ring-[var(--brand)]/35' : ''}`}
                >
                  {cell.date.getDate()}
                  {cell.hwDue && (
                    <i className="not-italic absolute -right-1 -top-1 min-w-[16px] h-[16px] rounded-full bg-[var(--brand)] text-[var(--on)] text-[10px] font-bold leading-[16px] px-1">
                      1
                    </i>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-[var(--line)] mt-4 pt-4 text-[var(--muted)] text-[13px] font-semibold">
            <span className="flex items-center gap-1.5">
              <i className="w-4 h-4 rounded-full border-2 border-[var(--brand)] inline-block" />
              Class
            </span>
            <span className="flex items-center gap-1.5">
              <i className="w-4 h-4 rounded-full border-2 border-[#f0a81a] inline-block" />
              Mock test
            </span>
            <span className="flex items-center gap-1.5">
              <i className="w-4 h-4 rounded-full border-2 border-[var(--brand)] bg-[var(--brand)] inline-block" />
              Next lesson
            </span>
            <span className="flex items-center gap-1.5">
              <i className="w-4 h-4 rounded-full border-2 border-dashed border-[var(--brand)] inline-block" />
              Today
            </span>
            <span className="flex items-center gap-1.5">
              <i className="not-italic text-[var(--brand)] font-extrabold">1</i>
              Homework due
            </span>
          </div>
        </div>

        {/* Right Column: Next lesson + Selected day schedule */}
        <div className="grid gap-5 content-start">
          {(assignedGroups[0] || nextLesson) && (
            <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6">
              <small className="font-bold text-[var(--brand)] flex items-center gap-2 text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--brand)] inline-block" />
                Next lesson
              </small>
              <h3 className="text-[22px] font-extrabold tracking-[-0.02em] mt-2 mb-1.5">
                {assignedGroups[0] ? assignedGroups[0].name : nextLesson.ti}
              </h3>
              <p className="text-[var(--muted)] m-0 text-sm">
                {assignedGroups[0]
                  ? `Teacher: ${assignedGroups[0].teacher_name ?? 'Apex Teacher'}`
                  : nextLesson.su}
              </p>

              <div className="grid grid-cols-2 gap-3 my-4">
                <div className="border border-[var(--line)] rounded-[14px] px-3.5 py-3">
                  <small className="block text-[var(--muted)] font-semibold text-xs">When</small>
                  <b className="text-[15px] sm:text-[16px]">
                    {assignedGroups[0]
                      ? assignedGroups[0].lesson_days
                      : nextLessonDate.toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                  </b>
                </div>
                <div className="border border-[var(--line)] rounded-[14px] px-3.5 py-3">
                  <small className="block text-[var(--muted)] font-semibold text-xs">Time</small>
                  <b className="text-[15px] sm:text-[16px] tabular-nums">
                    {assignedGroups[0] ? assignedGroups[0].lesson_time : nextLesson.tm}
                  </b>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('classroom')}
                className="w-full flex items-center justify-center gap-2.5 rounded-[14px] py-3.5 px-4 bg-[var(--brand)] text-[var(--on)] font-bold text-[15px] hover:brightness-95 transition whitespace-nowrap"
              >
                <span>
                  {assignedGroups[0]
                    ? 'Open Classroom & Tasks'
                    : `Join lesson · ${
                        daysToNextLesson === 0
                          ? 'today'
                          : daysToNextLesson === 1
                            ? 'tomorrow'
                            : `in ${daysToNextLesson} days`
                      }`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6">
            <p className="font-bold mb-2.5 mt-0">
              {DAY_NAMES[selectedDate.getDay()]}, {MONTH_NAMES[selectedDate.getMonth()]}{' '}
              {selectedDate.getDate()}
            </p>
            {selectedLessons.length > 0 ? (
              <div className="grid gap-2">
                {selectedLessons.map((lesson, idx) => (
                  <div key={idx} className="flex items-center gap-3.5 py-2">
                    <span className="w-10 h-10 rounded-[12px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center shrink-0">
                      {lesson.t === 'mock' ? (
                        <FileText className="w-5 h-5" />
                      ) : (
                        <Users className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <b className="block truncate">{lesson.ti}</b>
                      <small className="text-[var(--muted)] block truncate">{lesson.su}</small>
                    </div>
                    <span className="ml-auto font-bold text-[var(--muted)] tabular-nums shrink-0">
                      {lesson.tm}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[var(--muted)] mt-2 mb-0 text-sm">No lessons on this day.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
