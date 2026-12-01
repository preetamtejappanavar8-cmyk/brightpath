# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Unverified Users Rejected**: Only signed-in users with `request.auth.token.email_verified == true` may read or write application data.
2. **Self-Assigned Privilege Escalation Blocked**: Non-admin users creating their `/users/{userId}` document may only create their own `userId == request.auth.uid` with `role == 'parent'` and `status == 'active'` (or `'pending'`), and may never modify `role` or `uid` on update.
3. **Immutable Ownership & Temporal Integrity**: `createdByUid` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
4. **Parent Data Isolation**: Parents may only `get` or `list` student records, attendance records, risk assessments, follow-up cases, and messages where `resource.data.parentUid == request.auth.uid`.
5. **Path ID & Payload Bounds**: Every document ID must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string field has an explicit `.size()` ceiling.
6. **Follow-up Terminal State Lock**: Once a `FollowUpCase` reaches `status == 'Resolved'`, non-admin users cannot re-open or overwrite the resolved outcome.
7. **Counselling Relational Integrity**: A `CounsellingRecord` cannot be created unless its parent `caseId` exists in `/followUpCases/{caseId}` and its `studentId` exists in `/students/{studentId}`.
8. **No Shadow Fields**: Every `create` verifies both `hasAll(required)` and `hasOnly(allowed)`, and every `update` constrains `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Student Read**: `get(/students/stu_1)` with `auth = null` -> DENIED.
2. **Unverified Email Admin Spoof**: `get(/students/stu_1)` with `auth.token.email = 'preetamtejappanavar4@gmail.com'`, `email_verified = false` -> DENIED.
3. **Self-Assigned Admin Registration**: `set(/users/uid_x, { uid: 'uid_x', role: 'admin', ... })` by non-admin `uid_x` -> DENIED.
4. **Role Escalation Update**: `update(/users/uid_x, { role: 'teacher' })` by `uid_x` -> DENIED.
5. **Shadow Field Injection on Student**: `set(/students/stu_new, { ..., isAdminOverride: true })` -> DENIED.
6. **ID Poisoning (>128 chars)**: `set(/students/${'a'.repeat(200)}, { ... })` -> DENIED.
7. **Parent Cross-Student Read**: Parent `uid_p1` attempting `get(/students/stu_other)` where `parentUid != 'uid_p1'` -> DENIED.
8. **Client-Spoofed Timestamp**: `set(/attendance/att_1, { ..., createdAt: '2020-01-01T00:00:00Z' })` (not `request.time`) -> DENIED.
9. **Immutable Owner Tampering**: `update(/followUpCases/case_1, { createdByUid: 'attacker' })` -> DENIED.
10. **Orphan Counselling Record**: `set(/counsellingRecords/cr_1, { caseId: 'non_existent_case', ... })` -> DENIED.
11. **Resolved Case Re-Mutation by Non-Admin**: `update(/followUpCases/case_resolved, { status: 'Pending', updatedAt: request.time })` by teacher -> DENIED.
12. **Blanket Query Scraping**: Parent `uid_p1` executing `list(/students)` without `where('parentUid', '==', 'uid_p1')` -> DENIED.
