import React, { useMemo, useState } from 'react';
import { Mail, MessageSquare, Send, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSchoolData } from '../context/DataContext.tsx';
import { makeId, replyParentMessage, sendParentMessage } from '../lib/firestoreService.ts';
import { Avatar } from '../components/Avatar.tsx';
import {
  AttendanceStatusTag,
  FollowUpStatusTag,
  RiskTag,
} from '../components/StatusTag.tsx';

export function ParentPortalPage() {
  const { firebaseUser, profile, activeRole } = useAuth();
  const { students, attendance, followUpCases, notifications, parentMessages } =
    useSchoolData();

  // For parent role, strictly scope to students matching parentUid; for staff/admin demoing Parent Portal, allow choosing child
  const linkedChildren = useMemo(() => {
    if (!firebaseUser) return [];
    const own = students.filter((s) => s.parentUid === firebaseUser.uid);
    return own.length > 0 ? own : [];
  }, [students, firebaseUser]);

  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const activeChild = useMemo(() => {
    if (linkedChildren.length === 0) return null;
    return linkedChildren.find((c) => c.id === selectedChildId) || linkedChildren[0];
  }, [linkedChildren, selectedChildId]);

  const [recipientRole, setRecipientRole] = useState<'teacher' | 'counsellor' | 'admin'>('teacher');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const childAttendance = useMemo(() => {
    if (!activeChild) return [];
    return attendance
      .filter((a) => a.studentId === activeChild.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, activeChild]);

  const childFollowUps = useMemo(() => {
    if (!activeChild) return [];
    return followUpCases.filter((f) => f.studentId === activeChild.id);
  }, [followUpCases, activeChild]);

  const childMessages = useMemo(() => {
    if (!activeChild) return parentMessages;
    return parentMessages.filter((m) => m.studentId === activeChild.id);
  }, [parentMessages, activeChild]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !activeChild || !subject.trim() || !body.trim()) return;
    setSending(true);
    setSentSuccess('');
    try {
      await sendParentMessage({
        id: makeId('msg'),
        parentUid: firebaseUser.uid,
        parentName: activeChild.parentName || profile?.fullName || 'Parent',
        studentId: activeChild.id,
        studentName: activeChild.fullName,
        recipientRole,
        subject: subject.trim(),
        body: body.trim(),
        createdByUid: firebaseUser.uid,
      });
      setSubject('');
      setBody('');
      setSentSuccess('Your message has been delivered to school staff.');
    } finally {
      setSending(false);
    }
  };

  const handleStaffReply = async (messageId: string) => {
    const text = (replyDrafts[messageId] || '').trim();
    if (!text) return;
    await replyParentMessage(messageId, text, profile?.fullName || 'School Staff');
    setReplyDrafts((prev) => ({ ...prev, [messageId]: '' }));
  };

  if (!activeChild) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
        <Shield className="w-8 h-8 text-[#1E40AF] mx-auto" />
        <h2 className="font-display text-lg font-bold">Parent Portal — No Student Linked Yet</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          For privacy protection, parent accounts only display students explicitly linked to their
          guardian UID. Contact your school administrator to link your child&apos;s student profile.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Child Summary Header */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={activeChild.fullName} src={activeChild.photoUrl} size="xl" />
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Guardian: {activeChild.parentName} · {activeChild.studentCode}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white mt-0.5">
              {activeChild.fullName}
            </h2>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {activeChild.className}-{activeChild.section}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-[#1E40AF] dark:text-blue-400">
                {activeChild.attendancePercentage.toFixed(1)}% Attendance
              </span>
              <RiskTag level={activeChild.riskLevel} />
            </div>
          </div>
        </div>

        {linkedChildren.length > 1 && (
          <div className="shrink-0">
            <label className="block text-xs text-slate-500 mb-1">Viewing Child Profile</label>
            <select
              value={activeChild.id}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {linkedChildren.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.className}-{c.section})
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Attendance History */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold">Daily Attendance History</h3>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {childAttendance.slice(0, 14).map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-xs">{rec.date}</td>
                    <td className="py-2.5 pr-4">
                      <AttendanceStatusTag status={rec.status} />
                    </td>
                    <td className="py-2.5 text-xs text-slate-500">{rec.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Follow-up Updates & Notifications */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold">
            School Follow-up Updates &amp; Notices
          </h3>
          {childFollowUps.length === 0 ? (
            <p className="text-sm text-slate-500">No active follow-up cases for this student.</p>
          ) : (
            <div className="space-y-3">
              {childFollowUps.map((fc) => (
                <div
                  key={fc.id}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {fc.assignedToName} ({fc.assignedRole})
                    </span>
                    <FollowUpStatusTag status={fc.status} />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{fc.reasonSummary}</p>
                  {fc.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded">
                      {fc.notes}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-slate-400">
                    Scheduled Date: {fc.scheduledDate}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Recent School Notifications
            </h4>
            <div className="space-y-2">
              {notifications
                .filter((n) => !n.studentId || n.studentId === activeChild.id)
                .slice(0, 3)
                .map((n) => (
                  <div key={n.id} className="text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <p className="font-semibold text-[#0F172A] dark:text-white">{n.title}</p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">{n.message}</p>
                  </div>
                ))}
            </div>
          </div>
        </section>
      </div>

      {/* Contact Teacher / School Messaging */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Mail className="w-4 h-4 text-[#1E40AF]" />
            <h3 className="font-display text-base font-semibold">Contact Teacher or Counsellor</h3>
          </div>
          {sentSuccess && (
            <p className="mb-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs">
              {sentSuccess}
            </p>
          )}
          <form onSubmit={handleSendMessage} className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">Recipient</label>
              <select
                value={recipientRole}
                onChange={(e) =>
                  setRecipientRole(e.target.value as 'teacher' | 'counsellor' | 'admin')
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="teacher">Homeroom Teacher</option>
                <option value="counsellor">School Counsellor</option>
                <option value="admin">School Administration</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Absence explanation or meeting request"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a message to the school support team..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-xs font-medium cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#7C3AED]" />
            <h3 className="font-display text-base font-semibold">School Message Thread</h3>
          </div>
          <div className="space-y-4">
            {childMessages.map((msg) => (
              <div
                key={msg.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{msg.subject}</p>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      msg.status === 'Replied'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {msg.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  From {msg.parentName} to <span className="capitalize">{msg.recipientRole}</span>
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-200">{msg.body}</p>

                {msg.replyText ? (
                  <div className="p-3 rounded-lg bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200">
                    <strong>{msg.repliedByName || 'Staff'} replied:</strong> {msg.replyText}
                  </div>
                ) : (
                  activeRole !== 'parent' && (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={replyDrafts[msg.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                        }
                        placeholder="Write official school reply..."
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => handleStaffReply(msg.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#1E40AF] text-white text-xs font-medium cursor-pointer"
                      >
                        Reply
                      </button>
                    </div>
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
