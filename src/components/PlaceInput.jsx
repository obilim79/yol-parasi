import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { LocateFixed, MapPin, Loader2, X, Crosshair } from 'lucide-react';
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

export function findNearestLocalPlace(lat, lng) {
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
    lng
  };
}

// 3 Katmanlı Ters Geocoding (Sunucu -> Doğrudan Nominatim -> Çevrimdışı Türkiye Eşleşmesi)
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
      `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=tr&zoom=16&lat=${lat}&lon=${lng}`,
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

  // 1. Önce hızlı yüksek hassasiyet, başarısız olursa düşük hassasiyet (masaüstü Wi-Fi/ağ uyumlu)
  try {
    let pos;
    try {
      pos = await getBrowserPos({ enableHighAccuracy: true, timeout: 4500, maximumAge: 30000 });
    } catch (err1) {
      if (err1?.code === 1) throw err1; // izin açıkça reddedildiyse hemen IP yedeğine geç
      pos = await getBrowserPos({ enableHighAccuracy: false, timeout: 5500, maximumAge: 120000 });
    }
    const { latitude, longitude, accuracy } = pos.coords;
    const loc = await reverseGeocodeAny(latitude, longitude);
    return { ok: true, source: 'gps', accuracy, location: { ...loc, lat: latitude, lng: longitude } };
  } catch (gpsErr) {
    // 2. Sunucu tabanlı GeoIP yedeği (/api/geo/ip)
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

    // 3. Doğrudan HTTPS GeoIP yedeği (statik barındırma için)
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
  Object.entries(CITY_DISTRICTS_DB).forEach(([province, districts]) => {
    Object.entries(districts).forEach(([district, neighs]) => {
      neighs.forEach((n) => {
        list.push({
          id: `ln_${province}_${district}_${n.name}`,
          province,
          district,
          neighborhood: n.name,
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
// SADE, HIZLI GOOGLE MAPS TARZI KONUM GİRİŞ KUTUSU
// ============================================================================
export default function PlaceInput({
  side = 'from',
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
  const wrapRef = useRef(null);
  const debounceRef = useRef(null);
  const skipSearchRef = useRef(false);

  // Dışarıdan (harita tıklaması, kayıtlı rota, GPS veya yer değiştirme) değer gelince inputu güncelle
  useEffect(() => {
    if (!editing) {
      skipSearchRef.current = true;
      setText(valueLabel || '');
    }
  }, [valueLabel, editing]);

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
      const hay = normalizeTr(`${item.neighborhood} ${item.district} ${item.province} ${item.label}`);
      return tokens.every((t) => hay.includes(t));
    }).slice(0, 6);
  }, [text, editing]);

  const suggestions = useMemo(() => {
    const merged = [];
    const seen = new Set();
    for (const item of [...remoteItems, ...localMatches]) {
      const key = normalizeTr(`${item.province}|${item.district}|${item.neighborhood}`);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
      if (merged.length >= 7) break;
    }
    return merged;
  }, [remoteItems, localMatches]);

  const fetchRemote = useCallback(async (q) => {
    setLoading(true);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(`/api/geo/search?q=${encodeURIComponent(q)}&limit=6`, {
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
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=tr&accept-language=tr&limit=6&q=${encodeURIComponent(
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
    setText(`${item.neighborhood}, ${item.district}, ${item.province}`);
    onSelectPlace({
      province: item.province,
      district: item.district,
      neighborhood: item.neighborhood,
      lat: item.lat,
      lng: item.lng
    });
  };

  const handleGpsClick = async () => {
    setGpsBusy(true);
    try {
      const res = await detectUserLocationSmart();
      if (res.ok && res.location) {
        skipSearchRef.current = true;
        setEditing(false);
        setOpen(false);
        onSelectPlace(res.location);
        if (onGpsDetected) onGpsDetected(side, res);
      } else if (onGpsFallbackNeeded) {
        onGpsFallbackNeeded(side, res.reason);
      }
    } finally {
      setGpsBusy(false);
    }
  };

  const dotColor = side === 'from' ? 'bg-emerald-500' : 'bg-rose-500';

  return (
    <div ref={wrapRef} className="relative">
      <div
        className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border transition ${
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
          placeholder={placeholder}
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

        <button
          type="button"
          onClick={handleGpsClick}
          disabled={gpsBusy}
          title="GPS ile Konumumu Bul"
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

      {/* Öneri Listesi */}
      {open && editing && (
        <div
          className={`absolute left-0 right-0 z-[1000] mt-1 rounded-xl border shadow-2xl overflow-hidden max-h-60 overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
          }`}
        >
          {suggestions.length === 0 && !loading ? (
            <div className="p-3 text-[11px] opacity-70 text-center">
              Sonuç bulunamadı — sağdaki hedef ikonuna basıp haritadan doğrudan seçebilirsiniz.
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
