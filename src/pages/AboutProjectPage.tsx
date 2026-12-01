import { BookOpen, Database, GraduationCap, Layers, ShieldCheck } from 'lucide-react';
import { resolveAssetPath } from '../lib/assets.ts';

export function AboutProjectPage() {
  const entities = [
    'Users (/users/{uid})',
    'Admins (/admins/{uid})',
    'Classes (/classes/{classId})',
    'Teachers (/teachers/{teacherId})',
    'Parents (/parents/{parentId})',
    'Students (/students/{studentId})',
    'Attendance (/attendance/{attendanceId})',
    'Risk Assessments (/riskAssessments/{assessmentId})',
    'Follow-up Cases (/followUpCases/{caseId})',
    'Counselling Records (/counsellingRecords/{recordId})',
    'Notifications (/notifications/{notificationId})',
    'Parent Messages (/parentMessages/{messageId})',
  ];

  return (
    <div className="max-w-5xl space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[240px]">
          <img
            src={resolveAssetPath('/src/assets/images/login_campus_hero_1796132500772.jpg')}
            alt="BrightPath School Campus"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="lg:col-span-7 p-7 flex flex-col justify-center space-y-3">
          <div className="flex items-center gap-2 text-[#1E40AF] dark:text-blue-400 text-xs font-semibold">
            <GraduationCap className="w-4 h-4" />
            College Mini Project · Educational Continuity Platform
          </div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white">
            School Dropout Tracking and Follow-up System
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            BrightPath is a full-stack educational analytics and student support system built to
            help school administrators, teachers, counsellors, and parents collaborate early whenever
            attendance patterns suggest a risk of disengagement.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 font-display font-semibold text-base">
            <Layers className="w-4 h-4 text-[#1E40AF]" />
            Technology Stack
          </div>
          <ul className="text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
            <li>Frontend: React 19, TypeScript, Tailwind CSS v4, Recharts</li>
            <li>Backend: Node.js + Express REST API (`server.ts`)</li>
            <li>Database: Cloud Firestore with real-time `onSnapshot` listeners</li>
            <li>Authentication: Firebase Auth + Role-Based Access Control</li>
            <li>Exports: PDF (`jspdf` + `jspdf-autotable`) &amp; Excel (`xlsx`)</li>
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 font-display font-semibold text-base">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Ethical Early-Warning Safeguards
          </div>
          <ul className="text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
            <li>Transparent attendance-percentage and absence-streak thresholds</li>
            <li>Three support tiers: Low Concern, Medium Concern, High Concern</li>
            <li>Human-in-the-loop mandate: staff review required before action</li>
            <li>Strict parent data isolation enforced in Firestore security rules</li>
          </ul>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 font-display font-semibold text-base">
          <Database className="w-4 h-4 text-[#7C3AED]" />
          Firestore Database Collections (12 Entities)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-mono">
          {entities.map((item) => (
            <div
              key={item}
              className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              {item}
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 font-display font-semibold text-base">
          <BookOpen className="w-4 h-4 text-[#1E40AF]" />
          Role-Based Access Matrix
        </div>
        <div className="overflow-x-auto text-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Primary Responsibilities</th>
                <th className="py-2">Accessible Modules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="py-2.5 pr-4 font-semibold">Admin</td>
                <td className="py-2.5 pr-4">Full oversight, faculty &amp; student management, RBAC, reports</td>
                <td className="py-2.5">All 12 modules + Role Preview Switcher</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold">Teacher</td>
                <td className="py-2.5 pr-4">Daily attendance marking, alert triage, teacher follow-ups</td>
                <td className="py-2.5">Dashboard, Students, Attendance, Risk Monitor, Follow-ups, Reports</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold">Counsellor</td>
                <td className="py-2.5 pr-4">Intervention cases, counselling session logs, parent outreach</td>
                <td className="py-2.5">Dashboard, Students, Risk Monitor, Follow-ups, Reports</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold">Parent</td>
                <td className="py-2.5 pr-4">Private view of own child&apos;s attendance, updates &amp; teacher chat</td>
                <td className="py-2.5">Parent Portal, Notifications, Profile, Settings</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
