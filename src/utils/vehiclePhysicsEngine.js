// ============================================================================
// YOL PARASI — ARAÇ SÜRÜŞ FİZİĞİ, VİTES ARALIKLARI, MOTOR DEVRİ (RPM),
// DUR-KALK / RÖLANTİ, AERODİNAMİK HIZ & YOKUŞ EĞİMİ TÜKETİM MOTORU
// ============================================================================

export const TRANSMISSION_PROFILES = {
  manual_5: {
    id: 'manual_5',
    label: '5 İleri Manuel',
    shortLabel: '5M',
    gears: 5,
    maxSpeeds: [0, 32, 58, 90, 128, 195],
    shiftUpNormal: [0, 22, 42, 66, 92, 999],
    ratios: [0, 3.58, 1.95, 1.32, 0.96, 0.74]
  },
  manual_6: {
    id: 'manual_6',
    label: '6 İleri Manuel',
    shortLabel: '6M',
    gears: 6,
    maxSpeeds: [0, 28, 52, 80, 110, 148, 215],
    shiftUpNormal: [0, 20, 38, 60, 84, 112, 999],
    ratios: [0, 3.68, 2.02, 1.35, 0.98, 0.77, 0.63]
  },
  auto_6: {
    id: 'auto_6',
    label: '6 İleri Otomatik (EAT6/Tam Oto.)',
    shortLabel: '6A',
    gears: 6,
    maxSpeeds: [0, 28, 52, 82, 112, 152, 220],
    shiftUpNormal: [0, 18, 36, 58, 82, 108, 999],
    ratios: [0, 3.8, 2.1, 1.38, 1.0, 0.76, 0.62]
  },
  auto_7_8: {
    id: 'auto_7_8',
    label: '7–8 İleri DSG / DCT / EAT8 / ZF8',
    shortLabel: '7-8A',
    gears: 7,
    maxSpeeds: [0, 24, 44, 68, 94, 124, 162, 230],
    shiftUpNormal: [0, 16, 30, 48, 68, 92, 118, 999],
    ratios: [0, 3.9, 2.25, 1.48, 1.06, 0.81, 0.65, 0.54]
  },
  cvt_hybrid: {
    id: 'cvt_hybrid',
    label: 'CVT / e-CVT Hibrit (Kademesiz)',
    shortLabel: 'CVT',
    gears: 1,
    isCvt: true,
    maxSpeeds: [0, 200],
    shiftUpNormal: [0, 999],
    ratios: [0, 1.0]
  },
  ev_single: {
    id: 'ev_single',
    label: 'Elektrikli Tek Vites (EV)',
    shortLabel: 'EV',
    gears: 1,
    isEv: true,
    maxSpeeds: [0, 210],
    shiftUpNormal: [0, 999],
    ratios: [0, 1.0]
  },
  truck_12: {
    id: 'truck_12',
    label: '12 İleri Ağır Vasıta / Otobüs',
    shortLabel: '12A',
    gears: 8,
    maxSpeeds: [0, 14, 24, 36, 48, 62, 78, 94, 120],
    shiftUpNormal: [0, 11, 20, 31, 43, 56, 70, 84, 999],
    ratios: [0, 6.2, 4.4, 3.1, 2.2, 1.6, 1.2, 0.92, 0.76]
  }
};

export const SHIFT_STYLES = {
  eco: {
    id: 'eco',
    label: 'Ekonomik',
    desc: 'Erken vites (1.800–2.200 d/d)',
    shiftSpeedScale: 0.86,
    fuelMultiplier: 0.93
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    desc: 'Dengeli vites (2.200–2.800 d/d)',
    shiftSpeedScale: 1.0,
    fuelMultiplier: 1.0
  },
  sport: {
    id: 'sport',
    label: 'Yüksek Devir',
    desc: 'Geç vites (3.200–4.200 d/d)',
    shiftSpeedScale: 1.22,
    fuelMultiplier: 1.14
  }
};

export function inferDefaultPhysicsConfig(vehicle = {}) {
  const fuel = String(vehicle.fuel || 'benzin').toLowerCase();
  const vType = String(vehicle.vehicleType || 'car').toLowerCase();
  const eng = String(vehicle.engineName || '').toLowerCase();

  const isEv = vType === 'ev' || fuel.includes('elektrik');
  const isDiesel = fuel === 'motorin';
  const isHybrid = /hibrit|hybrid|e-cvt|e-tech|e-power|dm-i/i.test(eng);
  const isHeavy = vType === 'truck' || vType === 'bus';
  const isMoto = vType === 'moto';

  let transmission = 'manual_6';
  if (isEv) transmission = 'ev_single';
  else if (isHeavy) transmission = 'truck_12';
  else if (isHybrid || /cvt|multidrive/i.test(eng)) transmission = 'cvt_hybrid';
  else if (/dsg|dct|edc|eat8|zf8|9g|s tronic|7 ileri|8 ileri/i.test(eng)) transmission = 'auto_7_8';
  else if (/otomatik|eat6|auto|tiptronic|easytronic|mmt/i.test(eng)) transmission = 'auto_6';
  else if (isMoto) transmission = /scooter|pcx|nmax|xmax|forza|dio|activa|vespa/i.test(`${vehicle.model || ''} ${eng}`) ? 'cvt_hybrid' : 'manual_6';
  else if (/1\.3|1\.4 fire|1\.0 sce|0\.9|1\.2/i.test(eng)) transmission = 'manual_5';

  const redlineRpm = isEv
    ? 14000
    : isHeavy
    ? 2400
    : isDiesel
    ? 4600
    : isMoto
    ? 9500
    : 6400;
  const idleRpm = isEv ? 0 : isHeavy ? 620 : isDiesel ? 780 : isMoto ? 1350 : 820;

  return {
    transmission,
    shiftStyle: 'normal',
    startStopEnabled: isHybrid || isEv || /mhev|e-tsi|etsi|202[0-6]/i.test(`${vehicle.yearGroup || ''} ${eng}`),
    physicsEnabled: true,
    slopeEnabled: true,
    idleRpm,
    redlineRpm,
    ...(vehicle.physicsConfig || {})
  };
}

export function getGearSpeedBands(vehicle = {}) {
  const cfg = inferDefaultPhysicsConfig(vehicle);
  const prof = TRANSMISSION_PROFILES[cfg.transmission] || TRANSMISSION_PROFILES.manual_6;
  const style = SHIFT_STYLES[cfg.shiftStyle] || SHIFT_STYLES.normal;
  const isDiesel = vehicle.fuel === 'motorin';
  const isHeavy = vehicle.vehicleType === 'truck' || vehicle.vehicleType === 'bus';

  if (prof.isEv) {
    return [
      {
        gear: 'D (EV)',
        minKmh: 0,
        maxKmh: 180,
        rpmRange: '0 – 12.500 d/d',
        note: 'Tek vites elektrik motoru · İnişte rejenerasyon'
      }
    ];
  }
  if (prof.isCvt) {
    return [
      {
        gear: 'D (CVT)',
        minKmh: 0,
        maxKmh: 185,
        rpmRange: isDiesel ? '1.300 – 2.900 d/d' : '1.400 – 3.400 d/d',
        note: 'Kademesiz oran · Şehir içinde en verimli devir bandı'
      }
    ];
  }

  const bands = [];
  const scale = style.shiftSpeedScale;
  const optLow = isHeavy ? 1100 : isDiesel ? 1500 : 1750;
  const optHigh = isHeavy ? 1650 : isDiesel ? Math.round(2300 * scale) : Math.round(2750 * scale);

  for (let g = 1; g <= prof.gears; g++) {
    const prevCut = g === 1 ? 0 : Math.round(prof.shiftUpNormal[g - 1] * scale * 0.85);
    const nextCut =
      g === prof.gears
        ? prof.maxSpeeds[g]
        : Math.round(prof.shiftUpNormal[g] * scale);
    bands.push({
      gear: `${g}. Vites`,
      minKmh: prevCut,
      maxKmh: nextCut,
      rpmRange: `${optLow.toLocaleString('tr-TR')} – ${optHigh.toLocaleString('tr-TR')} d/d`,
      note:
        g === 1
          ? 'Kalkış & dur-kalk'
          : g === prof.gears
          ? 'Otoyol ekonomik seyir'
          : g === 2
          ? 'Mahalle & yoğun trafik'
          : 'Şehir içi / akıcı sürüş'
    });
  }
  return bands;
}

export function estimateGearAndRpm(speedKmh, vehicle = {}, gradePct = 0, accelMs2 = 0) {
  const cfg = inferDefaultPhysicsConfig(vehicle);
  const prof = TRANSMISSION_PROFILES[cfg.transmission] || TRANSMISSION_PROFILES.manual_6;
  const style = SHIFT_STYLES[cfg.shiftStyle] || SHIFT_STYLES.normal;
  const v = Math.max(0, Number(speedKmh) || 0);
  const isDiesel = vehicle.fuel === 'motorin';
  const isHeavy = vehicle.vehicleType === 'truck' || vehicle.vehicleType === 'bus';
  const isMoto = vehicle.vehicleType === 'moto';

  if (prof.isEv) {
    const evRpm = Math.round(v * 68);
    return {
      gearLabel: v < 1 ? 'P/N' : 'D',
      gearNum: v < 1 ? 0 : 1,
      rpm: evRpm,
      redlineRpm: cfg.redlineRpm,
      rpmZone: v < 1 ? 'idle' : v <= 95 ? 'eco' : v <= 125 ? 'optimal' : 'high',
      rpmFuelFactor: 1.0
    };
  }

  if (v < 2.5) {
    return {
      gearLabel: 'N',
      gearNum: 0,
      rpm: cfg.startStopEnabled ? 0 : cfg.idleRpm,
      redlineRpm: cfg.redlineRpm,
      rpmZone: 'idle',
      rpmFuelFactor: 1.0
    };
  }

  if (prof.isCvt) {
    const loadBoost = Math.max(0, gradePct) * 140 + Math.max(0, accelMs2) * 420;
    const baseRpm = (isMoto ? 3400 : 1250) + v * (isMoto ? 36 : 16) + loadBoost;
    const rpm = Math.round(Math.min(cfg.redlineRpm * 0.92, Math.max(cfg.idleRpm, baseRpm)));
    const highThreshold = isMoto ? 6800 : 3200;
    const rpmZone = rpm > highThreshold ? 'high' : rpm <= (isMoto ? 4800 : 2100) ? 'eco' : 'optimal';
    const rpmFuelFactor = rpm > highThreshold ? 1.12 : rpmZone === 'eco' ? 0.96 : 1.0;
    return {
      gearLabel: 'CVT',
      gearNum: 1,
      rpm,
      redlineRpm: cfg.redlineRpm,
      rpmZone,
      rpmFuelFactor
    };
  }

  // Yokuş yukarı veya sert ivmelenmede vites düşürme / geç büyütme davranışı
  const loadShiftScale =
    style.shiftSpeedScale *
    (gradePct >= 4 ? 1.16 : gradePct >= 2 ? 1.07 : 1.0) *
    (accelMs2 >= 1.1 ? 1.15 : 1.0);

  let gear = 1;
  for (let g = 1; g < prof.gears; g++) {
    if (v >= prof.shiftUpNormal[g] * loadShiftScale) {
      gear = g + 1;
    } else {
      break;
    }
  }

  const ratio = prof.ratios[gear] || 1.0;
  // Yaklaşık tekerlek çevresi + son dişli sabiti ile gerçekçi devir hesabı
  const finalDriveK = isHeavy ? 20.5 : isDiesel ? 29.5 : isMoto ? 58 : 34.5;
  const rawRpm = v * ratio * finalDriveK + Math.max(0, accelMs2) * 180;
  const rpm = Math.round(
    Math.min(cfg.redlineRpm * 0.96, Math.max(cfg.idleRpm + 200, rawRpm))
  );

  const ecoMax = isHeavy ? 1450 : isDiesel ? 2100 : isMoto ? 5000 : 2450;
  const optMax = isHeavy ? 1750 : isDiesel ? 2700 : isMoto ? 6500 : 3200;
  const highMax = isHeavy ? 2100 : isDiesel ? 3400 : isMoto ? 8000 : 4400;

  let rpmZone = 'optimal';
  let rpmFuelFactor = 1.0;
  if (rpm <= ecoMax) {
    rpmZone = 'eco';
    rpmFuelFactor = 0.96;
  } else if (rpm <= optMax) {
    rpmZone = 'optimal';
    rpmFuelFactor = 1.0;
  } else if (rpm <= highMax) {
    rpmZone = 'high';
    rpmFuelFactor = 1.11;
  } else {
    rpmZone = 'redline';
    rpmFuelFactor = 1.24;
  }

  return {
    gearLabel: `${gear}.V`,
    gearNum: gear,
    rpm,
    redlineRpm: cfg.redlineRpm,
    rpmZone,
    rpmFuelFactor
  };
}

export function computeLivePhysicsConsumption({
  speedKmh = 0,
  accelMs2 = 0,
  gradePct = 0,
  stopAndGoIntensity = 0, // 0..1
  vehicle = {},
  fuelPrice = 78.4,
  baseCityCons = null,
  baseHighwayCons = null
}) {
  const cfg = inferDefaultPhysicsConfig(vehicle);
  const style = SHIFT_STYLES[cfg.shiftStyle] || SHIFT_STYLES.normal;
  const v = Math.max(0, Number(speedKmh) || 0);
  const fuel = String(vehicle.fuel || 'benzin');
  const isEv = fuel.includes('elektrik') || vehicle.vehicleType === 'ev';
  const isHybrid = /hibrit|hybrid|e-cvt|e-tech|e-power|dm-i/i.test(String(vehicle.engineName || ''));
  const isHeavy = vehicle.vehicleType === 'truck' || vehicle.vehicleType === 'bus';
  const isMoto = vehicle.vehicleType === 'moto';
  const isVan = vehicle.vehicleType === 'van';

  const cityCons = Math.max(1, Number(baseCityCons ?? vehicle.cityCons) || 6.8);
  const hwyCons = Math.max(1, Number(baseHighwayCons ?? vehicle.highwayCons) || 5.0);
  const cargoTons = Math.max(0, Number(vehicle.cargoTons) || 0);
  const extraPerTon = Number(vehicle.extraLPerTon) || (isHeavy ? 0.45 : 0.65);

  const gearInfo = estimateGearAndRpm(v, vehicle, gradePct, accelMs2);

  // 1. Rölanti tüketimi (dururken motor çalışıyorsa saatlik yakıt / klima kWh)
  let idleUnitsPerHour = isEv
    ? 0.9
    : isHeavy
    ? 2.1
    : isMoto
    ? 0.25
    : fuel === 'motorin'
    ? 0.58
    : fuel === 'lpg'
    ? 0.88
    : 0.74;
  if (!isEv && (cfg.startStopEnabled || isHybrid)) {
    idleUnitsPerHour *= 0.3; // Start-Stop / Hibrit dururken motoru kapatır
  }
  const idleCostPerSec = (idleUnitsPerHour / 3600) * (Number(fuelPrice) || 0);

  if (v < 2.5) {
    return {
      isIdle: true,
      isEv,
      idleUnitsPerHour: Number(idleUnitsPerHour.toFixed(2)),
      idleCostPerSec,
      instantUnitsPer100: 0,
      instantCostPerKm: 0,
      aeroMultiplier: 1,
      gradeMultiplier: 1,
      stopGoMultiplier: 1,
      totalMultiplier: 1,
      activeTag: cfg.startStopEnabled && !isEv ? 'Start-Stop' : 'Rölanti',
      gradePct: Number((gradePct || 0).toFixed(1)),
      ...gearInfo
    };
  }

  // 2. Temel tüketim harmanı (hız 0–55 şehir içi, 55–85 geçiş, 85+ şehir dışı baz)
  const blend = Math.max(0, Math.min(1, (v - 45) / 40));
  const baseWithCargo = cityCons * (1 - blend) + hwyCons * blend + cargoTons * extraPerTon;

  if (!cfg.physicsEnabled) {
    const instantCostPerKm = (baseWithCargo / 100) * fuelPrice;
    return {
      isIdle: false,
      isEv,
      idleUnitsPerHour: Number(idleUnitsPerHour.toFixed(2)),
      idleCostPerSec: 0,
      instantUnitsPer100: Number(baseWithCargo.toFixed(2)),
      instantCostPerKm,
      aeroMultiplier: 1,
      gradeMultiplier: 1,
      stopGoMultiplier: 1,
      totalMultiplier: 1,
      activeTag: v <= 60 ? 'Şehir İçi' : 'Şehir Dışı',
      gradePct: Number((gradePct || 0).toFixed(1)),
      ...gearInfo
    };
  }

  // 3. Yüksek Hız Aerodinamik Direnci (F_d ~ v^2)
  const optimalCruiseKmh = isHeavy ? 76 : isVan ? 80 : isMoto ? 72 : 86;
  const dragCoeff = isHeavy ? 0.56 : isVan ? 0.44 : isMoto ? 0.42 : isEv ? 0.38 : 0.34;
  let aeroMultiplier = 1.0;
  if (v > optimalCruiseKmh) {
    const excess = (v - optimalCruiseKmh) / 45;
    aeroMultiplier = 1 + dragCoeff * excess * excess;
  }

  // 4. Dur-Kalk (Stop-and-Go) & Hızlanma Atalet Cezası
  const clampedAccel = Math.max(0, Math.min(3.5, Number(accelMs2) || 0));
  const lowSpeedCongestion = v <= 18 ? 0.24 : v <= 30 ? 0.12 : 0;
  const stopGoPenalty = Math.min(0.42, lowSpeedCongestion + Math.max(0, Math.min(1, stopAndGoIntensity)) * 0.22 + clampedAccel * 0.11);
  const stopGoMultiplier = isEv || isHybrid ? 1 + stopGoPenalty * 0.45 : 1 + stopGoPenalty;

  // 5. Yokuş Yukarı / Yokuş Aşağı (Eğim % — potansiyel enerji & cut-off/rejenerasyon)
  const gPct = cfg.slopeEnabled ? Math.max(-12, Math.min(14, Number(gradePct) || 0)) : 0;
  const massFactor = 1 + (cargoTons / Math.max(1, Number(vehicle.maxPayloadTons) || 2)) * (isHeavy ? 0.48 : 0.22);
  let gradeMultiplier = 1.0;
  if (gPct > 0.4) {
    gradeMultiplier = Math.min(2.45, 1 + gPct * 0.088 * massFactor);
  } else if (gPct < -0.7) {
    if (isEv || isHybrid) {
      // Elektrikli ve hibritte yokuş aşağı rejeneratif geri kazanım (net tüketim düşer)
      gradeMultiplier = Math.max(0.05, 1 + gPct * 0.14);
    } else {
      // İçten yanmalı araçta viteste yokuş aşağı inerken yakıt kesme (cut-off)
      gradeMultiplier = Math.max(0.18, 1 + gPct * 0.135);
    }
  }

  const totalMultiplier = aeroMultiplier * stopGoMultiplier * gradeMultiplier * gearInfo.rpmFuelFactor * style.fuelMultiplier;
  const instantUnitsPer100 = Math.max(0.4, baseWithCargo * totalMultiplier);
  const instantCostPerKm = (instantUnitsPer100 / 100) * (Number(fuelPrice) || 0);

  let activeTag = 'Ekonomik';
  if (gPct >= 2.2) activeTag = `Yokuş +%${gPct.toFixed(1)}`;
  else if (gPct <= -2.0) activeTag = isEv || isHybrid ? `İniş Rej. %${gPct.toFixed(1)}` : `İniş Cut-Off`;
  else if (stopAndGoIntensity >= 0.45 || v <= 20) activeTag = 'Dur-Kalk';
  else if (v >= 122) activeTag = 'Yüksek Hız';
  else if (gearInfo.rpmZone === 'high' || gearInfo.rpmZone === 'redline') activeTag = 'Yüksek Devir';

  return {
    isIdle: false,
    isEv,
    idleUnitsPerHour: Number(idleUnitsPerHour.toFixed(2)),
    idleCostPerSec: 0,
    instantUnitsPer100: Number(instantUnitsPer100.toFixed(2)),
    instantCostPerKm,
    aeroMultiplier: Number(aeroMultiplier.toFixed(2)),
    gradeMultiplier: Number(gradeMultiplier.toFixed(2)),
    stopGoMultiplier: Number(stopGoMultiplier.toFixed(2)),
    totalMultiplier: Number(totalMultiplier.toFixed(2)),
    activeTag,
    gradePct: Number(gPct.toFixed(1)),
    ...gearInfo
  };
}

// ============================================================================
// OPEN-METEO CANLI ROTA YÜKSEKLİK & EĞİM PROFİLİ (ÜCRETSİZ, API ANAHTARSIZ)
// ============================================================================
const ELEVATION_CACHE = new Map();

function haversineKmFast(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchRouteElevationProfile(polyline = [], totalDistanceKm = 0) {
  if (!Array.isArray(polyline) || polyline.length < 2) return null;
  const first = polyline[0];
  const last = polyline[polyline.length - 1];
  const key = `${first[0].toFixed(3)},${first[1].toFixed(3)}->${last[0].toFixed(3)},${last[1].toFixed(3)}_${Math.round(totalDistanceKm)}`;
  if (ELEVATION_CACHE.has(key)) return ELEVATION_CACHE.get(key);

  const sampleCount = Math.min(22, Math.max(6, Math.round(totalDistanceKm / 3) + 4));
  const samples = [];
  let cumKm = 0;
  const cumArr = [0];
  for (let i = 1; i < polyline.length; i++) {
    cumKm += haversineKmFast(polyline[i - 1][0], polyline[i - 1][1], polyline[i][0], polyline[i][1]);
    cumArr.push(cumKm);
  }
  const actualTotal = Math.max(0.2, cumKm);

  for (let s = 0; s < sampleCount; s++) {
    const idx = Math.min(polyline.length - 1, Math.round((s / (sampleCount - 1)) * (polyline.length - 1)));
    samples.push({
      lat: Number(polyline[idx][0].toFixed(5)),
      lng: Number(polyline[idx][1].toFixed(5)),
      km: Number(((cumArr[idx] / actualTotal) * (totalDistanceKm || actualTotal)).toFixed(2))
    });
  }

  try {
    const lats = samples.map((p) => p.lat).join(',');
    const lngs = samples.map((p) => p.lng).join(',');
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`, {
      signal: ctrl.signal
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const json = await res.json();
    const elevations = Array.isArray(json?.elevation) ? json.elevation : null;
    if (!elevations || elevations.length !== samples.length) return null;

    let totalAscentM = 0;
    let totalDescentM = 0;
    const segments = [];
    for (let i = 1; i < samples.length; i++) {
      const dElevM = (Number(elevations[i]) || 0) - (Number(elevations[i - 1]) || 0);
      const dDistM = Math.max(80, (samples[i].km - samples[i - 1].km) * 1000);
      const gradePct = Math.max(-12, Math.min(14, (dElevM / dDistM) * 100));
      if (dElevM > 3) totalAscentM += dElevM;
      else if (dElevM < -3) totalDescentM += Math.abs(dElevM);
      segments.push({
        startKm: samples[i - 1].km,
        endKm: samples[i].km,
        elevStartM: Math.round(elevations[i - 1]),
        elevEndM: Math.round(elevations[i]),
        gradePct: Number(gradePct.toFixed(1))
      });
    }

    const result = {
      totalAscentM: Math.round(totalAscentM),
      totalDescentM: Math.round(totalDescentM),
      maxGradePct: Number(Math.max(0, ...segments.map((s) => s.gradePct)).toFixed(1)),
      minGradePct: Number(Math.min(0, ...segments.map((s) => s.gradePct)).toFixed(1)),
      segments
    };
    ELEVATION_CACHE.set(key, result);
    return result;
  } catch {
    return null;
  }
}

export function sampleGradeAtKm(elevationProfile, km) {
  if (!elevationProfile?.segments?.length) return 0;
  const k = Math.max(0, Number(km) || 0);
  const seg =
    elevationProfile.segments.find((s) => k >= s.startKm && k <= s.endKm) ||
    elevationProfile.segments[elevationProfile.segments.length - 1];
  return seg ? Number(seg.gradePct) || 0 : 0;
}
