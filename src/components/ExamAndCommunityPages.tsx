import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookMarked,
  Calculator,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Highlighter,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { LEADERBOARD_PEERS, SAT_QUESTIONS, SHOP_ITEMS } from '../utils/satBank';
import type {
  ApexUser,
  GoalScores,
  SatAttemptRecord,
  SatQuestion,
  SimulationResult,
  UserProgress,
} from '../types';
import { saveSatAttempt } from '../utils/api';
import { DesmosCalculator } from './DesmosCalculator';

interface SharedProps {
  user: ApexUser;
  progress: UserProgress;
  onUpdateProgress: (updater: (prev: UserProgress) => UserProgress) => void;
  onToast: (message: string) => void;
}

interface SimulationPageProps extends SharedProps {
  customQuestions?: SatQuestion[];
  satAttempts?: SatAttemptRecord[];
  onAttemptSaved?: () => Promise<void>;
}

type ExamMode = 'Full Digital SAT' | 'Reading & Writing' | 'Math';
type ExamStage = 'setup' | 'testing' | 'transition' | 'results';

interface ExamModule {
  id: string;
  title: string;
  section: 'Reading & Writing' | 'Math';
  moduleNumber: 1 | 2;
  track: 'Module 1' | 'Standard' | 'Hard';
  durationSec: number;
  questions: SatQuestion[];
}

function pickModuleQuestions(
  pool: SatQuestion[],
  section: 'Reading & Writing' | 'Math',
  moduleNumber: 1 | 2,
  track: 'Standard' | 'Hard',
  excludeIds: Set<string>,
): SatQuestion[] {
  const secPool = pool.filter((q) => q.section === section && !excludeIds.has(q.id));
  if (moduleNumber === 1) {
    const preferred = secPool.filter(
      (q) => q.difficulty === 'Foundation' || q.difficulty === 'Medium',
    );
    const rest = secPool.filter((q) => q.difficulty === 'Hard');
    return [...preferred, ...rest].slice(0, 4);
  }
  const preferred =
    track === 'Hard'
      ? secPool.filter((q) => q.difficulty === 'Hard' || q.difficulty === 'Medium')
      : secPool.filter((q) => q.difficulty === 'Foundation' || q.difficulty === 'Medium');
  const rest = secPool.filter((q) => !preferred.includes(q));
  const picked = [...preferred, ...rest].slice(0, 4);
  if (picked.length > 0) return picked;
  return pool.filter((q) => q.section === section).slice(0, 4);
}

/* ---------------- 5. MASTERSAT / BLUEBOOK SIMULATION PAGE ---------------- */
export function SimulationPage({
  user,
  progress,
  onUpdateProgress,
  onToast,
  customQuestions = [],
  satAttempts = [],
  onAttemptSaved,
}: SimulationPageProps) {
  const [mode, setMode] = useState<ExamMode>('Full Digital SAT');
  const [stage, setStage] = useState<ExamStage>('setup');
  const [modules, setModules] = useState<ExamModule[]>([]);
  const [moduleIdx, setModuleIdx] = useState(0);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [eliminated, setEliminated] = useState<Record<string, number[]>>({});
  const [highlightedSentences, setHighlightedSentences] = useState<Record<string, number[]>>({});
  const [highlightTool, setHighlightTool] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState(8 * 60);
  const [showDesmos, setShowDesmos] = useState(false);
  const [showRef, setShowRef] = useState(false);
  const [desmosPreset, setDesmosPreset] = useState<string[] | undefined>(undefined);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'mistakes'>('all');
  const [savingAttempt, setSavingAttempt] = useState(false);

  const allQuestions = useMemo(() => {
    const map = new Map<string, SatQuestion>();
    customQuestions.forEach((q) => map.set(q.id, q));
    SAT_QUESTIONS.forEach((q) => {
      if (!map.has(q.id)) map.set(q.id, q);
    });
    return Array.from(map.values());
  }, [customQuestions]);

  const activeModule = modules[moduleIdx];
  const activeQ = activeModule?.questions[currentIdx];

  const finishExam = useCallback(
    async (finalModules: ExamModule[], finalAnswers: Record<string, number>) => {
      const answeredQuestions = finalModules.flatMap((m) => m.questions);
      const rwQuestions = answeredQuestions.filter((q) => q.section === 'Reading & Writing');
      const mathQuestions = answeredQuestions.filter((q) => q.section === 'Math');

      const rwRight = rwQuestions.filter((q) => finalAnswers[q.id] === q.correctIndex).length;
      const mathRight = mathQuestions.filter((q) => finalAnswers[q.id] === q.correctIndex).length;

      const rwHard = finalModules.some(
        (m) => m.section === 'Reading & Writing' && m.track === 'Hard',
      );
      const mathHard = finalModules.some((m) => m.section === 'Math' && m.track === 'Hard');

      const rwRatio = rwQuestions.length > 0 ? rwRight / rwQuestions.length : 0.65;
      const mathRatio = mathQuestions.length > 0 ? mathRight / mathQuestions.length : 0.65;

      const rwCap = rwHard ? 600 : 470;
      const mathCap = mathHard ? 600 : 470;
      const rwScore = Math.min(800, Math.round(200 + rwRatio * rwCap));
      const mathScore = Math.min(800, Math.round(200 + mathRatio * mathCap));
      const totalScore = rwScore + mathScore;

      const totalCount = answeredQuestions.length || 1;
      const totalRight = rwRight + mathRight;
      const accuracy = Math.round((totalRight / totalCount) * 100);
      const module2Track: 'Hard' | 'Standard' = rwHard || mathHard ? 'Hard' : 'Standard';

      const result: SimulationResult = {
        id: String(Date.now()),
        date: new Date().toLocaleDateString('uz-UZ', { month: 'short', day: 'numeric' }),
        section: mode,
        rwScore,
        mathScore,
        totalScore,
        accuracy,
      };

      onUpdateProgress((prev) => ({
        ...prev,
        xp: prev.xp + 80,
        points: prev.points + 50,
        coins: prev.coins + 50,
        streak: Math.max(1, prev.streak),
        simulationHistory: [result, ...prev.simulationHistory],
      }));

      setStage('results');
      setShowDesmos(false);
      setShowRef(false);

      setSavingAttempt(true);
      try {
        await saveSatAttempt({
          studentName: user.name,
          section: mode,
          rw_score: rwScore,
          math_score: mathScore,
          total_score: totalScore,
          accuracy,
          module2_track: module2Track,
        });
        await onAttemptSaved?.();
        onToast(`Mock Test yakunlandi: ${totalScore}/1600! Natija saqlandi (+80 XP)`);
      } catch {
        onToast(`Mock Test yakunlandi: ${totalScore}/1600 (+80 XP)`);
      } finally {
        setSavingAttempt(false);
      }
    },
    [mode, onAttemptSaved, onToast, onUpdateProgress, user.name],
  );

  const completeActiveModule = useCallback(() => {
    if (!activeModule) return;

    // If current module is Module 1, compute adaptive track for Module 2!
    if (activeModule.moduleNumber === 1) {
      const m1Right = activeModule.questions.filter(
        (q) => answers[q.id] === q.correctIndex,
      ).length;
      const ratio = activeModule.questions.length > 0 ? m1Right / activeModule.questions.length : 0;
      const nextTrack: 'Hard' | 'Standard' = ratio >= 0.65 ? 'Hard' : 'Standard';

      const usedIds = new Set(modules.flatMap((m) => m.questions.map((q) => q.id)));
      const nextM2Questions = pickModuleQuestions(
        allQuestions,
        activeModule.section,
        2,
        nextTrack,
        usedIds,
      );

      const updatedModules = modules.map((m, idx) =>
        idx === moduleIdx + 1
          ? {
              ...m,
              track: nextTrack,
              title: `${m.section} · Modul 2 (${nextTrack} Track)`,
              questions: nextM2Questions,
            }
          : m,
      );
      setModules(updatedModules);
      setStage('transition');
      return;
    }

    if (moduleIdx < modules.length - 1) {
      setStage('transition');
      return;
    }

    void finishExam(modules, answers);
  }, [activeModule, allQuestions, answers, finishExam, moduleIdx, modules]);

  useEffect(() => {
    if (stage !== 'testing') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          window.clearInterval(timer);
          completeActiveModule();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, completeActiveModule]);

  function startNewExam(selectedMode: ExamMode = mode) {
    setMode(selectedMode);
    const usedIds = new Set<string>();
    const built: ExamModule[] = [];

    if (selectedMode === 'Full Digital SAT' || selectedMode === 'Reading & Writing') {
      const rwM1 = pickModuleQuestions(allQuestions, 'Reading & Writing', 1, 'Standard', usedIds);
      rwM1.forEach((q) => usedIds.add(q.id));
      built.push({
        id: 'rw-m1',
        title: 'Reading & Writing · Modul 1',
        section: 'Reading & Writing',
        moduleNumber: 1,
        track: 'Module 1',
        durationSec: 7 * 60,
        questions: rwM1,
      });
      built.push({
        id: 'rw-m2',
        title: 'Reading & Writing · Modul 2',
        section: 'Reading & Writing',
        moduleNumber: 2,
        track: 'Standard',
        durationSec: 7 * 60,
        questions: [],
      });
    }

    if (selectedMode === 'Full Digital SAT' || selectedMode === 'Math') {
      const mathM1 = pickModuleQuestions(allQuestions, 'Math', 1, 'Standard', usedIds);
      mathM1.forEach((q) => usedIds.add(q.id));
      built.push({
        id: 'math-m1',
        title: 'Math · Modul 1 (Desmos ruxsat etilgan)',
        section: 'Math',
        moduleNumber: 1,
        track: 'Module 1',
        durationSec: 9 * 60,
        questions: mathM1,
      });
      built.push({
        id: 'math-m2',
        title: 'Math · Modul 2 (Desmos ruxsat etilgan)',
        section: 'Math',
        moduleNumber: 2,
        track: 'Standard',
        durationSec: 9 * 60,
        questions: [],
      });
    }

    setModules(built);
    setModuleIdx(0);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setEliminated({});
    setHighlightedSentences({});
    setHighlightTool(false);
    setDesmosPreset(undefined);
    setShowDesmos(false);
    setShowRef(false);
    setSecondsLeft(built[0]?.durationSec ?? 7 * 60);
    setStage('testing');
  }

  function proceedNextModule() {
    const nextIdx = moduleIdx + 1;
    const nextMod = modules[nextIdx];
    if (!nextMod) {
      void finishExam(modules, answers);
      return;
    }
    setModuleIdx(nextIdx);
    setCurrentIdx(0);
    setSecondsLeft(nextMod.durationSec);
    setShowDesmos(false);
    setDesmosPreset(undefined);
    setStage('testing');
  }

  function toggleEliminate(qId: string, optIdx: number) {
    setEliminated((prev) => {
      const list = prev[qId] ?? [];
      const exists = list.includes(optIdx);
      return {
        ...prev,
        [qId]: exists ? list.filter((i) => i !== optIdx) : [...list, optIdx],
      };
    });
  }

  function toggleHighlightSentence(qId: string, sIdx: number) {
    if (!highlightTool) return;
    setHighlightedSentences((prev) => {
      const list = prev[qId] ?? [];
      const exists = list.includes(sIdx);
      return {
        ...prev,
        [qId]: exists ? list.filter((i) => i !== sIdx) : [...list, sIdx],
      };
    });
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const answeredAllQuestions = useMemo(() => modules.flatMap((m) => m.questions), [modules]);
  const domainBreakdown = useMemo(() => {
    const stats = new Map<string, { total: number; correct: number }>();
    answeredAllQuestions.forEach((q) => {
      const prev = stats.get(q.domain) ?? { total: 0, correct: 0 };
      prev.total += 1;
      if (answers[q.id] === q.correctIndex) prev.correct += 1;
      stats.set(q.domain, prev);
    });
    return Array.from(stats.entries());
  }, [answeredAllQuestions, answers]);

  const latestAttempt = satAttempts[0] ?? null;
  const latestLocalResult = progress.simulationHistory[0] ?? null;

  return (
    <div className="grid gap-5">
      {/* Exam Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] m-0">
            Bluebook Adaptive Digital SAT Mock
          </h1>
          <p className="text-[var(--muted)] m-0 mt-1 text-sm">
            MasterSAT standarti · Adaptiv Modul 1 → Modul 2, Desmos grafik kalkulyatori va xatolar
            tahlili
          </p>
        </div>

        {stage === 'testing' && activeModule && (
          <div className="flex flex-wrap items-center gap-2.5">
            {activeModule.section === 'Reading & Writing' && (
              <button
                type="button"
                onClick={() => setHighlightTool((v) => !v)}
                className={`px-3.5 py-2 rounded-[12px] border text-xs sm:text-sm font-bold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                  highlightTool
                    ? 'bg-[#fff6e0] border-[#f0a81a] text-[#8a5200]'
                    : 'bg-[var(--surface)] border-[var(--line)] hover:bg-[var(--tint)]'
                }`}
              >
                <Highlighter className="w-4 h-4" />
                <span>{highlightTool ? 'Highlighter: Yoqilgan' : 'Belgilash (Highlighter)'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (activeQ?.desmosExpr) {
                  setDesmosPreset(activeQ.desmosExpr.split('\n').filter(Boolean));
                }
                setShowDesmos((v) => !v);
              }}
              className={`px-3.5 py-2 rounded-[12px] border text-xs sm:text-sm font-bold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                showDesmos
                  ? 'bg-[var(--brand)] border-[var(--brand)] text-[var(--on)]'
                  : 'bg-[var(--surface)] border-[var(--line)] hover:bg-[var(--tint)]'
              }`}
            >
              <Calculator className="w-4 h-4" />
              <span>Desmos Kalkulyator</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRef((v) => !v)}
              className="px-3.5 py-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] font-bold text-xs sm:text-sm hover:bg-[var(--tint)] transition whitespace-nowrap shrink-0"
            >
              Formulalar
            </button>

            <div className="px-4 py-2 rounded-[12px] bg-[var(--tint)] border border-[var(--brand)] text-[var(--brand)] font-mono font-extrabold text-sm flex items-center gap-2 tabular-nums whitespace-nowrap shrink-0">
              <Clock className="w-4 h-4" />
              <span>
                {mm}:{ss}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* SETUP VIEW */}
      {stage === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5">
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-6 grid gap-5">
            <div>
              <span className="text-xs font-extrabold text-[var(--brand)] uppercase tracking-wider">
                College Board Bluebook Formati
              </span>
              <h2 className="text-[22px] font-extrabold mt-1 mb-1.5">
                Adaptiv Mock Testni boshlang
              </h2>
              <p className="text-sm text-[var(--muted)] m-0">
                Modul 1 natijangiz 65% dan yuqori bo‘lsa, tizim avtomatik ravishda{' '}
                <b>Hard Track (2-Modul)</b>ga yo‘naltiradi — xuddi rasmiy Digital SAT imtihonidagi
                kabi.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  ['Full Digital SAT', 'To‘liq Imtihon', 'RW M1-M2 + Math M1-M2'],
                  ['Reading & Writing', 'Faqat RW', '2 ta Adaptiv Modul'],
                  ['Math', 'Faqat Math', '2 Modul + Desmos'],
                ] as const
              ).map(([val, title, sub]) => {
                const active = mode === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setMode(val)}
                    className={`text-left rounded-[16px] border p-4 transition ${
                      active
                        ? 'border-[var(--brand)] bg-[var(--tint)]'
                        : 'border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--tint)]/50'
                    }`}
                  >
                    <b className="block text-sm font-extrabold">{title}</b>
                    <small className="text-xs text-[var(--muted)] block mt-0.5">{sub}</small>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-[var(--muted)] font-semibold">
                Savollar bazasi: <b>{allQuestions.length} ta</b> · Desmos integratsiyasi faol
              </div>
              <button
                type="button"
                onClick={() => startNewExam(mode)}
                className="px-6 py-3.5 rounded-[14px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm flex items-center gap-2 hover:brightness-95 transition whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4" />
                <span>Testni boshlash (+80 XP)</span>
              </button>
            </div>
          </div>

          {/* Score History Panel */}
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-6 grid gap-3 content-start">
            <h3 className="text-[18px] font-bold m-0">So‘nggi Mock Natijalaringiz</h3>
            {satAttempts.length === 0 && progress.simulationHistory.length === 0 ? (
              <p className="text-sm text-[var(--muted)] m-0">
                Hali birorta Mock Test yakunlanmagan. Birinchi imtihonni topshirib, 400–1600
                shkaladagi ballingizni ko‘ring.
              </p>
            ) : satAttempts.length > 0 ? (
              <div className="grid gap-2.5">
                {satAttempts.slice(0, 4).map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between border border-[var(--line)] rounded-[14px] px-4 py-3 bg-[var(--bg)]"
                  >
                    <div>
                      <b className="block text-sm">
                        {att.section} · {att.module2_track}
                      </b>
                      <small className="text-[var(--muted)] text-xs">
                        {new Date(att.created_at).toLocaleDateString('uz-UZ')} · RW {att.rw_score}{' '}
                        / Math {att.math_score} ({att.accuracy}%)
                      </small>
                    </div>
                    <span className="font-extrabold text-lg text-[var(--brand)] tabular-nums">
                      {att.total_score}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-2.5">
                {progress.simulationHistory.slice(0, 4).map((res) => (
                  <div
                    key={res.id}
                    className="flex items-center justify-between border border-[var(--line)] rounded-[14px] px-4 py-3 bg-[var(--bg)]"
                  >
                    <div>
                      <b className="block text-sm">{res.section}</b>
                      <small className="text-[var(--muted)] text-xs">
                        {res.date} · RW {res.rwScore} / Math {res.mathScore}
                      </small>
                    </div>
                    <span className="font-extrabold text-lg text-[var(--brand)] tabular-nums">
                      {res.totalScore}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TESTING VIEW (BLUEBOOK SPLIT-SCREEN) */}
      {stage === 'testing' && activeModule && activeQ && (
        <div className="grid gap-4">
          {showRef && (
            <div className="bg-[var(--tint)] border border-[var(--brand)]/40 rounded-[16px] p-4 text-xs sm:text-sm leading-relaxed">
              <b>SAT Math Reference Sheet:</b> Doira yuzi: A = πr² · Aylana: C = 2πr · Pifagor:
              a² + b² = c² · Diskriminant: D = b² − 4ac · sin(x°) = cos(90° − x°) · Silindr hajmi:
              V = πr²h
            </div>
          )}

          {showDesmos && (
            <div className="bg-[var(--surface)] border border-[var(--brand)]/50 rounded-[22px] p-4">
              <div className="flex items-center justify-between mb-3">
                <b className="text-sm text-[var(--brand)] flex items-center gap-2">
                  <Calculator className="w-4 h-4" />
                  <span>Bluebook Desmos Grafik Kalkulyatori</span>
                </b>
                <button
                  type="button"
                  onClick={() => setShowDesmos(false)}
                  className="p-1.5 rounded-[10px] hover:bg-[var(--tint)]"
                  aria-label="Desmosni yopish"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <DesmosCalculator initialExpressions={desmosPreset} compact />
            </div>
          )}

          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 sm:p-6 grid gap-5">
            {/* Module + Question Meta Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--line)]">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-[8px] bg-[var(--tint)] text-[var(--brand)]">
                  {activeModule.title}
                </span>
                <span className="text-[var(--muted)]">
                  Savol {currentIdx + 1} / {activeModule.questions.length} · {activeQ.domain}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {activeQ.desmosExpr && (
                  <button
                    type="button"
                    onClick={() => {
                      setDesmosPreset(activeQ.desmosExpr?.split('\n').filter(Boolean));
                      setShowDesmos(true);
                    }}
                    className="px-3 py-1.5 rounded-[10px] bg-[var(--tint)] text-[var(--brand)] font-bold text-xs flex items-center gap-1.5 hover:brightness-95 transition whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Desmosda ochish</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => ({ ...prev, [activeQ.id]: !prev[activeQ.id] }))
                  }
                  className={`px-3 py-1.5 rounded-[10px] border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    flagged[activeQ.id]
                      ? 'border-[#f0a81a] bg-[#fff6e0] text-[#8a5200]'
                      : 'border-[var(--line)] text-[var(--muted)]'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{flagged[activeQ.id] ? 'Belgilangan' : 'Keyinroq tekshirish'}</span>
                </button>
              </div>
            </div>

            {/* Split-Screen Content */}
            <div
              className={`grid gap-6 ${
                activeQ.passage ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {activeQ.passage && (
                <div className="p-4 sm:p-5 rounded-[16px] bg-[var(--bg)] border border-[var(--line)] leading-relaxed text-[15px]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      Matn (Passage)
                    </span>
                    {highlightTool && (
                      <span className="text-[11px] font-bold text-[#8a5200]">
                        Gapni ustiga bosib belgilang
                      </span>
                    )}
                  </div>
                  <div className="grid gap-1.5">
                    {activeQ.passage.split('\n').map((para, pIdx) => {
                      const isHl = (highlightedSentences[activeQ.id] ?? []).includes(pIdx);
                      return (
                        <p
                          key={`${activeQ.id}-p-${pIdx}`}
                          onClick={() => toggleHighlightSentence(activeQ.id, pIdx)}
                          className={`m-0 rounded px-1 transition ${
                            highlightTool ? 'cursor-pointer hover:bg-[#fff6e0]/70' : ''
                          } ${isHl ? 'bg-[#ffe88c] text-[#150f26]' : ''}`}
                        >
                          {para}
                        </p>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <p className="font-bold text-[16px] sm:text-[17px] mt-0 mb-4 leading-snug">
                  {activeQ.prompt}
                </p>

                <div className="grid gap-2.5">
                  {activeQ.options.map((opt, optIdx) => {
                    const selected = answers[activeQ.id] === optIdx;
                    const isCrossed = (eliminated[activeQ.id] ?? []).includes(optIdx);
                    return (
                      <div key={`${activeQ.id}-opt-${optIdx}`} className="flex items-stretch gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [activeQ.id]: optIdx }))
                          }
                          className={`flex-1 text-left border rounded-[14px] px-4 py-3 font-semibold text-sm flex items-center gap-3 transition ${
                            selected
                              ? 'border-[var(--brand)] bg-[var(--tint)]'
                              : isCrossed
                                ? 'border-[var(--line)] opacity-45 line-through'
                                : 'border-[var(--line)] hover:bg-[var(--tint)]'
                          }`}
                        >
                          <span className="w-7 h-7 rounded-lg border border-current/25 grid place-items-center text-xs font-extrabold shrink-0">
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span>{opt}</span>
                        </button>
                        <button
                          type="button"
                          title="Variantni chizib tashlash (Eliminator)"
                          onClick={() => toggleEliminate(activeQ.id, optIdx)}
                          className={`px-2.5 rounded-[12px] border text-xs font-bold transition shrink-0 ${
                            isCrossed
                              ? 'bg-[#fdecec] border-[var(--err)] text-[var(--err)]'
                              : 'border-[var(--line)] text-[var(--muted)] hover:bg-[var(--bg)]'
                          }`}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Navigator Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--line)]">
              <div className="flex flex-wrap gap-1.5">
                {activeModule.questions.map((q, idx) => {
                  const answered = answers[q.id] !== undefined;
                  const isCur = idx === currentIdx;
                  const isFlagged = !!flagged[q.id];
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`relative w-9 h-9 rounded-[10px] font-bold text-xs tabular-nums border ${
                        isCur
                          ? 'bg-[var(--brand)] border-[var(--brand)] text-[var(--on)]'
                          : answered
                            ? 'bg-[var(--tint)] border-[var(--brand)] text-[var(--brand)]'
                            : 'border-[var(--line)]'
                      }`}
                    >
                      {idx + 1}
                      {isFlagged && (
                        <span className="w-2 h-2 rounded-full bg-[#f0a81a] absolute -top-0.5 -right-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5">
                {currentIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => i - 1)}
                    className="px-4 py-2.5 rounded-[12px] border border-[var(--line)] font-bold text-sm whitespace-nowrap shrink-0"
                  >
                    Oldingi
                  </button>
                )}
                {currentIdx < activeModule.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => i + 1)}
                    className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm whitespace-nowrap shrink-0"
                  >
                    Keyingi savol
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={completeActiveModule}
                    className="px-5 py-2.5 rounded-[12px] bg-[#0a8f5b] text-white font-bold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span>
                      {moduleIdx < modules.length - 1
                        ? 'Modulni yakunlash'
                        : 'Imtihonni topshirish'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADAPTIVE TRANSITION BETWEEN MODULES */}
      {stage === 'transition' && modules[moduleIdx + 1] && (
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-8 text-center max-w-[680px] mx-auto grid gap-4">
          <span className="text-xs font-extrabold text-[var(--brand)] uppercase tracking-wider">
            Adaptiv Yo‘naltirish
          </span>
          <h2 className="text-[24px] font-extrabold m-0">
            {activeModule?.title} yakunlandi!
          </h2>
          <p className="text-sm text-[var(--muted)] m-0">
            Keyingi bosqich: <b>{modules[moduleIdx + 1].title}</b>
            {modules[moduleIdx + 1].track === 'Hard'
              ? ' — Modul 1 dagi yuqori natijangiz sababli murakkab (Hard) darajali 2-modul ochildi.'
              : ''}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={proceedNextModule}
              className="px-6 py-3.5 rounded-[14px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm inline-flex items-center gap-2 hover:brightness-95 transition"
            >
              <span>Keyingi modulni boshlash</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* RESULTS & MISTAKE REVIEW VIEW */}
      {stage === 'results' && (latestAttempt || latestLocalResult) && (
        <div className="grid gap-5">
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-6 grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[24px] font-extrabold m-0">
                  Mock Test Yakunlandi {savingAttempt ? '· Saqlanmoqda...' : ''}
                </h2>
                <p className="text-sm text-[var(--muted)] m-0 mt-1">
                  Aniqlik:{' '}
                  <b>
                    {latestLocalResult?.accuracy ?? latestAttempt?.accuracy ?? 0}%
                  </b>{' '}
                  · Adaptiv daraja:{' '}
                  <b>{latestAttempt?.module2_track ?? 'Standard'}</b>
                </p>
              </div>
              <button
                type="button"
                onClick={() => startNewExam(mode)}
                className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Qayta topshirish</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-[16px] p-4 border border-[var(--brand)] bg-[var(--tint)]">
                <small className="text-[var(--muted)] font-semibold">Umumiy SAT balli</small>
                <b className="block text-[34px] font-extrabold tabular-nums mt-1 text-[var(--brand)]">
                  {latestLocalResult?.totalScore ?? latestAttempt?.total_score}
                </b>
              </div>
              <div className="rounded-[16px] p-4 border border-[var(--line)] bg-[var(--bg)]">
                <small className="text-[var(--muted)] font-semibold">Reading & Writing</small>
                <b className="block text-[32px] font-extrabold tabular-nums mt-1">
                  {latestLocalResult?.rwScore ?? latestAttempt?.rw_score}
                </b>
              </div>
              <div className="rounded-[16px] p-4 border border-[var(--line)] bg-[var(--bg)]">
                <small className="text-[var(--muted)] font-semibold">Math</small>
                <b className="block text-[32px] font-extrabold tabular-nums mt-1">
                  {latestLocalResult?.mathScore ?? latestAttempt?.math_score}
                </b>
              </div>
            </div>

            {/* Domain Mastery Breakdown */}
            {domainBreakdown.length > 0 && (
              <div className="pt-3 border-t border-[var(--line)] grid gap-2.5">
                <b className="text-sm">Mavzular (Domain) bo‘yicha natija</b>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {domainBreakdown.map(([domain, st]) => {
                    const pct = Math.round((st.correct / st.total) * 100);
                    return (
                      <div
                        key={domain}
                        className="border border-[var(--line)] rounded-[14px] p-3 bg-[var(--bg)]"
                      >
                        <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                          <span>{domain}</span>
                          <span className="tabular-nums text-[var(--brand)]">
                            {st.correct}/{st.total} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--tint)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--brand)] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Mistake Review */}
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-6 grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[19px] font-extrabold m-0">
                Xatolar va Yechimlar Tahlili (Mistake Review)
              </h3>
              <div className="flex gap-1.5 p-1 bg-[var(--bg)] border border-[var(--line)] rounded-[12px]">
                <button
                  type="button"
                  onClick={() => setReviewFilter('all')}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-bold ${
                    reviewFilter === 'all'
                      ? 'bg-[var(--brand)] text-[var(--on)]'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  Barchasi ({answeredAllQuestions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter('mistakes')}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-bold ${
                    reviewFilter === 'mistakes'
                      ? 'bg-[var(--brand)] text-[var(--on)]'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  Faqat xatolar (
                  {
                    answeredAllQuestions.filter((q) => answers[q.id] !== q.correctIndex)
                      .length
                  }
                  )
                </button>
              </div>
            </div>

            {showDesmos && (
              <div className="border border-[var(--brand)]/40 rounded-[18px] p-4 bg-[var(--bg)]">
                <div className="flex items-center justify-between mb-2">
                  <b className="text-sm text-[var(--brand)]">Desmos Yechim Kalkulyatori</b>
                  <button
                    type="button"
                    onClick={() => setShowDesmos(false)}
                    className="p-1 rounded-[8px] hover:bg-[var(--tint)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <DesmosCalculator initialExpressions={desmosPreset} compact />
              </div>
            )}

            <div className="grid gap-3">
              {answeredAllQuestions
                .filter((q) =>
                  reviewFilter === 'mistakes' ? answers[q.id] !== q.correctIndex : true,
                )
                .map((q, idx) => {
                  const picked = answers[q.id];
                  const isCorrect = picked === q.correctIndex;
                  return (
                    <div
                      key={`${q.id}-rev-${idx}`}
                      className="border border-[var(--line)] rounded-[16px] p-4 bg-[var(--bg)] grid gap-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--muted)]">
                          {q.section} · {q.domain} · {q.difficulty}
                        </span>
                        <span
                          className={`text-xs font-extrabold px-2.5 py-1 rounded-[8px] ${
                            isCorrect
                              ? 'bg-[#e9faf1] text-[#065f3d]'
                              : 'bg-[#fdecec] text-[#8f2424]'
                          }`}
                        >
                          {isCorrect ? 'To‘g‘ri' : 'Xato'}
                        </span>
                      </div>

                      <p className="text-sm font-bold m-0">{q.prompt}</p>

                      <div className="text-xs grid gap-1">
                        <span>
                          Sizning javobingiz:{' '}
                          <b>
                            {picked !== undefined
                              ? `${String.fromCharCode(65 + picked)}) ${q.options[picked]}`
                              : 'Tanlanmagan'}
                          </b>
                        </span>
                        <span className="text-[#065f3d] font-bold">
                          To‘g‘ri javob: {String.fromCharCode(65 + q.correctIndex)}){' '}
                          {q.options[q.correctIndex]}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--muted)] m-0 leading-relaxed">
                        {q.explanation}
                      </p>

                      {q.desmosExpr && (
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setDesmosPreset(q.desmosExpr?.split('\n').filter(Boolean));
                              setShowDesmos(true);
                            }}
                            className="px-3 py-1.5 rounded-[10px] bg-[var(--tint)] text-[var(--brand)] font-bold text-xs inline-flex items-center gap-1.5"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            <span>Desmosda ko‘rish</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- 6. MIDTERM PAGE ---------------- */
export function MidtermPage({ user, progress, onUpdateProgress, onToast }: SharedProps) {
  const midterms = [
    {
      id: 'mid-dec',
      title: 'Monthly Full Digital SAT Midterm',
      date: 'Har oyning oxirgi yakshanbasi · 11:00',
      format: 'Full Digital SAT (2 Modul RW + 2 Modul Math + Desmos)',
      room: 'Apex Center Main Hall',
    },
    {
      id: 'mid-jan',
      title: 'Diagnostic Adaptive Midterm',
      date: 'Keyingi shanba · 10:00',
      format: 'Rasmiy Bluebook sur’ati + Individual Score Consultation',
      room: 'Apex Center Main Hall',
    },
  ];

  function toggleRegistration(id: string) {
    const registered = progress.registeredMidterms.includes(id);
    onUpdateProgress((prev) => ({
      ...prev,
      registeredMidterms: registered
        ? prev.registeredMidterms.filter((m) => m !== id)
        : [...prev.registeredMidterms, id],
    }));
    onToast(registered ? 'Ro‘yxatdan chiqarildi.' : 'Midterm uchun joy band qilindi!');
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.03em] m-0">
          Oylik Midtermlar
        </h1>
        <p className="text-[var(--muted)] m-0 mt-1">
          {user.g || 'Guruh'} uchun oflayn/onlayn nazorat imtihoniga joy band qiling
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {midterms.map((item) => {
          const isReg = progress.registeredMidterms.includes(item.id);
          return (
            <div
              key={item.id}
              className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--muted)] font-semibold mb-2">
                  <span>{item.date}</span>
                  <span>{item.room}</span>
                </div>
                <h2 className="text-[20px] font-bold m-0 mb-1.5">{item.title}</h2>
                <p className="text-sm text-[var(--muted)] m-0">{item.format}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleRegistration(item.id)}
                className={`w-full rounded-[14px] py-3 px-4 font-bold text-sm transition flex items-center justify-center gap-2 ${
                  isReg
                    ? 'bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)]'
                    : 'bg-[var(--brand)] text-[var(--on)] hover:brightness-95'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isReg ? 'Joy band qilingan' : 'Joy band qilish'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- 7. LEADERBOARD PAGE ---------------- */
interface LeaderboardPageProps {
  user: ApexUser;
  goals: GoalScores;
  progress: UserProgress;
}

export function LeaderboardPage({ user, goals, progress }: LeaderboardPageProps) {
  const rows = useMemo(() => {
    const userTarget = Number(goals.o) || 1450;
    const all = [
      ...LEADERBOARD_PEERS.map((p) => ({ ...p, isSelf: false })),
      {
        id: user.id,
        name: user.name,
        group: user.g || 'Group A',
        xp: progress.xp,
        points: progress.points,
        target: userTarget,
        goldBadge: progress.purchasedItemIds.includes('s4'),
        isSelf: true,
      },
    ];
    return all.sort((a, b) => b.xp - a.xp || b.points - a.points);
  }, [goals.o, progress.points, progress.purchasedItemIds, progress.xp, user.g, user.id, user.name]);

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.03em] m-0">
          Leaderboard
        </h1>
        <p className="text-[var(--muted)] m-0 mt-1">
          Top Apex SAT students ranked by earned lesson and drill XP
        </p>
      </div>

      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--line)] text-xs text-[var(--muted)] font-bold">
                <th className="py-3.5 px-5">Rank</th>
                <th className="py-3.5 px-5">Student</th>
                <th className="py-3.5 px-5">Group</th>
                <th className="py-3.5 px-5 text-right">Target</th>
                <th className="py-3.5 px-5 text-right">Points</th>
                <th className="py-3.5 px-5 text-right">XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)] text-sm">
              {rows.map((row, idx) => (
                <tr
                  key={row.id}
                  className={row.isSelf ? 'bg-[var(--tint)] font-bold' : 'hover:bg-[var(--bg)]/60'}
                >
                  <td className="py-3.5 px-5 tabular-nums font-extrabold">#{idx + 1}</td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-2">
                      <span>{row.name}</span>
                      {row.isSelf && (
                        <span className="text-xs text-[var(--brand)] font-bold">(You)</span>
                      )}
                      {row.goldBadge && <Award className="w-4 h-4 text-[#f0a81a]" />}
                    </div>
                  </td>
                  <td className="py-3.5 px-5 text-[var(--muted)]">{row.group}</td>
                  <td className="py-3.5 px-5 text-right tabular-nums">{row.target}</td>
                  <td className="py-3.5 px-5 text-right tabular-nums">{row.points}</td>
                  <td className="py-3.5 px-5 text-right tabular-nums font-extrabold text-[var(--brand)]">
                    {row.xp}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 8. SHOP PAGE ---------------- */
export function ShopPage({ progress, onUpdateProgress, onToast }: SharedProps) {
  function redeem(itemId: string, cost: number, name: string) {
    if (progress.purchasedItemIds.includes(itemId)) {
      onToast('You already unlocked this item.');
      return;
    }
    if (progress.points < cost) {
      onToast(`You need ${cost - progress.points} more Points to unlock "${name}".`);
      return;
    }
    onUpdateProgress((prev) => ({
      ...prev,
      points: prev.points - cost,
      coins: Math.max(0, prev.coins - cost),
      purchasedItemIds: [...prev.purchasedItemIds, itemId],
    }));
    onToast(`Unlocked "${name}"!`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.03em] m-0">
            Apex Shop
          </h1>
          <p className="text-[var(--muted)] m-0 mt-1">
            Redeem study packs, extra mock seats, and campus rewards with your Points
          </p>
        </div>
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[14px] px-4 py-2.5 font-extrabold tabular-nums">
          Balance: <span className="text-[var(--brand)]">{progress.points} Points</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SHOP_ITEMS.map((item) => {
          const owned = progress.purchasedItemIds.includes(item.id);
          return (
            <div
              key={item.id}
              className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--muted)] font-semibold mb-2">
                  <span>{item.category}</span>
                  <span className="text-[var(--brand)] font-extrabold tabular-nums">
                    {item.cost} pts
                  </span>
                </div>
                <h2 className="text-[18px] font-bold m-0 mb-1.5">{item.name}</h2>
                <p className="text-sm text-[var(--muted)] m-0">{item.description}</p>
              </div>
              <button
                type="button"
                disabled={owned}
                onClick={() => redeem(item.id, item.cost, item.name)}
                className={`w-full rounded-[14px] py-2.5 px-4 font-bold text-sm flex items-center justify-center gap-2 transition ${
                  owned
                    ? 'bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)]'
                    : 'bg-[var(--brand)] text-[var(--on)] hover:brightness-95'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{owned ? 'Unlocked' : `Redeem (${item.cost} pts)`}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- 9. SERVICES PAGE ---------------- */
export function ServicesPage({ user, onToast }: { user: ApexUser; onToast: (msg: string) => void }) {
  const [booked, setBooked] = useState<string[]>([]);

  const services = [
    {
      id: 'srv-reg',
      title: 'College Board Exam Registration Assistance',
      desc: 'Step-by-step guidance for creating your College Board account, seat booking, and test center selection.',
      icon: BookMarked,
    },
    {
      id: 'srv-tutor',
      title: '1-on-1 Score Diagnostic Consultation',
      desc: 'Review your mock exam error patterns and build a 4-week score-raise plan.',
      icon: Trophy,
    },
    {
      id: 'srv-tech',
      title: 'Bluebook Device & Exam Readiness Check',
      desc: 'Verify laptop compatibility, Desmos practice settings, and exam-day checklist.',
      icon: Wrench,
    },
  ];

  const tgText = encodeURIComponent(
    `Apex SAT service request\nName: ${user.name}\nPhone: ${user.phone}\nGroup: ${user.g || '-'}`,
  );

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.03em] m-0">
          Student Services
        </h1>
        <p className="text-[var(--muted)] m-0 mt-1">
          Academic advising, College Board registration help, and direct teacher support
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
        {services.map((srv) => {
          const Icon = srv.icon;
          const isBooked = booked.includes(srv.id);
          return (
            <div
              key={srv.id}
              className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <span className="w-10 h-10 rounded-[12px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center mb-3">
                  <Icon className="w-5 h-5" />
                </span>
                <h2 className="text-[18px] font-bold m-0 mb-1.5">{srv.title}</h2>
                <p className="text-sm text-[var(--muted)] m-0">{srv.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isBooked) {
                    setBooked((b) => [...b, srv.id]);
                    onToast('Request submitted! Our advisor will reach out.');
                  }
                }}
                className={`w-full rounded-[14px] py-2.5 px-4 font-bold text-sm transition ${
                  isBooked
                    ? 'bg-[var(--tint)] text-[var(--brand)] border border-[var(--brand)]'
                    : 'border border-[var(--line)] hover:bg-[var(--tint)]'
                }`}
              >
                {isBooked ? 'Request sent' : 'Request service'}
              </button>
            </div>
          );
        })}
      </div>

      <div className="bg-[var(--tint)] border border-[var(--brand)] rounded-[22px] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-[18px] font-bold m-0">Need direct help from your teacher?</h3>
          <p className="text-sm text-[var(--muted)] m-0 mt-1">
            Message the Apex SAT coordinator directly on Telegram with your student profile.
          </p>
        </div>
        <a
          href={`https://t.me/Xvlseta?text=${tgText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 rounded-[14px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm flex items-center gap-2 hover:brightness-95 transition whitespace-nowrap"
        >
          <span>Open Telegram</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
