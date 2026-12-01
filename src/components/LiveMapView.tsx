import React, {useEffect, useMemo, useRef, useState} from 'react';
import L from 'leaflet';
import {MapPin, Navigation} from 'lucide-react';
import {OFFICIAL_GEOFENCES} from '../constants/foundationData';
import {AttendanceRecord, GeofencePoint} from '../types';

interface LiveMapViewProps {
  attendance: AttendanceRecord[];
  geofences: GeofencePoint[];
}

export const LiveMapView: React.FC<LiveMapViewProps> = ({
  attendance,
  geofences,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceRecord['status']>('all');
  const activeGeofences = geofences.length > 0 ? geofences : OFFICIAL_GEOFENCES;

  const filteredAttendance = useMemo(() => {
    return attendance.filter((a) =>
      statusFilter === 'all' ? true : a.status === statusFilter
    );
  }, [attendance, statusFilter]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [13.562, 100.618],
      zoom: 12,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // Render 5 Official Geofences + 200m Circles
    activeGeofences.forEach((g) => {
      L.circle([g.latitude, g.longitude], {
        radius: g.radiusMeters,
        color: '#0F4C81',
        weight: 2,
        fillColor: '#1E88E5',
        fillOpacity: 0.14,
      }).addTo(layer);

      const checkpointIcon = L.divIcon({
        className: 'custom-geofence-pin',
        html: `<div style="background:#0F4C81;color:#fff;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25)">${g.code}</div>`,
        iconSize: [120, 26],
        iconAnchor: [60, 13],
      });

      L.marker([g.latitude, g.longitude], {icon: checkpointIcon})
        .bindPopup(
          `<div style="min-width:190px;font-family:sans-serif">
            <div style="font-weight:700;color:#0F4C81;font-size:13px">${g.name}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px">รหัสจุด: ${g.code}</div>
            <div style="font-size:11px;color:#475569">รัศมีอนุญาต: ${g.radiusMeters} เมตร</div>
            <div style="font-size:11px;color:#64748b;font-family:monospace;margin-top:4px">${g.latitude.toFixed(6)}, ${g.longitude.toFixed(6)}</div>
          </div>`
        )
        .addTo(layer);
    });

    // Render Personnel Attendance Pins
    filteredAttendance.slice(0, 150).forEach((rec) => {
      const pinColor =
        rec.status === 'on_time'
          ? '#00C853'
          : rec.status === 'checkout'
            ? '#1E88E5'
            : '#FF6D00';

      const statusText =
        rec.status === 'on_time'
          ? 'ตรงเวลา'
          : rec.status === 'late'
            ? 'มาสาย'
            : rec.status === 'checkout'
              ? 'ออกงาน'
              : 'ผิดพิกัด (นอกพื้นที่)';

      const staffIcon = L.divIcon({
        className: 'staff-pin',
        html: `<div style="width:16px;height:16px;border-radius:50%;background:${pinColor};border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35)"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });

      const safeName = rec.fullname.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safeDept = rec.department.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const timeStr = new Date(rec.clientTimestamp).toLocaleString('th-TH');

      const imgHtml =
        rec.photoUrl && rec.photoUrl.startsWith('data:image')
          ? `<img src="${rec.photoUrl}" alt="${safeName}" style="width:100%;max-height:130px;object-fit:cover;border-radius:8px;margin-top:8px;border:1px solid #e2e8f0" />`
          : '';

      L.marker([rec.latitude, rec.longitude], {icon: staffIcon})
        .bindPopup(
          `<div style="width:220px;font-family:sans-serif">
            <div style="font-weight:700;color:#0F172A;font-size:13px">${safeName}</div>
            <div style="font-size:11px;color:#475569">${safeDept}</div>
            <div style="margin-top:6px;font-size:11px;line-height:1.5">
              <div><strong>จุด:</strong> ${rec.locationName} (${rec.distanceMeters} ม.)</div>
              <div><strong>เวลา:</strong> ${timeStr}</div>
              <div><strong>สถานะ:</strong> <span style="color:${pinColor};font-weight:700">${statusText}</span></div>
            </div>
            ${imgHtml}
          </div>`,
          {maxWidth: 250}
        )
        .addTo(layer);
    });
  }, [activeGeofences, filteredAttendance]);

  const jumpTo = (lat: number, lng: number) => {
    mapRef.current?.setView([lat, lng], 16, {animate: true});
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            แผนที่รวมบุคลากรแบบเรียลไทม์ (Live Map Viewer)
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            แสดงจุด Geofence รัศมี 200 เมตร และตำแหน่งลงเวลาพร้อมภาพถ่ายลายน้ำล่าสุด ({filteredAttendance.length} รายการ)
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1">
          {[
            {id: 'all', label: 'ทั้งหมด'},
            {id: 'on_time', label: 'ตรงเวลา'},
            {id: 'late', label: 'มาสาย'},
            {id: 'out_of_range', label: 'ผิดพิกัด'},
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors min-h-[36px] whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Jump Bar to 5 Official Checkpoints */}
      <div className="flex flex-wrap items-center gap-2">
        {activeGeofences.map((g) => (
          <button
            key={g.code}
            type="button"
            onClick={() => jumpTo(g.latitude, g.longitude)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-[#0F4C81] hover:text-[#0F4C81] transition-colors min-h-[38px]"
          >
            <Navigation className="w-3.5 h-3.5 text-[#1E88E5]" />
            <span>{g.name}</span>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div ref={mapContainerRef} className="w-full h-[520px]" />
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-5 py-3 text-xs text-slate-600 bg-slate-50">
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#0F4C81]" />
              <span>ขอบเขตจุดลงเวลา (200 ม.)</span>
            </span>
            <span className="text-[#00C853] font-semibold">● ตรงเวลา</span>
            <span className="text-[#1E88E5] font-semibold">● ออกงาน</span>
            <span className="text-[#FF6D00] font-semibold">● มาสาย / นอกพื้นที่</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            OpenStreetMap · Leaflet
          </span>
        </div>
      </div>
    </div>
  );
};
