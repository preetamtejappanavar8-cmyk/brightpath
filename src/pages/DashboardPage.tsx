import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarCheck2,
  ClipboardList,
  GraduationCap,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext.tsx';
import { useSchoolData } from '../context/DataContext.tsx';
import { AppPage } from '../types.ts';
import { FollowUpStatusTag, RiskTag } from '../components/StatusTag.tsx';
import { Avatar } from '../components/Avatar.tsx';

export function DashboardPage({ onNavigate }: { onNavigate: (page: AppPage) => void }) {
  const { activeRole, profile } = useAuth();
  const { students, teachers, attendance, followUpCases, notifications, loading } =
    useSchoolData();

  const stats = useMemo(() => {
    const totalStudents = students.length;
    const regularStudents = students.filter((s) => s.riskLevel === 'Low Concern').length;
    const atRiskStudents = students.filter(
      (s) => s.riskLevel === 'Medium Concern' || s.riskLevel === 'High Concern'
    ).length;
    const openFollowUps = followUpCases.filter((c) => c.status !== 'Resolved').length;
    const totalTeachers = teachers.length;
    const overallAttendance =
      totalStudents > 0
        ? Math.round(
            (students.reduce((sum, s) => sum + (s.attendancePercentage || 0), 0) /
              totalStudents) *
              10
          ) / 10
        : 0;
    return {
      totalStudents,
      regularStudents,
      atRiskStudents,
      openFollowUps,
      totalTeachers,
      overallAttendance,
    };
  }, [students, teachers, followUpCases]);

  // Chart 1 & 2: Daily/Monthly Attendance Overview & Trend from actual attendance records
  const dailyTrendData = useMemo(() => {
    const byDate = new Map<
      string,
      { date: string; Present: number; Absent: number; Leave: number; rate: number }
    >();
    for (const rec of attendance) {
      const entry = byDate.get(rec.date) || {
        date: rec.date,
        Present: 0,
        Absent: 0,
        Leave: 0,
        rate: 0,
      };
      if (rec.status === 'Present') entry.Present++;
      else if (rec.status === 'Absent') entry.Absent++;
      else entry.Leave++;
      byDate.set(rec.date, entry);
    }
    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14)
      .map((item) => {
        const total = item.Present + item.Absent + item.Leave;
        return {
          ...item,
          shortDate: item.date.slice(5),
          rate: total > 0 ? Math.round((item.Present / total) * 100) : 0,
        };
      });
  }, [attendance]);

  // Chart 3: At-Risk Distribution
  const riskPieData = useMemo(() => {
    const low = students.filter((s) => s.riskLevel === 'Low Concern').length;
    const med = students.filter((s) => s.riskLevel === 'Medium Concern').length;
    const high = students.filter((s) => s.riskLevel === 'High Concern').length;
    return [
      { name: 'Low Concern', value: low, color: '#16A34A' },
      { name: 'Medium Concern', value: med, color: '#D97706' },
      { name: 'High Concern', value: high, color: '#DC2626' },
    ];
  }, [students]);

  // Chart 4: Class-Wise Attendance Comparison
  const classComparisonData = useMemo(() => {
    const map = new Map<string, { name: string; totalPct: number; count: number }>();
    for (const s of students) {
      const label = `${s.className}-${s.section}`;
      const curr = map.get(label) || { name: label, totalPct: 0, count: 0 };
      curr.totalPct += s.attendancePercentage || 0;
      curr.count += 1;
      map.set(label, curr);
    }
    return Array.from(map.values())
      .map((c) => ({
        className: c.name,
        attendance: Math.round((c.totalPct / Math.max(1, c.count)) * 10) / 10,
      }))
      .sort((a, b) => a.className.localeCompare(b.className));
  }, [students]);

  // Chart 5: Follow-up Status Breakdown
  const followUpStatusData = useMemo(() => {
    const statuses = [
      'Pending',
      'In Progress',
      'Parent Contacted',
      'Counselling Scheduled',
      'Resolved',
    ] as const;
    return statuses.map((st) => ({
      status: st,
      count: followUpCases.filter((c) => c.status === st).length,
    }));
  }, [followUpCases]);

  const urgentStudents = useMemo(
    () =>
      students
        .filter((s) => s.riskLevel !== 'Low Concern')
        .sort((a, b) => a.attendancePercentage - b.attendancePercentage)
        .slice(0, 5),
    [students]
  );

  const recentNotifications = useMemo(
    () => notifications.slice(0, 5),
    [notifications]
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome / Primary Action Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Academic Continuity Monitor · Role: <span className="capitalize">{activeRole}</span>
          </p>
          <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white mt-1">
            Welcome back, {profile?.fullName || 'Educator'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Monitor daily attendance trends, review support alerts, and coordinate student
            follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {(activeRole === 'admin' || activeRole === 'teacher') && (
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <CalendarCheck2 className="w-4 h-4" />
              Mark Today&apos;s Attendance
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('follow-ups')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <ClipboardList className="w-4 h-4 text-[#7C3AED]" />
            Manage Follow-ups
          </button>
        </div>
      </section>

      {/* 6 Statistics KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Total Students</span>
            <Users className="w-4 h-4 text-[#1E40AF]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#0F172A] dark:text-white mt-3">
            {stats.totalStudents}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Enrolled learners</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Regular Students</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-3">
            {stats.regularStudents}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Low concern tier</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Students at Risk</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-red-600 dark:text-red-400 mt-3">
            {stats.atRiskStudents}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Need staff review</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Active Follow-ups</span>
            <ClipboardList className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#7C3AED] dark:text-violet-400 mt-3">
            {stats.openFollowUps}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Open support cases</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Total Teachers</span>
            <GraduationCap className="w-4 h-4 text-[#1E40AF]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#0F172A] dark:text-white mt-3">
            {stats.totalTeachers}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Active faculty &amp; staff</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Overall Attendance</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#0F172A] dark:text-white mt-3">
            {stats.overallAttendance}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">School-wide average</p>
        </div>
      </section>

      {/* Primary Charts Row: Daily Attendance Overview & Trend */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
                Attendance Overview (Present / Absent / Leave)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                14-day attendance distribution across all recorded sessions
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Present" stackId="a" fill="#16A34A" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Leave" stackId="a" fill="#D97706" />
                <Bar dataKey="Absent" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="mb-5">
            <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
              Student Attendance Rate Trend
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daily presence percentage across recent school days
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrendData}>
                <defs>
                  <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E40AF" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#1E40AF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                <Tooltip formatter={(val) => [`${val}%`, 'Attendance Rate']} />
                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="#1E40AF"
                  strokeWidth={2.5}
                  fill="url(#attGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Secondary Charts Row: Risk Breakdown, Class-Wise Comparison, Follow-up Pipeline */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
            Support &amp; Risk Breakdown
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Transparent rule-based concern tiers
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={riskPieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {riskPieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
            Class-Wise Attendance Comparison
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Average attendance percentage per grade section
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classComparisonData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                <YAxis type="category" dataKey="className" width={80} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => [`${val}%`, 'Avg Attendance']} />
                <Bar dataKey="attendance" fill="#1E40AF" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
            Follow-up Case Pipeline
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Active cases by intervention stage
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={followUpStatusData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Split: Students Requiring Priority Review + Recent Notifications & Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
                Students Flagged for Staff Review
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sorted by lowest current attendance rate
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('risk-monitoring')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Open Risk Monitor
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {urgentStudents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              All students currently maintain regular attendance.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {urgentStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={stu.fullName} src={stu.photoUrl} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                        {stu.fullName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {stu.className}-{stu.section} · Guardian: {stu.parentName}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#0F172A] dark:text-white">
                      {stu.attendancePercentage.toFixed(1)}%
                    </span>
                    <RiskTag level={stu.riskLevel} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#7C3AED]" />
              <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
                Recent Alerts &amp; Follow-ups
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-medium text-[#1E40AF] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              View All
            </button>
          </div>

          <div className="space-y-3">
            {recentNotifications.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                No notifications recorded yet.
              </p>
            ) : (
              recentNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() =>
                    onNavigate((n.actionPage as AppPage) || 'notifications')
                  }
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
                      {n.title}
                    </span>
                    {!n.isRead && (
                      <span className="text-[11px] font-medium text-[#1E40AF] dark:text-blue-400 shrink-0">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {n.message}
                  </p>
                </div>
              ))
            )}

            {followUpCases.slice(0, 2).map((fc) => (
              <div
                key={fc.id}
                onClick={() => onNavigate('follow-ups')}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
                    Case: {fc.studentName} ({fc.assignedToName})
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    Scheduled {fc.scheduledDate}
                  </p>
                </div>
                <FollowUpStatusTag status={fc.status} />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
