// ============================================================================
// YOL PARASI — RENK KODLU CANLI TRAFİK DURUMU, SIKIŞMA, BEKLEME & GECİKME MOTORU
// Mavi (Çok Akıcı) · Yeşil (Akıcı) · Sarı (Yoğun) · Kırmızı (Sıkışık) · Bordo (Bekleme)
// ============================================================================

export const TRAFFIC_SEVERITY_STYLES = {
  free_fast: {
    id: 'free_fast',
    label: 'Çok Akıcı',
    color: '#38bdf8', // Mavi (Açık otoyol / serbest akış)
    casing: '#0c4a6e',
    badgeBg: 'bg-sky-500/20 text-sky-300 border-sky-400/40'
  },
  free: {
    id: 'free',
    label: 'Akıcı',
    color: '#22c55e', // Yeşil (Normal akıcı trafik)
    casing: '#064e3b',
    badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
  },
  moderate: {
    id: 'moderate',
    label: 'Yoğun',
    color: '#facc15', // Sarı (Orta yoğun / yavaşlama)
    casing: '#713f12',
    badgeBg: 'bg-yellow-500/20 text-yellow-300 border-yellow-400/45'
  },
  heavy: {
    id: 'heavy',
    label: 'Sıkışık',
    color: '#ef4444', // Kırmızı (Sıkışık trafik / dur-kalk)
    casing: '#7f1d1d',
    badgeBg: 'bg-red-500/20 text-red-300 border-red-400/50'
  },
  jam: {
    id: 'jam',
    label: 'Dur-Kalk Bekleme',
    color: '#b91c1c', // Koyu Kırmızı / Bordo (Ağır sıkışma & bekleme)
    casing: '#450a0a',
    badgeBg: 'bg-rose-700/35 text-rose-200 border-rose-500/60'
  }
};

// Türkiye büyükşehirlerinde kronik yoğunluk / kavşak / gişe koridor anahtarları
const HOTSPOT_KEYWORDS = [
  'acemler',
  'mudanya',
  'izmir yolu',
  'ankara yolu',
  'heykel',
  'altıparmak',
  'd-100',
  'e-5',
  'e5',
  'tem',
  'boğaziçi',
  '15 temmuz',
  'fsm',
  'avrasya',
  'osmangazi',
  'gişe',
  'kavşak',
  'kavşağı',
  'köprü',
  'köprüsü',
  'kızılay',
  'eskişehir yolu',
  'konya yolu',
  'altınyol',
  'yeşildere',
  'konak',
  'gazi bulvarı',
  'dumlupınar',
  'atatürk cad',
  'istiklal',
  'mecidiyeköy',
  'kadıköy',
  'beşiktaş',
  'levent'
];

function haversineKmLocal(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getTimeOfDayCongestionFactor(nowDate = new Date()) {
  const h = nowDate.getHours() + nowDate.getMinutes() / 60;
  const day = nowDate.getDay(); // 0=Pazar, 6=Cumartesi
  const isWeekend = day === 0 || day === 6;

  if (h >= 23 || h < 6.2) return 0.12; // Gece açık yol
  if (!isWeekend && h >= 7.25 && h <= 9.75) return 0.85; // Sabah iş/okul zirvesi
  if (!isWeekend && h >= 17.0 && h <= 20.25) return 0.92; // Akşam iş çıkışı zirvesi
  if (h >= 11.75 && h <= 14.0) return 0.52; // Öğle yoğunluğu
  if (isWeekend && h >= 13.0 && h <= 19.5) return 0.62; // Hafta sonu AVM/sahil yoğunluğu
  return 0.42; // Normal gündüz
}

function findStepAtKm(steps = [], atKm = 0) {
  if (!Array.isArray(steps) || steps.length === 0) return null;
  let best = steps[0];
  for (let i = 0; i < steps.length; i++) {
    if ((Number(steps[i].atKm) || 0) <= atKm + 0.05) {
      best = steps[i];
    } else {
      break;
    }
  }
  return best;
}

export function analyzeRouteTraffic({
  polyline = [],
  steps = [],
  totalDistanceKm = 10,
  totalDurationMin = 15,
  trafficLevel = 'normal', // 'fluent' | 'normal' | 'heavy'
  fromCity = 'Bursa',
  toCity = 'İstanbul',
  liveSpeedKmh = 0,
  currentKm = 0,
  isRealGpsTracking = false,
  isNavigating = false,
  nowDate = new Date()
}) {
  if (!Array.isArray(polyline) || polyline.length < 2) {
    return {
      segments: [],
      hotspots: [],
      totalDelayMin: 0,
      totalWaitMin: 0,
      adjustedDurationMin: Math.max(1, Math.round(totalDurationMin || 1)),
      trafficFuelExtraPct: 0,
      overallTone: 'green',
      summaryLabel: 'Akıcı (+0 dk)',
      breakdown: { freeFastPct: 0, freePct: 100, moderatePct: 0, heavyPct: 0 }
    };
  }

  // Kümülatif mesafe dizisi
  const cum = [0];
  for (let i = 1; i < polyline.length; i++) {
    cum.push(cum[i - 1] + haversineKmLocal(polyline[i - 1][0], polyline[i - 1][1], polyline[i][0], polyline[i][1]));
  }
  const polyTotal = Math.max(0.05, cum[cum.length - 1]);
  const effTotalKm = Math.max(0.2, Number(totalDistanceKm) || polyTotal);
  const effBaseMin = Math.max(2, Number(totalDurationMin) || Math.round((effTotalKm / 45) * 60));

  const todFactor = getTimeOfDayCongestionFactor(nowDate);
  const levelBias = trafficLevel === 'fluent' ? -0.32 : trafficLevel === 'heavy' ? 0.36 : 0.04;
  const metroCities = ['İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya'];
  const metroBoost =
    fromCity === 'İstanbul' || toCity === 'İstanbul'
      ? 0.14
      : metroCities.includes(fromCity) || metroCities.includes(toCity)
      ? 0.06
      : -0.05;

  // Segment sayısı: kısa rotada 8-12, uzun rotada en fazla 22 temiz trafik şeridi
  const segCount = Math.min(22, Math.max(8, Math.round(effTotalKm <= 15 ? 10 : effTotalKm / 8)));
  const segments = [];
  let totalDelayMin = 0;
  let totalWaitSec = 0;

  let freeFastKm = 0;
  let freeKm = 0;
  let moderateKm = 0;
  let heavyKm = 0;

  for (let s = 0; s < segCount; s++) {
    const frac0 = s / segCount;
    const frac1 = (s + 1) / segCount;
    const startKm = Number((frac0 * effTotalKm).toFixed(2));
    const endKm = Number((frac1 * effTotalKm).toFixed(2));
    const midKm = (startKm + endKm) / 2;
    const segLenKm = Math.max(0.05, endKm - startKm);

    const targetC0 = frac0 * polyTotal;
    const targetC1 = frac1 * polyTotal;

    let idx0 = 0;
    let idx1 = polyline.length - 1;
    for (let i = 0; i < cum.length; i++) {
      if (cum[i] <= targetC0) idx0 = i;
      if (cum[i] >= targetC1) {
        idx1 = i;
        break;
      }
    }
    if (idx1 <= idx0) idx1 = Math.min(polyline.length - 1, idx0 + 1);
    const segPoly = polyline.slice(idx0, idx1 + 1);
    if (segPoly.length < 2) continue;

    const step = findStepAtKm(steps, midKm);
    const roadName = String(step?.roadOrLine || step?.title || 'Ana Yol').trim();
    const lowRoad = roadName.toLocaleLowerCase('tr-TR');

    // Adımın OSRM beklenen hızı
    const stepSpeedKmh =
      step && step.distanceKm > 0.05 && step.durationMin > 0.05
        ? (step.distanceKm / step.durationMin) * 60
        : (effTotalKm / effBaseMin) * 60;

    const isMotorway =
      /\bo-\d|\btem\b|otoyol|otoban|kuzey marmara/i.test(lowRoad) || stepSpeedKmh >= 88;
    const isTollOrBridge = step?.kind === 'toll' || /köprü|gişe|tünel|avrasya|osmangazi/i.test(lowRoad);
    const isJunctionOrRoundabout =
      step?.maneuverType === 'roundabout' ||
      step?.maneuverType === 'rotary' ||
      /kavşa|dönel|meydan|ışık/i.test(lowRoad);
    const isHotspotRoad = HOTSPOT_KEYWORDS.some((kw) => lowRoad.includes(kw));
    const isCityEntranceExit = frac0 < 0.22 || frac1 > 0.78;

    // Deterministik segment dalgalanması (her renderda zıplamaz!)
    const wave = Math.sin((s + 1) * 1.9 + effTotalKm * 0.17) * 0.16;

    let score = todFactor * 0.55 + levelBias + metroBoost + wave;
    if (isHotspotRoad) score += 0.22;
    if (isJunctionOrRoundabout) score += 0.18;
    if (isTollOrBridge) score += 0.24;
    if (isCityEntranceExit) score += 0.14;
    if (stepSpeedKmh < 32) score += 0.2;
    else if (stepSpeedKmh >= 85 && !isTollOrBridge) score -= 0.26;
    if (isMotorway && !isTollOrBridge && trafficLevel !== 'heavy') score -= 0.14;

    // Canlı GPS modunda aracın GERÇEK anlık hızı mevcut segmentin rengini doğrudan belirler!
    const isCurrentSegment = isNavigating && currentKm >= startKm - 0.15 && currentKm <= endKm + 0.25;
    if (isCurrentSegment && isRealGpsTracking && liveSpeedKmh > 0) {
      if (liveSpeedKmh <= 12) score = 0.96;
      else if (liveSpeedKmh <= 25) score = 0.8;
      else if (liveSpeedKmh <= 42 && !isMotorway) score = 0.58;
      else if (liveSpeedKmh >= 82) score = 0.08;
      else if (liveSpeedKmh >= 55) score = 0.25;
    }

    score = Math.max(0, Math.min(1, score));

    let severity = 'free';
    if (score >= 0.86) severity = 'jam';
    else if (score >= 0.68) severity = 'heavy';
    else if (score >= 0.48) severity = 'moderate';
    else if (score <= 0.2 && (isMotorway || stepSpeedKmh >= 65)) severity = 'free_fast';
    else severity = 'free';

    const style = TRAFFIC_SEVERITY_STYLES[severity];

    // Segment gecikme (dk) ve dur-kalk bekleme süresi (sn)
    const segBaseMin = (segLenKm / effTotalKm) * effBaseMin;
    const delayRatio =
      severity === 'jam'
        ? 1.15
        : severity === 'heavy'
        ? 0.72
        : severity === 'moderate'
        ? 0.34
        : 0;
    const segDelayMin = Number((segBaseMin * delayRatio).toFixed(2));
    const segWaitSec =
      severity === 'jam'
        ? Math.round(segDelayMin * 48)
        : severity === 'heavy'
        ? Math.round(segDelayMin * 36)
        : severity === 'moderate'
        ? Math.round(segDelayMin * 18)
        : 0;

    totalDelayMin += segDelayMin;
    totalWaitSec += segWaitSec;

    if (severity === 'free_fast') freeFastKm += segLenKm;
    else if (severity === 'free') freeKm += segLenKm;
    else if (severity === 'moderate') moderateKm += segLenKm;
    else heavyKm += segLenKm;

    const midPt = segPoly[Math.floor(segPoly.length / 2)];
    segments.push({
      id: `tr_${s}`,
      startKm,
      endKm,
      startPct: Number((frac0 * 100).toFixed(1)),
      endPct: Number((frac1 * 100).toFixed(1)),
      severity,
      color: style.color,
      casing: style.casing,
      label: style.label,
      roadName,
      delayMin: Number(segDelayMin.toFixed(1)),
      waitSec: segWaitSec,
      midCoord: midPt,
      polyline: segPoly
    });
  }

  const roundedDelay = Math.round(totalDelayMin);
  const roundedWaitMin = Math.round(totalWaitSec / 60);
  const adjustedDurationMin = Math.max(1, Math.round(effBaseMin + roundedDelay));

  const heavyRatio = heavyKm / effTotalKm;
  const modRatio = moderateKm / effTotalKm;
  const trafficFuelExtraPct = Math.round(heavyRatio * 22 + modRatio * 9);

  // En kritik 3 sıkışma / bekleme noktası (haritada +X dk rozeti olarak gösterilir)
  const hotspots = segments
    .filter((s) => (s.severity === 'heavy' || s.severity === 'jam' || s.delayMin >= 1.5) && s.midCoord)
    .sort((a, b) => b.delayMin - a.delayMin)
    .slice(0, 3)
    .map((s) => ({
      id: s.id,
      lat: s.midCoord[0],
      lng: s.midCoord[1],
      atKm: Number(((s.startKm + s.endKm) / 2).toFixed(1)),
      severity: s.severity,
      color: s.color,
      label: s.label,
      roadName: s.roadName,
      delayMin: Math.max(1, Math.round(s.delayMin))
    }));

  const overallTone =
    roundedDelay >= 8 || heavyRatio >= 0.25
      ? 'red'
      : roundedDelay >= 3 || modRatio + heavyRatio >= 0.28
      ? 'yellow'
      : freeFastKm / effTotalKm >= 0.45
      ? 'blue'
      : 'green';

  const summaryLabel =
    overallTone === 'red'
      ? `Sıkışık (+${roundedDelay} dk)`
      : overallTone === 'yellow'
      ? `Orta Yoğun (+${roundedDelay} dk)`
      : overallTone === 'blue'
      ? `Çok Akıcı (+${roundedDelay} dk)`
      : `Akıcı (+${roundedDelay} dk)`;

  return {
    segments,
    hotspots,
    totalDelayMin: roundedDelay,
    totalWaitMin: roundedWaitMin,
    adjustedDurationMin,
    trafficFuelExtraPct,
    overallTone,
    summaryLabel,
    breakdown: {
      freeFastPct: Math.round((freeFastKm / effTotalKm) * 100),
      freePct: Math.round((freeKm / effTotalKm) * 100),
      moderatePct: Math.round((moderateKm / effTotalKm) * 100),
      heavyPct: Math.round((heavyKm / effTotalKm) * 100)
    }
  };
}

// Canlı navigasyonda aracın önündeki 2.5 km içinde sarı/kırmızı yoğunluk varsa anlık uyarı üretir
export function findAheadTrafficAlert(trafficReport, currentKm = 0) {
  const segs = trafficReport?.segments;
  if (!Array.isArray(segs) || segs.length === 0) return null;

  for (const seg of segs) {
    if (seg.endKm <= currentKm + 0.04) continue;
    const isCongested = seg.severity === 'heavy' || seg.severity === 'jam' || (seg.severity === 'moderate' && seg.delayMin >= 1.5);
    if (!isCongested) continue;

    const distKm = Math.max(0, Number((seg.startKm - currentKm).toFixed(2)));
    if (distKm <= 2.5) {
      return {
        inSegment: currentKm >= seg.startKm,
        distKm,
        severity: seg.severity,
        color: seg.color,
        label: seg.label,
        roadName: seg.roadName,
        delayMin: Math.max(1, Math.round(seg.delayMin)),
        waitMin: Math.max(1, Math.round((seg.waitSec || 60) / 60))
      };
    }
  }
  return null;
}

// Kalan rota için (currentKm'den hedefe kadar) renkli trafik segmentlerini döndürür
export function getRemainingTrafficSegments(trafficReport, currentKm = 0) {
  const segs = trafficReport?.segments;
  if (!Array.isArray(segs) || segs.length === 0) return [];

  const result = [];
  for (const seg of segs) {
    if (seg.endKm <= currentKm + 0.02) continue;
    if (seg.startKm >= currentKm) {
      result.push(seg);
    } else if (Array.isArray(seg.polyline) && seg.polyline.length >= 2) {
      const span = Math.max(0.05, seg.endKm - seg.startKm);
      const frac = Math.min(0.95, Math.max(0, (currentKm - seg.startKm) / span));
      const sliceIdx = Math.min(seg.polyline.length - 2, Math.floor(frac * (seg.polyline.length - 1)));
      const partialPoly = seg.polyline.slice(sliceIdx);
      if (partialPoly.length >= 2) {
        result.push({ ...seg, polyline: partialPoly });
      }
    }
  }
  return result;
}
