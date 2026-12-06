import type { ApexUser, GoalScores, LessonItem, UserProgress } from '../types';

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function normalizeDigits(value: string): string {
  return String(value).replace(/\D/g, '').slice(-9);
}

export async function hashPassword(id: string, password: string): Promise<string> {
  if (!(window.crypto && window.crypto.subtle)) {
    throw new Error('Secure Web Crypto is unavailable in this browser.');
  }
  const bytes = new TextEncoder().encode(`apex:${id}:${password}`);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => ('0' + b.toString(16)).slice(-2))
    .join('');
}

export function getUsers(): ApexUser[] {
  return loadJson<ApexUser[]>('apex_users', []);
}

export function saveUsers(users: ApexUser[]): boolean {
  return saveJson('apex_users', users);
}

export function getSessionUser(): ApexUser | null {
  const sessionId = loadJson<string>('apex_session', '');
  if (!sessionId) return null;
  return getUsers().find((u) => u.id === sessionId) ?? null;
}

export function setSessionUserId(id: string): void {
  saveJson('apex_session', id);
}

export function clearSession(): void {
  removeKey('apex_session');
}

export function userPrefix(userId: string): string {
  return `u${userId}:`;
}

export const DEFAULT_PROGRESS: UserProgress = {
  xp: 0,
  points: 0,
  coins: 0,
  streak: 0,
  completedTopicIds: [],
  masteredWordIds: [],
  completedHomeworkKeys: [],
  purchasedItemIds: [],
  simulationHistory: [],
  registeredMidterms: [],
};

export function loadGoalScores(userId: string): GoalScores {
  return loadJson<GoalScores>(`${userPrefix(userId)}goal`, { o: '', e: '', m: '' });
}

export function saveGoalScores(userId: string, goal: GoalScores): void {
  saveJson(`${userPrefix(userId)}goal`, goal);
}

export function loadExamDate(userId: string): string {
  return loadJson<string>(`${userPrefix(userId)}exam`, '');
}

export function saveExamDate(userId: string, examDate: string): void {
  saveJson(`${userPrefix(userId)}exam`, examDate);
}

export function loadTelegramSent(userId: string): boolean {
  return !!loadJson<boolean>(`${userPrefix(userId)}sent`, false);
}

export function saveTelegramSent(userId: string, sent: boolean): void {
  saveJson(`${userPrefix(userId)}sent`, sent);
}

export function loadProgress(userId: string): UserProgress {
  const stored = loadJson<Partial<UserProgress>>(`${userPrefix(userId)}progress`, {});
  return { ...DEFAULT_PROGRESS, ...stored };
}

export function saveProgress(userId: string, progress: UserProgress): void {
  saveJson(`${userPrefix(userId)}progress`, progress);
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AS';
  const first = parts[0][0] ?? '';
  const second = parts[1]?.[0] ?? parts[0][1] ?? '';
  return (first + second).toUpperCase();
}

export function getFirstName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts[0] ?? 'Student';
}

export function getLessonsForDate(date: Date, groupLabel?: string): LessonItem[] {
  const group = groupLabel && groupLabel !== 'Not sure yet' ? groupLabel : 'Group A';
  const weekday = date.getDay();
  const dayOfMonth = date.getDate();

  if (weekday === 6 && dayOfMonth >= 22 && dayOfMonth <= 28) {
    return [
      {
        t: 'mock',
        ti: 'Full-length mock test',
        su: 'Digital SAT format',
        tm: '10:00',
        room: 'Main Hall · Room 101',
        instructor: 'Apex Exam Proctors',
        homework: 'Review previous mock error log before 10:00.',
      },
    ];
  }
  if (weekday === 2) {
    return [
      {
        t: 'class',
        ti: `${group} | Math`,
        su: 'Algebra and linear equations',
        tm: '14:00',
        room: 'Room 204',
        instructor: 'Mr. Sardor K.',
        homework: 'Complete 20 linear systems drills in Assessment.',
      },
    ];
  }
  if (weekday === 4) {
    return [
      {
        t: 'class',
        ti: `${group} | Reading & Writing`,
        su: 'Grammar and punctuation',
        tm: '14:00',
        room: 'Room 202',
        instructor: 'Ms. Madina A.',
        homework: 'Master 8 SAT vocabulary cards & clause rules.',
      },
    ];
  }
  if (weekday === 6) {
    return [
      {
        t: 'class',
        ti: `${group} | Math`,
        su: 'Problem solving',
        tm: '14:00',
        room: 'Room 204',
        instructor: 'Mr. Sardor K.',
        homework: 'Solve 15 percentage & ratio word problems.',
      },
    ];
  }
  return [];
}

export function hasHomeworkDue(date: Date, groupLabel?: string): boolean {
  const nextDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return getLessonsForDate(nextDay, groupLabel).some((lesson) => lesson.t === 'class');
}

export function getNextLessonDate(fromDate: Date, groupLabel?: string): Date {
  const candidate = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  for (let i = 0; i < 31; i += 1) {
    if (getLessonsForDate(candidate, groupLabel).length > 0) {
      return candidate;
    }
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate;
}

export function getEnglishLevel(xp: number): { current: string; next: string } {
  if (xp >= 600) return { current: 'Peak', next: 'Mastery 800' };
  if (xp >= 250) return { current: 'Senior', next: 'Peak' };
  return { current: 'Middle', next: 'Senior' };
}
