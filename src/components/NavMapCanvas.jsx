import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Maximize2, LocateFixed, X, Layers, Navigation2, Compass } from 'lucide-react';

// ============================================================================
// TAM EKRAN GERÇEK NAVİGASYON HARİTASI (iOS/SAFARI UYUMLU · 3 KATMAN · 3D TAKİP)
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
  itinerary,
  hybridMapLegs = null,
  alternativeRoutes = [],
  selectedAltId = 'route_fast',
  onSelectAlternative,
  telemetry,
  isNavigating,
  vehicleType = 'car',
  activeModeId = 'car_highway',
  darkMode = true,
  mapStyle = 'street', // 'street' | 'dark' | 'satellite'
  onCycleMapStyle,
  pickMode = null, // 'from' | 'to' | null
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
  const mapRef = useRef(null);
  const baseLayerGroupRef = useRef(null);
  const altLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const liveLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const prevNavigatingRef = useRef(false);
  const smoothHeadingRef = useRef(0);

  const [cameraMode, setCameraMode] = useState('north2d'); // 'north2d' | 'chase3d'
  const [smoothHeadingDeg, setSmoothHeadingDeg] = useState(0);

  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;
  const onPickRef = useRef(onPickCoordOnMap);
  onPickRef.current = onPickCoordOnMap;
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

    // 1. Seçili olmayan alternatif yolları tıklanabilir ikincil çizgiler olarak çiz
    if (!isNavigating && activeModeId === 'car_highway' && Array.isArray(alternativeRoutes)) {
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
      Array.isArray(itinerary?.polyline) && itinerary.polyline.length >= 2
        ? itinerary.polyline
        : [
            [fromPoint.lat, fromPoint.lng],
            [toPoint.lat, toPoint.lng]
          ];

    // 2. Planlama modunda ana seçili rota çizgisi (Hibrit çok etaplı veya standart tek çizgi)
    if (!isNavigating) {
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
          paddingTopLeft: isDesktop ? [430, 50] : [36, 50],
          paddingBottomRight: isDesktop ? [50, 50] : [36, 220],
          maxZoom: 14
        });
      } catch {
        map.setView([fromPoint.lat, fromPoint.lng], 10);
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
    hybridMapLegs,
    alternativeRoutes,
    selectedAltId,
    isNavigating,
    activeModeId
  ]);

  // Canlı Navigasyon Başladığında Gerçek Sokak/Otoyol Zoom Seviyesine Yaklaş!
  useEffect(() => {
    if (!leafletReady || !mapRef.current) return;
    if (isNavigating && !prevNavigatingRef.current) {
      const rawPos = telemetry?.position;
      const lat = Array.isArray(rawPos) ? rawPos[0] : fromPoint.lat;
      const lng = Array.isArray(rawPos) ? rawPos[1] : fromPoint.lng;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        mapRef.current.setView([lat, lng], 14, { animate: true });
      }
    }
    prevNavigatingRef.current = isNavigating;
  }, [leafletReady, isNavigating, fromPoint.lat, fromPoint.lng]);

  // Canlı Navigasyon Katmanı (Geçilen Turuncu İz + Kalan Mavi Rota + Dönen Yön Oku + Canlı Maliyet Balonu)
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !liveLayerRef.current || !window.L) return;
    const L = window.L;
    const map = mapRef.current;
    const lGroup = liveLayerRef.current;
    lGroup.clearLayers();

    if (liveGpsPos && Number.isFinite(liveGpsPos.lat) && Number.isFinite(liveGpsPos.lng)) {
      L.circle([liveGpsPos.lat, liveGpsPos.lng], {
        radius: Math.min(200, Math.max(20, liveGpsPos.accuracy || 35)),
        color: '#0284c7',
        fillColor: '#38bdf8',
        fillOpacity: 0.2,
        weight: 1.5
      }).addTo(lGroup);
      if (!isNavigating || !isRealGpsTracking) {
        L.circleMarker([liveGpsPos.lat, liveGpsPos.lng], {
          radius: 6,
          color: '#ffffff',
          weight: 2.5,
          fillColor: '#0284c7',
          fillOpacity: 1
        }).addTo(lGroup);
      }
    }

    if (!isNavigating || !telemetry) return;

    // Kalan rota (Şablon: parlayan neon zümrüt yeşili karayolu şeridi!)
    if (Array.isArray(telemetry.remainingPolyline) && telemetry.remainingPolyline.length >= 2) {
      L.polyline(telemetry.remainingPolyline, {
        color: '#22c55e',
        weight: 14,
        opacity: 0.24
      }).addTo(lGroup);
      L.polyline(telemetry.remainingPolyline, {
        color: '#064e3b',
        weight: 9,
        opacity: 0.65
      }).addTo(lGroup);
      L.polyline(telemetry.remainingPolyline, {
        color: '#4ade80',
        weight: 5.5,
        opacity: 0.98
      }).addTo(lGroup);
    }

    // Kat edilen rota izi (sıcak kehribar izi)
    const passed = telemetry.passedPolyline || telemetry.traveledPolyline;
    if (Array.isArray(passed) && passed.length >= 2) {
      L.polyline(passed, {
        color: '#f59e0b',
        weight: 6.5,
        opacity: 0.92
      }).addTo(lGroup);
    }

    const rawPos = telemetry.position;
    let curLat = Array.isArray(rawPos) ? rawPos[0] : rawPos?.lat;
    let curLng = Array.isArray(rawPos) ? rawPos[1] : rawPos?.lng;

    // Canlı GPS açıkken araç rotadan >45m açıktaysa gerçek uydu koordinatında aksın,
    // rota üzerindeyse (<=45m) yol şeridine pürüzsüz otursun!
    if (isRealGpsTracking && liveGpsPos && Number.isFinite(liveGpsPos.lat) && Number.isFinite(liveGpsPos.lng)) {
      if (!Number.isFinite(curLat) || !Number.isFinite(curLng)) {
        curLat = liveGpsPos.lat;
        curLng = liveGpsPos.lng;
      } else {
        const dLatM = (liveGpsPos.lat - curLat) * 111320;
        const dLngM =
          (liveGpsPos.lng - curLng) * 111320 * Math.max(0.2, Math.cos((curLat * Math.PI) / 180));
        const gapMeters = Math.hypot(dLatM, dLngM);
        if (gapMeters > 45) {
          curLat = liveGpsPos.lat;
          curLng = liveGpsPos.lng;
        }
      }
    }

    // İlerideki noktaya göre yön açısı (gerçek navigasyon yön oku!)
    let headingDeg = Number.isFinite(liveGpsPos?.heading) ? liveGpsPos.heading : smoothHeadingRef.current;
    if (!Number.isFinite(liveGpsPos?.heading) && Array.isArray(telemetry.remainingPolyline) && telemetry.remainingPolyline.length >= 2) {
      // 3-4 nokta ilerisine bakarak yumuşak yol açısı al
      const lookIdx = Math.min(telemetry.remainingPolyline.length - 1, 3);
      const nextPt = telemetry.remainingPolyline[lookIdx] || telemetry.remainingPolyline[1];
      if (Number.isFinite(curLat) && Number.isFinite(curLng) && nextPt) {
        headingDeg = computeBearingDeg(curLat, curLng, nextPt[0], nextPt[1]);
      }
    }

    const nextSmoothHeading = smoothAngleDeg(smoothHeadingRef.current, headingDeg, 0.3);
    smoothHeadingRef.current = nextSmoothHeading;
    const isChase3d = isNavigating && cameraMode === 'chase3d';
    if (isChase3d) {
      setSmoothHeadingDeg(nextSmoothHeading);
    }

    const shownCash =
      displayLiveCashTotal !== null && Number.isFinite(Number(displayLiveCashTotal))
        ? Number(displayLiveCashTotal)
        : Number(telemetry.liveCashTotal) || 0;
    const shownKm =
      displayDrivenKm !== null && Number.isFinite(Number(displayDrivenKm))
        ? Number(displayDrivenKm)
        : Number(telemetry.currentKm) || 0;

    const liveCostStr = `${Math.round(shownCash).toLocaleString('tr-TR')} ₺`;
    const liveKmStr = `${shownKm.toFixed(1).replace('.', ',')} km`;

    // Şablon: Parlayan altın sarısı 3D navigasyon oku + yanında cam maliyet·km etiketi!
    // 3D Takip modunda harita (-heading) döndüğü için işaretçi (+heading) karşı-döndürülür.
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

    const vehicleIcon = isChase3d
      ? L.divIcon({
          className: 'yp-live-vehicle',
          html: `
            <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-62%) rotate(${Math.round(nextSmoothHeading)}deg);pointer-events:none;">
              <div style="background:rgba(12,25,44,0.92);color:#4ade80;border:1.5px solid rgba(74,222,128,0.85);border-radius:9999px;padding:3px 11px;font-size:11px;font-weight:900;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.55);margin-bottom:6px;font-variant-numeric:tabular-nums;">
                ${liveCostStr} · ${liveKmStr}
              </div>
              <div style="width:52px;height:52px;border-radius:9999px;background:radial-gradient(circle, rgba(250,204,21,0.28) 0%, rgba(250,204,21,0) 70%);display:flex;align-items:center;justify-content:center;">
                ${goldenArrowSvg}
              </div>
            </div>
          `,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        })
      : L.divIcon({
          className: 'yp-live-vehicle',
          html: `
            <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-68%);pointer-events:none;">
              <div style="background:rgba(12,25,44,0.92);color:#4ade80;border:1.5px solid rgba(74,222,128,0.85);border-radius:9999px;padding:3px 11px;font-size:11px;font-weight:900;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.55);margin-bottom:4px;font-variant-numeric:tabular-nums;">
                ${liveCostStr} · ${liveKmStr}
              </div>
              <div style="width:50px;height:50px;border-radius:9999px;background:radial-gradient(circle, rgba(250,204,21,0.28) 0%, rgba(250,204,21,0) 70%);display:flex;align-items:center;justify-content:center;transform:rotate(${Math.round(headingDeg)}deg);">
                ${goldenArrowSvg}
              </div>
            </div>
          `,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        });

    if (Number.isFinite(curLat) && Number.isFinite(curLng)) {
      L.marker([curLat, curLng], { icon: vehicleIcon, zIndexOffset: 1000 }).addTo(lGroup);
      if (isChase3d) {
        // Aracın arkasından ileriye bakan Google Maps takip görünümü (odağı ~170m ileriye al)
        const ahead = offsetCoordAhead(curLat, curLng, nextSmoothHeading, 170);
        const curZoom = map.getZoom();
        if (curZoom < 15) {
          map.setView(ahead, 16, { animate: true, duration: 0.35 });
        } else {
          map.panTo(ahead, { animate: true, duration: 0.25 });
        }
      } else if (autoFollow) {
        map.panTo([curLat, curLng], { animate: true, duration: 0.35 });
      }
    }
  }, [
    leafletReady,
    isNavigating,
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
      if (next === 'chase3d') {
        if (!autoFollow && onToggleAutoFollow) onToggleAutoFollow();
        const rawPos = telemetry?.position;
        const curLat = Array.isArray(rawPos) ? rawPos[0] : rawPos?.lat;
        const curLng = Array.isArray(rawPos) ? rawPos[1] : rawPos?.lng;
        if (mapRef.current && Number.isFinite(curLat) && Number.isFinite(curLng)) {
          const ahead = offsetCoordAhead(curLat, curLng, smoothHeadingRef.current, 170);
          setSmoothHeadingDeg(smoothHeadingRef.current);
          mapRef.current.setView(ahead, 16, { animate: true, duration: 0.45 });
        }
      } else if (mapRef.current) {
        setSmoothHeadingDeg(0);
        const rawPos = telemetry?.position;
        const curLat = Array.isArray(rawPos) ? rawPos[0] : rawPos?.lat;
        const curLng = Array.isArray(rawPos) ? rawPos[1] : rawPos?.lng;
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
        style={
          isChase3d
            ? {
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                transformOrigin: '50% 56%',
                transform: `rotate(${(-smoothHeadingDeg).toFixed(1)}deg) scale(1.42)`,
                transition: 'transform 260ms linear'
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

      {/* Sağ Alt Harita Kontrol Düğmeleri (Şablon: Cam 3D / Katman / Konum + Sığdır & Kilitle) */}
      <div
        className={`fixed right-3 ${
          isNavigating
            ? isRealGpsTracking
              ? 'bottom-32 sm:bottom-28 z-[960]'
              : 'bottom-56 sm:bottom-44 z-[960]'
            : 'bottom-24 sm:bottom-28 z-[800]'
        } flex flex-col items-end gap-2`}
      >
        {isNavigating && (
          <button
            type="button"
            onClick={handleToggleCameraMode}
            title={
              isChase3d
                ? 'Kuşbakışı (Kuzey Yukarı) Görünüme Geç'
                : 'Aracı Arkadan Takip Et (Google Maps 3D Sürüş Görünümü)'
            }
            className={`w-12 py-1.5 rounded-2xl border shadow-xl backdrop-blur-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-extrabold transition ${
              isChase3d
                ? 'bg-sky-600/90 border-sky-300/70 text-white ring-2 ring-sky-400/40'
                : 'bg-[#0e1d35]/90 border-white/15 text-slate-100 hover:bg-[#162a4b]'
            }`}
          >
            {isChase3d ? (
              <>
                <Compass className="w-4 h-4 text-white" />
                <span>3D</span>
              </>
            ) : (
              <>
                <Navigation2 className="w-4 h-4 text-sky-300" />
                <span>3D</span>
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onCycleMapStyle}
          title={`Harita Katmanı: ${mapStyleLabel} (Değiştirmek için tıkla)`}
          className="w-12 py-1.5 rounded-2xl border border-white/15 bg-[#0e1d35]/90 text-slate-100 hover:bg-[#162a4b] shadow-xl backdrop-blur-xl flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold transition"
        >
          <Layers className="w-4 h-4 text-sky-300" />
          <span>{mapStyleLabel}</span>
        </button>

        <button
          type="button"
          onClick={onLocateUser}
          title="Konumumu Bul (GPS)"
          className="relative w-12 py-1.5 rounded-2xl border border-white/15 bg-[#0e1d35]/90 text-emerald-400 hover:bg-[#162a4b] shadow-xl backdrop-blur-xl flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold transition"
        >
          {(isRealGpsTracking || liveGpsPos) && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#0e1d35]" />
          )}
          <LocateFixed className="w-4 h-4" />
          <span className="text-slate-200">Konum</span>
        </button>

        <button
          type="button"
          onClick={handleFitRoute}
          title="Rotayı Ekrana Sığdır"
          className="w-10 h-10 self-end rounded-xl border border-white/15 bg-[#0e1d35]/90 text-slate-200 hover:bg-[#162a4b] shadow-lg backdrop-blur-xl flex items-center justify-center transition"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        {isNavigating && (
          <button
            type="button"
            onClick={onToggleAutoFollow}
            title={autoFollow ? 'Kamera Aracı Takip Ediyor' : 'Kamerayı Araca Kilitle'}
            className={`w-10 h-10 self-end rounded-xl border shadow-lg backdrop-blur-xl flex items-center justify-center transition ${
              autoFollow
                ? 'bg-emerald-500/90 border-emerald-300 text-slate-950'
                : 'bg-[#0e1d35]/90 border-white/15 text-slate-300'
            }`}
          >
            <Crosshair className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
