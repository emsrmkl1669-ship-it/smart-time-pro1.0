import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  sendEmailVerification,
  signOut,
} from 'firebase/auth';
import {
  Archive,
  Camera,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Map as MapIcon,
  RefreshCw,
  User as UserIcon,
  Users,
  WifiOff,
} from 'lucide-react';
import {AdminDashboardView} from './components/AdminDashboardView';
import {AuditAndBackupView} from './components/AuditAndBackupView';
import {CheckInView} from './components/CheckInView';
import {EmployeeProfileView} from './components/EmployeeProfileView';
import {ErrorBoundary} from './components/ErrorBoundary';
import {LiveMapView} from './components/LiveMapView';
import {LoginView} from './components/LoginView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {PersonnelManagerView} from './components/PersonnelManagerView';
import {ReportsExportView} from './components/ReportsExportView';
import {VolunteerActivityView} from './components/VolunteerActivityView';
import {
  APP_LOGO_PATH,
  APP_NAME,
  OFFICIAL_GEOFENCES,
  ORGANIZATION_NAME,
  SUPER_ADMIN_EMAIL,
  roleLabelThai,
} from './constants/foundationData';
import {auth} from './firebase';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {
  createAttendanceRecord,
  createVolunteerActivity,
  ensureUserAccount,
  seedInitialFoundationData,
  subscribeAttendance,
  subscribeAuditLogs,
  subscribeBackups,
  subscribeGeofences,
  subscribePersonnel,
  subscribeUsersAdmin,
  subscribeVolunteerActivities,
} from './services/firestoreService';
import {
  AttendanceRecord,
  AuditLog,
  BackupSnapshot,
  GeofencePoint,
  PendingOfflineActivity,
  PendingOfflineAttendance,
  PersonnelRecord,
  UserAccount,
  UserRole,
  VolunteerActivity,
} from './types';
import {
  getPendingActivities,
  getPendingAttendance,
  removePendingActivity,
  removePendingAttendance,
} from './utils/offlineDb';

type NavTab =
  | 'dashboard'
  | 'checkin'
  | 'map'
  | 'personnel'
  | 'volunteer'
  | 'reports'
  | 'audit'
  | 'profile';

function AppShell() {
  const isOnline = useOnlineStatus();

  const [authReady, setAuthReady] = useState(false);
  const [unverifiedUser, setUnverifiedUser] = useState<FirebaseUser | null>(null);
  const [verifyNotice, setVerifyNotice] = useState('');
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('checkin');

  const [geofences, setGeofences] = useState<GeofencePoint[]>(OFFICIAL_GEOFENCES);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [activities, setActivities] = useState<VolunteerActivity[]>([]);
  const [personnel, setPersonnel] = useState<PersonnelRecord[]>([]);
  const [userAccounts, setUserAccounts] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [backups, setBackups] = useState<BackupSnapshot[]>([]);

  const [pendingAttendance, setPendingAttendance] = useState<PendingOfflineAttendance[]>([]);
  const [pendingActivities, setPendingActivities] = useState<PendingOfflineActivity[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshOfflineQueues = useCallback(async () => {
    try {
      const [att, act] = await Promise.all([
        getPendingAttendance(),
        getPendingActivities(),
      ]);
      setPendingAttendance(att);
      setPendingActivities(act);
    } catch {
      // Ignore IndexedDB unavailable in restricted mode
    }
  }, []);

  const syncOfflineQueues = useCallback(async () => {
    if (!isOnline || !currentUser || syncing) return;
    const [attList, actList] = await Promise.all([
      getPendingAttendance(),
      getPendingActivities(),
    ]);
    if (attList.length === 0 && actList.length === 0) return;

    setSyncing(true);
    let syncedCount = 0;
    try {
      for (const item of attList) {
        try {
          await createAttendanceRecord({...item.record, syncedFromOffline: true});
          await removePendingAttendance(item.localId);
          syncedCount++;
        } catch {
          // Stop on network failure
          break;
        }
      }
      for (const act of actList) {
        try {
          await createVolunteerActivity(act.activity);
          await removePendingActivity(act.localId);
          syncedCount++;
        } catch {
          break;
        }
      }
      await refreshOfflineQueues();
      if (syncedCount > 0) {
        showToast(`ซิงค์ข้อมูลออฟไลน์ขึ้น Cloud สำเร็จ ${syncedCount} รายการ`);
      }
    } finally {
      setSyncing(false);
    }
  }, [isOnline, currentUser, syncing, refreshOfflineQueues, showToast]);

  useEffect(() => {
    refreshOfflineQueues();
  }, [refreshOfflineQueues]);

  useEffect(() => {
    if (isOnline && currentUser) {
      syncOfflineQueues();
    }
  }, [isOnline, currentUser, syncOfflineQueues]);

  const hydrateAuthenticatedUser = useCallback(async (fbUser: FirebaseUser) => {
    if (!fbUser.email) return;
    const account = await ensureUserAccount({
      uid: fbUser.uid,
      email: fbUser.email,
      displayName: fbUser.displayName,
    });
    setCurrentUser(account);
    setPreviewRole(null);

    const isAdminAccount =
      account.role === 'super_admin' ||
      account.role === 'admin' ||
      fbUser.email.toLowerCase() === SUPER_ADMIN_EMAIL;

    setActiveTab(isAdminAccount ? 'dashboard' : 'checkin');

    if (isAdminAccount) {
      seedInitialFoundationData(account.uid, account.fullname).catch(() => {});
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser || !fbUser.email) {
        setUnverifiedUser(null);
        setCurrentUser(null);
        setPreviewRole(null);
        setAuthReady(true);
        return;
      }

      if (!fbUser.emailVerified) {
        setUnverifiedUser(fbUser);
        setCurrentUser(null);
        setPreviewRole(null);
        setAuthReady(true);
        return;
      }

      setUnverifiedUser(null);
      try {
        await hydrateAuthenticatedUser(fbUser);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [hydrateAuthenticatedUser]);

  const actualIsSuperAdmin =
    !!currentUser &&
    (currentUser.role === 'super_admin' ||
      currentUser.email.toLowerCase() === SUPER_ADMIN_EMAIL);

  const actualIsAdmin =
    !!currentUser &&
    (actualIsSuperAdmin || currentUser.role === 'admin');

  const effectiveRole: UserRole = previewRole || currentUser?.role || 'employee';
  const effectiveIsSuperAdmin = effectiveRole === 'super_admin';
  const effectiveIsAdmin =
    effectiveRole === 'super_admin' || effectiveRole === 'admin';

  // Firestore real-time subscriptions gated by auth + role
  useEffect(() => {
    if (!authReady || !currentUser) return;

    const unsubs: Array<() => void> = [];
    unsubs.push(subscribeGeofences(setGeofences));
    unsubs.push(
      subscribeAttendance(currentUser.uid, actualIsAdmin, setAttendance)
    );
    unsubs.push(
      subscribeVolunteerActivities(currentUser.uid, actualIsAdmin, setActivities)
    );

    if (actualIsAdmin) {
      unsubs.push(subscribePersonnel(setPersonnel));
      unsubs.push(subscribeUsersAdmin(setUserAccounts));
      unsubs.push(subscribeAuditLogs(setAuditLogs));
    }

    if (actualIsSuperAdmin) {
      unsubs.push(subscribeBackups(setBackups));
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, currentUser, actualIsAdmin, actualIsSuperAdmin]);

  const navItems = useMemo(() => {
    if (effectiveIsAdmin) {
      return [
        {id: 'dashboard' as NavTab, label: 'แดชบอร์ด', icon: LayoutDashboard},
        {id: 'checkin' as NavTab, label: 'ลงเวลา', icon: Camera},
        {id: 'map' as NavTab, label: 'แผนที่ Live', icon: MapIcon},
        {id: 'personnel' as NavTab, label: 'บุคลากร', icon: Users},
        {id: 'volunteer' as NavTab, label: 'กิจกรรมอาสา', icon: ClipboardList},
        {id: 'reports' as NavTab, label: 'รายงาน', icon: FileSpreadsheet},
        {id: 'audit' as NavTab, label: 'ตรวจสอบ/สำรอง', icon: Archive},
        {id: 'profile' as NavTab, label: 'โปรไฟล์', icon: UserIcon},
      ];
    }

    if (effectiveRole === 'volunteer') {
      return [
        {id: 'checkin' as NavTab, label: 'ลงเวลา', icon: Camera},
        {id: 'volunteer' as NavTab, label: 'กิจกรรมอาสา', icon: ClipboardList},
        {id: 'profile' as NavTab, label: 'ประวัติ/โปรไฟล์', icon: UserIcon},
      ];
    }

    return [
      {id: 'checkin' as NavTab, label: 'ลงเวลา', icon: Camera},
      {id: 'profile' as NavTab, label: 'ประวัติ/โปรไฟล์', icon: UserIcon},
    ];
  }, [effectiveIsAdmin, effectiveRole]);

  // Keep activeTab valid when switching previewRole
  useEffect(() => {
    if (!navItems.some((item) => item.id === activeTab)) {
      setActiveTab(navItems[0]?.id || 'checkin');
    }
  }, [navItems, activeTab]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center">
        <div className="text-center space-y-3">
          <img
            src={APP_LOGO_PATH}
            alt="Smart-Time Pro"
            className="h-14 w-14 rounded-2xl mx-auto border border-slate-200"
          />
          <p className="text-sm font-semibold text-slate-700">
            กำลังโหลดระบบ Smart-Time Pro...
          </p>
        </div>
      </div>
    );
  }

  if (unverifiedUser) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-blue-50 text-[#0F4C81] flex items-center justify-center shrink-0">
              <MailCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">กรุณายืนยันอีเมลของคุณ</h2>
              <p className="text-xs text-slate-500 font-mono">{unverifiedUser.email}</p>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            ระบบได้ส่งลิงก์ยืนยันไปยังอีเมลของคุณแล้ว กรุณากดยืนยันในกล่องจดหมายก่อนเข้าใช้งานฐานข้อมูล (เพื่อความปลอดภัยของข้อมูลมูลนิธิ)
          </p>

          {verifyNotice && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
              {verifyNotice}
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={async () => {
                setVerifyNotice('');
                await unverifiedUser.reload();
                if (auth.currentUser?.emailVerified) {
                  setUnverifiedUser(null);
                  await hydrateAuthenticatedUser(auth.currentUser);
                } else {
                  setVerifyNotice('ยังไม่พบการยืนยันอีเมล กรุณาตรวจสอบลิงก์ในอีเมลอีกครั้ง');
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0C3E6B] min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>ยืนยันอีเมลเรียบร้อยแล้ว / รีเฟรช</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await sendEmailVerification(unverifiedUser);
                setVerifyNotice(`ส่งอีเมลยืนยันไปที่ ${unverifiedUser.email} อีกครั้งแล้ว`);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
            >
              ส่งอีเมลยืนยันอีกครั้ง
            </button>

            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full rounded-xl px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 min-h-[38px]"
            >
              กลับไปหน้าเข้าสู่ระบบ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView />;
  }

  const myAttendance = attendance.filter((a) => a.userId === currentUser.uid);
  const myActivities = activities.filter((a) => a.userId === currentUser.uid);
  const totalPending = pendingAttendance.length + pendingActivities.length;

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 bg-white z-30">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <img
            src={APP_LOGO_PATH}
            alt="Smart-Time Pro"
            className="h-10 w-10 rounded-xl object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#0F4C81] truncate">
              {APP_NAME}
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              {ORGANIZATION_NAME}
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors min-h-[42px] whitespace-nowrap ${
                  active
                    ? 'bg-[#0F4C81] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              {currentUser.fullname}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {roleLabelThai(effectiveRole)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[38px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0 pb-20 md:pb-8">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={APP_LOGO_PATH}
                alt="Logo"
                className="h-8 w-8 rounded-lg md:hidden border border-slate-200 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {navItems.find((i) => i.id === activeTab)?.label || APP_NAME}
                </p>
                <p className="text-[11px] text-slate-500 truncate hidden sm:block">
                  {ORGANIZATION_NAME} · {currentUser.fullname}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {actualIsAdmin && (
                <select
                  aria-label="สลับมุมมองสิทธิ์"
                  value={previewRole || currentUser.role}
                  onChange={(e) => {
                    const val = e.target.value as UserRole;
                    setPreviewRole(val === currentUser.role ? null : val);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 min-h-[38px]"
                >
                  {actualIsSuperAdmin && (
                    <option value="super_admin">มุมมอง: Super Admin</option>
                  )}
                  <option value="admin">มุมมอง: Admin</option>
                  <option value="employee">มุมมอง: พนักงาน</option>
                  <option value="volunteer">มุมมอง: อาสาสมัคร</option>
                </select>
              )}

              {totalPending > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-[#FF6D00] whitespace-nowrap min-h-[38px]"
                >
                  รอซิงค์ {totalPending}
                </button>
              )}

              <PWAInstallButton />

              <button
                type="button"
                onClick={() => signOut(auth)}
                className="md:hidden inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 min-h-[40px] min-w-[40px]"
                title="ออกจากระบบ"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Offline Connectivity Alert Banner */}
        {!isOnline && (
          <div className="bg-[#FF6D00] text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              ขาดการเชื่อมต่ออินเทอร์เน็ต · ระบบกำลังทำงานในโหมดออฟไลน์และจะซิงค์ข้อมูลอัตโนมัติเมื่อออนไลน์
            </span>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className="fixed top-16 right-4 z-50 rounded-xl bg-slate-900 text-white px-4 py-3 text-xs font-medium shadow-lg">
            {toast}
          </div>
        )}

        {/* Viewport Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6">
          {activeTab === 'dashboard' && effectiveIsAdmin && (
            <AdminDashboardView
              personnel={personnel}
              attendance={attendance}
              activities={activities}
              onNavigateTab={(t) => setActiveTab(t as NavTab)}
            />
          )}

          {activeTab === 'checkin' && (
            <CheckInView
              user={currentUser}
              effectiveRole={effectiveRole}
              geofences={geofences}
              isOnline={isOnline}
              onCompleted={(msg) => showToast(msg)}
              onOfflineQueueChange={refreshOfflineQueues}
            />
          )}

          {activeTab === 'map' && effectiveIsAdmin && (
            <LiveMapView attendance={attendance} geofences={geofences} />
          )}

          {activeTab === 'personnel' && effectiveIsAdmin && (
            <PersonnelManagerView
              currentUser={currentUser}
              isSuperAdmin={effectiveIsSuperAdmin}
              personnel={personnel}
              userAccounts={userAccounts}
            />
          )}

          {activeTab === 'volunteer' && (
            <VolunteerActivityView
              user={currentUser}
              isAdminView={effectiveIsAdmin}
              activities={effectiveIsAdmin ? activities : myActivities}
              isOnline={isOnline}
              onOfflineQueueChange={refreshOfflineQueues}
            />
          )}

          {activeTab === 'reports' && effectiveIsAdmin && (
            <ReportsExportView attendance={attendance} />
          )}

          {activeTab === 'audit' && effectiveIsAdmin && (
            <AuditAndBackupView
              currentUser={currentUser}
              isSuperAdmin={effectiveIsSuperAdmin}
              auditLogs={auditLogs}
              backups={backups}
              geofences={geofences}
              personnel={personnel}
              attendance={attendance}
              activities={activities}
            />
          )}

          {activeTab === 'profile' && (
            <EmployeeProfileView
              user={currentUser}
              effectiveRole={effectiveRole}
              myAttendance={myAttendance}
              pendingAttendance={pendingAttendance}
              pendingActivities={pendingActivities}
              isOnline={isOnline}
              syncing={syncing}
              onSyncNow={syncOfflineQueues}
              onProfileUpdated={(updated) =>
                setCurrentUser((prev) => (prev ? {...prev, ...updated} : prev))
              }
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Fixed <= 15% height, >= 44px touch targets) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md">
        <div
          className="grid items-center h-16"
          style={{
            gridTemplateColumns: `repeat(${Math.min(5, navItems.length)}, minmax(0, 1fr))`,
          }}
        >
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] px-1 ${
                  active ? 'text-[#0F4C81] font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] mt-1 truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
