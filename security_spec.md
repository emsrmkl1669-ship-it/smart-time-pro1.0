# Security Specification — Smart-Time Pro (Phase 0 TDD)

## 1. Data Invariants

1. **Identity Integrity**: Every user-owned document (`attendance`, `volunteer_activities`, `audit_logs`) MUST carry `userId == request.auth.uid` on creation, and `userId` is immutable after creation.
2. **Email Verification Gate**: All authenticated reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero Self-Assigned Privilege Escalation**: On `users/{userId}` creation by a non-admin, `role` may only be `'employee'` or `'volunteer'`. Users cannot update their own `role`. Only verified `admin` or `super_admin` (including bootstrapped Super Admin `emsrmkl1669@gmail.com`) may grant or modify roles.
4. **PII Isolation**: `users/{userId}` and `personnel/{personnelId}` contain PII (`email`, `phone`) and are readable ONLY by the owner (`userId == request.auth.uid` / `linkedUid == request.auth.uid`) or verified Admins. Non-PII roster lookup uses `directory_public/{personnelId}`.
5. **Secure List Queries**: `attendance` and `volunteer_activities` list rules enforce `isAdmin() || resource.data.userId == request.auth.uid` at the rule level (zero client-delegated filtering).
6. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and cannot be modified on update. `audit_logs` are append-only (no update or delete).
7. **Volumetric & Type Bounds**: Every string field enforces `.size() <= maxLength` matching `firebase-blueprint.json`, and all document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Unverified Email Spoof**: Request with `email: "emsrmkl1669@gmail.com"` and `email_verified: false` writing to `/personnel/p1`.
2. **Self-Promotion to Super Admin**: Normal employee creating `/users/{uid}` with `role: "super_admin"`.
3. **Profile Role Escalation Update**: Normal employee updating `/users/{uid}` with `affectedKeys: ["role"]` set to `"admin"`.
4. **Shadow Ghost Field Injection**: Creating `/attendance/{id}` with all required fields plus `isAdminOverride: true`.
5. **Identity Spoofing on Check-in**: Employee A creating `/attendance/{id}` with `userId: "employee_B"`.
6. **Blanket Personnel PII Scraping**: Normal employee listing `/personnel` containing phone numbers of all 57 staff.
7. **Cross-User Attendance Query**: Employee A querying `/attendance` without `where("userId", "==", uid)` to read Employee B's photos and GPS.
8. **Backdated Timestamp Forgery**: Creating `/attendance/{id}` with a client-forged `createdAt` instead of `request.time`.
9. **Audit Log Tampering / Deletion**: Admin or employee attempting `update` or `delete` on `/audit_logs/{logId}`.
10. **ID Poisoning (Resource Exhaustion)**: Creating `/attendance/{2000_char_invalid_id}` or path with spaces/slashes.
11. **Oversized Payload / Denial of Wallet**: Creating `/attendance/{id}` with a 1MB `photoUrl` string exceeding `220000` bytes.
12. **Unauthorized Backup Restore / Access**: Regular `admin` or `employee` reading or creating `/backups/{backupId}` (restricted strictly to `super_admin`).
