export type AuthMode = 'login' | 'register';

export type UserRole = 'super_admin' | 'teacher' | 'student';
export type UserStatus = 'pending' | 'approved';
export type AttendanceStatus = 'Keldi' | 'Kelmadi' | 'Sababli';
export type TaskType = 'Classwork' | 'Homework';

export interface Profile {
  id: string;
  full_name: string;
  email_or_phone: string;
  role: UserRole;
  is_admin: boolean;
  coins: number;
  status: UserStatus;
  sat_access: boolean;
  created_at: string;
}

export interface GroupRecord {
  id: string;
  teacher_id: string;
  name: string;
  lesson_days: string;
  lesson_time: string;
  created_at: string;
  studentCount?: number;
  teacher_name?: string;
}

export interface GroupStudentRecord {
  id: string;
  group_id: string;
  student_id: string;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  group_id: string;
  student_id: string;
  date: string;
  status: AttendanceStatus;
  recorded_by: string | null;
  updated_at: string;
}

export interface TaskRecord {
  id: string;
  group_id: string;
  teacher_id: string;
  type: TaskType;
  title: string;
  instructions: string;
  due_date: string | null;
  file_url: string | null;
  file_name: string | null;
  created_at: string;
}

export interface SubmissionRecord {
  id: string;
  task_id: string;
  student_id: string;
  notes: string;
  file_url: string | null;
  file_name: string | null;
  grade: string | null;
  teacher_feedback: string | null;
  coins_awarded: boolean;
  submitted_at: string;
}

export interface ApexUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  g: string;
}

export type NavPage =
  | 'dashboard'
  | 'roadmap'
  | 'classroom'
  | 'assessment'
  | 'vocabulary'
  | 'simulation'
  | 'midterm'
  | 'leaderboard'
  | 'shop'
  | 'services';

export interface GoalScores {
  o: string | number;
  e: string | number;
  m: string | number;
}

export interface LessonItem {
  t: 'class' | 'mock';
  ti: string;
  su: string;
  tm: string;
  room: string;
  instructor: string;
  homework?: string;
}

export interface SimulationResult {
  id: string;
  date: string;
  section: 'Full Digital SAT' | 'Reading & Writing' | 'Math';
  rwScore: number;
  mathScore: number;
  totalScore: number;
  accuracy: number;
}

export interface UserProgress {
  xp: number;
  points: number;
  coins: number;
  streak: number;
  completedTopicIds: string[];
  masteredWordIds: string[];
  completedHomeworkKeys: string[];
  purchasedItemIds: string[];
  simulationHistory: SimulationResult[];
  registeredMidterms: string[];
}

export interface RoadmapTopic {
  id: string;
  domain: 'Reading & Writing' | 'Math';
  title: string;
  subtitle: string;
  duration: string;
  xpReward: number;
  pointsReward: number;
  keyTakeaways: string[];
}

export interface SatQuestion {
  id: string;
  section: 'Reading & Writing' | 'Math';
  domain: string;
  difficulty: 'Foundation' | 'Medium' | 'Hard';
  passage?: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  desmosExpr?: string;
  isCustom?: boolean;
}

export interface SatAttemptRecord {
  id: string;
  student_id: string;
  student_name: string;
  section: 'Full Digital SAT' | 'Reading & Writing' | 'Math';
  rw_score: number;
  math_score: number;
  total_score: number;
  accuracy: number;
  module2_track: 'Standard' | 'Hard';
  created_at: string;
}

export interface VocabCard {
  id: string;
  word: string;
  pos: string;
  definition: string;
  example: string;
  synonyms: string[];
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category: 'Study Pack' | 'Mock Access' | 'Profile' | 'Center Merch';
  cost: number;
}

export interface SchoolEvent {
  id: string;
  title: string;
  dateLabel: string;
  time: string;
  location: string;
  category: 'Mock Exam' | 'Midterm' | 'Workshop';
}
