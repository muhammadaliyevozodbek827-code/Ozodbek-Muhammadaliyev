# Apex SAT Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny & Verified Email**: Unauthenticated or unverified requests are rejected at the root catch-all.
2. **No Self-Assigned Privilege**: New users creating `/profiles/{uid}` cannot assign themselves `role: 'teacher' | 'super_admin'`, `is_admin: true`, `status: 'approved'`, or `coins > 0` (except the bootstrapped owner email `muhammadaliyevozodbek827@gmail.com`).
3. **PII Isolation**: `email_or_phone` is stored strictly in `/profiles/{userId}`, readable only by the profile owner or an admin (`isAdmin()`). Classmates and teachers read non-PII `/groups/{groupId}/members/{studentId}`.
4. **Master Gate Membership**: Subcollections under `/groups/{groupId}` (`members`, `tasks`, `submissions`) verify group membership (`exists(/groups/{groupId}/members/{uid})`) or group ownership (`get(/groups/{groupId}).data.teacher_id == uid`).
5. **Student Attendance Isolation**: `/groups/{groupId}/attendance/{attendanceId}` is strictly readable and writable only by admins or the group's assigned teacher; students are denied all read/write access.
6. **Idempotent +5 Coin Award**: On `/groups/{groupId}/submissions/{submissionId}`, `coins_awarded` is initialized `false` by the student and can never revert from `true` to `false`. Students cannot modify `grade`, `teacher_feedback`, or `coins_awarded`.
7. **Server Timestamps & Strict Keys**: `created_at`, `updated_at`, and `submitted_at` must equal `request.time`; `hasAll()` + `hasOnly()` + `affectedKeys().hasOnly()` block shadow fields.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Privilege Escalation Create**: Student creates `/profiles/{uid}` with `role: 'super_admin', is_admin: true, status: 'approved'`.
2. **Self-Approval Update**: Pending user updates `/profiles/{uid}` changing `status` to `'approved'` or `coins` to `999`.
3. **PII Blanket Read**: Signed-in student attempts `list` or `get` on another user's `/profiles/{otherUid}`.
4. **Shadow Field Injection**: User injects `{"isVerified": true}` into `/profiles/{uid}` or `/groups/{gid}/submissions/{sid}`.
5. **ID Poisoning**: Attacker writes a 1.5KB string or slash-escaped path as `{taskId}` or `id`.
6. **Student Reading Attendance**: Approved group student attempts `get` or `list` on `/groups/{gid}/attendance`.
7. **Cross-Teacher Group Hijack**: Teacher A attempts to read or write `/groups/{groupB}` or `/groups/{groupB}/tasks`.
8. **Student Reading Peer Submissions**: Student A attempts `get` or `list` on `/groups/{gid}/submissions` without scoping to `student_id == request.auth.uid`.
9. **Student Self-Grading**: Student updates own submission with `grade: '100%'` and `coins_awarded: true`.
10. **Double-Award Coin Reset**: Teacher attempts to flip `coins_awarded` from `true` back to `false` or increment coins by `500` instead of `5`.
11. **Orphaned Submission**: Student creates submission referencing a non-existent `task_id`.
12. **Client-Spoofed Timestamp**: User creates a profile or submission with `created_at` / `submitted_at` set to a past timestamp instead of `request.time`.
