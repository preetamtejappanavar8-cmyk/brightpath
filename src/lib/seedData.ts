import { collection, doc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { evaluateStudentAttendanceRisk } from './riskEngine.ts';
import { AttendanceRecord, AttendanceStatus } from '../types.ts';

function isoDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function isoDaysAhead(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export async function checkIfDatabaseSeeded(): Promise<boolean> {
  try {
    const snap = await getDocs(collection(db, 'students'));
    return !snap.empty;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'students');
  }
}

export async function seedSchoolDatabase(adminUid: string, adminName: string) {
  try {
    // Phase 1 Batch: Classes, Teachers, Parents, Students (must commit before dependent attendance/cases)
    const batch1 = writeBatch(db);

    const classes = [
      { id: 'cls_8a', name: 'Grade 8-A', grade: 'Grade 8', section: 'A', academicYear: '2026-2027', classTeacherUid: adminUid, classTeacherName: 'Ms. Clara Bennett', roomNumber: 'Room 204' },
      { id: 'cls_8b', name: 'Grade 8-B', grade: 'Grade 8', section: 'B', academicYear: '2026-2027', classTeacherUid: adminUid, classTeacherName: 'Mr. Rajiv Menon', roomNumber: 'Room 205' },
      { id: 'cls_9a', name: 'Grade 9-A', grade: 'Grade 9', section: 'A', academicYear: '2026-2027', classTeacherUid: adminUid, classTeacherName: 'Ms. Hannah Brooks', roomNumber: 'Room 301' },
      { id: 'cls_9b', name: 'Grade 9-B', grade: 'Grade 9', section: 'B', academicYear: '2026-2027', classTeacherUid: adminUid, classTeacherName: 'Mr. David Park', roomNumber: 'Room 302' },
      { id: 'cls_10a', name: 'Grade 10-A', grade: 'Grade 10', section: 'A', academicYear: '2026-2027', classTeacherUid: adminUid, classTeacherName: 'Dr. Ananya Rao', roomNumber: 'Room 401' },
      { id: 'cls_10b', name: 'Grade 10-B', grade: 'Grade 10', section: 'B', academicYear: '2026-2027', classTeacherUid: adminUid, classTeacherName: 'Mr. Samuel Ortiz', roomNumber: 'Room 402' },
    ];

    for (const c of classes) {
      batch1.set(doc(db, 'classes', c.id), {
        ...c,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const teachers = [
      {
        id: 'tch_1',
        userId: adminUid,
        employeeCode: 'TCH-101',
        fullName: 'Ms. Clara Bennett',
        email: 'c.bennett@brightpath.edu',
        phone: '+1 (555) 201-4410',
        subject: 'Mathematics',
        department: 'STEM',
        assignedClasses: ['Grade 8-A', 'Grade 9-A'],
        photoUrl: '/src/assets/images/avatar_teacher_1796132499922.jpg',
        status: 'Active',
      },
      {
        id: 'tch_2',
        employeeCode: 'TCH-102',
        fullName: 'Mr. Rajiv Menon',
        email: 'r.menon@brightpath.edu',
        phone: '+1 (555) 201-4418',
        subject: 'Physical Sciences',
        department: 'STEM',
        assignedClasses: ['Grade 8-B', 'Grade 10-A'],
        status: 'Active',
      },
      {
        id: 'tch_3',
        employeeCode: 'TCH-103',
        fullName: 'Ms. Hannah Brooks',
        email: 'h.brooks@brightpath.edu',
        phone: '+1 (555) 201-4425',
        subject: 'English Literature',
        department: 'Humanities',
        assignedClasses: ['Grade 9-A', 'Grade 9-B'],
        status: 'Active',
      },
      {
        id: 'tch_4',
        employeeCode: 'TCH-104',
        fullName: 'Dr. Ananya Rao',
        email: 'a.rao@brightpath.edu',
        phone: '+1 (555) 201-4439',
        subject: 'Social Studies & Civics',
        department: 'Humanities',
        assignedClasses: ['Grade 10-A', 'Grade 10-B'],
        status: 'Active',
      },
      {
        id: 'tch_5',
        employeeCode: 'TCH-105',
        fullName: 'Ms. Evelyn Vance (Counsellor)',
        email: 'e.vance@brightpath.edu',
        phone: '+1 (555) 201-4490',
        subject: 'Student Guidance & Support',
        department: 'Student Welfare',
        assignedClasses: ['Grade 8-A', 'Grade 8-B', 'Grade 9-A', 'Grade 9-B', 'Grade 10-A', 'Grade 10-B'],
        photoUrl: '/src/assets/images/avatar_counsellor_1796132500615.jpg',
        status: 'Active',
      },
    ];

    for (const t of teachers) {
      batch1.set(doc(db, 'teachers', t.id), {
        ...t,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 12 realistic fictional students with varied attendance patterns (Low, Medium, High concern)
    const studentDefs: {
      id: string;
      studentCode: string;
      fullName: string;
      photoUrl?: string;
      gender: 'Male' | 'Female' | 'Other';
      dateOfBirth: string;
      classId: string;
      className: string;
      section: string;
      parentName: string;
      parentContact: string;
      parentEmail: string;
      address: string;
      admissionDate: string;
      pattern: AttendanceStatus[]; // 14 recent school days oldest -> newest
    }[] = [
      {
        id: 'stu_01',
        studentCode: 'BP-2026-001',
        fullName: 'Aarav Sharma',
        photoUrl: '/src/assets/images/avatar_student_1_1796132500398.jpg',
        gender: 'Male',
        dateOfBirth: '2011-04-12',
        classId: 'cls_9a',
        className: 'Grade 9',
        section: 'A',
        parentName: 'Meera Sharma',
        parentContact: '+1 (555) 310-1001',
        parentEmail: 'meera.sharma@example.edu',
        address: '412 Oakwood Avenue, North District',
        admissionDate: '2024-06-15',
        pattern: ['Present', 'Present', 'Absent', 'Present', 'Absent', 'Absent', 'Present', 'Absent', 'Absent', 'Absent', 'Absent', 'Absent', 'Absent', 'Absent'],
      },
      {
        id: 'stu_02',
        studentCode: 'BP-2026-002',
        fullName: 'Maya Lin',
        photoUrl: '/src/assets/images/avatar_student_2_1796132499484.jpg',
        gender: 'Female',
        dateOfBirth: '2011-09-23',
        classId: 'cls_9a',
        className: 'Grade 9',
        section: 'A',
        parentName: 'Kenneth Lin',
        parentContact: '+1 (555) 310-1002',
        parentEmail: 'k.lin@example.edu',
        address: '89 Cedar Terrace, Westside',
        admissionDate: '2024-06-15',
        pattern: ['Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present'],
      },
      {
        id: 'stu_03',
        studentCode: 'BP-2026-003',
        fullName: 'Daniel Okafor',
        gender: 'Male',
        dateOfBirth: '2010-11-04',
        classId: 'cls_10a',
        className: 'Grade 10',
        section: 'A',
        parentName: 'Grace Okafor',
        parentContact: '+1 (555) 310-1003',
        parentEmail: 'grace.okafor@example.edu',
        address: '214 Maple Grove, Central Ward',
        admissionDate: '2023-06-12',
        pattern: ['Present', 'Present', 'Present', 'Present', 'Leave', 'Present', 'Absent', 'Present', 'Absent', 'Present', 'Absent', 'Absent', 'Absent', 'Absent'],
      },
      {
        id: 'stu_04',
        studentCode: 'BP-2026-004',
        fullName: 'Sofia Patel',
        gender: 'Female',
        dateOfBirth: '2012-01-19',
        classId: 'cls_8a',
        className: 'Grade 8',
        section: 'A',
        parentName: 'Rohan Patel',
        parentContact: '+1 (555) 310-1004',
        parentEmail: 'rohan.patel@example.edu',
        address: '17 Elm Street, East Park',
        admissionDate: '2025-06-10',
        pattern: ['Present', 'Present', 'Present', 'Present', 'Present', 'Absent', 'Present', 'Present', 'Absent', 'Present', 'Present', 'Absent', 'Absent', 'Present'],
      },
      {
        id: 'stu_05',
        studentCode: 'BP-2026-005',
        fullName: 'Liam Chen',
        gender: 'Male',
        dateOfBirth: '2012-07-08',
        classId: 'cls_8b',
        className: 'Grade 8',
        section: 'B',
        parentName: 'Wei Chen',
        parentContact: '+1 (555) 310-1005',
        parentEmail: 'wei.chen@example.edu',
        address: '508 Birch Lane, Lakeside',
        admissionDate: '2025-06-10',
        pattern: ['Present', 'Present', 'Present', 'Absent', 'Absent', 'Present', 'Present', 'Absent', 'Present', 'Absent', 'Present', 'Present', 'Absent', 'Absent'],
      },
      {
        id: 'stu_06',
        studentCode: 'BP-2026-006',
        fullName: 'Priya Nair',
        gender: 'Female',
        dateOfBirth: '2010-03-27',
        classId: 'cls_10b',
        className: 'Grade 10',
        section: 'B',
        parentName: 'Suresh Nair',
        parentContact: '+1 (555) 310-1006',
        parentEmail: 'suresh.nair@example.edu',
        address: '63 Pinecrest Road, Southview',
        admissionDate: '2023-06-12',
        pattern: ['Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Leave', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present'],
      },
      {
        id: 'stu_07',
        studentCode: 'BP-2026-007',
        fullName: 'Ethan Brooks',
        gender: 'Male',
        dateOfBirth: '2011-12-14',
        classId: 'cls_9b',
        className: 'Grade 9',
        section: 'B',
        parentName: 'Laura Brooks',
        parentContact: '+1 (555) 310-1007',
        parentEmail: 'laura.brooks@example.edu',
        address: '92 Riverbend Drive, North District',
        admissionDate: '2024-06-15',
        pattern: ['Present', 'Absent', 'Present', 'Absent', 'Absent', 'Present', 'Absent', 'Absent', 'Present', 'Absent', 'Absent', 'Absent', 'Absent', 'Present'],
      },
      {
        id: 'stu_08',
        studentCode: 'BP-2026-008',
        fullName: 'Zara Ahmed',
        gender: 'Female',
        dateOfBirth: '2011-06-05',
        classId: 'cls_9b',
        className: 'Grade 9',
        section: 'B',
        parentName: 'Tariq Ahmed',
        parentContact: '+1 (555) 310-1008',
        parentEmail: 'tariq.ahmed@example.edu',
        address: '305 Sycamore Court, Westside',
        admissionDate: '2024-06-15',
        pattern: ['Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Absent', 'Present', 'Present', 'Present', 'Present', 'Present'],
      },
      {
        id: 'stu_09',
        studentCode: 'BP-2026-009',
        fullName: 'Noah Verma',
        gender: 'Male',
        dateOfBirth: '2012-05-11',
        classId: 'cls_8a',
        className: 'Grade 8',
        section: 'A',
        parentName: 'Kavita Verma',
        parentContact: '+1 (555) 310-1009',
        parentEmail: 'kavita.verma@example.edu',
        address: '714 Willow Way, East Park',
        admissionDate: '2025-06-10',
        pattern: ['Present', 'Present', 'Present', 'Present', 'Absent', 'Present', 'Present', 'Present', 'Present', 'Leave', 'Present', 'Present', 'Present', 'Present'],
      },
      {
        id: 'stu_10',
        studentCode: 'BP-2026-010',
        fullName: 'Chloe Nguyen',
        gender: 'Female',
        dateOfBirth: '2010-08-30',
        classId: 'cls_10a',
        className: 'Grade 10',
        section: 'A',
        parentName: 'Minh Nguyen',
        parentContact: '+1 (555) 310-1010',
        parentEmail: 'minh.nguyen@example.edu',
        address: '128 Magnolia Street, Central Ward',
        admissionDate: '2023-06-12',
        pattern: ['Present', 'Present', 'Present', 'Present', 'Present', 'Absent', 'Present', 'Absent', 'Present', 'Present', 'Absent', 'Present', 'Present', 'Present'],
      },
      {
        id: 'stu_11',
        studentCode: 'BP-2026-011',
        fullName: 'Kabir Joshi',
        gender: 'Male',
        dateOfBirth: '2011-02-17',
        classId: 'cls_8b',
        className: 'Grade 8',
        section: 'B',
        parentName: 'Neha Joshi',
        parentContact: '+1 (555) 310-1011',
        parentEmail: 'neha.joshi@example.edu',
        address: '449 Aspen Boulevard, Lakeside',
        admissionDate: '2025-06-10',
        pattern: ['Present', 'Present', 'Absent', 'Present', 'Absent', 'Present', 'Absent', 'Present', 'Present', 'Absent', 'Present', 'Absent', 'Absent', 'Present'],
      },
      {
        id: 'stu_12',
        studentCode: 'BP-2026-012',
        fullName: 'Elena Alvarez',
        gender: 'Female',
        dateOfBirth: '2010-10-21',
        classId: 'cls_10b',
        className: 'Grade 10',
        section: 'B',
        parentName: 'Carlos Alvarez',
        parentContact: '+1 (555) 310-1012',
        parentEmail: 'carlos.alvarez@example.edu',
        address: '820 Cypress Road, Southview',
        admissionDate: '2023-06-12',
        pattern: ['Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Absent', 'Present', 'Present', 'Present', 'Present'],
      },
    ];

    const attendanceDocs: AttendanceRecord[] = [];
    const riskDocs: {
      id: string;
      studentId: string;
      studentName: string;
      classId: string;
      className: string;
      attendancePercentage: number;
      consecutiveAbsences: number;
      riskCategory: string;
      reasonForAlert: string;
      lastAttendanceDate: string;
      recommendedFollowUp: string;
      reviewedByStaff: boolean;
      reviewedByName?: string;
    }[] = [];

    for (const s of studentDefs) {
      const stuAttendance: AttendanceRecord[] = s.pattern.map((status, idx) => {
        const dayOffset = s.pattern.length - 1 - idx;
        const date = isoDaysAgo(dayOffset);
        return {
          id: `att_${s.id}_${date}`,
          studentId: s.id,
          studentName: s.fullName,
          classId: s.classId,
          className: s.className,
          section: s.section,
          date,
          status,
          remarks: status === 'Absent' ? 'Unplanned absence logged by homeroom teacher' : status === 'Leave' ? 'Medical/family leave approved' : '',
          parentUid: adminUid,
          assignedTeacherUid: adminUid,
          markedByUid: adminUid,
          markedByName: adminName,
          createdByUid: adminUid,
        };
      });

      attendanceDocs.push(...stuAttendance);
      const evalRes = evaluateStudentAttendanceRisk(stuAttendance, isoDaysAgo(0));

      const enrollmentStatus =
        s.id === 'stu_01' || s.id === 'stu_03'
          ? 'Under Follow-up'
          : evalRes.riskCategory === 'High Concern'
            ? 'At Risk'
            : 'Active';

      const studentPayload: Record<string, unknown> = {
        id: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        gender: s.gender,
        dateOfBirth: s.dateOfBirth,
        classId: s.classId,
        className: s.className,
        section: s.section,
        parentUid: adminUid,
        parentName: s.parentName,
        parentContact: s.parentContact,
        parentEmail: s.parentEmail,
        address: s.address,
        admissionDate: s.admissionDate,
        enrollmentStatus,
        attendancePercentage: evalRes.attendancePercentage,
        lastAttendanceDate: evalRes.lastAttendanceDate,
        consecutiveAbsences: evalRes.consecutiveAbsences,
        riskLevel: evalRes.riskCategory,
        assignedTeacherUid: adminUid,
        assignedCounsellorUid: adminUid,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (s.photoUrl) studentPayload.photoUrl = s.photoUrl;
      batch1.set(doc(db, 'students', s.id), studentPayload);

      batch1.set(doc(db, 'parents', `par_${s.id}`), {
        id: `par_${s.id}`,
        userId: adminUid,
        fullName: s.parentName,
        email: s.parentEmail,
        phone: s.parentContact,
        address: s.address,
        studentIds: [s.id],
        preferredChannel: 'Phone',
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      riskDocs.push({
        id: `risk_${s.id}`,
        studentId: s.id,
        studentName: s.fullName,
        classId: s.classId,
        className: `${s.className}-${s.section}`,
        attendancePercentage: evalRes.attendancePercentage,
        consecutiveAbsences: evalRes.consecutiveAbsences,
        riskCategory: evalRes.riskCategory,
        reasonForAlert: evalRes.reasonForAlert,
        lastAttendanceDate: evalRes.lastAttendanceDate,
        recommendedFollowUp: evalRes.recommendedFollowUp,
        reviewedByStaff: evalRes.riskCategory === 'Low Concern' || s.id === 'stu_01',
        ...(s.id === 'stu_01' ? { reviewedByName: 'Ms. Evelyn Vance' } : {}),
      });
    }

    await batch1.commit();

    // Phase 2 Batch: Attendance records, Risk Assessments, Follow-Up Cases, Notifications, Parent Messages
    const batch2 = writeBatch(db);

    for (const att of attendanceDocs) {
      batch2.set(doc(db, 'attendance', att.id), {
        ...att,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const r of riskDocs) {
      batch2.set(doc(db, 'riskAssessments', r.id), {
        ...r,
        parentUid: adminUid,
        assignedTeacherUid: adminUid,
        assignedCounsellorUid: adminUid,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const followUpCases = [
      {
        id: 'case_01',
        studentId: 'stu_01',
        studentName: 'Aarav Sharma',
        className: 'Grade 9-A',
        parentUid: adminUid,
        parentName: 'Meera Sharma',
        parentContact: '+1 (555) 310-1001',
        assignedToUid: adminUid,
        assignedToName: 'Ms. Evelyn Vance',
        assignedRole: 'counsellor',
        priority: 'Critical',
        status: 'Counselling Scheduled',
        scheduledDate: isoDaysAhead(1),
        reasonSummary: '7 consecutive absences and overall attendance below 70%. Transport & family support check initiated.',
        notes: 'Spoke with mother Meera Sharma by phone. Family experiencing temporary morning transit disruption; arranged peer bus route check-in.',
        outcome: 'In progress — parent meeting confirmed for tomorrow morning.',
      },
      {
        id: 'case_02',
        studentId: 'stu_03',
        studentName: 'Daniel Okafor',
        className: 'Grade 10-A',
        parentUid: adminUid,
        parentName: 'Grace Okafor',
        parentContact: '+1 (555) 310-1003',
        assignedToUid: adminUid,
        assignedToName: 'Dr. Ananya Rao',
        assignedRole: 'teacher',
        priority: 'Urgent',
        status: 'Parent Contacted',
        scheduledDate: isoDaysAhead(2),
        reasonSummary: '4 consecutive days absent following midterm review.',
        notes: 'Parent Grace Okafor confirmed Daniel had mild viral fever; academic catch-up packet shared.',
        outcome: 'Expected return next Monday with catch-up tutoring.',
      },
      {
        id: 'case_03',
        studentId: 'stu_07',
        studentName: 'Ethan Brooks',
        className: 'Grade 9-B',
        parentUid: adminUid,
        parentName: 'Laura Brooks',
        parentContact: '+1 (555) 310-1007',
        assignedToUid: adminUid,
        assignedToName: 'Ms. Evelyn Vance',
        assignedRole: 'counsellor',
        priority: 'Urgent',
        status: 'In Progress',
        scheduledDate: isoDaysAhead(3),
        reasonSummary: 'Repeated intermittent absences (8 absences in 14 school days).',
        notes: 'Initial homeroom teacher observation submitted; scheduling 1-on-1 guidance conversation.',
        outcome: '',
      },
      {
        id: 'case_04',
        studentId: 'stu_05',
        studentName: 'Liam Chen',
        className: 'Grade 8-B',
        parentUid: adminUid,
        parentName: 'Wei Chen',
        parentContact: '+1 (555) 310-1005',
        assignedToUid: adminUid,
        assignedToName: 'Mr. Rajiv Menon',
        assignedRole: 'teacher',
        priority: 'Normal',
        status: 'Pending',
        scheduledDate: isoDaysAhead(4),
        reasonSummary: 'Attendance declined below 75% with 2 recent consecutive absences.',
        notes: 'Flagged by attendance monitor for preventive parent outreach.',
        outcome: '',
      },
      {
        id: 'case_05',
        studentId: 'stu_04',
        studentName: 'Sofia Patel',
        className: 'Grade 8-A',
        parentUid: adminUid,
        parentName: 'Rohan Patel',
        parentContact: '+1 (555) 310-1004',
        assignedToUid: adminUid,
        assignedToName: 'Ms. Clara Bennett',
        assignedRole: 'teacher',
        priority: 'Normal',
        status: 'Resolved',
        scheduledDate: isoDaysAgo(2),
        reasonSummary: 'Short absence cluster earlier this month.',
        notes: 'Parents updated school on seasonal allergy recovery. Student returned with consistent full-week attendance.',
        outcome: 'Attendance stabilized above 78% and trending upward.',
      },
    ];

    for (const fc of followUpCases) {
      batch2.set(doc(db, 'followUpCases', fc.id), {
        ...fc,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const notifications = [
      {
        id: 'notif_01',
        recipientUid: adminUid,
        recipientRole: 'counsellor',
        studentId: 'stu_01',
        studentName: 'Aarav Sharma',
        type: 'Repeated Absence',
        title: 'High Concern: Aarav Sharma (7 consecutive absences)',
        message: 'Aarav Sharma in Grade 9-A has missed 7 consecutive days. Staff review and family outreach are active.',
        isRead: false,
        actionPage: 'risk-monitoring',
      },
      {
        id: 'notif_02',
        recipientUid: adminUid,
        recipientRole: 'teacher',
        studentId: 'stu_03',
        studentName: 'Daniel Okafor',
        type: 'Attendance Concern',
        title: 'Attendance Concern: Daniel Okafor (Grade 10-A)',
        message: 'Attendance percentage fell below 70% threshold following 4 consecutive absences.',
        isRead: false,
        actionPage: 'follow-ups',
      },
      {
        id: 'notif_03',
        recipientUid: adminUid,
        recipientRole: 'counsellor',
        studentId: 'stu_07',
        studentName: 'Ethan Brooks',
        type: 'Counselling Pending',
        title: 'Counselling Session Pending: Ethan Brooks',
        message: 'Case #case_03 requires a scheduled guidance check-in by end of week.',
        isRead: false,
        actionPage: 'follow-ups',
      },
      {
        id: 'notif_04',
        recipientUid: adminUid,
        recipientRole: 'admin',
        studentId: 'stu_01',
        studentName: 'Aarav Sharma',
        type: 'Parent Communication',
        title: 'Parent Reply Received: Meera Sharma',
        message: 'Meera Sharma sent a message regarding Aarav Sharma’s morning school bus schedule.',
        isRead: false,
        actionPage: 'parent-portal',
      },
      {
        id: 'notif_05',
        recipientUid: adminUid,
        recipientRole: 'teacher',
        studentId: 'stu_05',
        studentName: 'Liam Chen',
        type: 'Follow-up Reminder',
        title: 'Scheduled Follow-up: Liam Chen (Grade 8-B)',
        message: 'Preventive guardian check-in scheduled for later this week.',
        isRead: true,
        actionPage: 'follow-ups',
      },
    ];

    for (const n of notifications) {
      batch2.set(doc(db, 'notifications', n.id), {
        ...n,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const parentMessages = [
      {
        id: 'msg_01',
        parentUid: adminUid,
        parentName: 'Meera Sharma',
        studentId: 'stu_01',
        studentName: 'Aarav Sharma',
        recipientRole: 'counsellor',
        subject: 'Requesting morning transit support for Aarav',
        body: 'Hello Ms. Vance, thank you for calling yesterday. Our car is in repair this week which caused Aarav to miss classes. Could we temporarily add him to Bus Route 4?',
        replyText: 'Dear Mrs. Sharma, we have coordinated with the transport office to add Aarav to Bus Route 4 starting tomorrow at 7:40 AM. Looking forward to welcoming him back.',
        repliedByName: 'Ms. Evelyn Vance',
        status: 'Replied',
      },
      {
        id: 'msg_02',
        parentUid: adminUid,
        parentName: 'Grace Okafor',
        studentId: 'stu_03',
        studentName: 'Daniel Okafor',
        recipientRole: 'teacher',
        subject: 'Medical recovery & math assignments',
        body: 'Good morning Dr. Rao, Daniel is recovering well from his fever and will return on Monday. Could you share the Grade 10-A worksheet topics he missed?',
        status: 'Open',
      },
    ];

    for (const m of parentMessages) {
      batch2.set(doc(db, 'parentMessages', m.id), {
        ...m,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch2.commit();

    // Phase 3 Batch: Counselling records (depends on followUpCases existing)
    const batch3 = writeBatch(db);
    const counsellingRecords = [
      {
        id: 'cr_01',
        caseId: 'case_01',
        studentId: 'stu_01',
        studentName: 'Aarav Sharma',
        counsellorUid: adminUid,
        counsellorName: 'Ms. Evelyn Vance',
        sessionDate: isoDaysAgo(1),
        sessionType: 'Family Meeting',
        observations: 'Parent confirmed absence is strictly tied to temporary household transportation gap; student remains motivated in science and sports.',
        actionPlan: 'Approve temporary school bus pass on Route 4 and pair with peer buddy for missed algebra notes.',
        nextSessionDate: isoDaysAhead(5),
      },
      {
        id: 'cr_02',
        caseId: 'case_05',
        studentId: 'stu_04',
        studentName: 'Sofia Patel',
        counsellorUid: adminUid,
        counsellorName: 'Ms. Evelyn Vance',
        sessionDate: isoDaysAgo(3),
        sessionType: 'Academic Support',
        observations: 'Student caught up on missed English essays after allergy recovery; morale and peer engagement are high.',
        actionPlan: 'Close intervention after 1 week of regular attendance verification.',
        nextSessionDate: '',
      },
    ];

    for (const cr of counsellingRecords) {
      batch3.set(doc(db, 'counsellingRecords', cr.id), {
        ...cr,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch3.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedSchoolDatabase');
  }
}
