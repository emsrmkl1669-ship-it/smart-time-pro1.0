import React, {useState} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
  signInWithPopup,
} from 'firebase/auth';
import {
  Camera,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import {
  APP_LOGO_PATH,
  APP_NAME,
  OFFICIAL_GEOFENCES,
  ORGANIZATION_NAME,
} from '../constants/foundationData';
import {auth, googleProvider} from '../firebase';
import {PWAInstallButton} from './PWAInstallButton';

interface LoginViewProps {
  onError?: (msg: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({onError}) => {
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง';
      setErrorMsg(msg);
      onError?.(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex flex-col justify-between">
      {/* Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-3.5">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <img
              src={APP_LOGO_PATH}
              alt="Smart-Time Pro"
              className="h-9 w-9 rounded-lg object-cover border border-slate-200"
            />
            <span className="text-lg font-bold tracking-tight text-[#0F4C81]">
              {APP_NAME}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <span className="whitespace-nowrap shrink-0">ยืนยันใบหน้าสด</span>
            <span className="whitespace-nowrap shrink-0">พิกัด GPS 200 ม.</span>
            <span className="whitespace-nowrap shrink-0">รองรับ Offline Sync</span>
            <span className="whitespace-nowrap shrink-0">แผนที่ Live Map</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-10">
        <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-12 items-stretch">
          {/* Left Institutional Summary */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#1E88E5]">
                {ORGANIZATION_NAME}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-tight">
                ระบบลงเวลาปฏิบัติงานอัจฉริยะด้วยใบหน้าและพิกัด GPS
              </h1>
              <p className="max-w-xl text-base text-slate-600 leading-relaxed">
                ออกแบบสำหรับเจ้าหน้าที่ พนักงาน และอาสากู้ชีพ-กู้ภัย ครอบคลุม 5 จุดลงเวลาหลักในจังหวัดสมุทรปราการ พร้อมบันทึกภาพลายน้ำอัตโนมัติและซิงค์ข้อมูลออฟไลน์เมื่อกลับมามีสัญญาณ
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2.5 text-[#0F4C81] font-semibold text-sm">
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>ตรวจจับใบหน้าจากกล้องสดเท่านั้น</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  ป้องกันการอัปโหลดภาพจากคลังภาพ พร้อมประทับลายน้ำวัน-เวลา พิกัด GPS และรหัสจุดลงเวลาบนภาพจริง
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2.5 text-[#00C853] font-semibold text-sm">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>Geofence รัศมี 200 เมตร</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  ศูนย์วิทยุบัวหลวง · โค้งโพธิ์ · สวนสมเด็จย่า · รพ.เมืองสมุทรบางปู · ปตท.แพรกษา
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2.5 text-[#1E88E5] font-semibold text-sm">
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span>โหมดออฟไลน์ไม่สูญหาย</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  บันทึกภาพ พิกัด และเวลาลงในพื้นที่จัดเก็บปลอดภัยบนอุปกรณ์ และซิงค์ขึ้น Cloud อัตโนมัติ
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2.5 text-[#FF6D00] font-semibold text-sm">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>ควบคุมสิทธิ์ 4 ระดับ (RBAC)</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Super Admin · Admin · พนักงาน · อาสาสมัคร พร้อม Audit Log และระบบสำรองข้อมูล
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                จุดลงเวลาปฏิบัติงานทางการ ({OFFICIAL_GEOFENCES.length} จุด · รัศมี 200 เมตร)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-600 font-mono tabular-nums">
                {OFFICIAL_GEOFENCES.map((g) => (
                  <div key={g.code} className="flex items-center justify-between gap-2">
                    <span className="font-sans text-slate-800 truncate">{g.name}</span>
                    <span className="text-slate-500 shrink-0">{g.code}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Sign-In Card */}
          <div className="lg:col-span-5 flex items-center">
            <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
                <img
                  src={APP_LOGO_PATH}
                  alt="Smart-Time Pro Logo"
                  className="h-14 w-14 rounded-xl object-cover border border-slate-200"
                />
                <div>
                  <h2 className="text-xl font-bold text-slate-900">เข้าสู่ระบบ Smart-Time Pro</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{ORGANIZATION_NAME}</p>
                </div>
              </div>

              <div className="mt-6 space-y-5">
                <p className="text-sm text-slate-600 leading-relaxed">
                  ยืนยันตัวตนอย่างปลอดภัยด้วยบัญชี Google เพื่อเข้าใช้งานตามสิทธิ์ของคุณ (รองรับการจำสถานะการเข้าสู่ระบบอัตโนมัติ)
                </p>

                <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#0F4C81] focus:ring-[#0F4C81]"
                  />
                  <span>จดจำการเข้าสู่ระบบ (Auto Login / Remember Me)</span>
                </label>

                {errorMsg && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-3 rounded-xl bg-[#0F4C81] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#0C3E6B] disabled:opacity-60 transition-colors min-h-[48px]"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#FFFFFF"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                  <span>{loading ? 'กำลังยืนยันตัวตน...' : 'เข้าสู่ระบบด้วย Google'}</span>
                </button>

                <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-500">
                  <div className="flex items-center gap-2 text-slate-700 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[#00C853] shrink-0" />
                    <span>ผู้ดูแลระบบหลัก (Super Admin): นายกริชพิพัฒน์ สลับทอง</span>
                  </div>
                  <p>
                    ผู้ดูแลระบบสามารถสลับมุมมองทดสอบสิทธิ์ Employee / Volunteer และจัดการรายชื่อบุคลากรทั้ง 57 คนได้ทันทีหลังเข้าสู่ระบบ
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-500">
        {APP_NAME} · {ORGANIZATION_NAME} · รองรับ Android, iPhone, iPad, Windows, macOS
      </footer>
    </div>
  );
};
