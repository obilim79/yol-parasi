// ============================================================================
// YOL PARASI — GERÇEK GPS SÜRÜŞ LOGU KAYDI, OLAY ZAMAN ÇİZELGESİ & YENİDEN OYNATMA
// ============================================================================
import { computeLivePhysicsConsumption } from './vehiclePhysicsEngine';

export function formatReplayClock(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Kayıtlı GPS örneklerini olayları (duruş, kalkış, hız zirvesi, gişe) koruyarak sıkıştır (localStorage dostu)
export function downsampleTelemetryLog(rawSamples = [], maxPoints = 420) {
  if (!Array.isArray(rawSamples) || rawSamples.length === 0) return [];
  if (rawSamples.length <= maxPoints) {
    return rawSamples.map((s) => ({ ...s }));
  }

  const keepIndices = new Set([0, rawSamples.length - 1]);
  for (let i = 1; i < rawSamples.length - 1; i++) {
    const prev = rawSamples[i - 1];
    const cur = rawSamples[i];
    const next = rawSamples[i + 1];
    const idleFlip = Boolean(cur.idle) !== Boolean(prev.idle) || Boolean(cur.idle) !== Boolean(next.idle);
    const tollJump = (Number(cur.toll) || 0) > (Number(prev.toll) || 0);
    const speedPeak =
      cur.spd >= 45 && cur.spd >= prev.spd + 8 && cur.spd >= next.spd + 4;
    if (idleFlip || tollJump || speedPeak) {
      keepIndices.add(i);
    }
  }

  const remainingBudget = Math.max(20, maxPoints - keepIndices.size);
  const step = Math.max(1, Math.floor(rawSamples.length / remainingBudget));
  for (let i = 0; i < rawSamples.length; i += step) {
    keepIndices.add(i);
  }

  return [...keepIndices]
    .sort((a, b) => a - b)
    .slice(0, maxPoints)
    .map((idx) => ({ ...rawSamples[idx] }));
}

// Sürüş örneklerinden insan okunur olay günlüğü çıkar (Durdu / Rölanti, Hızlandı, Gişe, Varış)
export function buildTelemetryEvents(samples = [], tripMeta = {}) {
  if (!Array.isArray(samples) || samples.length === 0) return [];
  const events = [];
  const first = samples[0];
  const last = samples[samples.length - 1];

  events.push({
    t: Math.round(first.t || 0),
    type: 'start',
    label: `Kalkış · ${tripMeta.from || 'Başlangıç'}`,
    detail: `${Math.round(first.spd || 0)} km/s`
  });

  let stopStartT = null;
  let maxSpdSample = first;
  let prevToll = Number(first.toll) || 0;

  for (let i = 1; i < samples.length; i++) {
    const cur = samples[i];
    if ((Number(cur.spd) || 0) > (Number(maxSpdSample.spd) || 0)) {
      maxSpdSample = cur;
    }

    // Gişe artışı
    const curToll = Number(cur.toll) || 0;
    if (curToll > prevToll + 0.5) {
      events.push({
        t: Math.round(cur.t || 0),
        type: 'toll',
        label: `Gişe / Geçiş (+${Math.round(curToll - prevToll)} ₺)`,
        detail: `${Number(cur.km || 0).toFixed(1)} km`
      });
      prevToll = curToll;
    }

    // Duruş / Rölanti tespiti (en az 5 sn durduysa logla)
    const isStopped = Boolean(cur.idle) || (Number(cur.spd) || 0) < 3;
    if (isStopped && stopStartT === null) {
      stopStartT = Number(cur.t) || 0;
    } else if (!isStopped && stopStartT !== null) {
      const dur = Math.round((Number(cur.t) || 0) - stopStartT);
      if (dur >= 5) {
        events.push({
          t: Math.round(stopStartT),
          type: 'stop',
          label: `Durdu / Rölanti (${dur} sn)`,
          detail: `0 km/s · ${Number(cur.km || 0).toFixed(1)} km`
        });
      }
      stopStartT = null;
    }
  }

  if (stopStartT !== null) {
    const dur = Math.round((Number(last.t) || 0) - stopStartT);
    if (dur >= 5) {
      events.push({
        t: Math.round(stopStartT),
        type: 'stop',
        label: `Durdu / Bekleme (${dur} sn)`,
        detail: `0 km/s · ${Number(last.km || 0).toFixed(1)} km`
      });
    }
  }

  if ((Number(maxSpdSample.spd) || 0) >= 25) {
    events.push({
      t: Math.round(maxSpdSample.t || 0),
      type: 'peak',
      label: `En Yüksek Hız: ${Math.round(maxSpdSample.spd)} km/s`,
      detail: `${maxSpdSample.gear || ''}${maxSpdSample.rpm ? ` · ${maxSpdSample.rpm.toLocaleString('tr-TR')} d/d` : ''}`
    });
  }

  events.push({
    t: Math.round(last.t || 0),
    type: 'end',
    label: `Varış · ${tripMeta.to || 'Bitiş'}`,
    detail: `${Number(last.km || tripMeta.drivenKm || 0).toFixed(1)} km · ${Math.round(last.cash || tripMeta.actualCost || 0)} ₺`
  });

  // Zamana göre sırala ve en fazla 18 temiz satır tut
  return events.sort((a, b) => a.t - b.t).slice(0, 18);
}

function computeBearingLocal(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return Number((((Math.atan2(y, x) * 180) / Math.PI + 360) % 360).toFixed(1));
}

function approxDistMeters(lat1, lng1, lat2, lng2) {
  const dLat = (lat2 - lat1) * 111320;
  const dLng = (lng2 - lng1) * 111320 * Math.max(0.2, Math.cos(((lat1 + lat2) * Math.PI) / 360));
  return Math.hypot(dLat, dLng);
}

// Kayıtlı GPS koordinat dizisinden ileri (~15m) veya varışta geriye (~15m) bakarak gerçek yol açısını (0–360°) çıkarır.
// Eski kayıtlarda hdg:0 yazılmış olsa bile araç hem 2D hem 3D modda asla yan gitmez!
function resolveReplayPathBearing(samples, idx, curLat, curLng, fallbackHdg = 0) {
  if (!Array.isArray(samples) || samples.length < 2) return fallbackHdg;

  const findAheadTarget = (minMeters) => {
    let accM = 0;
    let prevLat = curLat;
    let prevLng = curLng;
    for (let i = idx + 1; i < samples.length; i++) {
      const s = samples[i];
      if (!Number.isFinite(s?.lat) || !Number.isFinite(s?.lng)) continue;
      const segM = approxDistMeters(prevLat, prevLng, s.lat, s.lng);
      if (accM + segM >= minMeters && segM > 0.1) {
        const need = Math.max(0, minMeters - accM);
        const f = Math.min(1, need / segM);
        return [prevLat + (s.lat - prevLat) * f, prevLng + (s.lng - prevLng) * f];
      }
      accM += segM;
      prevLat = s.lat;
      prevLng = s.lng;
    }
    return null;
  };

  const findBehindOrigin = (minMeters) => {
    let accM = 0;
    let prevLat = curLat;
    let prevLng = curLng;
    for (let i = idx; i >= 0; i--) {
      const s = samples[i];
      if (!Number.isFinite(s?.lat) || !Number.isFinite(s?.lng)) continue;
      const segM = approxDistMeters(prevLat, prevLng, s.lat, s.lng);
      if (accM + segM >= minMeters && segM > 0.1) {
        const need = Math.max(0, minMeters - accM);
        const f = Math.min(1, need / segM);
        return [prevLat + (s.lat - prevLat) * f, prevLng + (s.lng - prevLng) * f];
      }
      accM += segM;
      prevLat = s.lat;
      prevLng = s.lng;
    }
    return null;
  };

  const ahead15 = findAheadTarget(15);
  if (ahead15) return computeBearingLocal(curLat, curLng, ahead15[0], ahead15[1]);

  const behind15 = findBehindOrigin(15);
  if (behind15) return computeBearingLocal(behind15[0], behind15[1], curLat, curLng);

  const ahead3 = findAheadTarget(3);
  if (ahead3) return computeBearingLocal(curLat, curLng, ahead3[0], ahead3[1]);

  const behind3 = findBehindOrigin(3);
  if (behind3) return computeBearingLocal(behind3[0], behind3[1], curLat, curLng);

  return fallbackHdg;
}

// Eski kayıtlar (telemetryLog olmayanlar) için kayıtlı özet verisinden gerçekçi zamanlı oynatma dizisi oluştur
export function synthesizeFallbackReplaySamples(trip = {}, vehicle = {}, fuelPrice = 78.4) {
  const totalSec = Math.max(
    30,
    Number(trip.durationSec) || Math.round((Number(trip.durationMin) || 5) * 60)
  );
  const totalKm = Math.max(0.2, Number(trip.drivenKm) || 2.5);
  const totalCash = Math.max(0, Number(trip.actualCost) || 0);
  const totalFuel = Math.max(0, Number(trip.fuelCost) || totalCash);
  const totalToll = Math.max(0, Number(trip.tollCost) || 0);
  const totalLiters = Math.max(0, Number(trip.fuelLiters) || totalFuel / Math.max(1, fuelPrice));
  const idleTotalSec = Math.min(totalSec * 0.45, Math.max(0, Number(trip.idleSeconds) || 0));
  const stopCount = Math.min(6, Math.max(idleTotalSec >= 10 ? 1 : 0, Math.round((Number(trip.stopAndGoCount) || 0) / 3)));

  // Koordinat kaynağı: varsa kayıtlı gpsTrail/routePolyline, yoksa fromPoint->toPoint, yoksa Bursa merkez
  let path = Array.isArray(trip.routePolyline) && trip.routePolyline.length >= 2
    ? trip.routePolyline
    : null;

  if (!path) {
    const startLat = Number.isFinite(trip.fromPoint?.lat) ? trip.fromPoint.lat : 40.2244;
    const startLng = Number.isFinite(trip.fromPoint?.lng) ? trip.fromPoint.lng : 28.9512;
    let endLat = Number.isFinite(trip.toPoint?.lat) ? trip.toPoint.lat : startLat + Math.min(0.08, totalKm * 0.0075);
    let endLng = Number.isFinite(trip.toPoint?.lng) ? trip.toPoint.lng : startLng + Math.min(0.08, totalKm * 0.0055);
    if (Math.abs(endLat - startLat) < 0.0008 && Math.abs(endLng - startLng) < 0.0008) {
      endLat = startLat + Math.min(0.06, Math.max(0.004, totalKm * 0.007));
      endLng = startLng + Math.min(0.06, Math.max(0.003, totalKm * 0.0045));
    }
    path = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const curve = Math.sin(f * Math.PI) * 0.0025;
      path.push([startLat + (endLat - startLat) * f + curve, startLng + (endLng - startLng) * f - curve * 0.6]);
    }
  }

  const numFrames = Math.min(180, Math.max(36, Math.round(totalSec / 4)));
  const stopWindows = [];
  if (stopCount > 0 && idleTotalSec >= 8) {
    const eachStopSec = Math.max(6, idleTotalSec / stopCount);
    for (let s = 0; s < stopCount; s++) {
      const center = ((s + 1) / (stopCount + 1)) * totalSec;
      stopWindows.push([center - eachStopSec / 2, center + eachStopSec / 2]);
    }
  }

  const peakKmh = Math.max(
    28,
    Math.min(145, Number(trip.maxSpeedKmh) || Math.round((Number(trip.avgSpeedKmh) || 40) * 1.45))
  );
  const samples = [];
  const movingSlots = [];
  let movingWeightSum = 0;

  for (let i = 0; i <= numFrames; i++) {
    const t = (i / numFrames) * totalSec;
    const isStopped =
      i === 0 ||
      i === numFrames ||
      stopWindows.some(([a, b]) => t >= a && t <= b);
    const w = isStopped ? 0 : 0.45 + 0.55 * Math.sin(((i / numFrames) * Math.PI) ** 0.85);
    movingSlots.push({ t, isStopped, w });
    movingWeightSum += w;
  }

  let accWeight = 0;
  for (let i = 0; i <= numFrames; i++) {
    const slot = movingSlots[i];
    if (i > 0) accWeight += slot.w;
    const progress = movingWeightSum > 0 ? Math.min(1, accWeight / movingWeightSum) : i / numFrames;

    const pIdxFloat = progress * (path.length - 1);
    const p0 = Math.min(path.length - 1, Math.floor(pIdxFloat));
    const p1 = Math.min(path.length - 1, p0 + 1);
    const pf = pIdxFloat - p0;
    const lat = path[p0][0] + (path[p1][0] - path[p0][0]) * pf;
    const lng = path[p0][1] + (path[p1][1] - path[p0][1]) * pf;
    const lookIdx = Math.min(path.length - 1, p0 + 1);
    const hdg =
      lookIdx !== p0
        ? computeBearingLocal(path[p0][0], path[p0][1], path[lookIdx][0], path[lookIdx][1])
        : samples[samples.length - 1]?.hdg || 0;

    const spd = slot.isStopped
      ? 0
      : Math.max(12, Math.round(peakKmh * (0.42 + 0.58 * slot.w)));

    const phys = computeLivePhysicsConsumption({
      speedKmh: spd,
      accelMs2: 0,
      gradePct: 0,
      stopAndGoIntensity: spd <= 20 ? 0.5 : 0.1,
      vehicle,
      fuelPrice
    });

    const tollNow = progress >= 0.55 ? totalToll : 0;
    const fuelNow = Number((totalFuel * progress).toFixed(2));
    const cashNow = Number((fuelNow + tollNow).toFixed(2));
    const litNow = Number((totalLiters * progress).toFixed(3));

    samples.push({
      t: Number(slot.t.toFixed(1)),
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      spd,
      hdg,
      km: Number((totalKm * progress).toFixed(3)),
      cash: cashNow,
      fuel: fuelNow,
      lit: litNow,
      toll: tollNow,
      grd: 0,
      gear: phys.gearLabel,
      rpm: Math.round(phys.rpm || 0),
      inst: Number(phys.instantUnitsPer100 || 0),
      idle: spd < 2.5,
      tag: phys.activeTag || (spd < 2.5 ? 'Rölanti' : 'Akıcı')
    });
  }

  return samples;
}

// Belirli bir gerçek geçen saniyede (elapsedSec) sürüş kaydını pürüzsüz örnekler
export function sampleReplayFrameAtTime(samples = [], elapsedSec = 0) {
  if (!Array.isArray(samples) || samples.length === 0) return null;
  const first = samples[0];
  const last = samples[samples.length - 1];
  const totalSec = Math.max(1, Number(last.t) || 1);
  const clampedT = Math.max(0, Math.min(totalSec, Number(elapsedSec) || 0));

  let idx = 0;
  for (let i = 0; i < samples.length - 1; i++) {
    if ((Number(samples[i + 1].t) || 0) >= clampedT) {
      idx = i;
      break;
    }
    idx = i;
  }

  const a = samples[idx];
  const b = samples[Math.min(samples.length - 1, idx + 1)];
  const span = Math.max(0.001, (Number(b.t) || 0) - (Number(a.t) || 0));
  const frac = a === b ? 0 : Math.max(0, Math.min(1, (clampedT - (Number(a.t) || 0)) / span));

  const bothStopped = Boolean(a.idle) && Boolean(b.idle);
  const lat = a.lat + (b.lat - a.lat) * frac;
  const lng = a.lng + (b.lng - a.lng) * frac;
  const dHdg = (((b.hdg || 0) - (a.hdg || 0) + 540) % 360) - 180;
  const storedHdg = ((a.hdg || 0) + dHdg * frac + 360) % 360;
  const hdg = resolveReplayPathBearing(samples, idx, lat, lng, storedHdg);
  const spd = bothStopped ? 0 : Math.round((a.spd || 0) + ((b.spd || 0) - (a.spd || 0)) * frac);
  const km = (a.km || 0) + ((b.km || 0) - (a.km || 0)) * frac;
  const cash = (a.cash || 0) + ((b.cash || 0) - (a.cash || 0)) * frac;
  const fuel = (a.fuel || 0) + ((b.fuel || 0) - (a.fuel || 0)) * frac;
  const lit = (a.lit || 0) + ((b.lit || 0) - (a.lit || 0)) * frac;
  const toll = Math.max(Number(a.toll) || 0, frac > 0.95 ? Number(b.toll) || 0 : Number(a.toll) || 0);
  const rpm = bothStopped
    ? Math.round(a.rpm || 0)
    : Math.round((a.rpm || 0) + ((b.rpm || 0) - (a.rpm || 0)) * frac);

  const passedPolyline = samples.slice(0, idx + 1).map((s) => [s.lat, s.lng]);
  passedPolyline.push([lat, lng]);
  const fullPolyline = samples.map((s) => [s.lat, s.lng]);

  return {
    t: clampedT,
    totalSec,
    progressPct: Math.min(100, Math.max(0, (clampedT / totalSec) * 100)),
    lat,
    lng,
    hdg,
    spd,
    km: Number(km.toFixed(3)),
    cash: Number(cash.toFixed(2)),
    fuel: Number(fuel.toFixed(2)),
    lit: Number(lit.toFixed(3)),
    toll: Number(toll.toFixed(2)),
    grd: Number((a.grd || 0).toFixed(1)),
    gear: a.gear || 'N',
    rpm,
    inst: Number(a.inst || 0),
    idle: spd < 2.5 || bothStopped,
    tag: spd < 2.5 ? 'Durdu / Rölanti' : a.tag || 'Akıcı',
    passedPolyline,
    fullPolyline,
    finished: clampedT >= totalSec
  };
}
