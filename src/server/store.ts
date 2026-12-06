import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type UserRole = 'super_admin' | 'teacher' | 'student';
export type UserStatus = 'pending' | 'approved';
export type AttendanceStatus = 'Keldi' | 'Kelmadi' | 'Sababli';
export type TaskType = 'Classwork' | 'Homework';

export interface ProfileRow {
  id: string;
  full_name: string;
  email_or_phone: string;
  password_hash: string;
  role: UserRole;
  is_admin: boolean;
  coins: number;
  status: UserStatus;
  created_at: string;
}

export type PublicProfile = Omit<ProfileRow, 'password_hash'>;

export interface GroupRow {
  id: string;
  teacher_id: string;
  name: string;
  lesson_days: string;
  lesson_time: string;
  created_at: string;
}

export interface GroupStudentRow {
  id: string;
  group_id: string;
  student_id: string;
  created_at: string;
}

export interface AttendanceRow {
  id: string;
  group_id: string;
  student_id: string;
  date: string;
  status: AttendanceStatus;
  recorded_by: string | null;
  updated_at: string;
}

export interface TaskRow {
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

export interface SubmissionRow {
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

interface LocalDbSchema {
  profiles: ProfileRow[];
  groups: GroupRow[];
  group_students: GroupStudentRow[];
  attendance: AttendanceRow[];
  tasks: TaskRow[];
  submissions: SubmissionRow[];
}

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'apex-sat-db.json');

function ensureDirs(): void {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function normalizeIdentifier(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 9) {
    return digits.slice(-9);
  }
  return trimmed.toLowerCase();
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function toPublicProfile(row: ProfileRow): PublicProfile {
  const { password_hash: _pw, ...pub } = row;
  return pub;
}

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key || !/^https?:\/\//i.test(url)) {
    return null;
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

function readLocalDb(): LocalDbSchema {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const empty: LocalDbSchema = {
      profiles: [],
      groups: [],
      group_students: [],
      attendance: [],
      tasks: [],
      submissions: [],
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<LocalDbSchema>;
    return {
      profiles: parsed.profiles ?? [],
      groups: parsed.groups ?? [],
      group_students: parsed.group_students ?? [],
      attendance: parsed.attendance ?? [],
      tasks: parsed.tasks ?? [],
      submissions: parsed.submissions ?? [],
    };
  } catch {
    return {
      profiles: [],
      groups: [],
      group_students: [],
      attendance: [],
      tasks: [],
      submissions: [],
    };
  }
}

function writeLocalDb(db: LocalDbSchema): void {
  ensureDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export class ApexStore {
  private supabase: SupabaseClient | null;

  constructor() {
    ensureDirs();
    this.supabase = getSupabaseClient();
  }

  isUsingSupabase(): boolean {
    return this.supabase !== null;
  }

  async ensureEnvAdmin(): Promise<void> {
    const adminPassword = process.env.ADMIN_PASSWORD?.trim();
    if (!adminPassword) return;
    const existingSuperAdmins = await this.listProfilesByRole('super_admin');
    if (existingSuperAdmins.length > 0) return;

    const identifier = 'admin@apexsat.uz';
    const existing = await this.findProfileByIdentifier(identifier);
    if (existing) return;

    await this.createProfile({
      full_name: 'Apex Super Admin',
      email_or_phone: identifier,
      password_hash: hashPasswordScrypt(adminPassword),
      role: 'super_admin',
      is_admin: true,
      coins: 0,
      status: 'approved',
    });
  }

  async hasSuperAdmin(): Promise<boolean> {
    const admins = await this.listProfilesByRole('super_admin');
    return admins.length > 0;
  }

  async listProfilesByRole(role: UserRole): Promise<ProfileRow[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase.from('profiles').select('*').eq('role', role);
      if (error) throw new Error(error.message);
      return (data ?? []) as ProfileRow[];
    }
    return readLocalDb().profiles.filter((p) => p.role === role);
  }

  async listAllProfiles(): Promise<ProfileRow[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as ProfileRow[];
    }
    return [...readLocalDb().profiles].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
  }

  async findProfileById(id: string): Promise<ProfileRow | null> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as ProfileRow | null) ?? null;
    }
    return readLocalDb().profiles.find((p) => p.id === id) ?? null;
  }

  async findProfileByIdentifier(rawIdentifier: string): Promise<ProfileRow | null> {
    const normalized = normalizeIdentifier(rawIdentifier);
    const trimmedLower = rawIdentifier.trim().toLowerCase();
    if (this.supabase) {
      const { data, error } = await this.supabase.from('profiles').select('*');
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as ProfileRow[];
      return (
        rows.find(
          (p) =>
            normalizeIdentifier(p.email_or_phone) === normalized ||
            p.email_or_phone.trim().toLowerCase() === trimmedLower,
        ) ?? null
      );
    }
    return (
      readLocalDb().profiles.find(
        (p) =>
          normalizeIdentifier(p.email_or_phone) === normalized ||
          p.email_or_phone.trim().toLowerCase() === trimmedLower,
      ) ?? null
    );
  }

  async createProfile(input: {
    full_name: string;
    email_or_phone: string;
    password_hash: string;
    role: UserRole;
    is_admin: boolean;
    coins: number;
    status: UserStatus;
  }): Promise<ProfileRow> {
    const row: ProfileRow = {
      id: crypto.randomUUID(),
      full_name: input.full_name,
      email_or_phone: input.email_or_phone,
      password_hash: input.password_hash,
      role: input.role,
      is_admin: input.is_admin,
      coins: input.coins,
      status: input.status,
      created_at: new Date().toISOString(),
    };
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('profiles')
        .insert(row)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as ProfileRow;
    }
    const db = readLocalDb();
    db.profiles.push(row);
    writeLocalDb(db);
    return row;
  }

  async updateProfile(
    id: string,
    patch: Partial<Pick<ProfileRow, 'role' | 'is_admin' | 'coins' | 'status'>>,
  ): Promise<ProfileRow | null> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('profiles')
        .update(patch)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as ProfileRow | null) ?? null;
    }
    const db = readLocalDb();
    const idx = db.profiles.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    db.profiles[idx] = { ...db.profiles[idx], ...patch };
    writeLocalDb(db);
    return db.profiles[idx];
  }

  async deleteProfile(id: string): Promise<void> {
    if (this.supabase) {
      const { error } = await this.supabase.from('profiles').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }
    const db = readLocalDb();
    db.profiles = db.profiles.filter((p) => p.id !== id);
    db.group_students = db.group_students.filter((gs) => gs.student_id !== id);
    writeLocalDb(db);
  }

  /* ---- Groups & Group Students ---- */
  async listGroups(): Promise<GroupRow[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('groups')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as GroupRow[];
    }
    return [...readLocalDb().groups].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
  }

  async findGroupById(id: string): Promise<GroupRow | null> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('groups')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as GroupRow | null) ?? null;
    }
    return readLocalDb().groups.find((g) => g.id === id) ?? null;
  }

  async createGroup(input: {
    teacher_id: string;
    name: string;
    lesson_days: string;
    lesson_time: string;
  }): Promise<GroupRow> {
    const row: GroupRow = {
      id: crypto.randomUUID(),
      teacher_id: input.teacher_id,
      name: input.name,
      lesson_days: input.lesson_days,
      lesson_time: input.lesson_time,
      created_at: new Date().toISOString(),
    };
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('groups')
        .insert(row)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as GroupRow;
    }
    const db = readLocalDb();
    db.groups.push(row);
    writeLocalDb(db);
    return row;
  }

  async listGroupStudents(groupId?: string): Promise<GroupStudentRow[]> {
    if (this.supabase) {
      let query = this.supabase.from('group_students').select('*');
      if (groupId) query = query.eq('group_id', groupId);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as GroupStudentRow[];
    }
    const rows = readLocalDb().group_students;
    return groupId ? rows.filter((gs) => gs.group_id === groupId) : rows;
  }

  async addStudentToGroup(groupId: string, studentId: string): Promise<GroupStudentRow> {
    if (this.supabase) {
      const existing = await this.supabase
        .from('group_students')
        .select('*')
        .eq('group_id', groupId)
        .eq('student_id', studentId)
        .maybeSingle();
      if (existing.data) return existing.data as GroupStudentRow;
      const row: GroupStudentRow = {
        id: crypto.randomUUID(),
        group_id: groupId,
        student_id: studentId,
        created_at: new Date().toISOString(),
      };
      const { data, error } = await this.supabase
        .from('group_students')
        .insert(row)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as GroupStudentRow;
    }
    const db = readLocalDb();
    const existing = db.group_students.find(
      (gs) => gs.group_id === groupId && gs.student_id === studentId,
    );
    if (existing) return existing;
    const row: GroupStudentRow = {
      id: crypto.randomUUID(),
      group_id: groupId,
      student_id: studentId,
      created_at: new Date().toISOString(),
    };
    db.group_students.push(row);
    writeLocalDb(db);
    return row;
  }

  async removeStudentFromGroup(groupId: string, studentId: string): Promise<void> {
    if (this.supabase) {
      const { error } = await this.supabase
        .from('group_students')
        .delete()
        .eq('group_id', groupId)
        .eq('student_id', studentId);
      if (error) throw new Error(error.message);
      return;
    }
    const db = readLocalDb();
    db.group_students = db.group_students.filter(
      (gs) => !(gs.group_id === groupId && gs.student_id === studentId),
    );
    writeLocalDb(db);
  }

  /* ---- Attendance ---- */
  async listAttendance(groupId: string, date?: string): Promise<AttendanceRow[]> {
    if (this.supabase) {
      let query = this.supabase.from('attendance').select('*').eq('group_id', groupId);
      if (date) query = query.eq('date', date);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as AttendanceRow[];
    }
    return readLocalDb().attendance.filter(
      (a) => a.group_id === groupId && (!date || a.date === date),
    );
  }

  async listAttendanceForStudent(studentId: string): Promise<AttendanceRow[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('attendance')
        .select('*')
        .eq('student_id', studentId)
        .order('date', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as AttendanceRow[];
    }
    return readLocalDb()
      .attendance.filter((a) => a.student_id === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  async upsertAttendance(
    groupId: string,
    date: string,
    recordedBy: string,
    records: { student_id: string; status: AttendanceStatus }[],
  ): Promise<AttendanceRow[]> {
    const now = new Date().toISOString();
    if (this.supabase) {
      const payload = records.map((r) => ({
        group_id: groupId,
        student_id: r.student_id,
        date,
        status: r.status,
        recorded_by: recordedBy,
        updated_at: now,
      }));
      const { data, error } = await this.supabase
        .from('attendance')
        .upsert(payload, { onConflict: 'group_id,student_id,date' })
        .select('*');
      if (error) throw new Error(error.message);
      return (data ?? []) as AttendanceRow[];
    }

    const db = readLocalDb();
    const updated: AttendanceRow[] = [];
    for (const rec of records) {
      const idx = db.attendance.findIndex(
        (a) => a.group_id === groupId && a.student_id === rec.student_id && a.date === date,
      );
      if (idx >= 0) {
        db.attendance[idx] = {
          ...db.attendance[idx],
          status: rec.status,
          recorded_by: recordedBy,
          updated_at: now,
        };
        updated.push(db.attendance[idx]);
      } else {
        const created: AttendanceRow = {
          id: crypto.randomUUID(),
          group_id: groupId,
          student_id: rec.student_id,
          date,
          status: rec.status,
          recorded_by: recordedBy,
          updated_at: now,
        };
        db.attendance.push(created);
        updated.push(created);
      }
    }
    writeLocalDb(db);
    return updated;
  }

  /* ---- Tasks & Submissions ---- */
  async listTasksForGroup(groupId: string): Promise<TaskRow[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('tasks')
        .select('*')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as TaskRow[];
    }
    return readLocalDb()
      .tasks.filter((t) => t.group_id === groupId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async findTaskById(taskId: string): Promise<TaskRow | null> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as TaskRow | null) ?? null;
    }
    return readLocalDb().tasks.find((t) => t.id === taskId) ?? null;
  }

  async createTask(input: {
    group_id: string;
    teacher_id: string;
    type: TaskType;
    title: string;
    instructions: string;
    due_date: string | null;
    file_url: string | null;
    file_name: string | null;
  }): Promise<TaskRow> {
    const row: TaskRow = {
      id: crypto.randomUUID(),
      group_id: input.group_id,
      teacher_id: input.teacher_id,
      type: input.type,
      title: input.title,
      instructions: input.instructions,
      due_date: input.due_date,
      file_url: input.file_url,
      file_name: input.file_name,
      created_at: new Date().toISOString(),
    };
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('tasks')
        .insert(row)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as TaskRow;
    }
    const db = readLocalDb();
    db.tasks.push(row);
    writeLocalDb(db);
    return row;
  }

  async listSubmissionsForTasks(taskIds: string[]): Promise<SubmissionRow[]> {
    if (taskIds.length === 0) return [];
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('submissions')
        .select('*')
        .in('task_id', taskIds)
        .order('submitted_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as SubmissionRow[];
    }
    const idSet = new Set(taskIds);
    return readLocalDb()
      .submissions.filter((s) => idSet.has(s.task_id))
      .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
  }

  async findSubmissionById(id: string): Promise<SubmissionRow | null> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('submissions')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as SubmissionRow | null) ?? null;
    }
    return readLocalDb().submissions.find((s) => s.id === id) ?? null;
  }

  async upsertStudentSubmission(input: {
    task_id: string;
    student_id: string;
    notes: string;
    file_url: string | null;
    file_name: string | null;
  }): Promise<SubmissionRow> {
    const now = new Date().toISOString();
    if (this.supabase) {
      const { data: existing } = await this.supabase
        .from('submissions')
        .select('*')
        .eq('task_id', input.task_id)
        .eq('student_id', input.student_id)
        .maybeSingle();

      if (existing) {
        const current = existing as SubmissionRow;
        const { data, error } = await this.supabase
          .from('submissions')
          .update({
            notes: input.notes,
            file_url: input.file_url ?? current.file_url,
            file_name: input.file_name ?? current.file_name,
            submitted_at: now,
          })
          .eq('id', current.id)
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return data as SubmissionRow;
      }

      const row: SubmissionRow = {
        id: crypto.randomUUID(),
        task_id: input.task_id,
        student_id: input.student_id,
        notes: input.notes,
        file_url: input.file_url,
        file_name: input.file_name,
        grade: null,
        teacher_feedback: null,
        coins_awarded: false,
        submitted_at: now,
      };
      const { data, error } = await this.supabase
        .from('submissions')
        .insert(row)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as SubmissionRow;
    }

    const db = readLocalDb();
    const idx = db.submissions.findIndex(
      (s) => s.task_id === input.task_id && s.student_id === input.student_id,
    );
    if (idx >= 0) {
      db.submissions[idx] = {
        ...db.submissions[idx],
        notes: input.notes,
        file_url: input.file_url ?? db.submissions[idx].file_url,
        file_name: input.file_name ?? db.submissions[idx].file_name,
        submitted_at: now,
      };
      writeLocalDb(db);
      return db.submissions[idx];
    }

    const row: SubmissionRow = {
      id: crypto.randomUUID(),
      task_id: input.task_id,
      student_id: input.student_id,
      notes: input.notes,
      file_url: input.file_url,
      file_name: input.file_name,
      grade: null,
      teacher_feedback: null,
      coins_awarded: false,
      submitted_at: now,
    };
    db.submissions.push(row);
    writeLocalDb(db);
    return row;
  }

  async gradeAndAwardSubmission(
    submissionId: string,
    grade: string,
    teacherFeedback: string,
    awardFiveCoins: boolean,
  ): Promise<{ submission: SubmissionRow; coinsAdded: number; newStudentCoins: number }> {
    const sub = await this.findSubmissionById(submissionId);
    if (!sub) {
      throw new Error('Submission not found.');
    }

    const shouldAward = awardFiveCoins && !sub.coins_awarded;
    const student = await this.findProfileById(sub.student_id);
    if (!student) {
      throw new Error('Student profile not found.');
    }

    if (this.supabase) {
      const nextCoinsAwarded = sub.coins_awarded || shouldAward;
      const { data: updatedSub, error: subErr } = await this.supabase
        .from('submissions')
        .update({
          grade,
          teacher_feedback: teacherFeedback || null,
          coins_awarded: nextCoinsAwarded,
        })
        .eq('id', submissionId)
        .eq('coins_awarded', sub.coins_awarded)
        .select('*')
        .single();
      if (subErr) throw new Error(subErr.message);

      let newStudentCoins = student.coins;
      if (shouldAward) {
        newStudentCoins = student.coins + 5;
        await this.updateProfile(student.id, { coins: newStudentCoins });
      }
      return {
        submission: updatedSub as SubmissionRow,
        coinsAdded: shouldAward ? 5 : 0,
        newStudentCoins,
      };
    }

    const db = readLocalDb();
    const sIdx = db.submissions.findIndex((s) => s.id === submissionId);
    if (sIdx === -1) throw new Error('Submission not found.');

    const currentSub = db.submissions[sIdx];
    const localShouldAward = awardFiveCoins && !currentSub.coins_awarded;
    db.submissions[sIdx] = {
      ...currentSub,
      grade,
      teacher_feedback: teacherFeedback || null,
      coins_awarded: currentSub.coins_awarded || localShouldAward,
    };

    const pIdx = db.profiles.findIndex((p) => p.id === currentSub.student_id);
    let newStudentCoins = student.coins;
    if (pIdx >= 0 && localShouldAward) {
      newStudentCoins = (db.profiles[pIdx].coins ?? 0) + 5;
      db.profiles[pIdx] = { ...db.profiles[pIdx], coins: newStudentCoins };
    }
    writeLocalDb(db);

    return {
      submission: db.submissions[sIdx],
      coinsAdded: localShouldAward ? 5 : 0,
      newStudentCoins,
    };
  }

  /* ---- File Upload Storage (Supabase Storage or local uploads dir) ---- */
  async saveUploadedFile(file: Express.Multer.File): Promise<{ url: string; name: string }> {
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12);
    const storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;

    if (this.supabase) {
      const { error } = await this.supabase.storage
        .from('apex-files')
        .upload(storedName, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });
      if (error) throw new Error(`Storage upload failed: ${error.message}`);
      const { data: pub } = this.supabase.storage.from('apex-files').getPublicUrl(storedName);
      return { url: pub.publicUrl, name: file.originalname };
    }

    ensureDirs();
    const targetPath = path.resolve(UPLOAD_DIR, storedName);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
      throw new Error('Invalid file path');
    }
    fs.writeFileSync(targetPath, file.buffer);
    return {
      url: `/api/uploads/${encodeURIComponent(storedName)}`,
      name: file.originalname,
    };
  }
}
