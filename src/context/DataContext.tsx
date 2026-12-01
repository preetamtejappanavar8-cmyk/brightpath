import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext.tsx';
import { buildRoleConstraints, subscribeCollection } from '../lib/firestoreService.ts';
import {
  AppNotification,
  AttendanceRecord,
  CounsellingRecord,
  FollowUpCase,
  ParentMessage,
  ParentRecord,
  RiskAssessment,
  SchoolClass,
  Student,
  Teacher,
  UserProfile,
} from '../types.ts';

interface DataContextValue {
  students: Student[];
  teachers: Teacher[];
  classes: SchoolClass[];
  parents: ParentRecord[];
  attendance: AttendanceRecord[];
  riskAssessments: RiskAssessment[];
  followUpCases: FollowUpCase[];
  counsellingRecords: CounsellingRecord[];
  notifications: AppNotification[];
  parentMessages: ParentMessage[];
  users: UserProfile[];
  loading: boolean;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, profile, authReady } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [parents, setParents] = useState<ParentRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [riskAssessments, setRiskAssessments] = useState<RiskAssessment[]>([]);
  const [followUpCases, setFollowUpCases] = useState<FollowUpCase[]>([]);
  const [counsellingRecords, setCounsellingRecords] = useState<CounsellingRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [parentMessages, setParentMessages] = useState<ParentMessage[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) {
      setStudents([]);
      setTeachers([]);
      setClasses([]);
      setParents([]);
      setAttendance([]);
      setRiskAssessments([]);
      setFollowUpCases([]);
      setCounsellingRecords([]);
      setNotifications([]);
      setParentMessages([]);
      setUsers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const uid = firebaseUser.uid;
    const email = firebaseUser.email || '';
    const role = profile.role;

    const unsubs: (() => void)[] = [];

    unsubs.push(
      subscribeCollection<Student>(
        'students',
        buildRoleConstraints('students', uid, email, role),
        (items) => {
          setStudents(items.sort((a, b) => a.studentCode.localeCompare(b.studentCode)));
          setLoading(false);
        }
      )
    );

    unsubs.push(
      subscribeCollection<AttendanceRecord>(
        'attendance',
        buildRoleConstraints('attendance', uid, email, role),
        setAttendance
      )
    );

    unsubs.push(
      subscribeCollection<RiskAssessment>(
        'riskAssessments',
        buildRoleConstraints('riskAssessments', uid, email, role),
        setRiskAssessments
      )
    );

    unsubs.push(
      subscribeCollection<FollowUpCase>(
        'followUpCases',
        buildRoleConstraints('followUpCases', uid, email, role),
        setFollowUpCases
      )
    );

    unsubs.push(
      subscribeCollection<AppNotification>(
        'notifications',
        buildRoleConstraints('notifications', uid, email, role),
        setNotifications
      )
    );

    unsubs.push(
      subscribeCollection<ParentMessage>(
        'parentMessages',
        buildRoleConstraints('parentMessages', uid, email, role),
        setParentMessages
      )
    );

    if (role !== 'parent') {
      unsubs.push(
        subscribeCollection<Teacher>(
          'teachers',
          buildRoleConstraints('teachers', uid, email, role),
          setTeachers
        )
      );
      unsubs.push(
        subscribeCollection<SchoolClass>(
          'classes',
          buildRoleConstraints('classes', uid, email, role),
          setClasses
        )
      );
      unsubs.push(
        subscribeCollection<ParentRecord>(
          'parents',
          buildRoleConstraints('parents', uid, email, role),
          setParents
        )
      );
      unsubs.push(
        subscribeCollection<CounsellingRecord>(
          'counsellingRecords',
          buildRoleConstraints('counsellingRecords', uid, email, role),
          setCounsellingRecords
        )
      );
    }

    if (role === 'admin') {
      unsubs.push(
        subscribeCollection<UserProfile>(
          'users',
          buildRoleConstraints('users', uid, email, role),
          setUsers
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, profile]);

  return (
    <DataContext.Provider
      value={{
        students,
        teachers,
        classes,
        parents,
        attendance,
        riskAssessments,
        followUpCases,
        counsellingRecords,
        notifications,
        parentMessages,
        users,
        loading,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useSchoolData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useSchoolData must be used inside DataProvider');
  return ctx;
}
