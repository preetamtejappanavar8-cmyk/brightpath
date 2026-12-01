import { useMemo, useState } from 'react';
import { Bell, CheckCheck, CheckCircle2, MailOpen } from 'lucide-react';
import { useSchoolData } from '../context/DataContext.tsx';
import { markAllNotificationsRead, markNotificationRead } from '../lib/firestoreService.ts';
import { AppPage } from '../types.ts';

export function NotificationsPage({
  onNavigate,
}: {
  onNavigate: (page: AppPage) => void;
}) {
  const { notifications } = useSchoolData();
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread'>('all');
  const [typeFilter, setTypeFilter] = useState('All');

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      const matchRead = statusFilter === 'all' || !n.isRead;
      const matchType = typeFilter === 'All' || n.type === typeFilter;
      return matchRead && matchType;
    });
  }, [notifications, statusFilter, typeFilter]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('unread')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                statusFilter === 'unread'
                  ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Alert Types</option>
            <option value="Repeated Absence">Repeated Absence</option>
            <option value="Attendance Concern">Attendance Concern</option>
            <option value="Follow-up Reminder">Follow-up Reminder</option>
            <option value="Parent Communication">Parent Communication</option>
            <option value="Counselling Pending">Counselling Pending</option>
          </select>
        </div>

        <button
          type="button"
          disabled={unreadCount === 0}
          onClick={() => markAllNotificationsRead(notifications)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-xs font-medium disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          <CheckCheck className="w-4 h-4" />
          Mark All Read
        </button>
      </section>

      <section className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
            No notifications match your selected filter.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                n.isRead
                  ? 'border-slate-200 dark:border-slate-800 opacity-85'
                  : 'border-blue-300 dark:border-blue-800'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    n.isRead
                      ? 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      : 'bg-blue-50 text-[#1E40AF] dark:bg-blue-950 dark:text-blue-300'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-[#7C3AED] dark:text-violet-400">{n.type}</span>
                    <span>·</span>
                    <span className="capitalize">Audience: {n.recipientRole}</span>
                    {!n.isRead && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-[#1E40AF] dark:text-blue-400">Unread</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display font-semibold text-sm text-[#0F172A] dark:text-white mt-0.5">
                    {n.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.actionPage && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!n.isRead) await markNotificationRead(n.id, true);
                      onNavigate(n.actionPage as AppPage);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Open Module
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id, !n.isRead)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {n.isRead ? (
                    <>
                      <MailOpen className="w-3.5 h-3.5" />
                      Mark Unread
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Mark Read
                    </>
                  )}
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
