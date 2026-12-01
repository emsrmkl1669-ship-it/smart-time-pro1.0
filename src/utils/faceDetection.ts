import {FaceDetectionResult} from '../types';
import {APP_NAME, ORGANIZATION_NAME} from '../constants/foundationData';

interface MediaPipeDetectorLike {
  detect: (video: HTMLVideoElement) => {detections?: Array<{categories?: Array<{score?: number}>}>};
}

let mediaPipeDetector: MediaPipeDetectorLike | null = null;
let mediaPipeInitAttempted = false;

async function tryInitMediaPipe(): Promise<MediaPipeDetectorLike | null> {
  if (mediaPipeDetector) return mediaPipeDetector;
  if (mediaPipeInitAttempted) return null;
  mediaPipeInitAttempted = true;

  try {
    const vision = await import('@mediapipe/tasks-vision');
    const filesetResolver = await vision.FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
    );
    const detector = await vision.FaceDetector.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
        delegate: 'GPU',
      },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.55,
    });
    mediaPipeDetector = detector as unknown as MediaPipeDetectorLike;
    return mediaPipeDetector;
  } catch {
    return null;
  }
}

function analyzeCanvasFaceFallback(video: HTMLVideoElement): FaceDetectionResult {
  const w = 160;
  const h = 120;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) {
    return {
      detected: false,
      confidence: 0,
      reason: 'ไม่สามารถประมวลผลภาพจากกล้องได้',
      detectorEngine: 'canvas-cv',
    };
  }

  ctx.drawImage(video, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  // Inspect central face region (x: 25%..75%, y: 15%..80%)
  let skinPixels = 0;
  let totalCenter = 0;
  let lumSum = 0;
  let lumSqSum = 0;
  let leftLum = 0;
  let rightLum = 0;
  let upperEyesLum = 0;
  let cheekLum = 0;

  for (let y = 18; y < 96; y++) {
    for (let x = 40; x < 120; x++) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      lumSum += lum;
      lumSqSum += lum * lum;
      totalCenter++;

      if (x < 80) leftLum += lum;
      else rightLum += lum;

      if (y >= 32 && y <= 50) upperEyesLum += lum;
      if (y >= 54 && y <= 76) cheekLum += lum;

      // YCbCr skin chrominance bounds across diverse skin tones
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 175 && lum > 40) {
        skinPixels++;
      }
    }
  }

  const meanLum = lumSum / Math.max(1, totalCenter);
  const variance = lumSqSum / Math.max(1, totalCenter) - meanLum * meanLum;
  const skinRatio = skinPixels / Math.max(1, totalCenter);
  const halfPixels = totalCenter / 2;
  const symmetryDiff = Math.abs(leftLum / halfPixels - rightLum / halfPixels);

  // Reject pitch-black covered lens or overexposed white wall
  if (meanLum < 25) {
    return {
      detected: false,
      confidence: 0.05,
      reason: 'ภาพมืดเกินไป กรุณาเปิดไฟหรือหันกล้องในที่มีแสงสว่าง',
      detectorEngine: 'canvas-cv',
    };
  }

  if (variance < 180) {
    return {
      detected: false,
      confidence: 0.12,
      reason: 'ไม่พบใบหน้า (พื้นผิวเรียบหรือกล้องถูกบัง) กรุณาถ่ายภาพให้เห็นใบหน้าชัดเจน',
      detectorEngine: 'canvas-cv',
    };
  }

  if (skinRatio < 0.14 || symmetryDiff > 65) {
    return {
      detected: false,
      confidence: Number(Math.min(0.45, skinRatio * 2).toFixed(2)),
      reason: 'ไม่พบใบหน้าในกรอบกล้อง กรุณาวางใบหน้าให้อยู่กึ่งกลางเฟรม',
      detectorEngine: 'canvas-cv',
    };
  }

  const eyeCheekContrast = Math.abs(cheekLum - upperEyesLum) / Math.max(1, totalCenter * 0.25);
  const confidence = Math.min(0.96, 0.65 + skinRatio * 0.45 + Math.min(0.15, eyeCheekContrast / 100));

  return {
    detected: true,
    confidence: Number(confidence.toFixed(2)),
    reason: 'ตรวจพบใบหน้าชัดเจน พร้อมลงเวลา',
    detectorEngine: 'canvas-cv',
  };
}

export async function detectFaceFromVideo(video: HTMLVideoElement): Promise<FaceDetectionResult> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return {
      detected: false,
      confidence: 0,
      reason: 'กำลังรอสัญญาณภาพจากกล้อง...',
      detectorEngine: 'canvas-cv',
    };
  }

  // 1. Try MediaPipe FaceDetector if online and initialized
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    const mp = await tryInitMediaPipe();
    if (mp) {
      try {
        const res = mp.detect(video);
        const top = res.detections?.[0];
        const score = top?.categories?.[0]?.score ?? 0;
        if (top && score >= 0.55) {
          return {
            detected: true,
            confidence: Number(score.toFixed(2)),
            reason: 'ตรวจพบใบหน้าผ่าน MediaPipe Face Detection',
            detectorEngine: 'mediapipe',
          };
        }
        return {
          detected: false,
          confidence: Number(score.toFixed(2)),
          reason: 'ไม่พบใบหน้า กรุณาถ่ายภาพให้เห็นใบหน้าชัดเจน',
          detectorEngine: 'mediapipe',
        };
      } catch {
        // Fallback smoothly if WebGL/WASM frame fails
      }
    }
  }

  // 2. Try native Chromium Shape Detection API if available
  const NativeFaceDetector = (window as unknown as {FaceDetector?: new (opts?: unknown) => {detect: (img: HTMLVideoElement) => Promise<Array<unknown>>}}).FaceDetector;
  if (NativeFaceDetector) {
    try {
      const detector = new NativeFaceDetector({fastMode: true, maxDetectedFaces: 2});
      const faces = await detector.detect(video);
      if (faces.length > 0) {
        return {
          detected: true,
          confidence: 0.92,
          reason: 'ตรวจพบใบหน้าชัดเจน',
          detectorEngine: 'browser-native',
        };
      }
      return {
        detected: false,
        confidence: 0,
        reason: 'ไม่พบใบหน้า กรุณาถ่ายภาพให้เห็นใบหน้าชัดเจน',
        detectorEngine: 'browser-native',
      };
    } catch {
      // Fallback to local canvas detector
    }
  }

  // 3. Deterministic offline-capable Canvas CV detector
  return analyzeCanvasFaceFallback(video);
}

export interface WatermarkPayload {
  dateStr: string;
  timeStr: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  locationCode: string;
  locationName: string;
  fullname: string;
  deviceName: string;
}

export function captureAndWatermarkPhoto(
  video: HTMLVideoElement,
  watermark: WatermarkPayload
): string {
  const targetWidth = 560;
  const aspect = video.videoHeight > 0 && video.videoWidth > 0 ? video.videoHeight / video.videoWidth : 0.75;
  const targetHeight = Math.round(targetWidth * aspect);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  // Mirror selfie frame naturally
  ctx.save();
  ctx.translate(targetWidth, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
  ctx.restore();

  // Burn watermark strip at bottom of image
  const stripHeight = 116;
  const yStart = targetHeight - stripHeight;
  const grad = ctx.createLinearGradient(0, yStart - 20, 0, targetHeight);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  grad.addColorStop(0.25, 'rgba(15, 23, 42, 0.78)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, yStart - 20, targetWidth, stripHeight + 20);

  // Brand accent bar
  ctx.fillStyle = '#1E88E5';
  ctx.fillRect(14, yStart + 8, 4, stripHeight - 20);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
  ctx.fillText(`${APP_NAME.toUpperCase()}  ·  ${ORGANIZATION_NAME}`, 26, yStart + 24);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 13px "Noto Sans Thai", sans-serif';
  ctx.fillText(watermark.fullname, 26, yStart + 44);

  ctx.fillStyle = '#93C5FD';
  ctx.font = '500 12px "IBM Plex Mono", monospace';
  ctx.fillText(
    `${watermark.dateStr}  ${watermark.timeStr}   |   ${watermark.locationCode}`,
    26,
    yStart + 66
  );

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 11px "IBM Plex Mono", monospace';
  ctx.fillText(
    `GPS: ${watermark.latitude.toFixed(7)}, ${watermark.longitude.toFixed(7)} (±${Math.round(watermark.accuracy)}m)`,
    26,
    yStart + 84
  );

  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 11px "IBM Plex Mono", sans-serif';
  ctx.fillText(`${watermark.locationName} · ${watermark.deviceName}`, 26, yStart + 102);

  return canvas.toDataURL('image/jpeg', 0.72);
}

export function compressImageFile(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas error'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => reject(new Error('Image load error'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}
