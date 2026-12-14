import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, LocateFixed, MapPin, Loader2, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { TURKEY_PROVINCES, CITY_DISTRICTS_DB } from '../data/turkeyData';
import { TURKEY_AIRPORTS, TURKEY_YHT_STATIONS } from '../utils/navigationEngine';

function normalizeTr(str) {
  return String(str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/i̇/g, 'i')
    .trim();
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

export default function LocationAutocomplete({
  side = 'from',
  placeholder,
  darkMode,
  accentColor = 'emerald',
  onSelectLocation
}) {
  const [query, setQuery] = useState('');
  const [remoteSuggestions, setRemoteSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);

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
      .slice(0, 5);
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
      if (merged.length >= 7) break;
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

  // Canlı otomatik tamamlama (debounced /api/geo/search + yerel anlık eşleşme)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteSuggestions([]);
      setOpen(false);
      return;
    }

    setOpen(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/geo/search?q=${encodeURIComponent(trimmed)}&limit=6`);
        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data?.results) ? data.results : [];
          setRemoteSuggestions(items.map((x) => ({ ...x, source: 'canli' })));
        } else {
          setRemoteSuggestions([]);
        }
      } catch {
        setRemoteSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  const handlePickSuggestion = (item) => {
    onSelectLocation({
      province: item.province,
      district: item.district,
      neighborhood: item.neighborhood,
      lat: item.lat,
      lng: item.lng,
      fullLabel: item.shortLabel
    });
    setQuery(item.shortLabel);
    setOpen(false);
    setStatusMsg({
      type: 'ok',
      text: `Otomatik dolduruldu: ${item.province} / ${item.district} / ${item.neighborhood}`
    });
  };

  // GPS (Tarayıcı Konum Servisi) ile Otomatik Doldurma
  const handleDetectGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusMsg({
        type: 'err',
        text: 'Tarayıcınız GPS konum servisini desteklemiyor. Arama kutusundan otomatik doldurabilirsiniz.'
      });
      return;
    }

    setGpsLoading(true);
    setStatusMsg(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const res = await fetch(`/api/geo/reverse?lat=${latitude}&lng=${longitude}`);
          const data = await res.json();
          if (data?.ok && data.location) {
            const loc = data.location;
            onSelectLocation({
              province: loc.province,
              district: loc.district,
              neighborhood: loc.neighborhood,
              lat: loc.lat,
              lng: loc.lng,
              fullLabel: loc.shortLabel
            });
            setQuery(loc.shortLabel);
            setStatusMsg({
              type: 'ok',
              text: `GPS konumunuz otomatik dolduruldu: ${loc.province} / ${loc.district} / ${loc.neighborhood}`
            });
          } else {
            throw new Error(data?.error || 'Adres çözümlenemedi');
          }
        } catch (err) {
          setStatusMsg({
            type: 'err',
            text: `GPS koordinatı alındı (${latitude.toFixed(4)}, ${longitude.toFixed(4)}) ancak adres çözümlenemedi: ${err.message}`
          });
        } finally {
          setGpsLoading(false);
        }
      },
      (err) => {
        setGpsLoading(false);
        const reason =
          err.code === 1
            ? 'Konum izni reddedildi.'
            : err.code === 2
            ? 'Konum bilgisi alınamadı.'
            : 'Konum isteği zaman aşımına uğradı.';
        setStatusMsg({
          type: 'err',
          text: `${reason} Adres arama kutusuna mahalle, semt veya yer adı yazarak otomatik doldurabilirsiniz.`
        });
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 }
    );
  };

  const btnCls =
    accentColor === 'rose'
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : 'bg-emerald-600 hover:bg-emerald-500 text-white';

  return (
    <div ref={containerRef} className="space-y-2 relative">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 opacity-55 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onFocus={() => suggestions.length > 0 && setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              if (statusMsg) setStatusMsg(null);
            }}
            placeholder={
              placeholder ||
              (side === 'from'
                ? 'Adres, mahalle, AVM veya havalimanı yazın (otomatik doldur)...'
                : 'Varış mahallesi, cadde, istasyon veya yer adı yazın...')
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
          onClick={handleDetectGps}
          disabled={gpsLoading}
          className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 transition shadow-sm ${btnCls}`}
        >
          {gpsLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LocateFixed className="w-4 h-4" />
          )}
          {gpsLoading ? 'GPS Alınıyor...' : 'Konumumu Bul (GPS)'}
        </button>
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
              Eşleşen konum bulunamadı; farklı bir mahalle, ilçe veya yer adı deneyin.
            </div>
          ) : (
            suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePickSuggestion(item)}
                className={`w-full text-left px-3 py-2.5 border-b last:border-b-0 flex items-start gap-2.5 transition ${
                  darkMode
                    ? 'border-slate-800 hover:bg-emerald-950/40'
                    : 'border-slate-100 hover:bg-emerald-50'
                }`}
              >
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold truncate">{item.shortLabel}</div>
                  <div className="text-[10px] opacity-65 truncate mt-0.5">{item.label}</div>
                </div>
                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 shrink-0">
                  {item.province}
                </span>
              </button>
            ))
          )}
        </div>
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
