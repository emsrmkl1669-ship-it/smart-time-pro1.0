import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LocateFixed,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {OFFICIAL_GEOFENCES} from '../constants/foundationData';
import {createAttendanceRecord} from '../services/firestoreService';
import {
  AttendanceRecord,
  AttendanceType,
  FaceDetectionResult,
  GeofenceEvaluation,
  GeofencePoint,
  UserAccount,
  UserRole,
} from '../types';
import {
  captureAndWatermarkPhoto,
  detectFaceFromVideo,
} from '../utils/faceDetection';
import {
  evaluateGeofence,
  formatThaiDateTime,
  getDeviceName,
} from '../utils/geo';
import {enqueueOfflineAttendance} from '../utils/offlineDb';

interface CheckInViewProps {
  user: UserAccount;
  effectiveRole: UserRole;
  geofences: GeofencePoint[];
  isOnline: boolean;
  onCompleted: (msg: string, offlineQueued: boolean) => void;
  onOfflineQueueChange: () => void;
}

export const CheckInView: React.FC<CheckInViewProps> = ({
  user,
  effectiveRole,
  geofences,
  isOnline,
  onCompleted,
  onOfflineQueueChange,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [checkType, setCheckType] = useState<AttendanceType>('checkin');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [faceResult, setFaceResult] = useState<FaceDetectionResult>({
    detected: false,
    confidence: 0,
    reason: 'กำลังเปิดกล้องเพื่อตรวจจับใบหน้า...',
    detectorEngine: 'canvas-cv',
  });

  const [gpsCoords, setGpsCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [geoEval, setGeoEval] = useState<GeofenceEvaluation | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [capturedMeta, setCapturedMeta] = useState<{
    faceConfidence: number;
    isoStr: string;
  } | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
  } | null>(null);

  const deviceName = getDeviceName();
  const activeGeofences = geofences.length > 0 ? geofences : OFFICIAL_GEOFENCES;

  const startCamera = useCallback(async () => {
    setCameraError('');
    setCameraReady(false);
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: {ideal: 640},
          height: {ideal: 480},
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `ไม่สามารถเปิดกล้องสดได้: ${err.message}`
          : 'ไม่สามารถเข้าถึงกล้องได้ กรุณาอนุญาตการใช้กล้องในเบราว์เซอร์'
      );
    }
  }, []);

  const fetchGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError('อุปกรณ์นี้ไม่รองรับ GPS');
      return;
    }
    setGpsLoading(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setGpsCoords(coords);
        setGeoEval(
          evaluateGeofence(coords.latitude, coords.longitude, activeGeofences)
        );
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        setGpsError(
          `ไม่สามารถดึงพิกัด GPS ได้ (${err.message}) กรุณาเปิด Location / อนุญาตตำแหน่ง`
        );
      },
      {enableHighAccuracy: true, timeout: 12000, maximumAge: 5000}
    );
  }, [activeGeofences]);

  useEffect(() => {
    startCamera();
    fetchGps();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [startCamera, fetchGps]);

  // Continuous live face verification every 900ms
  useEffect(() => {
    if (!cameraReady || previewPhoto) return;
    let active = true;
    const interval = setInterval(async () => {
      if (!active || !videoRef.current) return;
      const res = await detectFaceFromVideo(videoRef.current);
      if (active) setFaceResult(res);
    }, 900);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [cameraReady, previewPhoto]);

  // Re-evaluate geofence if geofence list updates
  useEffect(() => {
    if (gpsCoords) {
      setGeoEval(
        evaluateGeofence(gpsCoords.latitude, gpsCoords.longitude, activeGeofences)
      );
    }
  }, [gpsCoords, activeGeofences]);

  const handleShutterCapture = async () => {
    setStatusMessage(null);
    if (!videoRef.current || !cameraReady) {
      setStatusMessage({
        type: 'error',
        text: 'กล้องสดยังไม่พร้อมใช้งาน กรุณารอสักครู่',
      });
      return;
    }

    const latestFace = await detectFaceFromVideo(videoRef.current);
    setFaceResult(latestFace);
    if (!latestFace.detected) {
      setStatusMessage({
        type: 'error',
        text: 'ไม่สามารถถ่ายภาพได้: ไม่พบใบหน้า กรุณาถ่ายภาพให้เห็นใบหน้าชัดเจน',
      });
      return;
    }

    const now = new Date();
    const {dateStr, timeStr, isoStr} = formatThaiDateTime(now);
    const lat = gpsCoords?.latitude ?? 0;
    const lng = gpsCoords?.longitude ?? 0;
    const acc = gpsCoords?.accuracy ?? 0;
    const locCode = geoEval?.nearest.code ?? 'GPS-PENDING';
    const locName = geoEval?.nearest.name ?? 'กำลังค้นหาพิกัด GPS';

    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 180);

    const watermarkedPhoto = captureAndWatermarkPhoto(videoRef.current, {
      dateStr,
      timeStr,
      latitude: lat,
      longitude: lng,
      accuracy: acc,
      locationCode: locCode,
      locationName: locName,
      fullname: user.fullname,
      deviceName,
    });

    setPreviewPhoto(watermarkedPhoto);
    setCapturedMeta({
      faceConfidence: latestFace.confidence,
      isoStr,
    });
    setStatusMessage({
      type: 'success',
      text: 'ถ่ายภาพพร้อมประทับลายน้ำเรียบร้อย กดปุ่มยืนยันด้านขวาเพื่อส่งข้อมูลลงเวลา',
    });
  };

  const handleCaptureAndSubmit = async (allowOutOfRangeReport = false) => {
    setStatusMessage(null);

    if (!gpsCoords || !geoEval) {
      setStatusMessage({
        type: 'error',
        text: 'ไม่พบพิกัด GPS กรุณากดอัปเดตพิกัดก่อนลงเวลา',
      });
      return;
    }

    // Strict Geofence Logic: if (distance <= 200) allowCheckin(); else denyCheckin();
    if (!geoEval.isWithinRadius && !allowOutOfRangeReport) {
      setStatusMessage({
        type: 'error',
        text: `ปฏิเสธการลงเวลา: คุณอยู่นอกพื้นที่ ${geoEval.nearest.name} (${geoEval.distanceMeters} เมตร > รัศมี ${geoEval.nearest.radiusMeters} เมตร)`,
      });
      return;
    }

    let finalPhoto = previewPhoto;
    let finalConfidence = capturedMeta?.faceConfidence ?? faceResult.confidence;
    let finalIso = capturedMeta?.isoStr;
    const now = new Date();

    if (!finalPhoto) {
      if (!videoRef.current || !cameraReady) {
        setStatusMessage({
          type: 'error',
          text: 'กล้องสดยังไม่พร้อมใช้งาน กรุณาเปิดกล้องก่อนลงเวลา',
        });
        return;
      }

      const latestFace = await detectFaceFromVideo(videoRef.current);
      setFaceResult(latestFace);
      if (!latestFace.detected) {
        setStatusMessage({
          type: 'error',
          text: 'ไม่สามารถลงเวลาได้: ไม่พบใบหน้า กรุณาถ่ายภาพให้เห็นใบหน้าชัดเจน',
        });
        return;
      }

      const {dateStr, timeStr, isoStr} = formatThaiDateTime(now);
      finalPhoto = captureAndWatermarkPhoto(videoRef.current, {
        dateStr,
        timeStr,
        latitude: gpsCoords.latitude,
        longitude: gpsCoords.longitude,
        accuracy: gpsCoords.accuracy,
        locationCode: geoEval.nearest.code,
        locationName: geoEval.nearest.name,
        fullname: user.fullname,
        deviceName,
      });
      finalConfidence = latestFace.confidence;
      finalIso = isoStr;
      setPreviewPhoto(finalPhoto);
      setCapturedMeta({faceConfidence: finalConfidence, isoStr});
    }

    setSubmitting(true);
    try {
      const isoStr = finalIso || now.toISOString();

      // Determine status (after 08:30 on checkin = late)
      const isLate =
        checkType === 'checkin' &&
        (now.getHours() > 8 || (now.getHours() === 8 && now.getMinutes() > 30));

      const status: AttendanceRecord['status'] = !geoEval.isWithinRadius
        ? 'out_of_range'
        : checkType === 'checkout'
          ? 'checkout'
          : isLate
            ? 'late'
            : 'on_time';

      const recordId = `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const recordPayload: Omit<AttendanceRecord, 'createdAt'> = {
        id: recordId,
        userId: user.uid,
        personnelId: user.personnelId || '',
        fullname: user.fullname,
        department: user.department,
        role: effectiveRole,
        type: checkType,
        photoUrl: finalPhoto,
        locationCode: geoEval.nearest.code,
        locationName: geoEval.nearest.name,
        latitude: gpsCoords.latitude,
        longitude: gpsCoords.longitude,
        accuracy: Math.round(gpsCoords.accuracy),
        distanceMeters: geoEval.distanceMeters,
        deviceName,
        faceConfidence: finalConfidence,
        clientTimestamp: isoStr,
        status,
        syncedFromOffline: !isOnline,
      };

      if (!isOnline) {
        await enqueueOfflineAttendance({
          localId: recordId,
          record: recordPayload,
          queuedAt: isoStr,
          syncStatus: 'pending',
        });
        onOfflineQueueChange();
        setStatusMessage({
          type: 'warning',
          text: `บันทึกโหมดออฟไลน์สำเร็จ (Pending Sync) ณ ${geoEval.nearest.name} · ระบบจะซิงค์ขึ้น Cloud อัตโนมัติเมื่อมีอินเทอร์เน็ต`,
        });
        onCompleted('บันทึกข้อมูลในคิวออฟไลน์สำเร็จ', true);
      } else {
        try {
          await createAttendanceRecord(recordPayload);
          setStatusMessage({
            type: 'success',
            text: `ลงเวลา${checkType === 'checkin' ? 'เข้างาน' : 'ออกงาน'}สำเร็จ ณ ${geoEval.nearest.name} (${geoEval.distanceMeters} ม.)`,
          });
          onCompleted('ลงเวลาสำเร็จ', false);
        } catch {
          // Network drop fallback -> queue offline so data is never lost
          await enqueueOfflineAttendance({
            localId: recordId,
            record: {...recordPayload, syncedFromOffline: true},
            queuedAt: isoStr,
            syncStatus: 'pending',
          });
          onOfflineQueueChange();
          setStatusMessage({
            type: 'warning',
            text: 'การเชื่อมต่อขัดข้อง ระบบบันทึกข้อมูลไว้ในคิวออฟไลน์ (Pending Sync) แล้ว',
          });
          onCompleted('บันทึกในคิวออฟไลน์สำรองเรียบร้อย', true);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Type Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            ลงเวลาปฏิบัติงานด้วยใบหน้าและพิกัด GPS
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            ถ่ายภาพจากกล้องสดเท่านั้น · ระบบตรวจสอบใบหน้าและรัศมี 200 เมตรอัตโนมัติ
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 self-start">
          <button
            type="button"
            onClick={() => setCheckType('checkin')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors min-h-[40px] whitespace-nowrap ${
              checkType === 'checkin'
                ? 'bg-[#0F4C81] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            ลงเวลาเข้างาน (Check-In)
          </button>
          <button
            type="button"
            onClick={() => setCheckType('checkout')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors min-h-[40px] whitespace-nowrap ${
              checkType === 'checkout'
                ? 'bg-[#1E88E5] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            ลงเวลาออกงาน (Check-Out)
          </button>
        </div>
      </div>

      {/* Main 2-Column Camera + GPS Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Camera & Face Detection */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Camera className="w-4 h-4 text-[#0F4C81]" />
              <span>กล้องสดตรวจสอบใบหน้า (ห้ามอัปโหลดจาก Gallery)</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPreviewPhoto(null);
                setCapturedMeta(null);
                startCamera();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E88E5] hover:underline min-h-[36px]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>รีเซ็ตกล้อง</span>
            </button>
          </div>

          <div className="relative overflow-hidden rounded-xl bg-slate-950 aspect-[4/3] flex items-center justify-center border border-slate-200">
            {previewPhoto ? (
              <img
                src={previewPhoto}
                alt="ภาพลงเวลาที่มีลายน้ำ"
                className="w-full h-full object-contain"
              />
            ) : cameraError ? (
              <div className="p-6 text-center text-white space-y-3">
                <XCircle className="w-10 h-10 text-[#FF6D00] mx-auto" />
                <p className="text-sm">{cameraError}</p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="rounded-lg bg-[#1E88E5] px-4 py-2 text-xs font-medium text-white"
                >
                  ลองเปิดกล้องอีกครั้ง
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                {/* Face guide oval */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-10">
                  <div
                    className={`w-44 h-56 sm:w-48 sm:h-60 rounded-[50%] border-2 transition-colors ${
                      faceResult.detected
                        ? 'border-[#00C853] shadow-[0_0_0_9999px_rgba(15,23,42,0.28)]'
                        : 'border-[#FF6D00] border-dashed shadow-[0_0_0_9999px_rgba(15,23,42,0.42)]'
                    }`}
                  />
                </div>

                {/* Shutter flash */}
                {shutterFlash && (
                  <div className="pointer-events-none absolute inset-0 bg-white/80 z-20" />
                )}

                {/* Live Shutter Button Overlay */}
                {cameraReady && (
                  <div className="absolute bottom-3 inset-x-0 z-10 flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleShutterCapture}
                      disabled={!faceResult.detected}
                      aria-label="กดชัตเตอร์ถ่ายภาพ"
                      title={
                        faceResult.detected
                          ? 'กดชัตเตอร์ถ่ายภาพ'
                          : 'กรุณาให้กล้องตรวจพบใบหน้าก่อนกดชัตเตอร์'
                      }
                      className={`group flex h-16 w-16 items-center justify-center rounded-full border-4 transition-transform active:scale-95 ${
                        faceResult.detected
                          ? 'border-white bg-white/25 hover:bg-white/35 shadow-lg cursor-pointer'
                          : 'border-white/40 bg-slate-900/40 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <span
                        className={`h-11 w-11 rounded-full transition-colors ${
                          faceResult.detected
                            ? 'bg-white group-hover:bg-emerald-50'
                            : 'bg-slate-300/60'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Face Verification Banner */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              faceResult.detected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {faceResult.detected ? (
                <CheckCircle2 className="w-5 h-5 text-[#00C853] shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[#FF6D00] shrink-0" />
              )}
              <span className="font-medium">{faceResult.reason}</span>
            </div>
            <span className="font-mono text-xs tabular-nums shrink-0 text-slate-600">
              {Math.round(faceResult.confidence * 100)}%
            </span>
          </div>

          {previewPhoto ? (
            <button
              type="button"
              onClick={() => {
                setPreviewPhoto(null);
                setCapturedMeta(null);
                setStatusMessage(null);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
            >
              ถ่ายภาพใหม่
            </button>
          ) : (
            <button
              type="button"
              disabled={!cameraReady || !faceResult.detected}
              onClick={handleShutterCapture}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C81] hover:bg-[#0C3E6B] disabled:bg-slate-200 disabled:text-slate-500 py-3 px-4 text-sm font-semibold text-white transition-colors min-h-[46px]"
            >
              <Camera className="w-4 h-4" />
              <span>กดชัตเตอร์ถ่ายภาพยืนยันตัวตน</span>
            </button>
          )}
        </div>

        {/* Right: GPS Geofence & Submit */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <LocateFixed className="w-4 h-4 text-[#0F4C81]" />
                <span>พิกัด GPS และจุดลงเวลา (Geofence 200m)</span>
              </div>
              <button
                type="button"
                onClick={fetchGps}
                disabled={gpsLoading}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1E88E5] hover:underline min-h-[36px]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                <span>ดึงพิกัดใหม่</span>
              </button>
            </div>

            {gpsError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
                {gpsError}
              </div>
            ) : gpsCoords && geoEval ? (
              <div className="space-y-3">
                <div
                  className={`rounded-xl border p-3.5 ${
                    geoEval.isWithinRadius
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-orange-200 bg-orange-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      จุดที่ใกล้ที่สุด
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        geoEval.isWithinRadius ? 'text-[#00C853]' : 'text-[#FF6D00]'
                      }`}
                    >
                      {geoEval.isWithinRadius
                        ? 'อยู่ในรัศมีอนุญาต (<= 200 ม.)'
                        : 'อยู่นอกรัศมี 200 เมตร'}
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-900">
                    {geoEval.nearest.name}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
                    <span>{geoEval.nearest.code}</span>
                    <span>ระยะห่าง {geoEval.distanceMeters.toLocaleString()} ม.</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <span className="block text-[11px] font-sans text-slate-500">
                      Latitude
                    </span>
                    <span className="font-semibold text-slate-900">
                      {gpsCoords.latitude.toFixed(7)}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <span className="block text-[11px] font-sans text-slate-500">
                      Longitude
                    </span>
                    <span className="font-semibold text-slate-900">
                      {gpsCoords.longitude.toFixed(7)}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <span className="block text-[11px] font-sans text-slate-500">
                      Accuracy
                    </span>
                    <span className="font-semibold text-slate-900">
                      ±{Math.round(gpsCoords.accuracy)} เมตร
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <span className="block text-[11px] font-sans text-slate-500">
                      Device Name
                    </span>
                    <span className="font-sans font-semibold text-slate-900 flex items-center gap-1 truncate">
                      <Smartphone className="w-3 h-3 shrink-0 text-slate-500" />
                      {deviceName}
                    </span>
                  </div>
                </div>

                {/* All 5 Checkpoints Distances */}
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-600">
                    ระยะห่างจาก 5 จุดลงเวลาทั้งหมด
                  </p>
                  {geoEval.allDistances.map(({point, distanceMeters}) => (
                    <div
                      key={point.code}
                      className="flex items-center justify-between text-xs py-1 border-b border-slate-50 last:border-0"
                    >
                      <span className="text-slate-700 truncate pr-2">{point.name}</span>
                      <span
                        className={`font-mono tabular-nums shrink-0 font-medium ${
                          distanceMeters <= point.radiusMeters
                            ? 'text-[#00C853]'
                            : 'text-slate-500'
                        }`}
                      >
                        {distanceMeters.toLocaleString()} ม.
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-500">
                กำลังค้นหาสัญญาณ GPS...
              </div>
            )}
          </div>

          {!isOnline && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <WifiOff className="w-4 h-4 text-[#FF6D00] shrink-0" />
              <span>
                คุณกำลังอยู่ในโหมดออฟไลน์ · ข้อมูลจะถูกบันทึกเป็น Pending Sync และอัปโหลดอัตโนมัติเมื่อออนไลน์
              </span>
            </div>
          )}

          {statusMessage && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${
                statusMessage.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : statusMessage.type === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={
                submitting ||
                (!previewPhoto && (!cameraReady || !faceResult.detected)) ||
                !gpsCoords ||
                !geoEval?.isWithinRadius
              }
              onClick={() => handleCaptureAndSubmit(false)}
              className="w-full rounded-xl bg-[#00C853] hover:bg-[#00B248] disabled:bg-slate-300 disabled:text-slate-500 py-3.5 px-5 text-sm font-bold text-white transition-colors min-h-[48px] shadow-xs"
            >
              {submitting
                ? 'กำลังประมวลผลลายน้ำและบันทึก...'
                : checkType === 'checkin'
                  ? 'ยืนยันลงเวลาเข้างาน (Check-In)'
                  : 'ยืนยันลงเวลาออกงาน (Check-Out)'}
            </button>

            {gpsCoords && geoEval && !geoEval.isWithinRadius && (
              <button
                type="button"
                disabled={
                  submitting ||
                  (!previewPhoto && (!cameraReady || !faceResult.detected))
                }
                onClick={() => handleCaptureAndSubmit(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#FF6D00] bg-orange-50 hover:bg-orange-100 disabled:opacity-50 py-3 px-4 text-xs font-semibold text-[#FF6D00] transition-colors min-h-[44px]"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>ส่งรายงานแจ้งเหตุนอกพื้นที่ ({geoEval.distanceMeters.toLocaleString()} ม.)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
