import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, CheckCheck, CheckCircle2, Save, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSchoolData } from '../context/DataContext.tsx';
import { saveDailyAttendanceBatch } from '../lib/firestoreService.ts';
import { AttendanceStatus } from '../types.ts';
import { Avatar } from '../components/Avatar.tsx';
import { AttendanceStatusTag, RiskTag } from '../components/StatusTag.tsx';

export function AttendancePage() {
  const { firebaseUser, profile } = useAuth();
  const { students, classes, attendance } = useSchoolData();

  const [tab, setTab] = useState<'mark' | 'history'>('mark');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedClassId, setSelectedClassId] = useState('All');
  const [search, setSearch] = useState('');
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState('');

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchClass = selectedClassId === 'All' || s.classId === selectedClassId;
      const matchSearch =
        !q || s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q);
      return matchClass && matchSearch;
    });
  }, [students, selectedClassId, search]);

  // Populate draft state from existing attendance on the selected date
  useEffect(() => {
    const nextStatuses: Record<string, AttendanceStatus> = {};
    const nextRemarks: Record<string, string> = {};
    for (const s of students) {
      const existing = attendance.find((a) => a.studentId === s.id && a.date === selectedDate);
      nextStatuses[s.id] = existing?.status || 'Present';
      nextRemarks[s.id] = existing?.remarks || '';
    }
    setDraftStatuses(nextStatuses);
    setDraftRemarks(nextRemarks);
    setSavedBanner('');
  }, [selectedDate, students, attendance]);

  const markAllPresent = () => {
    const next = { ...draftStatuses };
    for (const s of filteredStudents) {
      next[s.id] = 'Present';
    }
    setDraftStatuses(next);
  };

  const handleSaveAttendance = async () => {
    if (!firebaseUser || !profile || filteredStudents.length === 0) return;
    setSaving(true);
    setSavedBanner('');
    try {
      await saveDailyAttendanceBatch({
        date: selectedDate,
        entries: filteredStudents.map((student) => ({
          student,
          status: draftStatuses[student.id] || 'Present',
          remarks: draftRemarks[student.id] || '',
        })),
        allExistingAttendance: attendance,
        markedByUid: firebaseUser.uid,
        markedByName: profile.fullName,
        createdByUid: firebaseUser.uid,
      });
      setSavedBanner(
        `Saved attendance for ${filteredStudents.length} student(s) on ${selectedDate} and updated risk calculations.`
      );
    } finally {
      setSaving(false);
    }
  };

  const historyRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendance
      .filter((a) => {
        const matchClass = selectedClassId === 'All' || a.classId === selectedClassId;
        const matchSearch = !q || a.studentName.toLowerCase().includes(q);
        return matchClass && matchSearch;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, selectedClassId, search]);

  const dateCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const s of filteredStudents) {
      const st = draftStatuses[s.id] || 'Present';
      if (st === 'Present') present++;
      else if (st === 'Absent') absent++;
      else leave++;
    }
    return { present, absent, leave };
  }, [filteredStudents, draftStatuses]);

  return (
    <div className="space-y-6">
      {/* Top Controls */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('mark')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'mark'
                  ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Daily Register
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'history'
                  ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Attendance History
            </button>
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Select Attendance Date"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
          />

          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            aria-label="Filter Class"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        {tab === 'mark' && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={markAllPresent}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 text-emerald-600" />
              Mark All Present
            </button>
            <button
              type="button"
              disabled={saving || filteredStudents.length === 0}
              onClick={handleSaveAttendance}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-xs font-medium disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Attendance'}
            </button>
          </div>
        )}
      </section>

      {savedBanner && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {tab === 'mark' ? (
        <>
          {/* Live summary strip */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Marked Present</p>
              <p className="font-mono tabular-nums text-xl font-bold text-emerald-600 mt-1">
                {dateCounts.present}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Marked Absent</p>
              <p className="font-mono tabular-nums text-xl font-bold text-red-600 mt-1">
                {dateCounts.absent}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Approved Leave</p>
              <p className="font-mono tabular-nums text-xl font-bold text-amber-600 mt-1">
                {dateCounts.leave}
              </p>
            </div>
          </div>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">Student</th>
                    <th className="py-3.5 px-4">Class</th>
                    <th className="py-3.5 px-4 text-right">Current Rate</th>
                    <th className="py-3.5 px-4">Support Tier</th>
                    <th className="py-3.5 px-4">Attendance ({selectedDate})</th>
                    <th className="py-3.5 px-4">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredStudents.map((stu) => {
                    const currentStatus = draftStatuses[stu.id] || 'Present';
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <Avatar name={stu.fullName} src={stu.photoUrl} size="sm" />
                            <div>
                              <p className="font-semibold text-[#0F172A] dark:text-white">
                                {stu.fullName}
                              </p>
                              <p className="text-xs font-mono text-slate-500">{stu.studentCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {stu.className}-{stu.section}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                          {stu.attendancePercentage.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4">
                          <RiskTag level={stu.riskLevel} />
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                            {(['Present', 'Absent', 'Leave'] as const).map((statusOption) => {
                              const active = currentStatus === statusOption;
                              const activeStyle =
                                statusOption === 'Present'
                                  ? 'bg-emerald-600 text-white'
                                  : statusOption === 'Absent'
                                    ? 'bg-red-600 text-white'
                                    : 'bg-amber-600 text-white';
                              return (
                                <button
                                  key={statusOption}
                                  type="button"
                                  onClick={() =>
                                    setDraftStatuses((prev) => ({
                                      ...prev,
                                      [stu.id]: statusOption,
                                    }))
                                  }
                                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                                    active
                                      ? activeStyle
                                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                  }`}
                                >
                                  {statusOption}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={draftRemarks[stu.id] || ''}
                            onChange={(e) =>
                              setDraftRemarks((prev) => ({
                                ...prev,
                                [stu.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional note..."
                            className="w-full min-w-[160px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-semibold">
            <CalendarCheck2 className="w-4 h-4 text-[#1E40AF]" />
            <span>Recorded Daily Attendance Log ({historyRecords.length} entries)</span>
          </div>
          <div className="overflow-x-auto max-h-[540px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800">
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Marked By</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {historyRecords.slice(0, 120).map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs">{rec.date}</td>
                    <td className="py-2.5 px-4 font-medium">{rec.studentName}</td>
                    <td className="py-2.5 px-4 text-xs">
                      {rec.className}-{rec.section}
                    </td>
                    <td className="py-2.5 px-4">
                      <AttendanceStatusTag status={rec.status} />
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">
                      {rec.markedByName || 'Staff'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">
                      {rec.remarks || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
