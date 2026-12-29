import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { LocateFixed, MapPin, Loader2, X, Crosshair, ListTree, Check, Search, Building2 } from 'lucide-react';
import { TURKEY_PROVINCES, CITY_DISTRICTS_DB } from '../data/turkeyData';
import {
  STREET_CATALOG,
  getStreetsForNeighborhood,
  formatStreetPointLabel
} from '../data/streetCatalog';
import { TURKEY_AIRPORTS, TURKEY_YHT_STATIONS } from '../utils/navigationEngine';

function getDistrictsForProvince(cityName) {
  const entry = CITY_DISTRICTS_DB[cityName];
  if (entry) return Object.keys(entry);
  return ['Merkez', 'Cumhuriyet', 'İstasyon'];
}

function getNeighborhoodsForDistrict(cityName, districtName) {
  const list = CITY_DISTRICTS_DB[cityName]?.[districtName];
  if (list && list.length > 0) return list.map((n) => n.name);
  return [];
}

function resolvePointCoords(cityName, districtName, neighborhoodName) {
  const nList = CITY_DISTRICTS_DB[cityName]?.[districtName];
  if (nList) {
    const found = nList.find((item) => item.name === neighborhoodName) || nList[0];
    if (found) return { lat: found.lat, lng: found.lng };
  }
  const prov = TURKEY_PROVINCES.find((p) => p.name === cityName) || TURKEY_PROVINCES[15];
  return { lat: prov.lat, lng: prov.lng };
}

function normalizeTr(str) {
  return String(str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/i̇/g, 'i')
    .trim();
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

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function matchTurkishProvinceClient(rawCandidate, fallbackDisplay = '') {
  const candidates = [rawCandidate, ...String(fallbackDisplay || '').split(',')].filter(Boolean);
  for (const c of candidates) {
    const norm = normalizeTr(c).replace(/\s+ili$/i, '').trim();
    const exact = TURKEY_PROVINCES.find((p) => normalizeTr(p.name) === norm);
    if (exact) return exact.name;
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

export function findNearestLocalPlace(lat, lng) {
  let bestStreet = null;
  let minStreetD = Infinity;
  for (const s of STREET_CATALOG) {
    const d = haversineKm(lat, lng, s.lat, s.lng);
    if (d < minStreetD) {
      minStreetD = d;
      bestStreet = s;
    }
  }
  if (bestStreet && minStreetD <= 3.5) {
    return {
      province: bestStreet.province,
      district: bestStreet.district,
      neighborhood: bestStreet.neighborhood,
      street: bestStreet.street,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6))
    };
  }

  let best = null;
  let minD = Infinity;
  Object.entries(CITY_DISTRICTS_DB).forEach(([province, districts]) => {
    Object.entries(districts).forEach(([district, neighs]) => {
      neighs.forEach((n) => {
        const d = haversineKm(lat, lng, n.lat, n.lng);
        if (d < minD) {
          minD = d;
          best = {
            province,
            district,
            neighborhood: n.name,
            street: '',
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6))
          };
        }
      });
    });
  });
  if (best && minD <= 30) return best;

  let nearestProv = TURKEY_PROVINCES[15];
  let minProvD = Infinity;
  for (const p of TURKEY_PROVINCES) {
    const d = haversineKm(lat, lng, p.lat, p.lng);
    if (d < minProvD) {
      minProvD = d;
      nearestProv = p;
    }
  }
  return {
    province: nearestProv.name,
    district: 'Merkez',
    neighborhood: `Konum (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    street: '',
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6))
  };
}

function parseArcgisCandidateClient(c) {
  const attr = c?.attributes || {};
  const lat = Number(parseFloat(c?.location?.y).toFixed(6));
  const lng = Number(parseFloat(c?.location?.x).toFixed(6));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const addrStr = attr.Match_addr || c.address || '';
  const province =
    matchTurkishProvinceClient(attr.Region || attr.Subregion || attr.City, addrStr) ||
    findNearestLocalPlace(lat, lng).province;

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
    ? `${placeName}${neighborhood && normalizeTr(neighborhood) !== normalizeTr(placeName) ? ` (${neighborhood})` : ''}`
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
    lng
  };
}

function parsePhotonFeatureClient(feat) {
  const props = feat?.properties || {};
  const coords = feat?.geometry?.coordinates || [];
  const lng = Number(parseFloat(coords[0]).toFixed(6));
  const lat = Number(parseFloat(coords[1]).toFixed(6));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < 35.5 || lat > 42.5 || lng < 25.5 || lng > 45.2) return null;

  const province =
    matchTurkishProvinceClient(props.state || props.county || props.city, `${props.state || ''},${props.city || ''}`) ||
    findNearestLocalPlace(lat, lng).province;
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
    props.name &&
    normalizeTr(props.name) !== normalizeTr(streetBase) &&
    normalizeTr(props.name) !== normalizeTr(neighborhood)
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
    lng
  };
}

function parseNominatimPlace(item) {
  const addr = item.address || {};
  const display = item.display_name || '';
  const lat = Number(parseFloat(item.lat).toFixed(6));
  const lng = Number(parseFloat(item.lon ?? item.lng).toFixed(6));

  let province = matchTurkishProvinceClient(addr.province || addr.state || addr.city, display);
  if (!province && Number.isFinite(lat) && Number.isFinite(lng)) {
    province = findNearestLocalPlace(lat, lng).province;
  }
  province = province || 'İstanbul';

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

  const poiName =
    item.name &&
    normalizeTr(item.name) !== normalizeTr(streetRaw) &&
    normalizeTr(item.name) !== normalizeTr(neighborhood)
      ? String(item.name).trim()
      : '';

  const primaryTitle = poiName
    ? `${poiName}${street ? `, ${street}` : ''}`
    : street
    ? normalizeTr(street) !== normalizeTr(neighborhood)
      ? `${street}, ${neighborhood}`
      : street
    : neighborhood;

  return {
    id: String(item.place_id || `nom_${lat}_${lng}`),
    label: display || `${primaryTitle}, ${district}, ${province}`,
    shortLabel: `${primaryTitle} — ${district}, ${province}`,
    province,
    district,
    neighborhood,
    street: street || poiName,
    houseNumber,
    poiName,
    isPoi: Boolean(poiName),
    isStreet: Boolean(street),
    lat,
    lng
  };
}

// 4 Katmanlı Hızlı Ters Geocoding (ArcGIS -> Sunucu -> Nominatim zoom=18 -> Yerel)
export async function reverseGeocodeAny(lat, lng) {
  // 1. Doğrudan tarayıcı CORS uyumlu, sokak/kapı-no hassas ArcGIS Reverse Geocoder
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch(
      `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${lng},${lat}&f=json&langCode=TR`,
      { signal: ctrl.signal }
    );
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (data?.address) {
        const a = data.address;
        const province =
          matchTurkishProvinceClient(a.Region || a.Subregion || a.City, a.Match_addr) ||
          findNearestLocalPlace(lat, lng).province;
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
        return {
          province,
          district,
          neighborhood,
          street,
          houseNumber,
          poiName: String(a.PlaceName || '').trim(),
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6))
        };
      }
    }
  } catch {
    // fallback
  }

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`/api/geo/reverse?lat=${lat}&lng=${lng}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && data.location) return data.location;
    }
  } catch {
    // fallback
  }

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=tr&zoom=18&lat=${lat}&lon=${lng}`,
      { signal: ctrl.signal }
    );
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (data && !data.error) return parseNominatimPlace({ ...data, lat, lon: lng });
    }
  } catch {
    // fallback
  }

  return findNearestLocalPlace(lat, lng);
}

// 2 Aşamalı Akıllı GPS + Sunucu GeoIP Yedeği (iOS Safari dostu 15sn zaman aşımı)
export async function detectUserLocationSmart() {
  const getBrowserPos = (opts) =>
    new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        reject(new Error('NO_GEO'));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, opts);
    });

  try {
    let pos;
    try {
      pos = await getBrowserPos({ enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    } catch (err1) {
      if (err1?.code === 1) throw err1;
      pos = await getBrowserPos({ enableHighAccuracy: false, timeout: 15000, maximumAge: 180000 });
    }
    const { latitude, longitude, accuracy } = pos.coords;
    const loc = await reverseGeocodeAny(latitude, longitude);
    return { ok: true, source: 'gps', accuracy, location: { ...loc, lat: latitude, lng: longitude } };
  } catch (gpsErr) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      const res = await fetch('/api/geo/ip', { signal: ctrl.signal });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data.location) {
          return { ok: true, source: 'ip', location: data.location };
        }
      }
    } catch {
      // direct client GeoIP fallback
    }

    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch('https://ipwho.is/', { signal: ctrl.signal });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        const lat = Number(data?.latitude);
        const lng = Number(data?.longitude);
        if (data?.success && Number.isFinite(lat) && Number.isFinite(lng)) {
          if (lat >= 35.5 && lat <= 42.5 && lng >= 25.5 && lng <= 45.0) {
            const loc = await reverseGeocodeAny(lat, lng);
            return { ok: true, source: 'ip', location: { ...loc, lat, lng } };
          }
        }
      }
    } catch {
      // ignore
    }

    const rawMsg = String(gpsErr?.message || '');
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    const reason =
      gpsErr?.code === 1
        ? inIframe || /permissions policy|disabled/i.test(rawMsg)
          ? 'Önizleme penceresi (iframe) GPS erişimini engelliyor — doğrudan Safari/Chrome sekmesinde açın.'
          : `Konum izni reddedildi (${rawMsg || 'Tarayıcı ayarı'}).`
        : gpsErr?.code === 2
        ? 'Cihazdan GPS sinyali alınamadı.'
        : 'GPS konum isteği zaman aşımına uğradı.';
    return { ok: false, reason };
  }
}

// Doğrudan Tarayıcı + Backend 3 Motorlu Google Maps Tarzı Yer, POI, Sokak, Kapı No Arama
async function searchPlacesMultiEngine(rawQuery, biasPoint = null) {
  const q = normalizeTurkishGeoQuery(rawQuery);
  if (q.length < 2) return [];

  const hasBias =
    biasPoint && Number.isFinite(Number(biasPoint.lat)) && Number.isFinite(Number(biasPoint.lng));

  const arcgisParams = new URLSearchParams({
    SingleLine: q,
    countryCode: 'TUR',
    f: 'json',
    langCode: 'TR',
    outFields: 'Match_addr,StName,AddNum,Nbrhd,City,Subregion,Region,PlaceName,Type',
    maxLocations: '8'
  });
  if (hasBias) arcgisParams.set('location', `${biasPoint.lng},${biasPoint.lat}`);

  const photonParams = new URLSearchParams({
    q,
    limit: '8',
    bbox: '25.5,35.8,45.0,42.3'
  });
  if (hasBias) {
    photonParams.set('lat', String(biasPoint.lat));
    photonParams.set('lon', String(biasPoint.lng));
  }

  const fetchWithTimeout = async (url, ms = 5000) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      clearTimeout(t);
      return r.ok ? await r.json() : null;
    } catch {
      clearTimeout(t);
      return null;
    }
  };

  // ArcGIS (CORS açık, sokak+no+POI) + Photon (CORS açık, bulanık POI+mekan) + Backend (/api/geo/search) paralel!
  const apiUrl = `/api/geo/search?q=${encodeURIComponent(q)}&limit=8${
    hasBias ? `&lat=${biasPoint.lat}&lng=${biasPoint.lng}` : ''
  }`;

  const [arcData, phoData, apiData] = await Promise.all([
    fetchWithTimeout(
      `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?${arcgisParams.toString()}`,
      4800
    ),
    fetchWithTimeout(`https://photon.komoot.io/api/?${photonParams.toString()}`, 4500),
    fetchWithTimeout(apiUrl, 4000)
  ]);

  const combined = [];

  if (Array.isArray(arcData?.candidates)) {
    for (const c of arcData.candidates) {
      const p = parseArcgisCandidateClient(c);
      if (p) combined.push(p);
    }
  }
  if (Array.isArray(phoData?.features)) {
    for (const f of phoData.features) {
      const p = parsePhotonFeatureClient(f);
      if (p) combined.push(p);
    }
  }
  if (Array.isArray(apiData?.results)) {
    for (const r of apiData.results) {
      if (r && Number.isFinite(r.lat) && Number.isFinite(r.lng)) combined.push(r);
    }
  }

  // Eğer 3 motor da sonuç döndürmediyse doğrudan Nominatim yedeğini dene
  if (combined.length === 0) {
    const nomData = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=tr&accept-language=tr&limit=6&q=${encodeURIComponent(
        q
      )}`,
      4500
    );
    if (Array.isArray(nomData)) {
      for (const item of nomData) {
        combined.push(parseNominatimPlace(item));
      }
    }
  }

  const deduped = [];
  const seen = new Set();
  for (const item of combined) {
    const key = `${normalizeTr(item.shortLabel)}_${Number(item.lat).toFixed(3)}_${Number(item.lng).toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(item);
    }
    if (deduped.length >= 9) break;
  }
  return deduped;
}

function buildLocalIndex() {
  const list = [];

  STREET_CATALOG.forEach((s, idx) => {
    list.push({
      id: `lst_${idx}_${s.province}_${s.street}`,
      province: s.province,
      district: s.district,
      neighborhood: s.neighborhood,
      street: s.street,
      isStreet: true,
      isPoi: false,
      shortLabel: `${s.street}, ${s.neighborhood}`,
      label: `${s.street}, ${s.neighborhood}, ${s.district}, ${s.province}`,
      lat: s.lat,
      lng: s.lng
    });
  });

  Object.entries(CITY_DISTRICTS_DB).forEach(([province, districts]) => {
    Object.entries(districts).forEach(([district, neighs]) => {
      neighs.forEach((n) => {
        list.push({
          id: `ln_${province}_${district}_${n.name}`,
          province,
          district,
          neighborhood: n.name,
          street: '',
          isStreet: false,
          isPoi: false,
          shortLabel: `${n.name} — ${district}, ${province}`,
          label: `${n.name}, ${district}, ${province}`,
          lat: n.lat,
          lng: n.lng
        });
      });
    });
  });

  Object.entries(TURKEY_AIRPORTS).forEach(([province, ap]) => {
    list.push({
      id: `lap_${province}`,
      province,
      district: 'Havalimanı',
      neighborhood: ap.name,
      street: ap.name,
      poiName: ap.name,
      isPoi: true,
      isStreet: false,
      shortLabel: `${ap.name} — ${province}`,
      label: `${ap.name} (${ap.code}), ${province}`,
      lat: ap.lat,
      lng: ap.lng
    });
  });
  Object.entries(TURKEY_YHT_STATIONS).forEach(([province, st]) => {
    list.push({
      id: `lyht_${province}`,
      province,
      district: 'YHT Garı',
      neighborhood: st.name,
      street: st.name,
      poiName: st.name,
      isPoi: true,
      isStreet: false,
      shortLabel: `${st.name} — ${province}`,
      label: `${st.name}, ${province}`,
      lat: st.lat,
      lng: st.lng
    });
  });
  TURKEY_PROVINCES.forEach((p) => {
    list.push({
      id: `lp_${p.code}`,
      province: p.name,
      district: 'Merkez',
      neighborhood: `${p.name} Merkez`,
      street: '',
      isStreet: false,
      isPoi: false,
      shortLabel: `${p.name} Merkez (${p.code})`,
      label: `${p.name} İl Merkezi`,
      lat: p.lat,
      lng: p.lng
    });
  });
  return list;
}

const LOCAL_INDEX = buildLocalIndex();

// ============================================================================
// GOOGLE MAPS TARZI YER / POI / CADDE / SOKAK / KAPI NO ARAMA & DETAYLI ADRES SEÇİCİ
// ============================================================================
export default function PlaceInput({
  side = 'from',
  point = null,
  valueLabel,
  placeholder,
  darkMode = true,
  isPickActive = false,
  onSelectPlace,
  onClear,
  onRequestMapPick,
  onGpsDetected,
  onGpsFallbackNeeded
}) {
  const [text, setText] = useState(valueLabel || '');
  const [editing, setEditing] = useState(false);
  const [remoteItems, setRemoteItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [open, setOpen] = useState(false);

  // Tam Serbest + Önerili İl / İlçe / Mahalle / Cadde / Sokak / No Seçici
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pProv, setPProv] = useState(point?.province || 'Bursa');
  const [pDist, setPDist] = useState(point?.district || 'Nilüfer');
  const [pNeigh, setPNeigh] = useState(point?.neighborhood || '');
  const [pAvenue, setPAvenue] = useState('');
  const [pStreet, setPStreet] = useState(point?.street || '');
  const [pHouseNo, setPHouseNo] = useState(point?.houseNumber || '');
  const [pickerBusy, setPickerBusy] = useState(false);
  const [pickerFeedback, setPickerFeedback] = useState('');

  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const searchSeqRef = useRef(0);
  const skipSearchRef = useRef(false);

  useEffect(() => {
    if (!editing) {
      skipSearchRef.current = true;
      setText(valueLabel || '');
    }
  }, [valueLabel, editing]);

  useEffect(() => {
    if (point && !pickerOpen) {
      setPProv(point.province || 'Bursa');
      setPDist(point.district || '');
      setPNeigh(point.neighborhood || '');
      const st = point.street || '';
      if (/cad|bulvar|blv/i.test(st)) {
        setPAvenue(st);
        setPStreet('');
      } else {
        setPAvenue('');
        setPStreet(st);
      }
      setPHouseNo(point.houseNumber || '');
    }
  }, [point, pickerOpen]);

  useEffect(() => {
    const onDocDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setEditing(false);
        if (!text.trim()) setText(valueLabel || '');
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [valueLabel, text]);

  const localMatches = useMemo(() => {
    const q = normalizeTr(text);
    if (!editing || q.length < 2) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return LOCAL_INDEX.filter((item) => {
      const hay = normalizeTr(
        `${item.poiName || ''} ${item.street || ''} ${item.neighborhood} ${item.district} ${item.province} ${item.label}`
      );
      return tokens.every((t) => hay.includes(t));
    }).slice(0, 5);
  }, [text, editing]);

  const suggestions = useMemo(() => {
    const merged = [];
    const seen = new Set();
    // Canlı 3 motor (ArcGIS + Photon + Backend) sonuçlarını öne al — gerçek POI ve sokaklar!
    for (const item of [...remoteItems, ...localMatches]) {
      const key = `${normalizeTr(item.shortLabel)}_${Number(item.lat).toFixed(3)}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
      if (merged.length >= 9) break;
    }
    return merged;
  }, [remoteItems, localMatches]);

  const runLiveSearch = useCallback(
    async (q) => {
      const seq = ++searchSeqRef.current;
      setLoading(true);
      try {
        const found = await searchPlacesMultiEngine(q, point);
        if (seq === searchSeqRef.current) {
          setRemoteItems(found);
        }
        return found;
      } finally {
        if (seq === searchSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [point]
  );

  useEffect(() => {
    if (!editing) return;
    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      return;
    }
    const q = text.trim();
    if (q.length < 2) {
      setRemoteItems([]);
      setOpen(false);
      return;
    }
    setOpen(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runLiveSearch(q);
    }, 220);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [text, editing, runLiveSearch]);

  const pickItem = (item) => {
    skipSearchRef.current = true;
    setEditing(false);
    setOpen(false);
    setPickerOpen(false);
    setPickerFeedback('');
    const chosen = {
      province: item.province || 'Bursa',
      district: item.district || 'Merkez',
      neighborhood: item.neighborhood || '',
      street: item.street || item.poiName || '',
      houseNumber: item.houseNumber || '',
      poiName: item.poiName || '',
      lat: Number(item.lat),
      lng: Number(item.lng)
    };
    setText(formatStreetPointLabel(chosen));
    onSelectPlace(chosen);
  };

  const handleClearInput = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    skipSearchRef.current = false;
    setText('');
    setRemoteItems([]);
    setEditing(true);
    setOpen(false);
    setPickerOpen(false);
    if (onClear) onClear();
    setTimeout(() => inputRef.current?.focus(), 10);
  };

  const handleGpsClick = async () => {
    setGpsBusy(true);
    try {
      const res = await detectUserLocationSmart();
      if (res.ok && res.location) {
        skipSearchRef.current = true;
        setEditing(false);
        setOpen(false);
        setPickerOpen(false);
        onSelectPlace(res.location);
        if (onGpsDetected) onGpsDetected(side, res);
      } else if (onGpsFallbackNeeded) {
        onGpsFallbackNeeded(side, res.reason);
      }
    } finally {
      setGpsBusy(false);
    }
  };

  // Öneri listeleri (serbest yazıma engel olmaz — datalist olarak çalışır!)
  const pickerDistricts = useMemo(() => getDistrictsForProvince(pProv), [pProv]);
  const pickerNeighs = useMemo(() => getNeighborhoodsForDistrict(pProv, pDist), [pProv, pDist]);
  const pickerStreets = useMemo(
    () => getStreetsForNeighborhood(pProv, pDist, pNeigh),
    [pProv, pDist, pNeigh]
  );

  // Detaylı İl / İlçe / Mahalle / Cadde / Sokak / No araması -> GERÇEK KOORDİNAT bulur ve hesaplamayı günceller!
  const handleApplyStreetPicker = async () => {
    const cleanDist = pDist.trim();
    const cleanNeigh = pNeigh.trim();
    const cleanAve = pAvenue.trim();
    const cleanSt = pStreet.trim();
    const cleanNo = pHouseNo.trim();

    const streetCombined = [cleanAve, cleanSt].filter(Boolean).join(' ').trim();
    const fullStreetWithNo = streetCombined
      ? `${streetCombined}${cleanNo ? ` No:${cleanNo}` : ''}`
      : '';

    setPickerBusy(true);
    setPickerFeedback('');
    try {
      // Kademeli sorgu listesi: en detaylıdan (Sokak + No + Mahalle + İlçe + İl) genele doğru gerçek koordinat ara!
      const queryCandidates = [
        [fullStreetWithNo, cleanNeigh, cleanDist, pProv].filter(Boolean).join(', '),
        [streetCombined, cleanNeigh, cleanDist, pProv].filter(Boolean).join(', '),
        [cleanSt || cleanAve, cleanDist, pProv].filter(Boolean).join(', '),
        [cleanNeigh, cleanDist, pProv].filter(Boolean).join(', ')
      ].filter((q, idx, arr) => q.length >= 3 && arr.indexOf(q) === idx);

      let resolved = null;
      for (const q of queryCandidates) {
        const found = await searchPlacesMultiEngine(q, point);
        if (found && found.length > 0 && Number.isFinite(found[0].lat)) {
          resolved = found[0];
          break;
        }
      }

      if (resolved) {
        pickItem({
          province: pProv || resolved.province,
          district: cleanDist || resolved.district,
          neighborhood: cleanNeigh || resolved.neighborhood,
          street: streetCombined || resolved.street,
          houseNumber: cleanNo || resolved.houseNumber || '',
          lat: resolved.lat,
          lng: resolved.lng
        });
      } else {
        // Yalnızca hiçbir motor bulamazsa yerel koordinatla uygula ve uyar
        const fallback = resolvePointCoords(pProv, cleanDist || 'Merkez', cleanNeigh);
        setPickerFeedback('Tam sokak haritada bulunamadı — mahalle/ilçe merkezi seçildi.');
        pickItem({
          province: pProv,
          district: cleanDist || 'Merkez',
          neighborhood: cleanNeigh || `${cleanDist || pProv} Merkez`,
          street: streetCombined,
          houseNumber: cleanNo,
          lat: fallback.lat,
          lng: fallback.lng
        });
      }
    } finally {
      setPickerBusy(false);
    }
  };

  const handleClearPicker = () => {
    setPDist('');
    setPNeigh('');
    setPAvenue('');
    setPStreet('');
    setPHouseNo('');
    setPickerFeedback('');
  };

  const dotColor = side === 'from' ? 'bg-emerald-500' : 'bg-rose-500';
  const inputCls = `w-full px-2 py-1.5 rounded-lg border text-[11px] font-bold outline-none ${
    darkMode
      ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-500 focus:border-sky-500'
      : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-sky-500'
  }`;

  const dlDistId = `dl-dist-${side}`;
  const dlNeighId = `dl-neigh-${side}`;
  const dlAveId = `dl-ave-${side}`;

  return (
    <div ref={wrapRef} className="relative">
      <div
        className={`flex items-center gap-1 px-2.5 py-2 rounded-xl border transition ${
          isPickActive
            ? side === 'from'
              ? 'border-emerald-500 ring-2 ring-emerald-500/25 bg-slate-950'
              : 'border-rose-500 ring-2 ring-rose-500/25 bg-slate-950'
            : darkMode
            ? 'bg-slate-950/90 border-slate-800 focus-within:border-emerald-500/70'
            : 'bg-slate-50 border-slate-200 focus-within:border-emerald-500'
        }`}
      >
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
        <input
          ref={inputRef}
          type="text"
          value={text}
          onFocus={() => {
            setEditing(true);
            setPickerOpen(false);
          }}
          onChange={(e) => {
            setEditing(true);
            setText(e.target.value);
          }}
          onKeyDown={async (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (suggestions.length > 0) {
                pickItem(suggestions[0]);
              } else if (text.trim().length >= 2) {
                const found = await runLiveSearch(text.trim());
                if (found.length > 0) pickItem(found[0]);
              }
            } else if (e.key === 'Escape') {
              setOpen(false);
              setEditing(false);
              setText(valueLabel || '');
            }
          }}
          placeholder={placeholder || 'Yer, mekan (AVM, hastane...), sokak, no ara...'}
          className={`flex-1 min-w-0 bg-transparent text-xs font-semibold outline-none ${
            darkMode ? 'text-white placeholder:text-slate-500' : 'text-slate-900 placeholder:text-slate-400'
          }`}
        />

        {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400 shrink-0" />}

        {/* HER ZAMAN GÖRÜNÜR TEMİZLE (X) BUTONU */}
        {text && !loading && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={handleClearInput}
            className={`p-1 rounded-md transition shrink-0 ${
              darkMode
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
            }`}
            title="Adresi Temizle"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Detaylı İl / İlçe / Mahalle / Cadde / Sokak / No Seçici Butonu */}
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setEditing(false);
            setPickerOpen((v) => !v);
          }}
          title="İl / İlçe / Mahalle / Cadde / Sokak / No Yaz"
          className={`p-1.5 rounded-lg transition shrink-0 ${
            pickerOpen
              ? 'bg-sky-600 text-white'
              : darkMode
              ? 'bg-slate-800 hover:bg-slate-700 text-sky-400'
              : 'bg-slate-200 hover:bg-slate-300 text-sky-700'
          }`}
        >
          <ListTree className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleGpsClick}
          disabled={gpsBusy}
          title="GPS ile Konumumu Bul (Sokak & Kapı No)"
          className={`p-1.5 rounded-lg transition shrink-0 ${
            darkMode
              ? 'bg-slate-800 hover:bg-slate-700 text-emerald-400'
              : 'bg-slate-200 hover:bg-slate-300 text-emerald-700'
          }`}
        >
          {gpsBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => onRequestMapPick && onRequestMapPick(side)}
          title="Haritaya Dokunarak Seç"
          className={`p-1.5 rounded-lg transition shrink-0 ${
            isPickActive
              ? side === 'from'
                ? 'bg-emerald-600 text-white'
                : 'bg-rose-600 text-white'
              : darkMode
              ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
              : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* TAM SERBEST YAZILABİLİR İL / İLÇE / MAHALLE / CADDE / SOKAK / NO FORMU */}
      {pickerOpen && (
        <div
          className={`mt-1.5 p-2.5 rounded-xl border shadow-xl space-y-2 ${
            darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-sky-400">
              {side === 'from' ? 'Kalkış' : 'Varış'} · Detaylı Adres (İl / İlçe / Mah / Cad / Sok / No)
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleClearPicker}
                className="text-[10px] font-bold text-rose-400 hover:text-rose-300"
              >
                Temizle
              </button>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="text-[10px] opacity-70 hover:opacity-100"
              >
                Kapat
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={pProv}
              onChange={(e) => {
                setPProv(e.target.value);
                setPDist('');
                setPNeigh('');
              }}
              aria-label="İl"
              className={inputCls}
            >
              {TURKEY_PROVINCES.map((p) => (
                <option key={p.code} value={p.name} className="bg-slate-900 text-white">
                  {p.name}
                </option>
              ))}
            </select>

            <div>
              <input
                type="text"
                list={dlDistId}
                value={pDist}
                onChange={(e) => setPDist(e.target.value)}
                placeholder="İlçe yaz veya seç..."
                className={inputCls}
              />
              <datalist id={dlDistId}>
                {pickerDistricts.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <input
                type="text"
                list={dlNeighId}
                value={pNeigh}
                onChange={(e) => setPNeigh(e.target.value)}
                placeholder="Mahalle yaz (örn: Bademli)"
                className={inputCls}
              />
              <datalist id={dlNeighId}>
                {pickerNeighs.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>

            <div>
              <input
                type="text"
                list={dlAveId}
                value={pAvenue}
                onChange={(e) => setPAvenue(e.target.value)}
                placeholder="Cadde / Bulvar (ops.)"
                className={inputCls}
              />
              <datalist id={dlAveId}>
                {pickerStreets.map((s) => (
                  <option key={s.street} value={s.street} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              value={pStreet}
              onChange={(e) => setPStreet(e.target.value)}
              placeholder="Sokak (örn: 24. Sokak)"
              className={`col-span-2 ${inputCls}`}
            />
            <input
              type="text"
              value={pHouseNo}
              onChange={(e) => setPHouseNo(e.target.value)}
              placeholder="Kapı No"
              className={inputCls}
            />
          </div>

          {pickerFeedback && (
            <div className="text-[10px] text-amber-400 font-bold">{pickerFeedback}</div>
          )}

          <button
            type="button"
            onClick={handleApplyStreetPicker}
            disabled={pickerBusy}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center justify-center gap-1.5"
          >
            {pickerBusy ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Haritada Konum Bulunuyor...</span>
              </>
            ) : (
              <>
                <Search className="w-3.5 h-3.5" />
                <span>Adresi Bul ve Rotayı Hesapla</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* GOOGLE MAPS TARZI CANLI YER / POI / SOKAK ÖNERİ LİSTESİ */}
      {open && editing && (
        <div
          className={`absolute left-0 right-0 z-[1000] mt-1 rounded-xl border shadow-2xl overflow-hidden max-h-72 overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
          }`}
        >
          {suggestions.length === 0 && loading ? (
            <div className="p-3 text-[11px] opacity-75 flex items-center justify-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              <span>Adres ve mekanlar aranıyor...</span>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="p-3 text-[11px] opacity-70 text-center">
              Sonuç bulunamadı — ilçe/il adını ekleyerek yazın (örn: &quot;24. Sokak Bademli Mudanya&quot; veya &quot;PodyumPark Bursa&quot;).
            </div>
          ) : (
            suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickItem(item);
                }}
                onClick={() => pickItem(item)}
                className={`w-full text-left px-3 py-2 border-b last:border-b-0 flex items-center gap-2 transition ${
                  darkMode ? 'border-slate-800 hover:bg-slate-800' : 'border-slate-100 hover:bg-slate-50'
                }`}
              >
                {item.isPoi ? (
                  <Building2 className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                ) : (
                  <MapPin
                    className={`w-3.5 h-3.5 shrink-0 ${
                      side === 'from' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{item.shortLabel}</div>
                  <div className="text-[10px] opacity-60 truncate">{item.label}</div>
                </div>
                {item.isPoi ? (
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                    Mekan / POI
                  </span>
                ) : item.houseNumber ? (
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                    Kapı No
                  </span>
                ) : item.isStreet ? (
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 shrink-0">
                    Cadde/Sokak
                  </span>
                ) : null}
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                  {item.province}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
