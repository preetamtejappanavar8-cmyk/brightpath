import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSchoolData } from '../context/DataContext.tsx';
import { makeId, removeStudent, saveStudent } from '../lib/firestoreService.ts';
import { exportTableToExcel, exportTableToPDF } from '../lib/exporters.ts';
import { EnrollmentStatus, RiskLevel, Student } from '../types.ts';
import { Avatar } from '../components/Avatar.tsx';
import { AttendanceStatusTag, EnrollmentTag, FollowUpStatusTag, RiskTag } from '../components/StatusTag.tsx';

export function StudentsPage() {
  const { firebaseUser, activeRole } = useAuth();
  const { students, classes, attendance, followUpCases } = useSchoolData();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [riskFilter, setRiskFilter] = useState('All');

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Form fields
  const [studentCode, setStudentCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [dateOfBirth, setDateOfBirth] = useState('2011-05-15');
  const [classId, setClassId] = useState('cls_9a');
  const [parentName, setParentName] = useState('');
  const [parentContact, setParentContact] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [address, setAddress] = useState('');
  const [admissionDate, setAdmissionDate] = useState('2025-06-10');
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatus>('Active');

  const uniqueGrades = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))).sort(),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q);
      const matchesClass = classFilter === 'All' || s.className === classFilter;
      const matchesSection = sectionFilter === 'All' || s.section === sectionFilter;
      const matchesRisk = riskFilter === 'All' || s.riskLevel === riskFilter;
      return matchesSearch && matchesClass && matchesSection && matchesRisk;
    });
  }, [students, search, classFilter, sectionFilter, riskFilter]);

  const openAddModal = () => {
    setEditingStudent(null);
    setStudentCode(`BP-2026-${String(students.length + 1).padStart(3, '0')}`);
    setFullName('');
    setGender('Male');
    setDateOfBirth('2011-05-15');
    setClassId(classes[0]?.id || 'cls_9a');
    setParentName('');
    setParentContact('');
    setParentEmail('');
    setAddress('');
    setAdmissionDate(new Date().toISOString().slice(0, 10));
    setEnrollmentStatus('Active');
    setFormError('');
    setShowFormModal(true);
  };

  const openEditModal = (stu: Student) => {
    setEditingStudent(stu);
    setStudentCode(stu.studentCode);
    setFullName(stu.fullName);
    setGender(stu.gender);
    setDateOfBirth(stu.dateOfBirth);
    setClassId(stu.classId);
    setParentName(stu.parentName);
    setParentContact(stu.parentContact);
    setParentEmail(stu.parentEmail || '');
    setAddress(stu.address || '');
    setAdmissionDate(stu.admissionDate);
    setEnrollmentStatus(stu.enrollmentStatus);
    setFormError('');
    setShowFormModal(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setFormError('');

    if (!studentCode.trim() || !fullName.trim() || !parentName.trim() || parentContact.trim().length < 5) {
      setFormError('Please fill in Student ID, Full Name, Parent Name, and valid Contact Number.');
      return;
    }

    const selectedClass = classes.find((c) => c.id === classId) || {
      id: classId,
      grade: 'Grade 9',
      section: 'A',
    };

    setSaving(true);
    try {
      const payload: Omit<Student, 'createdAt' | 'updatedAt'> = {
        id: editingStudent ? editingStudent.id : makeId('stu'),
        studentCode: studentCode.trim(),
        fullName: fullName.trim(),
        photoUrl: editingStudent?.photoUrl,
        gender,
        dateOfBirth,
        classId: selectedClass.id,
        className: selectedClass.grade,
        section: selectedClass.section,
        parentUid: editingStudent?.parentUid || firebaseUser.uid,
        parentName: parentName.trim(),
        parentContact: parentContact.trim(),
        parentEmail: parentEmail.trim(),
        address: address.trim(),
        admissionDate,
        enrollmentStatus,
        attendancePercentage: editingStudent?.attendancePercentage ?? 100,
        lastAttendanceDate: editingStudent?.lastAttendanceDate || admissionDate,
        consecutiveAbsences: editingStudent?.consecutiveAbsences ?? 0,
        riskLevel: (editingStudent?.riskLevel || 'Low Concern') as RiskLevel,
        assignedTeacherUid: editingStudent?.assignedTeacherUid || firebaseUser.uid,
        assignedCounsellorUid: editingStudent?.assignedCounsellorUid || firebaseUser.uid,
        createdByUid: editingStudent?.createdByUid || firebaseUser.uid,
      };
      await saveStudent(payload, Boolean(editingStudent));
      setShowFormModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save student.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await removeStudent(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleExportExcel = () => {
    exportTableToExcel(
      'brightpath_students',
      'Students',
      filteredStudents.map((s) => ({
        'Student ID': s.studentCode,
        'Full Name': s.fullName,
        Gender: s.gender,
        Class: `${s.className}-${s.section}`,
        'Parent/Guardian': s.parentName,
        Contact: s.parentContact,
        'Attendance %': s.attendancePercentage,
        'Risk Level': s.riskLevel,
        Status: s.enrollmentStatus,
        'Admission Date': s.admissionDate,
      }))
    );
  };

  const handleExportPDF = () => {
    exportTableToPDF({
      title: 'Student Directory & Attendance Continuity Roster',
      subtitle: `Filtered count: ${filteredStudents.length} students`,
      headers: ['ID', 'Student Name', 'Class', 'Guardian', 'Contact', 'Attendance %', 'Support Tier', 'Status'],
      rows: filteredStudents.map((s) => [
        s.studentCode,
        s.fullName,
        `${s.className}-${s.section}`,
        s.parentName,
        s.parentContact,
        `${s.attendancePercentage.toFixed(1)}%`,
        s.riskLevel,
        s.enrollmentStatus,
      ]),
      filename: 'brightpath_students_roster.pdf',
    });
  };

  const canModify = activeRole === 'admin' || activeRole === 'teacher';

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, ID, or parent..."
              className="w-full pl-9 pr-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by Class"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Classes</option>
            {uniqueGrades.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            aria-label="Filter by Section"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            aria-label="Filter by Concern Tier"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="All">All Concern Tiers</option>
            <option value="Low Concern">Low Concern</option>
            <option value="Medium Concern">Medium Concern</option>
            <option value="High Concern">High Concern</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#1E40AF]" />
            Export PDF
          </button>
          {canModify && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Student
            </button>
          )}
        </div>
      </section>

      {/* Students Data Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Student ID</th>
                <th className="py-3.5 px-4">Class</th>
                <th className="py-3.5 px-4">Guardian</th>
                <th className="py-3.5 px-4 text-right">Attendance</th>
                <th className="py-3.5 px-4">Support Tier</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No student records match your current search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((stu) => (
                  <tr
                    key={stu.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={stu.fullName} src={stu.photoUrl} size="sm" />
                        <div>
                          <p className="font-semibold text-[#0F172A] dark:text-white">
                            {stu.fullName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {stu.gender} · DOB {stu.dateOfBirth}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                      {stu.studentCode}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {stu.className}-{stu.section}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-sm text-[#0F172A] dark:text-slate-200">{stu.parentName}</p>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {stu.parentContact}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {stu.attendancePercentage.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4">
                      <RiskTag level={stu.riskLevel} />
                    </td>
                    <td className="py-3 px-4">
                      <EnrollmentTag status={stu.enrollmentStatus} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingStudent(stu)}
                          aria-label={`View profile for ${stu.fullName}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#1E40AF] hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canModify && (
                          <button
                            type="button"
                            onClick={() => openEditModal(stu)}
                            aria-label={`Edit ${stu.fullName}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#7C3AED] hover:bg-violet-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {activeRole === 'admin' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(stu)}
                            aria-label={`Delete ${stu.fullName}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Student Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-display text-lg font-bold">
                {editingStudent ? 'Edit Student Record' : 'Add New Student'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <p className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {formError}
              </p>
            )}

            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Student ID Code</label>
                  <input
                    type="text"
                    required
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Date of Birth</label>
                  <input
                    type="date"
                    required
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Class &amp; Section</label>
                  <select
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Enrollment Status</label>
                  <select
                    value={enrollmentStatus}
                    onChange={(e) => setEnrollmentStatus(e.target.value as EnrollmentStatus)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Active">Active</option>
                    <option value="At Risk">At Risk</option>
                    <option value="Under Follow-up">Under Follow-up</option>
                    <option value="Transferred">Transferred</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Parent / Guardian Name</label>
                  <input
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Parent Contact Number</label>
                  <input
                    type="text"
                    required
                    value={parentContact}
                    onChange={(e) => setParentContact(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Parent Email</label>
                  <input
                    type="email"
                    value={parentEmail}
                    onChange={(e) => setParentEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Admission Date</label>
                  <input
                    type="date"
                    required
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Residential Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingStudent ? 'Update Student' : 'Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Student Profile Modal */}
      {viewingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar name={viewingStudent.fullName} src={viewingStudent.photoUrl} size="xl" />
                <div>
                  <h3 className="font-display text-xl font-bold">{viewingStudent.fullName}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {viewingStudent.studentCode} · {viewingStudent.className}-{viewingStudent.section} ·{' '}
                    Admitted {viewingStudent.admissionDate}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <RiskTag level={viewingStudent.riskLevel} />
                    <EnrollmentTag status={viewingStudent.enrollmentStatus} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-y border-slate-200 dark:border-slate-800 py-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Guardian</p>
                <p className="font-medium mt-0.5">{viewingStudent.parentName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Contact</p>
                <p className="font-mono mt-0.5">{viewingStudent.parentContact}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Attendance Rate</p>
                <p className="font-mono tabular-nums font-semibold mt-0.5">
                  {viewingStudent.attendancePercentage.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Address</p>
                <p className="mt-0.5">{viewingStudent.address || 'Not recorded'}</p>
              </div>
            </div>

            <div>
              <h4 className="font-display text-sm font-semibold mb-2">
                Recent Attendance History
              </h4>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {attendance
                  .filter((a) => a.studentId === viewingStudent.id)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 8)
                  .map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-slate-50 dark:bg-slate-800/60"
                    >
                      <span className="font-mono tabular-nums">{rec.date}</span>
                      <AttendanceStatusTag status={rec.status} />
                    </div>
                  ))}
              </div>
            </div>

            <div>
              <h4 className="font-display text-sm font-semibold mb-2">Follow-up Case History</h4>
              <div className="space-y-2">
                {followUpCases.filter((f) => f.studentId === viewingStudent.id).length === 0 ? (
                  <p className="text-xs text-slate-500">No follow-up cases recorded for this student.</p>
                ) : (
                  followUpCases
                    .filter((f) => f.studentId === viewingStudent.id)
                    .map((fc) => (
                      <div
                        key={fc.id}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-semibold">{fc.reasonSummary}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Assigned: {fc.assignedToName} · Scheduled {fc.scheduledDate}
                          </p>
                        </div>
                        <FollowUpStatusTag status={fc.status} />
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-bold">Confirm Student Removal</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Remove <strong>{deleteTarget.fullName}</strong> ({deleteTarget.studentCode}) from the
              student directory? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium"
              >
                Delete Student
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
