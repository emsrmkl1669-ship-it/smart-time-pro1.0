import React, {useMemo, useState} from 'react';
import {FileSpreadsheet, FileText, Filter, Printer} from 'lucide-react';
import {ORGANIZATION_NAME} from '../constants/foundationData';
import {AttendanceRecord} from '../types';
import {
  exportAttendanceToCsv,
  exportAttendanceToExcel,
} from '../utils/exportReports';

interface ReportsExportViewProps {
  attendance: AttendanceRecord[];
}

export const ReportsExportView: React.FC<ReportsExportViewProps> = ({
  attendance,
}) => {
  const [filterDate, setFilterDate] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [filterPerson, setFilterPerson] = useState('all');
  const [filterDept, setFilterDept] = useState('all');
  const [filterType, setFilterType] = useState<'all' | 'checkin' | 'checkout' | 'out_of_range'>('all');

  const peopleList = useMemo(() => {
    return Array.from(new Set(attendance.map((a) => a.fullname))).sort();
  }, [attendance]);

  const deptList = useMemo(() => {
    return Array.from(new Set(attendance.map((a) => a.department))).sort();
  }, [attendance]);

  const filtered = useMemo(() => {
    return attendance.filter((r) => {
      const ts = r.clientTimestamp || '';
      if (filterDate && !ts.startsWith(filterDate)) return false;
      if (!filterDate && filterMonth && !ts.startsWith(filterMonth)) return false;
      if (!filterDate && !filterMonth && filterYear && !ts.startsWith(filterYear))
        return false;
      if (filterPerson !== 'all' && r.fullname !== filterPerson) return false;
      if (filterDept !== 'all' && r.department !== filterDept) return false;
      if (filterType === 'checkin' && r.type !== 'checkin') return false;
      if (filterType === 'checkout' && r.type !== 'checkout') return false;
      if (filterType === 'out_of_range' && r.status !== 'out_of_range') return false;
      return true;
    });
  }, [
    attendance,
    filterDate,
    filterMonth,
    filterYear,
    filterPerson,
    filterDept,
    filterType,
  ]);

  return (
    <div className="space-y-6">
      {/* Screen Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            รายงานและการส่งออกข้อมูล (Export Reports)
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            กรองข้อมูลตามวัน เดือน ปี บุคคล แผนก หรือประเภทการลงเวลา แล้วส่งออกเป็น Excel, CSV หรือ PDF
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportAttendanceToExcel(filtered)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00C853] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00B248] disabled:opacity-50 min-h-[40px]"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportAttendanceToCsv(filtered)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E88E5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1976D2] disabled:opacity-50 min-h-[40px]"
          >
            <FileText className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C3E6B] disabled:opacity-50 min-h-[40px]"
          >
            <Printer className="w-4 h-4" />
            <span>พิมพ์ / บันทึก PDF</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 no-print">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <Filter className="w-4 h-4 text-[#0F4C81]" />
          <span>ตัวกรองรายงาน</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              ระบุวัน
            </label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              ระบุเดือน
            </label>
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => {
                setFilterMonth(e.target.value);
                setFilterDate('');
              }}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              ปี (ค.ศ.)
            </label>
            <input
              type="text"
              value={filterYear}
              onChange={(e) => {
                setFilterYear(e.target.value);
                setFilterDate('');
                setFilterMonth('');
              }}
              placeholder="2026"
              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              บุคคล
            </label>
            <select
              value={filterPerson}
              onChange={(e) => setFilterPerson(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
            >
              <option value="all">ทั้งหมด</option>
              {peopleList.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              แผนก / ชุดปฏิบัติการ
            </label>
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
            >
              <option value="all">ทุกแผนก</option>
              {deptList.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              ประเภท
            </label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as typeof filterType)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
            >
              <option value="all">ทั้งหมด</option>
              <option value="checkin">เข้างาน (Check-In)</option>
              <option value="checkout">ออกงาน (Check-Out)</option>
              <option value="out_of_range">ผิดพิกัด (&gt;200 ม.)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Printable Header */}
      <div className="hidden print:block mb-4 border-b border-slate-300 pb-3">
        <h1 className="text-lg font-bold">{ORGANIZATION_NAME}</h1>
        <p className="text-xs text-slate-600">
          รายงานบันทึกเวลาปฏิบัติงาน Smart-Time Pro · พิมพ์เมื่อ{' '}
          {new Date().toLocaleString('th-TH')} · จำนวน {filtered.length} รายการ
        </p>
      </div>

      {/* Data Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
          <span>พบข้อมูลทั้งหมด {filtered.length} รายการ</span>
          <button
            type="button"
            onClick={() => {
              setFilterDate('');
              setFilterMonth('');
              setFilterYear('');
              setFilterPerson('all');
              setFilterDept('all');
              setFilterType('all');
            }}
            className="text-[#1E88E5] font-medium hover:underline no-print"
          >
            ล้างตัวกรอง
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 bg-white">
              <tr>
                <th className="py-3 px-4 font-semibold">วัน-เวลา</th>
                <th className="py-3 px-4 font-semibold">ชื่อ-นามสกุล</th>
                <th className="py-3 px-4 font-semibold">แผนก</th>
                <th className="py-3 px-4 font-semibold">จุดลงเวลา</th>
                <th className="py-3 px-4 font-semibold">ประเภท</th>
                <th className="py-3 px-4 font-semibold">ระยะห่าง</th>
                <th className="py-3 px-4 font-semibold">สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    ไม่พบข้อมูลตามตัวกรองที่เลือก
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {new Date(r.clientTimestamp).toLocaleString('th-TH')}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {r.fullname}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{r.department}</td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {r.locationName}{' '}
                      <span className="font-mono text-[11px] text-slate-400">
                        ({r.locationCode})
                      </span>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {r.type === 'checkin' ? 'เข้างาน' : 'ออกงาน'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {r.distanceMeters} ม.
                    </td>
                    <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                      {r.status === 'on_time' && (
                        <span className="text-[#00C853]">ตรงเวลา</span>
                      )}
                      {r.status === 'late' && (
                        <span className="text-[#FF6D00]">มาสาย</span>
                      )}
                      {r.status === 'checkout' && (
                        <span className="text-[#1E88E5]">ออกงาน</span>
                      )}
                      {r.status === 'out_of_range' && (
                        <span className="text-red-600">ผิดพิกัด</span>
                      )}
                    </td>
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
