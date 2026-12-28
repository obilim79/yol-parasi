// ============================================================================
// GERÇEK YAKIN OTOBÜS / METRO / TRAMVAY / VAPUR DURAKLARI & GEÇEN HATLAR SERVİSİ
// Backend (/api/transit/nearby) + Doğrudan İstemci Overpass API (Vercel Uyumlu!)
// OSM durak düğümleri + rel(bn.stops) ile duraktan geçen GERÇEK hat numaralarını çeker.
// ============================================================================

const NEARBY_CACHE = new Map();
const CACHE_TTL_MS = 8 * 60 * 1000;

const OVERPASS_MIRRORS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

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

function cleanRefList(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/[;,/|]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 18);
}

export function parseOverpassTransitElements(elements = [], originLat, originLng) {
  const memberRoutes = new Map(); // stopId -> Set<lineCode>
  const allPassingRoutes = new Map(); // ref -> { ref, name, routeType }

  // 1. Önce tüm otobüs/metro/tramvay/vapur hat ilişkilerini (relation) tara ve hangi duraklardan geçtiğini eşleştir!
  for (const el of elements) {
    if (el?.type !== 'relation') continue;
    const t = el.tags || {};
    const rType = t.route || '';
    const ref = (t.ref || t.short_name || t.name || '').trim();
    if (!ref) continue;
    const shortRef = ref.length > 18 ? (t.ref || ref.split(':')[0].trim()).slice(0, 18) : ref;
    if (!shortRef) continue;

    if (!allPassingRoutes.has(shortRef)) {
      allPassingRoutes.set(shortRef, {
        ref: shortRef,
        name: t.name || (t.from && t.to ? `${t.from} – ${t.to}` : shortRef),
        routeType: rType
      });
    }

    for (const m of el.members || []) {
      const mKey = `${m.type}:${m.ref}`;
      if (!memberRoutes.has(mKey)) memberRoutes.set(mKey, new Set());
      memberRoutes.get(mKey).add(shortRef);
      const idOnly = String(m.ref);
      if (!memberRoutes.has(idOnly)) memberRoutes.set(idOnly, new Set());
      memberRoutes.get(idOnly).add(shortRef);
    }
  }

  const rawBus = [];
  const rawMetro = [];
  const rawFerry = [];

  // 2. Durak düğümlerini ve istasyon alanlarını işle
  for (const el of elements) {
    if (el?.type !== 'node' && el?.type !== 'way') continue;
    const lat = Number.isFinite(el.lat) ? el.lat : el.center?.lat;
    const lng = Number.isFinite(el.lon) ? el.lon : el.center?.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const t = el.tags || {};
    const rawName = (t.name || t['name:tr'] || t.description || '').trim();

    // İsimsiz metro giriş kapıları (subway_entrance) yerine gerçek isimli istasyonları göster
    if (t.railway === 'subway_entrance' && !rawName) continue;

    const isFerry = t.amenity === 'ferry_terminal' || t.ferry === 'yes';
    const isMetro =
      Boolean(t.railway && /station|halt|subway_entrance|tram_stop/i.test(t.railway)) ||
      t.station === 'subway' ||
      t.subway === 'yes' ||
      t.tram === 'yes' ||
      t.light_rail === 'yes';
    const isBus =
      t.highway === 'bus_stop' ||
      t.bus === 'yes' ||
      (t.public_transport && /platform|stop_position/i.test(t.public_transport) && !isMetro && !isFerry);

    if (!isFerry && !isMetro && !isBus) continue;

    // Durak üzerindeki doğrudan etiketler + parent route relation'larından gelen gerçek hat numaraları
    const lineSet = new Set([
      ...cleanRefList(t.route_ref),
      ...cleanRefList(t.bus_routes),
      ...cleanRefList(t.lines),
      ...cleanRefList(t.ref && isMetro ? t.ref : '')
    ]);
    const relSet1 = memberRoutes.get(`${el.type}:${el.id}`);
    if (relSet1) relSet1.forEach((code) => lineSet.add(code));
    const relSet2 = memberRoutes.get(String(el.id));
    if (relSet2) relSet2.forEach((code) => lineSet.add(code));

    // Hem ismi hem hat etiketi olmayan belirsiz platform düğümlerini atla
    if (!rawName && lineSet.size === 0 && !t.highway) continue;

    const fallbackName = isMetro
      ? t.operator
        ? `${t.operator} İstasyonu`
        : 'Metro / Tramvay İstasyonu'
      : isFerry
      ? 'Vapur İskelesi'
      : 'Otobüs Durağı';
    const name = rawName || fallbackName;

    const airMeters = Math.round(haversineMeters(originLat, originLng, lat, lng));
    const walkMeters = Math.max(30, Math.round(airMeters * 1.24));
    const item = {
      id: String(el.id),
      name,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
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

  // Aynı isimli karşılıklı durakları birleştirip hat numaralarını tek listede topla
  const dedupeAndSort = (list, limit) => {
    const sorted = [...list].sort((a, b) => a.airMeters - b.airMeters);
    const merged = [];
    for (const st of sorted) {
      const normName = st.name.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
      const existing = merged.find(
        (m) =>
          m.name.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim() === normName &&
          haversineMeters(m.lat, m.lng, st.lat, st.lng) <= 220
      );
      if (existing) {
        const s = new Set([...existing.lines, ...st.lines]);
        existing.lines = [...s].slice(0, 12);
        if (!existing.lineCode && existing.lines[0]) existing.lineCode = existing.lines[0];
      } else {
        merged.push({ ...st });
      }
      if (merged.length >= limit) break;
    }
    return merged;
  };

  const busStops = dedupeAndSort(rawBus, 8);
  const metroStations = dedupeAndSort(rawMetro, 6);
  const ferryPiers = dedupeAndSort(rawFerry, 4);

  return {
    busStops,
    metroStations,
    ferryPiers,
    passingRoutes: [...allPassingRoutes.values()].slice(0, 24),
    source: 'overpass'
  };
}

async function fetchArcgisNearbyStations(nLat, nLng) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?category=${encodeURIComponent(
      'Subway Station,Metro Station,Train Station,Light Rail,Tram,Ferry'
    )}&location=${nLng.toFixed(5)},${nLat.toFixed(5)}&maxLocations=10&outFields=PlaceName,Type&f=json`;
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = await res.json();
    const cands = Array.isArray(json?.candidates) ? json.candidates : [];
    const metroStations = [];
    const ferryPiers = [];
    for (const c of cands) {
      const lat = Number(c?.location?.y);
      const lng = Number(c?.location?.x);
      const name = String(c?.attributes?.PlaceName || c?.address || '').trim();
      const type = String(c?.attributes?.Type || '').toLowerCase();
      if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const airMeters = Math.round(haversineMeters(nLat, nLng, lat, lng));
      if (airMeters > 4500) continue;
      const walkMeters = Math.max(40, Math.round(airMeters * 1.24));
      const item = {
        id: `arc_${lat.toFixed(4)}_${lng.toFixed(4)}`,
        name: /istasyon|metro|tram|gar|iskele/i.test(name) ? name : `${name} İstasyonu`,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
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
    if (metroStations.length + ferryPiers.length === 0) return null;
    return {
      busStops: [],
      metroStations: metroStations.sort((a, b) => a.airMeters - b.airMeters).slice(0, 6),
      ferryPiers: ferryPiers.sort((a, b) => a.airMeters - b.airMeters).slice(0, 3),
      passingRoutes: [],
      source: 'arcgis'
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function fetchNearbyTransitClient(lat, lng) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) {
    return { busStops: [], metroStations: [], ferryPiers: [], passingRoutes: [], source: 'invalid' };
  }

  const cacheKey = `${(Math.round(nLat * 400) / 400).toFixed(4)},${(Math.round(nLng * 400) / 400).toFixed(4)}`;
  const cached = NEARBY_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  // 1. Önce yerel/sunucu backend varsa hızlı önbellekli uç noktayı dene
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`/api/transit/nearby?lat=${nLat}&lng=${nLng}`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const total =
        (data?.busStops?.length || 0) +
        (data?.metroStations?.length || 0) +
        (data?.ferryPiers?.length || 0);
      if (total > 0) {
        NEARBY_CACHE.set(cacheKey, { ts: Date.now(), data });
        return data;
      }
    }
  } catch {
    // Statik Vercel dağıtımında doğrudan Overpass istemci sorgusuna düş
  }

  // 2. Doğrudan İstemci Tarafı Overpass API (5 ayna sunucu + rel(bn.stops) ile gerçek hat numaraları!)
  const query = `
[out:json][timeout:6];
(
  node["highway"="bus_stop"](around:1000,${nLat.toFixed(5)},${nLng.toFixed(5)});
  node["public_transport"~"platform|stop_position"]["bus"="yes"](around:1000,${nLat.toFixed(5)},${nLng.toFixed(5)});
  node["railway"~"station|halt|tram_stop"](around:2400,${nLat.toFixed(5)},${nLng.toFixed(5)});
  node["station"="subway"](around:2400,${nLat.toFixed(5)},${nLng.toFixed(5)});
  node["amenity"="ferry_terminal"](around:3000,${nLat.toFixed(5)},${nLng.toFixed(5)});
)->.stops;
.stops out body 45;
rel(bn.stops)["type"="route"]["route"~"bus|subway|tram|light_rail|train|ferry|share_taxi|minibus"];
out body 70;
`.trim();

  for (const endpoint of OVERPASS_MIRRORS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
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
      const parsed = parseOverpassTransitElements(json?.elements || [], nLat, nLng);
      const total = parsed.busStops.length + parsed.metroStations.length + parsed.ferryPiers.length;
      if (total > 0) {
        NEARBY_CACHE.set(cacheKey, { ts: Date.now(), data: parsed });
        return parsed;
      }
    } catch {
      clearTimeout(timer);
    }
  }

  // 3. Overpass aynaları yoğun/429 ise ArcGIS canlı istasyon sorgusuna düş
  const arcgisData = await fetchArcgisNearbyStations(nLat, nLng);
  if (arcgisData) {
    NEARBY_CACHE.set(cacheKey, { ts: Date.now(), data: arcgisData });
    return arcgisData;
  }

  return { busStops: [], metroStations: [], ferryPiers: [], passingRoutes: [], source: 'fallback' };
}
