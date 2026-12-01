export type UserRole = 'admin' | 'teacher' | 'counsellor' | 'parent';

export type RiskLevel = 'Low Concern' | 'Medium Concern' | 'High Concern';

export type EnrollmentStatus =
  | 'Active'
  | 'At Risk'
  | 'Under Follow-up'
  | 'Transferred'
  | 'Inactive';

export type AttendanceStatus = 'Present' | 'Absent' | 'Leave';

export type FollowUpStatus =
  | 'Pending'
  | 'In Progress'
  | 'Parent Contacted'
  | 'Counselling Scheduled'
  | 'Resolved';

export type FollowUpPriority = 'Normal' | 'Urgent' | 'Critical';

export type NotificationType =
  | 'Repeated Absence'
  | 'Attendance Concern'
  | 'Follow-up Reminder'
  | 'Parent Communication'
  | 'Counselling Pending';

export type AppPage =
  | 'dashboard'
  | 'students'
  | 'teachers'
  | 'attendance'
  | 'risk-monitoring'
  | 'follow-ups'
  | 'parent-portal'
  | 'reports'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'about';

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  requestedRole?: UserRole;
  phone?: string;
  department?: string;
  photoUrl?: string;
  status: 'active' | 'pending' | 'inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolClass {
  id: string;
  name: string;
  grade: string;
  section: string;
  academicYear?: string;
  classTeacherUid?: string;
  classTeacherName?: string;
  roomNumber?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Teacher {
  id: string;
  userId?: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone?: string;
  subject: string;
  department?: string;
  assignedClasses?: string[];
  photoUrl?: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParentRecord {
  id: string;
  userId?: string;
  fullName: string;
  email?: string;
  phone: string;
  address?: string;
  studentIds?: string[];
  preferredChannel?: 'Phone' | 'Email' | 'SMS' | 'In-Person';
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  photoUrl?: string;
  gender: 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  classId: string;
  className: string;
  section: string;
  parentUid?: string;
  parentName: string;
  parentContact: string;
  parentEmail?: string;
  address?: string;
  admissionDate: string;
  enrollmentStatus: EnrollmentStatus;
  attendancePercentage: number;
  lastAttendanceDate?: string;
  consecutiveAbsences?: number;
  riskLevel: RiskLevel;
  assignedTeacherUid?: string;
  assignedCounsellorUid?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className?: string;
  section?: string;
  date: string;
  status: AttendanceStatus;
  remarks?: string;
  parentUid?: string;
  assignedTeacherUid?: string;
  markedByUid: string;
  markedByName?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RiskAssessment {
  id: string;
  studentId: string;
  studentName: string;
  classId?: string;
  className?: string;
  attendancePercentage: number;
  consecutiveAbsences?: number;
  riskCategory: RiskLevel;
  reasonForAlert: string;
  lastAttendanceDate?: string;
  recommendedFollowUp: string;
  reviewedByStaff: boolean;
  reviewedByName?: string;
  parentUid?: string;
  assignedTeacherUid?: string;
  assignedCounsellorUid?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FollowUpCase {
  id: string;
  studentId: string;
  studentName: string;
  className?: string;
  parentUid?: string;
  parentName?: string;
  parentContact?: string;
  assignedToUid?: string;
  assignedToName: string;
  assignedRole: 'teacher' | 'counsellor';
  priority?: FollowUpPriority;
  status: FollowUpStatus;
  scheduledDate: string;
  reasonSummary: string;
  notes?: string;
  outcome?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CounsellingRecord {
  id: string;
  caseId: string;
  studentId: string;
  studentName: string;
  counsellorUid?: string;
  counsellorName: string;
  sessionDate: string;
  sessionType: 'Individual' | 'Family Meeting' | 'Academic Support' | 'Home Visit';
  observations: string;
  actionPlan: string;
  nextSessionDate?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  recipientUid?: string;
  recipientRole: 'admin' | 'teacher' | 'counsellor' | 'parent' | 'all';
  studentId?: string;
  studentName?: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  actionPage?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParentMessage {
  id: string;
  parentUid: string;
  parentName: string;
  studentId: string;
  studentName: string;
  recipientRole: 'teacher' | 'counsellor' | 'admin';
  subject: string;
  body: string;
  replyText?: string;
  repliedByName?: string;
  status: 'Open' | 'Replied';
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
