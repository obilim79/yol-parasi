// ============================================================================
// YOL PARASI — CANLI KONUM SERVİSİ (NOMINATIM AUTOCOMPLETE / REVERSE GPS)
// VE OSRM ADIM ADIM TÜRKÇE YOL TARİFİ SERVİSİ
// ============================================================================

const USER_AGENT = 'YolParasiApp/1.0 (https://github.com/obilim79/yol-parasi)';

const GEO_CACHE_TTL_MS = 10 * 60 * 1000;
const geoCache = new Map();

function getCached(key) {
  const entry = geoCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > GEO_CACHE_TTL_MS) {
    geoCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  if (geoCache.size > 300) {
    const firstKey = geoCache.keys().next().value;
    geoCache.delete(firstKey);
  }
  geoCache.set(key, { ts: Date.now(), data });
  return data;
}

const TURKEY_PROVINCE_NAMES = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Amasya', 'Ankara', 'Antalya', 'Artvin',
  'Aydın', 'Balıkesir', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa',
  'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Edirne', 'Elazığ', 'Erzincan',
  'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkari', 'Hatay', 'Isparta',
  'Mersin', 'İstanbul', 'İzmir', 'Kars', 'Kastamonu', 'Kayseri', 'Kırklareli', 'Kırşehir',
  'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Kahramanmaraş', 'Mardin', 'Muğla',
  'Muş', 'Nevşehir', 'Niğde', 'Ordu', 'Rize', 'Sakarya', 'Samsun', 'Siirt',
  'Sinop', 'Sivas', 'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Şanlıurfa', 'Uşak',
  'Van', 'Yozgat', 'Zonguldak', 'Aksaray', 'Bayburt', 'Karaman', 'Kırıkkale', 'Batman',
  'Şırnak', 'Bartın', 'Ardahan', 'Iğdır', 'Yalova', 'Karabük', 'Kilis', 'Osmaniye', 'Düzce'
];

function normalizeTr(str) {
  return String(str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/i̇/g, 'i')
    .trim();
}

function matchTurkishProvince(rawCandidate, fallbackDisplay = '') {
  const candidates = [rawCandidate, ...String(fallbackDisplay || '').split(',')].filter(Boolean);
  for (const c of candidates) {
    const norm = normalizeTr(c).replace(/\s+ili$/i, '').trim();
    const exact = TURKEY_PROVINCE_NAMES.find((p) => normalizeTr(p) === norm);
    if (exact) return exact;
    // Handle English/ASCII spellings like Istanbul, Izmir, Canakkale, Afyon, Icel
    if (norm === 'istanbul') return 'İstanbul';
    if (norm === 'izmir') return 'İzmir';
    if (norm === 'icel' || norm === 'içel') return 'Mersin';
    if (norm === 'afyon') return 'Afyonkarahisar';
    if (norm === 'izmit') return 'Kocaeli';
    if (norm === 'adapazari' || norm === 'adapazarı') return 'Sakarya';
    if (norm === 'antakya') return 'Hatay';
  }
  return null;
}

function extractAddressParts(item) {
  const addr = item.address || {};
  const display = item.display_name || '';

  const province =
    matchTurkishProvince(addr.province || addr.state || addr.city, display) || 'İstanbul';

  const districtRaw =
    addr.town ||
    addr.county ||
    addr.city_district ||
    (addr.city && normalizeTr(addr.city) !== normalizeTr(province) ? addr.city : null) ||
    addr.municipality ||
    'Merkez';

  const district = String(districtRaw)
    .replace(/\s+İlçesi$/i, '')
    .replace(/\s+Belediyesi$/i, '')
    .trim();

  const neighborhoodRaw =
    addr.neighbourhood ||
    addr.quarter ||
    addr.suburb ||
    addr.village ||
    addr.road ||
    addr.amenity ||
    item.name ||
    `${district} Merkez`;

  const roadPart =
    addr.road && normalizeTr(addr.road) !== normalizeTr(neighborhoodRaw) ? ` · ${addr.road}` : '';
  const neighborhood = `${neighborhoodRaw}${roadPart}`.trim();

  return {
    id: String(item.place_id || `${item.lat}_${item.lon}`),
    label: display,
    shortLabel: `${neighborhood} — ${district}, ${province}`,
    province,
    district,
    neighborhood,
    lat: Number(parseFloat(item.lat).toFixed(6)),
    lng: Number(parseFloat(item.lon).toFixed(6)),
    category: item.type || item.class || 'place'
  };
}

async function fetchJson(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// 1. CANLI ADRES / YER OTOMATİK DOLDURMA (AUTOCOMPLETE)
// ============================================================================
export async function searchTurkeyLocations(query, limit = 7) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const cacheKey = `search:${q.toLowerCase()}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=tr&accept-language=tr&limit=${limit}&q=${encodeURIComponent(
    q
  )}`;

  const data = await fetchJson(url, 8000);
  const results = Array.isArray(data) ? data.map(extractAddressParts) : [];
  return setCached(cacheKey, results);
}

// ============================================================================
// 2. GPS KOORDİNATINDAN TERS GEOCODING (İL / İLÇE / MAHALLE OTOMATİK DOLDURMA)
// ============================================================================
export async function reverseGeocodeTurkey(lat, lng) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) {
    throw new Error('Geçersiz GPS koordinatları');
  }

  const cacheKey = `rev:${nLat.toFixed(4)},${nLng.toFixed(4)}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=tr&zoom=16&lat=${nLat}&lon=${nLng}`;
  const data = await fetchJson(url, 8000);
  if (!data || data.error) {
    throw new Error(data?.error || 'Konum çözümlenemedi');
  }

  const parsed = extractAddressParts({ ...data, lat: nLat, lon: nLng });
  return setCached(cacheKey, parsed);
}

// ============================================================================
// 3. OSRM ADIM ADIM TÜRKÇE KARAYOLU YOL TARİFİ
// ============================================================================
function translateModifierTr(modifier) {
  switch (modifier) {
    case 'left':
      return 'Sola dönün';
    case 'right':
      return 'Sağa dönün';
    case 'slight left':
      return 'Hafif sola yönelin';
    case 'slight right':
      return 'Hafif sağa yönelin';
    case 'sharp left':
      return 'Keskin sola dönün';
    case 'sharp right':
      return 'Keskin sağa dönün';
    case 'uturn':
      return 'U dönüşü yapın';
    case 'straight':
      return 'Düz devam edin';
    default:
      return 'Devam edin';
  }
}

function buildTurkishInstruction(step) {
  const m = step.maneuver || {};
  const type = m.type || 'continue';
  const mod = m.modifier || '';
  const roadLabel = [step.ref, step.name].filter(Boolean).join(' · ') || 'Ana yol';

  if (type === 'depart') {
    return {
      title: 'Yolculuğa Başlayın',
      instruction: `${roadLabel} üzerinden hareket edin`
    };
  }
  if (type === 'arrive') {
    return {
      title: 'Hedefe Ulaştınız',
      instruction: `${roadLabel} konumunda varış noktanızdasınız`
    };
  }
  if (type === 'roundabout' || type === 'rotary') {
    const exitText = m.exit ? `${m.exit}. çıkıştan çıkın` : 'dönel kavşaktan çıkın';
    return {
      title: `Dönel Kavşak (${m.exit ? `${m.exit}. Çıkış` : 'Çıkış'})`,
      instruction: `Dönel kavşağa girin ve ${exitText} — ${roadLabel}`
    };
  }
  if (type === 'exit roundabout' || type === 'exit rotary') {
    return {
      title: 'Kavşaktan Çıkın',
      instruction: `${roadLabel} yönüne devam edin`
    };
  }
  if (type === 'on ramp' || type === 'merge') {
    return {
      title: 'Otoyol / Ana Yol Katılımı',
      instruction: `${translateModifierTr(mod)} ve ${roadLabel} yoluna katılın`
    };
  }
  if (type === 'off ramp') {
    return {
      title: 'Otoyol / Kavşak Çıkışı',
      instruction: `${translateModifierTr(mod)} — ${roadLabel} çıkışından ayrılın`
    };
  }
  if (type === 'fork') {
    return {
      title: mod.includes('left') ? 'Soldan Devam Edin' : 'Sağdan Devam Edin',
      instruction: `Yol ayrımında ${mod.includes('left') ? 'sol' : 'sağ'} şeritte kalarak ${roadLabel} yönüne ilerleyin`
    };
  }
  if (type === 'turn' || type === 'end of road' || type === 'new name' || type === 'continue') {
    const action = translateModifierTr(mod);
    return {
      title: action,
      instruction: `${action} — ${roadLabel}`
    };
  }

  return {
    title: translateModifierTr(mod),
    instruction: `${roadLabel} boyunca ilerleyin`
  };
}

export async function fetchOsrmDirections({ fromLat, fromLng, toLat, toLng, viaLat, viaLng }) {
  const fLat = Number(fromLat);
  const fLng = Number(fromLng);
  const tLat = Number(toLat);
  const tLng = Number(toLng);

  if (![fLat, fLng, tLat, tLng].every(Number.isFinite)) {
    throw new Error('Geçersiz rota koordinatları');
  }

  const hasVia = Number.isFinite(Number(viaLat)) && Number.isFinite(Number(viaLng));
  const coordStr = hasVia
    ? `${fLng},${fLat};${Number(viaLng)},${Number(viaLat)};${tLng},${tLat}`
    : `${fLng},${fLat};${tLng},${tLat}`;

  const cacheKey = `osrm:${coordStr}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`;
  const data = await fetchJson(url, 10000);
  const route = data?.routes?.[0];
  if (!route) throw new Error('OSRM rota bulunamadı');

  const polyline = (route.geometry?.coordinates || []).map(([lng, lat]) => [
    Number(lat.toFixed(6)),
    Number(lng.toFixed(6))
  ]);

  const rawSteps = [];
  let cumDistM = 0;
  for (const leg of route.legs || []) {
    for (const st of leg.steps || []) {
      const distM = Number(st.distance || 0);
      const durS = Number(st.duration || 0);
      const tr = buildTurkishInstruction(st);
      const loc = st.maneuver?.location || [fLng, fLat];
      const roadOrLine = [st.ref, st.name].filter(Boolean).join(' · ') || 'Karayolu';
      const isHighway = Boolean(st.ref && /^O-\d|TEM|E\d{2}/i.test(st.ref));

      rawSteps.push({
        id: `osrm_${rawSteps.length}`,
        atKm: Number((cumDistM / 1000).toFixed(2)),
        distanceKm: Number((distM / 1000).toFixed(2)),
        durationMin: Number((durS / 60).toFixed(1)),
        kind:
          st.maneuver?.type === 'depart'
            ? 'depart'
            : st.maneuver?.type === 'arrive'
            ? 'arrive'
            : isHighway
            ? 'highway'
            : 'turn',
        maneuverType: st.maneuver?.type || 'continue',
        modifier: st.maneuver?.modifier || 'straight',
        title: tr.title,
        instruction: tr.instruction,
        roadOrLine,
        lat: Number(loc[1].toFixed(6)),
        lng: Number(loc[0].toFixed(6)),
        checkpointCost: 0
      });
      cumDistM += distM;
    }
  }

  // Çok kısa ardışık "exit roundabout" / 10m altı mikro adımları filtrele ama ilk ve son adımı koru
  const steps = rawSteps.filter((st, idx) => {
    if (idx === 0 || idx === rawSteps.length - 1) return true;
    if (st.maneuverType === 'exit roundabout' && st.distanceKm < 0.05) return false;
    return st.distanceKm >= 0.04 || st.kind === 'highway';
  });

  const payload = {
    distanceKm: Number((route.distance / 1000).toFixed(1)),
    durationMin: Math.round(route.duration / 60),
    polyline,
    steps,
    live: true
  };

  return setCached(cacheKey, payload);
}
