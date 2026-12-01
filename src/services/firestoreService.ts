import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  FOUNDATION_CSV_URL,
  INITIAL_FOUNDATION_PERSONNEL,
  OFFICIAL_GEOFENCES,
  SUPER_ADMIN_EMAIL,
  parseCsvPersonnel,
} from '../constants/foundationData';
import {OperationType, db, handleFirestoreError} from '../firebase';
import {
  AttendanceRecord,
  AuditLog,
  BackupSnapshot,
  GeofencePoint,
  PersonnelRecord,
  PublicDirectoryItem,
  UserAccount,
  UserRole,
  VolunteerActivity,
} from '../types';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `doc_${Date.now().toString(36)}`;
}

export async function ensureUserAccount(params: {
  uid: string;
  email: string;
  displayName: string | null;
}): Promise<UserAccount> {
  const path = `users/${params.uid}`;
  const userRef = doc(db, 'users', params.uid);
  const emailLower = params.email.trim().toLowerCase();
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as UserAccount;
      // Ensure bootstrapped Super Admin stays super_admin
      if (emailLower === SUPER_ADMIN_EMAIL && existing.role !== 'super_admin') {
        await updateDoc(userRef, {
          role: 'super_admin',
          updatedAt: serverTimestamp(),
        });
        return {...existing, role: 'super_admin'};
      }
      return existing;
    }

    const isBootstrap = emailLower === SUPER_ADMIN_EMAIL;

    let matchedPersonnel: PersonnelRecord | null = null;
    if (!isBootstrap) {
      try {
        const linkedSnap = await getDocs(
          query(collection(db, 'personnel'), where('linkedEmail', '==', emailLower), limit(1))
        );
        if (!linkedSnap.empty) {
          matchedPersonnel = linkedSnap.docs[0].data() as PersonnelRecord;
        }
      } catch {
        // Fallback safely to default employee registration if lookup is unavailable
      }
    }

    const role: UserRole = isBootstrap
      ? 'super_admin'
      : matchedPersonnel?.role || 'employee';
    const fullname = (
      isBootstrap
        ? 'นายกริชพิพัฒน์ สลับทอง'
        : matchedPersonnel?.fullname ||
          params.displayName ||
          emailLower.split('@')[0] ||
          'ผู้ใช้งาน'
    ).slice(0, 120);
    const username = (
      isBootstrap
        ? 'admin'
        : matchedPersonnel?.username ||
          (emailLower.split('@')[0] || 'user').replace(/[^a-zA-Z0-9_.-]/g, '')
    ).slice(0, 64);
    const department = (
      isBootstrap
        ? 'เจ้าหน้าที่สังคมสงเคราะห์/ธุรการ'
        : matchedPersonnel?.department || 'เจ้าหน้าที่มูลนิธิร่วมกุศลสมุทรปราการ'
    ).slice(0, 120);
    const phone = (
      isBootstrap ? '094-7810499' : matchedPersonnel?.phone || ''
    ).slice(0, 32);
    const personnelId = isBootstrap
      ? 'staff_002'
      : matchedPersonnel?.id
        ? sanitizeId(matchedPersonnel.id)
        : '';

    const payload = {
      uid: sanitizeId(params.uid),
      email: emailLower.slice(0, 160),
      fullname,
      username: username || 'user',
      role,
      department,
      phone,
      personnelId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, payload);

    await writeAuditLog({
      userId: params.uid,
      actorName: fullname,
      action: 'USER_REGISTERED',
      tableName: 'users',
      targetId: params.uid,
      details: matchedPersonnel
        ? `ลงทะเบียนบัญชีและผูกสิทธิ์ ${role} จากรหัส ${matchedPersonnel.id}`
        : `ลงทะเบียนบัญชีสิทธิ์ ${role}`,
    });

    return {
      uid: payload.uid,
      email: payload.email,
      fullname: payload.fullname,
      username: payload.username,
      role: payload.role,
      department: payload.department,
      phone: payload.phone,
      personnelId: payload.personnelId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function loadFoundationPersonnelSource(): Promise<
  Omit<PersonnelRecord, 'createdAt' | 'updatedAt'>[]
> {
  try {
    const res = await fetch(FOUNDATION_CSV_URL, {cache: 'no-cache'});
    if (res.ok) {
      const csvText = await res.text();
      const parsed = parseCsvPersonnel(csvText, {deterministicIds: true});
      if (parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to bundled constant offline or if asset fetch fails
  }
  return INITIAL_FOUNDATION_PERSONNEL;
}

export async function seedInitialFoundationData(
  actorUid: string,
  actorName: string
): Promise<{seeded: number; total: number}> {
  try {
    const existingGeoSnap = await getDocs(
      query(collection(db, 'geofences'), where('isActive', 'in', [true, false]))
    );
    const existingGeoCodes = new Set(existingGeoSnap.docs.map((d) => d.id));
    let totalSeeded = 0;

    const missingGeofences = OFFICIAL_GEOFENCES.filter(
      (g) => !existingGeoCodes.has(g.code)
    );
    if (missingGeofences.length > 0) {
      const geoBatch = writeBatch(db);
      for (const g of missingGeofences) {
        geoBatch.set(doc(db, 'geofences', g.code), {
          code: g.code,
          name: g.name,
          latitude: g.latitude,
          longitude: g.longitude,
          radiusMeters: g.radiusMeters,
          isActive: true,
          updatedAt: serverTimestamp(),
        });
        totalSeeded++;
      }
      await geoBatch.commit();
    }

    const sourcePersonnel = await loadFoundationPersonnelSource();
    const [existingStaffSnap, existingDirSnap] = await Promise.all([
      getDocs(collection(db, 'personnel')),
      getDocs(
        query(collection(db, 'directory_public'), where('status', 'in', ['active', 'inactive']))
      ),
    ]);
    const existingStaffIds = new Set(existingStaffSnap.docs.map((d) => d.id));
    const existingDirIds = new Set(existingDirSnap.docs.map((d) => d.id));

    const missingPersonnel = sourcePersonnel.filter((p) => {
      const pId = sanitizeId(p.id);
      return !existingStaffIds.has(pId) || !existingDirIds.has(pId);
    });

    if (missingPersonnel.length > 0) {
      const chunkSize = 150;
      let addedPersonnel = 0;
      for (let i = 0; i < missingPersonnel.length; i += chunkSize) {
        const chunk = missingPersonnel.slice(i, i + chunkSize);
        const staffBatch = writeBatch(db);
        for (const person of chunk) {
          const pId = sanitizeId(person.id);
          if (!existingStaffIds.has(pId)) {
            const pPayload: Record<string, unknown> = {
              id: pId,
              code: (person.code || '').slice(0, 32),
              fullname: person.fullname.slice(0, 120),
              username: person.username.slice(0, 64),
              role: person.role,
              department: person.department.slice(0, 140),
              phone: (person.phone || '').slice(0, 32),
              status: 'active',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (person.linkedEmail) {
              pPayload.linkedEmail = person.linkedEmail.trim().toLowerCase().slice(0, 160);
              if (person.linkedEmail.trim().toLowerCase() === SUPER_ADMIN_EMAIL) {
                pPayload.linkedUid = actorUid;
              }
            }
            staffBatch.set(doc(db, 'personnel', pId), pPayload);
            addedPersonnel++;
            totalSeeded++;
          }
          if (!existingDirIds.has(pId)) {
            staffBatch.set(doc(db, 'directory_public', pId), {
              id: pId,
              code: (person.code || '').slice(0, 32),
              fullname: person.fullname.slice(0, 120),
              role: person.role,
              department: person.department.slice(0, 140),
              status: 'active',
              updatedAt: serverTimestamp(),
            });
          }
        }
        await staffBatch.commit();
      }

      await writeAuditLog({
        userId: actorUid,
        actorName,
        action: 'SEED_FOUNDATION_DIRECTORY',
        tableName: 'personnel',
        targetId: `sync_${addedPersonnel}`,
        details: `ซิงค์ข้อมูลบุคลากรมูลนิธิเพิ่ม ${addedPersonnel} รายการ (ฐานข้อมูลรวม ${sourcePersonnel.length} รายการ)`,
      });
    }

    return {seeded: totalSeeded, total: sourcePersonnel.length};
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'personnel');
  }
}

export async function writeAuditLog(params: {
  userId: string;
  actorName: string;
  action: string;
  tableName: string;
  targetId?: string;
  details?: string;
}): Promise<void> {
  const logId = sanitizeId(`log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `audit_logs/${logId}`;
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      userId: sanitizeId(params.userId),
      actorName: params.actorName.slice(0, 120),
      action: params.action.slice(0, 100),
      tableName: params.tableName.slice(0, 64),
      targetId: (params.targetId || '').slice(0, 128),
      details: (params.details || '').slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Audit logging must surface structured error context if permission denied
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createAttendanceRecord(
  record: Omit<AttendanceRecord, 'createdAt'>
): Promise<void> {
  const id = sanitizeId(record.id);
  const path = `attendance/${id}`;
  try {
    const payload = {
      id,
      userId: sanitizeId(record.userId),
      personnelId: (record.personnelId || '').slice(0, 128),
      fullname: record.fullname.slice(0, 120),
      department: record.department.slice(0, 140),
      role: record.role,
      type: record.type,
      photoUrl: record.photoUrl.slice(0, 220000),
      locationCode: record.locationCode.slice(0, 64),
      locationName: record.locationName.slice(0, 120),
      latitude: Number(record.latitude),
      longitude: Number(record.longitude),
      accuracy: Math.max(0, Math.min(100000, Number(record.accuracy))),
      distanceMeters: Math.max(0, Math.min(25000000, Number(record.distanceMeters))),
      deviceName: record.deviceName.slice(0, 120),
      faceConfidence: Math.max(0, Math.min(1, Number(record.faceConfidence))),
      clientTimestamp: record.clientTimestamp.slice(0, 64),
      status: record.status,
      syncedFromOffline: Boolean(record.syncedFromOffline),
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'attendance', id), payload);
    await writeAuditLog({
      userId: record.userId,
      actorName: record.fullname,
      action: `ATTENDANCE_${record.type.toUpperCase()}`,
      tableName: 'attendance',
      targetId: id,
      details: `${record.locationCode} (${record.distanceMeters}m) · สถานะ ${record.status}${record.syncedFromOffline ? ' [Offline Sync]' : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createVolunteerActivity(
  activity: Omit<VolunteerActivity, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const id = sanitizeId(activity.id);
  const path = `volunteer_activities/${id}`;
  try {
    await setDoc(doc(db, 'volunteer_activities', id), {
      id,
      userId: sanitizeId(activity.userId),
      fullname: activity.fullname.slice(0, 120),
      title: activity.title.slice(0, 160),
      detail: activity.detail.slice(0, 2000),
      locationCode: (activity.locationCode || '').slice(0, 64),
      ...(typeof activity.latitude === 'number' ? {latitude: activity.latitude} : {}),
      ...(typeof activity.longitude === 'number' ? {longitude: activity.longitude} : {}),
      photoUrl: activity.photoUrl.slice(0, 220000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      userId: activity.userId,
      actorName: activity.fullname,
      action: 'VOLUNTEER_ACTIVITY_CREATED',
      tableName: 'volunteer_activities',
      targetId: id,
      details: activity.title.slice(0, 200),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function savePersonnelMember(
  actorUid: string,
  actorName: string,
  person: Omit<PersonnelRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const id = sanitizeId(person.id);
  const path = `personnel/${id}`;
  try {
    const cleanEmail = (person.linkedEmail || '').trim().toLowerCase().slice(0, 160);
    const cleanUsername = (person.username || '').trim().slice(0, 64) || `user_${id.slice(-4)}`;
    const cleanDepartment = person.department.trim().slice(0, 140) || 'เจ้าหน้าที่มูลนิธิ';
    const payload: Record<string, unknown> = {
      id,
      code: (person.code || '').slice(0, 32),
      fullname: person.fullname.trim().slice(0, 120),
      username: cleanUsername,
      role: person.role,
      department: cleanDepartment,
      phone: (person.phone || '').trim().slice(0, 32),
      status: person.status,
      updatedAt: serverTimestamp(),
    };
    if (person.linkedUid) {
      payload.linkedUid = person.linkedUid.slice(0, 128);
    }
    if (cleanEmail) {
      payload.linkedEmail = cleanEmail;
    } else if (!isNew) {
      payload.linkedEmail = '';
    }

    if (isNew) {
      await setDoc(doc(db, 'personnel', id), {...payload, createdAt: serverTimestamp()});
    } else {
      await updateDoc(doc(db, 'personnel', id), payload);
    }

    await setDoc(doc(db, 'directory_public', id), {
      id,
      code: (person.code || '').slice(0, 32),
      fullname: person.fullname.trim().slice(0, 120),
      role: person.role,
      department: cleanDepartment,
      status: person.status,
      updatedAt: serverTimestamp(),
    });

    // If a Google account already exists for this linkedUid or linkedEmail, sync its role/department/personnelId
    if (person.linkedUid || cleanEmail) {
      try {
        let targetUid = person.linkedUid ? sanitizeId(person.linkedUid) : '';
        if (!targetUid && cleanEmail) {
          const matchedUserSnap = await getDocs(
            query(collection(db, 'users'), where('email', '==', cleanEmail), limit(1))
          );
          if (!matchedUserSnap.empty) {
            targetUid = matchedUserSnap.docs[0].id;
          }
        }
        if (targetUid) {
          await updateDoc(doc(db, 'users', targetUid), {
            role: person.role,
            fullname: person.fullname.trim().slice(0, 120),
            department: person.department.trim().slice(0, 120),
            phone: (person.phone || '').trim().slice(0, 32),
            personnelId: id,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-fatal if user hasn't signed in yet
      }
    }

    await writeAuditLog({
      userId: actorUid,
      actorName,
      action: isNew ? 'PERSONNEL_CREATED' : 'PERSONNEL_UPDATED',
      tableName: 'personnel',
      targetId: id,
      details: `${person.fullname} (${person.role})${cleanEmail ? ` · ${cleanEmail}` : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePersonnelMember(
  actorUid: string,
  actorName: string,
  personnelId: string,
  fullname: string
): Promise<void> {
  const id = sanitizeId(personnelId);
  const path = `personnel/${id}`;
  try {
    await deleteDoc(doc(db, 'personnel', id));
    await deleteDoc(doc(db, 'directory_public', id));
    await writeAuditLog({
      userId: actorUid,
      actorName,
      action: 'PERSONNEL_DELETED',
      tableName: 'personnel',
      targetId: id,
      details: `ลบบุคลากร: ${fullname}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkImportPersonnel(
  actorUid: string,
  actorName: string,
  items: Omit<PersonnelRecord, 'createdAt' | 'updatedAt'>[]
): Promise<number> {
  try {
    const existingSnap = await getDocs(collection(db, 'personnel'));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));

    let count = 0;
    const chunkSize = 150;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const person of chunk) {
        const id = sanitizeId(person.id);
        const basePayload: Record<string, unknown> = {
          id,
          code: (person.code || '').slice(0, 32),
          fullname: person.fullname.slice(0, 120),
          username: person.username.slice(0, 64),
          role: person.role,
          department: person.department.slice(0, 140),
          phone: (person.phone || '').slice(0, 32),
          status: 'active',
          updatedAt: serverTimestamp(),
        };
        if (person.linkedEmail) {
          basePayload.linkedEmail = person.linkedEmail.trim().toLowerCase().slice(0, 160);
        }

        if (existingIds.has(id)) {
          batch.update(doc(db, 'personnel', id), basePayload);
        } else {
          batch.set(doc(db, 'personnel', id), {
            ...basePayload,
            createdAt: serverTimestamp(),
          });
        }

        batch.set(doc(db, 'directory_public', id), {
          id,
          code: (person.code || '').slice(0, 32),
          fullname: person.fullname.slice(0, 120),
          role: person.role,
          department: person.department.slice(0, 140),
          status: 'active',
          updatedAt: serverTimestamp(),
        });
        count++;
      }
      await batch.commit();
    }

    await writeAuditLog({
      userId: actorUid,
      actorName,
      action: 'CSV_BULK_IMPORT',
      tableName: 'personnel',
      targetId: 'csv_import',
      details: `นำเข้าบุคลากรจาก CSV จำนวน ${count} รายการ`,
    });
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'personnel');
  }
}

export async function updateUserRoleAdmin(
  actorUid: string,
  actorName: string,
  targetUid: string,
  role: UserRole,
  targetName: string
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      userId: actorUid,
      actorName,
      action: 'ROLE_UPDATED',
      tableName: 'users',
      targetId: targetUid,
      details: `ปรับสิทธิ์ของ ${targetName} เป็น ${role}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  fullname: string,
  department: string,
  phone: string,
  personnelId?: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullname: fullname.slice(0, 120),
      department: department.slice(0, 120),
      phone: phone.slice(0, 32),
      ...(personnelId ? {personnelId: personnelId.slice(0, 128)} : {}),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      userId: uid,
      actorName: fullname,
      action: 'PROFILE_UPDATED',
      tableName: 'users',
      targetId: uid,
      details: 'อัปเดตข้อมูลโปรไฟล์ส่วนตัว',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudBackup(params: {
  actorUid: string;
  actorName: string;
  cadence: BackupSnapshot['cadence'];
  note: string;
  personnel: PersonnelRecord[];
  geofences: GeofencePoint[];
  attendance: AttendanceRecord[];
  activities: VolunteerActivity[];
}): Promise<void> {
  const id = sanitizeId(`bkp_${Date.now().toString(36)}`);
  const path = `backups/${id}`;
  try {
    // Strip heavy base64 thumbnails if needed to remain well within 750KB limit
    const compactAttendance = params.attendance.slice(0, 200).map((a) => ({
      ...a,
      photoUrl: a.photoUrl.length > 200 ? '[WATERMARKED_IMAGE_REF]' : a.photoUrl,
    }));
    const compactActivities = params.activities.slice(0, 100).map((v) => ({
      ...v,
      photoUrl: v.photoUrl.length > 200 ? '[ACTIVITY_IMAGE_REF]' : v.photoUrl,
    }));

    const snapshotPayload = {
      exportedAt: new Date().toISOString(),
      personnel: params.personnel,
      geofences: params.geofences,
      attendance: compactAttendance,
      volunteerActivities: compactActivities,
    };

    const snapshotStr = JSON.stringify(snapshotPayload).slice(0, 740000);
    const totalCount =
      params.personnel.length +
      params.geofences.length +
      params.attendance.length +
      params.activities.length;

    await setDoc(doc(db, 'backups', id), {
      id,
      createdBy: sanitizeId(params.actorUid),
      creatorName: params.actorName.slice(0, 120),
      versionTag: `v${new Date().toISOString().slice(0, 10).replace(/-/g, '.')}-${Date.now().toString().slice(-4)}`,
      cadence: params.cadence,
      note: (params.note || 'สำรองข้อมูลระบบ Smart-Time Pro').slice(0, 240),
      recordCount: totalCount,
      snapshotData: snapshotStr,
      createdAt: serverTimestamp(),
    });

    await writeAuditLog({
      userId: params.actorUid,
      actorName: params.actorName,
      action: 'BACKUP_CREATED',
      tableName: 'backups',
      targetId: id,
      details: `สำรองข้อมูล ${totalCount} รายการ (${params.cadence})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveGeofencePoint(
  actorUid: string,
  actorName: string,
  point: GeofencePoint
): Promise<void> {
  const code = sanitizeId(point.code);
  const path = `geofences/${code}`;
  try {
    await setDoc(doc(db, 'geofences', code), {
      code,
      name: point.name.slice(0, 120),
      latitude: Number(point.latitude),
      longitude: Number(point.longitude),
      radiusMeters: Number(point.radiusMeters),
      isActive: Boolean(point.isActive),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      userId: actorUid,
      actorName,
      action: 'GEOFENCE_SAVED',
      tableName: 'geofences',
      targetId: code,
      details: `${point.name} (${point.radiusMeters}m)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Real-Time Subscriptions ---

export function subscribeAttendance(
  uid: string,
  isAdminRole: boolean,
  onData: (rows: AttendanceRecord[]) => void
) {
  const path = 'attendance';
  const q = isAdminRole
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(250))
    : query(collection(db, path), where('userId', '==', uid), limit(150));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as AttendanceRecord);
      items.sort((a, b) => (b.clientTimestamp || '').localeCompare(a.clientTimestamp || ''));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeVolunteerActivities(
  uid: string,
  isAdminRole: boolean,
  onData: (rows: VolunteerActivity[]) => void
) {
  const path = 'volunteer_activities';
  const q = isAdminRole
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(150))
    : query(collection(db, path), where('userId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as VolunteerActivity);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribePersonnel(onData: (rows: PersonnelRecord[]) => void) {
  const path = 'personnel';
  const q = query(collection(db, path), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as PersonnelRecord);
      items.sort((a, b) => a.id.localeCompare(b.id));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeDirectoryPublic(onData: (rows: PublicDirectoryItem[]) => void) {
  const path = 'directory_public';
  const q = query(collection(db, path), where('status', 'in', ['active', 'inactive']), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as PublicDirectoryItem);
      items.sort((a, b) => a.id.localeCompare(b.id));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeUsersAdmin(onData: (rows: UserAccount[]) => void) {
  const path = 'users';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as UserAccount)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeGeofences(onData: (rows: GeofencePoint[]) => void) {
  const path = 'geofences';
  const q = query(collection(db, path), where('isActive', 'in', [true, false]), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as GeofencePoint);
      onData(items.length > 0 ? items : OFFICIAL_GEOFENCES);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAuditLogs(onData: (rows: AuditLog[]) => void) {
  const path = 'audit_logs';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(120));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as AuditLog)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeBackups(onData: (rows: BackupSnapshot[]) => void) {
  const path = 'backups';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as BackupSnapshot)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}
