import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ClipboardList,
  MessageSquarePlus,
  PhoneCall,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSchoolData } from '../context/DataContext.tsx';
import {
  makeId,
  removeFollowUpCase,
  saveCounsellingRecord,
  saveFollowUpCase,
  updateFollowUpStatus,
} from '../lib/firestoreService.ts';
import { FollowUpCase, FollowUpPriority, FollowUpStatus } from '../types.ts';
import { FollowUpStatusTag } from '../components/StatusTag.tsx';

export function FollowUpsPage() {
  const { firebaseUser, profile, activeRole } = useAuth();
  const { followUpCases, counsellingRecords, students, teachers } = useSchoolData();

  const [tab, setTab] = useState<'cases' | 'counselling'>('cases');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Create Case Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [assignedToName, setAssignedToName] = useState('Ms. Evelyn Vance');
  const [assignedRole, setAssignedRole] = useState<'teacher' | 'counsellor'>('counsellor');
  const [priority, setPriority] = useState<FollowUpPriority>('Urgent');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reasonSummary, setReasonSummary] = useState('');
  const [notes, setNotes] = useState('');

  // Update Case Modal
  const [editingCase, setEditingCase] = useState<FollowUpCase | null>(null);
  const [editStatus, setEditStatus] = useState<FollowUpStatus>('In Progress');
  const [editNotes, setEditNotes] = useState('');
  const [editOutcome, setEditOutcome] = useState('');

  // Log Counselling Modal
  const [counsellingCase, setCounsellingCase] = useState<FollowUpCase | null>(null);
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sessionType, setSessionType] = useState<
    'Individual' | 'Family Meeting' | 'Academic Support' | 'Home Visit'
  >('Individual');
  const [observations, setObservations] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [nextSessionDate, setNextSessionDate] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return followUpCases.filter((fc) => {
      const matchStatus = statusFilter === 'All' || fc.status === statusFilter;
      const matchSearch =
        !q ||
        fc.studentName.toLowerCase().includes(q) ||
        fc.assignedToName.toLowerCase().includes(q) ||
        fc.reasonSummary.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [followUpCases, statusFilter, search]);

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const stu = students.find((s) => s.id === (studentId || students[0]?.id));
    if (!stu) return;

    setSaving(true);
    try {
      await saveFollowUpCase(
        {
          id: makeId('case'),
          studentId: stu.id,
          studentName: stu.fullName,
          className: `${stu.className}-${stu.section}`,
          parentUid: stu.parentUid || firebaseUser.uid,
          parentName: stu.parentName,
          parentContact: stu.parentContact,
          assignedToUid: firebaseUser.uid,
          assignedToName,
          assignedRole,
          priority,
          status: 'Pending',
          scheduledDate,
          reasonSummary: reasonSummary.trim(),
          notes: notes.trim(),
          outcome: '',
          createdByUid: firebaseUser.uid,
        },
        false
      );
      setShowCreateModal(false);
      setReasonSummary('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCase) return;
    setSaving(true);
    try {
      await updateFollowUpStatus(editingCase.id, editStatus, editNotes, editOutcome);
      setEditingCase(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCounselling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !counsellingCase) return;
    setSaving(true);
    try {
      await saveCounsellingRecord({
        id: makeId('cr'),
        caseId: counsellingCase.id,
        studentId: counsellingCase.studentId,
        studentName: counsellingCase.studentName,
        counsellorUid: firebaseUser.uid,
        counsellorName: profile.fullName || 'Ms. Evelyn Vance',
        sessionDate,
        sessionType,
        observations: observations.trim(),
        actionPlan: actionPlan.trim(),
        nextSessionDate,
        createdByUid: firebaseUser.uid,
      });
      await updateFollowUpStatus(
        counsellingCase.id,
        'Counselling Scheduled',
        `${counsellingCase.notes || ''}\n[${sessionDate} ${sessionType}] ${observations.trim()}`.trim()
      );
      setCounsellingCase(null);
      setObservations('');
      setActionPlan('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('cases')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'cases'
                  ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Follow-up Cases ({followUpCases.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('counselling')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'counselling'
                  ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Counselling Sessions ({counsellingRecords.length})
            </button>
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or staff..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          {tab === 'cases' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Parent Contacted">Parent Contacted</option>
              <option value="Counselling Scheduled">Counselling Scheduled</option>
              <option value="Resolved">Resolved</option>
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setStudentId(students[0]?.id || '');
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Follow-up Case
        </button>
      </section>

      {tab === 'cases' ? (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredCases.length === 0 ? (
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
              No follow-up cases match the selected filters.
            </div>
          ) : (
            filteredCases.map((fc) => (
              <div
                key={fc.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-white">
                        {fc.studentName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {fc.className} · Assigned to {fc.assignedToName} ({fc.assignedRole})
                      </p>
                    </div>
                    <FollowUpStatusTag status={fc.status} />
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-200">{fc.reasonSummary}</p>

                  {fc.notes && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                      {fc.notes}
                    </div>
                  )}

                  {fc.outcome && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                      Outcome: {fc.outcome}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-1">
                    <span className="font-mono tabular-nums">Scheduled: {fc.scheduledDate}</span>
                    {fc.parentName && (
                      <span className="inline-flex items-center gap-1">
                        <PhoneCall className="w-3.5 h-3.5" />
                        {fc.parentName} ({fc.parentContact})
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCase(fc);
                        setEditStatus(fc.status);
                        setEditNotes(fc.notes || '');
                        setEditOutcome(fc.outcome || '');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ClipboardList className="w-3.5 h-3.5 text-[#1E40AF]" />
                      Update Status &amp; Notes
                    </button>

                    {(activeRole === 'admin' || activeRole === 'counsellor') && (
                      <button
                        type="button"
                        onClick={() => setCounsellingCase(fc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-violet-700 text-white text-xs font-medium cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        Log Counselling
                      </button>
                    )}
                  </div>

                  {activeRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => removeFollowUpCase(fc.id)}
                      aria-label={`Delete case for ${fc.studentName}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      ) : (
        <section className="space-y-4">
          {counsellingRecords.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
              No counselling sessions logged yet.
            </div>
          ) : (
            counsellingRecords.map((cr) => (
              <div
                key={cr.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-semibold text-base">{cr.studentName}</h3>
                    <p className="text-xs text-slate-500">
                      {cr.sessionType} · Counsellor: {cr.counsellorName}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    Session: {cr.sessionDate}
                    {cr.nextSessionDate ? ` · Next: ${cr.nextSessionDate}` : ''}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200">{cr.observations}</p>
                <div className="p-3 rounded-lg bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900 text-xs text-violet-900 dark:text-violet-200">
                  <strong>Action Plan:</strong> {cr.actionPlan}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Create Follow-up Case Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold">New Follow-up Case</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCase} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Student</label>
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.className}-{s.section} · {s.attendancePercentage.toFixed(1)}%)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Assign To</label>
                  <select
                    value={assignedToName}
                    onChange={(e) => setAssignedToName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Ms. Evelyn Vance">Ms. Evelyn Vance (Counsellor)</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.fullName}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Role</label>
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
                  <label className="block text-xs font-medium mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as FollowUpPriority)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Scheduled Date</label>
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
                <label className="block text-xs font-medium mb-1">Reason Summary</label>
                <input
                  type="text"
                  required
                  value={reasonSummary}
                  onChange={(e) => setReasonSummary(e.target.value)}
                  placeholder="e.g. 3 consecutive absences reported this week"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Initial Notes</label>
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
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-sm font-medium"
                >
                  {saving ? 'Saving...' : 'Create Case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Case Status Modal */}
      {editingCase && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold">
                Update Case — {editingCase.studentName}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCase(null)}
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateCase} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Case Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as FollowUpStatus)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Parent Contacted">Parent Contacted</option>
                  <option value="Counselling Scheduled">Counselling Scheduled</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Follow-up Notes</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Intervention Outcome</label>
                <input
                  type="text"
                  value={editOutcome}
                  onChange={(e) => setEditOutcome(e.target.value)}
                  placeholder="Summary of student response or resolution..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCase(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-sm font-medium"
                >
                  {saving ? 'Updating...' : 'Save Updates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Counselling Session Modal */}
      {counsellingCase && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="w-5 h-5 text-[#7C3AED]" />
                <h3 className="font-display text-lg font-bold">
                  Counselling Session — {counsellingCase.studentName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCounsellingCase(null)}
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCounselling} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Session Date</label>
                  <input
                    type="date"
                    required
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Session Type</label>
                  <select
                    value={sessionType}
                    onChange={(e) =>
                      setSessionType(
                        e.target.value as
                          | 'Individual'
                          | 'Family Meeting'
                          | 'Academic Support'
                          | 'Home Visit'
                      )
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Individual">Individual</option>
                    <option value="Family Meeting">Family Meeting</option>
                    <option value="Academic Support">Academic Support</option>
                    <option value="Home Visit">Home Visit</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Session Observations</label>
                <textarea
                  rows={3}
                  required
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder="Key takeaways from discussion with student or guardian..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Support Action Plan</label>
                <textarea
                  rows={2}
                  required
                  value={actionPlan}
                  onChange={(e) => setActionPlan(e.target.value)}
                  placeholder="Concrete next steps (tutoring, transport pass, weekly check-in)..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Next Follow-up Date</label>
                <input
                  type="date"
                  value={nextSessionDate}
                  onChange={(e) => setNextSessionDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCounsellingCase(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-violet-700 text-white text-sm font-medium"
                >
                  {saving ? 'Saving...' : 'Save Session Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
