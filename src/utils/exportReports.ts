import * as XLSX from 'xlsx';
import {AttendanceRecord} from '../types';

function statusThai(status: AttendanceRecord['status']): string {
  switch (status) {
    case 'on_time':
      return 'ตรงเวลา';
    case 'late':
      return 'มาสาย';
    case 'checkout':
      return 'ออกงาน';
    case 'out_of_range':
      return 'นอกพื้นที่';
  }
}

export function buildExportRows(records: AttendanceRecord[]) {
  return records.map((r, i) => ({
    'ลำดับ': i + 1,
    'รหัสบันทึก': r.id,
    'ชื่อ-นามสกุล': r.fullname,
    'แผนก/ชุดปฏิบัติการ': r.department,
    'สิทธิ์': r.role,
    'ประเภท': r.type === 'checkin' ? 'เข้างาน' : 'ออกงาน',
    'สถานะ': statusThai(r.status),
    'จุดลงเวลา': `${r.locationName} (${r.locationCode})`,
    'ระยะห่าง (เมตร)': r.distanceMeters,
    'ละติจูด': r.latitude.toFixed(7),
    'ลองจิจูด': r.longitude.toFixed(7),
    'ความแม่นยำ GPS (ม.)': Math.round(r.accuracy),
    'อุปกรณ์': r.deviceName,
    'เวลาลงเวลา': new Date(r.clientTimestamp).toLocaleString('th-TH'),
    'ซิงค์ออฟไลน์': r.syncedFromOffline ? 'ใช่' : 'ออนไลน์',
  }));
}

export function exportAttendanceToExcel(records: AttendanceRecord[], filenamePrefix = 'SmartTimePro_Report') {
  const rows = buildExportRows(records);
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${filenamePrefix}_${dateTag}.xlsx`);
}

export function exportAttendanceToCsv(records: AttendanceRecord[], filenamePrefix = 'SmartTimePro_Report') {
  const rows = buildExportRows(records);
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = String((row as Record<string, unknown>)[h] ?? '');
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ];
  const csvContent = '\uFEFF' + csvLines.join('\r\n');
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
