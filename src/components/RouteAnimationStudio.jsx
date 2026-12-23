import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Film,
  Sparkles,
  Maximize2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import {
  buildCumulativeKm,
  interpolatePositionAtKm,
  computeLiveTaximeterState
} from '../utils/navigationEngine';

// ============================================================================
// KADRAJ (ASPECT RATIO) ÖN AYARLARI — IMG_4658 / IMG_4659 TARZI
// ============================================================================
const ASPECT_PRESETS = [
  { id: '9:16', label: '9:16', width: 406, height: 720, iconW: 12, iconH: 20 },
  { id: '16:9', label: '16:9', width: 720, height: 406, iconW: 20, iconH: 12 },
  { id: '1:1', label: '1:1', width: 540, height: 540, iconW: 16, iconH: 16 },
  { id: '4:5', label: '4:5', width: 480, height: 600, iconW: 14, iconH: 18 },
  { id: '3:4', label: '3:4', width: 480, height: 640, iconW: 13, iconH: 17 }
];

const DURATION_PRESETS = [5, 10, 15, 30];

// Web Mercator Projeksiyon Yardımcıları
function latLngToWorldPx(lat, lng, zoom) {
  const sin = Math.sin((lat * Math.PI) / 180);
  const clampedSin = Math.max(-0.9999, Math.min(0.9999, sin));
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + clampedSin) / (1 - clampedSin)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function computeViewport(polyline, width, height) {
  if (!Array.isArray(polyline) || polyline.length === 0) {
    return { zoom: 8, centerWorld: latLngToWorldPx(40.5, 29.0, 8) };
  }
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const [lat, lng] of polyline) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  // Alt sinematik bant ve üst şehir rozeti için güvenli kenar boşlukları
  const padX = width * 0.16;
  const padTop = height * 0.14;
  const padBottom = height * 0.28;
  const availW = Math.max(80, width - padX * 2);
  const availH = Math.max(80, height - padTop - padBottom);

  let chosenZoom = 6;
  for (let z = 14; z >= 5; z--) {
    const pMin = latLngToWorldPx(maxLat, minLng, z);
    const pMax = latLngToWorldPx(minLat, maxLng, z);
    const spanW = Math.abs(pMax.x - pMin.x);
    const spanH = Math.abs(pMax.y - pMin.y);
    if (spanW <= availW && spanH <= availH) {
      chosenZoom = z;
      break;
    }
  }

  const pMin = latLngToWorldPx(maxLat, minLng, chosenZoom);
  const pMax = latLngToWorldPx(minLat, maxLng, chosenZoom);
  const midX = (pMin.x + pMax.x) / 2;
  // Alt metin bloğuna yer açmak için rotayı hafifçe yukarı merkeze kaydır
  const midY = (pMin.y + pMax.y) / 2 + (padBottom - padTop) * 0.35;

  return { zoom: chosenZoom, centerWorld: { x: midX, y: midY } };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawCityPill(ctx, text, x, y, width, { isStart = false } = {}) {
  ctx.save();
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 12;
  const pillW = metrics.width + padX * 2;
  const pillH = 26;
  const clampedX = Math.max(12 + pillW / 2, Math.min(width - 12 - pillW / 2, x));
  const rx = clampedX - pillW / 2;
  const ry = y - pillH / 2;

  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = isStart ? '#ffffff' : 'rgba(248, 250, 252, 0.94)';
  drawRoundedRect(ctx, rx, ry, pillW, pillH, 10);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, clampedX, y + 0.5);
  ctx.restore();
}

// 3D Üstten Görünümlü Dönen Araç / Mod Çizicisi (IMG_4659.gif Estetiği)
function drawTopDownVehicle(ctx, x, y, angleRad, visualType) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);

  // Gölge
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 5;

  if (visualType === 'truck') {
    // TIR / Kamyon (Çekici + Dorse)
    // Dorse
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, -28, -9, 34, 18, 3);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Çekici kafa (Turuncu/Kırmızı)
    ctx.fillStyle = '#ea580c';
    drawRoundedRect(ctx, 8, -8.5, 16, 17, 4);
    ctx.fill();
    // Ön cam
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, 16, -6.5, 5, 13, 2);
    ctx.fill();
    // Farlar
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(23, -6.5, 2, 3);
    ctx.fillRect(23, 3.5, 2, 3);
  } else if (visualType === 'bus') {
    // Şehirler Arası Otobüs (Travego / Tourismo tarzı)
    ctx.fillStyle = '#0284c7';
    drawRoundedRect(ctx, -25, -9, 50, 18, 5);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    // Tavan beyaz şerit & klima
    ctx.fillStyle = '#e0f2fe';
    drawRoundedRect(ctx, -18, -6.5, 34, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    drawRoundedRect(ctx, -6, -4, 12, 8, 2);
    ctx.fill();
    // Ön panoramik cam
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, 18, -7, 5, 14, 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(24, -6.5, 2, 3);
    ctx.fillRect(24, 3.5, 2, 3);
  } else if (visualType === 'ferry') {
    // Feribot / Deniz Otobüsü
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(10, -10, -20, -9);
    ctx.lineTo(-22, 0);
    ctx.lineTo(-20, 9);
    ctx.quadraticCurveTo(10, 10, 22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#0284c7';
    drawRoundedRect(ctx, -12, -5.5, 22, 11, 3);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, 6, -4.5, 5, 9, 2);
    ctx.fill();
  } else if (visualType === 'flight') {
    // Uçak
    ctx.fillStyle = '#ffffff';
    // Kanatlar
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(-8, -22);
    ctx.lineTo(-13, -22);
    ctx.lineTo(-5, -2);
    ctx.lineTo(-5, 2);
    ctx.lineTo(-13, 22);
    ctx.lineTo(-8, 22);
    ctx.lineTo(4, 2);
    ctx.closePath();
    ctx.fill();
    // Gövde
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kuyruk kanadı
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-21, -8);
    ctx.lineTo(-23, -8);
    ctx.lineTo(-19, 0);
    ctx.lineTo(-23, 8);
    ctx.lineTo(-21, 8);
    ctx.closePath();
    ctx.fill();
  } else if (visualType === 'train') {
    // YHT Hızlı Tren / Metro
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, -26, -7.5, 52, 15, 7);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#0d9488';
    ctx.fillRect(-20, -7.5, 36, 3);
    ctx.fillRect(-20, 4.5, 36, 3);
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, 16, -5.5, 7, 11, 4);
    ctx.fill();
  } else {
    // Turuncu 3D Üstten Görünümlü Otomobil (IMG_4659.gif stili)
    ctx.fillStyle = '#f97316';
    drawRoundedRect(ctx, -18, -9.5, 36, 19, 6);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    // Ön ve arka cam
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, -10, -7.2, 20, 14.4, 3);
    ctx.fill();
    // Krem/açık tavan
    ctx.fillStyle = '#fef3c7';
    drawRoundedRect(ctx, -6, -5.8, 12, 11.6, 2.5);
    ctx.fill();
    // Farlar & stoplar
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(16, -7.5, 2.2, 3.5);
    ctx.fillRect(16, 4, 2.2, 3.5);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-18.2, -7.5, 2, 3.5);
    ctx.fillRect(-18.2, 4, 2, 3.5);
  }

  ctx.restore();
}

function resolveVisualType(modeId, vehicleType) {
  if (modeId === 'intercity_flight') return 'flight';
  if (modeId === 'car_ferry' || modeId === 'sea_bus') return 'ferry';
  if (modeId === 'intercity_train') return 'train';
  if (modeId === 'public_transit' || modeId === 'hybrid_bus_taxi') return 'bus';
  if (vehicleType === 'truck') return 'truck';
  if (vehicleType === 'bus') return 'bus';
  return 'car';
}

function resolveModeBadgeText(modeId, vehicleType) {
  if (modeId === 'intercity_flight') return 'UÇAK';
  if (modeId === 'car_ferry') return 'FERİBOT';
  if (modeId === 'sea_bus') return 'DENİZ OTOBÜSÜ';
  if (modeId === 'intercity_train') return 'YHT TREN';
  if (modeId === 'public_transit') return 'OTOBÜS / METRO';
  if (modeId === 'park_and_ride') return 'PARK & DEVAM ET';
  if (modeId === 'hybrid_bus_taxi') return 'OTOBÜS + TAKSİ';
  if (modeId === 'pure_taxi') return 'TAKSİ';
  if (vehicleType === 'truck') return 'KAMYON / TIR';
  if (vehicleType === 'bus') return 'OTOBÜS';
  return 'ARABA';
}

function formatAnimDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

// ============================================================================
// ANA BİLEŞEN — ROUTE ANIMATION STUDIO (HIZLI ÖNİZLEME + TAM DIŞA AKTARMA)
// ============================================================================
export default function RouteAnimationStudio({
  itinerary,
  fromCity,
  toCity,
  fromDistrict,
  toDistrict,
  vehicleType = 'car',
  darkMode = true,
  compact = false,
  onOpenFullStudio
}) {
  const [aspectId, setAspectId] = useState(compact ? '16:9' : '9:16');
  const [exportFormat, setExportFormat] = useState('GIF'); // 'MP4' | 'WEBM' | 'GIF'
  const [durationSec, setDurationSec] = useState(10);
  const [showCostOverlay, setShowCostOverlay] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0); // 0..1
  const [tilesLoadedTick, setTilesLoadedTick] = useState(0);

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState(null); // { type: 'ok' | 'err', text: string }
  const [showExportModal, setShowExportModal] = useState(false);

  const canvasRef = useRef(null);
  const tileImagesRef = useRef(new Map());
  const progressRef = useRef(0);

  const preset = useMemo(
    () => ASPECT_PRESETS.find((a) => a.id === aspectId) || ASPECT_PRESETS[0],
    [aspectId]
  );

  const polyline = useMemo(() => {
    if (Array.isArray(itinerary?.polyline) && itinerary.polyline.length >= 2) {
      return itinerary.polyline;
    }
    return [
      [40.1885, 29.061],
      [41.0082, 28.9784]
    ];
  }, [itinerary]);

  const cumKm = useMemo(
    () => (Array.isArray(itinerary?.cumKm) && itinerary.cumKm.length === polyline.length
      ? itinerary.cumKm
      : buildCumulativeKm(polyline)),
    [itinerary, polyline]
  );

  const totalKm = Math.max(0.5, Number(itinerary?.totalDistanceKm || 10));
  const visualType = resolveVisualType(itinerary?.modeId, vehicleType);
  const modeBadge = resolveModeBadgeText(itinerary?.modeId, vehicleType);

  const isSameCity = fromCity === toCity;
  const startBadgeLabel = isSameCity ? fromDistrict || fromCity : fromCity;
  const endBadgeLabel = isSameCity ? toDistrict || toCity : toCity;
  const headlineText = `${startBadgeLabel} → ${endBadgeLabel}`;

  const viewport = useMemo(
    () => computeViewport(polyline, preset.width, preset.height),
    [polyline, preset.width, preset.height]
  );

  // Aynı origin tile proxy (/api/map/tile/z/x/y.png) ile harita karolarını yükle
  useEffect(() => {
    const { zoom, centerWorld } = viewport;
    const minTileX = Math.floor((centerWorld.x - preset.width / 2) / 256) - 1;
    const maxTileX = Math.floor((centerWorld.x + preset.width / 2) / 256) + 1;
    const minTileY = Math.floor((centerWorld.y - preset.height / 2) / 256) - 1;
    const maxTileY = Math.floor((centerWorld.y + preset.height / 2) / 256) + 1;
    const maxIndex = Math.pow(2, zoom) - 1;

    let cancelled = false;
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        if (tx < 0 || ty < 0 || tx > maxIndex || ty > maxIndex) continue;
        const key = `${zoom}/${tx}/${ty}`;
        if (tileImagesRef.current.has(key)) continue;

        const img = new Image();
        img.crossOrigin = 'anonymous';
        const entry = { img, loaded: false, failed: false, triedDirect: false };
        tileImagesRef.current.set(key, entry);

        img.onload = () => {
          entry.loaded = true;
          if (!cancelled) setTilesLoadedTick((t) => t + 1);
        };
        img.onerror = () => {
          if (!entry.triedDirect) {
            entry.triedDirect = true;
            img.src = `/api/map/tile/${zoom}/${tx}/${ty}.png?v=3`;
          } else {
            entry.failed = true;
          }
        };
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${zoom}/${ty}/${tx}`;
      }
    }
    return () => {
      cancelled = true;
    };
  }, [viewport, preset.width, preset.height]);

  // Belirli bir `t` (0..1) için tüm harita + dönen araç + alt HUD karesini çiz
  const drawFrame = useCallback(
    (ctx, width, height, t) => {
      const clampedT = Math.max(0, Math.min(1, t));
      const { zoom, centerWorld } = viewport;
      const toScreen = (lat, lng) => {
        const wpt = latLngToWorldPx(lat, lng, zoom);
        return {
          x: wpt.x - centerWorld.x + width / 2,
          y: wpt.y - centerWorld.y + height / 2
        };
      };

      // 1. Zemin harita arka planı (karolar yüklenene kadar sıcak harita tonu)
      ctx.fillStyle = '#a8d5f2';
      ctx.fillRect(0, 0, width, height);

      // 2. Gerçek OpenStreetMap karoları
      const minTileX = Math.floor((centerWorld.x - width / 2) / 256) - 1;
      const maxTileX = Math.floor((centerWorld.x + width / 2) / 256) + 1;
      const minTileY = Math.floor((centerWorld.y - height / 2) / 256) - 1;
      const maxTileY = Math.floor((centerWorld.y + height / 2) / 256) + 1;

      for (let tx = minTileX; tx <= maxTileX; tx++) {
        for (let ty = minTileY; ty <= maxTileY; ty++) {
          const entry = tileImagesRef.current.get(`${zoom}/${tx}/${ty}`);
          if (entry && entry.loaded) {
            const dx = Math.round(tx * 256 - centerWorld.x + width / 2);
            const dy = Math.round(ty * 256 - centerWorld.y + height / 2);
            ctx.drawImage(entry.img, dx, dy, 256, 256);
          }
        }
      }

      // 3. Planlanan tam güzergâh (kesik gri/koyu çizgi — IMG_4659.gif stili)
      const screenPts = polyline.map(([lat, lng]) => toScreen(lat, lng));
      if (screenPts.length >= 2) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(screenPts[0].x, screenPts[0].y);
        for (let i = 1; i < screenPts.length; i++) {
          ctx.lineTo(screenPts[i].x, screenPts[i].y);
        }
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.72)';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([7, 7]);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // 4. Kat edilen parlak rota izi + dönen araç pozisyonu
      const currentKm = clampedT * totalKm;
      const pos = interpolatePositionAtKm(polyline, cumKm, currentKm, totalKm);
      const aheadPos = interpolatePositionAtKm(
        polyline,
        cumKm,
        Math.min(totalKm, currentKm + Math.max(0.25, totalKm * 0.015)),
        totalKm
      );
      const curScr = toScreen(pos.lat, pos.lng);
      const aheadScr = toScreen(aheadPos.lat, aheadPos.lng);

      // Geçilen iz
      if (screenPts.length >= 2 && clampedT > 0.002) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(screenPts[0].x, screenPts[0].y);
        for (let i = 1; i < Math.min(pos.splitIndex, screenPts.length); i++) {
          ctx.lineTo(screenPts[i].x, screenPts[i].y);
        }
        ctx.lineTo(curScr.x, curScr.y);
        const trailColor =
          visualType === 'ferry' || visualType === 'flight'
            ? '#0284c7'
            : visualType === 'train'
            ? '#0d9488'
            : '#f97316';
        ctx.strokeStyle = trailColor;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = trailColor;
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Gişe / Köprü / İskele / Havalimanı Ara Noktaları
      for (const m of itinerary?.markers || []) {
        if (m.type === 'start' || m.type === 'end') continue;
        const ms = toScreen(m.lat, m.lng);
        ctx.save();
        ctx.beginPath();
        ctx.arc(ms.x, ms.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = m.type === 'toll' ? '#f59e0b' : m.type === 'ferry' || m.type === 'airport' ? '#0284c7' : '#0d9488';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      }

      // 6. Kalkış ve Varış Nokta Pinleri + Beyaz Şehir Rozetleri (IMG_4659.gif stili)
      const startScr = screenPts[0];
      const endScr = screenPts[screenPts.length - 1];

      // Başlangıç noktası
      ctx.save();
      ctx.beginPath();
      ctx.arc(startScr.x, startScr.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();

      // Hedef noktası (kırmızı/beyaz hedef halkası)
      ctx.save();
      ctx.beginPath();
      ctx.arc(endScr.x, endScr.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 6;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.beginPath();
      ctx.arc(endScr.x, endScr.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.restore();

      drawCityPill(ctx, startBadgeLabel, startScr.x, startScr.y - 26, width, { isStart: true });
      drawCityPill(ctx, endBadgeLabel, endScr.x, endScr.y + 26, width, { isStart: false });

      // 7. Dönen 3D Üstten Görünümlü Araç / Mod İkonu
      let headingRad = 0;
      if (Math.hypot(aheadScr.x - curScr.x, aheadScr.y - curScr.y) > 0.5) {
        headingRad = Math.atan2(aheadScr.y - curScr.y, aheadScr.x - curScr.x);
      } else if (screenPts.length >= 2) {
        const last = screenPts[screenPts.length - 1];
        const prev = screenPts[screenPts.length - 2];
        headingRad = Math.atan2(last.y - prev.y, last.x - prev.x);
      }
      drawTopDownVehicle(ctx, curScr.x, curScr.y, headingRad, visualType);

      // 8. Alt Sinematik Karanlık Gradyan & Rota + Taksimetre Maliyet HUD'u
      const gradH = Math.max(115, height * 0.25);
      const grad = ctx.createLinearGradient(0, height - gradH, 0, height);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.72)');
      grad.addColorStop(1, 'rgba(9, 13, 24, 0.94)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, height - gradH, width, gradH);

      const telemetry = computeLiveTaximeterState(itinerary, currentKm, {
        includeOwnership: false
      });

      const padSide = Math.max(18, width * 0.055);
      const barY = height - 28;
      const titleY = barY - 22;
      const metaY = titleY - 26;

      // Üst Meta Satırı: "01 / 01 • ARABA" solda, mesafe + canlı maliyet sağda
      ctx.save();
      ctx.font = '800 12px Inter, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`01 / 01  •  ${modeBadge}`, padSide, metaY);

      ctx.textAlign = 'right';
      const rightMetrics = showCostOverlay
        ? `${formatAnimDistance(currentKm)}  •  ${Math.round(telemetry.liveCashTotal).toLocaleString('tr-TR')} ₺`
        : formatAnimDistance(currentKm);
      ctx.fillStyle = '#34d399';
      ctx.fillText(rightMetrics, width - padSide, metaY);

      // Ana Başlık: "Bursa → İstanbul"
      const titleSize = width < 440 ? 24 : 28;
      ctx.font = `900 ${titleSize}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(headlineText, padSide, titleY);

      // İlerleme Çubuğu
      const barW = width - padSide * 2;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      drawRoundedRect(ctx, padSide, barY, barW, 4, 2);
      ctx.fill();

      ctx.fillStyle = '#f97316';
      drawRoundedRect(ctx, padSide, barY, Math.max(4, barW * clampedT), 4, 2);
      ctx.fill();

      // Alt Filigran
      ctx.font = '600 9px Inter, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.7)';
      ctx.textAlign = 'center';
      ctx.fillText('Yol Parası  •  OpenStreetMap', width / 2, height - 10);
      ctx.restore();
    },
    [
      viewport,
      polyline,
      cumKm,
      totalKm,
      itinerary,
      startBadgeLabel,
      endBadgeLabel,
      visualType,
      modeBadge,
      headlineText,
      showCostOverlay
    ]
  );

  // Canlı Önizleme Animasyon Döngüsü (requestAnimationFrame)
  useEffect(() => {
    let rafId = null;
    let lastTs = null;

    const renderNow = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      drawFrame(ctx, preset.width, preset.height, progressRef.current);
    };

    if (!isPlaying || exporting) {
      renderNow();
      return;
    }

    const tick = (ts) => {
      if (lastTs != null) {
        const dt = (ts - lastTs) / 1000;
        const speed = compact ? 1 / 7 : 1 / Math.max(3, durationSec);
        let next = progressRef.current + dt * speed;
        if (next >= 1) next = 0; // Akıcı döngü
        progressRef.current = next;
        setProgress(next);
      }
      lastTs = ts;
      renderNow();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, exporting, durationSec, compact, preset.width, preset.height, drawFrame, tilesLoadedTick]);

  // Rota değişince animasyonu başa sar
  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
  }, [fromCity, toCity, itinerary?.modeId]);

  // ==========================================================================
  // GERÇEK GIF / WEBM / MP4 DIŞA AKTARMA MOTORU
  // ==========================================================================
  const handleExportMedia = async () => {
    const canvas = canvasRef.current;
    if (!canvas || exporting) return;

    setExporting(true);
    setExportProgress(0);
    setExportStatus(null);
    setIsPlaying(false);

    const fileBase = `yol-parasi-${fromCity.toLowerCase()}-${toCity.toLowerCase()}-${aspectId.replace(':', 'x')}`;

    try {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (exportFormat === 'GIF') {
        // Gerçek GIF kodlama (gifenc — 12 fps, IMG_4658.jpeg standardı)
        const fps = 12;
        const totalFrames = Math.max(24, Math.min(180, Math.round(durationSec * fps)));
        const delayMs = Math.round(1000 / fps);
        const gif = GIFEncoder();

        for (let i = 0; i <= totalFrames; i++) {
          const t = i / totalFrames;
          drawFrame(ctx, preset.width, preset.height, t);
          const { data } = ctx.getImageData(0, 0, preset.width, preset.height);
          const palette = quantize(data, 128);
          const index = applyPalette(data, palette);
          gif.writeFrame(index, preset.width, preset.height, { palette, delay: delayMs });

          if (i % 4 === 0 || i === totalFrames) {
            setExportProgress(Math.round((i / totalFrames) * 100));
            // UI nefes alsın
            await new Promise((r) => setTimeout(r, 0));
          }
        }

        gif.finish();
        const bytes = gif.bytes();
        const blob = new Blob([bytes], { type: 'image/gif' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileBase}.gif`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);

        setExportStatus({
          type: 'ok',
          text: `GIF hazırlandı ve indirildi (${preset.width}×${preset.height} · ${durationSec} sn · 12 fps).`
        });
      } else {
        // Video (WEBM / MP4) MediaRecorder ile gerçek zamanlı kayıt
        if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
          throw new Error('Tarayıcınız video kaydını desteklemiyor; GIF biçimini seçebilirsiniz.');
        }

        const preferMp4 = exportFormat === 'MP4';
        const candidates = preferMp4
          ? ['video/mp4;codecs=h264', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
          : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
        const mimeType = candidates.find((c) => MediaRecorder.isTypeSupported(c)) || '';
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

        const stream = canvas.captureStream(24);
        const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 2500000 } : undefined);
        const chunks = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        const donePromise = new Promise((resolve) => {
          recorder.onstop = resolve;
        });

        recorder.start();
        const totalMs = Math.max(3000, durationSec * 1000);
        const startPerf = performance.now();

        await new Promise((resolve) => {
          const stepRec = (now) => {
            const elapsed = now - startPerf;
            const t = Math.min(1, elapsed / totalMs);
            drawFrame(ctx, preset.width, preset.height, t);
            setExportProgress(Math.round(t * 100));
            if (t < 1) {
              requestAnimationFrame(stepRec);
            } else {
              resolve();
            }
          };
          requestAnimationFrame(stepRec);
        });

        recorder.stop();
        await donePromise;

        const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileBase}.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);

        setExportStatus({
          type: 'ok',
          text: `${ext.toUpperCase()} videosu oluşturuldu ve indirildi (${preset.width}×${preset.height} · ${durationSec} sn).`
        });
      }
    } catch (err) {
      setExportStatus({
        type: 'err',
        text: `Dışa aktarma sırasında hata: ${err.message}`
      });
    } finally {
      setExporting(false);
      setIsPlaying(true);
    }
  };

  // ==========================================================================
  // 1. KOMPAKT HIZLI ÖNİZLEME KARTI (ADIM 7 SONUÇ EKRANI İÇİN)
  // ==========================================================================
  if (compact) {
    return (
      <>
        <section
          className={`p-4 rounded-2xl border space-y-3 ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-orange-400 flex items-center gap-1.5">
                <Film className="w-4 h-4" />
                Hızlı Rota Animasyonu Önizleme ({headlineText})
              </div>
              <div className="text-[11px] opacity-70">
                Seçili konum ve aracınıza göre canlı harita animasyonu — tek tıkla GIF / Video indirin
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setAspectId((a) => (a === '16:9' ? '9:16' : '16:9'))}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold ${
                  darkMode ? 'bg-slate-950 border-slate-700 text-slate-300' : 'bg-slate-50 border-slate-300'
                }`}
              >
                {aspectId}
              </button>
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                title={isPlaying ? 'Duraklat' : 'Oynat'}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setShowExportModal(true)}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
              >
                <Download className="w-3.5 h-3.5" /> GIF / Video Dışa Aktar
              </button>
              {onOpenFullStudio && (
                <button
                  onClick={onOpenFullStudio}
                  className="p-1.5 rounded-lg border border-slate-700 hover:border-emerald-500 text-emerald-400"
                  title="Tam Animasyon Stüdyosunda Aç"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-center bg-slate-950/70 rounded-xl p-2 border border-slate-800/80">
            <canvas
              ref={canvasRef}
              width={preset.width}
              height={preset.height}
              className="rounded-xl shadow-xl max-h-72 w-auto h-auto object-contain"
            />
          </div>
        </section>

        {/* Adım 7'den Açılan Tam Dışa Aktarma Modalı (IMG_4658.jpeg stili) */}
        {showExportModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
            <div
              className={`w-full max-w-3xl rounded-3xl border shadow-2xl p-5 space-y-4 my-auto ${
                darkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black flex items-center gap-2">
                  <Film className="w-5 h-5 text-blue-500" /> Dışa Aktar — {headlineText}
                </h3>
                <button
                  onClick={() => setShowExportModal(false)}
                  className="p-2 rounded-full border border-slate-700 hover:bg-slate-800"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <RouteAnimationStudio
                itinerary={itinerary}
                fromCity={fromCity}
                toCity={toCity}
                fromDistrict={fromDistrict}
                toDistrict={toDistrict}
                vehicleType={vehicleType}
                darkMode={darkMode}
                compact={false}
              />
            </div>
          </div>
        )}
      </>
    );
  }

  // ==========================================================================
  // 2. TAM ANİMASYON & DIŞA AKTARMA STÜDYOSU (IMG_4658.jpeg & IMG_4659.gif)
  // ==========================================================================
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* SOL: CANLI HARİTA ROTA ANİMASYONU ÖNİZLEME */}
      <div className="lg:col-span-6 space-y-3">
        <div
          className={`p-3 rounded-2xl border flex flex-col items-center justify-center ${
            darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={preset.width}
            height={preset.height}
            className="rounded-2xl shadow-2xl max-h-[460px] w-auto h-auto object-contain"
          />
        </div>

        {/* Oynat / Duraklat / Başa Sar / Scrubber */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying((p) => !p)}
            disabled={exporting}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isPlaying ? 'Duraklat' : 'Önizle'}
          </button>
          <button
            onClick={() => {
              progressRef.current = 0;
              setProgress(0);
              setIsPlaying(true);
            }}
            disabled={exporting}
            className={`p-2 rounded-xl border ${
              darkMode ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-white border-slate-300'
            }`}
            title="Başa Sar"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={progress}
            onChange={(e) => {
              const v = Number(e.target.value);
              setIsPlaying(false);
              progressRef.current = v;
              setProgress(v);
            }}
            className="flex-1 accent-orange-500 cursor-pointer"
          />
          <span className="text-[11px] font-mono opacity-75 w-10 text-right">
            %{Math.round(progress * 100)}
          </span>
        </div>
      </div>

      {/* SAĞ: DIŞA AKTARMA KONTROL PANELİ (KADRAJ, DOSYA BİÇİMİ, SÜRE) */}
      <div
        className={`lg:col-span-6 p-5 rounded-2xl border space-y-5 ${
          darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/60 pb-3">
          <div>
            <div className="text-base font-black">{headlineText}</div>
            <div className="text-xs opacity-70 mt-0.5">
              {preset.width} × {preset.height} · {exportFormat === 'GIF' ? '12 fps' : '24 fps'} · {durationSec} sn · {modeBadge}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-400 text-[10px] font-black flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Konuma Göre
          </span>
        </div>

        {/* KADRAJ (ASPECT RATIO) */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold">Kadraj</div>
          <div className="grid grid-cols-5 gap-2">
            {ASPECT_PRESETS.map((a) => {
              const active = aspectId === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => setAspectId(a.id)}
                  className={`py-2.5 px-1.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition ${
                    active
                      ? 'border-blue-500 bg-blue-600/15 text-blue-400 ring-1 ring-blue-500/40'
                      : darkMode
                      ? 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <span
                    style={{ width: a.iconW, height: a.iconH }}
                    className={`rounded-sm border-2 inline-block ${
                      active ? 'border-blue-400' : 'border-current opacity-70'
                    }`}
                  />
                  <span className="text-[11px] font-extrabold">{a.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* DOSYA BİÇİMİ (MP4 / WEBM / GIF) */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold">Dosya biçimi</div>
          <div
            className={`grid grid-cols-3 gap-1.5 p-1 rounded-xl border ${
              darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
            }`}
          >
            {['MP4', 'WEBM', 'GIF'].map((fmt) => (
              <button
                key={fmt}
                onClick={() => setExportFormat(fmt)}
                className={`py-2 rounded-lg text-xs font-black transition ${
                  exportFormat === fmt
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
          <p className="text-[11px] opacity-65">
            {exportFormat === 'GIF'
              ? 'GIF için en uzun kenar 720 piksel, 12 fps; WhatsApp ve sosyal medyada doğrudan paylaşılır.'
              : 'Video kaydı 24 fps akıcı harita animasyonu olarak tarayıcıdan anında indirilir.'}
          </p>
        </div>

        {/* VİDEO SÜRESİ */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold">Video süresi</span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-black">
              {durationSec} sn
            </span>
          </div>
          <input
            type="range"
            min="3"
            max="30"
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value))}
            className="w-full accent-blue-500 cursor-pointer"
          />
          <div className="grid grid-cols-4 gap-2">
            {DURATION_PRESETS.map((sec) => (
              <button
                key={sec}
                onClick={() => setDurationSec(sec)}
                className={`py-2 rounded-xl border text-xs font-extrabold transition ${
                  durationSec === sec
                    ? 'border-blue-500 bg-blue-600/15 text-blue-400'
                    : darkMode
                    ? 'bg-slate-950 border-slate-800 text-slate-400'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                {sec} sn
              </button>
            ))}
          </div>
        </div>

        {/* CANLI MALİYET (TAKSİMETRE) GÖSTERGESİ TOGGLE */}
        <label className="flex items-center justify-between p-3 rounded-xl border border-slate-800/80 bg-slate-950/60 cursor-pointer text-xs">
          <span className="font-bold">Animasyon üzerinde canlı maliyet (₺) göster</span>
          <input
            type="checkbox"
            checked={showCostOverlay}
            onChange={(e) => setShowCostOverlay(e.target.checked)}
            className="accent-emerald-500 w-4 h-4"
          />
        </label>

        {/* OLUŞTUR VE İNDİR BUTONU */}
        <button
          onClick={handleExportMedia}
          disabled={exporting}
          className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition"
        >
          {exporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {exportFormat} oluşturuluyor... %{exportProgress}
            </>
          ) : (
            <>
              <Download className="w-4 h-4" /> {exportFormat} oluştur ve indir
            </>
          )}
        </button>

        {exportStatus && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              exportStatus.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {exportStatus.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{exportStatus.text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
