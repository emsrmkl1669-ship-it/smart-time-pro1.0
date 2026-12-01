import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  AttendanceRecord,
  PersonnelRecord,
  VolunteerActivity,
} from '../types';

interface AdminDashboardViewProps {
  personnel: PersonnelRecord[];
  attendance: AttendanceRecord[];
  activities: VolunteerActivity[];
  onNavigateTab: (tab: string) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  personnel,
  attendance,
  activities,
  onNavigateTab,
}) => {
  const [selectedPhoto, setSelectedPhoto] = useState<AttendanceRecord | null>(null);
  const [showUncheckedModal, setShowUncheckedModal] = useState(false);

  const todayKey = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();

  const stats = useMemo(() => {
    const activePersonnel = personnel.filter((p) => p.status === 'active');
    const employees = activePersonnel.filter(
      (p) => p.role === 'employee' || p.role === 'admin' || p.role === 'super_admin'
    );
    const volunteers = activePersonnel.filter((p) => p.role === 'volunteer');

    const todayCheckins = attendance.filter(
      (a) =>
        a.type === 'checkin' &&
        a.status !== 'out_of_range' &&
        (a.clientTimestamp || '').startsWith(todayKey)
    );

    const checkedInNames = new Set(todayCheckins.map((a) => a.fullname));
    const checkedInTodayCount = checkedInNames.size;
    const uncheckedList = activePersonnel.filter((p) => !checkedInNames.has(p.fullname));

    const outOfRangeAlerts = attendance.filter((a) => a.status === 'out_of_range');

    const yearRecords = attendance.filter((a) =>
      (a.clientTimestamp || '').startsWith(String(currentYear))
    );
    const onTimeCount = yearRecords.filter((a) => a.status === 'on_time').length;
    const lateCount = yearRecords.filter((a) => a.status === 'late').length;
    const totalCheckinsYear = yearRecords.filter((a) => a.type === 'checkin').length;
    const onTimePct =
      totalCheckinsYear > 0 ? Math.round((onTimeCount / totalCheckinsYear) * 100) : 100;

    // Monthly counts (12 months of current year)
    const monthLabels = [
      'ม.ค.',
      'ก.พ.',
      'มี.ค.',
      'เม.ย.',
      'พ.ค.',
      'มิ.ย.',
      'ก.ค.',
      'ส.ค.',
      'ก.ย.',
      'ต.ค.',
      'พ.ย.',
      'ธ.ค.',
    ];
    const monthlyCounts = monthLabels.map((label, idx) => {
      const prefix = `${currentYear}-${String(idx + 1).padStart(2, '0')}`;
      const rows = attendance.filter((a) => (a.clientTimestamp || '').startsWith(prefix));
      return {
        label,
        onTime: rows.filter((r) => r.status === 'on_time').length,
        late: rows.filter((r) => r.status === 'late').length,
        total: rows.length,
      };
    });

    return {
      employeeCount: employees.length,
      volunteerCount: volunteers.length,
      checkedInTodayCount,
      uncheckedCount: uncheckedList.length,
      uncheckedList,
      outOfRangeAlerts,
      yearTotal: yearRecords.length,
      onTimeCount,
      lateCount,
      onTimePct,
      monthlyCounts,
    };
  }, [personnel, attendance, todayKey, currentYear]);

  const maxMonthly = Math.max(1, ...stats.monthlyCounts.map((m) => m.total));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            ภาพรวมการปฏิบัติงาน (Admin Dashboard)
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            ข้อมูลประจำวันที่ {new Date().toLocaleDateString('th-TH', {dateStyle: 'long'})} · มูลนิธิร่วมกุศลสมุทรปราการ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('map')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0F4C81] hover:text-[#0F4C81] min-h-[40px]"
          >
            <MapPin className="w-4 h-4 text-[#1E88E5]" />
            <span>เปิดแผนที่ Live Map</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C3E6B] min-h-[40px]"
          >
            <CalendarDays className="w-4 h-4" />
            <span>Export รายงาน</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards (Single Elevation, Tabular Figures) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>จำนวนพนักงาน / เจ้าหน้าที่</span>
            <Users className="w-4 h-4 text-[#0F4C81]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.employeeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            บุคลากรประจำสำนักงานและกู้ชีพ 400–405
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>จำนวนอาสาสมัคร</span>
            <ShieldCheck className="w-4 h-4 text-[#1E88E5]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.volunteerCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            อาสากู้ชีพ-กู้ภัย รหัส 302–338
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ผู้เข้างานวันนี้</span>
            <UserCheck className="w-4 h-4 text-[#00C853]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#00C853] font-mono tabular-nums">
            {stats.checkedInTodayCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            ลงเวลาภายในรัศมี 200 เมตรเรียบร้อย
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUncheckedModal(true)}
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-[#FF6D00] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ผู้ยังไม่ลงเวลาวันนี้</span>
            <UserMinus className="w-4 h-4 text-[#FF6D00]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#FF6D00] font-mono tabular-nums">
            {stats.uncheckedCount}
          </p>
          <p className="mt-1 text-xs text-[#1E88E5] font-medium">
            คลิกเพื่อดูรายชื่อผู้ยังไม่ลงเวลา
          </p>
        </button>
      </div>

      {/* Charts + Annual Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Bar Chart */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                กราฟสถิติการลงเวลารายเดือน (ปี {currentYear + 543})
              </h3>
              <p className="text-xs text-slate-500">
                เปรียบเทียบการลงเวลาตรงเวลาและมาสายตลอด 12 เดือน
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F4C81]" /> ตรงเวลา/ออกงาน
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#FF6D00]" /> มาสาย
              </span>
            </div>
          </div>

          <div className="h-56 flex items-end gap-2 sm:gap-3 pt-4 border-b border-slate-100 pb-2">
            {stats.monthlyCounts.map((m) => {
              const totalH = Math.round((m.total / maxMonthly) * 160);
              const lateH = m.total > 0 ? Math.round((m.late / m.total) * totalH) : 0;
              const normalH = Math.max(0, totalH - lateH);
              return (
                <div
                  key={m.label}
                  className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full"
                >
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
                    {m.total > 0 ? m.total : ''}
                  </span>
                  <div className="w-full max-w-[28px] flex flex-col justify-end rounded-t-md overflow-hidden bg-slate-100">
                    {lateH > 0 && (
                      <div
                        style={{height: `${lateH}px`}}
                        className="w-full bg-[#FF6D00]"
                        title={`${m.label} มาสาย ${m.late} ครั้ง`}
                      />
                    )}
                    {normalH > 0 && (
                      <div
                        style={{height: `${normalH}px`}}
                        className="w-full bg-[#0F4C81]"
                        title={`${m.label} ปกติ ${m.total - m.late} ครั้ง`}
                      />
                    )}
                    {m.total === 0 && <div className="h-1 w-full bg-slate-200" />}
                  </div>
                  <span className="text-[11px] text-slate-600 whitespace-nowrap">
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Annual Stats Summary */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              สถิติรายปี {currentYear + 543}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              สรุปความตรงต่อเวลาและภารกิจอาสาสมัคร
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-sm text-slate-600">อัตราการเข้างานตรงเวลา</span>
              <span className="text-lg font-bold font-mono tabular-nums text-[#00C853]">
                {stats.onTimePct}%
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-sm text-slate-600">ยอดลงเวลาสะสมทั้งปี</span>
              <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                {stats.yearTotal} ครั้ง
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-sm text-slate-600">เข้างานสาย</span>
              <span className="text-base font-bold font-mono tabular-nums text-[#FF6D00]">
                {stats.lateCount} ครั้ง
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-sm text-slate-600">แจ้งเตือนผิดพิกัด (&gt;200 ม.)</span>
              <span className="text-base font-bold font-mono tabular-nums text-red-600">
                {stats.outOfRangeAlerts.length} ครั้ง
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-slate-600">รายงานกิจกรรมอาสาสมัคร</span>
              <span className="text-base font-bold font-mono tabular-nums text-[#1E88E5]">
                {activities.length} รายการ
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Out of Range Alerts + Recent Check-ins */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Out of Range Alerts */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#FF6D00]" />
              <h3 className="text-base font-bold text-slate-900">
                แจ้งเตือนผิดพิกัด (Geofence Alerts)
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {stats.outOfRangeAlerts.length} รายการ
            </span>
          </div>

          {stats.outOfRangeAlerts.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              <CheckCircle2 className="w-8 h-8 text-[#00C853] mx-auto mb-2" />
              ยังไม่พบรายการลงเวลานอกรัศมี 200 เมตร
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {stats.outOfRangeAlerts.slice(0, 12).map((alert) => (
                <div
                  key={alert.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {alert.fullname}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      ใกล้จุด {alert.locationName} · ห่าง{' '}
                      <span className="font-mono font-semibold text-[#FF6D00]">
                        {alert.distanceMeters.toLocaleString()} ม.
                      </span>
                    </p>
                    <p className="text-[11px] font-mono text-slate-400">
                      {new Date(alert.clientTimestamp).toLocaleString('th-TH')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPhoto(alert)}
                    className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ดูภาพ
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Attendance Table */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0F4C81]" />
              <h3 className="text-base font-bold text-slate-900">
                รายการลงเวลาล่าสุด
              </h3>
            </div>
            <span className="text-xs text-slate-500">อัปเดตเรียลไทม์</span>
          </div>

          {attendance.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              ยังไม่มีรายการลงเวลาในระบบ · กดเมนู “ลงเวลา” เพื่อบันทึกข้อมูลแรก
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2.5 font-semibold">บุคลากร</th>
                    <th className="pb-2.5 font-semibold">จุดลงเวลา</th>
                    <th className="pb-2.5 font-semibold">เวลา</th>
                    <th className="pb-2.5 font-semibold">สถานะ</th>
                    <th className="pb-2.5 font-semibold text-right">หลักฐาน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendance.slice(0, 10).map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900">{row.fullname}</div>
                        <div className="text-[11px] text-slate-500">{row.department}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="text-slate-700">{row.locationName}</div>
                        <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {row.distanceMeters} ม.
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {new Date(row.clientTimestamp).toLocaleTimeString('th-TH', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        <div className="text-[10px] text-slate-400">
                          {new Date(row.clientTimestamp).toLocaleDateString('th-TH')}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap font-semibold">
                        {row.status === 'on_time' && (
                          <span className="text-[#00C853]">ตรงเวลา</span>
                        )}
                        {row.status === 'late' && (
                          <span className="text-[#FF6D00]">มาสาย</span>
                        )}
                        {row.status === 'checkout' && (
                          <span className="text-[#1E88E5]">ออกงาน</span>
                        )}
                        {row.status === 'out_of_range' && (
                          <span className="text-red-600">ผิดพิกัด</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedPhoto(row)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="w-3 h-3" />
                          <span>ดูรูป</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Photo Evidence Modal */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {selectedPhoto.fullname}
                </h4>
                <p className="text-xs text-slate-500">
                  {selectedPhoto.locationName} ({selectedPhoto.locationCode}) ·{' '}
                  {selectedPhoto.deviceName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-950">
              <img
                src={selectedPhoto.photoUrl}
                alt={selectedPhoto.fullname}
                className="w-full max-h-[380px] object-contain mx-auto rounded-lg"
              />
            </div>
            <div className="px-5 py-3 bg-slate-50 text-xs font-mono text-slate-600 flex flex-wrap justify-between gap-2">
              <span>
                GPS: {selectedPhoto.latitude.toFixed(6)}, {selectedPhoto.longitude.toFixed(6)}
              </span>
              <span>ระยะห่าง: {selectedPhoto.distanceMeters} ม.</span>
            </div>
          </div>
        </div>
      )}

      {/* Unchecked Personnel Modal */}
      {showUncheckedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  รายชื่อผู้ยังไม่ลงเวลาวันนี้ ({stats.uncheckedCount} ท่าน)
                </h3>
                <p className="text-xs text-slate-500">
                  นับจากบุคลากรสถานะ Active ที่ยังไม่มีบันทึกเข้างานวันนี้
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUncheckedModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 px-5">
              {stats.uncheckedList.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{p.fullname}</p>
                    <p className="text-slate-500">{p.department}</p>
                  </div>
                  <div className="text-right font-mono text-slate-600 shrink-0">
                    <div>{p.phone || '-'}</div>
                    <div className="text-[11px] text-slate-400">
                      {p.role === 'volunteer' ? 'อาสาสมัคร' : 'พนักงาน'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
