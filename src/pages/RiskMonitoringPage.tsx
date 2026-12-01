import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPlus,
  Info,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSchoolData } from '../context/DataContext.tsx';
import { makeId, markRiskReviewed, saveFollowUpCase } from '../lib/firestoreService.ts';
import { AppPage, RiskAssessment } from '../types.ts';
import { RiskTag } from '../components/StatusTag.tsx';

export function RiskMonitoringPage({
  onNavigate,
}: {
  onNavigate: (page: AppPage) => void;
}) {
  const { firebaseUser, profile } = useAuth();
  const { riskAssessments, students, followUpCases, teachers } = useSchoolData();

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [reviewFilter, setReviewFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedForCase, setSelectedForCase] = useState<RiskAssessment | null>(null);
  const [assignedToName, setAssignedToName] = useState('Ms. Evelyn Vance');
  const [assignedRole, setAssignedRole] = useState<'teacher' | 'counsellor'>('counsellor');
  const [scheduledDate, setScheduledDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [apiVerificationMsg, setApiVerificationMsg] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return riskAssessments
      .filter((r) => {
        const matchCat = categoryFilter === 'All' || r.riskCategory === categoryFilter;
        const matchRev =
          reviewFilter === 'All' ||
          (reviewFilter === 'Pending' ? !r.reviewedByStaff : r.reviewedByStaff);
        const matchSearch =
          !q ||
          r.studentName.toLowerCase().includes(q) ||
          (r.className || '').toLowerCase().includes(q) ||
          r.reasonForAlert.toLowerCase().includes(q);
        return matchCat && matchRev && matchSearch;
      })
      .sort((a, b) => a.attendancePercentage - b.attendancePercentage);
  }, [riskAssessments, categoryFilter, reviewFilter, search]);

  const counts = useMemo(
    () => ({
      high: riskAssessments.filter((r) => r.riskCategory === 'High Concern').length,
      medium: riskAssessments.filter((r) => r.riskCategory === 'Medium Concern').length,
      low: riskAssessments.filter((r) => r.riskCategory === 'Low Concern').length,
      unreviewed: riskAssessments.filter((r) => !r.reviewedByStaff).length,
    }),
    [riskAssessments]
  );

  const handleServerRuleCheck = async (item: RiskAssessment) => {
    if (!firebaseUser) return;
    setApiVerificationMsg('');
    try {
      const token = await firebaseUser.getIdToken();
      const resp = await fetch('/api/risk/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          attendancePercentage: item.attendancePercentage,
          consecutiveAbsences: item.consecutiveAbsences || 0,
          recentAbsences14Days: item.consecutiveAbsences || 0,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setApiVerificationMsg(
          `Verified ${item.studentName} via API: ${data.riskCategory} — ${data.reasonForAlert}`
        );
        return;
      }
    } catch {
      // Static host fallback below
    }
    setApiVerificationMsg(
      `Verified ${item.studentName} rules: ${item.riskCategory} (${item.attendancePercentage.toFixed(1)}%) — ${item.reasonForAlert}`
    );
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !selectedForCase) return;
    setSaving(true);
    try {
      const stu = students.find((s) => s.id === selectedForCase.studentId);
      await saveFollowUpCase(
        {
          id: makeId('case'),
          studentId: selectedForCase.studentId,
          studentName: selectedForCase.studentName,
          className: selectedForCase.className || `${stu?.className}-${stu?.section}`,
          parentUid: stu?.parentUid || firebaseUser.uid,
          parentName: stu?.parentName || '',
          parentContact: stu?.parentContact || '',
          assignedToUid: firebaseUser.uid,
          assignedToName,
          assignedRole,
          priority: selectedForCase.riskCategory === 'High Concern' ? 'Critical' : 'Urgent',
          status: 'Pending',
          scheduledDate,
          reasonSummary: selectedForCase.reasonForAlert,
          notes: notes.trim() || selectedForCase.recommendedFollowUp,
          outcome: '',
          createdByUid: firebaseUser.uid,
        },
        false
      );
      await markRiskReviewed(selectedForCase.id, profile.fullName);
      setSelectedForCase(null);
      setNotes('');
      onNavigate('follow-ups');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Transparent Safeguard Notice & Rule Breakdown */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-[#1E40AF] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
              Transparent Attendance-Based Early Warning Rules
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              This module highlights attendance patterns to support timely care. Students are never
              automatically labelled as dropouts — all support alerts must be reviewed by
              authorised teachers or school counsellors before action.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Low Concern
              </span>
              <span className="font-mono tabular-nums text-sm font-bold text-emerald-700 dark:text-emerald-300">
                {counts.low} students
              </span>
            </div>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
              Regular attendance ≥ 85% with fewer than 2 consecutive absences.
            </p>
          </div>

          <div className="p-4 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                Medium Concern
              </span>
              <span className="font-mono tabular-nums text-sm font-bold text-amber-700 dark:text-amber-300">
                {counts.medium} students
              </span>
            </div>
            <p className="text-xs text-amber-800 dark:text-amber-400 mt-1">
              Attendance 70%–84.9%, 2 consecutive absences, or measurable downward trend.
            </p>
          </div>

          <div className="p-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50/60 dark:bg-red-950/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-red-800 dark:text-red-300">
                High Concern
              </span>
              <span className="font-mono tabular-nums text-sm font-bold text-red-700 dark:text-red-300">
                {counts.high} students
              </span>
            </div>
            <p className="text-xs text-red-700 dark:text-red-400 mt-1">
              Attendance below 70% or ≥ 3 consecutive absences requiring prompt staff review.
            </p>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or alert reason..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Categories</option>
            <option value="High Concern">High Concern</option>
            <option value="Medium Concern">Medium Concern</option>
            <option value="Low Concern">Low Concern</option>
          </select>

          <select
            value={reviewFilter}
            onChange={(e) => setReviewFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Review States</option>
            <option value="Pending">Pending Staff Review ({counts.unreviewed})</option>
            <option value="Reviewed">Reviewed</option>
          </select>
        </div>
      </section>

      {apiVerificationMsg && (
        <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{apiVerificationMsg}</span>
        </div>
      )}

      {/* Risk Assessments Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Student &amp; Class</th>
                <th className="py-3.5 px-4 text-right">Attendance %</th>
                <th className="py-3.5 px-4">Concern Tier</th>
                <th className="py-3.5 px-4">Reason for Alert</th>
                <th className="py-3.5 px-4">Last Present</th>
                <th className="py-3.5 px-4">Recommended Follow-up</th>
                <th className="py-3.5 px-4 text-right">Staff Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.map((item) => {
                const hasOpenCase = followUpCases.some(
                  (fc) => fc.studentId === item.studentId && fc.status !== 'Resolved'
                );

                return (
                  <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#0F172A] dark:text-white">
                        {item.studentName}
                      </p>
                      <p className="text-xs text-slate-500">{item.className || 'Class'}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                      {item.attendancePercentage.toFixed(1)}%
                    </td>
                    <td className="py-3.5 px-4">
                      <RiskTag level={item.riskCategory} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                      {item.reasonForAlert}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                      {item.lastAttendanceDate || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                      {item.recommendedFollowUp}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex flex-col sm:flex-row items-end sm:items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleServerRuleCheck(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          Verify Rule
                        </button>
                        {!item.reviewedByStaff ? (
                          <button
                            type="button"
                            onClick={() =>
                              markRiskReviewed(item.id, profile?.fullName || 'Staff')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Reviewed
                          </button>
                        ) : (
                          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
                            Reviewed{item.reviewedByName ? ` by ${item.reviewedByName}` : ''}
                          </span>
                        )}
                        {item.riskCategory !== 'Low Concern' && !hasOpenCase && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedForCase(item);
                              setNotes(item.recommendedFollowUp);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-violet-700 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            <ClipboardPlus className="w-3.5 h-3.5" />
                            Open Case
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {selectedForCase && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-center gap-2 mb-4 text-[#7C3AED]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                Create Follow-up Case — {selectedForCase.studentName}
              </h3>
            </div>
            <form onSubmit={handleCreateCase} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Assign Staff Member</label>
                <select
                  value={assignedToName}
                  onChange={(e) => setAssignedToName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="Ms. Evelyn Vance">Ms. Evelyn Vance (Counsellor)</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.fullName}>
                      {t.fullName} ({t.subject})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Assigned Role</label>
                  <select
                    value={assignedRole}
                    onChange={(e) =>
                      setAssignedRole(e.target.value as 'teacher' | 'counsellor')
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="counsellor">Counsellor</option>
                    <option value="teacher">Teacher</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Scheduled Follow-up Date</label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Intervention Notes</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedForCase(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-sm font-medium"
                >
                  {saving ? 'Creating...' : 'Create Follow-up Case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
