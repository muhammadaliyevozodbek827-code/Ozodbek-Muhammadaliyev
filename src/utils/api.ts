import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type {
  AttendanceRecord,
  AttendanceStatus,
  GroupRecord,
  GroupStudentRecord,
  Profile,
  SatAttemptRecord,
  SatQuestion,
  SubmissionRecord,
  TaskRecord,
  TaskType,
} from '../types';
import { assertValidId, clampString, FIELD_LIMITS } from './validation';

export const SUPER_ADMIN_EMAIL = 'muhammadaliyevozodbek827@gmail.com';

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapProfile(data: DocumentData): Profile {
  const isAdm = Boolean(data.is_admin) || data.role === 'super_admin';
  return {
    id: String(data.id ?? ''),
    full_name: String(data.full_name ?? ''),
    email_or_phone: String(data.email_or_phone ?? ''),
    role: (data.role as Profile['role']) ?? 'student',
    is_admin: Boolean(data.is_admin),
    coins: Number(data.coins ?? 0),
    status: (data.status as Profile['status']) ?? 'pending',
    sat_access:
      data.sat_access !== undefined
        ? Boolean(data.sat_access)
        : isAdm || data.role === 'teacher',
    created_at: timestampToIso(data.created_at),
  };
}

function mapGroup(data: DocumentData): GroupRecord {
  return {
    id: String(data.id ?? ''),
    teacher_id: String(data.teacher_id ?? ''),
    teacher_name: String(data.teacher_name ?? ''),
    name: String(data.name ?? ''),
    lesson_days: String(data.lesson_days ?? ''),
    lesson_time: String(data.lesson_time ?? ''),
    created_at: timestampToIso(data.created_at),
  };
}

function mapTask(data: DocumentData): TaskRecord {
  const due = String(data.due_date ?? '').trim();
  const fUrl = String(data.file_url ?? '').trim();
  const fName = String(data.file_name ?? '').trim();
  return {
    id: String(data.id ?? ''),
    group_id: String(data.group_id ?? ''),
    teacher_id: String(data.teacher_id ?? ''),
    type: (data.type as TaskType) === 'Classwork' ? 'Classwork' : 'Homework',
    title: String(data.title ?? ''),
    instructions: String(data.instructions ?? ''),
    due_date: due || null,
    file_url: fUrl || null,
    file_name: fName || null,
    created_at: timestampToIso(data.created_at),
  };
}

function mapSubmission(data: DocumentData): SubmissionRecord {
  const fUrl = String(data.file_url ?? '').trim();
  const fName = String(data.file_name ?? '').trim();
  const grade = String(data.grade ?? '').trim();
  const fb = String(data.teacher_feedback ?? '').trim();
  return {
    id: String(data.id ?? ''),
    task_id: String(data.task_id ?? ''),
    student_id: String(data.student_id ?? ''),
    notes: String(data.notes ?? ''),
    file_url: fUrl || null,
    file_name: fName || null,
    grade: grade || null,
    teacher_feedback: fb || null,
    coins_awarded: Boolean(data.coins_awarded),
    submitted_at: timestampToIso(data.submitted_at),
  };
}

async function uploadFileToServer(file: File): Promise<{ url: string; name: string }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Fayl yuklash uchun tizimga kiring.');
  const token = await user.getIdToken();
  const form = new FormData();
  form.append('file', file);

  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = (await res.json().catch(() => ({}))) as {
    url?: string;
    name?: string;
    error?: string;
  };
  if (!res.ok || !data.url || !data.name) {
    throw new Error(data.error || 'Faylni yuklashda xatolik.');
  }
  return {
    url: clampString(data.url, FIELD_LIMITS.FILE_URL_MAX),
    name: clampString(data.name, FIELD_LIMITS.FILE_NAME_MAX),
  };
}

/* ---------------- AUTH ---------------- */
const profileLocks = new Map<string, Promise<unknown>>();

async function withProfileLock<T>(uid: string, fn: () => Promise<T>): Promise<T> {
  const prev = profileLocks.get(uid) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  profileLocks.set(uid, next);
  try {
    return await next;
  } finally {
    if (profileLocks.get(uid) === next) {
      profileLocks.delete(uid);
    }
  }
}

export async function fetchProfileByUid(uid: string): Promise<Profile | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    if (!snap.exists()) return null;
    return mapProfile(snap.data());
  } catch (err) {
    if (!auth.currentUser) return null;
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function signInWithGoogle(options?: {
  full_name?: string;
  email_or_phone?: string;
}): Promise<Profile> {
  const cred = await signInWithPopup(auth, googleProvider);
  const user = cred.user;
  const uid = assertValidId(user.uid, 'User ID');

  return withProfileLock(uid, async () => {
    const existing = await fetchProfileByUid(uid);
    const isSuperAdmin =
      user.email?.toLowerCase() === SUPER_ADMIN_EMAIL && user.emailVerified;

    if (existing) {
      if (
        isSuperAdmin &&
        (existing.role !== 'super_admin' ||
          !existing.is_admin ||
          existing.status !== 'approved' ||
          !existing.sat_access)
      ) {
        const path = `profiles/${uid}`;
        try {
          await updateDoc(doc(db, 'profiles', uid), {
            role: 'super_admin',
            is_admin: true,
            status: 'approved',
            sat_access: true,
          });
          const refreshed = await fetchProfileByUid(uid);
          if (refreshed) return refreshed;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
      return existing;
    }

    const fallbackName = isSuperAdmin ? 'Apex Super Admin' : 'Apex O‘quvchi';
    const rawName = options?.full_name?.trim() || user.displayName?.trim() || fallbackName;
    const fullName =
      rawName.length >= FIELD_LIMITS.FULL_NAME_MIN
        ? clampString(rawName, FIELD_LIMITS.FULL_NAME_MAX)
        : fallbackName;

    const rawContact = options?.email_or_phone?.trim() || user.email?.trim() || uid;
    const contact =
      rawContact.length >= FIELD_LIMITS.CONTACT_MIN
        ? clampString(rawContact, FIELD_LIMITS.CONTACT_MAX)
        : uid;

    const path = `profiles/${uid}`;
    try {
      await setDoc(doc(db, 'profiles', uid), {
        id: uid,
        full_name: fullName,
        email_or_phone: contact,
        role: isSuperAdmin ? 'super_admin' : 'student',
        is_admin: isSuperAdmin,
        coins: 0,
        status: isSuperAdmin ? 'approved' : 'pending',
        sat_access: isSuperAdmin,
        created_at: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }

    const created = await fetchProfileByUid(uid);
    if (!created) {
      throw new Error('Profil yaratilmadi.');
    }
    return created;
  });
}

export async function ensureSuperAdminProfileIfMatched(): Promise<Profile | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const uid = assertValidId(user.uid, 'User ID');

  return withProfileLock(uid, async () => {
    const existing = await fetchProfileByUid(uid);
    const isSuperAdmin =
      user.email?.toLowerCase() === SUPER_ADMIN_EMAIL && user.emailVerified;

    if (existing) {
      if (
        isSuperAdmin &&
        (existing.role !== 'super_admin' ||
          !existing.is_admin ||
          existing.status !== 'approved' ||
          !existing.sat_access)
      ) {
        try {
          await updateDoc(doc(db, 'profiles', uid), {
            role: 'super_admin',
            is_admin: true,
            status: 'approved',
            sat_access: true,
          });
          return await fetchProfileByUid(uid);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `profiles/${uid}`);
        }
      }
      return existing;
    }

    if (isSuperAdmin) {
      const fullName = clampString(
        user.displayName?.trim() || 'Apex Super Admin',
        FIELD_LIMITS.FULL_NAME_MAX,
      );
      const contact = clampString(user.email || uid, FIELD_LIMITS.CONTACT_MAX);
      try {
        await setDoc(doc(db, 'profiles', uid), {
          id: uid,
          full_name: fullName.length >= 2 ? fullName : 'Apex Super Admin',
          email_or_phone: contact,
          role: 'super_admin',
          is_admin: true,
          coins: 0,
          status: 'approved',
          sat_access: true,
          created_at: serverTimestamp(),
        });
        return await fetchProfileByUid(uid);
      } catch (err) {
        if (!auth.currentUser) return null;
        handleFirestoreError(err, OperationType.CREATE, `profiles/${uid}`);
      }
    }
    return null;
  });
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

/* ---------------- ADMIN ---------------- */
export interface AdminOverviewData {
  pendingUsers: Profile[];
  approvedTeachers: Profile[];
  approvedStudents: Profile[];
  groups: GroupRecord[];
  groupStudents: GroupStudentRecord[];
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  if (!auth.currentUser?.uid) throw new Error('Tizimga kiring.');
  try {
    const [profilesSnap, groupsSnap, linksSnap] = await Promise.all([
      getDocs(query(collection(db, 'profiles'), orderBy('created_at', 'desc'), limit(500))),
      getDocs(query(collection(db, 'groups'), orderBy('created_at', 'desc'), limit(200))),
      getDocs(query(collection(db, 'group_students'), limit(1000))),
    ]);

    const profiles = profilesSnap.docs.map((d) => mapProfile(d.data()));
    const groups = groupsSnap.docs.map((d) => mapGroup(d.data()));
    const groupStudents: GroupStudentRecord[] = linksSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        group_id: String(data.group_id ?? ''),
        student_id: String(data.student_id ?? ''),
        created_at: timestampToIso(data.created_at),
      };
    });

    return {
      pendingUsers: profiles.filter((p) => p.status === 'pending'),
      approvedTeachers: profiles.filter((p) => p.status === 'approved' && p.role === 'teacher'),
      approvedStudents: profiles.filter((p) => p.status === 'approved' && p.role === 'student'),
      groups,
      groupStudents,
    };
  } catch (err) {
    if (!auth.currentUser) throw new Error('Sessiya yakunlandi.');
    handleFirestoreError(err, OperationType.LIST, 'profiles');
  }
}

export async function approvePendingUser(payload: {
  userId: string;
  role: 'teacher' | 'student';
  groupId?: string;
  satAccess?: boolean;
}): Promise<void> {
  const userId = assertValidId(payload.userId, 'Foydalanuvchi ID');
  const userSnap = await getDoc(doc(db, 'profiles', userId)).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `profiles/${userId}`),
  );
  if (!userSnap.exists()) {
    throw new Error('Foydalanuvchi topilmadi.');
  }
  const target = mapProfile(userSnap.data());

  const batch = writeBatch(db);
  batch.update(doc(db, 'profiles', userId), {
    role: payload.role,
    status: 'approved',
    sat_access: payload.role === 'teacher' ? true : Boolean(payload.satAccess),
  });

  if (payload.role === 'student' && payload.groupId) {
    const groupId = assertValidId(payload.groupId, 'Guruh ID');
    const grpSnap = await getDoc(doc(db, 'groups', groupId)).catch((err) =>
      handleFirestoreError(err, OperationType.GET, `groups/${groupId}`),
    );
    if (!grpSnap.exists()) {
      throw new Error('Tanlangan guruh topilmadi.');
    }
    const grp = mapGroup(grpSnap.data());
    const linkId = `${groupId}_${userId}`;

    batch.set(doc(db, 'groups', groupId, 'members', userId), {
      id: userId,
      group_id: groupId,
      student_id: userId,
      full_name: clampString(target.full_name, FIELD_LIMITS.FULL_NAME_MAX),
      coins: target.coins,
      created_at: serverTimestamp(),
    });
    batch.set(doc(db, 'group_students', linkId), {
      id: linkId,
      group_id: groupId,
      student_id: userId,
      teacher_id: grp.teacher_id,
      group_name: clampString(grp.name, FIELD_LIMITS.GROUP_NAME_MAX),
      teacher_name: clampString(grp.teacher_name || 'O‘qituvchi', FIELD_LIMITS.FULL_NAME_MAX),
      lesson_days: clampString(grp.lesson_days, FIELD_LIMITS.LESSON_DAYS_MAX),
      lesson_time: clampString(grp.lesson_time, FIELD_LIMITS.LESSON_TIME_MAX),
      created_at: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profiles/${userId}`);
  }
}

export async function rejectPendingUser(userId: string): Promise<void> {
  const cleanId = assertValidId(userId, 'Foydalanuvchi ID');
  try {
    await deleteDoc(doc(db, 'profiles', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `profiles/${cleanId}`);
  }
}

export async function createAdminGroup(payload: {
  teacher_id: string;
  name: string;
  lesson_days: string;
  lesson_time: string;
}): Promise<{ group: GroupRecord }> {
  const teacherId = assertValidId(payload.teacher_id, 'O‘qituvchi ID');
  const name = clampString(payload.name, FIELD_LIMITS.GROUP_NAME_MAX);
  const lessonDays = clampString(payload.lesson_days, FIELD_LIMITS.LESSON_DAYS_MAX);
  const lessonTime = clampString(payload.lesson_time, FIELD_LIMITS.LESSON_TIME_MAX);

  if (
    name.length < FIELD_LIMITS.GROUP_NAME_MIN ||
    lessonDays.length < FIELD_LIMITS.LESSON_DAYS_MIN ||
    lessonTime.length < FIELD_LIMITS.LESSON_TIME_MIN
  ) {
    throw new Error('Barcha guruh maydonlarini to‘liq kiriting.');
  }

  const teacherSnap = await getDoc(doc(db, 'profiles', teacherId)).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `profiles/${teacherId}`),
  );
  if (!teacherSnap.exists()) {
    throw new Error('Tanlangan o‘qituvchi topilmadi.');
  }
  const teacher = mapProfile(teacherSnap.data());
  const groupId = crypto.randomUUID();
  const groupDoc = {
    id: groupId,
    teacher_id: teacherId,
    teacher_name: clampString(teacher.full_name, FIELD_LIMITS.FULL_NAME_MAX),
    name,
    lesson_days: lessonDays,
    lesson_time: lessonTime,
    created_at: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'groups', groupId), groupDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}`);
  }

  return {
    group: {
      id: groupId,
      teacher_id: teacherId,
      teacher_name: groupDoc.teacher_name,
      name,
      lesson_days: lessonDays,
      lesson_time: lessonTime,
      created_at: new Date().toISOString(),
    },
  };
}

export async function addStudentToGroup(groupId: string, studentId: string): Promise<void> {
  const cleanGroupId = assertValidId(groupId, 'Guruh ID');
  const cleanStudentId = assertValidId(studentId, 'O‘quvchi ID');

  const [grpSnap, stSnap] = await Promise.all([
    getDoc(doc(db, 'groups', cleanGroupId)).catch((err) =>
      handleFirestoreError(err, OperationType.GET, `groups/${cleanGroupId}`),
    ),
    getDoc(doc(db, 'profiles', cleanStudentId)).catch((err) =>
      handleFirestoreError(err, OperationType.GET, `profiles/${cleanStudentId}`),
    ),
  ]);

  if (!grpSnap.exists() || !stSnap.exists()) {
    throw new Error('Guruh yoki o‘quvchi topilmadi.');
  }

  const grp = mapGroup(grpSnap.data());
  const st = mapProfile(stSnap.data());
  const linkId = `${cleanGroupId}_${cleanStudentId}`;

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', cleanGroupId, 'members', cleanStudentId), {
    id: cleanStudentId,
    group_id: cleanGroupId,
    student_id: cleanStudentId,
    full_name: clampString(st.full_name, FIELD_LIMITS.FULL_NAME_MAX),
    coins: st.coins,
    created_at: serverTimestamp(),
  });
  batch.set(doc(db, 'group_students', linkId), {
    id: linkId,
    group_id: cleanGroupId,
    student_id: cleanStudentId,
    teacher_id: grp.teacher_id,
    group_name: clampString(grp.name, FIELD_LIMITS.GROUP_NAME_MAX),
    teacher_name: clampString(grp.teacher_name || 'O‘qituvchi', FIELD_LIMITS.FULL_NAME_MAX),
    lesson_days: clampString(grp.lesson_days, FIELD_LIMITS.LESSON_DAYS_MAX),
    lesson_time: clampString(grp.lesson_time, FIELD_LIMITS.LESSON_TIME_MAX),
    created_at: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `groups/${cleanGroupId}/members/${cleanStudentId}`);
  }
}

export async function removeStudentFromGroup(groupId: string, studentId: string): Promise<void> {
  const cleanGroupId = assertValidId(groupId, 'Guruh ID');
  const cleanStudentId = assertValidId(studentId, 'O‘quvchi ID');
  const linkId = `${cleanGroupId}_${cleanStudentId}`;

  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', cleanGroupId, 'members', cleanStudentId));
  batch.delete(doc(db, 'group_students', linkId));

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `groups/${cleanGroupId}/members/${cleanStudentId}`);
  }
}

export async function toggleTeacherAdmin(teacherId: string, isAdmin: boolean): Promise<void> {
  const cleanId = assertValidId(teacherId, 'O‘qituvchi ID');
  try {
    await updateDoc(doc(db, 'profiles', cleanId), { is_admin: isAdmin });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `profiles/${cleanId}`);
  }
}

export async function toggleStudentSatAccess(userId: string, satAccess: boolean): Promise<void> {
  const cleanId = assertValidId(userId, 'O‘quvchi ID');
  try {
    await updateDoc(doc(db, 'profiles', cleanId), { sat_access: satAccess });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `profiles/${cleanId}`);
  }
}

/* ---------------- TEACHER ---------------- */
export async function fetchTeacherGroups(): Promise<{ groups: GroupRecord[] }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Tizimga kiring.');

  try {
    const [groupsSnap, linksSnap] = await Promise.all([
      getDocs(query(collection(db, 'groups'), where('teacher_id', '==', uid), limit(100))),
      getDocs(query(collection(db, 'group_students'), where('teacher_id', '==', uid), limit(500))),
    ]);

    const countByGroup = new Map<string, number>();
    linksSnap.docs.forEach((d) => {
      const gid = String(d.data().group_id ?? '');
      countByGroup.set(gid, (countByGroup.get(gid) ?? 0) + 1);
    });

    const groups = groupsSnap.docs
      .map((d) => {
        const g = mapGroup(d.data());
        return { ...g, studentCount: countByGroup.get(g.id) ?? 0 };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    return { groups };
  } catch (err) {
    if (!auth.currentUser) throw new Error('Sessiya yakunlandi.');
    handleFirestoreError(err, OperationType.LIST, 'groups');
  }
}

export async function fetchTeacherGroupDetail(groupId: string): Promise<{
  group: GroupRecord;
  students: Profile[];
  tasks: TaskRecord[];
  submissions: SubmissionRecord[];
}> {
  const cleanGroupId = assertValidId(groupId, 'Guruh ID');
  try {
    const [grpSnap, membersSnap, tasksSnap, subsSnap] = await Promise.all([
      getDoc(doc(db, 'groups', cleanGroupId)),
      getDocs(query(collection(db, 'groups', cleanGroupId, 'members'), limit(200))),
      getDocs(
        query(
          collection(db, 'groups', cleanGroupId, 'tasks'),
          orderBy('created_at', 'desc'),
          limit(100),
        ),
      ),
      getDocs(
        query(
          collection(db, 'groups', cleanGroupId, 'submissions'),
          orderBy('submitted_at', 'desc'),
          limit(500),
        ),
      ),
    ]);

    if (!grpSnap.exists()) {
      throw new Error('Guruh topilmadi.');
    }

    const students: Profile[] = membersSnap.docs.map((d) => {
      const m = d.data();
      return {
        id: String(m.student_id ?? d.id),
        full_name: String(m.full_name ?? 'O‘quvchi'),
        email_or_phone: '',
        role: 'student',
        is_admin: false,
        coins: Number(m.coins ?? 0),
        status: 'approved',
        sat_access: false,
        created_at: timestampToIso(m.created_at),
      };
    });

    return {
      group: mapGroup(grpSnap.data()),
      students,
      tasks: tasksSnap.docs.map((d) => mapTask(d.data())),
      submissions: subsSnap.docs.map((d) => mapSubmission(d.data())),
    };
  } catch (err) {
    if (!auth.currentUser) throw new Error('Sessiya yakunlandi.');
    handleFirestoreError(err, OperationType.GET, `groups/${cleanGroupId}`);
  }
}

export async function fetchGroupAttendance(
  groupId: string,
  date: string,
): Promise<{ records: AttendanceRecord[] }> {
  const cleanGroupId = assertValidId(groupId, 'Guruh ID');
  try {
    const snap = await getDocs(
      query(
        collection(db, 'groups', cleanGroupId, 'attendance'),
        where('date', '==', date),
        limit(200),
      ),
    );
    const records: AttendanceRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        group_id: String(data.group_id ?? cleanGroupId),
        student_id: String(data.student_id ?? ''),
        date: String(data.date ?? date),
        status: (data.status as AttendanceStatus) ?? 'Keldi',
        recorded_by: String(data.recorded_by ?? ''),
        updated_at: timestampToIso(data.updated_at),
      };
    });
    return { records };
  } catch (err) {
    if (!auth.currentUser) throw new Error('Sessiya yakunlandi.');
    handleFirestoreError(err, OperationType.LIST, `groups/${cleanGroupId}/attendance`);
  }
}

export async function saveGroupAttendance(
  groupId: string,
  date: string,
  records: { student_id: string; status: AttendanceStatus }[],
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Tizimga kiring.');
  const cleanGroupId = assertValidId(groupId, 'Guruh ID');
  if (!FIELD_LIMITS.DATE_PATTERN.test(date)) {
    throw new Error('Sana formati noto‘g‘ri.');
  }

  const batch = writeBatch(db);
  for (const rec of records) {
    const sid = assertValidId(rec.student_id, 'O‘quvchi ID');
    const attId = `${date}_${sid}`;
    batch.set(doc(db, 'groups', cleanGroupId, 'attendance', attId), {
      id: attId,
      group_id: cleanGroupId,
      student_id: sid,
      date,
      status: rec.status,
      recorded_by: uid,
      updated_at: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `groups/${cleanGroupId}/attendance`);
  }
}

export async function createTeacherTask(
  groupId: string,
  payload: {
    type: TaskType;
    title: string;
    instructions: string;
    due_date: string;
    file: File | null;
  },
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Tizimga kiring.');
  const cleanGroupId = assertValidId(groupId, 'Guruh ID');
  const title = clampString(payload.title, FIELD_LIMITS.TASK_TITLE_MAX);
  if (title.length < FIELD_LIMITS.TASK_TITLE_MIN) {
    throw new Error('Topshiriq sarlavhasini kiriting.');
  }

  let fileUrl = '';
  let fileName = '';
  if (payload.file) {
    const uploaded = await uploadFileToServer(payload.file);
    fileUrl = uploaded.url;
    fileName = uploaded.name;
  }

  const taskId = crypto.randomUUID();
  try {
    await setDoc(doc(db, 'groups', cleanGroupId, 'tasks', taskId), {
      id: taskId,
      group_id: cleanGroupId,
      teacher_id: uid,
      type: payload.type,
      title,
      instructions: clampString(payload.instructions, FIELD_LIMITS.TASK_INSTRUCTIONS_MAX),
      due_date: clampString(payload.due_date || '', FIELD_LIMITS.DUE_DATE_MAX),
      file_url: fileUrl,
      file_name: fileName,
      created_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${cleanGroupId}/tasks/${taskId}`);
  }
}

export async function gradeSubmission(
  groupId: string,
  submissionId: string,
  grade: string,
  teacherFeedback: string,
  awardCoins: boolean,
): Promise<{ coinsAdded: number }> {
  const cleanGroupId = assertValidId(groupId, 'Guruh ID');
  const cleanSubId = assertValidId(submissionId, 'Javob ID');
  const subRef = doc(db, 'groups', cleanGroupId, 'submissions', cleanSubId);

  const snap = await getDoc(subRef).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `groups/${cleanGroupId}/submissions/${cleanSubId}`),
  );
  if (!snap.exists()) {
    throw new Error('Topshiriq javobi topilmadi.');
  }

  const current = mapSubmission(snap.data());
  const shouldAward = awardCoins && !current.coins_awarded;

  const batch = writeBatch(db);
  batch.update(subRef, {
    grade: clampString(grade, FIELD_LIMITS.GRADE_MAX),
    teacher_feedback: clampString(teacherFeedback, FIELD_LIMITS.FEEDBACK_MAX),
    coins_awarded: current.coins_awarded || shouldAward,
  });

  if (shouldAward) {
    batch.update(doc(db, 'profiles', current.student_id), { coins: increment(5) });
    batch.update(doc(db, 'groups', cleanGroupId, 'members', current.student_id), {
      coins: increment(5),
    });
  }

  try {
    await batch.commit();
    return { coinsAdded: shouldAward ? 5 : 0 };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `groups/${cleanGroupId}/submissions/${cleanSubId}`,
    );
  }
}

/* ---------------- STUDENT ---------------- */
export interface StudentDashboardData {
  profile: Profile;
  groups: GroupRecord[];
  tasks: TaskRecord[];
  submissions: SubmissionRecord[];
  classPeers: Profile[];
}

export async function fetchStudentDashboard(): Promise<StudentDashboardData> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Tizimga kiring.');

  const liveProfile = await fetchProfileByUid(uid);
  if (!liveProfile) {
    throw new Error('O‘quvchi profili topilmadi.');
  }

  let groups: GroupRecord[] = [];
  try {
    const linksSnap = await getDocs(
      query(collection(db, 'group_students'), where('student_id', '==', uid), limit(10)),
    );
    groups = linksSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.group_id ?? ''),
        teacher_id: String(data.teacher_id ?? ''),
        teacher_name: String(data.teacher_name ?? 'O‘qituvchi'),
        name: String(data.group_name ?? ''),
        lesson_days: String(data.lesson_days ?? ''),
        lesson_time: String(data.lesson_time ?? ''),
        created_at: timestampToIso(data.created_at),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'group_students');
  }

  const primaryGroupId = groups[0]?.id;
  if (!primaryGroupId) {
    return {
      profile: liveProfile,
      groups: [],
      tasks: [],
      submissions: [],
      classPeers: [],
    };
  }

  try {
    const [membersSnap, tasksSnap, subsSnap] = await Promise.all([
      getDocs(query(collection(db, 'groups', primaryGroupId, 'members'), limit(200))),
      getDocs(
        query(
          collection(db, 'groups', primaryGroupId, 'tasks'),
          orderBy('created_at', 'desc'),
          limit(100),
        ),
      ),
      getDocs(
        query(
          collection(db, 'groups', primaryGroupId, 'submissions'),
          where('student_id', '==', uid),
          limit(100),
        ),
      ),
    ]);

    const classPeers: Profile[] = membersSnap.docs
      .map((d) => {
        const m = d.data();
        return {
          id: String(m.student_id ?? d.id),
          full_name: String(m.full_name ?? 'O‘quvchi'),
          email_or_phone: '',
          role: 'student' as const,
          is_admin: false,
          coins: Number(m.coins ?? 0),
          status: 'approved' as const,
          sat_access: false,
          created_at: timestampToIso(m.created_at),
        };
      })
      .sort((a, b) => b.coins - a.coins || a.full_name.localeCompare(b.full_name));

    const tasks = tasksSnap.docs.map((d) => mapTask(d.data()));
    const submissions = subsSnap.docs
      .map((d) => mapSubmission(d.data()))
      .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));

    return {
      profile: liveProfile,
      groups,
      tasks,
      submissions,
      classPeers,
    };
  } catch (err) {
    if (!auth.currentUser) throw new Error('Sessiya yakunlandi.');
    handleFirestoreError(err, OperationType.LIST, `groups/${primaryGroupId}`);
  }
}

export async function submitStudentTask(
  groupId: string,
  taskId: string,
  studentName: string,
  payload: { notes: string; file: File | null },
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Tizimga kiring.');
  const cleanGroupId = assertValidId(groupId, 'Guruh ID');
  const cleanTaskId = assertValidId(taskId, 'Topshiriq ID');
  const submissionId = `${cleanTaskId}_${uid}`;
  const subRef = doc(db, 'groups', cleanGroupId, 'submissions', submissionId);

  let uploaded: { url: string; name: string } | null = null;
  if (payload.file) {
    uploaded = await uploadFileToServer(payload.file);
  }

  const existingSnap = await getDoc(subRef).catch((err) =>
    handleFirestoreError(
      err,
      OperationType.GET,
      `groups/${cleanGroupId}/submissions/${submissionId}`,
    ),
  );

  const cleanNotes = clampString(payload.notes, FIELD_LIMITS.SUBMISSION_NOTES_MAX);

  if (existingSnap.exists()) {
    const cur = mapSubmission(existingSnap.data());
    try {
      await updateDoc(subRef, {
        notes: cleanNotes,
        file_url: uploaded?.url ?? cur.file_url ?? '',
        file_name: uploaded?.name ?? cur.file_name ?? '',
        submitted_at: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `groups/${cleanGroupId}/submissions/${submissionId}`,
      );
    }
    return;
  }

  try {
    await setDoc(subRef, {
      id: submissionId,
      group_id: cleanGroupId,
      task_id: cleanTaskId,
      student_id: uid,
      student_name: clampString(studentName || 'O‘quvchi', FIELD_LIMITS.FULL_NAME_MAX),
      notes: cleanNotes,
      file_url: uploaded?.url ?? '',
      file_name: uploaded?.name ?? '',
      grade: '',
      teacher_feedback: '',
      coins_awarded: false,
      submitted_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `groups/${cleanGroupId}/submissions/${submissionId}`,
    );
  }
}

/* ---------------- SAT BANK & ATTEMPTS ---------------- */
function mapSatQuestion(data: DocumentData): SatQuestion {
  const rawOptions = Array.isArray(data.options) ? data.options : ['', '', '', ''];
  const options = [0, 1, 2, 3].map((idx) => String(rawOptions[idx] ?? ''));
  const passage = String(data.passage ?? '').trim();
  const desmos = String(data.desmos_expr ?? '').trim();
  const diffRaw = String(data.difficulty ?? 'Medium');
  const difficulty: SatQuestion['difficulty'] =
    diffRaw === 'Foundation' || diffRaw === 'Hard' ? diffRaw : 'Medium';

  return {
    id: String(data.id ?? ''),
    section: data.section === 'Math' ? 'Math' : 'Reading & Writing',
    domain: String(data.domain ?? 'Algebra'),
    difficulty,
    passage: passage || undefined,
    prompt: String(data.prompt ?? ''),
    options,
    correctIndex: Math.min(3, Math.max(0, Number(data.correct_index ?? 0))),
    explanation: String(data.explanation ?? ''),
    desmosExpr: desmos || undefined,
    isCustom: true,
  };
}

function mapSatAttempt(data: DocumentData): SatAttemptRecord {
  const secRaw = String(data.section ?? 'Full Digital SAT');
  const section: SatAttemptRecord['section'] =
    secRaw === 'Reading & Writing' || secRaw === 'Math' ? secRaw : 'Full Digital SAT';
  return {
    id: String(data.id ?? ''),
    student_id: String(data.student_id ?? ''),
    student_name: String(data.student_name ?? 'O‘quvchi'),
    section,
    rw_score: Number(data.rw_score ?? 400),
    math_score: Number(data.math_score ?? 400),
    total_score: Number(data.total_score ?? 800),
    accuracy: Number(data.accuracy ?? 0),
    module2_track: data.module2_track === 'Hard' ? 'Hard' : 'Standard',
    created_at: timestampToIso(data.created_at),
  };
}

export async function fetchCustomSatQuestions(): Promise<SatQuestion[]> {
  if (!auth.currentUser?.uid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'sat_questions'), orderBy('created_at', 'desc'), limit(200)),
    );
    return snap.docs.map((d) => mapSatQuestion(d.data()));
  } catch (err) {
    if (!auth.currentUser) return [];
    handleFirestoreError(err, OperationType.LIST, 'sat_questions');
  }
}

export async function createSatQuestion(payload: {
  section: 'Reading & Writing' | 'Math';
  domain: string;
  difficulty: 'Foundation' | 'Medium' | 'Hard';
  passage: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  desmosExpr: string;
}): Promise<SatQuestion> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Tizimga kiring.');

  const domain = clampString(payload.domain, FIELD_LIMITS.SAT_DOMAIN_MAX);
  const passage = clampString(payload.passage, FIELD_LIMITS.SAT_PASSAGE_MAX);
  const prompt = clampString(payload.prompt, FIELD_LIMITS.SAT_PROMPT_MAX);
  const explanation = clampString(payload.explanation, FIELD_LIMITS.SAT_EXPLANATION_MAX);
  const desmosExpr = clampString(payload.desmosExpr, FIELD_LIMITS.SAT_DESMOS_MAX);
  const cleanOptions = payload.options.map((opt) =>
    clampString(opt, FIELD_LIMITS.SAT_OPTION_MAX),
  );

  if (domain.length < 2 || prompt.length < 3 || explanation.length < 2) {
    throw new Error('Savol maydonlarini to‘liq kiriting.');
  }
  if (cleanOptions.some((o) => o.length < 1)) {
    throw new Error('Barcha 4 ta javob variantini kiriting.');
  }

  const questionId = `sat_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const correctIndex = Math.min(3, Math.max(0, Math.round(payload.correctIndex)));

  try {
    await setDoc(doc(db, 'sat_questions', questionId), {
      id: questionId,
      section: payload.section,
      domain,
      difficulty: payload.difficulty,
      passage,
      prompt,
      options: cleanOptions,
      correct_index: correctIndex,
      explanation,
      desmos_expr: desmosExpr,
      created_by: uid,
      created_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `sat_questions/${questionId}`);
  }

  return {
    id: questionId,
    section: payload.section,
    domain,
    difficulty: payload.difficulty,
    passage: passage || undefined,
    prompt,
    options: cleanOptions,
    correctIndex,
    explanation,
    desmosExpr: desmosExpr || undefined,
    isCustom: true,
  };
}

export async function deleteSatQuestion(questionId: string): Promise<void> {
  const cleanId = assertValidId(questionId, 'Savol ID');
  try {
    await deleteDoc(doc(db, 'sat_questions', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sat_questions/${cleanId}`);
  }
}

export async function fetchStudentSatAttempts(studentId?: string): Promise<SatAttemptRecord[]> {
  const targetId = studentId || auth.currentUser?.uid;
  if (!targetId) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'sat_attempts'), where('student_id', '==', targetId), limit(50)),
    );
    return snap.docs
      .map((d) => mapSatAttempt(d.data()))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch (err) {
    if (!auth.currentUser) return [];
    handleFirestoreError(err, OperationType.LIST, 'sat_attempts');
  }
}

export async function fetchAllSatAttemptsForAdmin(): Promise<SatAttemptRecord[]> {
  if (!auth.currentUser?.uid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'sat_attempts'), orderBy('created_at', 'desc'), limit(100)),
    );
    return snap.docs.map((d) => mapSatAttempt(d.data()));
  } catch (err) {
    if (!auth.currentUser) return [];
    handleFirestoreError(err, OperationType.LIST, 'sat_attempts');
  }
}

export async function saveSatAttempt(payload: {
  studentName: string;
  section: 'Full Digital SAT' | 'Reading & Writing' | 'Math';
  rw_score: number;
  math_score: number;
  total_score: number;
  accuracy: number;
  module2_track: 'Standard' | 'Hard';
}): Promise<SatAttemptRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Tizimga kiring.');

  const attemptId = `att_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const rwScore = Math.min(800, Math.max(200, Math.round(payload.rw_score)));
  const mathScore = Math.min(800, Math.max(200, Math.round(payload.math_score)));
  const totalScore = Math.min(1600, Math.max(400, Math.round(payload.total_score)));
  const accuracy = Math.min(100, Math.max(0, Math.round(payload.accuracy)));
  const cleanName = clampString(payload.studentName || 'O‘quvchi', FIELD_LIMITS.FULL_NAME_MAX);
  const safeName = cleanName.length >= 2 ? cleanName : 'O‘quvchi';

  try {
    await setDoc(doc(db, 'sat_attempts', attemptId), {
      id: attemptId,
      student_id: uid,
      student_name: safeName,
      section: payload.section,
      rw_score: rwScore,
      math_score: mathScore,
      total_score: totalScore,
      accuracy,
      module2_track: payload.module2_track,
      created_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `sat_attempts/${attemptId}`);
  }

  return {
    id: attemptId,
    student_id: uid,
    student_name: safeName,
    section: payload.section,
    rw_score: rwScore,
    math_score: mathScore,
    total_score: totalScore,
    accuracy,
    module2_track: payload.module2_track,
    created_at: new Date().toISOString(),
  };
}

