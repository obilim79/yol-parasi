import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Maximize2, LocateFixed, X, Layers, Navigation2, Compass, MapPin, Star, Flag } from 'lucide-react';
import { getRemainingTrafficSegments } from '../utils/trafficService';

// ============================================================================
// TAM EKRAN GERÇEK NAVİGASYON HARİTASI (iOS/SAFARI UYUMLU · 3 KATMAN · 3D TAKİP · TRAFİK)
// ============================================================================
function computeBearingDeg(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function smoothAngleDeg(prevDeg, targetDeg, alpha = 0.28) {
  const delta = ((targetDeg - prevDeg + 540) % 360) - 180;
  return prevDeg + delta * alpha;
}

function offsetCoordAhead(lat, lng, headingDeg, meters = 160) {
  const rad = (headingDeg * Math.PI) / 180;
  const dLat = (meters * Math.cos(rad)) / 111320;
  const dLng = (meters * Math.sin(rad)) / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return [lat + dLat, lng + dLng];
}

export default function NavMapCanvas({
  fromPoint,
  toPoint,
  hasActiveOrigin = true,
  hasActiveDestination = true,
  itinerary,
  hybridMapLegs = null,
  alternativeRoutes = [],
  selectedAltId = 'route_fast',
  onSelectAlternative,
  telemetry,
  isNavigating,
  isFreeDrive = false,
  isReplayMode = false,
  replayFrame = null,
  gpsDrivenTrail = [],
  showTrafficLayer = true,
  tomtomTrafficKey = '',
  onToggleTrafficLayer,
  trafficReport = null,
  currentKm = 0,
  vehicleType = 'car',
  activeModeId = 'car_highway',
  darkMode = true,
  mapStyle = 'street', // 'street' | 'dark' | 'satellite'
  onCycleMapStyle,
  pickMode = null, // 'from' | 'to' | 'any' | null
  droppedPin = null, // { lat, lng, loading, point, label }
  onTapMapDropPin,
  onClearDroppedPin,
  onAssignDroppedPin, // (role: 'from'|'to'|'favorite', name?, category?)
  onToggleMapPinMode,
  autoFollow = true,
  isRealGpsTracking = false,
  displayLiveCashTotal = null,
  displayDrivenKm = null,
  liveGpsPos = null, // { lat, lng, accuracy, heading, speedKmh }
  onCancelPickMode,
  onPickCoordOnMap,
  onDragEndpoint,
  onToggleAutoFollow,
  onLocateUser
}) {
  const containerRef = useRef(null);
  const mapRotateWrapperRef = useRef(null);
  const mapRef = useRef(null);
  const baseLayerGroupRef = useRef(null);
  const tomtomTrafficLayerRef = useRef(null);
  const altLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const trafficLayerRef = useRef(null);
  const liveLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const droppedPinMarkerRef = useRef(null);
  const prevNavigatingRef = useRef(false);
  const gpsCenteredOnceRef = useRef(false);
  const smoothHeadingRef = useRef(0);

  // Kalıcı canlı harita katmanları (her karede DOM yıkıp yeniden oluşturmaz — sıfır titreme!)
  const gpsCircleRef = useRef(null);
  const gpsDotRef = useRef(null);
  const remGlowRef = useRef(null);
  const remCaseRef = useRef(null);
  const remCoreRef = useRef(null);
  const passedLineRef = useRef(null);
  const vehicleMarkerRef = useRef(null);

  // 60fps pürüzsüz kayış (hem 1 Hz gerçek GPS hem yüksek hız simülasyon için!)
  const glideRef = useRef({
    active: false,
    fromLat: 0,
    fromLng: 0,
    fromHeading: 0,
    curLat: 0,
    curLng: 0,
    curHeading: 0,
    toLat: 0,
    toLng: 0,
    toHeading: 0,
    startMs: 0,
    durationMs: 140,
    lastTargetMs: 0
  });
  const rafIdRef = useRef(null);

  const [cameraMode, setCameraMode] = useState('north2d'); // 'north2d' | 'chase3d'
  const [smoothHeadingDeg, setSmoothHeadingDeg] = useState(0);
  const [favPromptOpen, setFavPromptOpen] = useState(false);
  const [favNameInput, setFavNameInput] = useState('');
  const [favCategory, setFavCategory] = useState('favorite'); // 'home' | 'work' | 'favorite'

  const isNavigatingRef = useRef(isNavigating);
  isNavigatingRef.current = isNavigating;
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const autoFollowRef = useRef(autoFollow);
  autoFollowRef.current = autoFollow;
  const isRealGpsRef = useRef(isRealGpsTracking);
  isRealGpsRef.current = isRealGpsTracking;

  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;
  const onPickRef = useRef(onPickCoordOnMap);
  onPickRef.current = onPickCoordOnMap;
  const onTapDropRef = useRef(onTapMapDropPin);
  onTapDropRef.current = onTapMapDropPin;
  const onDragRef = useRef(onDragEndpoint);
  onDragRef.current = onDragEndpoint;
  const onSelectAltRef = useRef(onSelectAlternative);
  onSelectAltRef.current = onSelectAlternative;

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

  // Harita ilk kurulumu (Sıfır CSS invert filtresi — iPhone Safari & Android tam uyumlu!)
  useEffect(() => {
    if (!leafletReady || !containerRef.current || !window.L || mapRef.current) return;
    const L = window.L;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false,
      fadeAnimation: false
    }).setView([fromPoint.lat, fromPoint.lng], 10);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    baseLayerGroupRef.current = L.layerGroup().addTo(map);
    altLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    trafficLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    liveLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      if (pickModeRef.current === 'from' || pickModeRef.current === 'to') {
        if (onPickRef.current) {
          onPickRef.current(pickModeRef.current, e.latlng.lat, e.latlng.lng);
        }
        return;
      }
      // Planlama modunda haritaya tek tıkla pin bırak (Kalkış / Hedef / Favori Adres!)
      if (!isNavigatingRef.current && onTapDropRef.current) {
        onTapDropRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [leafletReady]);

  // Haritada bırakılan özel nokta pini (Hedef / Kalkış / Favori)
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !window.L) return;
    const L = window.L;
    const map = mapRef.current;
    if (droppedPinMarkerRef.current) {
      map.removeLayer(droppedPinMarkerRef.current);
      droppedPinMarkerRef.current = null;
    }
    setFavPromptOpen(false);
    if (droppedPin && Number.isFinite(droppedPin.lat) && Number.isFinite(droppedPin.lng)) {
      const defaultName =
        droppedPin.point?.street ||
        droppedPin.point?.neighborhood ||
        droppedPin.point?.district ||
        'Harita Noktası';
      setFavNameInput(defaultName);
      const pinIcon = L.divIcon({
        className: 'ykp-dropped-pin',
        html: `<div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(139,92,246,0.35);animation:ping 1.4s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <div style="position:relative;width:28px;height:28px;border-radius:9999px;background:#7c3aed;color:#fff;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 6px 16px rgba(124,58,237,0.65);">★</div>
        </div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });
      droppedPinMarkerRef.current = L.marker([droppedPin.lat, droppedPin.lng], {
        icon: pinIcon,
        zIndexOffset: 900
      }).addTo(map);
    }
  }, [leafletReady, droppedPin]);

  // Doğal Harita Katmanı Değiştirici (Yol Haritası / Doğal Koyu Harita / Uydu) + Otomatik Yedek Sağlayıcı
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !baseLayerGroupRef.current || !window.L) return;
    const L = window.L;
    const group = baseLayerGroupRef.current;
    group.clearLayers();

    let errorCount = 0;
    let fallbackAdded = false;

    const attachFallback = (primaryLayer, fallbackUrl, fallbackOpts = {}) => {
      primaryLayer.on('tileerror', () => {
        errorCount += 1;
        if (errorCount >= 4 && !fallbackAdded) {
          fallbackAdded = true;
          group.clearLayers();
          L.tileLayer(fallbackUrl, {
            maxZoom: 19,
            maxNativeZoom: 18,
            keepBuffer: 4,
            ...fallbackOpts
          }).addTo(group);
        }
      });
    };

    if (mapStyle === 'dark') {
      const base = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, maxNativeZoom: 16, keepBuffer: 4 }
      ).addTo(group);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, maxNativeZoom: 16, keepBuffer: 4 }
      ).addTo(group);
      attachFallback(base, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19 });
    } else if (mapStyle === 'satellite') {
      const sat = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, maxNativeZoom: 17, keepBuffer: 4 }
      ).addTo(group);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, maxNativeZoom: 17, keepBuffer: 4 }
      ).addTo(group);
      attachFallback(sat, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19 });
    } else {
      // Varsayılan: Net, yüksek detaylı Esri World Street Map (hata durumunda anında OSM yedeği!)
      const street = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, maxNativeZoom: 18, keepBuffer: 4 }
      ).addTo(group);
      attachFallback(street, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19 });
    }
  }, [leafletReady, mapStyle]);

  // Alternatif Yollar (Ücretli Otoyol vs Ücretsiz Devlet Yolu) + Ana Rota + Pinler
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !window.L) return;
    const L = window.L;
    const map = mapRef.current;
    const aGroup = altLayerRef.current;
    const rGroup = routeLayerRef.current;
    const mGroup = markersLayerRef.current;
    aGroup.clearLayers();
    rGroup.clearLayers();
    mGroup.clearLayers();

    // Serbest Navigasyon (rota yok): yalnızca açık harita + canlı araç imleci + sürüş izi!
    if (isFreeDrive) return;

    const hasFullRoute = Boolean(hasActiveOrigin && hasActiveDestination);

    // 1. Seçili olmayan alternatif yolları tıklanabilir ikincil çizgiler olarak çiz (yalnızca hem A hem B seçiliyse!)
    if (hasFullRoute && !isNavigating && activeModeId === 'car_highway' && Array.isArray(alternativeRoutes)) {
      alternativeRoutes.forEach((alt) => {
        if (alt.id === selectedAltId || !Array.isArray(alt.polyline) || alt.polyline.length < 2) return;
        const altLine = L.polyline(alt.polyline, {
          color: alt.isTollFree ? '#0ea5e9' : '#64748b',
          weight: 5,
          opacity: 0.72,
          dashArray: alt.isTollFree ? '10, 6' : '6, 6'
        }).addTo(aGroup);

        altLine.on('click', () => {
          if (onSelectAltRef.current) onSelectAltRef.current(alt.id);
        });

        // Alternatif rota orta noktasına tıklanabilir bilgi etiketi koy
        const midPt = alt.polyline[Math.floor(alt.polyline.length * 0.5)];
        if (midPt) {
          const pillIcon = L.divIcon({
            className: 'yp-alt-pill',
            html: `<div style="background:${alt.isTollFree ? '#0284c7' : '#334155'};color:#fff;padding:3px 8px;border-radius:9999px;font-size:10px;font-weight:800;white-space:nowrap;border:1.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.4);cursor:pointer;transform:translate(-50%,-50%);">${alt.isTollFree ? 'Ücretsiz' : 'Alternatif'} · ${alt.distanceKm} km</div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0]
          });
          const pillMarker = L.marker(midPt, { icon: pillIcon }).addTo(aGroup);
          pillMarker.on('click', () => {
            if (onSelectAltRef.current) onSelectAltRef.current(alt.id);
          });
        }
      });
    }

    const poly =
      hasFullRoute && Array.isArray(itinerary?.polyline) && itinerary.polyline.length >= 2
        ? itinerary.polyline
        : hasFullRoute
        ? [
            [fromPoint.lat, fromPoint.lng],
            [toPoint.lat, toPoint.lng]
          ]
        : [];

    // 2. Planlama modunda ana seçili rota çizgisi (Hibrit çok etaplı veya standart tek çizgi)
    if (hasFullRoute && !isNavigating) {
      if (Array.isArray(hybridMapLegs) && hybridMapLegs.length > 0) {
        hybridMapLegs.forEach((leg) => {
          if (!Array.isArray(leg.polyline) || leg.polyline.length < 2) return;
          L.polyline(leg.polyline, {
            color: '#0f172a',
            weight: 9,
            opacity: 0.4
          }).addTo(rGroup);
          L.polyline(leg.polyline, {
            color: leg.color || '#10b981',
            weight: 5.5,
            opacity: 0.98,
            dashArray: leg.dashed ? '9, 7' : undefined
          }).addTo(rGroup);

          const mid = leg.polyline[Math.floor(leg.polyline.length * 0.5)];
          if (mid) {
            const legBadge = L.divIcon({
              className: 'yp-leg-pill',
              html: `<div style="display:inline-flex;align-items:center;width:max-content;background:${leg.color || '#10b981'};color:#fff;padding:3px 9px;border-radius:9999px;font-size:10px;font-weight:900;white-space:nowrap;border:1.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.45);transform:translate(-50%,-50%);">${leg.stepNo}. ${leg.badge} (${leg.cost} ₺)</div>`,
              iconSize: [0, 0],
              iconAnchor: [0, 0]
            });
            L.marker(mid, { icon: legBadge }).addTo(rGroup);
          }
        });
      } else {
        L.polyline(poly, {
          color: '#0f172a',
          weight: 9,
          opacity: 0.45
        }).addTo(rGroup);
        L.polyline(poly, {
          color:
            activeModeId === 'car_ferry' || activeModeId === 'sea_bus' || activeModeId === 'intercity_flight'
              ? '#0284c7'
              : '#10b981',
          weight: 5.5,
          opacity: 0.98,
          dashArray: activeModeId === 'intercity_flight' ? '10, 10' : undefined
        }).addTo(rGroup);
      }
    }

    const makeEndpointPin = (letter, bg) =>
      L.divIcon({
        className: 'yp-endpoint-pin',
        html: `<div style="width:32px;height:32px;border-radius:9999px;background:${bg};color:#fff;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,0.45);cursor:grab;">${letter}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

    if (hasActiveOrigin) {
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
    }

    if (hasActiveDestination) {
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
    }

    const makePoiPin = (sym, bg) =>
      L.divIcon({
        className: 'yp-poi-pin',
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:${bg};color:#fff;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);">${sym}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

    if (hasFullRoute) {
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
    }

    if (!isNavigating && hasFullRoute && poly.length >= 2) {
      try {
        const isDesktop = window.innerWidth >= 768;
        map.fitBounds(L.latLngBounds(poly), {
          paddingTopLeft: isDesktop ? [430, 50] : [36, 50],
          paddingBottomRight: isDesktop ? [50, 50] : [36, 220],
          maxZoom: 14
        });
      } catch {
        map.setView([fromPoint.lat, fromPoint.lng], 10);
      }
    } else if (!isNavigating && hasActiveOrigin && !hasActiveDestination) {
      map.setView([fromPoint.lat, fromPoint.lng], 13, { animate: true });
    } else if (!isNavigating && !hasActiveOrigin && hasActiveDestination) {
      map.setView([toPoint.lat, toPoint.lng], 13, { animate: true });
    }
  }, [
    leafletReady,
    hasActiveOrigin,
    hasActiveDestination,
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
    hybridMapLegs,
    alternativeRoutes,
    selectedAltId,
    isNavigating,
    isFreeDrive,
    activeModeId
  ]);

  // RENK KODLU TRAFİK DURUMU KATMANI (Mavi: Çok Akıcı · Yeşil: Akıcı · Sarı: Yoğun · Kırmızı: Sıkışık · Bordo: Bekleme)
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !trafficLayerRef.current || !window.L) return;
    const L = window.L;
    const tGroup = trafficLayerRef.current;
    tGroup.clearLayers();

    if (
      !showTrafficLayer ||
      isFreeDrive ||
      !(hasActiveOrigin && hasActiveDestination) ||
      Array.isArray(hybridMapLegs) && hybridMapLegs.length > 0 ||
      !trafficReport ||
      !Array.isArray(trafficReport.segments) ||
      trafficReport.segments.length === 0
    ) {
      return;
    }

    const segsToDraw = isNavigating
      ? getRemainingTrafficSegments(trafficReport, currentKm)
      : trafficReport.segments;

    for (const seg of segsToDraw) {
      if (!Array.isArray(seg.polyline) || seg.polyline.length < 2) continue;
      // Koyu kontur + canlı trafik rengi (her harita zemininde net görünür!)
      L.polyline(seg.polyline, {
        color: seg.casing || '#0f172a',
        weight: isNavigating ? 10 : 9,
        opacity: 0.72,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(tGroup);
      L.polyline(seg.polyline, {
        color: seg.color || '#22c55e',
        weight: isNavigating ? 6 : 5.5,
        opacity: 0.98,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(tGroup);
    }

    // Sıkışma / Bekleme Noktaları Rozetleri (+3 dk, +5 dk vb.)
    for (const hs of trafficReport.hotspots || []) {
      if (isNavigating && hs.atKm < currentKm - 0.1) continue;
      const bg = hs.severity === 'jam' ? '#991b1b' : hs.severity === 'heavy' ? '#dc2626' : '#ca8a04';
      const icon = L.divIcon({
        className: 'yp-traffic-hotspot',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;background:${bg};color:#fff;padding:2px 7px;border-radius:9999px;font-size:10px;font-weight:900;white-space:nowrap;border:1.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.45);transform:translate(-50%,-50%);">+${hs.delayMin} dk</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
      L.marker([hs.lat, hs.lng], { icon })
        .bindPopup(`<b>${hs.label}</b><br/>${hs.roadName} · Tahmini +${hs.delayMin} dk bekleme`)
        .addTo(tGroup);
    }
  }, [
    leafletReady,
    hasActiveOrigin,
    hasActiveDestination,
    showTrafficLayer,
    isFreeDrive,
    isNavigating,
    hybridMapLegs,
    trafficReport,
    Math.floor((Number(currentKm) || 0) * 4) // 250m adımda yenile -> sıfır kasma!
  ]);

  // GERÇEK CANLI TRAFİK AKIŞI HARİTA KATMANI (TomTom Traffic Flow — Anahtar girildiğinde tüm Türkiye yolları gerçek canlı renklenir!)
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !window.L) return;
    const L = window.L;
    const map = mapRef.current;

    if (tomtomTrafficLayerRef.current) {
      map.removeLayer(tomtomTrafficLayerRef.current);
      tomtomTrafficLayerRef.current = null;
    }

    const cleanKey = String(tomtomTrafficKey || '').trim();
    if (showTrafficLayer && cleanKey.length >= 12) {
      tomtomTrafficLayerRef.current = L.tileLayer(
        `https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?tileSize=256&thickness=8&key=${encodeURIComponent(
          cleanKey
        )}`,
        {
          maxZoom: 19,
          opacity: 0.88,
          zIndex: 420
        }
      ).addTo(map);
    }

    return () => {
      if (tomtomTrafficLayerRef.current && mapRef.current) {
        mapRef.current.removeLayer(tomtomTrafficLayerRef.current);
        tomtomTrafficLayerRef.current = null;
      }
    };
  }, [leafletReady, showTrafficLayer, tomtomTrafficKey]);

  // Canlı Navigasyon / Serbest Sürüş / Kayıt Oynatma Başladığında Gerçek Sokak/Otoyol Zoom Seviyesine Yaklaş!
  useEffect(() => {
    if (!leafletReady || !mapRef.current) return;
    if (isNavigating && !prevNavigatingRef.current) {
      gpsCenteredOnceRef.current = false;
      const rawPos = telemetry?.position;
      const lat = isReplayMode && Number.isFinite(replayFrame?.lat)
        ? replayFrame.lat
        : isFreeDrive
        ? Number.isFinite(liveGpsPos?.lat)
          ? liveGpsPos.lat
          : fromPoint.lat
        : Array.isArray(rawPos)
        ? rawPos[0]
        : fromPoint.lat;
      const lng = isReplayMode && Number.isFinite(replayFrame?.lng)
        ? replayFrame.lng
        : isFreeDrive
        ? Number.isFinite(liveGpsPos?.lng)
          ? liveGpsPos.lng
          : fromPoint.lng
        : Array.isArray(rawPos)
        ? rawPos[1]
        : fromPoint.lng;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        mapRef.current.setView([lat, lng], isFreeDrive || isReplayMode ? 15 : 14, { animate: true });
      }
    }
    if (!isNavigating) {
      gpsCenteredOnceRef.current = false;
    }
    prevNavigatingRef.current = isNavigating;
  }, [leafletReady, isNavigating, isFreeDrive, isReplayMode, replayFrame?.lat, replayFrame?.lng, fromPoint.lat, fromPoint.lng]);

  // Gerçek GPS İlk Uydu Kilidi Geldiğinde Haritayı Hemen Gerçek Konuma & Sokak Seviyesine (Zoom 16) Odakla!
  useEffect(() => {
    if (!isNavigating || !isRealGpsTracking) {
      gpsCenteredOnceRef.current = false;
      return;
    }
    if (!leafletReady || !mapRef.current || gpsCenteredOnceRef.current) return;
    if (liveGpsPos && Number.isFinite(liveGpsPos.lat) && Number.isFinite(liveGpsPos.lng)) {
      gpsCenteredOnceRef.current = true;
      const targetZoom = Math.max(16, mapRef.current.getZoom() || 16);
      mapRef.current.setView([liveGpsPos.lat, liveGpsPos.lng], targetZoom, { animate: true });
    }
  }, [leafletReady, isNavigating, isRealGpsTracking, liveGpsPos?.lat, liveGpsPos?.lng]);

  // 60FPS PÜRÜZSÜZ ARAÇ KAYIŞ & TİTREŞİMSİZ KAMERA DÖNGÜSÜ (Hem 1 Hz gerçek GPS hem yüksek hız simülasyon için!)
  useEffect(() => {
    if (!leafletReady || !isNavigating || !mapRef.current) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      glideRef.current.active = false;
      if (mapRotateWrapperRef.current) {
        mapRotateWrapperRef.current.style.transform = '';
      }
      return;
    }

    const stepFrame = (now) => {
      const g = glideRef.current;
      const map = mapRef.current;
      const marker = vehicleMarkerRef.current;

      if (g.active && map && marker) {
        const dur = g.durationMs > 0 ? g.durationMs : 1;
        const rawT = g.durationMs <= 0 ? 1 : (now - g.startMs) / dur;
        const t = Math.min(1, Math.max(0, rawT));

        const lat = g.fromLat + (g.toLat - g.fromLat) * t;
        const lng = g.fromLng + (g.toLng - g.fromLng) * t;
        const deltaH = ((g.toHeading - g.fromHeading + 540) % 360) - 180;
        const heading = (g.fromHeading + deltaH * Math.min(1, t * 1.15) + 360) % 360;

        g.curLat = lat;
        g.curLng = lng;
        g.curHeading = heading;
        smoothHeadingRef.current = heading;

        // 1. Kalıcı işaretçiyi DOM yıkmadan 60fps kaydır!
        marker.setLatLng([lat, lng]);

        const isChase3dNow = isNavigatingRef.current && cameraModeRef.current === 'chase3d';
        const el = marker.getElement();
        if (el) {
          const shell = el.querySelector('.yp-vehicle-shell');
          const arrowWrap = el.querySelector('.yp-arrow-rotator');
          if (shell) {
            shell.style.transform = isChase3dNow
              ? `translate(-50%,-50%) rotate(${heading.toFixed(1)}deg)`
              : 'translate(-50%,-50%)';
          }
          if (arrowWrap) {
            arrowWrap.style.transform = isChase3dNow
              ? 'rotate(0deg)'
              : `rotate(${heading.toFixed(1)}deg)`;
          }
        }

        // 2. Titremesiz 60fps kamera takibi (Tam yatay ortalama X=%50 + alt HUD/büyük göstergenin üstünde açık alanda!)
        if (isChase3dNow) {
          if (mapRotateWrapperRef.current) {
            mapRotateWrapperRef.current.style.transformOrigin = '50% 50%';
            mapRotateWrapperRef.current.style.transform = `rotate(${(-heading).toFixed(2)}deg) scale(1.42)`;
          }
          const targetZoom = Math.max(15, map.getZoom());
          const mapH = containerRef.current?.clientHeight || 800;
          const mPerPx =
            (156543.03392 * Math.max(0.2, Math.cos((lat * Math.PI) / 180))) /
            Math.pow(2, targetZoom);
          // İmleci ekranın yatay tam ortasında (%50) ve alt HUD ile sol alt göstergenin üstünde tut!
          const desiredScreenDownPx = Math.min(48, Math.max(20, mapH * 0.055));
          const lookAheadMeters = (desiredScreenDownPx / 1.42) * mPerPx;
          const ahead = offsetCoordAhead(lat, lng, heading, lookAheadMeters);
          map.setView(ahead, targetZoom, { animate: false });
        } else {
          if (mapRotateWrapperRef.current && mapRotateWrapperRef.current.style.transform) {
            mapRotateWrapperRef.current.style.transform = '';
          }
          if (autoFollowRef.current) {
            // 2D haritada araç imlecini dikey %41 civarına alarak alt HUD ve sol alt göstergenin ASLA üzerine binmemesini sağla!
            const z = map.getZoom();
            const mapH = containerRef.current?.clientHeight || 720;
            const mPerPx =
              (156543.03392 * Math.max(0.2, Math.cos((lat * Math.PI) / 180))) /
              Math.pow(2, z);
            const shiftUpPx = Math.min(72, Math.max(40, mapH * 0.095));
            const southLat = lat - (shiftUpPx * mPerPx) / 111320;
            map.setView([southLat, lng], z, { animate: false });
          }
        }
      }

      rafIdRef.current = requestAnimationFrame(stepFrame);
    };

    rafIdRef.current = requestAnimationFrame(stepFrame);
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [leafletReady, isNavigating]);

  // Canlı Navigasyon Katmanı (Kalıcı Polylines + Kalıcı Araç İmleci -> 60fps Glide Hedefi Besler!)
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !liveLayerRef.current || !window.L) return;
    const L = window.L;
    const lGroup = liveLayerRef.current;

    // 1. GPS Hassasiyet Halkası: Yalnızca planlama modunda göster; canlı navigasyonda ikinci daire/imleç OLMASIN!
    if (
      !isNavigating &&
      liveGpsPos &&
      Number.isFinite(liveGpsPos.lat) &&
      Number.isFinite(liveGpsPos.lng)
    ) {
      const radius = Math.min(200, Math.max(20, liveGpsPos.accuracy || 35));
      if (!gpsCircleRef.current) {
        gpsCircleRef.current = L.circle([liveGpsPos.lat, liveGpsPos.lng], {
          radius,
          color: '#0284c7',
          fillColor: '#38bdf8',
          fillOpacity: 0.2,
          weight: 1.5
        }).addTo(lGroup);
      } else {
        gpsCircleRef.current.setLatLng([liveGpsPos.lat, liveGpsPos.lng]);
        gpsCircleRef.current.setRadius(radius);
      }

      if (!gpsDotRef.current) {
        gpsDotRef.current = L.circleMarker([liveGpsPos.lat, liveGpsPos.lng], {
          radius: 6,
          color: '#ffffff',
          weight: 2.5,
          fillColor: '#0284c7',
          fillOpacity: 1
        }).addTo(lGroup);
      } else {
        gpsDotRef.current.setLatLng([liveGpsPos.lat, liveGpsPos.lng]);
      }
    } else {
      if (gpsCircleRef.current) {
        lGroup.removeLayer(gpsCircleRef.current);
        gpsCircleRef.current = null;
      }
      if (gpsDotRef.current) {
        lGroup.removeLayer(gpsDotRef.current);
        gpsDotRef.current = null;
      }
    }

    // Navigasyon kapalıysa canlı rota & araç katmanlarını temizle
    if (!isNavigating || (!isFreeDrive && !isReplayMode && !telemetry) || (isReplayMode && !replayFrame)) {
      [remGlowRef, remCaseRef, remCoreRef, passedLineRef, vehicleMarkerRef].forEach((r) => {
        if (r.current) {
          lGroup.removeLayer(r.current);
          r.current = null;
        }
      });
      glideRef.current.active = false;
      return;
    }

    // 2. Kalıcı Kalan Rota (Kayıt Oynatmada tüm kayıtlı yol soluk mor; normal rotada trafik kapalıysa neon yeşil!)
    const useColoredTraffic =
      showTrafficLayer &&
      !isFreeDrive &&
      !isReplayMode &&
      !(Array.isArray(hybridMapLegs) && hybridMapLegs.length > 0) &&
      Array.isArray(trafficReport?.segments) &&
      trafficReport.segments.length > 0;
    const remPts = isReplayMode
      ? Array.isArray(replayFrame?.fullPolyline) && replayFrame.fullPolyline.length >= 2
        ? replayFrame.fullPolyline
        : []
      : !isFreeDrive && Array.isArray(telemetry?.remainingPolyline) && telemetry.remainingPolyline.length >= 2
      ? telemetry.remainingPolyline
      : [];
    if (remPts.length >= 2 && !useColoredTraffic) {
      const glowCol = isReplayMode ? '#8b5cf6' : '#22c55e';
      const caseCol = isReplayMode ? '#3b0764' : '#064e3b';
      const coreCol = isReplayMode ? '#c4b5fd' : '#4ade80';
      if (!remGlowRef.current) {
        remGlowRef.current = L.polyline(remPts, { color: glowCol, weight: 12, opacity: isReplayMode ? 0.18 : 0.24 }).addTo(lGroup);
        remCaseRef.current = L.polyline(remPts, { color: caseCol, weight: 8, opacity: isReplayMode ? 0.45 : 0.65 }).addTo(lGroup);
        remCoreRef.current = L.polyline(remPts, { color: coreCol, weight: 4.5, opacity: isReplayMode ? 0.6 : 0.98 }).addTo(lGroup);
      } else {
        remGlowRef.current.setStyle({ color: glowCol, opacity: isReplayMode ? 0.18 : 0.24 });
        remCaseRef.current.setStyle({ color: caseCol, opacity: isReplayMode ? 0.45 : 0.65 });
        remCoreRef.current.setStyle({ color: coreCol, opacity: isReplayMode ? 0.6 : 0.98 });
        remGlowRef.current.setLatLngs(remPts);
        remCaseRef.current.setLatLngs(remPts);
        remCoreRef.current.setLatLngs(remPts);
      }
    } else {
      [remGlowRef, remCaseRef, remCoreRef].forEach((r) => {
        if (r.current) {
          lGroup.removeLayer(r.current);
          r.current = null;
        }
      });
    }

    // 3. Kalıcı Kat Edilen Rota / Serbest Sürüş / Kayıt Oynatma İzi
    const passed = isReplayMode
      ? Array.isArray(replayFrame?.passedPolyline) && replayFrame.passedPolyline.length >= 2
        ? replayFrame.passedPolyline
        : []
      : (isFreeDrive || isRealGpsTracking) && Array.isArray(gpsDrivenTrail) && gpsDrivenTrail.length >= 2
      ? gpsDrivenTrail
      : isFreeDrive
      ? []
      : telemetry?.passedPolyline || telemetry?.traveledPolyline;
    if (Array.isArray(passed) && passed.length >= 2) {
      const trailColor = isReplayMode ? '#a855f7' : isFreeDrive ? '#10b981' : '#f59e0b';
      if (!passedLineRef.current) {
        passedLineRef.current = L.polyline(passed, { color: trailColor, weight: 6, opacity: 0.95 }).addTo(lGroup);
      } else {
        passedLineRef.current.setStyle({ color: trailColor });
        passedLineRef.current.setLatLngs(passed);
      }
    } else if (passedLineRef.current) {
      lGroup.removeLayer(passedLineRef.current);
      passedLineRef.current = null;
    }

    // 4. Hedef Koordinat & Yön Açısı
    const rawPos = telemetry?.position;
    let targetLat = isReplayMode
      ? replayFrame?.lat
      : isFreeDrive
      ? Number.isFinite(liveGpsPos?.lat)
        ? liveGpsPos.lat
        : fromPoint.lat
      : Array.isArray(rawPos)
      ? rawPos[0]
      : rawPos?.lat;
    let targetLng = isReplayMode
      ? replayFrame?.lng
      : isFreeDrive
      ? Number.isFinite(liveGpsPos?.lng)
        ? liveGpsPos.lng
        : fromPoint.lng
      : Array.isArray(rawPos)
      ? rawPos[1]
      : rawPos?.lng;

    if (!isReplayMode && !isFreeDrive && isRealGpsTracking && liveGpsPos && Number.isFinite(liveGpsPos.lat) && Number.isFinite(liveGpsPos.lng)) {
      if (!Number.isFinite(targetLat) || !Number.isFinite(targetLng)) {
        targetLat = liveGpsPos.lat;
        targetLng = liveGpsPos.lng;
      } else {
        const dLatM = (liveGpsPos.lat - targetLat) * 111320;
        const dLngM =
          (liveGpsPos.lng - targetLng) * 111320 * Math.max(0.2, Math.cos((targetLat * Math.PI) / 180));
        const snapDistM = Math.hypot(dLatM, dLngM);
        // Yalnızca araç gerçekten hareket halindeyken (>=5 km/s) ve yola <=20m yakınsa rotaya yumuşak oturt; aksi halde birebir GPS noktasını göster!
        if (snapDistM > 20 || (Number(liveGpsPos.speedKmh) || 0) < 5) {
          targetLat = liveGpsPos.lat;
          targetLng = liveGpsPos.lng;
        }
      }
    }

    let headingDeg = isReplayMode && Number.isFinite(replayFrame?.hdg)
      ? replayFrame.hdg
      : Number.isFinite(liveGpsPos?.heading)
      ? liveGpsPos.heading
      : smoothHeadingRef.current;
    if (!isReplayMode && !isFreeDrive && !Number.isFinite(liveGpsPos?.heading) && remPts.length >= 2 && Number.isFinite(targetLat) && Number.isFinite(targetLng)) {
      const lookIdx = Math.min(remPts.length - 1, 3);
      const nextPt = remPts[lookIdx] || remPts[1];
      if (nextPt) {
        headingDeg = computeBearingDeg(targetLat, targetLng, nextPt[0], nextPt[1]);
      }
    }

    const shownCash = isReplayMode
      ? Number(replayFrame?.cash) || 0
      : displayLiveCashTotal !== null && Number.isFinite(Number(displayLiveCashTotal))
      ? Number(displayLiveCashTotal)
      : Number(telemetry?.liveCashTotal) || 0;
    const shownKm = isReplayMode
      ? Number(replayFrame?.km) || 0
      : displayDrivenKm !== null && Number.isFinite(Number(displayDrivenKm))
      ? Number(displayDrivenKm)
      : Number(telemetry?.currentKm) || 0;
    const pillText = `${Math.round(shownCash).toLocaleString('tr-TR')} ₺ · ${shownKm.toFixed(1).replace('.', ',')} km`;

    if (!Number.isFinite(targetLat) || !Number.isFinite(targetLng)) return;

    // 5. Kalıcı Altın 3D Yön Oku İşaretçisini YALNIZCA İLK SEFERDE OLUŞTUR (Tam ok merkezinde sabitlenmiş -> dönerken kaymaz!)
    if (!vehicleMarkerRef.current) {
      const goldenArrowSvg = `
        <svg width="42" height="42" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 6px 14px rgba(245,158,11,0.65));">
          <defs>
            <linearGradient id="ypGoldArrow" x1="24" y1="4" x2="24" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#fde047"/>
              <stop offset="55%" stop-color="#f59e0b"/>
              <stop offset="100%" stop-color="#d97706"/>
            </linearGradient>
          </defs>
          <path d="M24 4L40 40L24 33L8 40L24 4Z" fill="url(#ypGoldArrow)" stroke="#fef9c3" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      `;
      const persistentIcon = L.divIcon({
        className: 'yp-live-vehicle',
        html: `
          <div class="yp-vehicle-shell" style="position:relative;width:50px;height:50px;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);transform-origin:50% 50%;pointer-events:none;will-change:transform;">
            <div class="yp-cost-pill" style="position:absolute;bottom:52px;left:50%;transform:translateX(-50%);background:rgba(12,25,44,0.94);color:#4ade80;border:1.5px solid rgba(74,222,128,0.85);border-radius:9999px;padding:3px 11px;font-size:11px;font-weight:900;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.55);font-variant-numeric:tabular-nums;">
              ${pillText}
            </div>
            <div class="yp-arrow-rotator" style="width:50px;height:50px;border-radius:9999px;background:radial-gradient(circle, rgba(250,204,21,0.28) 0%, rgba(250,204,21,0) 70%);display:flex;align-items:center;justify-content:center;transform:rotate(${Math.round(headingDeg)}deg);will-change:transform;">
              ${goldenArrowSvg}
            </div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
      vehicleMarkerRef.current = L.marker([targetLat, targetLng], {
        icon: persistentIcon,
        zIndexOffset: 1000
      }).addTo(lGroup);
    } else {
      // Yalnızca maliyet·km yazısını yerinde güncelle!
      const el = vehicleMarkerRef.current.getElement();
      const pillEl = el?.querySelector('.yp-cost-pill');
      if (pillEl && pillEl.textContent !== pillText) {
        pillEl.textContent = pillText;
      }
    }

    // 6. 60fps Kayış Hedefini Güncelle (Mevcut görsel konumdan kesintisiz hedefe kayar!)
    const g = glideRef.current;
    const now = performance.now();
    const jumpMeters = g.active
      ? Math.hypot(
          (targetLat - g.curLat) * 111320,
          (targetLng - g.curLng) * 111320 * Math.max(0.2, Math.cos((targetLat * Math.PI) / 180))
        )
      : Infinity;

    if (!g.active || jumpMeters > 2500) {
      g.active = true;
      g.fromLat = targetLat;
      g.fromLng = targetLng;
      g.fromHeading = headingDeg;
      g.curLat = targetLat;
      g.curLng = targetLng;
      g.curHeading = headingDeg;
      g.toLat = targetLat;
      g.toLng = targetLng;
      g.toHeading = headingDeg;
      g.startMs = now;
      g.lastTargetMs = now;
      g.durationMs = 0;
      vehicleMarkerRef.current.setLatLng([targetLat, targetLng]);
    } else {
      const measuredInterval = g.lastTargetMs > 0 ? now - g.lastTargetMs : 120;
      // Gerçek GPS (~1 Hz): 400–1150ms boyunca ipek gibi kayış; Kayıt Oynatma / Simülasyon (100ms): 140ms kesintisiz kayış!
      const adaptiveDur =
        isRealGpsTracking && !isReplayMode
          ? Math.min(1150, Math.max(380, measuredInterval * 1.05))
          : 140;

      g.fromLat = g.curLat;
      g.fromLng = g.curLng;
      g.fromHeading = g.curHeading;
      g.toLat = targetLat;
      g.toLng = targetLng;
      g.toHeading = headingDeg;
      g.startMs = now;
      g.lastTargetMs = now;
      g.durationMs = adaptiveDur;
    }
  }, [
    leafletReady,
    isNavigating,
    isFreeDrive,
    isReplayMode,
    replayFrame,
    gpsDrivenTrail,
    showTrafficLayer,
    trafficReport,
    hybridMapLegs,
    fromPoint.lat,
    fromPoint.lng,
    isRealGpsTracking,
    displayLiveCashTotal,
    displayDrivenKm,
    telemetry,
    activeModeId,
    vehicleType,
    autoFollow,
    liveGpsPos,
    cameraMode
  ]);

  // Navigasyon bitince 3D takip modunu sıfırla ve harita boyutunu yenile
  useEffect(() => {
    if (!isNavigating && cameraMode !== 'north2d') {
      setCameraMode('north2d');
      setSmoothHeadingDeg(0);
    }
  }, [isNavigating, cameraMode]);

  useEffect(() => {
    if (!mapRef.current) return;
    const t = setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
      baseLayerGroupRef.current?.eachLayer((l) => {
        if (typeof l.redraw === 'function') l.redraw();
      });
    }, 120);
    return () => clearTimeout(t);
  }, [cameraMode, isNavigating]);

  const handleToggleCameraMode = () => {
    setCameraMode((prev) => {
      const next = prev === 'chase3d' ? 'north2d' : 'chase3d';
      const rawPos = telemetry?.position;
      const curLat = isFreeDrive
        ? Number.isFinite(liveGpsPos?.lat)
          ? liveGpsPos.lat
          : fromPoint.lat
        : Array.isArray(rawPos)
        ? rawPos[0]
        : rawPos?.lat;
      const curLng = isFreeDrive
        ? Number.isFinite(liveGpsPos?.lng)
          ? liveGpsPos.lng
          : fromPoint.lng
        : Array.isArray(rawPos)
        ? rawPos[1]
        : rawPos?.lng;
      if (next === 'chase3d') {
        if (!autoFollow && onToggleAutoFollow) onToggleAutoFollow();
        if (mapRef.current && Number.isFinite(curLat) && Number.isFinite(curLng)) {
          const mapH = containerRef.current?.clientHeight || 800;
          const mPerPx =
            (156543.03392 * Math.max(0.2, Math.cos((curLat * Math.PI) / 180))) /
            Math.pow(2, 16);
          const desiredScreenDownPx = Math.min(86, Math.max(48, mapH * 0.1));
          const lookAheadMeters = (desiredScreenDownPx / 1.42) * mPerPx;
          const ahead = offsetCoordAhead(curLat, curLng, smoothHeadingRef.current, lookAheadMeters);
          setSmoothHeadingDeg(smoothHeadingRef.current);
          mapRef.current.setView(ahead, 16, { animate: true, duration: 0.45 });
        }
      } else if (mapRef.current) {
        setSmoothHeadingDeg(0);
        if (Number.isFinite(curLat) && Number.isFinite(curLng)) {
          mapRef.current.setView([curLat, curLng], 14, { animate: true, duration: 0.35 });
        }
      }
      return next;
    });
  };

  const handleFitRoute = () => {
    if (!mapRef.current || !window.L) return;
    if (cameraMode === 'chase3d') {
      setCameraMode('north2d');
      setSmoothHeadingDeg(0);
    }
    if (!hasActiveOrigin && !hasActiveDestination) {
      mapRef.current.setView([fromPoint.lat, fromPoint.lng], 11, { animate: true });
      return;
    }
    if (hasActiveOrigin && !hasActiveDestination) {
      mapRef.current.setView([fromPoint.lat, fromPoint.lng], 13, { animate: true });
      return;
    }
    if (!hasActiveOrigin && hasActiveDestination) {
      mapRef.current.setView([toPoint.lat, toPoint.lng], 13, { animate: true });
      return;
    }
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
        paddingTopLeft: isDesktop ? [430, 50] : [36, 50],
        paddingBottomRight: isDesktop ? [50, 50] : [36, 220],
        maxZoom: 14
      });
    } catch {
      // ignore
    }
  };

  const mapStyleLabel =
    mapStyle === 'dark' ? 'Koyu' : mapStyle === 'satellite' ? 'Uydu' : 'Yol';
  const isChase3d = isNavigating && cameraMode === 'chase3d';

  return (
    <div
      className={`fixed inset-0 z-0 select-none overflow-hidden ${
        mapStyle === 'dark' ? 'bg-slate-900' : 'bg-[#e8e4d8]'
      }`}
    >
      <div
        ref={mapRotateWrapperRef}
        style={
          isChase3d
            ? {
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                transformOrigin: '50% 50%',
                transform: `rotate(${(-smoothHeadingDeg).toFixed(1)}deg) scale(1.42)`,
                willChange: 'transform'
              }
            : {
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%'
              }
        }
      >
        <div
          ref={containerRef}
          className={`w-full h-full ${darkMode ? 'dark-map-controls' : ''} ${
            pickMode ? 'cursor-crosshair' : ''
          }`}
        />
      </div>

      {/* Haritadan Nokta Seçim Modu Üst Bandı */}
      {pickMode && (
        <div className="fixed top-16 sm:top-4 left-1/2 -translate-x-1/2 sm:left-[calc(50%+200px)] z-[1250] px-4 py-2.5 rounded-2xl bg-slate-950/95 text-white border border-slate-700 shadow-2xl flex items-center gap-3 backdrop-blur-md max-w-[calc(100vw-24px)]">
          <span
            className={`w-3 h-3 rounded-full animate-pulse ${
              pickMode === 'to'
                ? 'bg-rose-500'
                : pickMode === 'any'
                ? 'bg-violet-500'
                : 'bg-emerald-500'
            }`}
          />
          <span className="text-xs sm:text-sm font-extrabold">
            {pickMode === 'to'
              ? 'Varış noktası (B) için haritada herhangi bir yere dokunun'
              : pickMode === 'any'
              ? 'Haritada herhangi bir noktaya dokunun — Hedef, Kalkış veya Favori ekleyin'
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

      {/* Haritada Tıklanan Nokta Aksiyon Kartı (Kalkış / Hedef / Favoriye Kaydet) */}
      {!isNavigating && droppedPin && (
        <div
          data-testid="map-picked-card"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 sm:left-[calc(50%+195px)] z-[1260] w-[calc(100vw-24px)] max-w-sm rounded-2xl bg-[#0c182d]/95 border border-violet-400/45 text-white shadow-[0_14px_38px_rgba(0,0,0,0.65)] backdrop-blur-xl p-3 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-violet-600/25 border border-violet-400/50 text-violet-300 flex items-center justify-center shrink-0 mt-0.5">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-black text-violet-300 leading-tight">
                  {droppedPin.loading ? 'Adres bulunuyor...' : 'Haritadan Seçilen Nokta'}
                </div>
                <div className="text-xs font-extrabold text-white truncate mt-0.5">
                  {droppedPin.label ||
                    `${droppedPin.point?.street || droppedPin.point?.neighborhood || 'Konum'}, ${
                      droppedPin.point?.district || ''
                    }`}
                </div>
                <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                  {Number(droppedPin.lat).toFixed(5)}, {Number(droppedPin.lng).toFixed(5)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearDroppedPin}
              className="p-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 shrink-0"
              title="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!favPromptOpen ? (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="map-pin-set-origin"
                onClick={() => onAssignDroppedPin && onAssignDroppedPin('from')}
                className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center justify-center gap-1 transition"
              >
                <MapPin className="w-3.5 h-3.5" /> Kalkış (A)
              </button>
              <button
                type="button"
                data-testid="map-pin-set-dest"
                onClick={() => onAssignDroppedPin && onAssignDroppedPin('to')}
                className="py-2 px-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black flex items-center justify-center gap-1 transition"
              >
                <Flag className="w-3.5 h-3.5" /> Hedef (B)
              </button>
              <button
                type="button"
                data-testid="map-pin-open-fav"
                onClick={() => setFavPromptOpen(true)}
                className="py-2 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1 transition"
              >
                <Star className="w-3.5 h-3.5" /> Favori
              </button>
            </div>
          ) : (
            <div className="space-y-2 pt-1 border-t border-white/10">
              <input
                type="text"
                data-testid="map-pin-fav-name"
                value={favNameInput}
                onChange={(e) => setFavNameInput(e.target.value)}
                placeholder="Adres adı (örn. Yazlık, Müşteri, Kafe)"
                maxLength={32}
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white outline-none focus:border-amber-400"
              />
              <div className="grid grid-cols-3 gap-1 text-[10px]">
                {[
                  { id: 'favorite', label: '★ Favori' },
                  { id: 'home', label: '🏠 Ev' },
                  { id: 'work', label: '💼 İş' }
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFavCategory(c.id)}
                    className={`py-1 rounded-lg font-extrabold border transition ${
                      favCategory === c.id
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setFavPromptOpen(false)}
                  className="py-1.5 rounded-xl bg-slate-800 text-slate-300 text-[11px] font-bold"
                >
                  Geri
                </button>
                <button
                  type="button"
                  data-testid="map-pin-save-fav"
                  onClick={() => {
                    if (onAssignDroppedPin) {
                      onAssignDroppedPin('favorite', favNameInput.trim() || 'Harita Favorisi', favCategory);
                    }
                    setFavPromptOpen(false);
                  }}
                  className="py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black"
                >
                  Adreslerime Kaydet
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sağ Kenar Harita Kontrol Düğmeleri (3D / Trafik / Katman / Konum + Sığdır & Kilitle — Üst Sağ Gösterge, Yön Tabelası ve Alt Bara ASLA Binmez!) */}
      <div
        data-testid="map-right-controls"
        className={`fixed right-2.5 sm:right-3 ${
          isNavigating
            ? 'top-[232px] sm:top-[238px] z-[960] gap-1'
            : 'bottom-24 sm:bottom-28 z-[800] gap-2'
        } flex flex-col items-end`}
      >
        {!isNavigating && onToggleMapPinMode && (
          <button
            type="button"
            data-testid="map-pin-drop-btn"
            onClick={onToggleMapPinMode}
            title="Haritadan Nokta Ekle (Hedef, Kalkış veya Favori Adres)"
            className={`w-12 py-1.5 rounded-2xl border shadow-xl backdrop-blur-xl flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold transition ${
              pickMode === 'any' || droppedPin
                ? 'bg-violet-600/95 border-violet-300/70 text-white ring-2 ring-violet-400/40'
                : 'bg-[#0e1d35]/90 border-white/15 text-violet-300 hover:bg-[#162a4b]'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span className="text-slate-100">Nokta</span>
          </button>
        )}

        {isNavigating && (
          <button
            type="button"
            data-testid="map-3d-toggle-btn"
            onClick={handleToggleCameraMode}
            title={
              isChase3d
                ? 'Kuşbakışı (Kuzey Yukarı) Görünüme Geç'
                : 'Aracı Arkadan Takip Et (Google Maps 3D Sürüş Görünümü)'
            }
            className={`w-10 sm:w-11 py-1 rounded-xl border shadow-xl backdrop-blur-xl flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold leading-none transition ${
              isChase3d
                ? 'bg-sky-600/90 border-sky-300/70 text-white ring-2 ring-sky-400/40'
                : 'bg-[#0e1d35]/90 border-white/15 text-slate-100 hover:bg-[#162a4b]'
            }`}
          >
            {isChase3d ? (
              <>
                <Compass className="w-3.5 h-3.5 text-white" />
                <span>3D</span>
              </>
            ) : (
              <>
                <Navigation2 className="w-3.5 h-3.5 text-sky-300" />
                <span>3D</span>
              </>
            )}
          </button>
        )}

        {onToggleTrafficLayer && (
          <button
            type="button"
            data-testid="toggle-traffic-btn"
            onClick={onToggleTrafficLayer}
            title={
              showTrafficLayer
                ? 'Trafik Durumu Katmanı AÇIK (Mavi/Yeşil/Sarı/Kırmızı — Kapatmak için tıkla)'
                : 'Trafik Durumu Katmanı KAPALI (Açmak için tıkla)'
            }
            className={`${isNavigating ? 'w-10 sm:w-11 py-1 rounded-xl leading-none' : 'w-12 py-1.5 rounded-2xl'} border shadow-xl backdrop-blur-xl flex flex-col items-center justify-center gap-0.5 text-[8.5px] font-extrabold transition ${
              showTrafficLayer
                ? 'bg-[#0e1d35]/95 border-amber-400/60 text-white ring-1 ring-amber-400/35'
                : 'bg-[#0e1d35]/80 border-white/15 text-slate-400 hover:bg-[#162a4b]'
            }`}
          >
            <div className="flex items-center gap-0.5">
              <span className={`w-1.5 h-1.5 rounded-full ${showTrafficLayer ? 'bg-emerald-400' : 'bg-slate-600'}`} />
              <span className={`w-1.5 h-1.5 rounded-full ${showTrafficLayer ? 'bg-yellow-400' : 'bg-slate-600'}`} />
              <span className={`w-1.5 h-1.5 rounded-full ${showTrafficLayer ? 'bg-red-500' : 'bg-slate-600'}`} />
            </div>
            <span>Trafik</span>
          </button>
        )}

        <button
          type="button"
          onClick={onCycleMapStyle}
          title={`Harita Katmanı: ${mapStyleLabel} (Değiştirmek için tıkla)`}
          className={`${isNavigating ? 'w-10 sm:w-11 py-1 rounded-xl leading-none' : 'w-12 py-1.5 rounded-2xl'} border border-white/15 bg-[#0e1d35]/90 text-slate-100 hover:bg-[#162a4b] shadow-xl backdrop-blur-xl flex flex-col items-center justify-center gap-0.5 text-[8.5px] font-extrabold transition`}
        >
          <Layers className="w-3.5 h-3.5 text-sky-300" />
          <span>{mapStyleLabel}</span>
        </button>

        <button
          type="button"
          onClick={onLocateUser}
          title="Konumumu Bul (GPS)"
          className={`relative ${isNavigating ? 'w-10 sm:w-11 py-1 rounded-xl leading-none' : 'w-12 py-1.5 rounded-2xl'} border border-white/15 bg-[#0e1d35]/90 text-emerald-400 hover:bg-[#162a4b] shadow-xl backdrop-blur-xl flex flex-col items-center justify-center gap-0.5 text-[8.5px] font-extrabold transition`}
        >
          {(isRealGpsTracking || liveGpsPos) && (
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400 ring-1 ring-[#0e1d35]" />
          )}
          <LocateFixed className="w-3.5 h-3.5" />
          <span className="text-slate-200">Konum</span>
        </button>

        <button
          type="button"
          onClick={handleFitRoute}
          title="Rotayı Ekrana Sığdır"
          className={`${isNavigating ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-10 h-10'} self-end rounded-xl border border-white/15 bg-[#0e1d35]/90 text-slate-200 hover:bg-[#162a4b] shadow-lg backdrop-blur-xl flex items-center justify-center transition`}
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {isNavigating && (
          <button
            type="button"
            onClick={onToggleAutoFollow}
            title={autoFollow ? 'Kamera Aracı Takip Ediyor' : 'Kamerayı Araca Kilitle'}
            className={`w-8 h-8 sm:w-9 sm:h-9 self-end rounded-xl border shadow-lg backdrop-blur-xl flex items-center justify-center transition ${
              autoFollow
                ? 'bg-emerald-500/90 border-emerald-300 text-slate-950'
                : 'bg-[#0e1d35]/90 border-white/15 text-slate-300'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
