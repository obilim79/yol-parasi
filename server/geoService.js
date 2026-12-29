// ============================================================================
// YOL PARASI — CANLI KONUM SERVİSİ (NOMINATIM AUTOCOMPLETE / REVERSE GPS)
// VE OSRM ADIM ADIM TÜRKÇE YOL TARİFİ SERVİSİ
// ============================================================================

import { lookupModelDrivetrainSpec } from '../src/utils/vehiclePhysicsEngine.js';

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

  const streetRaw =
    addr.road ||
    addr.pedestrian ||
    addr.footway ||
    addr.residential ||
    addr.path ||
    '';
  const houseNumber = addr.house_number ? String(addr.house_number).trim() : '';
  const street = streetRaw
    ? `${streetRaw}${houseNumber ? ` No:${houseNumber}` : ''}`.trim()
    : '';

  const neighborhoodRaw =
    addr.neighbourhood ||
    addr.quarter ||
    addr.suburb ||
    addr.village ||
    addr.amenity ||
    item.name ||
    `${district} Merkez`;

  const neighborhood = String(neighborhoodRaw).trim();
  const primaryTitle = street
    ? normalizeTr(street) !== normalizeTr(neighborhood)
      ? `${street}, ${neighborhood}`
      : street
    : neighborhood;

  return {
    id: String(item.place_id || `${item.lat}_${item.lon}`),
    label: display,
    shortLabel: `${primaryTitle} — ${district}, ${province}`,
    province,
    district,
    neighborhood,
    street,
    houseNumber,
    isStreet: Boolean(street),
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

function normalizeTurkishGeoQuery(raw) {
  return String(raw || '')
    .trim()
    .replace(/(\d+)\.\s*([a-zA-ZçğıöşüÇĞİÖŞÜ])/g, '$1. $2')
    .replace(/\bmah\.?(?=\s|,|$)/gi, 'Mahallesi')
    .replace(/\bcad\.?(?=\s|,|$)/gi, 'Caddesi')
    .replace(/\bsk\.?(?=\s|,|$)/gi, 'Sokak')
    .replace(/\bsok\.?(?=\s|,|$)/gi, 'Sokak')
    .replace(/\bblv\.?(?=\s|,|$)/gi, 'Bulvarı')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseArcgisCandidate(c) {
  const attr = c.attributes || {};
  const lat = Number(parseFloat(c.location?.y).toFixed(6));
  const lng = Number(parseFloat(c.location?.x).toFixed(6));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const addrStr = attr.Match_addr || c.address || '';
  const province =
    matchTurkishProvince(attr.Region || attr.Subregion || attr.City, addrStr) || 'İstanbul';
  const districtRaw =
    (attr.Subregion && normalizeTr(attr.Subregion) !== normalizeTr(province) ? attr.Subregion : null) ||
    (attr.City && normalizeTr(attr.City) !== normalizeTr(province) ? attr.City : null) ||
    'Merkez';
  const district = String(districtRaw).replace(/\s+İlçesi$/i, '').trim();

  const neighborhood = String(
    attr.Nbrhd ||
      (attr.City && normalizeTr(attr.City) !== normalizeTr(district) && normalizeTr(attr.City) !== normalizeTr(province)
        ? attr.City
        : '') ||
      `${district} Merkez`
  ).trim();

  const placeName = String(attr.PlaceName || '').trim();
  const stRaw = String(attr.StName || '').trim();
  const houseNumber = String(attr.AddNum || '').trim();

  // ArcGIS bazen "24." gibi sadece sayı döndürür, Match_addr içinde "24. Sokak" geçer
  let street = stRaw;
  if (street && /^\d+\.?$/.test(street) && addrStr) {
    const m = addrStr.match(new RegExp(`(${street.replace('.', '\\.')}\\s*(?:Sokak|Sk\\.?|Caddesi|Cad\\.?|Bulvarı))`, 'i'));
    if (m) street = m[1];
  }
  if (!street && !placeName && addrStr) {
    const parts = addrStr.split(',').map((s) => s.trim());
    const foundSt = parts.find((p) => /(sokak|caddesi|cad\.|bulvar|sk\.|yolu)/i.test(p));
    if (foundSt) street = foundSt;
  }

  const isPoi = Boolean(placeName);
  const fullStreet = street ? `${street}${houseNumber ? ` No:${houseNumber}` : ''}`.trim() : '';
  const primaryTitle = placeName
    ? `${placeName}${neighborhood ? ` (${neighborhood})` : ''}`
    : fullStreet
    ? `${fullStreet}, ${neighborhood}`
    : neighborhood;

  return {
    id: `arc_${lat}_${lng}_${primaryTitle}`,
    label: addrStr || `${primaryTitle}, ${district}, ${province}`,
    shortLabel: `${primaryTitle} — ${district}, ${province}`,
    province,
    district,
    neighborhood,
    street: fullStreet || placeName,
    houseNumber,
    poiName: placeName,
    poiType: String(attr.Type || '').trim(),
    isPoi,
    isStreet: Boolean(fullStreet),
    lat,
    lng,
    category: attr.Type || (isPoi ? 'poi' : fullStreet ? 'street' : 'place')
  };
}

function parsePhotonFeature(feat) {
  const props = feat?.properties || {};
  const coords = feat?.geometry?.coordinates || [];
  const lng = Number(parseFloat(coords[0]).toFixed(6));
  const lat = Number(parseFloat(coords[1]).toFixed(6));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < 35.5 || lat > 42.5 || lng < 25.5 || lng > 45.2) return null;

  const province =
    matchTurkishProvince(props.state || props.county || props.city, `${props.state || ''},${props.city || ''}`) ||
    'İstanbul';
  const district = String(
    (props.county && normalizeTr(props.county) !== normalizeTr(province) ? props.county : null) ||
      (props.city && normalizeTr(props.city) !== normalizeTr(province) ? props.city : null) ||
      'Merkez'
  )
    .replace(/\s+İlçesi$/i, '')
    .trim();
  const neighborhood = String(props.district || props.locality || `${district} Merkez`).trim();
  const houseNumber = String(props.housenumber || '').trim();
  const streetBase = String(props.street || '').trim();
  const street = streetBase ? `${streetBase}${houseNumber ? ` No:${houseNumber}` : ''}`.trim() : '';
  const poiName =
    props.name && normalizeTr(props.name) !== normalizeTr(streetBase) && normalizeTr(props.name) !== normalizeTr(neighborhood)
      ? String(props.name).trim()
      : '';
  const isPoi = Boolean(poiName);

  const primaryTitle = poiName
    ? `${poiName}${street ? `, ${street}` : neighborhood ? ` (${neighborhood})` : ''}`
    : street
    ? `${street}, ${neighborhood}`
    : props.name || neighborhood;

  return {
    id: `pho_${props.osm_id || `${lat}_${lng}`}`,
    label: [poiName, street, neighborhood, district, province].filter(Boolean).join(', '),
    shortLabel: `${primaryTitle} — ${district}, ${province}`,
    province,
    district,
    neighborhood,
    street: street || poiName,
    houseNumber,
    poiName,
    poiType: String(props.osm_value || '').trim(),
    isPoi,
    isStreet: Boolean(street),
    lat,
    lng,
    category: props.osm_value || 'place'
  };
}

// ============================================================================
// 1. CANLI ADRES / SOKAK / CADDE / POI OTOMATİK DOLDURMA (ARCGIS + PHOTON + NOMINATIM)
// ============================================================================
export async function searchTurkeyLocations(query, limit = 8, biasLat = null, biasLng = null) {
  const rawQ = String(query || '').trim();
  if (rawQ.length < 2) return [];

  const q = normalizeTurkishGeoQuery(rawQ);
  const cacheKey = `search3:${q.toLowerCase()}:${limit}:${biasLat ? Number(biasLat).toFixed(2) : ''}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const arcgisParams = new URLSearchParams({
    SingleLine: q,
    countryCode: 'TUR',
    f: 'json',
    langCode: 'TR',
    outFields: 'Match_addr,StName,AddNum,Nbrhd,City,Subregion,Region,PlaceName,Type',
    maxLocations: String(Math.min(8, limit))
  });
  if (Number.isFinite(Number(biasLat)) && Number.isFinite(Number(biasLng))) {
    arcgisParams.set('location', `${biasLng},${biasLat}`);
  }

  const photonParams = new URLSearchParams({
    q,
    limit: String(Math.min(8, limit)),
    bbox: '25.5,35.8,45.0,42.3'
  });
  if (Number.isFinite(Number(biasLat)) && Number.isFinite(Number(biasLng))) {
    photonParams.set('lat', String(biasLat));
    photonParams.set('lon', String(biasLng));
  }

  const [arcRes, phoRes, nomRes] = await Promise.allSettled([
    fetchJson(
      `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?${arcgisParams.toString()}`,
      5500
    ),
    fetchJson(`https://photon.komoot.io/api/?${photonParams.toString()}`, 5000),
    fetchJson(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=tr&accept-language=tr&limit=${limit}&q=${encodeURIComponent(
        q
      )}`,
      5500
    )
  ]);

  const combined = [];
  if (arcRes.status === 'fulfilled' && Array.isArray(arcRes.value?.candidates)) {
    for (const c of arcRes.value.candidates) {
      const parsed = parseArcgisCandidate(c);
      if (parsed) combined.push(parsed);
    }
  }
  if (phoRes.status === 'fulfilled' && Array.isArray(phoRes.value?.features)) {
    for (const f of phoRes.value.features) {
      const parsed = parsePhotonFeature(f);
      if (parsed) combined.push(parsed);
    }
  }
  if (nomRes.status === 'fulfilled' && Array.isArray(nomRes.value)) {
    for (const item of nomRes.value) {
      combined.push(extractAddressParts(item));
    }
  }

  const deduped = [];
  const seen = new Set();
  for (const item of combined) {
    const key = `${normalizeTr(item.shortLabel)}_${item.lat.toFixed(3)}_${item.lng.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(item);
    }
    if (deduped.length >= limit) break;
  }

  return setCached(cacheKey, deduped);
}

// ============================================================================
// 2. GPS KOORDİNATINDAN TERS GEOCODING (ARCGIS + NOMINATIM ZOOM=18)
// ============================================================================
export async function reverseGeocodeTurkey(lat, lng) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) {
    throw new Error('Geçersiz GPS koordinatları');
  }

  const cacheKey = `rev18v2:${nLat.toFixed(5)},${nLng.toFixed(5)}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  // 1. Önce hızlı & sokak/kapı-no hassas ArcGIS Reverse Geocoder
  try {
    const arcUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${nLng},${nLat}&f=json&langCode=TR`;
    const arcData = await fetchJson(arcUrl, 5000);
    if (arcData?.address) {
      const a = arcData.address;
      const province = matchTurkishProvince(a.Region || a.Subregion || a.City, a.Match_addr) || 'İstanbul';
      const district = String(
        (a.Subregion && normalizeTr(a.Subregion) !== normalizeTr(province) ? a.Subregion : null) ||
          a.District ||
          a.City ||
          'Merkez'
      ).trim();
      const neighborhood = String(
        a.Neighborhood ||
          (a.City && normalizeTr(a.City) !== normalizeTr(district) && normalizeTr(a.City) !== normalizeTr(province)
            ? a.City
            : '') ||
          `${district} Merkez`
      ).trim();
      const houseNumber = String(a.AddNum || '').trim();
      const rawAddr = String(a.Address || a.ShortLabel || '').trim();
      const streetClean = houseNumber
        ? rawAddr.replace(new RegExp(`\\s+${houseNumber}$`), '').trim()
        : rawAddr;
      const street = streetClean
        ? `${streetClean}${houseNumber ? ` No:${houseNumber}` : ''}`.trim()
        : '';
      const parsed = {
        id: `arcrev_${nLat}_${nLng}`,
        label: a.Match_addr || `${street}, ${neighborhood}, ${district}, ${province}`,
        shortLabel: `${street ? `${street}, ` : ''}${neighborhood} — ${district}, ${province}`,
        province,
        district,
        neighborhood,
        street,
        houseNumber,
        poiName: String(a.PlaceName || '').trim(),
        isStreet: Boolean(street),
        lat: Number(nLat.toFixed(6)),
        lng: Number(nLng.toFixed(6))
      };
      return setCached(cacheKey, parsed);
    }
  } catch {
    // Nominatim fallback
  }

  const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=tr&zoom=18&lat=${nLat}&lon=${nLng}`;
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

// Valhalla Polyline6 Çözücü (Hassasiyet: 1e6)
function decodePolyline6(str) {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coords = [];
  const factor = 1e6;
  while (index < str.length) {
    let shift = 0;
    let result = 0;
    let b;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    coords.push([Number((lat / factor).toFixed(6)), Number((lng / factor).toFixed(6))]);
  }
  return coords;
}

function mapValhallaManeuverModifier(type) {
  // Valhalla maneuver types: 9=slight right, 10=right, 11=sharp right, 12/13=uturn, 14=sharp left, 15=left, 16=slight left
  if (type === 9) return 'slight right';
  if (type === 10 || type === 20 || type === 18) return 'right';
  if (type === 11) return 'sharp right';
  if (type === 12 || type === 13) return 'uturn';
  if (type === 14) return 'sharp left';
  if (type === 15 || type === 21 || type === 19) return 'left';
  if (type === 16) return 'slight left';
  return 'straight';
}

async function fetchValhallaRoute({ fLat, fLng, tLat, tLng, avoidTolls = false }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const body = {
      locations: [
        { lat: fLat, lon: fLng },
        { lat: tLat, lon: tLng }
      ],
      costing: 'auto',
      costing_options: {
        auto: avoidTolls
          ? { use_tolls: 0, use_ferry: 0, use_highways: 0.35 }
          : { use_tolls: 1, use_ferry: 0.2 }
      },
      directions_options: { units: 'kilometers', language: 'tr-TR' }
    };
    const res = await fetch('https://valhalla1.openstreetmap.de/route', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`Valhalla HTTP ${res.status}`);
    const data = await res.json();
    const leg = data?.trip?.legs?.[0];
    if (!leg?.shape) throw new Error('Valhalla shape yok');

    const polyline = decodePolyline6(leg.shape);
    const steps = [];
    let cumKm = 0;
    for (const m of leg.maneuvers || []) {
      const lenKm = Number(m.length || 0);
      const durMin = Number(((m.time || 0) / 60).toFixed(1));
      const idx = Math.min(polyline.length - 1, Math.max(0, Number(m.begin_shape_index || 0)));
      const pt = polyline[idx] || [fLat, fLng];
      const roadOrLine = Array.isArray(m.street_names) && m.street_names.length > 0
        ? m.street_names.join(' · ')
        : 'Karayolu';
      const isArrive = m.type === 4 || m.type === 5 || m.type === 6;
      const isDepart = m.type === 1 || m.type === 2 || m.type === 3;

      steps.push({
        id: `val_${avoidTolls ? 'free' : 'fast'}_${steps.length}`,
        atKm: Number(cumKm.toFixed(2)),
        distanceKm: Number(lenKm.toFixed(2)),
        durationMin: durMin,
        kind: isDepart ? 'depart' : isArrive ? 'arrive' : m.toll ? 'toll' : 'turn',
        maneuverType: isDepart ? 'depart' : isArrive ? 'arrive' : 'turn',
        modifier: mapValhallaManeuverModifier(m.type),
        title: (m.verbal_pre_transition_instruction || m.instruction || 'Devam edin').split('.')[0].slice(0, 56),
        instruction: m.instruction || `${roadOrLine} boyunca ilerleyin`,
        roadOrLine,
        lat: pt[0],
        lng: pt[1],
        checkpointCost: 0
      });
      cumKm += lenKm;
    }

    return {
      id: avoidTolls ? 'route_toll_free' : 'route_fast',
      label: avoidTolls ? 'Ücretsiz Yol (Gişesiz)' : 'En Hızlı Rota (Otoyol)',
      isTollFree: avoidTolls,
      distanceKm: Number((data.trip.summary?.length || cumKm).toFixed(1)),
      durationMin: Math.max(2, Math.round((data.trip.summary?.time || 0) / 60)),
      polyline,
      steps,
      engine: 'valhalla'
    };
  } finally {
    clearTimeout(timer);
  }
}

function parseOsrmRouteObject(route, fLat, fLng, idx = 0) {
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

      const firstInter = Array.isArray(st.intersections) ? st.intersections[0] : null;
      const lanes = Array.isArray(firstInter?.lanes)
        ? firstInter.lanes.map((l) => ({
            valid: Boolean(l.valid),
            indications: Array.isArray(l.indications) ? l.indications : ['straight']
          }))
        : null;

      rawSteps.push({
        id: `osrm_${idx}_${rawSteps.length}`,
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
        ref: st.ref || '',
        destinations: st.destinations || '',
        lanes,
        lat: Number(loc[1].toFixed(6)),
        lng: Number(loc[0].toFixed(6)),
        checkpointCost: 0
      });
      cumDistM += distM;
    }
  }

  const steps = rawSteps.filter((st, sIdx) => {
    if (sIdx === 0 || sIdx === rawSteps.length - 1) return true;
    if (st.maneuverType === 'exit roundabout' && st.distanceKm < 0.05) return false;
    return st.distanceKm >= 0.04 || st.kind === 'highway';
  });

  return {
    id: idx === 0 ? 'route_fast' : `route_alt_${idx}`,
    label: idx === 0 ? 'En Hızlı Rota (Otoyol)' : `Alternatif Yol ${idx}`,
    isTollFree: false,
    distanceKm: Number((route.distance / 1000).toFixed(1)),
    durationMin: Math.max(2, Math.round(route.duration / 60)),
    polyline,
    steps,
    engine: 'osrm'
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

  const cacheKey = `osrm_multi_v2:${coordStr}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordStr}?alternatives=2&overview=full&geometries=geojson&steps=true`;

  // Paralel olarak OSRM (en hızlı + alternatif) ve Valhalla (ücretsiz / gişesiz yol) çek
  const [osrmRes, tollFreeRes] = await Promise.allSettled([
    fetchJson(osrmUrl, 9000),
    hasVia ? Promise.resolve(null) : fetchValhallaRoute({ fLat, fLng, tLat, tLng, avoidTolls: true })
  ]);

  const alternatives = [];

  if (osrmRes.status === 'fulfilled' && Array.isArray(osrmRes.value?.routes) && osrmRes.value.routes.length > 0) {
    osrmRes.value.routes.slice(0, 2).forEach((r, idx) => {
      alternatives.push(parseOsrmRouteObject(r, fLat, fLng, idx));
    });
  } else {
    // OSRM başarısız olursa Valhalla hızlı rotayı dene
    try {
      const valFast = await fetchValhallaRoute({ fLat, fLng, tLat, tLng, avoidTolls: false });
      alternatives.push(valFast);
    } catch {
      // ignore
    }
  }

  // Ücretsiz (gişesiz) Valhalla rotasını ekle (mevcut en hızlı rotadan anlamlı şekilde farklıysa veya tek rotaysa)
  if (tollFreeRes.status === 'fulfilled' && tollFreeRes.value) {
    const tf = tollFreeRes.value;
    const primary = alternatives[0];
    if (!primary) {
      alternatives.push(tf);
    } else {
      const distDiff = Math.abs(tf.distanceKm - primary.distanceKm);
      const durDiff = Math.abs(tf.durationMin - primary.durationMin);
      if (distDiff >= 2.5 || durDiff >= 5) {
        alternatives.push(tf);
      } else {
        // Zaten en hızlı rota ücretsiz yolla aynıysa işaretle
        primary.isTollFree = true;
        primary.label = 'En Hızlı Rota (Ücretsiz)';
      }
    }
  }

  if (alternatives.length === 0) {
    throw new Error('Rota servislerinden yanıt alınamadı');
  }

  const main = alternatives[0];
  const payload = {
    distanceKm: main.distanceKm,
    durationMin: main.durationMin,
    polyline: main.polyline,
    steps: main.steps,
    alternatives,
    live: true
  };

  return setCached(cacheKey, payload);
}

// ============================================================================
// 4. MANUEL ARAÇ İÇİN WEB / GOOGLE YAKIT TÜKETİMİ ARAMA & AKILLI TAHMİN
// ============================================================================
export async function lookupVehicleFuelWeb({ query, category = 'car', fuelHint = '' }) {
  const rawQ = String(query || '').trim();
  if (rawQ.length < 2) {
    throw new Error('Lütfen marka ve model bilgisi girin');
  }

  const cacheKey = `veh:${rawQ.toLowerCase()}:${category}:${fuelHint}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const lower = rawQ.toLowerCase();
  const isEv =
    category === 'ev' ||
    fuelHint === 'elektrik_dc' ||
    /\b(ev|elektrik|electric|tesla|togg|ioniq|byd|zoe|taycan|eqa|eqb|eqe|ex30|mg4|e-208|e-2008|kwh)\b/i.test(lower);
  const isMoto =
    category === 'moto' ||
    /\b(pcx|nmax|xmax|forza|vespa|yamaha|honda\s*(dio|activa|cb|nc|africa)|bajaj|pulsar|dominar|cfmoto|kawasaki|ducati|scooter|moto|\d{2,4}\s*cc)\b/i.test(lower);
  const isTruck =
    category === 'truck' ||
    /\b(tır|tir|kamyon|actros|axor|f-max|scania|volvo\s*fh|man\s*tgx|daf\s*xf|iveco\s*s-way|çekici)\b/i.test(lower);
  const isBus =
    category === 'bus' ||
    /\b(otobüs|otobus|travego|tourismo|setra|lion's\s*coach|maraton|prestij|sultan|midibüs)\b/i.test(lower);
  const isVan =
    category === 'van' ||
    /\b(doblo|fiorino|caddy|transporter|transit|courier|connect|custom|kangoo|trafic|master|vito|sprinter|berlingo|rifter|partner|boxer|ducato|jumper|hilux|l200|ranger|amarok|d-max|daily|bongo|h-100|kamyonet|panelvan)\b/i.test(lower);
  const isHybrid = /\b(hybrid|hibrit|e-tech|e:hev|dm-i|phev|mhev)\b/i.test(lower);
  const isDiesel =
    !isEv &&
    (fuelHint === 'motorin' ||
      /\b(dizel|diesel|tdci|tdi|dci|cdti|crdi|multijet|mjet|bluehdi|hdi|ecoblue|d-4d|cdi|jtd)\b/i.test(lower));
  const isLpg = !isEv && (fuelHint === 'lpg' || /\b(lpg|eco-g|fabrika\s*lpg)\b/i.test(lower));

  const detectedFuel = isEv ? 'elektrik_dc' : isLpg ? 'lpg' : isDiesel ? 'motorin' : 'benzin';
  const detectedCategory = isTruck ? 'truck' : isBus ? 'bus' : isMoto ? 'moto' : isEv ? 'ev' : isVan ? 'van' : 'car';

  // Canlı web sayfasından (auto-data.net) teknik yakıt tüketimi + şanzıman/vites okumayı dene
  let webCombined = null;
  let webCity = null;
  let webHighway = null;
  let webTransmission = null;
  let webGearboxLabel = '';
  let webSource = '';

  try {
    const searchUrl = `https://www.auto-data.net/en/results?search=${encodeURIComponent(rawQ)}`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5500);
    const r = await fetch(searchUrl, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'
      }
    });
    clearTimeout(t);
    if (r.ok) {
      const html = await r.text();
      const tokens = lower.split(/\s+/).filter((w) => w.length >= 2 && !/^(19|20)\d{2}$/.test(w));
      const linkMatches = [...html.matchAll(/href="((?:https:\/\/www\.auto-data\.net)?\/en\/[a-z0-9-]+-\d+)"/gi)]
        .map((m) => (m[1].startsWith('http') ? m[1] : `https://www.auto-data.net${m[1]}`));
      const bestLink = linkMatches.find((u) => {
        const ul = u.toLowerCase();
        return tokens.slice(0, 2).every((tok) => ul.includes(tok.replace(/[^a-z0-9]/g, '')));
      });

      if (bestLink) {
        const ctrl2 = new AbortController();
        const t2 = setTimeout(() => ctrl2.abort(), 5500);
        const r2 = await fetch(bestLink, {
          signal: ctrl2.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'
          }
        });
        clearTimeout(t2);
        if (r2.ok) {
          const h2 = await r2.text();
          const rows = [...h2.matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/gi)].map((m) =>
            m[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
          );
          for (const row of rows) {
            if (/number of gears|gearbox|transmission/i.test(row) && !webTransmission) {
              webGearboxLabel = row.replace(/number of gears and type of gearbox/i, '').trim();
              if (/cvt/i.test(row)) webTransmission = 'cvt_hybrid';
              else if (/\b4\b.*auto/i.test(row)) webTransmission = 'auto_4';
              else if (/\b(7|8|9)\b/i.test(row) && /auto|dsg|dct|s-tronic|tiptronic/i.test(row)) webTransmission = 'auto_7_8';
              else if (/\b6\b.*auto/i.test(row)) webTransmission = 'auto_6';
              else if (/\b6\b.*manual/i.test(row)) webTransmission = 'manual_6';
              else if (/\b5\b.*manual/i.test(row)) webTransmission = 'manual_5';
            }
            const numMatch = row.match(/(\d{1,2}(?:\.\d{1,2})?)\s*(?:l\/100|kwh\/100)/i);
            if (!numMatch) continue;
            const val = Number(numMatch[1]);
            if (!Number.isFinite(val) || val <= 0.5 || val > 60) continue;
            if (/urban/i.test(row) && !/extra/i.test(row) && !webCity) webCity = val;
            else if (/extra\s*urban/i.test(row) && !webHighway) webHighway = val;
            else if (/combined|average|consumption/i.test(row) && !webCombined) webCombined = val;
          }
          if (webCity || webHighway || webCombined) {
            webSource = 'Auto-Data.net + Gerçek Test Kalibrasyonu';
          }
        }
      }
    }
  } catch {
    // akıllı motor hacmi / kategori referansına geç
  }

  const drivetrain = lookupModelDrivetrainSpec({
    query: rawQ,
    vehicleType: detectedCategory,
    fuel: detectedFuel
  });

  const resolvedTransmission = webTransmission || drivetrain.transmission;
  const rpmAt100Kmh = drivetrain.rpmAt100Kmh;

  // Fabrika verisi (Auto-Data veya motor hacmi) vs Gerçek Kullanım Ortalaması
  let factoryCity = drivetrain.factoryCityCons;
  let factoryHwy = drivetrain.factoryHighwayCons;

  if (webCity && webHighway) {
    factoryCity = webCity;
    factoryHwy = webHighway;
  } else if (webCombined) {
    factoryCity = Number((isEv ? webCombined * 0.92 : webCombined * 1.2).toFixed(1));
    factoryHwy = Number((isEv ? webCombined * 1.08 : webCombined * 0.84).toFixed(1));
  }

  // Gerçek kullanım ortalaması: fabrika verisiyle yetinmez, vites/RPM yükü ve gerçek yol testini yansıtır!
  const rpmGap = isEv ? 1.08 : rpmAt100Kmh >= 2800 ? 1.22 : rpmAt100Kmh >= 2200 ? 1.18 : 1.14;
  const realCity = drivetrain.matched
    ? drivetrain.realWorldCityCons
    : Number((factoryCity * rpmGap).toFixed(1));
  const realHwy = drivetrain.matched
    ? drivetrain.realWorldHighwayCons
    : Number((factoryHwy * (isEv ? 1.08 : rpmAt100Kmh >= 2800 ? 1.25 : 1.18)).toFixed(1));

  const result = {
    ok: true,
    query: rawQ,
    category: detectedCategory,
    fuel: drivetrain.fuel || detectedFuel,
    cityCons: Number(realCity.toFixed(1)),
    highwayCons: Number(realHwy.toFixed(1)),
    realWorldCityCons: Number(realCity.toFixed(1)),
    realWorldHighwayCons: Number(realHwy.toFixed(1)),
    factoryCityCons: Number(factoryCity.toFixed(1)),
    factoryHighwayCons: Number(factoryHwy.toFixed(1)),
    combinedCons: Number((realCity * 0.45 + realHwy * 0.55).toFixed(1)),
    transmission: resolvedTransmission,
    rpmAt100Kmh,
    rpmAt120Kmh: Math.round(rpmAt100Kmh * 1.2),
    webGearboxLabel,
    drivetrainNote: drivetrain.drivetrainNote,
    axleClass: isTruck ? 5 : isBus ? 3 : isMoto ? 6 : isVan && /\b(transporter|transit|master|sprinter|crafter|boxer|ducato|jumper|daily)\b/i.test(lower) ? 2 : 1,
    tireCount: isTruck ? 12 : isBus ? 6 : isMoto ? 2 : 4,
    source: webSource || drivetrain.source,
    googleSearchUrl: `https://www.google.com/search?q=${encodeURIComponent(`${rawQ} gerçek yakıt tüketimi kullanıcı yorumları`)}`,
    googleRpmSearchUrl: drivetrain.googleRpmSearchUrl
  };

  return setCached(cacheKey, result);
}

// ============================================================================
// 5. YAKINDAKİ GERÇEK OTOBÜS DURAKLARI & METRO / TRAMVAY İSTASYONLARI (OVERPASS)
// ============================================================================
export async function fetchNearbyTransitStops(lat, lng) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) {
    return { busStops: [], metroStations: [], ferryPiers: [], source: 'invalid' };
  }

  const cacheKey = `stops_v3:${nLat.toFixed(3)},${nLng.toFixed(3)}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const query = `[out:json][timeout:6];(
    node["highway"="bus_stop"](around:1000,${nLat.toFixed(5)},${nLng.toFixed(5)});
    node["public_transport"~"platform|stop_position"]["bus"="yes"](around:1000,${nLat.toFixed(5)},${nLng.toFixed(5)});
    node["railway"~"station|halt|tram_stop"](around:2400,${nLat.toFixed(5)},${nLng.toFixed(5)});
    node["station"="subway"](around:2400,${nLat.toFixed(5)},${nLng.toFixed(5)});
    node["amenity"="ferry_terminal"](around:3000,${nLat.toFixed(5)},${nLng.toFixed(5)});
  )->.stops;
  .stops out body 45;
  rel(bn.stops)["type"="route"]["route"~"bus|subway|tram|light_rail|train|ferry|share_taxi|minibus"];
  out body 70;`;

  const mirrors = [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
  ];

  const haversineM = (aLat, aLng, bLat, bLng) => {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(bLat - aLat);
    const dLng = toRad(bLng - aLng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  for (const endpoint of mirrors) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': USER_AGENT
        },
        body: `data=${encodeURIComponent(query)}`
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      const elements = Array.isArray(data?.elements) ? data.elements : [];

      const memberRoutes = new Map();
      const allPassingRoutes = new Map();
      for (const el of elements) {
        if (el?.type !== 'relation') continue;
        const t = el.tags || {};
        const ref = (t.ref || t.short_name || t.name || '').trim();
        if (!ref) continue;
        const shortRef = ref.length > 18 ? (t.ref || ref.split(':')[0].trim()).slice(0, 18) : ref;
        if (!shortRef) continue;
        if (!allPassingRoutes.has(shortRef)) {
          allPassingRoutes.set(shortRef, {
            ref: shortRef,
            name: t.name || shortRef,
            routeType: t.route || ''
          });
        }
        for (const m of el.members || []) {
          const k1 = `${m.type}:${m.ref}`;
          if (!memberRoutes.has(k1)) memberRoutes.set(k1, new Set());
          memberRoutes.get(k1).add(shortRef);
          const k2 = String(m.ref);
          if (!memberRoutes.has(k2)) memberRoutes.set(k2, new Set());
          memberRoutes.get(k2).add(shortRef);
        }
      }

      const rawBus = [];
      const rawMetro = [];
      const rawFerry = [];
      const cleanRefs = (raw) =>
        raw
          ? String(raw)
              .split(/[;,/|]/)
              .map((s) => s.trim())
              .filter((s) => s.length > 0 && s.length <= 18)
          : [];

      for (const el of elements) {
        if (el?.type !== 'node' && el?.type !== 'way') continue;
        const eLat = Number.isFinite(el.lat) ? el.lat : el.center?.lat;
        const eLng = Number.isFinite(el.lon) ? el.lon : el.center?.lon;
        if (!Number.isFinite(eLat) || !Number.isFinite(eLng)) continue;
        const t = el.tags || {};
        const rawName = (t.name || t['name:tr'] || '').trim();
        if (t.railway === 'subway_entrance' && !rawName) continue;

        const isFerry = t.amenity === 'ferry_terminal' || t.ferry === 'yes';
        const isMetro =
          Boolean(t.railway && /station|halt|subway_entrance|tram_stop/i.test(t.railway)) ||
          t.station === 'subway' ||
          t.subway === 'yes' ||
          t.tram === 'yes';
        const isBus =
          t.highway === 'bus_stop' ||
          t.bus === 'yes' ||
          (t.public_transport && /platform|stop_position/i.test(t.public_transport) && !isMetro && !isFerry);
        if (!isFerry && !isMetro && !isBus) continue;

        const lineSet = new Set([
          ...cleanRefs(t.route_ref),
          ...cleanRefs(t.bus_routes),
          ...cleanRefs(t.lines),
          ...(isMetro ? cleanRefs(t.ref) : [])
        ]);
        const r1 = memberRoutes.get(`${el.type}:${el.id}`);
        if (r1) r1.forEach((c) => lineSet.add(c));
        const r2 = memberRoutes.get(String(el.id));
        if (r2) r2.forEach((c) => lineSet.add(c));

        if (!rawName && lineSet.size === 0 && !t.highway) continue;

        const name =
          rawName ||
          (isMetro ? 'Metro / Tramvay İstasyonu' : isFerry ? 'Vapur İskelesi' : 'Otobüs Durağı');

        const airMeters = Math.round(haversineM(nLat, nLng, eLat, eLng));
        const walkMeters = Math.max(30, Math.round(airMeters * 1.24));
        const item = {
          id: String(el.id),
          name,
          lat: Number(eLat.toFixed(6)),
          lng: Number(eLng.toFixed(6)),
          airMeters,
          walkMeters,
          walkMin: Math.max(1, Math.round(walkMeters / 78)),
          lines: [...lineSet].slice(0, 12),
          lineCode: [...lineSet][0] || '',
          isLiveOsm: true
        };
        if (isFerry) rawFerry.push(item);
        else if (isMetro) rawMetro.push(item);
        else rawBus.push(item);
      }

      const dedupe = (arr, limit) => {
        const sorted = [...arr].sort((a, b) => a.airMeters - b.airMeters);
        const out = [];
        for (const st of sorted) {
          const norm = st.name.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
          const ex = out.find(
            (o) =>
              o.name.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim() === norm &&
              haversineM(o.lat, o.lng, st.lat, st.lng) <= 220
          );
          if (ex) {
            ex.lines = [...new Set([...ex.lines, ...st.lines])].slice(0, 12);
            if (!ex.lineCode && ex.lines[0]) ex.lineCode = ex.lines[0];
          } else {
            out.push({ ...st });
          }
          if (out.length >= limit) break;
        }
        return out;
      };

      const payload = {
        busStops: dedupe(rawBus, 8),
        metroStations: dedupe(rawMetro, 6),
        ferryPiers: dedupe(rawFerry, 4),
        passingRoutes: [...allPassingRoutes.values()].slice(0, 24),
        source: 'overpass'
      };
      if (payload.busStops.length + payload.metroStations.length + payload.ferryPiers.length > 0) {
        return setCached(cacheKey, payload);
      }
    } catch {
      clearTimeout(timer);
    }
  }

  // Overpass aynaları meşgulse ArcGIS canlı istasyon sorgusuna düş
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?category=${encodeURIComponent(
      'Subway Station,Metro Station,Train Station,Light Rail,Tram,Ferry'
    )}&location=${nLng.toFixed(5)},${nLat.toFixed(5)}&maxLocations=10&outFields=PlaceName,Type&f=json`;
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': USER_AGENT } });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const metroStations = [];
      const ferryPiers = [];
      for (const c of json?.candidates || []) {
        const eLat = Number(c?.location?.y);
        const eLng = Number(c?.location?.x);
        const name = String(c?.attributes?.PlaceName || c?.address || '').trim();
        const type = String(c?.attributes?.Type || '').toLowerCase();
        if (!name || !Number.isFinite(eLat) || !Number.isFinite(eLng)) continue;
        const airMeters = Math.round(haversineM(nLat, nLng, eLat, eLng));
        if (airMeters > 4500) continue;
        const walkMeters = Math.max(40, Math.round(airMeters * 1.24));
        const item = {
          id: `arc_${eLat.toFixed(4)}_${eLng.toFixed(4)}`,
          name: /istasyon|metro|tram|gar|iskele/i.test(name) ? name : `${name} İstasyonu`,
          lat: Number(eLat.toFixed(6)),
          lng: Number(eLng.toFixed(6)),
          airMeters,
          walkMeters,
          walkMin: Math.max(1, Math.round(walkMeters / 78)),
          lines: [],
          lineCode: '',
          isLiveOsm: true
        };
        if (type.includes('ferry')) ferryPiers.push(item);
        else if (type.includes('metro') || type.includes('subway') || type.includes('tram') || type.includes('light')) {
          metroStations.push(item);
        }
      }
      if (metroStations.length + ferryPiers.length > 0) {
        return setCached(cacheKey, {
          busStops: [],
          metroStations: metroStations.sort((a, b) => a.airMeters - b.airMeters).slice(0, 6),
          ferryPiers: ferryPiers.sort((a, b) => a.airMeters - b.airMeters).slice(0, 3),
          passingRoutes: [],
          source: 'arcgis'
        });
      }
    }
  } catch {
    // ignore
  }

  return { busStops: [], metroStations: [], ferryPiers: [], passingRoutes: [], source: 'fallback' };
}


