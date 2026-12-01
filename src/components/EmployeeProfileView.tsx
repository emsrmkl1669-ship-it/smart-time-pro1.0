import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  CloudUpload,
  RefreshCw,
  Save,
  User,
} from 'lucide-react';
import {roleLabelThai} from '../constants/foundationData';
import {updateOwnProfile} from '../services/firestoreService';
import {
  AttendanceRecord,
  PendingOfflineActivity,
  PendingOfflineAttendance,
  UserAccount,
  UserRole,
} from '../types';

interface EmployeeProfileViewProps {
  user: UserAccount;
  effectiveRole: UserRole;
  myAttendance: AttendanceRecord[];
  pendingAttendance: PendingOfflineAttendance[];
  pendingActivities: PendingOfflineActivity[];
  isOnline: boolean;
  syncing: boolean;
  onSyncNow: () => void;
  onProfileUpdated: (updated: Partial<UserAccount>) => void;
}

export const EmployeeProfileView: React.FC<EmployeeProfileViewProps> = ({
  user,
  effectiveRole,
  myAttendance,
  pendingAttendance,
  pendingActivities,
  isOnline,
  syncing,
  onSyncNow,
  onProfileUpdated,
}) => {
  const [fullname, setFullname] = useState(user.fullname);
  const [department, setDepartment] = useState(user.department);
  const [phone, setPhone] = useState(user.phone || '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const personalStats = useMemo(() => {
    const checkins = myAttendance.filter((a) => a.type === 'checkin');
    const onTime = checkins.filter((a) => a.status === 'on_time').length;
    const late = checkins.filter((a) => a.status === 'late').length;
    const checkouts = myAttendance.filter((a) => a.type === 'checkout').length;
    const onTimeRate =
      checkins.length > 0 ? Math.round((onTime / checkins.length) * 100) : 100;
    return {
      totalCheckins: checkins.length,
      onTime,
      late,
      checkouts,
      onTimeRate,
    };
  }, [myAttendance]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullname.trim() || !department.trim()) return;
    setSaving(true);
    setNotice('');
    try {
      await updateOwnProfile(
        user.uid,
        fullname.trim(),
        department.trim(),
        phone.trim(),
        user.personnelId
      );
      onProfileUpdated({
        fullname: fullname.trim(),
        department: department.trim(),
        phone: phone.trim(),
      });
      setNotice('อัปเดตข้อมูลโปรไฟล์ส่วนตัวเรียบร้อย');
    } finally {
      setSaving(false);
    }
  };

  const totalPending = pendingAttendance.length + pendingActivities.length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          ประวัติการลงเวลา สถิติส่วนตัว และโปรไฟล์
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          แสดงเฉพาะข้อมูลการลงเวลาของ {user.fullname} · สิทธิ์: {roleLabelThai(effectiveRole)}
        </p>
      </div>

      {/* Personal Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">เข้างานทั้งหมด</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F4C81]">
            {personalStats.totalCheckins}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">ตรงเวลา</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00C853]">
            {personalStats.onTimeRate}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">มาสาย</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#FF6D00]">
            {personalStats.late}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">ออกงานสะสม</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1E88E5]">
            {personalStats.checkouts}
          </p>
        </div>
      </div>

      {/* Offline Pending Sync Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <CloudUpload className="w-4 h-4 text-[#0F4C81]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                คิวรอซิงค์ออฟไลน์ (Offline Pending Sync)
              </h3>
              <p className="text-xs text-slate-500">
                {totalPending > 0
                  ? `มีรายการรอซิงค์ ${totalPending} รายการ · ระบบจะอัปโหลดอัตโนมัติเมื่อออนไลน์`
                  : 'ข้อมูลทั้งหมดซิงค์ขึ้น Cloud เรียบร้อยแล้ว'}
              </p>
            </div>
          </div>

          {totalPending > 0 && (
            <button
              type="button"
              disabled={!isOnline || syncing}
              onClick={onSyncNow}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C3E6B] disabled:opacity-50 min-h-[38px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'กำลังซิงค์...' : 'ซิงค์ขึ้น Cloud ทันที'}</span>
            </button>
          )}
        </div>

        {totalPending > 0 && (
          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 text-xs">
            {pendingAttendance.map((p) => (
              <div key={p.localId} className="py-2 flex items-center justify-between">
                <span>
                  ลงเวลา ({p.record.type}) · {p.record.locationName}
                </span>
                <span className="font-mono text-[#FF6D00] font-semibold">
                  Pending Sync
                </span>
              </div>
            ))}
            {pendingActivities.map((a) => (
              <div key={a.localId} className="py-2 flex items-center justify-between">
                <span>กิจกรรม: {a.activity.title}</span>
                <span className="font-mono text-[#FF6D00] font-semibold">
                  Pending Sync
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Split: Edit Profile + Personal History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <User className="w-4 h-4 text-[#0F4C81]" />
            <span>แก้ไขข้อมูลโปรไฟล์ส่วนตัว</span>
          </div>

          {notice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-[#00C853]" />
              <span>{notice}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ชื่อ-นามสกุล
            </label>
            <input
              type="text"
              required
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              แผนก / ชุดปฏิบัติการ
            </label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              เบอร์โทรศัพท์
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">
              อีเมล Google ที่ผูกบัญชี
            </label>
            <input
              type="text"
              disabled
              value={user.email}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C81] py-3 px-4 text-sm font-semibold text-white hover:bg-[#0C3E6B] min-h-[44px]"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Clock className="w-4 h-4 text-[#0F4C81]" />
            <span>ประวัติการลงเวลาของคุณ ({myAttendance.length} รายการ)</span>
          </div>

          {myAttendance.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              ยังไม่มีประวัติการลงเวลา
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
              {myAttendance.map((r) => (
                <div
                  key={r.id}
                  className="py-3 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {r.photoUrl && (
                      <img
                        src={r.photoUrl}
                        alt={r.locationName}
                        className="h-12 w-16 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {r.type === 'checkin' ? 'เข้างาน' : 'ออกงาน'} · {r.locationName}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {new Date(r.clientTimestamp).toLocaleString('th-TH')} · ห่าง {r.distanceMeters} ม.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-semibold shrink-0 ${
                      r.status === 'on_time'
                        ? 'text-[#00C853]'
                        : r.status === 'checkout'
                          ? 'text-[#1E88E5]'
                          : 'text-[#FF6D00]'
                    }`}
                  >
                    {r.status === 'on_time'
                      ? 'ตรงเวลา'
                      : r.status === 'late'
                        ? 'มาสาย'
                        : r.status === 'checkout'
                          ? 'ออกงาน'
                          : 'ผิดพิกัด'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
