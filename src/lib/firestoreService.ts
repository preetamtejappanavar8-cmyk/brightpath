import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  QueryConstraint,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase.ts';
import { evaluateStudentAttendanceRisk } from './riskEngine.ts';
import {
  AppNotification,
  AttendanceRecord,
  AttendanceStatus,
  CounsellingRecord,
  FollowUpCase,
  FollowUpStatus,
  ParentMessage,
  ParentRecord,
  RiskAssessment,
  SchoolClass,
  Student,
  Teacher,
  UserProfile,
  UserRole,
} from '../types.ts';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

function clip(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  fullName: string;
  photoUrl?: string;
  requestedRole?: UserRole;
  phone?: string;
  department?: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const isBootstrapAdmin = params.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
    const assignedRole: UserRole = isBootstrapAdmin ? 'admin' : 'parent';
    const profile: Record<string, unknown> = {
      uid: params.uid,
      email: clip(params.email, 200),
      fullName: clip(params.fullName || params.email.split('@')[0] || 'School User', 120),
      role: assignedRole,
      requestedRole: params.requestedRole || assignedRole,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.phone) profile.phone = clip(params.phone, 32);
    if (params.department) profile.department = clip(params.department, 100);
    if (params.photoUrl) profile.photoUrl = clip(params.photoUrl, 500);

    await setDoc(ref, profile);

    if (isBootstrapAdmin) {
      const adminRef = doc(db, 'admins', params.uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: params.uid,
          email: clip(params.email, 200),
          grantedAt: serverTimestamp(),
        });
      }
    }

    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfileRecord(
  uid: string,
  updates: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'department' | 'photoUrl' | 'requestedRole'>>
) {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.fullName !== undefined) payload.fullName = clip(updates.fullName, 120);
    if (updates.phone !== undefined) payload.phone = clip(updates.phone, 32);
    if (updates.department !== undefined) payload.department = clip(updates.department, 100);
    if (updates.photoUrl !== undefined) payload.photoUrl = clip(updates.photoUrl, 500);
    if (updates.requestedRole !== undefined) payload.requestedRole = updates.requestedRole;
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserRoleByAdmin(uid: string, role: UserRole, status: 'active' | 'pending' | 'inactive') {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeCollection<T>(
  collectionName: string,
  constraints: QueryConstraint[],
  onData: (items: T[]) => void
) {
  const q = query(collection(db, collectionName), ...constraints);
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as T);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionName);
    }
  );
}

export function buildRoleConstraints(
  collectionName: string,
  uid: string,
  email: string,
  role: UserRole
): QueryConstraint[] {
  if (email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL || role === 'admin') {
    if (email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      return [];
    }
  }
  if (role === 'parent') {
    if (collectionName === 'notifications') return [where('recipientUid', '==', uid)];
    if (collectionName === 'users') return [where('uid', '==', uid)];
    if (collectionName === 'parents') return [where('userId', '==', uid)];
    return [where('parentUid', '==', uid)];
  }
  if (role === 'teacher') {
    if (collectionName === 'students' || collectionName === 'riskAssessments' || collectionName === 'attendance') {
      return [where('assignedTeacherUid', '==', uid)];
    }
    if (collectionName === 'followUpCases') return [where('assignedToUid', '==', uid)];
    if (collectionName === 'classes') return [where('classTeacherUid', '==', uid)];
    if (collectionName === 'notifications') return [where('recipientUid', '==', uid)];
  }
  if (role === 'counsellor') {
    if (collectionName === 'students' || collectionName === 'riskAssessments') {
      return [where('assignedCounsellorUid', '==', uid)];
    }
    if (collectionName === 'followUpCases') return [where('assignedToUid', '==', uid)];
    if (collectionName === 'counsellingRecords') return [where('counsellorUid', '==', uid)];
    if (collectionName === 'notifications') return [where('recipientUid', '==', uid)];
  }
  return [where('createdByUid', '==', uid)];
}

// ====================
// STUDENTS CRUD
// ====================
export async function saveStudent(
  data: Omit<Student, 'createdAt' | 'updatedAt'>,
  isEdit: boolean
) {
  const id = sanitizeId(data.id);
  const path = `students/${id}`;
  try {
    if (isEdit) {
      const payload: Record<string, unknown> = {
        studentCode: clip(data.studentCode, 32),
        fullName: clip(data.fullName, 120),
        gender: data.gender,
        dateOfBirth: clip(data.dateOfBirth, 20),
        classId: clip(data.classId, 64),
        className: clip(data.className, 40),
        section: clip(data.section, 10),
        parentName: clip(data.parentName, 120),
        parentContact: clip(data.parentContact, 32),
        admissionDate: clip(data.admissionDate, 20),
        enrollmentStatus: data.enrollmentStatus,
        attendancePercentage: Number(data.attendancePercentage) || 0,
        riskLevel: data.riskLevel,
        updatedAt: serverTimestamp(),
      };
      if (data.photoUrl) payload.photoUrl = clip(data.photoUrl, 500);
      if (data.parentUid) payload.parentUid = clip(data.parentUid, 128);
      if (data.parentEmail) payload.parentEmail = clip(data.parentEmail, 200);
      if (data.address) payload.address = clip(data.address, 300);
      if (data.lastAttendanceDate) payload.lastAttendanceDate = clip(data.lastAttendanceDate, 20);
      if (data.consecutiveAbsences !== undefined) payload.consecutiveAbsences = data.consecutiveAbsences;
      if (data.assignedTeacherUid) payload.assignedTeacherUid = clip(data.assignedTeacherUid, 128);
      if (data.assignedCounsellorUid) payload.assignedCounsellorUid = clip(data.assignedCounsellorUid, 128);
      await updateDoc(doc(db, 'students', id), payload);
    } else {
      const payload: Record<string, unknown> = {
        id,
        studentCode: clip(data.studentCode, 32),
        fullName: clip(data.fullName, 120),
        gender: data.gender,
        dateOfBirth: clip(data.dateOfBirth, 20),
        classId: clip(data.classId, 64),
        className: clip(data.className, 40),
        section: clip(data.section, 10),
        parentName: clip(data.parentName, 120),
        parentContact: clip(data.parentContact, 32),
        admissionDate: clip(data.admissionDate, 20),
        enrollmentStatus: data.enrollmentStatus,
        attendancePercentage: Number(data.attendancePercentage) || 100,
        consecutiveAbsences: Number(data.consecutiveAbsences ?? 0),
        riskLevel: data.riskLevel || 'Low Concern',
        createdByUid: clip(data.createdByUid, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (data.photoUrl) payload.photoUrl = clip(data.photoUrl, 500);
      if (data.parentUid) payload.parentUid = clip(data.parentUid, 128);
      if (data.parentEmail) payload.parentEmail = clip(data.parentEmail, 200);
      if (data.address) payload.address = clip(data.address, 300);
      if (data.lastAttendanceDate) payload.lastAttendanceDate = clip(data.lastAttendanceDate, 20);
      if (data.assignedTeacherUid) payload.assignedTeacherUid = clip(data.assignedTeacherUid, 128);
      if (data.assignedCounsellorUid) payload.assignedCounsellorUid = clip(data.assignedCounsellorUid, 128);
      await setDoc(doc(db, 'students', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeStudent(studentId: string) {
  const path = `students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ====================
// TEACHERS CRUD
// ====================
export async function saveTeacher(
  data: Omit<Teacher, 'createdAt' | 'updatedAt'>,
  isEdit: boolean
) {
  const id = sanitizeId(data.id);
  const path = `teachers/${id}`;
  try {
    const cleanClasses = (data.assignedClasses || []).slice(0, 10).map((c) => clip(c, 60));
    if (isEdit) {
      const payload: Record<string, unknown> = {
        employeeCode: clip(data.employeeCode, 30),
        fullName: clip(data.fullName, 120),
        email: clip(data.email, 200),
        subject: clip(data.subject, 80),
        status: data.status,
        assignedClasses: cleanClasses,
        updatedAt: serverTimestamp(),
      };
      if (data.userId) payload.userId = clip(data.userId, 128);
      if (data.phone) payload.phone = clip(data.phone, 32);
      if (data.department) payload.department = clip(data.department, 80);
      if (data.photoUrl) payload.photoUrl = clip(data.photoUrl, 500);
      await updateDoc(doc(db, 'teachers', id), payload);
    } else {
      const payload: Record<string, unknown> = {
        id,
        employeeCode: clip(data.employeeCode, 30),
        fullName: clip(data.fullName, 120),
        email: clip(data.email, 200),
        subject: clip(data.subject, 80),
        status: data.status,
        assignedClasses: cleanClasses,
        createdByUid: clip(data.createdByUid, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (data.userId) payload.userId = clip(data.userId, 128);
      if (data.phone) payload.phone = clip(data.phone, 32);
      if (data.department) payload.department = clip(data.department, 80);
      if (data.photoUrl) payload.photoUrl = clip(data.photoUrl, 500);
      await setDoc(doc(db, 'teachers', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeTeacher(teacherId: string) {
  const path = `teachers/${teacherId}`;
  try {
    await deleteDoc(doc(db, 'teachers', teacherId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ====================
// ATTENDANCE & AUTO RISK SYNC
// ====================
export async function saveDailyAttendanceBatch(params: {
  date: string;
  entries: { student: Student; status: AttendanceStatus; remarks?: string }[];
  allExistingAttendance: AttendanceRecord[];
  markedByUid: string;
  markedByName: string;
  createdByUid: string;
}) {
  const path = 'attendance/batch';
  try {
    const batch = writeBatch(db);
    const updatedMap = new Map<string, AttendanceRecord>();

    // Index existing records by id for quick merge
    for (const rec of params.allExistingAttendance) {
      updatedMap.set(rec.id, rec);
    }

    const alertsToCreate: AppNotification[] = [];

    for (const entry of params.entries) {
      const attId = sanitizeId(`att_${entry.student.id}_${params.date}`);
      const existingRec = updatedMap.get(attId);
      const attRef = doc(db, 'attendance', attId);

      const attData: Record<string, unknown> = {
        id: attId,
        studentId: entry.student.id,
        studentName: clip(entry.student.fullName, 120),
        classId: clip(entry.student.classId, 64),
        className: clip(entry.student.className, 40),
        section: clip(entry.student.section, 10),
        date: clip(params.date, 20),
        status: entry.status,
        markedByUid: clip(params.markedByUid, 128),
        markedByName: clip(params.markedByName, 120),
        updatedAt: serverTimestamp(),
      };
      if (entry.remarks) attData.remarks = clip(entry.remarks, 300);
      if (entry.student.parentUid) attData.parentUid = clip(entry.student.parentUid, 128);
      if (entry.student.assignedTeacherUid) {
        attData.assignedTeacherUid = clip(entry.student.assignedTeacherUid, 128);
      }

      if (existingRec) {
        batch.update(attRef, {
          status: entry.status,
          remarks: clip(entry.remarks || '', 300),
          markedByUid: clip(params.markedByUid, 128),
          markedByName: clip(params.markedByName, 120),
          updatedAt: serverTimestamp(),
        });
      } else {
        attData.createdByUid = clip(params.createdByUid, 128);
        attData.createdAt = serverTimestamp();
        batch.set(attRef, attData);
      }

      // Update local view of student's records to recalculate attendance % & risk immediately
      updatedMap.set(attId, {
        ...(attData as unknown as AttendanceRecord),
        createdByUid: params.createdByUid,
      });

      const studentRecords = Array.from(updatedMap.values()).filter(
        (r) => r.studentId === entry.student.id
      );
      const evalRes = evaluateStudentAttendanceRisk(studentRecords, params.date);

      const studentRef = doc(db, 'students', entry.student.id);
      const newEnrollment =
        evalRes.riskCategory === 'High Concern'
          ? 'At Risk'
          : entry.student.enrollmentStatus === 'At Risk' && evalRes.riskCategory === 'Low Concern'
            ? 'Active'
            : entry.student.enrollmentStatus;

      batch.update(studentRef, {
        attendancePercentage: evalRes.attendancePercentage,
        lastAttendanceDate: evalRes.lastAttendanceDate,
        consecutiveAbsences: evalRes.consecutiveAbsences,
        riskLevel: evalRes.riskCategory,
        enrollmentStatus: newEnrollment,
        updatedAt: serverTimestamp(),
      });

      const riskId = sanitizeId(`risk_${entry.student.id}`);
      const riskRef = doc(db, 'riskAssessments', riskId);
      const riskPayload: Record<string, unknown> = {
        id: riskId,
        studentId: entry.student.id,
        studentName: clip(entry.student.fullName, 120),
        classId: clip(entry.student.classId, 64),
        className: clip(`${entry.student.className}-${entry.student.section}`, 40),
        attendancePercentage: evalRes.attendancePercentage,
        consecutiveAbsences: evalRes.consecutiveAbsences,
        riskCategory: evalRes.riskCategory,
        reasonForAlert: clip(evalRes.reasonForAlert, 400),
        lastAttendanceDate: clip(evalRes.lastAttendanceDate, 20),
        recommendedFollowUp: clip(evalRes.recommendedFollowUp, 300),
        reviewedByStaff: evalRes.riskCategory === 'Low Concern',
        createdByUid: clip(params.createdByUid, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (entry.student.parentUid) riskPayload.parentUid = clip(entry.student.parentUid, 128);
      if (entry.student.assignedTeacherUid) {
        riskPayload.assignedTeacherUid = clip(entry.student.assignedTeacherUid, 128);
      }
      if (entry.student.assignedCounsellorUid) {
        riskPayload.assignedCounsellorUid = clip(entry.student.assignedCounsellorUid, 128);
      }
      batch.set(riskRef, riskPayload);

      if (entry.status === 'Absent' && evalRes.riskCategory !== 'Low Concern') {
        const notifId = makeId('notif');
        alertsToCreate.push({
          id: notifId,
          recipientUid: params.createdByUid,
          recipientRole: evalRes.riskCategory === 'High Concern' ? 'counsellor' : 'teacher',
          studentId: entry.student.id,
          studentName: entry.student.fullName,
          type: evalRes.consecutiveAbsences >= 2 ? 'Repeated Absence' : 'Attendance Concern',
          title: `${evalRes.riskCategory}: ${entry.student.fullName}`,
          message: clip(
            `${entry.student.fullName} (${entry.student.className}-${entry.student.section}) marked Absent on ${params.date}. ${evalRes.reasonForAlert}`,
            500
          ),
          isRead: false,
          actionPage: 'risk-monitoring',
          createdByUid: params.createdByUid,
        });
      }
    }

    for (const notif of alertsToCreate) {
      batch.set(doc(db, 'notifications', notif.id), {
        ...notif,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ====================
// RISK ASSESSMENT REVIEW
// ====================
export async function markRiskReviewed(assessmentId: string, reviewerName: string) {
  const path = `riskAssessments/${assessmentId}`;
  try {
    await updateDoc(doc(db, 'riskAssessments', assessmentId), {
      reviewedByStaff: true,
      reviewedByName: clip(reviewerName, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ====================
// FOLLOW-UP CASES CRUD
// ====================
export async function saveFollowUpCase(
  data: Omit<FollowUpCase, 'createdAt' | 'updatedAt'>,
  isEdit: boolean
) {
  const id = sanitizeId(data.id);
  const path = `followUpCases/${id}`;
  try {
    if (isEdit) {
      const payload: Record<string, unknown> = {
        assignedToName: clip(data.assignedToName, 120),
        assignedRole: data.assignedRole,
        status: data.status,
        scheduledDate: clip(data.scheduledDate, 20),
        updatedAt: serverTimestamp(),
      };
      if (data.assignedToUid) payload.assignedToUid = clip(data.assignedToUid, 128);
      if (data.priority) payload.priority = data.priority;
      if (data.notes !== undefined) payload.notes = clip(data.notes, 1500);
      if (data.outcome !== undefined) payload.outcome = clip(data.outcome, 500);
      await updateDoc(doc(db, 'followUpCases', id), payload);
    } else {
      const payload: Record<string, unknown> = {
        id,
        studentId: clip(data.studentId, 128),
        studentName: clip(data.studentName, 120),
        assignedToName: clip(data.assignedToName, 120),
        assignedRole: data.assignedRole,
        priority: data.priority || 'Normal',
        status: data.status,
        scheduledDate: clip(data.scheduledDate, 20),
        reasonSummary: clip(data.reasonSummary, 400),
        createdByUid: clip(data.createdByUid, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (data.className) payload.className = clip(data.className, 40);
      if (data.parentUid) payload.parentUid = clip(data.parentUid, 128);
      if (data.parentName) payload.parentName = clip(data.parentName, 120);
      if (data.parentContact) payload.parentContact = clip(data.parentContact, 32);
      if (data.assignedToUid) payload.assignedToUid = clip(data.assignedToUid, 128);
      if (data.notes) payload.notes = clip(data.notes, 1500);
      if (data.outcome) payload.outcome = clip(data.outcome, 500);
      await setDoc(doc(db, 'followUpCases', id), payload);

      // Update student status to Under Follow-up
      await updateDoc(doc(db, 'students', data.studentId), {
        enrollmentStatus: 'Under Follow-up',
        updatedAt: serverTimestamp(),
      });

      // Create follow-up notification
      const notifId = makeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: data.assignedToUid || data.createdByUid,
        recipientRole: data.assignedRole,
        studentId: data.studentId,
        studentName: clip(data.studentName, 120),
        type: 'Follow-up Reminder',
        title: clip(`Follow-up scheduled for ${data.studentName}`, 160),
        message: clip(
          `Assigned to ${data.assignedToName} (${data.assignedRole}) for ${data.scheduledDate}. ${data.reasonSummary}`,
          500
        ),
        isRead: false,
        actionPage: 'follow-ups',
        createdByUid: data.createdByUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateFollowUpStatus(
  caseId: string,
  status: FollowUpStatus,
  notes?: string,
  outcome?: string
) {
  const path = `followUpCases/${caseId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (notes !== undefined) payload.notes = clip(notes, 1500);
    if (outcome !== undefined) payload.outcome = clip(outcome, 500);
    await updateDoc(doc(db, 'followUpCases', caseId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeFollowUpCase(caseId: string) {
  const path = `followUpCases/${caseId}`;
  try {
    await deleteDoc(doc(db, 'followUpCases', caseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ====================
// COUNSELLING RECORDS
// ====================
export async function saveCounsellingRecord(
  data: Omit<CounsellingRecord, 'createdAt' | 'updatedAt'>
) {
  const id = sanitizeId(data.id);
  const path = `counsellingRecords/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      caseId: clip(data.caseId, 128),
      studentId: clip(data.studentId, 128),
      studentName: clip(data.studentName, 120),
      counsellorName: clip(data.counsellorName, 120),
      sessionDate: clip(data.sessionDate, 20),
      sessionType: data.sessionType,
      observations: clip(data.observations, 1500),
      actionPlan: clip(data.actionPlan, 1000),
      createdByUid: clip(data.createdByUid, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (data.counsellorUid) payload.counsellorUid = clip(data.counsellorUid, 128);
    if (data.nextSessionDate) payload.nextSessionDate = clip(data.nextSessionDate, 20);
    await setDoc(doc(db, 'counsellingRecords', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ====================
// NOTIFICATIONS
// ====================
export async function markNotificationRead(notificationId: string, isRead = true) {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(notifications: AppNotification[]) {
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const n of unread.slice(0, 100)) {
      batch.update(doc(db, 'notifications', n.id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

// ====================
// PARENT MESSAGES
// ====================
export async function sendParentMessage(
  data: Omit<ParentMessage, 'createdAt' | 'updatedAt' | 'status'>
) {
  const id = sanitizeId(data.id);
  const path = `parentMessages/${id}`;
  try {
    await setDoc(doc(db, 'parentMessages', id), {
      id,
      parentUid: clip(data.parentUid, 128),
      parentName: clip(data.parentName, 120),
      studentId: clip(data.studentId, 128),
      studentName: clip(data.studentName, 120),
      recipientRole: data.recipientRole,
      subject: clip(data.subject, 160),
      body: clip(data.body, 1500),
      status: 'Open',
      createdByUid: clip(data.createdByUid, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function replyParentMessage(
  messageId: string,
  replyText: string,
  repliedByName: string
) {
  const path = `parentMessages/${messageId}`;
  try {
    await updateDoc(doc(db, 'parentMessages', messageId), {
      replyText: clip(replyText, 1500),
      repliedByName: clip(repliedByName, 120),
      status: 'Replied',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchCollectionOnce<T>(collectionName: string): Promise<T[]> {
  try {
    const snap = await getDocs(collection(db, collectionName));
    return snap.docs.map((d) => d.data() as T);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, collectionName);
  }
}

export async function saveSchoolClass(data: Omit<SchoolClass, 'createdAt' | 'updatedAt'>) {
  const id = sanitizeId(data.id);
  const path = `classes/${id}`;
  try {
    await setDoc(doc(db, 'classes', id), {
      ...data,
      id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveParentRecord(data: Omit<ParentRecord, 'createdAt' | 'updatedAt'>) {
  const id = sanitizeId(data.id);
  const path = `parents/${id}`;
  try {
    await setDoc(doc(db, 'parents', id), {
      ...data,
      id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
