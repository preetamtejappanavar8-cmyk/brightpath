import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSchoolData } from '../context/DataContext.tsx';
import { exportTableToExcel, exportTableToPDF } from '../lib/exporters.ts';

type ReportKind =
  | 'daily-attendance'
  | 'monthly-attendance'
  | 'class-performance'
  | 'at-risk'
  | 'follow-up'
  | 'retention';

export function ReportsPage() {
  const { students, attendance, followUpCases, classes } = useSchoolData();

  const [reportType, setReportType] = useState<ReportKind>('class-performance');
  const [classFilter, setClassFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState(() => new Date().toISOString().slice(0, 10));

  const filteredStudents = useMemo(
    () => students.filter((s) => classFilter === 'All' || s.classId === classFilter),
    [students, classFilter]
  );

  const reportPayload = useMemo((): {
    title: string;
    headers: string[];
    rows: Record<string, string | number>[];
    chartData: Record<string, string | number>[];
    chartKeys: string[];
  } => {
    if (reportType === 'daily-attendance') {
      const rows = attendance
        .filter(
          (a) =>
            (classFilter === 'All' || a.classId === classFilter) &&
            (!dateFilter || a.date === dateFilter)
        )
        .map((a) => ({
          Date: a.date,
          Student: a.studentName,
          Class: `${a.className}-${a.section}`,
          Status: a.status,
          'Marked By': a.markedByName || 'Staff',
        }));
      const summary = [
        {
          name: dateFilter,
          Present: rows.filter((r) => r.Status === 'Present').length,
          Absent: rows.filter((r) => r.Status === 'Absent').length,
          Leave: rows.filter((r) => r.Status === 'Leave').length,
        },
      ];
      return {
        title: `Daily Attendance Report (${dateFilter})`,
        headers: ['Date', 'Student', 'Class', 'Status', 'Marked By'],
        rows,
        chartData: summary,
        chartKeys: ['Present', 'Absent', 'Leave'],
      };
    }

    if (reportType === 'monthly-attendance') {
      const monthPrefix = dateFilter.slice(0, 7);
      const rows = filteredStudents.map((s) => {
        const recs = attendance.filter(
          (a) => a.studentId === s.id && a.date.startsWith(monthPrefix)
        );
        const present = recs.filter((r) => r.status === 'Present').length;
        const absent = recs.filter((r) => r.status === 'Absent').length;
        const leave = recs.filter((r) => r.status === 'Leave').length;
        return {
          'Student ID': s.studentCode,
          Student: s.fullName,
          Class: `${s.className}-${s.section}`,
          Present: present,
          Absent: absent,
          Leave: leave,
          'Rate %': `${s.attendancePercentage.toFixed(1)}%`,
        };
      });
      return {
        title: `Monthly Attendance Report (${monthPrefix})`,
        headers: ['Student ID', 'Student', 'Class', 'Present', 'Absent', 'Leave', 'Rate %'],
        rows,
        chartData: rows.map((r) => ({
          name: r.Student.split(' ')[0],
          Present: r.Present,
          Absent: r.Absent,
        })),
        chartKeys: ['Present', 'Absent'],
      };
    }

    if (reportType === 'at-risk') {
      const rows = filteredStudents
        .filter((s) => s.riskLevel !== 'Low Concern')
        .map((s) => ({
          'Student ID': s.studentCode,
          Student: s.fullName,
          Class: `${s.className}-${s.section}`,
          'Attendance %': `${s.attendancePercentage.toFixed(1)}%`,
          'Consecutive Absences': s.consecutiveAbsences || 0,
          'Concern Tier': s.riskLevel,
          Guardian: `${s.parentName} (${s.parentContact})`,
        }));
      return {
        title: 'At-Risk Student Support Report',
        headers: [
          'Student ID',
          'Student',
          'Class',
          'Attendance %',
          'Consecutive Absences',
          'Concern Tier',
          'Guardian',
        ],
        rows,
        chartData: [
          {
            name: 'Medium Concern',
            Count: filteredStudents.filter((s) => s.riskLevel === 'Medium Concern').length,
          },
          {
            name: 'High Concern',
            Count: filteredStudents.filter((s) => s.riskLevel === 'High Concern').length,
          },
        ],
        chartKeys: ['Count'],
      };
    }

    if (reportType === 'follow-up') {
      const rows = followUpCases.map((fc) => ({
        Case: fc.id,
        Student: fc.studentName,
        Class: fc.className || '—',
        Assignee: fc.assignedToName,
        Status: fc.status,
        'Scheduled Date': fc.scheduledDate,
        Outcome: fc.outcome || 'Pending review',
      }));
      const statuses = [
        'Pending',
        'In Progress',
        'Parent Contacted',
        'Counselling Scheduled',
        'Resolved',
      ];
      return {
        title: 'Follow-up & Intervention Activity Report',
        headers: ['Case', 'Student', 'Class', 'Assignee', 'Status', 'Scheduled Date', 'Outcome'],
        rows,
        chartData: statuses.map((st) => ({
          name: st,
          Cases: followUpCases.filter((f) => f.status === st).length,
        })),
        chartKeys: ['Cases'],
      };
    }

    if (reportType === 'retention') {
      const grades = Array.from(new Set(filteredStudents.map((s) => `${s.className}-${s.section}`))).sort();
      const rows = grades.map((g) => {
        const group = filteredStudents.filter((s) => `${s.className}-${s.section}` === g);
        const retained = group.filter(
          (s) => s.enrollmentStatus !== 'Transferred' && s.enrollmentStatus !== 'Inactive'
        ).length;
        const regular = group.filter((s) => s.riskLevel === 'Low Concern').length;
        return {
          Class: g,
          Enrolled: group.length,
          'Regular Continuity': regular,
          'Retained Count': retained,
          'Retention %': `${Math.round((retained / Math.max(1, group.length)) * 100)}%`,
        };
      });
      return {
        title: 'Student Retention & Continuity Report',
        headers: ['Class', 'Enrolled', 'Regular Continuity', 'Retained Count', 'Retention %'],
        rows,
        chartData: rows.map((r) => ({
          name: r.Class,
          Enrolled: r.Enrolled,
          Regular: r['Regular Continuity'],
        })),
        chartKeys: ['Enrolled', 'Regular'],
      };
    }

    // Default: class-performance
    const grades = Array.from(new Set(filteredStudents.map((s) => `${s.className}-${s.section}`))).sort();
    const rows = grades.map((g) => {
      const group = filteredStudents.filter((s) => `${s.className}-${s.section}` === g);
      const avg =
        group.length > 0
          ? Math.round(
              (group.reduce((acc, s) => acc + s.attendancePercentage, 0) / group.length) * 10
            ) / 10
          : 0;
      const atRisk = group.filter((s) => s.riskLevel !== 'Low Concern').length;
      return {
        Class: g,
        Students: group.length,
        'Average Attendance %': avg,
        'Flagged Students': atRisk,
      };
    });
    return {
      title: 'Class-Wise Attendance Performance Report',
      headers: ['Class', 'Students', 'Average Attendance %', 'Flagged Students'],
      rows,
      chartData: rows.map((r) => ({
        name: r.Class,
        Attendance: r['Average Attendance %'],
        Flagged: r['Flagged Students'],
      })),
      chartKeys: ['Attendance', 'Flagged'],
    };
  }, [reportType, classFilter, dateFilter, filteredStudents, attendance, followUpCases]);

  const handleExportExcel = () => {
    exportTableToExcel(`brightpath_${reportType}`, 'Report', reportPayload.rows);
  };

  const handleExportPDF = () => {
    exportTableToPDF({
      title: reportPayload.title,
      subtitle: `Class scope: ${classFilter === 'All' ? 'All Classes' : classFilter}`,
      headers: reportPayload.headers,
      rows: reportPayload.rows.map((r) =>
        reportPayload.headers.map((h) => (r as Record<string, string | number>)[h] ?? '')
      ),
      filename: `brightpath_${reportType}.pdf`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Report Controls */}
      <section className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportKind)}
            aria-label="Report Type"
            className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="class-performance">Class-Wise Performance Report</option>
            <option value="daily-attendance">Daily Attendance Report</option>
            <option value="monthly-attendance">Monthly Attendance Report</option>
            <option value="at-risk">At-Risk Student Report</option>
            <option value="follow-up">Follow-up Activity Report</option>
            <option value="retention">Student Retention Report</option>
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Class Filter"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Report Date Filter"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </section>

      {/* Report Graph */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="font-display text-lg font-bold mb-1">{reportPayload.title}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Generated from live Firestore school records
        </p>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={reportPayload.chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {reportPayload.chartKeys.map((key, idx) => (
                <Bar
                  key={key}
                  dataKey={key}
                  fill={idx === 0 ? '#1E40AF' : idx === 1 ? '#7C3AED' : '#D97706'}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Report Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {reportPayload.headers.map((h) => (
                  <th key={h} className="py-3.5 px-4">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {reportPayload.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={reportPayload.headers.length}
                    className="py-8 text-center text-slate-500"
                  >
                    No records found for the selected filter criteria.
                  </td>
                </tr>
              ) : (
                reportPayload.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {reportPayload.headers.map((h) => (
                      <td key={h} className="py-3 px-4 tabular-nums">
                        {String((row as Record<string, string | number>)[h] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
