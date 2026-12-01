export type UserRole = 'super_admin' | 'admin' | 'employee' | 'volunteer';

export type AttendanceType = 'checkin' | 'checkout';

export type AttendanceStatus = 'on_time' | 'late' | 'checkout' | 'out_of_range';

export interface UserAccount {
  uid: string;
  email: string;
  fullname: string;
  username: string;
  role: UserRole;
  department: string;
  phone?: string;
  personnelId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PersonnelRecord {
  id: string;
  code?: string;
  fullname: string;
  username: string;
  role: UserRole;
  department: string;
  phone?: string;
  linkedUid?: string;
  linkedEmail?: string;
  status: 'active' | 'inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicDirectoryItem {
  id: string;
  code?: string;
  fullname: string;
  role: UserRole;
  department: string;
  status: 'active' | 'inactive';
  updatedAt?: unknown;
}

export interface GeofencePoint {
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  personnelId?: string;
  fullname: string;
  department: string;
  role: UserRole;
  type: AttendanceType;
  photoUrl: string;
  locationCode: string;
  locationName: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  distanceMeters: number;
  deviceName: string;
  faceConfidence: number;
  clientTimestamp: string;
  status: AttendanceStatus;
  syncedFromOffline: boolean;
  createdAt?: unknown;
}

export interface PendingOfflineAttendance {
  localId: string;
  record: Omit<AttendanceRecord, 'createdAt'>;
  queuedAt: string;
  syncStatus: 'pending' | 'syncing' | 'failed';
  errorMessage?: string;
}

export interface VolunteerActivity {
  id: string;
  userId: string;
  fullname: string;
  title: string;
  detail: string;
  locationCode?: string;
  latitude?: number;
  longitude?: number;
  photoUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PendingOfflineActivity {
  localId: string;
  activity: Omit<VolunteerActivity, 'createdAt' | 'updatedAt'>;
  queuedAt: string;
  syncStatus: 'pending' | 'syncing' | 'failed';
}

export interface AuditLog {
  id: string;
  userId: string;
  actorName: string;
  action: string;
  tableName: string;
  targetId?: string;
  details?: string;
  createdAt?: unknown;
}

export interface BackupSnapshot {
  id: string;
  createdBy: string;
  creatorName: string;
  versionTag: string;
  cadence: 'realtime' | 'daily' | 'weekly' | 'monthly' | 'manual';
  note?: string;
  recordCount: number;
  snapshotData: string;
  createdAt?: unknown;
}

export interface FaceDetectionResult {
  detected: boolean;
  confidence: number;
  reason: string;
  detectorEngine: 'mediapipe' | 'browser-native' | 'canvas-cv';
}

export interface GeofenceEvaluation {
  nearest: GeofencePoint;
  distanceMeters: number;
  isWithinRadius: boolean;
  allDistances: Array<{point: GeofencePoint; distanceMeters: number}>;
}
