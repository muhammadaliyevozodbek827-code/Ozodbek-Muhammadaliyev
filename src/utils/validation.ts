// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 120,
  CONTACT_MIN: 3,
  CONTACT_MAX: 160,
  GROUP_NAME_MIN: 1,
  GROUP_NAME_MAX: 100,
  LESSON_DAYS_MIN: 2,
  LESSON_DAYS_MAX: 100,
  LESSON_TIME_MIN: 2,
  LESSON_TIME_MAX: 60,
  TASK_TITLE_MIN: 1,
  TASK_TITLE_MAX: 200,
  TASK_INSTRUCTIONS_MAX: 4000,
  DUE_DATE_MAX: 20,
  FILE_URL_MAX: 500,
  FILE_NAME_MAX: 255,
  SUBMISSION_NOTES_MAX: 4000,
  GRADE_MAX: 40,
  FEEDBACK_MAX: 1000,
  SAT_DOMAIN_MAX: 120,
  SAT_PASSAGE_MAX: 3000,
  SAT_PROMPT_MAX: 1200,
  SAT_OPTION_MAX: 400,
  SAT_EXPLANATION_MAX: 2000,
  SAT_DESMOS_MAX: 300,
} as const;

export function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function assertValidId(id: string, label = 'ID'): string {
  const clean = id.trim();
  if (!clean || clean.length > FIELD_LIMITS.ID_MAX || !FIELD_LIMITS.ID_PATTERN.test(clean)) {
    throw new Error(`${label} formati noto‘g‘ri.`);
  }
  return clean;
}
