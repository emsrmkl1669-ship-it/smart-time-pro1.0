import React, {useState} from 'react';
import {
  Archive,
  Download,
  History,
  MapPin,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  createCloudBackup,
  saveGeofencePoint,
} from '../services/firestoreService';
import {
  AttendanceRecord,
  AuditLog,
  BackupSnapshot,
  GeofencePoint,
  PersonnelRecord,
  UserAccount,
  VolunteerActivity,
} from '../types';

interface AuditAndBackupViewProps {
  currentUser: UserAccount;
  isSuperAdmin: boolean;
  auditLogs: AuditLog[];
  backups: BackupSnapshot[];
  geofences: GeofencePoint[];
  personnel: PersonnelRecord[];
  attendance: AttendanceRecord[];
  activities: VolunteerActivity[];
}

export const AuditAndBackupView: React.FC<AuditAndBackupViewProps> = ({
  currentUser,
  isSuperAdmin,
  auditLogs,
  backups,
  geofences,
  personnel,
  attendance,
  activities,
}) => {
  const [cadence, setCadence] = useState<BackupSnapshot['cadence']>('daily');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const handleCreateBackup = async () => {
    if (!isSuperAdmin) return;
    setBusy(true);
    setNotice('');
    try {
      await createCloudBackup({
        actorUid: currentUser.uid,
        actorName: currentUser.fullname,
        cadence,
        note: note || `สำรองข้อมูลแบบ ${cadence}`,
        personnel,
        geofences,
        attendance,
        activities,
      });
      setNote('');
      setNotice('สร้างจุดสำรองข้อมูล (Cloud Backup Snapshot) สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadJson = (bkp: BackupSnapshot) => {
    const blob = new Blob([bkp.snapshotData], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartTimePro_Backup_${bkp.versionTag}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleRadiusUpdate = async (g: GeofencePoint, radiusMeters: number) => {
    setBusy(true);
    setNotice('');
    try {
      await saveGeofencePoint(currentUser.uid, currentUser.fullname, {
        ...g,
        radiusMeters,
      });
      setNotice(`อัปเดตรัศมีจุด ${g.name} เป็น ${radiusMeters} เมตรเรียบร้อย`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          บันทึกตรวจสอบ (Audit Log) · พิกัด Geofence · สำรองข้อมูลระบบ
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          ติดตามความเปลี่ยนแปลงทุกการกระทำในระบบ และจัดการ Cloud Backup สำหรับ Super Admin
        </p>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {/* Geofence Settings */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <MapPin className="w-4 h-4 text-[#0F4C81]" />
          <span>จุดลงเวลาปฏิบัติงานทางการ (Geofence Checkpoints)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {geofences.map((g) => (
            <div
              key={g.code}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900">{g.name}</span>
                <span className="font-mono text-[11px] text-[#0F4C81] font-semibold">
                  {g.code}
                </span>
              </div>
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                {g.latitude.toFixed(7)}, {g.longitude.toFixed(7)}
              </p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-600">
                  รัศมี: <strong className="font-mono">{g.radiusMeters}</strong> ม.
                </span>
                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRadiusUpdate(g, 200)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E88E5] hover:underline"
                  >
                    <Save className="w-3 h-3" />
                    <span>ตั้งค่ามาตรฐาน 200 ม.</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Super Admin Backup & Version Control */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-[#0F4C81]" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                ระบบสำรองข้อมูลและควบคุมเวอร์ชัน (Backup & Version Control)
              </h3>
              <p className="text-xs text-slate-500">
                สงวนสิทธิ์เฉพาะ Super Admin (นายกริชพิพัฒน์ สลับทอง)
              </p>
            </div>
          </div>

          {!isSuperAdmin && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF6D00]">
              <ShieldCheck className="w-4 h-4" />
              <span>ต้องใช้สิทธิ์ Super Admin เพื่อสร้าง/ดาวน์โหลด Backup</span>
            </span>
          )}
        </div>

        {isSuperAdmin && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รอบการสำรองข้อมูล
                </label>
                <select
                  value={cadence}
                  onChange={(e) =>
                    setCadence(e.target.value as BackupSnapshot['cadence'])
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="realtime">Real-Time Snapshot</option>
                  <option value="daily">Daily Backup</option>
                  <option value="weekly">Weekly Backup</option>
                  <option value="monthly">Monthly Backup</option>
                  <option value="manual">Manual Backup</option>
                </select>
              </div>
              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  หมายเหตุเวอร์ชัน
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น สำรองข้อมูลประจำวันก่อนปรับโครงสร้างแผนก"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateBackup}
                  className="w-full rounded-xl bg-[#0F4C81] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0C3E6B] min-h-[42px]"
                >
                  {busy ? 'กำลังสำรอง...' : 'สำรองข้อมูลทันที'}
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
              {backups.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  ยังไม่มีประวัติการสร้าง Backup Snapshot
                </p>
              ) : (
                backups.map((b) => (
                  <div
                    key={b.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-semibold text-slate-900">
                        <span className="font-mono text-[#0F4C81]">{b.versionTag}</span>
                        <span>·</span>
                        <span className="uppercase text-slate-600">{b.cadence}</span>
                      </div>
                      <p className="text-slate-500 mt-0.5">
                        {b.note} · {b.recordCount} รายการ · โดย {b.creatorName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadJson(b)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 self-start sm:self-auto"
                    >
                      <Download className="w-3.5 h-3.5 text-[#1E88E5]" />
                      <span>ดาวน์โหลด JSON</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* Immutable Audit Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <History className="w-4 h-4 text-[#0F4C81]" />
          <span>บันทึกการตรวจสอบระบบ (Immutable Audit Log)</span>
        </div>

        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 sticky top-0 bg-white">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">ผู้ดำเนินการ</th>
                <th className="py-2.5 pr-4 font-semibold">การกระทำ</th>
                <th className="py-2.5 pr-4 font-semibold">ตารางข้อมูล</th>
                <th className="py-2.5 font-semibold">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    ยังไม่มีรายการ Audit Log
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                      {log.actorName}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#0F4C81] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600 whitespace-nowrap">
                      {log.tableName}
                    </td>
                    <td className="py-2.5 text-slate-600">{log.details || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
