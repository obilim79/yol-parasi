import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Search,
  LocateFixed,
  MapPin,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Map as MapIcon
} from 'lucide-react';
import { TURKEY_PROVINCES, CITY_DISTRICTS_DB } from '../data/turkeyData';
import { TURKEY_AIRPORTS, TURKEY_YHT_STATIONS } from '../utils/navigationEngine';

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

function parseNominatimItem(item) {
  const addr = item.address || {};
  const display = item.display_name || '';
  const lat = Number(parseFloat(item.lat).toFixed(6));
  const lng = Number(parseFloat(item.lon ?? item.lng).toFixed(6));

  let province = matchTurkishProvinceClient(addr.province || addr.state || addr.city, display);
  if (!province && Number.isFinite(lat) && Number.isFinite(lng)) {
    province = findNearestLocalLocation(lat, lng).province;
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
    id: String(item.place_id || `nom_${lat}_${lng}`),
    label: display || `${neighborhood}, ${district}, ${province}`,
    shortLabel: `${neighborhood} — ${district}, ${province}`,
    province,
    district,
    neighborhood,
    lat,
    lng,
    source: 'canli'
  };
}

function findNearestLocalLocation(lat, lng) {
  let best = null;
  let minD = Infinity;

  // 1. Önce mahalle/semt veritabanında en yakın noktayı ara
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
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
            shortLabel: `${n.name} — ${district}, ${province}`
          };
        }
      });
    });
  });

  if (best && minD <= 35) return best;

  // 2. 81 il merkezinden en yakınını bul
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
    neighborhood: `GPS Noktası (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    shortLabel: `${nearestProv.name} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
  };
}

async function resolveCoordsToLocation(lat, lng) {
  // 1. Önce kendi sunucumuz (/api/geo/reverse)
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch(`/api/geo/reverse?lat=${lat}&lng=${lng}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && data.location) {
        return data.location;
      }
    }
  } catch {
    // doğrudan Nominatim yedeğine geç
  }

  // 2. Doğrudan Nominatim ters geocoding yedeği
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=tr&zoom=16&lat=${lat}&lon=${lng}`,
      { signal: ctrl.signal }
    );
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (data && !data.error) {
        return parseNominatimItem({ ...data, lat, lon: lng });
      }
    }
  } catch {
    // yerel en yakın il/ilçe eşleşmesine geç
  }

  // 3. Kesin çevrimdışı yerel en yakın il/ilçe eşleşmesi (asla boş dönmez)
  return findNearestLocalLocation(lat, lng);
}

function buildLocalLocationIndex() {
  const list = [];

  // 1. Detaylı Mahalle & Semt Veritabanı
  Object.entries(CITY_DISTRICTS_DB).forEach(([province, districts]) => {
    Object.entries(districts).forEach(([district, neighs]) => {
      neighs.forEach((n) => {
        list.push({
          id: `local_n_${province}_${district}_${n.name}`,
          province,
          district,
          neighborhood: n.name,
          shortLabel: `${n.name} — ${district}, ${province}`,
          label: `${n.name}, ${district}, ${province}, Türkiye`,
          lat: n.lat,
          lng: n.lng,
          source: 'yerel'
        });
      });
    });
  });

  // 2. Havalimanları
  Object.entries(TURKEY_AIRPORTS).forEach(([province, ap]) => {
    list.push({
      id: `local_ap_${province}`,
      province,
      district: 'Havalimanı',
      neighborhood: ap.name,
      shortLabel: `${ap.name} — ${province}`,
      label: `${ap.name} (${ap.code}), ${province}, Türkiye`,
      lat: ap.lat,
      lng: ap.lng,
      source: 'yerel'
    });
  });

  // 3. YHT Garları
  Object.entries(TURKEY_YHT_STATIONS).forEach(([province, st]) => {
    list.push({
      id: `local_yht_${province}`,
      province,
      district: 'YHT Garı',
      neighborhood: st.name,
      shortLabel: `${st.name} — ${province}`,
      label: `${st.name}, ${province}, Türkiye`,
      lat: st.lat,
      lng: st.lng,
      source: 'yerel'
    });
  });

  // 4. 81 İl Merkezleri
  TURKEY_PROVINCES.forEach((p) => {
    list.push({
      id: `local_p_${p.code}`,
      province: p.name,
      district: 'Merkez',
      neighborhood: `${p.name} Merkez`,
      shortLabel: `${p.name} Merkez (${p.code})`,
      label: `${p.name} İl Merkezi, Türkiye`,
      lat: p.lat,
      lng: p.lng,
      source: 'yerel'
    });
  });

  return list;
}

// ============================================================================
// İNTERAKTİF HARİTADAN KONUM SEÇİCİ (TIKLA / DOKUN → ANINDA KOORDİNAT & ADRES)
// ============================================================================
function InlineMapPointPicker({ initialCoord, side, darkMode, onPickPoint }) {
  const mapElRef = useRef(null);
  const mapObjRef = useRef(null);
  const markerRef = useRef(null);
  const onPickRef = useRef(onPickPoint);
  onPickRef.current = onPickPoint;

  const [leafletReady, setLeafletReady] = useState(
    typeof window !== 'undefined' && Boolean(window.L)
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.L) {
      setLeafletReady(true);
      return;
    }
    if (!document.getElementById('leaflet-css-cdn')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css-cdn';
      link.rel = 'stylesheet';
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
      document.head.appendChild(link);
    }
    if (!document.getElementById('leaflet-js-cdn')) {
      const script = document.createElement('script');
      script.id = 'leaflet-js-cdn';
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
      script.async = true;
      script.onload = () => setLeafletReady(true);
      document.body.appendChild(script);
    }
  }, []);

  useEffect(() => {
    if (!leafletReady || !mapElRef.current || !window.L) return;
    const L = window.L;
    const startLat = initialCoord?.lat || 39.9334;
    const startLng = initialCoord?.lng || 32.8597;
    const pinColor = side === 'to' ? '#f43f5e' : '#10b981';
    const pinLetter = side === 'to' ? 'B' : 'A';

    const makeIcon = () =>
      L.divIcon({
        className: 'yp-pick-pin',
        html: `<div style="width:30px;height:30px;border-radius:9999px;background:${pinColor};color:#fff;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.45);">${pinLetter}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      });

    if (!mapObjRef.current) {
      const map = L.map(mapElRef.current, {
        zoomControl: true,
        attributionControl: false
      }).setView([startLat, startLng], 10);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18
      }).addTo(map);

      const marker = L.marker([startLat, startLng], {
        icon: makeIcon(),
        draggable: true
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onPickRef.current(pos.lat, pos.lng);
      });

      map.on('click', (e) => {
        marker.setLatLng(e.latlng);
        onPickRef.current(e.latlng.lat, e.latlng.lng);
      });

      mapObjRef.current = map;
      markerRef.current = marker;
      setTimeout(() => map.invalidateSize(), 120);
    } else if (markerRef.current) {
      markerRef.current.setLatLng([startLat, startLng]);
      mapObjRef.current.setView([startLat, startLng], Math.max(mapObjRef.current.getZoom(), 9));
    }
  }, [leafletReady, initialCoord?.lat, initialCoord?.lng, side]);

  useEffect(() => {
    return () => {
      if (mapObjRef.current) {
        mapObjRef.current.remove();
        mapObjRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  return (
    <div
      className={`rounded-xl overflow-hidden border ${
        darkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-slate-100'
      }`}
    >
      <div className="px-3 py-1.5 text-[11px] font-bold flex items-center justify-between border-b border-slate-700/40">
        <span className={side === 'to' ? 'text-rose-400' : 'text-emerald-400'}>
          Haritada herhangi bir noktaya tıklayın veya pini sürükleyin
        </span>
        <span className="opacity-65 text-[10px]">
          {initialCoord ? `${initialCoord.lat.toFixed(4)}, ${initialCoord.lng.toFixed(4)}` : ''}
        </span>
      </div>
      <div
        ref={mapElRef}
        className={`w-full h-56 sm:h-64 ${darkMode ? 'dark-map-tiles' : ''}`}
      />
    </div>
  );
}

// ============================================================================
// ANA BİLEŞEN — LOCATION AUTOCOMPLETE + DAYANIKLI GPS + HARİTADAN SEÇİM
// ============================================================================
export default function LocationAutocomplete({
  side = 'from',
  placeholder,
  darkMode,
  accentColor = 'emerald',
  currentCoord = null,
  onSelectLocation
}) {
  const [query, setQuery] = useState('');
  const [remoteSuggestions, setRemoteSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);
  const skipNextSearchRef = useRef(false);
  const lastPickedCoordKeyRef = useRef('');

  useEffect(() => {
    if (!currentCoord) return;
    const key = `${Number(currentCoord.lat).toFixed(4)},${Number(currentCoord.lng).toFixed(4)}`;
    if (lastPickedCoordKeyRef.current && lastPickedCoordKeyRef.current !== key) {
      setStatusMsg(null);
    }
  }, [currentCoord?.lat, currentCoord?.lng]);

  const localIndex = useMemo(() => buildLocalLocationIndex(), []);

  const localMatches = useMemo(() => {
    const q = normalizeTr(query);
    if (q.length < 2) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return localIndex
      .filter((item) => {
        const hay = normalizeTr(`${item.neighborhood} ${item.district} ${item.province} ${item.label}`);
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 6);
  }, [query, localIndex]);

  const suggestions = useMemo(() => {
    const merged = [];
    const seen = new Set();
    for (const item of [...remoteSuggestions, ...localMatches]) {
      const key = normalizeTr(`${item.province}|${item.district}|${item.neighborhood}`);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
      if (merged.length >= 8) break;
    }
    return merged;
  }, [remoteSuggestions, localMatches]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const runLiveSearch = useCallback(async (trimmed) => {
    setLoading(true);
    try {
      // 1. Önce yerel API sunucusu (/api/geo/search)
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4500);
      const res = await fetch(`/api/geo/search?q=${encodeURIComponent(trimmed)}&limit=6`, {
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data?.results) ? data.results : [];
        if (items.length > 0) {
          setRemoteSuggestions(items.map((x) => ({ ...x, source: 'canli' })));
          return items;
        }
      }
    } catch {
      // Doğrudan Nominatim yedeğine geç
    }

    // 2. Doğrudan Nominatim araması (sunucu kapalı/statik olsa dahi çalışır)
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=tr&accept-language=tr&limit=6&q=${encodeURIComponent(
        trimmed
      )}`;
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const parsed = Array.isArray(data) ? data.map(parseNominatimItem) : [];
        setRemoteSuggestions(parsed);
        return parsed;
      }
    } catch {
      // Sadece yerel indeks gösterilir
    } finally {
      setLoading(false);
    }

    setLoading(false);
    return [];
  }, []);

  // Canlı otomatik tamamlama (debounced /api/geo/search + Nominatim + yerel anlık eşleşme)
  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteSuggestions([]);
      setOpen(false);
      return;
    }

    setOpen(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runLiveSearch(trimmed);
    }, 260);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, runLiveSearch]);

  const applySelectedLocation = useCallback(
    (loc, messageText) => {
      skipNextSearchRef.current = true;
      lastPickedCoordKeyRef.current = `${Number(loc.lat).toFixed(4)},${Number(loc.lng).toFixed(4)}`;
      onSelectLocation({
        province: loc.province,
        district: loc.district,
        neighborhood: loc.neighborhood,
        lat: loc.lat,
        lng: loc.lng,
        fullLabel: loc.shortLabel || `${loc.neighborhood} — ${loc.district}, ${loc.province}`
      });
      setQuery(loc.shortLabel || `${loc.neighborhood} — ${loc.district}, ${loc.province}`);
      setOpen(false);
      setStatusMsg({
        type: 'ok',
        text:
          messageText ||
          `Seçildi: ${loc.province} / ${loc.district} / ${loc.neighborhood}`
      });
    },
    [onSelectLocation]
  );

  const handlePickSuggestion = (item) => {
    applySelectedLocation(
      item,
      `Otomatik dolduruldu: ${item.province} / ${item.district} / ${item.neighborhood}`
    );
  };

  const handleSearchSubmit = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    if (suggestions.length > 0) {
      handlePickSuggestion(suggestions[0]);
      return;
    }
    const found = await runLiveSearch(trimmed);
    if (found && found.length > 0) {
      handlePickSuggestion(found[0]);
    } else if (localMatches.length > 0) {
      handlePickSuggestion(localMatches[0]);
    } else {
      setOpen(true);
      setStatusMsg({
        type: 'err',
        text: `"${trimmed}" için konum bulunamadı; il/ilçe adı ekleyin veya "Haritadan Seç" ile nokta belirleyin.`
      });
    }
  };

  // Harita üzerinden tıklanan noktayı çöz ve otomatik doldur
  const handleMapPointPick = async (lat, lng) => {
    setGpsLoading(true);
    try {
      const loc = await resolveCoordsToLocation(lat, lng);
      applySelectedLocation(
        loc,
        `Haritadan seçildi: ${loc.province} / ${loc.district} / ${loc.neighborhood}`
      );
    } finally {
      setGpsLoading(false);
    }
  };

  // IP tabanlı yedek konum tespiti (GPS engelli iframe / HTTP ortamları için)
  const tryIpLocationFallback = async (gpsErrorReason) => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      const res = await fetch('https://ipwho.is/', { signal: ctrl.signal });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Number.isFinite(Number(data.latitude)) && Number.isFinite(Number(data.longitude))) {
          const lat = Number(data.latitude);
          const lng = Number(data.longitude);
          // Türkiye sınırları içindeyse doğrudan kullan
          if (lat >= 35.5 && lat <= 42.5 && lng >= 25.5 && lng <= 45.0) {
            const loc = await resolveCoordsToLocation(lat, lng);
            applySelectedLocation(
              loc,
              `Yaklaşık ağ konumu (IP) ile dolduruldu: ${loc.province} / ${loc.district} / ${loc.neighborhood}`
            );
            return true;
          }
        }
      }
    } catch {
      // ignore
    }

    setMapPickerOpen(true);
    setStatusMsg({
      type: 'err',
      text: `${gpsErrorReason} Aşağıdaki haritadan tek tıkla nokta seçebilir veya adres yazarak arayabilirsiniz.`
    });
    return false;
  };

  // GPS (Tarayıcı Konum Servisi) + Otomatik Ters Geocoding + IP/Harita Yedeği
  const handleDetectGps = () => {
    setGpsLoading(true);
    setStatusMsg(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      tryIpLocationFallback('Tarayıcınız GPS konum servisini desteklemiyor.').finally(() =>
        setGpsLoading(false)
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const loc = await resolveCoordsToLocation(latitude, longitude);
          applySelectedLocation(
            loc,
            `GPS konumunuz otomatik dolduruldu: ${loc.province} / ${loc.district} / ${loc.neighborhood}`
          );
        } catch (err) {
          const fallbackLoc = findNearestLocalLocation(latitude, longitude);
          applySelectedLocation(
            fallbackLoc,
            `GPS koordinatı (${latitude.toFixed(4)}, ${longitude.toFixed(4)}) en yakın yerleşime eşlendi: ${fallbackLoc.province}`
          );
        } finally {
          setGpsLoading(false);
        }
      },
      async (err) => {
        const reason =
          err.code === 1
            ? 'Tarayıcı GPS konum izni verilmedi veya önizleme çerçevesi GPS erişimini engelledi.'
            : err.code === 2
            ? 'GPS konum sinyali alınamadı.'
            : 'GPS konum isteği zaman aşımına uğradı.';
        await tryIpLocationFallback(reason);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  const btnCls =
    accentColor === 'rose'
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : 'bg-emerald-600 hover:bg-emerald-500 text-white';

  const mapBtnCls = mapPickerOpen
    ? accentColor === 'rose'
      ? 'bg-rose-500/20 border-rose-500 text-rose-300'
      : 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
    : darkMode
    ? 'bg-slate-950 border-slate-700 text-slate-200 hover:border-slate-500'
    : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200';

  return (
    <div ref={containerRef} className="space-y-2 relative">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 flex gap-1.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 opacity-55 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={() => {
                if (query.trim().length >= 2 && suggestions.length > 0) setOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchSubmit();
                } else if (e.key === 'Escape') {
                  setOpen(false);
                }
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                if (statusMsg) setStatusMsg(null);
              }}
              placeholder={
                placeholder ||
                (side === 'from'
                  ? 'Adres, mahalle, AVM veya havalimanı yazın (otomatik doldur)...'
                  : 'Varış ili, ilçesi, mahallesi, AVM veya yer adı yazın...')
              }
              className={`w-full pl-9 pr-8 py-2.5 rounded-xl text-xs font-medium border transition focus:outline-none focus:ring-2 ${
                darkMode
                  ? 'bg-slate-950 border-slate-700 text-white focus:border-emerald-500 focus:ring-emerald-500/20'
                  : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500/20'
              }`}
            />
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            ) : query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setRemoteSuggestions([]);
                  setOpen(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100"
                aria-label="Temizle"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleSearchSubmit}
            className={`px-3 py-2.5 rounded-xl text-xs font-extrabold border shrink-0 transition ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                : 'bg-slate-200 border-slate-300 text-slate-900 hover:bg-slate-300'
            }`}
          >
            Ara
          </button>
        </div>

        <div className="flex gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleDetectGps}
            disabled={gpsLoading}
            className={`flex-1 sm:flex-none px-3 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 transition shadow-sm ${btnCls}`}
          >
            {gpsLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
            {gpsLoading ? 'Bulunuyor...' : 'Konumumu Bul (GPS)'}
          </button>

          <button
            type="button"
            onClick={() => setMapPickerOpen((v) => !v)}
            className={`px-3 py-2.5 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 shrink-0 transition ${mapBtnCls}`}
            title="Haritadan tıkla ve nokta seç"
          >
            <MapIcon className="w-4 h-4" />
            <span className="hidden md:inline">Haritadan Seç</span>
          </button>
        </div>
      </div>

      {/* Canlı + Anlık Yerel Otomatik Tamamlama Öneri Listesi */}
      {open && (
        <div
          className={`absolute left-0 right-0 z-50 mt-1 rounded-xl border shadow-2xl overflow-hidden max-h-64 overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
          }`}
        >
          {suggestions.length === 0 && !loading ? (
            <div className="p-3 text-xs opacity-70 text-center">
              Eşleşen konum bulunamadı; farklı bir mahalle/ilçe deneyin veya "Haritadan Seç" kullanın.
            </div>
          ) : (
            suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handlePickSuggestion(item);
                }}
                onClick={() => handlePickSuggestion(item)}
                className={`w-full text-left px-3 py-2.5 border-b last:border-b-0 flex items-start gap-2.5 transition ${
                  darkMode
                    ? 'border-slate-800 hover:bg-emerald-950/40'
                    : 'border-slate-100 hover:bg-emerald-50'
                }`}
              >
                <MapPin
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    accentColor === 'rose' ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold truncate">{item.shortLabel}</div>
                  <div className="text-[10px] opacity-65 truncate mt-0.5">{item.label}</div>
                </div>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded shrink-0 ${
                    accentColor === 'rose'
                      ? 'bg-rose-500/15 text-rose-400'
                      : 'bg-emerald-500/15 text-emerald-400'
                  }`}
                >
                  {item.province}
                </span>
              </button>
            ))
          )}
        </div>
      )}

      {/* İnteraktif Haritadan Nokta Seçici */}
      {mapPickerOpen && (
        <InlineMapPointPicker
          initialCoord={currentCoord}
          side={side}
          darkMode={darkMode}
          onPickPoint={handleMapPointPick}
        />
      )}

      {/* GPS / Otomatik Doldurma Durum Mesajı */}
      {statusMsg && (
        <div
          className={`px-3 py-2 rounded-xl border text-[11px] flex items-center gap-1.5 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          }`}
        >
          {statusMsg.type === 'ok' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}
    </div>
  );
}
