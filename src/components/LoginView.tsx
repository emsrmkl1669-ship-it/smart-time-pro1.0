import React, {useState} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  User,
  WifiOff,
} from 'lucide-react';
import {
  APP_LOGO_PATH,
  APP_NAME,
  OFFICIAL_GEOFENCES,
  ORGANIZATION_NAME,
  SUPER_ADMIN_EMAIL,
} from '../constants/foundationData';
import {auth, googleProvider} from '../firebase';
import {PWAInstallButton} from './PWAInstallButton';

interface LoginViewProps {
  onError?: (msg: string) => void;
}

type AuthMode = 'login' | 'register' | 'reset';

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code || '')
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'ยังไม่ได้เปิดใช้งานระบบ Username/Password (Email/Password) ใน Firebase Console กรุณาเปิดใช้งานในเมนู Authentication > Sign-in method หรือกดเข้าสู่ระบบด้วย Google';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'ชื่อผู้ใช้/อีเมล หรือรหัสผ่านไม่ถูกต้อง (หากบัญชี Google ยังไม่เคยตั้งรหัสผ่าน กด "ตั้งรหัสผ่าน / ลืมรหัสผ่าน" ด้านล่างได้)';
    case 'auth/invalid-email':
      return 'รูปแบบอีเมลไม่ถูกต้อง กรุณากรอกอีเมลที่ผูกกับบัญชี (หรือใช้ชื่อผู้ใช้ admin สำหรับผู้ดูแลระบบหลัก)';
    case 'auth/email-already-in-use':
      return 'อีเมลนี้มีบัญชีอยู่ในระบบแล้ว กรุณากลับไปเข้าสู่ระบบ หรือกด "ลืมรหัสผ่าน" เพื่อตั้งรหัสผ่านใหม่';
    case 'auth/weak-password':
      return 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
    case 'auth/too-many-requests':
      return 'มีการลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
    case 'auth/network-request-failed':
      return 'ไม่สามารถเชื่อมต่อเครือข่ายได้ กรุณาตรวจสอบอินเทอร์เน็ตของคุณ';
    case 'auth/popup-closed-by-user':
      return 'ยกเลิกการเข้าสู่ระบบด้วย Google';
    default:
      return err instanceof Error
        ? err.message
        : 'ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง';
  }
}

export const LoginView: React.FC<LoginViewProps> = ({onError}) => {
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [fullname, setFullname] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const resolveLoginEmail = (rawInput: string): string | null => {
    const trimmed = rawInput.trim().toLowerCase();
    if (!trimmed) return null;
    if (trimmed === 'admin') {
      return SUPER_ADMIN_EMAIL.toLowerCase();
    }
    if (trimmed.includes('@')) {
      return trimmed;
    }
    return null;
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const resolvedEmail = resolveLoginEmail(identifier);
    if (!resolvedEmail) {
      const msg =
        'กรุณากรอกอีเมลที่ผูกกับบัญชี (เช่น name@gmail.com) หรือกรอก "admin" สำหรับผู้ดูแลระบบหลัก';
      setErrorMsg(msg);
      onError?.(msg);
      return;
    }

    setLoading(true);
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );

      if (authMode === 'login') {
        if (!password) {
          setErrorMsg('กรุณากรอกรหัสผ่าน');
          return;
        }
        await signInWithEmailAndPassword(auth, resolvedEmail, password);
      } else if (authMode === 'register') {
        if (!fullname.trim()) {
          setErrorMsg('กรุณากรอกชื่อ-นามสกุล');
          return;
        }
        if (password.length < 6) {
          setErrorMsg('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg('รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน');
          return;
        }
        const cred = await createUserWithEmailAndPassword(
          auth,
          resolvedEmail,
          password
        );
        await updateProfile(cred.user, {displayName: fullname.trim().slice(0, 120)});
        await sendEmailVerification(cred.user);
        setInfoMsg(
          `สร้างบัญชีและส่งลิงก์ยืนยันไปยัง ${resolvedEmail} แล้ว กรุณายืนยันอีเมลก่อนเข้าใช้งาน`
        );
      } else {
        await sendPasswordResetEmail(auth, resolvedEmail);
        setInfoMsg(
          `ส่งลิงก์ตั้ง/รีเซ็ตรหัสผ่านไปยัง ${resolvedEmail} เรียบร้อยแล้ว กรุณาตรวจสอบกล่องจดหมายของคุณ`
        );
      }
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setErrorMsg(msg);
      onError?.(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setErrorMsg(msg);
      onError?.(msg);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setAuthMode(next);
    setErrorMsg('');
    setInfoMsg('');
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
            <div className="w-full rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
              <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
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

              {/* Mode Switcher */}
              <div className="mt-5 grid grid-cols-3 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`rounded-lg py-2 transition-colors min-h-[36px] ${
                    authMode === 'login'
                      ? 'bg-white text-[#0F4C81] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`rounded-lg py-2 transition-colors min-h-[36px] ${
                    authMode === 'register'
                      ? 'bg-white text-[#0F4C81] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ลงทะเบียน
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className={`rounded-lg py-2 transition-colors min-h-[36px] ${
                    authMode === 'reset'
                      ? 'bg-white text-[#0F4C81] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ตั้งรหัสผ่าน
                </button>
              </div>

              <form onSubmit={handleCredentialsSubmit} className="mt-5 space-y-4">
                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      ชื่อ-นามสกุล
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullname}
                        onChange={(e) => setFullname(e.target.value)}
                        placeholder="เช่น นายสมชาย ใจดี"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none min-h-[44px]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {authMode === 'login'
                      ? 'ชื่อผู้ใช้ (admin) หรือ อีเมล'
                      : 'อีเมลที่ผูกกับบัญชี'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={
                        authMode === 'login'
                          ? 'admin หรือ name@gmail.com'
                          : 'name@gmail.com'
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none min-h-[44px]"
                    />
                  </div>
                </div>

                {authMode !== 'reset' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      รหัสผ่าน (Password)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete={
                          authMode === 'login' ? 'current-password' : 'new-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="กรอกรหัสผ่านอย่างน้อย 6 ตัวอักษร"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-11 py-2.5 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none min-h-[44px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      ยืนยันรหัสผ่าน
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="กรอกรหัสผ่านอีกครั้ง"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none min-h-[44px]"
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer select-none min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#0F4C81] focus:ring-[#0F4C81]"
                  />
                  <span>จดจำการเข้าสู่ระบบ (Auto Login / Remember Me)</span>
                </label>

                {errorMsg && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 leading-relaxed">
                    {errorMsg}
                  </div>
                )}

                {infoMsg && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 leading-relaxed">
                    {infoMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0C3E6B] disabled:opacity-60 transition-colors min-h-[46px]"
                >
                  <span>
                    {loading
                      ? 'กำลังดำเนินการ...'
                      : authMode === 'login'
                        ? 'เข้าสู่ระบบด้วยรหัสผ่าน'
                        : authMode === 'register'
                          ? 'สร้างบัญชีและส่งอีเมลยืนยัน'
                          : 'ส่งลิงก์ตั้ง/รีเซ็ตรหัสผ่าน'}
                  </span>
                </button>
              </form>

              {/* Divider */}
              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-medium text-slate-400">หรือ</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors min-h-[46px]"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>เข้าสู่ระบบด้วย Google</span>
              </button>

              <div className="mt-5 pt-4 border-t border-slate-100 space-y-1.5 text-xs text-slate-500">
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-[#00C853] shrink-0" />
                  <span>ผู้ดูแลระบบหลัก (Super Admin): นายกริชพิพัฒน์ สลับทอง</span>
                </div>
                <p>
                  หากต้องการเข้าสู่ระบบด้วยชื่อผู้ใช้และรหัสผ่านสำหรับบัญชี Google ที่มีอยู่ สามารถกดแท็บ &ldquo;ตั้งรหัสผ่าน&rdquo; เพื่อรับลิงก์ตั้งรหัสผ่านได้ทันที
                </p>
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
