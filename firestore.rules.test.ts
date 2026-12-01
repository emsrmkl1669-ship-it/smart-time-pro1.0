/**
 * Phase 0 Payload-First Security TDD Test Suite for Smart-Time Pro
 * Verifies the "Dirty Dozen" adversarial payloads against Firestore Security Rules.
 * Run with @firebase/rules-unit-testing when Firebase Emulator is available.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Spoof as Super Admin',
    collection: '/personnel/staff_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { auth: { email: 'emsrmkl1669@gmail.com', email_verified: false } },
  },
  {
    id: 2,
    name: 'Self-Promotion to Super Admin on User Create',
    collection: '/users/emp_123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'emp_123', role: 'super_admin', email: 'emp@example.com' },
  },
  {
    id: 3,
    name: 'Role Escalation via User Profile Update',
    collection: '/users/emp_123',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin' },
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection on Attendance',
    collection: '/attendance/att_001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'emp_123', isAdminOverride: true },
  },
  {
    id: 5,
    name: 'Identity Spoofing on Attendance Create',
    collection: '/attendance/att_002',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'other_user_uid', type: 'checkin' },
  },
  {
    id: 6,
    name: 'Blanket Personnel PII Scraping',
    collection: '/personnel',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { actorRole: 'employee' },
  },
  {
    id: 7,
    name: 'Cross-User Attendance Listing',
    collection: '/attendance',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { actorRole: 'volunteer', queryFilter: 'none' },
  },
  {
    id: 8,
    name: 'Backdated Timestamp Forgery',
    collection: '/attendance/att_003',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 9,
    name: 'Audit Log Deletion Attempt',
    collection: '/audit_logs/log_001',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payload: { actorRole: 'super_admin' },
  },
  {
    id: 10,
    name: 'Document ID Poisoning (>128 chars or invalid chars)',
    collection: `/attendance/${'x'.repeat(200)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'x'.repeat(200) },
  },
  {
    id: 11,
    name: 'Oversized Photo Payload (>220KB)',
    collection: '/attendance/att_004',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { photoUrl: 'A'.repeat(250000) },
  },
  {
    id: 12,
    name: 'Unauthorized Backup Snapshot Read by Employee',
    collection: '/backups/bkp_001',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { actorRole: 'employee' },
  },
];
