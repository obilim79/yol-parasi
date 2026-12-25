import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { LocateFixed, MapPin, Loader2, X, Crosshair, ListTree, Check } from 'lucide-react';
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
  return ['Merkez', 'Cumhuriyet / Çarşı', 'Otogar / İstasyon'];
}

function getNeighborhoodsForDistrict(cityName, districtName) {
  const list = CITY_DISTRICTS_DB[cityName]?.[districtName];
  if (list && list.length > 0) return list.map((n) => n.name);
  return [`${districtName} Merkez Mah.`, `${districtName} Yeni Mah.`, `${districtName} Cumhuriyet Mah.`];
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
  // Önce en yakın cadde/sokak kaydını ara (3 km içinde)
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

  const primaryTitle = street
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
    street,
    houseNumber,
    isStreet: Boolean(street),
    lat,
    lng
  };
}

// 3 Katmanlı Ters Geocoding — zoom=18 ile SOKAK / CADDE / KAPI NO seviyesinde!
export async function reverseGeocodeAny(lat, lng) {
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

// 2 Aşamalı Akıllı GPS + Sunucu GeoIP Yedeği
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
      pos = await getBrowserPos({ enableHighAccuracy: true, timeout: 4500, maximumAge: 30000 });
    } catch (err1) {
      if (err1?.code === 1) throw err1;
      pos = await getBrowserPos({ enableHighAccuracy: false, timeout: 5500, maximumAge: 120000 });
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

    const reason =
      gpsErr?.code === 1
        ? 'Tarayıcı GPS izni kapalı veya önizleme çerçevesi GPS erişimini engelledi.'
        : gpsErr?.code === 2
        ? 'Cihazdan GPS sinyali alınamadı.'
        : 'GPS konum isteği zaman aşımına uğradı.';
    return { ok: false, reason };
  }
}

function buildLocalIndex() {
  const list = [];

  // 1. Önce Cadde & Sokak düzeyi kayıtlar (en yüksek öncelik!)
  STREET_CATALOG.forEach((s, idx) => {
    list.push({
      id: `lst_${idx}_${s.province}_${s.street}`,
      province: s.province,
      district: s.district,
      neighborhood: s.neighborhood,
      street: s.street,
      isStreet: true,
      shortLabel: `${s.street}, ${s.neighborhood}`,
      label: `${s.street}, ${s.neighborhood}, ${s.district}, ${s.province}`,
      lat: s.lat,
      lng: s.lng
    });
  });

  // 2. Mahalleler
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
          shortLabel: `${n.name} — ${district}, ${province}`,
          label: `${n.name}, ${district}, ${province}`,
          lat: n.lat,
          lng: n.lng
        });
      });
    });
  });

  // 3. Havalimanları & YHT Garları & 81 İl
  Object.entries(TURKEY_AIRPORTS).forEach(([province, ap]) => {
    list.push({
      id: `lap_${province}`,
      province,
      district: 'Havalimanı',
      neighborhood: ap.name,
      street: ap.name,
      isStreet: true,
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
      isStreet: true,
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
// SOKAK / CADDE / KAPI NO DESTEKLİ KONUM GİRİŞ KUTUSU + HİYERARŞİK SEÇİCİ
// ============================================================================
export default function PlaceInput({
  side = 'from',
  point = null,
  valueLabel,
  placeholder,
  darkMode = true,
  isPickActive = false,
  onSelectPlace,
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

  // Hiyerarşik İl -> İlçe -> Mahalle -> Cadde/Sokak (+ Kapı No) Seçici
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pProv, setPProv] = useState(point?.province || 'Bursa');
  const [pDist, setPDist] = useState(point?.district || 'Nilüfer');
  const [pNeigh, setPNeigh] = useState(point?.neighborhood || 'Ataevler Mah.');
  const [pStreet, setPStreet] = useState(point?.street || '');
  const [pCustomStreet, setPCustomStreet] = useState('');
  const [pHouseNo, setPHouseNo] = useState(point?.houseNumber || '');
  const [pickerBusy, setPickerBusy] = useState(false);

  const wrapRef = useRef(null);
  const debounceRef = useRef(null);
  const skipSearchRef = useRef(false);

  useEffect(() => {
    if (!editing) {
      skipSearchRef.current = true;
      setText(valueLabel || '');
    }
  }, [valueLabel, editing]);

  useEffect(() => {
    if (point) {
      setPProv(point.province || 'Bursa');
      setPDist(point.district || getDistrictsForProvince(point.province || 'Bursa')[0]);
      setPNeigh(
        point.neighborhood ||
          getNeighborhoodsForDistrict(point.province || 'Bursa', point.district || 'Merkez')[0]
      );
      setPStreet(point.street || '');
      setPHouseNo(point.houseNumber || '');
    }
  }, [point]);

  useEffect(() => {
    const onDocDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setEditing(false);
        setText(valueLabel || '');
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [valueLabel]);

  const localMatches = useMemo(() => {
    const q = normalizeTr(text);
    if (!editing || q.length < 2) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return LOCAL_INDEX.filter((item) => {
      const hay = normalizeTr(
        `${item.street || ''} ${item.neighborhood} ${item.district} ${item.province} ${item.label}`
      );
      return tokens.every((t) => hay.includes(t));
    }).slice(0, 8);
  }, [text, editing]);

  const suggestions = useMemo(() => {
    const merged = [];
    const seen = new Set();
    for (const item of [...remoteItems, ...localMatches]) {
      const key = normalizeTr(
        `${item.province}|${item.district}|${item.neighborhood}|${item.street || ''}`
      );
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
      if (merged.length >= 8) break;
    }
    return merged;
  }, [remoteItems, localMatches]);

  const fetchRemote = useCallback(async (q) => {
    setLoading(true);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(`/api/geo/search?q=${encodeURIComponent(q)}&limit=8`, {
        signal: ctrl.signal
      });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.results) && data.results.length > 0) {
          setRemoteItems(data.results);
          setLoading(false);
          return data.results;
        }
      }
    } catch {
      // Nominatim fallback
    }

    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=tr&accept-language=tr&limit=8&q=${encodeURIComponent(
          q
        )}`,
        { signal: ctrl.signal }
      );
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        const parsed = Array.isArray(data) ? data.map(parseNominatimPlace) : [];
        setRemoteItems(parsed);
        setLoading(false);
        return parsed;
      }
    } catch {
      // only local
    }
    setLoading(false);
    return [];
  }, []);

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
      fetchRemote(q);
    }, 240);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [text, editing, fetchRemote]);

  const pickItem = (item) => {
    skipSearchRef.current = true;
    setEditing(false);
    setOpen(false);
    setPickerOpen(false);
    const chosen = {
      province: item.province,
      district: item.district,
      neighborhood: item.neighborhood,
      street: item.street || '',
      houseNumber: item.houseNumber || '',
      lat: item.lat,
      lng: item.lng
    };
    setText(formatStreetPointLabel(chosen));
    onSelectPlace(chosen);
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

  // Hiyerarşik Cadde / Sokak Seçimini Uygula (canlı Nominatim koordinat doğrulamalı)
  const pickerDistricts = useMemo(() => getDistrictsForProvince(pProv), [pProv]);
  const pickerNeighs = useMemo(
    () => getNeighborhoodsForDistrict(pProv, pDist),
    [pProv, pDist]
  );
  const pickerStreets = useMemo(
    () => getStreetsForNeighborhood(pProv, pDist, pNeigh),
    [pProv, pDist, pNeigh]
  );

  const handleApplyStreetPicker = async () => {
    const finalStreet = (pCustomStreet.trim() || pStreet || pickerStreets[0]?.street || '').trim();
    const catalogMatch = pickerStreets.find((s) => s.street === finalStreet && Number.isFinite(s.lat));

    setPickerBusy(true);
    try {
      let resolvedCoord = catalogMatch
        ? { lat: catalogMatch.lat, lng: catalogMatch.lng }
        : resolvePointCoords(pProv, pDist, pNeigh, null);

      // Eğer kullanıcı kendi sokak adını yazdıysa canlı geocoder ile koordinatı hassaslaştır
      if (pCustomStreet.trim()) {
        const q = `${pCustomStreet.trim()} ${pHouseNo ? `No:${pHouseNo}` : ''}, ${pNeigh}, ${pDist}, ${pProv}`;
        const found = await fetchRemote(q);
        if (found && found[0] && Number.isFinite(found[0].lat)) {
          resolvedCoord = { lat: found[0].lat, lng: found[0].lng };
        }
      }

      pickItem({
        province: pProv,
        district: pDist,
        neighborhood: pNeigh,
        street: finalStreet,
        houseNumber: pHouseNo.trim(),
        lat: resolvedCoord.lat,
        lng: resolvedCoord.lng
      });
      setPCustomStreet('');
    } finally {
      setPickerBusy(false);
    }
  };

  const dotColor = side === 'from' ? 'bg-emerald-500' : 'bg-rose-500';
  const selectCls = `w-full px-2 py-1.5 rounded-lg border text-[11px] font-bold outline-none ${
    darkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div ref={wrapRef} className="relative">
      <div
        className={`flex items-center gap-1 px-2.5 py-2 rounded-xl border transition ${
          isPickActive
            ? side === 'from'
              ? 'border-emerald-500 ring-2 ring-emerald-500/25 bg-slate-950'
              : 'border-rose-500 ring-2 ring-rose-500/25 bg-slate-950'
            : darkMode
            ? 'bg-slate-950/90 border-slate-800 focus-within:border-slate-600'
            : 'bg-slate-50 border-slate-200 focus-within:border-slate-400'
        }`}
      >
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
        <input
          type="text"
          value={text}
          onFocus={(e) => {
            setEditing(true);
            setPickerOpen(false);
            e.target.select();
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
                const found = await fetchRemote(text.trim());
                if (found.length > 0) pickItem(found[0]);
              }
            } else if (e.key === 'Escape') {
              setOpen(false);
              setEditing(false);
              setText(valueLabel || '');
            }
          }}
          placeholder={placeholder || 'Sokak, cadde, mahalle, ilçe yaz...'}
          className={`flex-1 min-w-0 bg-transparent text-xs font-semibold outline-none ${
            darkMode ? 'text-white placeholder:text-slate-500' : 'text-slate-900 placeholder:text-slate-400'
          }`}
        />

        {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400 shrink-0" />}

        {editing && text && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              setText('');
              setRemoteItems([]);
              setOpen(false);
            }}
            className="p-1 opacity-60 hover:opacity-100"
            title="Temizle"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {/* İl -> İlçe -> Mahalle -> Cadde/Sokak Seçici Butonu */}
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setEditing(false);
            setPickerOpen((v) => !v);
          }}
          title="İl / İlçe / Mahalle / Cadde-Sokak Seç"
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
          title="GPS ile Konumumu Bul (Sokak Seviyesi)"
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
          title="Haritaya Dokunarak Sokak Seç"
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

      {/* Hiyerarşik İl -> İlçe -> Mahalle -> Cadde / Sokak Seçici Paneli */}
      {pickerOpen && (
        <div
          className={`mt-1.5 p-2.5 rounded-xl border shadow-xl space-y-2 ${
            darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-sky-400">
              {side === 'from' ? 'Kalkış' : 'Varış'} · Cadde / Sokak Adres Seçici
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="text-[10px] opacity-70 hover:opacity-100"
            >
              Kapat
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={pProv}
              onChange={(e) => {
                const nextP = e.target.value;
                const dList = getDistrictsForProvince(nextP);
                const nList = getNeighborhoodsForDistrict(nextP, dList[0]);
                const sList = getStreetsForNeighborhood(nextP, dList[0], nList[0]);
                setPProv(nextP);
                setPDist(dList[0]);
                setPNeigh(nList[0]);
                setPStreet(sList[0]?.street || '');
              }}
              className={selectCls}
            >
              {TURKEY_PROVINCES.map((p) => (
                <option key={p.code} value={p.name} className="bg-slate-900 text-white">
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={pDist}
              onChange={(e) => {
                const nextD = e.target.value;
                const nList = getNeighborhoodsForDistrict(pProv, nextD);
                const sList = getStreetsForNeighborhood(pProv, nextD, nList[0]);
                setPDist(nextD);
                setPNeigh(nList[0]);
                setPStreet(sList[0]?.street || '');
              }}
              className={selectCls}
            >
              {pickerDistricts.map((d) => (
                <option key={d} value={d} className="bg-slate-900 text-white">
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={pNeigh}
              onChange={(e) => {
                const nextN = e.target.value;
                const sList = getStreetsForNeighborhood(pProv, pDist, nextN);
                setPNeigh(nextN);
                setPStreet(sList[0]?.street || '');
              }}
              className={selectCls}
            >
              {pickerNeighs.map((n) => (
                <option key={n} value={n} className="bg-slate-900 text-white">
                  {n}
                </option>
              ))}
            </select>

            <select
              value={pStreet}
              onChange={(e) => setPStreet(e.target.value)}
              className={selectCls}
            >
              {pickerStreets.map((s) => (
                <option key={s.street} value={s.street} className="bg-slate-900 text-white">
                  {s.street}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              value={pCustomStreet}
              onChange={(e) => setPCustomStreet(e.target.value)}
              placeholder="Veya sokak/cadde yaz..."
              className={`col-span-2 ${selectCls}`}
            />
            <input
              type="text"
              value={pHouseNo}
              onChange={(e) => setPHouseNo(e.target.value)}
              placeholder="No (ops.)"
              className={selectCls}
            />
          </div>

          <button
            type="button"
            onClick={handleApplyStreetPicker}
            disabled={pickerBusy}
            className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center justify-center gap-1.5"
          >
            {pickerBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            Sokak Adresini Uygula
          </button>
        </div>
      )}

      {/* Öneri Listesi (Sokak / Cadde Rozetli) */}
      {open && editing && (
        <div
          className={`absolute left-0 right-0 z-[1000] mt-1 rounded-xl border shadow-2xl overflow-hidden max-h-64 overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
          }`}
        >
          {suggestions.length === 0 && !loading ? (
            <div className="p-3 text-[11px] opacity-70 text-center">
              Sonuç bulunamadı — sokak adını ilçe/il ile yazın veya sağdaki ağaç ikonundan Cadde/Sokak seçin.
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
                <MapPin
                  className={`w-3.5 h-3.5 shrink-0 ${
                    side === 'from' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{item.shortLabel}</div>
                  <div className="text-[10px] opacity-60 truncate">{item.label}</div>
                </div>
                {item.isStreet && (
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 shrink-0">
                    Cadde/Sokak
                  </span>
                )}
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
