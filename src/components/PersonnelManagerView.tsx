import React, {useMemo, useState} from 'react';
import {
  Database,
  Edit2,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  parseCsvPersonnel,
  roleLabelThai,
} from '../constants/foundationData';
import {
  bulkImportPersonnel,
  deletePersonnelMember,
  savePersonnelMember,
  seedInitialFoundationData,
  updateUserRoleAdmin,
} from '../services/firestoreService';
import {PersonnelRecord, UserAccount, UserRole} from '../types';

interface PersonnelManagerViewProps {
  currentUser: UserAccount;
  isSuperAdmin: boolean;
  personnel: PersonnelRecord[];
  userAccounts: UserAccount[];
}

export const PersonnelManagerView: React.FC<PersonnelManagerViewProps> = ({
  currentUser,
  isSuperAdmin,
  personnel,
  userAccounts,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [editing, setEditing] = useState<Omit<PersonnelRecord, 'createdAt' | 'updatedAt'> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return personnel.filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (!q) return true;
      return (
        p.fullname.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        (p.linkedEmail || '').toLowerCase().includes(q) ||
        (p.code || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q)
      );
    });
  }, [personnel, searchTerm, roleFilter]);

  const openAddModal = (defaultRole: UserRole) => {
    setErrorMsg('');
    setIsNew(true);
    setEditing({
      id: `staff_${Date.now().toString(36)}`,
      code: '',
      fullname: '',
      username: `user_${Date.now().toString(36).slice(-4)}`,
      role: defaultRole,
      department: defaultRole === 'volunteer' ? 'อาสากู้ชีพ-กู้ภัย' : 'เจ้าหน้าที่มูลนิธิ',
      phone: '',
      linkedEmail: '',
      status: 'active',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.fullname.trim()) return;
    setBusy(true);
    setNotice('');
    setErrorMsg('');
    try {
      await savePersonnelMember(currentUser.uid, currentUser.fullname, editing, isNew);
      setNotice(
        isNew
          ? `เพิ่มผู้ใช้งาน "${editing.fullname}" เรียบร้อย`
          : `บันทึกข้อมูล "${editing.fullname}" เรียบร้อย`
      );
      setEditing(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลผู้ใช้งานได้');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (p: PersonnelRecord) => {
    setBusy(true);
    setNotice('');
    setErrorMsg('');
    try {
      await deletePersonnelMember(currentUser.uid, currentUser.fullname, p.id, p.fullname);
      setNotice(`ลบข้อมูล "${p.fullname}" เรียบร้อย`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถลบผู้ใช้งานได้');
    } finally {
      setBusy(false);
    }
  };

  const handleSeed57 = async () => {
    setBusy(true);
    setNotice('');
    setErrorMsg('');
    try {
      const res = await seedInitialFoundationData(currentUser.uid, currentUser.fullname);
      setNotice(
        res.seeded > 0
          ? `นำเข้าผู้ใช้งานจากไฟล์มูลนิธิเพิ่ม ${res.seeded} รายการ (ฐานข้อมูลรวม ${res.total} รายการ)`
          : `รายชื่อผู้ใช้งานทั้งหมด ${res.total} รายการมีอยู่ในระบบครบถ้วนแล้ว`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ซิงค์รายชื่อมูลนิธิไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setNotice('');
    setErrorMsg('');
    try {
      const text = await file.text();
      const parsed = parseCsvPersonnel(text);
      if (parsed.length === 0) {
        setErrorMsg('ไม่พบข้อมูลรายชื่อในไฟล์ CSV');
        return;
      }
      const count = await bulkImportPersonnel(currentUser.uid, currentUser.fullname, parsed);
      setNotice(`นำเข้าผู้ใช้งานจากไฟล์ CSV สำเร็จ ${count} รายการ`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'นำเข้าไฟล์ CSV ไม่สำเร็จ');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            จัดการพนักงาน อาสาสมัคร และผู้ใช้งานระบบ
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            ฐานข้อมูลผู้ใช้งานและบุคลากรมูลนิธิร่วมกุศลสมุทรปราการ ({personnel.length} รายการ)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleSeed57}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
          >
            <Database className="w-3.5 h-3.5 text-[#0F4C81]" />
            <span>ซิงค์ผู้ใช้งานมูลนิธิ (57 คน)</span>
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[40px]">
            <Upload className="w-3.5 h-3.5 text-[#1E88E5]" />
            <span>นำเข้า CSV</span>
            <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() => openAddModal('employee')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C3E6B] min-h-[40px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>เพิ่มผู้ใช้งาน / พนักงาน</span>
          </button>

          <button
            type="button"
            onClick={() => openAddModal('volunteer')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E88E5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1976D2] min-h-[40px]"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>เพิ่มอาสาสมัคร</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ค้นหาชื่อ, รหัส, แผนก, เบอร์โทร..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none min-h-[42px]"
          />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1">
          {[
            {id: 'all', label: 'ทั้งหมด'},
            {id: 'super_admin', label: 'Super Admin'},
            {id: 'admin', label: 'Admin'},
            {id: 'employee', label: 'พนักงาน'},
            {id: 'volunteer', label: 'อาสาสมัคร'},
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id as typeof roleFilter)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors min-h-[36px] whitespace-nowrap ${
                roleFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Personnel Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">รหัส</th>
                <th className="py-3 px-4 font-semibold">ชื่อ-นามสกุล</th>
                <th className="py-3 px-4 font-semibold">ตำแหน่ง / แผนก</th>
                <th className="py-3 px-4 font-semibold">เบอร์โทรศัพท์</th>
                <th className="py-3 px-4 font-semibold">สิทธิ์</th>
                <th className="py-3 px-4 font-semibold text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    ไม่พบบุคลากรที่ตรงกับเงื่อนไขการค้นหา
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {p.code || '-'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{p.fullname}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        @{p.username}
                        {p.linkedEmail ? ` · ${p.linkedEmail}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{p.department}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {p.phone || '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium">
                      <span
                        className={
                          p.role === 'super_admin'
                            ? 'text-[#0F4C81] font-bold'
                            : p.role === 'admin'
                              ? 'text-[#1E88E5] font-semibold'
                              : p.role === 'volunteer'
                                ? 'text-[#00C853]'
                                : 'text-slate-700'
                        }
                      >
                        {p.role === 'super_admin'
                          ? 'Super Admin'
                          : p.role === 'admin'
                            ? 'Admin'
                            : p.role === 'volunteer'
                              ? 'อาสาสมัคร'
                              : 'พนักงาน'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNew(false);
                            setEditing({
                              id: p.id,
                              code: p.code || '',
                              fullname: p.fullname,
                              username: p.username,
                              role: p.role,
                              department: p.department,
                              phone: p.phone || '',
                              linkedUid: p.linkedUid,
                              linkedEmail: p.linkedEmail,
                              status: p.status,
                            });
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0F4C81] hover:border-[#0F4C81]"
                          title="แก้ไขข้อมูล"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {(p.role !== 'super_admin' || isSuperAdmin) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDelete(p)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-300"
                            title="ลบรายการ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Connected Google Accounts RBAC Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            บัญชีผู้ใช้งานที่เข้าสู่ระบบผ่าน Google ({userAccounts.length} บัญชี)
          </h3>
          <p className="text-xs text-slate-500">
            กำหนดสิทธิ์การเข้าถึงระบบจริง (Super Admin / Admin / Employee / Volunteer)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">ชื่อผู้ใช้งาน</th>
                <th className="py-2.5 pr-4 font-semibold">อีเมล Google</th>
                <th className="py-2.5 pr-4 font-semibold">แผนก</th>
                <th className="py-2.5 font-semibold text-right">ปรับสิทธิ์</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {userAccounts.map((acc) => (
                <tr key={acc.uid}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">
                    {acc.fullname}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-600">{acc.email}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{acc.department}</td>
                  <td className="py-2.5 text-right">
                    <select
                      value={acc.role}
                      disabled={!isSuperAdmin && acc.role === 'super_admin'}
                      onChange={(e) =>
                        updateUserRoleAdmin(
                          currentUser.uid,
                          currentUser.fullname,
                          acc.uid,
                          e.target.value as UserRole,
                          acc.fullname
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    >
                      <option value="employee">Employee (พนักงาน)</option>
                      <option value="volunteer">Volunteer (อาสาสมัคร)</option>
                      <option value="admin">Admin (ผู้ดูแลระบบ)</option>
                      {isSuperAdmin && (
                        <option value="super_admin">Super Admin</option>
                      )}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isNew ? 'เพิ่มรายชื่อบุคลากรใหม่' : 'แก้ไขข้อมูลบุคลากร'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อ-นามสกุล *
                </label>
                <input
                  type="text"
                  required
                  value={editing.fullname}
                  onChange={(e) => setEditing({...editing, fullname: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0F4C81] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อบัญชีผู้ใช้ (Username) *
                </label>
                <input
                  type="text"
                  required
                  value={editing.username}
                  onChange={(e) => setEditing({...editing, username: e.target.value})}
                  placeholder="เช่น staff_302"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-[#0F4C81] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รหัสประจำตัว / นามเรียกขาน
                </label>
                <input
                  type="text"
                  value={editing.code || ''}
                  onChange={(e) => setEditing({...editing, code: e.target.value})}
                  placeholder="เช่น 003-403 หรือ 302"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-[#0F4C81] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เบอร์โทรศัพท์
                </label>
                <input
                  type="text"
                  value={editing.phone || ''}
                  onChange={(e) => setEditing({...editing, phone: e.target.value})}
                  placeholder="08X-XXXXXXX"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-[#0F4C81] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  อีเมล Google (ผูกสิทธิ์อัตโนมัติ)
                </label>
                <input
                  type="email"
                  value={editing.linkedEmail || ''}
                  onChange={(e) => setEditing({...editing, linkedEmail: e.target.value})}
                  placeholder="example@gmail.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-[#0F4C81] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ตำแหน่ง / แผนก *
                </label>
                <input
                  type="text"
                  required
                  value={editing.department}
                  onChange={(e) => setEditing({...editing, department: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0F4C81] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สิทธิ์ในระบบ
                </label>
                <select
                  value={editing.role}
                  onChange={(e) => setEditing({...editing, role: e.target.value as UserRole})}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="employee">{roleLabelThai('employee')}</option>
                  <option value="volunteer">{roleLabelThai('volunteer')}</option>
                  <option value="admin">{roleLabelThai('admin')}</option>
                  {isSuperAdmin && (
                    <option value="super_admin">{roleLabelThai('super_admin')}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สถานะ
                </label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({...editing, status: e.target.value as 'active' | 'inactive'})
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="active">ปฏิบัติงาน (Active)</option>
                  <option value="inactive">ระงับชั่วคราว (Inactive)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#0F4C81] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0C3E6B] min-h-[40px]"
              >
                {busy ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
