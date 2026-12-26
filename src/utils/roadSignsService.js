// ============================================================================
// CANLI HIZ LİMİTİ (OSM MAXSPEED) & TÜRKİYE TRAFİK LEVHALARI SERVİSİ
// OpenStreetMap Overpass API + Karayolları Trafik Yönetmeliği Yedek Motoru
// ============================================================================

const OSM_CACHE = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

// Türkiye Karayolları Trafik Yönetmeliği araç sınıfı tavan hız limitleri
const TR_VEHICLE_CAPS = {
  car: { motorway: 130, trunk: 110, primary: 90, secondary: 70, tertiary: 50, residential: 50, living_street: 20, service: 30 },
  ev: { motorway: 130, trunk: 110, primary: 90, secondary: 70, tertiary: 50, residential: 50, living_street: 20, service: 30 },
  van: { motorway: 110, trunk: 100, primary: 85, secondary: 70, tertiary: 50, residential: 50, living_street: 20, service: 30 },
  moto: { motorway: 100, trunk: 90, primary: 80, secondary: 70, tertiary: 50, residential: 50, living_street: 20, service: 30 },
  bus: { motorway: 100, trunk: 90, primary: 80, secondary: 60, tertiary: 50, residential: 50, living_street: 20, service: 30 },
  truck: { motorway: 90, trunk: 85, primary: 80, secondary: 60, tertiary: 50, residential: 50, living_street: 20, service: 30 }
};

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseOsmMaxSpeed(raw, highwayClass = 'residential') {
  if (!raw) return null;
  const s = String(raw).trim().toUpperCase();
  if (s === 'TR:URBAN' || s === 'URBAN') return 50;
  if (s === 'TR:RURAL' || s === 'RURAL') return 90;
  if (s === 'TR:TRUNK') return 110;
  if (s === 'TR:MOTORWAY' || s === 'MOTORWAY') return 130;
  const num = parseInt(s.replace(/[^\d]/g, ''), 10);
  if (Number.isFinite(num) && num >= 15 && num <= 160) return num;
  if (highwayClass === 'living_street') return 20;
  return null;
}

function getLegalLimitByHighway(highwayClass = 'residential', vehicleType = 'car') {
  const caps = TR_VEHICLE_CAPS[vehicleType] || TR_VEHICLE_CAPS.car;
  const h = String(highwayClass || '').toLowerCase();
  if (h.includes('motorway')) return caps.motorway;
  if (h.includes('trunk')) return caps.trunk;
  if (h.includes('primary')) return caps.primary;
  if (h.includes('secondary')) return caps.secondary;
  if (h.includes('tertiary')) return caps.tertiary;
  if (h === 'living_street') return caps.living_street;
  if (h === 'service') return caps.service;
  return caps.residential;
}

function minDistanceToWayMeters(lat, lng, geometry = []) {
  if (!Array.isArray(geometry) || geometry.length === 0) return Infinity;
  let best = Infinity;
  for (let i = 0; i < geometry.length; i++) {
    const pt = geometry[i];
    const d = haversineMeters(lat, lng, pt.lat, pt.lon);
    if (d < best) best = d;
  }
  return best;
}

// ============================================================================
// 1. OPENSTREETMAP OVERPASS CANLI YOL & TRAFİK LEVHASI ÇEKİCİ
// ============================================================================
export async function fetchLiveRoadContextAround(lat, lng, radiusMeters = 520) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return null;

  // ~400m ızgara önbelleği (sürüş sırasında gereksiz ağ yükü oluşturmaz)
  const cellKey = `${(Math.round(nLat * 250) / 250).toFixed(3)},${(Math.round(nLng * 250) / 250).toFixed(3)}`;
  const cached = OSM_CACHE.get(cellKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const query = `
[out:json][timeout:6];
(
  way(around:${radiusMeters},${nLat.toFixed(5)},${nLng.toFixed(5)})["highway"~"motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link"];
  node(around:${radiusMeters},${nLat.toFixed(5)},${nLng.toFixed(5)})["highway"~"traffic_signals|stop|give_way|crossing|speed_camera"];
  node(around:${radiusMeters},${nLat.toFixed(5)},${nLng.toFixed(5)})["traffic_calming"];
  node(around:${radiusMeters},${nLat.toFixed(5)},${nLng.toFixed(5)})["railway"="level_crossing"];
);
out geom tags;
`.trim();

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5500);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = await res.json();
      const elements = Array.isArray(json?.elements) ? json.elements : [];

      const ways = [];
      const signNodes = [];

      for (const el of elements) {
        if (el.type === 'way' && el.tags?.highway) {
          ways.push({
            id: el.id,
            highway: el.tags.highway,
            name: el.tags.name || '',
            ref: el.tags.ref || '',
            maxspeed: parseOsmMaxSpeed(el.tags.maxspeed, el.tags.highway),
            lanes: parseInt(el.tags.lanes, 10) || null,
            oneway: el.tags.oneway === 'yes',
            junction: el.tags.junction || '',
            geometry: Array.isArray(el.geometry) ? el.geometry : []
          });
        } else if (el.type === 'node' && Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
          const t = el.tags || {};
          let signKind = null;
          let label = '';
          if (t.highway === 'speed_camera') {
            signKind = 'eds';
            label = 'Hız Kamerası / EDS';
          } else if (t.highway === 'stop') {
            signKind = 'stop';
            label = 'DUR';
          } else if (t.highway === 'give_way') {
            signKind = 'yield';
            label = 'Yol Ver';
          } else if (t.highway === 'traffic_signals') {
            signKind = 'traffic_light';
            label = 'Trafik Işığı';
          } else if (t.railway === 'level_crossing') {
            signKind = 'rail';
            label = 'Hemzemin Geçit';
          } else if (t.traffic_calming) {
            signKind = 'bump';
            label = 'Kasis / Hız Kesici';
          } else if (t.highway === 'crossing') {
            signKind = 'pedestrian';
            label = 'Yaya Geçidi';
          }
          if (signKind) {
            signNodes.push({
              id: el.id,
              kind: signKind,
              label,
              lat: el.lat,
              lng: el.lon
            });
          }
        }
      }

      const data = { ways, signNodes, fetchedAt: Date.now() };
      OSM_CACHE.set(cellKey, { ts: Date.now(), data });
      return data;
    } catch {
      clearTimeout(timer);
    }
  }

  return null;
}

// ============================================================================
// 2. ANLIK HIZ LİMİTİ, ŞERİT REHBERİ, YEŞİL OTOYOL TABELASI & TRAFİK LEVHALARI
// ============================================================================
function extractRoadRef(text = '') {
  const m = String(text || '').match(/\b(O-\d{1,2}|D-?\d{3}|E-?\d{2,3}|TEM)\b/i);
  if (!m) return '';
  const raw = m[1].toUpperCase();
  if (/^D\d{3}$/.test(raw)) return `D-${raw.slice(1)}`;
  if (/^E\d{2,3}$/.test(raw)) return `E-${raw.slice(1)}`;
  return raw;
}

function buildLaneArrows(step, osmWay, signTheme = 'state') {
  const mod = String(step?.modifier || 'straight').toLowerCase();

  // Şehir içi (BEYAZ) tabelada her zaman tek şeritli net dönüş oku göster!
  if (signTheme === 'urban') {
    let dir = 'straight';
    if (mod.includes('uturn')) dir = 'uturn';
    else if (mod.includes('left')) dir = mod.includes('slight') ? 'slight_left' : 'left';
    else if (mod.includes('right')) dir = mod.includes('slight') ? 'slight_right' : 'right';
    return [{ id: 'l0', dir, active: true }];
  }

  // 1. Otoyol / Devlet Yolunda OSRM gerçek şerit verisi varsa doğrudan onu kullan!
  if (Array.isArray(step?.lanes) && step.lanes.length > 0) {
    return step.lanes.slice(0, 4).map((l, idx) => {
      const ind = Array.isArray(l.indications) ? l.indications : ['straight'];
      let dir = 'straight';
      if (ind.some((x) => x.includes('uturn'))) dir = 'uturn';
      else if (ind.some((x) => x.includes('left'))) dir = ind.some((x) => x.includes('slight')) ? 'slight_left' : 'left';
      else if (ind.some((x) => x.includes('right'))) dir = ind.some((x) => x.includes('slight')) ? 'slight_right' : 'right';
      return { id: `lane_${idx}`, dir, active: Boolean(l.valid) };
    });
  }

  // 2. Otoyol / Devlet Yolunda manevraya + OSM şerit sayısına göre gerçekçi çok şeritli oklar
  const totalLanes = Math.min(4, Math.max(2, osmWay?.lanes || 3));

  if (mod.includes('left')) {
    return [
      { id: 'l0', dir: mod.includes('slight') ? 'slight_left' : 'left', active: true },
      { id: 'l1', dir: 'straight', active: false },
      ...(totalLanes >= 3 ? [{ id: 'l2', dir: 'straight', active: false }] : [])
    ];
  }
  if (mod.includes('right')) {
    return [
      ...(totalLanes >= 3 ? [{ id: 'l0', dir: 'straight', active: false }] : []),
      { id: 'l1', dir: 'straight', active: false },
      { id: 'l2', dir: mod.includes('slight') ? 'slight_right' : 'right', active: true }
    ];
  }
  if (mod.includes('uturn')) {
    return [
      { id: 'l0', dir: 'uturn', active: true },
      { id: 'l1', dir: 'straight', active: false }
    ];
  }
  return [
    { id: 'l0', dir: 'left', active: false },
    { id: 'l1', dir: 'straight', active: true },
    { id: 'l2', dir: 'straight', active: true }
  ];
}

function classifyTurkishSignTheme(roadText = '', roadRef = '', osmHighway = '') {
  const txt = `${roadRef} ${roadText}`.toLocaleLowerCase('tr-TR');
  const hw = String(osmHighway || '').toLowerCase();
  // 1. OTOYOL / OTOBAN -> YEŞİL (Türkiye Karayolları Standardı)
  if (
    hw.includes('motorway') ||
    /\bo-\d{1,2}\b/i.test(txt) ||
    /\btem\b/i.test(txt) ||
    /\be-?\d{2,3}\b/i.test(txt) ||
    txt.includes('otoyol') ||
    txt.includes('otoban') ||
    txt.includes('kuzey marmara')
  ) {
    return 'motorway'; // Yeşil
  }
  // 2. DEVLET YOLU / ŞEHİRLER ARASI / ÇEVRE YOLU / BULVAR -> MAVİ (Türkiye Karayolları Standardı)
  if (
    hw.includes('trunk') ||
    hw.includes('primary') ||
    hw.includes('secondary') ||
    /\bd-?\d{3}\b/i.test(txt) ||
    txt.includes('çevre yolu') ||
    txt.includes('yolu') ||
    txt.includes('bulvar') ||
    txt.includes('kavşak') ||
    txt.includes('kavşağı')
  ) {
    return 'state'; // Mavi
  }
  // 3. ŞEHİR İÇİ CADDE / SOKAK -> BEYAZ (Türkiye Karayolları Standardı)
  return 'urban';
}

export function resolveLiveRoadHudContext({
  lat,
  lng,
  vehicleType = 'car',
  currentStep = null,
  bannerStep,
  nextAfterNextStep,
  distanceToNextKm = 0,
  fromPoint,
  toPoint,
  fallbackSpeedLimitKmh = 50,
  osmSnapshot = null
}) {
  // 1. En yakın OSM yolunu eşleştir
  let closestWay = null;
  let bestWayDist = 95; // 95 metre eşiği
  if (osmSnapshot?.ways?.length > 0 && Number.isFinite(lat) && Number.isFinite(lng)) {
    for (const w of osmSnapshot.ways) {
      const d = minDistanceToWayMeters(lat, lng, w.geometry);
      if (d < bestWayDist) {
        bestWayDist = d;
        closestWay = w;
      }
    }
  }

  // 2. Anlık Hız Limiti (OSM gerçek maxspeed > Türkiye yasal yol sınıfı > dinamik yedek)
  const legalForWay = closestWay ? getLegalLimitByHighway(closestWay.highway, vehicleType) : null;
  let speedLimitKmh = fallbackSpeedLimitKmh || 50;
  let speedLimitSource = 'legal';

  if (closestWay?.maxspeed) {
    const vehicleMax = (TR_VEHICLE_CAPS[vehicleType] || TR_VEHICLE_CAPS.car).motorway;
    speedLimitKmh = Math.min(closestWay.maxspeed, vehicleMax);
    speedLimitSource = 'osm';
  } else if (legalForWay) {
    speedLimitKmh = legalForWay;
    speedLimitSource = 'osm_class';
  } else {
    // OSM yokken şehir içi sokak/caddede 130 km/s gibi gerçek dışı limit gösterme
    const curRoadTxt = `${currentStep?.roadOrLine || ''} ${bannerStep?.roadOrLine || ''}`.toLocaleLowerCase('tr-TR');
    const isExplicitMotorway = /\bo-\d|\btem\b|otoyol|otoban/i.test(curRoadTxt);
    const isStateDivided = /\bd-?\d{3}\b|çevre yolu|izmir yolu|ankara yolu|mudanya yolu|istanbul yolu/i.test(curRoadTxt);
    if (!isExplicitMotorway && speedLimitKmh > 110) {
      speedLimitKmh = isStateDivided ? 90 : 70;
    }
    if (!isExplicitMotorway && !isStateDivided && (curRoadTxt.includes('sokak') || curRoadTxt.includes('sk.'))) {
      speedLimitKmh = Math.min(speedLimitKmh, 50);
    }
  }

  // 3. YALNIZCA GERÇEK TRAFİK LEVHALARI (Sahte / tahmini manevra levhası KESİNLİKLE yok!)
  // Sadece doğrulanmış OpenStreetMap yol levhaları (EDS, DUR, Yol Ver, Trafik Işığı, Kasis, Yaya Geçidi, Demiryolu)
  // ve gerçek HGS / köprü gişesi yaklaşımında gösterilir; yoksa boş kalır.
  const signs = [];
  const seenKinds = new Set();
  const pushSign = (kind, label, source, distM = null) => {
    if (seenKinds.has(kind) || signs.length >= 3) return;
    seenKinds.add(kind);
    signs.push({ kind, label, source, distM });
  };

  if (bannerStep?.kind === 'toll' && Number.isFinite(distanceToNextKm) && distanceToNextKm <= 1.2) {
    pushSign('toll', 'HGS / Gişe', 'toll', Math.round(distanceToNextKm * 1000));
  }

  if (osmSnapshot?.signNodes?.length > 0 && Number.isFinite(lat) && Number.isFinite(lng)) {
    const priorityOrder = { eds: 1, stop: 2, yield: 3, rail: 4, traffic_light: 5, bump: 6, pedestrian: 7 };
    const nearby = osmSnapshot.signNodes
      .map((n) => ({ ...n, distM: Math.round(haversineMeters(lat, lng, n.lat, n.lng)) }))
      .filter((n) => n.distM <= 260)
      .sort((a, b) => (priorityOrder[a.kind] || 9) - (priorityOrder[b.kind] || 9) || a.distM - b.distM);

    for (const n of nearby) {
      pushSign(n.kind, n.label, 'osm', n.distM);
    }
  }

  // 4. YAKLAŞTIKÇA AÇILAN, GEÇİNCE KAPANAN DİNAMİK TÜRKİYE ÜST YÖN & ŞERİT TABELASI
  const mType = String(bannerStep?.maneuverType || '').toLowerCase();
  const mod = String(bannerStep?.modifier || '').toLowerCase();
  const roadRef =
    extractRoadRef(bannerStep?.ref) ||
    extractRoadRef(bannerStep?.roadOrLine) ||
    extractRoadRef(closestWay?.ref) ||
    '';

  const nextRoadTitle =
    (bannerStep?.destinations && bannerStep.destinations.trim()) ||
    (bannerStep?.roadOrLine && bannerStep.roadOrLine !== 'Ana Yol' && bannerStep.roadOrLine !== 'Karayolu'
      ? bannerStep.roadOrLine
      : closestWay?.name) ||
    toPoint?.street ||
    toPoint?.neighborhood ||
    '';

  const signTheme = classifyTurkishSignTheme(nextRoadTitle, roadRef, closestWay?.highway);

  const isHighwayManeuver =
    mType === 'fork' ||
    mType === 'off ramp' ||
    mType === 'on ramp' ||
    mType === 'merge' ||
    bannerStep?.kind === 'toll';
  const isTurnManeuver =
    mType === 'turn' ||
    mType === 'roundabout' ||
    mType === 'rotary' ||
    mType === 'end of road' ||
    (mod && mod !== 'straight');

  const isActionable =
    Boolean(bannerStep) &&
    bannerStep.kind !== 'depart' &&
    bannerStep.kind !== 'arrive' &&
    (isHighwayManeuver || isTurnManeuver);

  // Yaklaşma eşiği: otoyol/devlet yolu kavşak/çıkışta <= 700 m, şehir içi dönüşte <= 350 m!
  // Geçildikten sonra mesafe bir sonraki uzak adıma sıçrayınca tabela otomatik KAPANIR!
  const showThresholdKm =
    signTheme === 'motorway' || isHighwayManeuver ? 0.7 : signTheme === 'state' ? 0.5 : 0.35;

  const shouldShowGantry =
    isActionable &&
    Boolean(nextRoadTitle) &&
    Number.isFinite(distanceToNextKm) &&
    distanceToNextKm > 0.01 &&
    distanceToNextKm <= showThresholdKm;

  const currentRoadClean =
    (currentStep?.roadOrLine && currentStep.roadOrLine !== 'Ana Yol' && currentStep.roadOrLine !== 'Karayolu'
      ? currentStep.roadOrLine
      : closestWay?.name) || '';

  const themeBadgeLabel =
    signTheme === 'motorway'
      ? 'OTOYOL'
      : signTheme === 'state'
      ? 'DEVLET YOLU'
      : (toPoint?.district || 'ŞEHİR İÇİ').toLocaleUpperCase('tr-TR');

  const gantry = shouldShowGantry
    ? {
        theme: signTheme, // 'motorway' (yeşil) | 'state' (mavi) | 'urban' (beyaz)
        badgeLabel: themeBadgeLabel,
        roadRef,
        primaryTitle: nextRoadTitle.replace(/\s+/g, ' ').trim(),
        secondaryLabel:
          currentRoadClean && currentRoadClean !== nextRoadTitle
            ? `${currentRoadClean} → ${bannerStep?.title || ''}`.trim()
            : bannerStep?.title || '',
        modifier: mod,
        lanes: buildLaneArrows(bannerStep, closestWay, signTheme)
      }
    : null;

  return {
    speedLimitKmh,
    speedLimitSource,
    roadName: closestWay?.name || nextRoadTitle || 'Ana Yol',
    roadRef,
    signs,
    gantry
  };
}

