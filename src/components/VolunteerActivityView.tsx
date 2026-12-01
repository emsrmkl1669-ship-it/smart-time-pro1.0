import React, {useState} from 'react';
import {Camera, FileText, MapPin, PlusCircle, Send} from 'lucide-react';
import {OFFICIAL_GEOFENCES} from '../constants/foundationData';
import {createVolunteerActivity} from '../services/firestoreService';
import {UserAccount, VolunteerActivity} from '../types';
import {compressImageFile} from '../utils/faceDetection';
import {enqueueOfflineActivity} from '../utils/offlineDb';

interface VolunteerActivityViewProps {
  user: UserAccount;
  isAdminView: boolean;
  activities: VolunteerActivity[];
  isOnline: boolean;
  onOfflineQueueChange: () => void;
}

export const VolunteerActivityView: React.FC<VolunteerActivityViewProps> = ({
  user,
  isAdminView,
  activities,
  isOnline,
  onOfflineQueueChange,
}) => {
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [locationCode, setLocationCode] = useState(OFFICIAL_GEOFENCES[0].code);
  const [photoUrl, setPhotoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 640);
      setPhotoUrl(compressed);
    } catch {
      setNotice('ไม่สามารถประมวลผลรูปภาพได้ กรุณาเลือกไฟล์รูปใหม่');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !detail.trim()) return;
    setSubmitting(true);
    setNotice('');

    let lat: number | undefined;
    let lng: number | undefined;
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 5000,
        });
      });
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
    } catch {
      // Optional GPS for activity log
    }

    const actId = `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const payload = {
      id: actId,
      userId: user.uid,
      fullname: user.fullname,
      title: title.trim(),
      detail: detail.trim(),
      locationCode,
      ...(typeof lat === 'number' ? {latitude: lat} : {}),
      ...(typeof lng === 'number' ? {longitude: lng} : {}),
      photoUrl: photoUrl || '',
    };

    try {
      if (!isOnline) {
        await enqueueOfflineActivity({
          localId: actId,
          activity: payload,
          queuedAt: new Date().toISOString(),
          syncStatus: 'pending',
        });
        onOfflineQueueChange();
        setNotice('บันทึกกิจกรรมลงในคิวออฟไลน์สำเร็จ (Pending Sync)');
      } else {
        await createVolunteerActivity(payload);
        setNotice('บันทึกกิจกรรมอาสาสมัครเรียบร้อย');
      }
      setTitle('');
      setDetail('');
      setPhotoUrl('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          บันทึกกิจกรรมและภารกิจอาสาสมัคร
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          {isAdminView
            ? 'แสดงรายงานภารกิจกู้ชีพ-กู้ภัยและกิจกรรมอาสาสมัครทั้งหมดในระบบ'
            : 'บันทึกภารกิจของคุณพร้อมแนบภาพถ่ายปฏิบัติงาน (ดูเฉพาะข้อมูลของคุณ)'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <PlusCircle className="w-4 h-4 text-[#0F4C81]" />
            <span>บันทึกกิจกรรมใหม่</span>
          </div>

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              {notice}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              หัวข้อภารกิจ / กิจกรรม *
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น ออกเหตุช่วยเหลือผู้ประสบอุบัติเหตุ ถนนสุขุมวิท"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F4C81] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              จุดปฏิบัติงานใกล้เคียง
            </label>
            <select
              value={locationCode}
              onChange={(e) => setLocationCode(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              {OFFICIAL_GEOFENCES.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.name} ({g.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายละเอียดการปฏิบัติงาน *
            </label>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="ระบุเวลา รายละเอียดเหตุการณ์ การปฐมพยาบาล หรือการส่งต่อโรงพยาบาล..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F4C81] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              แนบรูปภาพกิจกรรม (ถ่ายภาพหรือเลือกภาพภารกิจ)
            </label>
            <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs font-medium text-slate-600 hover:border-[#0F4C81] hover:text-[#0F4C81] cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>{photoUrl ? 'เปลี่ยนรูปภาพกิจกรรม' : 'ถ่ายภาพ / แนบรูปภารกิจ'}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </label>
            {photoUrl && (
              <img
                src={photoUrl}
                alt="ตัวอย่างภาพกิจกรรม"
                className="mt-3 w-full max-h-48 object-cover rounded-xl border border-slate-200"
              />
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C81] py-3 px-4 text-sm font-semibold text-white hover:bg-[#0C3E6B] disabled:opacity-60 min-h-[44px]"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'กำลังบันทึก...' : 'ส่งรายงานกิจกรรม'}</span>
          </button>
        </form>

        {/* Activity Feed */}
        <div className="lg:col-span-7 space-y-4">
          {activities.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              ยังไม่มีบันทึกกิจกรรมอาสาสมัคร
            </div>
          ) : (
            activities.map((act) => (
              <div
                key={act.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{act.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{act.fullname}</span>
                      {act.locationCode && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <MapPin className="w-3 h-3 text-[#1E88E5]" />
                            {act.locationCode}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {act.detail}
                </p>
                {act.photoUrl && (
                  <img
                    src={act.photoUrl}
                    alt={act.title}
                    className="w-full max-h-64 object-cover rounded-xl border border-slate-200"
                  />
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
