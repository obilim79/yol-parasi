import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Maximize2, LocateFixed, X } from 'lucide-react';

// ============================================================================
// TAM EKRAN CANLI NAVİGASYON HARİTASI (LEAFLET + ESRI + CANLI TAKSİMETRE İZLEME)
// ============================================================================
export default function NavMapCanvas({
  fromPoint,
  toPoint,
  itinerary,
  telemetry,
  isNavigating,
  vehicleType = 'car',
  activeModeId = 'car_highway',
  darkMode = true,
  pickMode = null, // 'from' | 'to' | null
  autoFollow = true,
  liveGpsPos = null, // { lat, lng, accuracy }
  onCancelPickMode,
  onPickCoordOnMap,
  onDragEndpoint,
  onToggleAutoFollow,
  onLocateUser
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const liveLayerRef = useRef(null);
  const markersLayerRef = useRef(null);

  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;
  const onPickRef = useRef(onPickCoordOnMap);
  onPickRef.current = onPickCoordOnMap;
  const onDragRef = useRef(onDragEndpoint);
  onDragRef.current = onDragEndpoint;

  const [leafletReady, setLeafletReady] = useState(
    typeof window !== 'undefined' && Boolean(window.L)
  );

  // Leaflet CDN yükleyici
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

  // Harita ilk kurulumu
  useEffect(() => {
    if (!leafletReady || !containerRef.current || !window.L || mapRef.current) return;
    const L = window.L;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false
    }).setView([fromPoint.lat, fromPoint.lng], 9);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tiles = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 18, keepBuffer: 4 }
    );
    tiles.addTo(map);
    tileLayerRef.current = tiles;

    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    liveLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      if (pickModeRef.current && onPickRef.current) {
        onPickRef.current(pickModeRef.current, e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [leafletReady]);

  // Statik rota çizimi + A/B sürüklenebilir pinler + Gişe / Feribot / Hub işaretçileri
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !window.L) return;
    const L = window.L;
    const map = mapRef.current;
    const rGroup = routeLayerRef.current;
    const mGroup = markersLayerRef.current;
    rGroup.clearLayers();
    mGroup.clearLayers();

    const poly =
      Array.isArray(itinerary?.polyline) && itinerary.polyline.length >= 2
        ? itinerary.polyline
        : [
            [fromPoint.lat, fromPoint.lng],
            [toPoint.lat, toPoint.lng]
          ];

    // Planlama modunda ana rota çizgisi (navigasyon sırasında dinamik katman çizer)
    if (!isNavigating) {
      L.polyline(poly, {
        color: '#0f172a',
        weight: 8,
        opacity: 0.35
      }).addTo(rGroup);
      L.polyline(poly, {
        color: activeModeId === 'car_ferry' || activeModeId === 'sea_bus' || activeModeId === 'intercity_flight' ? '#0ea5e9' : '#10b981',
        weight: 5,
        opacity: 0.95,
        dashArray: activeModeId === 'intercity_flight' ? '10, 10' : undefined
      }).addTo(rGroup);
    }

    const makeEndpointPin = (letter, bg) =>
      L.divIcon({
        className: 'yp-endpoint-pin',
        html: `<div style="width:32px;height:32px;border-radius:9999px;background:${bg};color:#fff;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,0.45);cursor:grab;">${letter}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

    const startMarker = L.marker([fromPoint.lat, fromPoint.lng], {
      icon: makeEndpointPin('A', '#10b981'),
      draggable: !isNavigating
    })
      .bindPopup(`<b>Kalkış:</b> ${fromPoint.neighborhood}, ${fromPoint.district}, ${fromPoint.province}`)
      .addTo(mGroup);

    startMarker.on('dragend', () => {
      const p = startMarker.getLatLng();
      if (onDragRef.current) onDragRef.current('from', p.lat, p.lng);
    });

    const endMarker = L.marker([toPoint.lat, toPoint.lng], {
      icon: makeEndpointPin('B', '#f43f5e'),
      draggable: !isNavigating
    })
      .bindPopup(`<b>Varış:</b> ${toPoint.neighborhood}, ${toPoint.district}, ${toPoint.province}`)
      .addTo(mGroup);

    endMarker.on('dragend', () => {
      const p = endMarker.getLatLng();
      if (onDragRef.current) onDragRef.current('to', p.lat, p.lng);
    });

    // Gişe / Feribot / Havalimanı / Aktarma işaretçileri
    const makePoiPin = (sym, bg) =>
      L.divIcon({
        className: 'yp-poi-pin',
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:${bg};color:#fff;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);">${sym}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

    for (const m of itinerary?.markers || []) {
      if (m.type === 'start' || m.type === 'end') continue;
      const styleMap = {
        toll: ['₺', '#f59e0b'],
        ferry: ['F', '#0284c7'],
        airport: ['✈', '#0ea5e9'],
        hub: ['M', '#0d9488']
      };
      const [sym, bg] = styleMap[m.type] || ['•', '#475569'];
      L.marker([m.lat, m.lng], { icon: makePoiPin(sym, bg) })
        .bindPopup(`<b>${m.label}</b>`)
        .addTo(mGroup);
    }

    if (!isNavigating && poly.length >= 2) {
      try {
        const isDesktop = window.innerWidth >= 768;
        map.fitBounds(L.latLngBounds(poly), {
          paddingTopLeft: isDesktop ? [430, 50] : [36, 40],
          paddingBottomRight: isDesktop ? [50, 50] : [36, 260],
          maxZoom: 14
        });
      } catch {
        map.setView([fromPoint.lat, fromPoint.lng], 9);
      }
    }
  }, [
    leafletReady,
    fromPoint.lat,
    fromPoint.lng,
    fromPoint.neighborhood,
    fromPoint.district,
    fromPoint.province,
    toPoint.lat,
    toPoint.lng,
    toPoint.neighborhood,
    toPoint.district,
    toPoint.province,
    itinerary,
    isNavigating,
    activeModeId
  ]);

  // Canlı navigasyon katmanı (geçilen iz + kalan çizgi + canlı hareket eden araç & maliyet etiketi)
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !liveLayerRef.current || !window.L) return;
    const L = window.L;
    const map = mapRef.current;
    const lGroup = liveLayerRef.current;
    lGroup.clearLayers();

    if (liveGpsPos && Number.isFinite(liveGpsPos.lat) && Number.isFinite(liveGpsPos.lng)) {
      L.circle([liveGpsPos.lat, liveGpsPos.lng], {
        radius: Math.min(250, Math.max(25, liveGpsPos.accuracy || 40)),
        color: '#38bdf8',
        fillColor: '#38bdf8',
        fillOpacity: 0.18,
        weight: 1.5
      }).addTo(lGroup);
      L.circleMarker([liveGpsPos.lat, liveGpsPos.lng], {
        radius: 6,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#0284c7',
        fillOpacity: 1
      }).addTo(lGroup);
    }

    if (!isNavigating || !telemetry) return;

    // Kalan rota (kesik mavi çizgi)
    if (Array.isArray(telemetry.remainingPolyline) && telemetry.remainingPolyline.length >= 2) {
      L.polyline(telemetry.remainingPolyline, {
        color: '#38bdf8',
        weight: 5,
        opacity: 0.65,
        dashArray: '8, 9'
      }).addTo(lGroup);
    }

    // Kat edilen parlak turuncu rota izi
    const passed = telemetry.passedPolyline || telemetry.traveledPolyline;
    if (Array.isArray(passed) && passed.length >= 2) {
      L.polyline(passed, {
        color: '#f97316',
        weight: 6.5,
        opacity: 0.96
      }).addTo(lGroup);
    }

    // Canlı hareket eden araç + üzerinde anlık maliyet balonu
    const emoji =
      activeModeId === 'intercity_flight'
        ? '✈️'
        : activeModeId === 'car_ferry' || activeModeId === 'sea_bus'
        ? '⛴️'
        : activeModeId === 'intercity_train'
        ? '🚆'
        : activeModeId === 'public_transit' || vehicleType === 'bus'
        ? '🚌'
        : vehicleType === 'truck'
        ? '🚛'
        : '🚗';

    const liveCostStr = `${Math.round(Number(telemetry.liveCashTotal) || 0).toLocaleString('tr-TR')} ₺`;
    const liveKmStr = `${(Number(telemetry.currentKm) || 0).toFixed(1).replace('.', ',')} km`;

    const vehicleIcon = L.divIcon({
      className: 'yp-live-vehicle',
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-72%);pointer-events:none;">
          <div style="background:#0f172a;color:#34d399;border:1.5px solid rgba(52,211,153,0.7);border-radius:9999px;padding:2px 9px;font-size:11px;font-weight:900;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.5);margin-bottom:4px;font-variant-numeric:tabular-nums;">
            ${liveCostStr} · ${liveKmStr}
          </div>
          <div style="width:38px;height:38px;border-radius:9999px;background:#0f172a;border:3px solid #f97316;display:flex;align-items:center;justify-content:center;font-size:19px;box-shadow:0 6px 18px rgba(249,115,22,0.5);">
            ${emoji}
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });

    // telemetry.position dizi ([lat, lng]) veya obje ({ lat, lng }) olabilir — ikisini de güvenle çöz
    const rawPos = telemetry.position;
    const curLat = Array.isArray(rawPos) ? rawPos[0] : rawPos?.lat;
    const curLng = Array.isArray(rawPos) ? rawPos[1] : rawPos?.lng;

    if (Number.isFinite(curLat) && Number.isFinite(curLng)) {
      L.marker([curLat, curLng], { icon: vehicleIcon, zIndexOffset: 1000 }).addTo(lGroup);
      if (autoFollow) {
        map.panTo([curLat, curLng], { animate: true, duration: 0.35 });
      }
    }
  }, [leafletReady, isNavigating, telemetry, activeModeId, vehicleType, autoFollow, liveGpsPos]);

  const handleFitRoute = () => {
    if (!mapRef.current || !window.L) return;
    const poly =
      Array.isArray(itinerary?.polyline) && itinerary.polyline.length >= 2
        ? itinerary.polyline
        : [
            [fromPoint.lat, fromPoint.lng],
            [toPoint.lat, toPoint.lng]
          ];
    try {
      const isDesktop = window.innerWidth >= 768;
      mapRef.current.fitBounds(window.L.latLngBounds(poly), {
        paddingTopLeft: isDesktop ? [430, 50] : [36, 40],
        paddingBottomRight: isDesktop ? [50, 50] : [36, 260],
        maxZoom: 14
      });
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-0 select-none">
      <div
        ref={containerRef}
        className={`w-full h-full ${darkMode ? 'dark-map-tiles' : ''} ${
          pickMode ? 'cursor-crosshair' : ''
        }`}
      />

      {/* Haritadan Nokta Seçim Modu Üst Bandı (Masaüstünde sol panelin sağında ortalanır) */}
      {pickMode && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 sm:left-[calc(50%+200px)] z-[1250] px-4 py-2.5 rounded-2xl bg-slate-950/95 text-white border border-slate-700 shadow-2xl flex items-center gap-3 backdrop-blur-md max-w-[calc(100vw-32px)]">
          <span
            className={`w-3 h-3 rounded-full animate-pulse ${
              pickMode === 'to' ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
          />
          <span className="text-xs sm:text-sm font-extrabold">
            {pickMode === 'to'
              ? 'Varış noktası (B) için haritada herhangi bir yere dokunun'
              : 'Kalkış noktası (A) için haritada herhangi bir yere dokunun'}
          </span>
          <button
            type="button"
            onClick={onCancelPickMode}
            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="İptal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sağ Alt Harita Kontrol Düğmeleri (Konumum / Rotayı Sığdır / Kamerayı Kilitle) */}
      <div className="fixed right-3 bottom-24 sm:bottom-28 z-[800] flex flex-col gap-2">
        <button
          type="button"
          onClick={onLocateUser}
          title="Konumumu Bul (GPS)"
          className={`w-10 h-10 rounded-xl border shadow-lg flex items-center justify-center transition ${
            darkMode
              ? 'bg-slate-900/95 border-slate-700 text-emerald-400 hover:bg-slate-800'
              : 'bg-white/95 border-slate-300 text-emerald-600 hover:bg-slate-50'
          }`}
        >
          <LocateFixed className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={handleFitRoute}
          title="Rotayı Ekrana Sığdır"
          className={`w-10 h-10 rounded-xl border shadow-lg flex items-center justify-center transition ${
            darkMode
              ? 'bg-slate-900/95 border-slate-700 text-slate-200 hover:bg-slate-800'
              : 'bg-white/95 border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        {isNavigating && (
          <button
            type="button"
            onClick={onToggleAutoFollow}
            title={autoFollow ? 'Kamera Aracı Takip Ediyor' : 'Kamerayı Araca Kilitle'}
            className={`w-10 h-10 rounded-xl border shadow-lg flex items-center justify-center transition ${
              autoFollow
                ? 'bg-orange-500 border-orange-400 text-white'
                : darkMode
                ? 'bg-slate-900/95 border-slate-700 text-slate-300'
                : 'bg-white/95 border-slate-300 text-slate-700'
            }`}
          >
            <Crosshair className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
