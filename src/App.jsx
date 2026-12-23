import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Car,
  Fuel,
  MapPin,
  Navigation,
  Users,
  RefreshCw,
  ArrowLeftRight,
  ArrowRight,
  ArrowLeft,
  Bus,
  Train,
  ParkingSquare,
  Receipt,
  Sparkles,
  CheckCircle2,
  Share2,
  Copy,
  Check,
  Search,
  Clock,
  TrendingDown,
  ShieldCheck,
  Sun,
  Moon,
  SlidersHorizontal,
  Bookmark,
  Trash2,
  BatteryCharging,
  List,
  LayoutGrid,
  Filter,
  MoonStar,
  Luggage,
  GraduationCap,
  Baby,
  ExternalLink,
  Download,
  Upload,
  Link2,
  Leaf,
  AlertCircle,
  Tag,
  Disc,
  Calculator,
  Radio,
  Zap,
  Compass,
  Truck,
  Weight,
  Film
} from 'lucide-react';
import {
  DEFAULT_FUEL_PRICES,
  PROVINCE_FUEL_OVERRIDES,
  DEFAULT_TOLL_GATES_GEO_DB,
  DEFAULT_PARKING_ZONES,
  DEFAULT_CITY_TRANSIT,
  TURKEY_PROVINCES,
  CITY_DISTRICTS_DB,
  VEHICLE_DATABASE,
  VEHICLE_BRAND_CATEGORIES,
  TIRE_CATALOG
} from './data/turkeyData';
import LocationAutocomplete from './components/LocationAutocomplete';
import LiveNavigationView from './components/LiveNavigationView';
import RouteAnimationStudio from './components/RouteAnimationStudio';
import { buildMultimodalItinerary } from './utils/navigationEngine';

// ============================================================================
// 1. YARDIMCI HESAPLAMA FONKSİYONLARI (CANLI TARİFELERLE ÇALIŞIR)
// ============================================================================
function computeParkingCost(zonesList, zoneId, hours, customHourly, isNight) {
  const hrs = Math.max(0, Number(hours) || 0);
  if (hrs === 0) return 0;

  let baseCost = 0;
  if (customHourly !== '' && !isNaN(Number(customHourly)) && Number(customHourly) >= 0) {
    baseCost = Math.round(Number(customHourly) * hrs);
  } else {
    const zone = zonesList.find((z) => z.id === zoneId) || zonesList[0];
    const [h1, h2, h4, h8, h24] = zone.rates;
    const days = Math.floor(hrs / 24);
    const rem = hrs % 24;
    let remCost = 0;
    if (rem === 0) remCost = 0;
    else if (rem <= 1) remCost = h1;
    else if (rem <= 2) remCost = h2;
    else if (rem <= 4) remCost = h4;
    else if (rem <= 8) remCost = h8;
    else remCost = h24;
    baseCost = days * h24 + remCost;
  }

  return isNight ? Math.round(baseCost * 0.65) : baseCost;
}

function getDistrictsForProvince(cityName) {
  const entry = CITY_DISTRICTS_DB[cityName];
  if (entry) return Object.keys(entry);
  return ['Merkez', 'Cumhuriyet / Çarşı Bölgesi', 'Otogar / İstasyon Çevresi'];
}

function getNeighborhoodsForDistrict(cityName, districtName) {
  const list = CITY_DISTRICTS_DB[cityName]?.[districtName];
  if (list && list.length > 0) return list.map((n) => n.name);
  return [`${districtName} Merkez Mah.`, `${districtName} Yeni Mah.`, `${districtName} İstasyon / Meydan`];
}

function resolvePointCoords(cityName, districtName, neighborhoodName, customCoord) {
  if (customCoord && typeof customCoord.lat === 'number' && typeof customCoord.lng === 'number') {
    return customCoord;
  }
  const nList = CITY_DISTRICTS_DB[cityName]?.[districtName];
  if (nList) {
    const found = nList.find((item) => item.name === neighborhoodName) || nList[0];
    if (found) return { lat: found.lat, lng: found.lng, urbanExitKm: found.urbanExitKm || 8.0 };
  }
  const prov = TURKEY_PROVINCES.find((p) => p.name === cityName) || TURKEY_PROVINCES[15];
  const offset = districtName.includes('Otogar') ? 0.025 : districtName.includes('Cumhuriyet') ? -0.015 : 0;
  return { lat: prov.lat + offset, lng: prov.lng + offset, urbanExitKm: 7.5 };
}

function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function detectTollsFromPolyline(tollGatesDb, polyline, axleClass) {
  if (!Array.isArray(polyline) || polyline.length < 2) return [];
  const detected = [];
  for (const gate of tollGatesDb) {
    let hit = false;
    for (let i = 0; i < polyline.length; i += 2) {
      const [lat, lng] = polyline[i];
      if (calculateHaversineKm(lat, lng, gate.lat, gate.lng) <= gate.radiusKm) {
        hit = true;
        break;
      }
    }
    if (hit) {
      detected.push({
        id: gate.id,
        name: gate.name,
        price: gate.prices[axleClass] ?? gate.prices[1]
      });
    }
  }
  return detected;
}

function getFallbackTollsForPair(tollGatesDb, fromCity, toCity, axleClass) {
  const pair = [fromCity, toCity].sort().join('-');
  const mapIds =
    pair === 'Bursa-İstanbul'
      ? ['osmangazi', 'o5_gebze_bursa']
      : pair === 'Ankara-İstanbul'
      ? ['o4_anadolu', 'bosphorus_15_temmuz']
      : pair === 'İstanbul-İzmir'
      ? ['osmangazi', 'o5_gebze_bursa', 'o5_bursa_izmir']
      : pair === 'Bursa-İzmir'
      ? ['o5_bursa_izmir']
      : pair === 'Çanakkale-İstanbul'
      ? ['canakkale_1915']
      : [];

  return mapIds
    .map((id) => tollGatesDb.find((g) => g.id === id))
    .filter(Boolean)
    .map((g) => ({
      id: g.id,
      name: g.name,
      price: g.prices[axleClass] ?? g.prices[1]
    }));
}

function getFerryCrossingForPair(fromCity, toCity, axleClass) {
  const pair = [fromCity, toCity].sort().join('-');
  if (pair === 'Bursa-İstanbul' || pair === 'İstanbul-Yalova') {
    const prices = { 1: 850, 2: 1460, 4: 2450, 6: 450 };
    return {
      name: 'Eskihisar–Topçular Arabalı Vapur (İDO/Negmar)',
      price: prices[axleClass] ?? prices[1],
      savedHighwayKm: 42,
      extraWaitMin: 35,
      viaCoord: [40.7685, 29.4292]
    };
  }
  if (pair === 'Çanakkale-İstanbul' || pair === 'Çanakkale-Tekirdağ') {
    const prices = { 1: 790, 2: 1090, 4: 1850, 6: 350 };
    return {
      name: 'Gelibolu–Lapseki / Eceabat Arabalı Vapur (GESTAŞ)',
      price: prices[axleClass] ?? prices[1],
      savedHighwayKm: 28,
      extraWaitMin: 40,
      viaCoord: [40.3652, 26.6845]
    };
  }
  return null;
}

function findNearestTransitHub(cityName, coord) {
  if (cityName === 'Bursa') {
    const hubs = [
      {
        name: 'BursaRay Ataevler / İhsaniye İstasyonu',
        lat: 40.2195,
        lng: 28.9665,
        lineCode: 'BursaRay M2 (Üniversite–Kestel)',
        feederBus: 'B/35, B/36, 97/G Terminal',
        prFee: 55
      },
      {
        name: 'BursaRay Özlüce / Yüzüncüyıl İstasyonu',
        lat: 40.2282,
        lng: 28.9112,
        lineCode: 'BursaRay M2',
        feederBus: 'B/33, 97/G',
        prFee: 55
      },
      {
        name: 'BursaRay Şehreküstü / Osmangazi İstasyonu',
        lat: 40.1865,
        lng: 29.0612,
        lineCode: 'BursaRay M1 & M2 + T1 Tramvay',
        feederBus: '9/M, 38, Terminal Aktarma',
        prFee: 65
      }
    ];
    let best = hubs[0];
    let minD = 999;
    hubs.forEach((h) => {
      const d = calculateHaversineKm(coord.lat, coord.lng, h.lat, h.lng);
      if (d < minD) {
        minD = d;
        best = h;
      }
    });
    return { ...best, driveKm: Math.max(0.8, Number((minD * 1.25).toFixed(1))) };
  }

  if (cityName === 'İstanbul') {
    const hubs = [
      {
        name: 'M2 Yenikapı / Taksim Metro & Marmaray Aktarma',
        lat: 41.0055,
        lng: 28.9518,
        lineCode: 'M2 Metro + Marmaray + T1 Tramvay',
        feederBus: 'İETT Metrobüs 34AS, Şehir Hatları',
        prFee: 110
      },
      {
        name: 'Kadıköy Ayrılık Çeşmesi (M4 + Marmaray)',
        lat: 40.9965,
        lng: 29.0315,
        lineCode: 'M4 Metro + Marmaray + Vapur',
        feederBus: 'İETT 16D, 19F, Kadıköy–Beşiktaş Vapur',
        prFee: 110
      }
    ];
    let best = hubs[0];
    let minD = 999;
    hubs.forEach((h) => {
      const d = calculateHaversineKm(coord.lat, coord.lng, h.lat, h.lng);
      if (d < minD) {
        minD = d;
        best = h;
      }
    });
    return { ...best, driveKm: Math.max(1.1, Number((minD * 1.25).toFixed(1))) };
  }

  const prov = TURKEY_PROVINCES.find((p) => p.name === cityName) || TURKEY_PROVINCES[5];
  return {
    name: `${cityName} Merkez Metro / Otogar Aktarma`,
    lat: prov.lat,
    lng: prov.lng,
    lineCode: `${cityName} Raylı Sistem / Ana Otobüs Hattı`,
    feederBus: 'Belediye Ekspres Hatları',
    prFee: 70,
    driveKm: 2.2
  };
}

function getCitySingleTicketPrice(cityName, liveTransitCities) {
  const liveCity = liveTransitCities?.[cityName];
  if (liveCity && typeof liveCity.singleTicket === 'number') {
    return liveCity.singleTicket;
  }
  if (cityName === 'Bursa') return 50.0;
  if (cityName === 'İstanbul') return 46.2;
  if (cityName === 'Ankara') return 40.0;
  if (cityName === 'İzmir') return 35.0;
  return 35.0;
}

function getIntercityCorridorData(fromCity, toCity, airKm) {
  const pair = [fromCity, toCity].sort().join('-');
  if (pair === 'Bursa-İstanbul') {
    return {
      bus: {
        price: 550,
        durationMin: 155,
        operators: 'Kamil Koç / Pamukkale / Nilüfer / BBBUS (Güncel Tarife)'
      },
      train: {
        available: true,
        price: 690,
        durationMin: 185,
        operators: 'Bursa–Bilecik Otobüs + TCDD YHT (Söğütlüçeşme/Halkalı)'
      },
      seabus: {
        available: true,
        price: 720,
        durationMin: 115,
        operators: 'BUDO (Mudanya ↔ Eminönü/Kabataş) + İDO'
      },
      flight: { available: false, price: 0, durationMin: 0, operators: '' }
    };
  }
  if (pair === 'Ankara-Eskişehir') {
    return {
      bus: { price: 420, durationMin: 195, operators: 'Kamil Koç / Metro / Buzlu' },
      train: { available: true, price: 480, durationMin: 85, operators: 'TCDD YHT Yüksek Hızlı Tren' },
      seabus: { available: false, price: 0, durationMin: 0, operators: '' },
      flight: { available: false, price: 0, durationMin: 0, operators: '' }
    };
  }
  if (pair === 'Ankara-İstanbul') {
    return {
      bus: { price: 890, durationMin: 340, operators: 'Kamil Koç / Pamukkale / Metro' },
      train: { available: true, price: 990, durationMin: 265, operators: 'TCDD YHT Ekspres / Ana Hat (Ekonomi 990 ₺)' },
      seabus: { available: false, price: 0, durationMin: 0, operators: '' },
      flight: { available: true, price: 2450, durationMin: 195, operators: 'THY / AJet / Pegasus (ESB ↔ IST/SAW)' }
    };
  }
  if (pair === 'İstanbul-İzmir') {
    return {
      bus: { price: 980, durationMin: 360, operators: 'Pamukkale / Kamil Koç / Metro' },
      train: { available: false, price: 0, durationMin: 0, operators: '' },
      seabus: { available: false, price: 0, durationMin: 0, operators: '' },
      flight: { available: true, price: 2390, durationMin: 190, operators: 'THY / Pegasus / SunExpress (ADB ↔ IST/SAW)' }
    };
  }

  const estBusPrice = Math.max(320, Math.round(airKm * 1.95));
  const hasFlight = airKm >= 290;
  const hasYht =
    ['Ankara', 'İstanbul', 'Eskişehir', 'Konya', 'Kocaeli', 'Sakarya', 'Bilecik', 'Sivas', 'Yozgat', 'Karaman'].includes(
      fromCity
    ) &&
    ['Ankara', 'İstanbul', 'Eskişehir', 'Konya', 'Kocaeli', 'Sakarya', 'Bilecik', 'Sivas', 'Yozgat', 'Karaman'].includes(
      toCity
    );

  return {
    bus: {
      price: estBusPrice,
      durationMin: Math.round(((airKm * 1.25) / 72) * 60 + 30),
      operators: 'Şehirler Arası Otobüs Firmaları (Obilet Güncel Ort.)'
    },
    train: {
      available: hasYht,
      price: Math.round(estBusPrice * 1.18),
      durationMin: Math.round(((airKm * 1.15) / 135) * 60 + 25),
      operators: 'TCDD YHT Yüksek Hızlı Tren'
    },
    seabus: { available: false, price: 0, durationMin: 0, operators: '' },
    flight: {
      available: hasFlight,
      price: Math.max(2150, Math.round(2100 + airKm * 1.35)),
      durationMin: 205,
      operators: 'THY / AJet / Pegasus İç Hatlar'
    }
  };
}

function formatClockTime(isoString) {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch {
    return '—';
  }
}

function formatShortDate(isoString) {
  if (!isoString) return new Date().toLocaleDateString('tr-TR');
  try {
    return new Date(isoString).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  } catch {
    return new Date().toLocaleDateString('tr-TR');
  }
}

// ============================================================================
// 2. İNTERAKTİF ÇOK KATMANLI KARAYOLU & TOPLU TAŞIMA HARİTASI
// ============================================================================
function InteractiveRouteMap({
  fromCoord,
  toCoord,
  fromLabel,
  toLabel,
  routePolyline,
  hubCoord,
  hubLabel,
  ferryCoord,
  showAllOverlays,
  activeModeId,
  darkMode
}) {
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);
  const [leafletReady, setLeafletReady] = useState(
    typeof window !== 'undefined' && Boolean(window.L)
  );
  const [tileFailed, setTileFailed] = useState(false);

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
      script.onerror = () => setTileFailed(true);
      document.body.appendChild(script);
    }
  }, []);

  useEffect(() => {
    if (!leafletReady || !containerRef.current || !window.L) return;
    const L = window.L;

    if (!mapInstanceRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: true,
        attributionControl: false
      }).setView([fromCoord.lat, fromCoord.lng], 9);

      const tileLayer = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: 18 }
      );
      tileLayer.on('tileerror', () => setTileFailed(true));
      tileLayer.addTo(map);

      layerGroupRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
      setTimeout(() => map.invalidateSize(), 120);
    }

    const map = mapInstanceRef.current;
    map.invalidateSize();
    const group = layerGroupRef.current;
    group.clearLayers();

    const makePin = (letter, bg) =>
      L.divIcon({
        className: 'custom-yp-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:#fff;font-weight:900;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.45);">${letter}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

    const startLL = [fromCoord.lat, fromCoord.lng];
    const endLL = [toCoord.lat, toCoord.lng];

    L.marker(startLL, { icon: makePin('A', '#10b981') })
      .bindPopup(`<b>Kalkış:</b> ${fromLabel}`)
      .addTo(group);
    L.marker(endLL, { icon: makePin('B', '#f43f5e') })
      .bindPopup(`<b>Varış:</b> ${toLabel}`)
      .addTo(group);

    const boundsPoints = [startLL, endLL];

    const mainCoords =
      Array.isArray(routePolyline) && routePolyline.length >= 2 ? routePolyline : [startLL, endLL];
    const isCarFocused = activeModeId === 'car_highway' || activeModeId === 'pure_taxi';
    L.polyline(mainCoords, {
      color: '#10b981',
      weight: isCarFocused ? 5 : 3.5,
      opacity: isCarFocused || showAllOverlays ? 0.92 : 0.45
    }).addTo(group);
    mainCoords.forEach((pt, idx) => {
      if (idx % 12 === 0) boundsPoints.push(pt);
    });

    if (ferryCoord && (showAllOverlays || activeModeId === 'car_ferry' || activeModeId === 'sea_bus')) {
      const ferryPath = [startLL, ferryCoord, endLL];
      L.polyline(ferryPath, {
        color: '#0ea5e9',
        weight: activeModeId === 'car_ferry' || activeModeId === 'sea_bus' ? 5 : 3,
        dashArray: '8, 8',
        opacity: 0.9
      }).addTo(group);
      L.marker(ferryCoord, { icon: makePin('F', '#0284c7') })
        .bindPopup('<b>Feribot / Deniz Geçişi</b>')
        .addTo(group);
      boundsPoints.push(ferryCoord);
    }

    if (hubCoord && (showAllOverlays || activeModeId === 'park_and_ride')) {
      const hubLL = [hubCoord.lat, hubCoord.lng];
      L.polyline([startLL, hubLL], {
        color: '#f59e0b',
        weight: 5,
        opacity: 0.95
      }).addTo(group);
      L.polyline([hubLL, endLL], {
        color: '#38bdf8',
        weight: 4,
        dashArray: '6, 8',
        opacity: 0.92
      }).addTo(group);
      L.marker(hubLL, { icon: makePin('M', '#0284c7') })
        .bindPopup(`<b>P+R Metro İstasyonu:</b> ${hubLabel || 'Aktarma'}`)
        .addTo(group);
      boundsPoints.push(hubLL);
    }

    if (activeModeId === 'intercity_flight') {
      L.polyline([startLL, endLL], {
        color: '#38bdf8',
        weight: 4,
        dashArray: '12, 10',
        opacity: 0.95
      }).addTo(group);
    }

    try {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [34, 34] });
    } catch {
      map.setView(startLL, 8);
    }
  }, [
    leafletReady,
    fromCoord,
    toCoord,
    fromLabel,
    toLabel,
    routePolyline,
    hubCoord,
    hubLabel,
    ferryCoord,
    showAllOverlays,
    activeModeId,
    darkMode
  ]);

  const svgProjection = useMemo(() => {
    const rawPts =
      Array.isArray(routePolyline) && routePolyline.length >= 2
        ? routePolyline
        : [
            [fromCoord.lat, fromCoord.lng],
            [toCoord.lat, toCoord.lng]
          ];
    const allPts = [...rawPts, [fromCoord.lat, fromCoord.lng], [toCoord.lat, toCoord.lng]];
    if (hubCoord) allPts.push([hubCoord.lat, hubCoord.lng]);
    if (ferryCoord) allPts.push(ferryCoord);

    const lats = allPts.map((p) => p[0]);
    const lngs = allPts.map((p) => p[1]);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(0.015, maxLat - minLat);
    const spanLng = Math.max(0.015, maxLng - minLng);

    const toXY = ([lat, lng]) => {
      const x = 65 + ((lng - minLng) / spanLng) * 470;
      const y = 215 - ((lat - minLat) / spanLat) * 165;
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    };

    const polyPoints = rawPts
      .filter(
        (_, idx) =>
          idx === 0 ||
          idx === rawPts.length - 1 ||
          idx % Math.max(1, Math.floor(rawPts.length / 90)) === 0
      )
      .map((p) => toXY(p).join(','))
      .join(' ');

    return {
      a: toXY([fromCoord.lat, fromCoord.lng]),
      b: toXY([toCoord.lat, toCoord.lng]),
      hub: hubCoord ? toXY([hubCoord.lat, hubCoord.lng]) : null,
      ferry: ferryCoord ? toXY(ferryCoord) : null,
      polyPoints
    };
  }, [fromCoord, toCoord, routePolyline, hubCoord, ferryCoord]);

  return (
    <div className="relative w-full h-64 sm:h-80 rounded-2xl overflow-hidden border border-slate-700/70 bg-slate-900">
      <svg
        viewBox="0 0 600 260"
        className={`w-full h-full block ${leafletReady && !tileFailed ? 'opacity-35' : 'opacity-100'}`}
      >
        <rect width="600" height="260" fill="#090f1d" />
        <polyline
          fill="none"
          stroke="#10b981"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={svgProjection.polyPoints}
        />
        {svgProjection.ferry && (
          <>
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeDasharray="7 6"
              points={`${svgProjection.a[0]},${svgProjection.a[1]} ${svgProjection.ferry[0]},${svgProjection.ferry[1]} ${svgProjection.b[0]},${svgProjection.b[1]}`}
            />
            <circle cx={svgProjection.ferry[0]} cy={svgProjection.ferry[1]} r="9" fill="#0284c7" stroke="#fff" strokeWidth="2" />
            <text x={svgProjection.ferry[0]} y={svgProjection.ferry[1] + 3.5} textAnchor="middle" fill="#fff" fontSize="9" fontWeight="bold">F</text>
          </>
        )}
        {svgProjection.hub && (
          <>
            <line x1={svgProjection.a[0]} y1={svgProjection.a[1]} x2={svgProjection.hub[0]} y2={svgProjection.hub[1]} stroke="#f59e0b" strokeWidth="4" />
            <line x1={svgProjection.hub[0]} y1={svgProjection.hub[1]} x2={svgProjection.b[0]} y2={svgProjection.b[1]} stroke="#38bdf8" strokeWidth="3.5" strokeDasharray="6 6" />
            <circle cx={svgProjection.hub[0]} cy={svgProjection.hub[1]} r="10" fill="#0284c7" stroke="#fff" strokeWidth="2" />
            <text x={svgProjection.hub[0]} y={svgProjection.hub[1] + 3.5} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">M</text>
          </>
        )}
        <circle cx={svgProjection.a[0]} cy={svgProjection.a[1]} r="12" fill="#10b981" stroke="#fff" strokeWidth="2.5" />
        <text x={svgProjection.a[0]} y={svgProjection.a[1] + 4} textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">A</text>
        <text x={svgProjection.a[0]} y={svgProjection.a[1] + 24} textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="bold">
          {fromLabel.split('/')[0].trim()}
        </text>
        <circle cx={svgProjection.b[0]} cy={svgProjection.b[1]} r="12" fill="#f43f5e" stroke="#fff" strokeWidth="2.5" />
        <text x={svgProjection.b[0]} y={svgProjection.b[1] + 4} textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">B</text>
        <text x={svgProjection.b[0]} y={svgProjection.b[1] + 24} textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="bold">
          {toLabel.split('/')[0].trim()}
        </text>
      </svg>

      <div
        ref={containerRef}
        className={`absolute inset-0 w-full h-full z-10 ${darkMode ? 'dark-map-tiles' : ''} ${tileFailed ? 'hidden' : 'block'}`}
      />

      <div className="absolute bottom-2.5 left-2.5 z-20 flex flex-wrap gap-2 text-[10px] font-bold bg-slate-950/85 text-slate-200 px-2.5 py-1.5 rounded-xl border border-slate-800 backdrop-blur-sm">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Otoyol
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" /> Feribot / Raylı
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> P+R Sürüş
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// 3. ANA UYGULAMA — YOL PARASI (7 ADIMLI MULTİMODAL SİHİRBAZ + ANLIK FİYATLAR)
// ============================================================================
const WIZARD_STEPS = [
  { id: 1, title: 'Nereden?', shortTitle: '1. Nereden' },
  { id: 2, title: 'Nereye?', shortTitle: '2. Nereye' },
  { id: 3, title: 'Yolculuk', shortTitle: '3. Ayarlar' },
  { id: 4, title: 'Aracın', shortTitle: '4. Araç' },
  { id: 5, title: 'Modlar', shortTitle: '5. Modlar' },
  { id: 6, title: 'Kıyasla', shortTitle: '6. Kıyas' },
  { id: 7, title: 'Fiş & Harita', shortTitle: '7. Sonuç' }
];

const MODE_DEFINITIONS = [
  {
    id: 'car_highway',
    label: 'Kendi Aracımla (Otoyol & Köprü)',
    group: 'car',
    desc: 'Kapıdan kapıya en hızlı otoyol ve köprü güzergâhı + varış otoparkı'
  },
  {
    id: 'car_ferry',
    label: 'Kendi Aracımla (Feribot Alternatifi)',
    group: 'car',
    desc: 'Osmangazi/Çanakkale yerine arabalı vapur geçişli alternatif rota'
  },
  {
    id: 'park_and_ride',
    label: 'Park Et & Devam Et (Araba + Metro/Otobüs)',
    group: 'hybrid',
    desc: 'Evden en yakın metro istasyonuna arabayla git, P+R park et ve raylı sistemle devam et'
  },
  {
    id: 'public_transit',
    label: 'Tam Toplu Taşıma (Metro + Otobüs/Tramvay)',
    group: 'transit',
    desc: 'Şehir içi raylı sistem + şehirler arası otobüs kombine en ekonomik seçenek'
  },
  {
    id: 'intercity_train',
    label: 'TCDD YHT Hızlı Tren + Metro',
    group: 'transit',
    desc: 'Yüksek Hızlı Tren koridoru + şehir içi metro/tramvay aktarmaları'
  },
  {
    id: 'sea_bus',
    label: 'Deniz Otobüsü (BUDO / İDO) + Tramvay',
    group: 'transit',
    desc: 'Mudanya/Yalova deniz otobüsü hattı + şehir içi raylı aktarmalar'
  },
  {
    id: 'intercity_flight',
    label: 'Uçak + Havalimanı Transferi',
    group: 'transit',
    desc: 'Uçak bileti + Havaist/Havaş ve metro bağlantısı'
  },
  {
    id: 'hybrid_bus_taxi',
    label: 'Hibrit (Otobüs + Son Kilometre Taksi)',
    group: 'hybrid',
    desc: 'Şehirler arası otobüs + otogardan varış mahallesine konforlu taksi'
  },
  {
    id: 'pure_taxi',
    label: 'Kapıdan Kapıya Ticari Taksi',
    group: 'car',
    desc: 'Taksimetre açılış + km ücreti + köprü/otoyol geçişleri (referans tavan)'
  }
];

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [activeNavTab, setActiveNavTab] = useState('wizard'); // "wizard" | "prices"
  const [pricesSubTab, setPricesSubTab] = useState('fuel'); // "fuel" | "tolls_parking" | "transit" | "vehicle_tire"
  const [step, setStep] = useState(1);

  // ADIM 1 & 2: Nereden & Nereye
  const [fromCity, setFromCity] = useState('Bursa');
  const [fromDistrict, setFromDistrict] = useState('Nilüfer');
  const [fromNeighborhood, setFromNeighborhood] = useState('Ataevler Mah.');
  const [fromCustomSearch, setFromCustomSearch] = useState('');
  const [fromCustomCoord, setFromCustomCoord] = useState(null);
  const [fromSearchLoading, setFromSearchLoading] = useState(false);

  const [toCity, setToCity] = useState('İstanbul');
  const [toDistrict, setToDistrict] = useState('Beyoğlu');
  const [toNeighborhood, setToNeighborhood] = useState('İstiklal Cad. / Şehit Muhtar Mah.');
  const [toCustomSearch, setToCustomSearch] = useState('');
  const [toCustomCoord, setToCustomCoord] = useState(null);
  const [toSearchLoading, setToSearchLoading] = useState(false);

  // ADIM 3: Yolculuk Ayarları
  const [adultCount, setAdultCount] = useState(1);
  const [childCount, setChildCount] = useState(0);
  const [discountedCount, setDiscountedCount] = useState(0);
  const [extraLuggageCount, setExtraLuggageCount] = useState(0);
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [trafficLevel, setTrafficLevel] = useState('normal');
  const [destParkingZoneId, setDestParkingZoneId] = useState('ispark_1');
  const [destParkingHours, setDestParkingHours] = useState(4);
  const [originPrHours, setOriginPrHours] = useState(6);
  const [isNightParking, setIsNightParking] = useState(false);
  const [customHourlyParking, setCustomHourlyParking] = useState('');

  // ADIM 4: Araç & Pompa Fiyatları (CANLI SENKRONİZE)
  const [vehicleSearch, setVehicleSearch] = useState('');
  const [brand, setBrand] = useState('Fiat');
  const [model, setModel] = useState('Egea Sedan');
  const [yearGroup, setYearGroup] = useState('2020–2026 (Makyajlı)');
  const [engineId, setEngineId] = useState('egea_13_mjet');
  const [drivingStyle, setDrivingStyle] = useState('normal');
  const [axleClassOverride, setAxleClassOverride] = useState(null);
  const [fuelPrices, setFuelPrices] = useState({ ...PROVINCE_FUEL_OVERRIDES['Bursa'] });
  const [destFuelPrices, setDestFuelPrices] = useState({ ...PROVINCE_FUEL_OVERRIDES['İstanbul'] });
  const [fuelManuallyEdited, setFuelManuallyEdited] = useState(false);
  const [customCityCons, setCustomCityCons] = useState('');
  const [customHighwayCons, setCustomHighwayCons] = useState('');
  const [evStartSoc, setEvStartSoc] = useState(85);
  const [tollOverrides, setTollOverrides] = useState({});

  // CANLI VERİ STATE'LERİ (BACKEND /api/prices/* TARAFINDAN ANLIK BESLENİR)
  const [liveTollGates, setLiveTollGates] = useState(DEFAULT_TOLL_GATES_GEO_DB);
  const [liveParkingZones, setLiveParkingZones] = useState(DEFAULT_PARKING_ZONES);
  const [liveCityTransit, setLiveCityTransit] = useState(DEFAULT_CITY_TRANSIT);
  const [liveEvData, setLiveEvData] = useState({
    elektrik_ac: DEFAULT_FUEL_PRICES.elektrik_ac,
    elektrik_dc: DEFAULT_FUEL_PRICES.elektrik_dc,
    operators: [],
    live: false,
    sourceName: 'Elektrikli Türkiye (Yükleniyor...)',
    sourceUrl: 'https://elektrikliturkiye.com/sarj-istasyonu-fiyatlari-karsilastirma/'
  });
  const [liveOriginFuel, setLiveOriginFuel] = useState(null);
  const [liveDestFuel, setLiveDestFuel] = useState(null);
  const [liveSyncMeta, setLiveSyncMeta] = useState({
    loading: false,
    fetchedAt: null,
    allLive: false,
    liveModules: [],
    error: '',
    sources: {
      fuel: { live: false, sourceName: 'Döviz.com / EPDK', sourceUrl: 'https://www.doviz.com/akaryakit-fiyatlari', liveDate: '' },
      ev: { live: false, sourceName: 'Elektrikli Türkiye', sourceUrl: 'https://elektrikliturkiye.com/sarj-istasyonu-fiyatlari-karsilastirma/' },
      tolls: { live: false, sourceName: 'KGM / HesapKurdu', sourceUrl: 'https://www.hesapkurdu.com/tasit-kredisi/h/kopru-gecis-ucretleri-hesaplama' },
      parking: { live: false, sourceName: 'İSPARK Canlı Endeks', sourceUrl: 'https://istpark.app/ispark-ucretleri/' },
      transit: { live: false, sourceName: 'İETT · BURULAŞ · EGO · ESHOT', liveCount: 0 }
    }
  });

  // FİYATLAR SEKMESİ: OTOPARK & TOPLU TAŞIMA OVERRIDE
  const [parkingOverrides, setParkingOverrides] = useState({});
  const [corridorPriceOverrides, setCorridorPriceOverrides] = useState({
    bus: '',
    train: '',
    seabus: '',
    flight: '',
    originCityTicket: '',
    destCityTicket: ''
  });

  // ARAÇ KATEGORİSİ, YÜK MİKTARI, PİYASA DEĞERİ & LASTİK (BİNEK + KAMYON/TIR + OTOBÜS)
  const [navInitialSubMode, setNavInitialSubMode] = useState('taximeter');
  const [vehicleCategoryFilter, setVehicleCategoryFilter] = useState('all'); // 'all' | 'car' | 'truck' | 'bus'
  const [cargoTons, setCargoTons] = useState(0);
  const [vehicleMarketPrice, setVehicleMarketPrice] = useState(1450000);
  const [annualDepreciationPct, setAnnualDepreciationPct] = useState(8);
  const [annualKmDriven, setAnnualKmDriven] = useState(18000);
  const [tireSize, setTireSize] = useState('205/55 R16');
  const [tireCount, setTireCount] = useState(4);
  const [tireUnitPrice, setTireUnitPrice] = useState(4150);
  const [tireLifeKm, setTireLifeKm] = useState(45000);
  const [periodicMaintenanceCost, setPeriodicMaintenanceCost] = useState(11500);
  const [maintenanceIntervalKm, setMaintenanceIntervalKm] = useState(15000);
  const [autoSyncOwnershipFromMarket, setAutoSyncOwnershipFromMarket] = useState(true);

  // EKONOMİK KATMAN
  const [ownershipCostPerKm, setOwnershipCostPerKm] = useState(3.8);
  const [hourlyValue, setHourlyValue] = useState(0);
  const [isRegularCommute, setIsRegularCommute] = useState(true);
  const [commuteDaysPerWeek, setCommuteDaysPerWeek] = useState(5);
  const [commuteWeeksPerYear, setCommuteWeeksPerYear] = useState(46);
  const [sortByGeneralized, setSortByGeneralized] = useState(true);

  // ADIM 5: Ulaşım Modları
  const [enabledModes, setEnabledModes] = useState({
    car_highway: true,
    car_ferry: true,
    park_and_ride: true,
    public_transit: true,
    intercity_train: true,
    sea_bus: true,
    intercity_flight: true,
    hybrid_bus_taxi: true,
    pure_taxi: true
  });
  const [nearbyStops, setNearbyStops] = useState([]);
  const [stopsLoading, setStopsLoading] = useState(false);

  // OSRM Canlı Karayolu & Adım Adım Yol Tarifi
  const [osrmData, setOsrmData] = useState({
    distanceKm: null,
    durationMin: null,
    polyline: [],
    steps: [],
    loading: false,
    isFallback: false
  });

  // ADIM 6 & 7
  const [modeCategoryFilter, setModeCategoryFilter] = useState('all');
  const [comparisonViewMode, setComparisonViewMode] = useState('list');
  const [showAllMapOverlays, setShowAllMapOverlays] = useState(true);
  const [selectedOptionId, setSelectedOptionId] = useState('park_and_ride');
  const [compareTargetId, setCompareTargetId] = useState('car_highway');
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [apiNotice, setApiNotice] = useState('');

  const [savedRoutes, setSavedRoutes] = useState(() => {
    try {
      const raw =
        localStorage.getItem('yolparasi_saved_routes_v1') ||
        localStorage.getItem('yolkacpara_saved_routes_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('yolparasi_saved_routes_v1', JSON.stringify(savedRoutes));
    } catch {
      // ignore
    }
  }, [savedRoutes]);

  // ==========================================================================
  // ANLIK CANLI VERİ ÇEKİCİ (/api/prices/all)
  // ==========================================================================
  const syncAllLivePrices = useCallback(
    async ({ targetFrom = fromCity, targetTo = toCity, force = false, overrideUserFuel = false } = {}) => {
      setLiveSyncMeta((prev) => ({ ...prev, loading: true, error: '' }));
      try {
        const qs = new URLSearchParams({
          fromCity: targetFrom,
          toCity: targetTo,
          force: force ? '1' : '0'
        });
        const res = await fetch(`/api/prices/all?${qs.toString()}`);
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data = await res.json();

        if (data?.fuel?.from) {
          setLiveOriginFuel(data.fuel.from);
          if (!fuelManuallyEdited || overrideUserFuel || force) {
            setFuelPrices({ ...data.fuel.from.prices });
            if (overrideUserFuel || force) setFuelManuallyEdited(false);
          }
        }
        if (data?.fuel?.to) {
          setLiveDestFuel(data.fuel.to);
          setDestFuelPrices({ ...data.fuel.to.prices });
        }
        if (data?.ev) {
          setLiveEvData(data.ev);
        }
        if (Array.isArray(data?.tolls?.tolls) && data.tolls.tolls.length > 0) {
          setLiveTollGates(data.tolls.tolls);
        }
        if (Array.isArray(data?.parking?.zones) && data.parking.zones.length > 0) {
          setLiveParkingZones(data.parking.zones);
        }
        if (data?.transit?.cities) {
          setLiveCityTransit(data.transit.cities);
        }

        setLiveSyncMeta({
          loading: false,
          fetchedAt: data.fetchedAt || new Date().toISOString(),
          allLive: Boolean(data?.summary?.allLive),
          liveModules: data?.summary?.liveModules || [],
          error: '',
          sources: {
            fuel: {
              live: Boolean(data?.fuel?.from?.live),
              sourceName: data?.fuel?.from?.sourceName || 'Döviz.com / EPDK',
              sourceUrl: data?.fuel?.from?.sourceUrl || 'https://www.doviz.com/akaryakit-fiyatlari',
              liveDate: data?.fuel?.from?.liveDate || ''
            },
            ev: {
              live: Boolean(data?.ev?.live),
              sourceName: data?.ev?.sourceName || 'Elektrikli Türkiye',
              sourceUrl: data?.ev?.sourceUrl || 'https://elektrikliturkiye.com/sarj-istasyonu-fiyatlari-karsilastirma/'
            },
            tolls: {
              live: Boolean(data?.tolls?.live),
              sourceName: data?.tolls?.sourceName || 'KGM / HesapKurdu',
              sourceUrl: data?.tolls?.sourceUrl || 'https://www.hesapkurdu.com/tasit-kredisi/h/kopru-gecis-ucretleri-hesaplama'
            },
            parking: {
              live: Boolean(data?.parking?.live),
              sourceName: data?.parking?.sourceName || 'İSPARK Canlı Endeks',
              sourceUrl: data?.parking?.sourceUrl || 'https://istpark.app/ispark-ucretleri/'
            },
            transit: {
              live: Boolean(data?.transit?.live),
              sourceName: data?.transit?.sourceName || 'Resmi Belediye Tarifeleri',
              liveCount: data?.transit?.liveCount || 0
            }
          }
        });
      } catch (err) {
        setLiveSyncMeta((prev) => ({
          ...prev,
          loading: false,
          error: `Canlı fiyat sunucusuna erişilemedi (${err.message}); güncel yerel yedek tarifeler aktif.`
        }));
      }
    },
    [fromCity, toCity, fuelManuallyEdited]
  );

  // İlk açılışta ve kalkış/varış ili değiştiğinde anlık fiyatları otomatik çek
  useEffect(() => {
    syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromCity, toCity]);

  // URL Deep-Link Parametrelerini Oku
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const qFromCity = params.get('fromCity');
      const qToCity = params.get('toCity');
      const qMode = params.get('mode');
      if (qFromCity && TURKEY_PROVINCES.some((p) => p.name === qFromCity)) {
        const dList = getDistrictsForProvince(qFromCity);
        const nList = getNeighborhoodsForDistrict(qFromCity, dList[0]);
        setFromCity(qFromCity);
        setFromDistrict(dList[0]);
        setFromNeighborhood(nList[0]);
      }
      if (qToCity && TURKEY_PROVINCES.some((p) => p.name === qToCity)) {
        const dList = getDistrictsForProvince(qToCity);
        const nList = getNeighborhoodsForDistrict(qToCity, dList[0]);
        setToCity(qToCity);
        setToDistrict(dList[0]);
        setToNeighborhood(nList[0]);
      }
      if (qMode) {
        setSelectedOptionId(qMode);
        setStep(6);
      }
    } catch {
      // ignore
    }
  }, []);

  const activeEngine = useMemo(() => {
    const brandObj = VEHICLE_DATABASE[brand] || VEHICLE_DATABASE['Fiat'];
    const modelObj = brandObj[model] || Object.values(brandObj)[0];
    const engineList = modelObj[yearGroup] || Object.values(modelObj)[0] || [];
    return engineList.find((e) => e.id === engineId) || engineList[0];
  }, [brand, model, yearGroup, engineId]);

  const effectiveAxleClass = axleClassOverride ?? activeEngine?.axleClass ?? 1;

  const handleSelectFromCity = (newCity) => {
    setFromCity(newCity);
    const districts = getDistrictsForProvince(newCity);
    const firstDist = districts[0];
    setFromDistrict(firstDist);
    setFromNeighborhood(getNeighborhoodsForDistrict(newCity, firstDist)[0]);
    setFromCustomCoord(null);
    setFuelManuallyEdited(false);
    const prov = TURKEY_PROVINCES.find((p) => p.name === newCity);
    if (prov) setFuelPrices({ ...prov.prices });
  };

  const handleSelectToCity = (newCity) => {
    setToCity(newCity);
    const districts = getDistrictsForProvince(newCity);
    const firstDist = districts[0];
    setToDistrict(firstDist);
    setToNeighborhood(getNeighborhoodsForDistrict(newCity, firstDist)[0]);
    setToCustomCoord(null);
    if (newCity === 'İstanbul') setDestParkingZoneId('ispark_1');
    else setDestParkingZoneId('bursa_local');
  };

  const routeWeightedFuelInfo = useMemo(() => {
    const originProv = TURKEY_PROVINCES.find((p) => p.name === fromCity) || TURKEY_PROVINCES[15];
    const destProv = TURKEY_PROVINCES.find((p) => p.name === toCity) || TURKEY_PROVINCES[33];
    const isSame = fromCity === toCity;
    const weighted = {};
    Object.keys(DEFAULT_FUEL_PRICES).forEach((k) => {
      const oVal = Number(fuelPrices[k] ?? originProv.prices[k] ?? DEFAULT_FUEL_PRICES[k]);
      const dVal = Number(destFuelPrices[k] ?? destProv.prices[k] ?? DEFAULT_FUEL_PRICES[k]);
      weighted[k] = isSame ? Number(oVal.toFixed(2)) : Number((oVal * 0.6 + dVal * 0.4).toFixed(2));
    });
    return {
      isSame,
      originPrices: fuelPrices,
      destPrices: destFuelPrices,
      weightedPrices: weighted
    };
  }, [fromCity, toCity, fuelPrices, destFuelPrices]);

  const applyPresetRoute = (preset) => {
    setFromCity(preset.fromCity);
    setFromDistrict(preset.fromDistrict);
    setFromNeighborhood(preset.fromNeighborhood);
    setFromCustomCoord(null);

    setToCity(preset.toCity);
    setToDistrict(preset.toDistrict);
    setToNeighborhood(preset.toNeighborhood);
    setToCustomCoord(null);

    setFuelManuallyEdited(false);
    setDestParkingZoneId(preset.toCity === 'İstanbul' ? 'ispark_1' : 'bursa_local');
  };

  const handleSwapEndpoints = () => {
    const prevFrom = { c: fromCity, d: fromDistrict, n: fromNeighborhood, coord: fromCustomCoord };
    setFromCity(toCity);
    setFromDistrict(toDistrict);
    setFromNeighborhood(toNeighborhood);
    setFromCustomCoord(toCustomCoord);

    setToCity(prevFrom.c);
    setToDistrict(prevFrom.d);
    setToNeighborhood(prevFrom.n);
    setToCustomCoord(prevFrom.coord);
    setFuelManuallyEdited(false);
  };

  // Konum Servisi / Otomatik Doldurma Handler (GPS & Canlı Adres Arama)
  const handleAutoFillLocation = (side, loc) => {
    if (!loc) return;
    const resolvedCoord = {
      lat: Number(loc.lat),
      lng: Number(loc.lng),
      urbanExitKm: 8.5
    };
    const validProv = TURKEY_PROVINCES.some((p) => p.name === loc.province)
      ? loc.province
      : side === 'from'
      ? fromCity
      : toCity;

    if (side === 'from') {
      setFromCity(validProv);
      setFromDistrict(loc.district || 'Merkez');
      setFromNeighborhood(loc.neighborhood || loc.fullLabel || 'Seçili Konum');
      setFromCustomCoord(resolvedCoord);
      setFuelManuallyEdited(false);
    } else {
      setToCity(validProv);
      setToDistrict(loc.district || 'Merkez');
      setToNeighborhood(loc.neighborhood || loc.fullLabel || 'Seçili Konum');
      setToCustomCoord(resolvedCoord);
      if (validProv === 'İstanbul') setDestParkingZoneId('ispark_1');
      else setDestParkingZoneId('bursa_local');
    }
  };

  const fromCoord = useMemo(
    () => resolvePointCoords(fromCity, fromDistrict, fromNeighborhood, fromCustomCoord),
    [fromCity, fromDistrict, fromNeighborhood, fromCustomCoord]
  );
  const toCoord = useMemo(
    () => resolvePointCoords(toCity, toDistrict, toNeighborhood, toCustomCoord),
    [toCity, toDistrict, toNeighborhood, toCustomCoord]
  );

  // OSRM Canlı Karayolu Rotası + Adım Adım Türkçe Yol Tarifi (/api/route/directions)
  useEffect(() => {
    let cancelled = false;
    const air = calculateHaversineKm(fromCoord.lat, fromCoord.lng, toCoord.lat, toCoord.lng);
    const instantEstKm = Math.max(1.0, Number((air * 1.26).toFixed(1)));
    const instantEstMin = Math.max(4, Math.round((instantEstKm / 68) * 60 + 8));

    // Konum değiştiği anda eski rota/mesafe verisini anında yenisiyle değiştir (0 ms tepki)
    setOsrmData({
      distanceKm: instantEstKm,
      durationMin: instantEstMin,
      polyline: [
        [fromCoord.lat, fromCoord.lng],
        [toCoord.lat, toCoord.lng]
      ],
      steps: [],
      loading: true,
      isFallback: true
    });

    const fetchOsrm = async () => {
      try {
        const qs = new URLSearchParams({
          fromLat: String(fromCoord.lat),
          fromLng: String(fromCoord.lng),
          toLat: String(toCoord.lat),
          toLng: String(toCoord.lng)
        });
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch(`/api/route/directions?${qs.toString()}`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && Array.isArray(data?.polyline) && data.polyline.length >= 2) {
            setOsrmData({
              distanceKm: data.distanceKm,
              durationMin: data.durationMin,
              polyline: data.polyline,
              steps: Array.isArray(data.steps) ? data.steps : [],
              loading: false,
              isFallback: false
            });
            return;
          }
        }
      } catch {
        // Direct OSRM fallback below
      }
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        const url = `https://router.project-osrm.org/route/v1/driving/${fromCoord.lng},${fromCoord.lat};${toCoord.lng},${toCoord.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(timer);
        const data = await res.json();
        if (!cancelled && data?.routes?.[0]) {
          const route = data.routes[0];
          const coords = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
          setOsrmData({
            distanceKm: Number((route.distance / 1000).toFixed(1)),
            durationMin: Math.round(route.duration / 60),
            polyline: coords,
            steps: [],
            loading: false,
            isFallback: false
          });
          return;
        }
      } catch {
        // Haversine fallback below
      }
      if (!cancelled) {
        setOsrmData({
          distanceKm: instantEstKm,
          durationMin: instantEstMin,
          polyline: [
            [fromCoord.lat, fromCoord.lng],
            [toCoord.lat, toCoord.lng]
          ],
          steps: [],
          loading: false,
          isFallback: true
        });
      }
    };
    fetchOsrm();
    return () => {
      cancelled = true;
    };
  }, [fromCoord, toCoord]);

  // Adım 5'te Yakındaki Metro / Otobüs Duraklarını Çek
  useEffect(() => {
    if (step !== 5) return;
    let cancelled = false;
    const fetchStops = async () => {
      setStopsLoading(true);
      try {
        const query = `[out:json][timeout:8];(node["highway"="bus_stop"](around:1400,${fromCoord.lat},${fromCoord.lng});node["railway"="station"](around:2500,${fromCoord.lat},${fromCoord.lng}););out body 8;`;
        const res = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          body: query
        });
        const data = await res.json();
        if (!cancelled && Array.isArray(data?.elements) && data.elements.length > 0) {
          const list = data.elements
            .filter((el) => el.tags?.name)
            .slice(0, 6)
            .map((el) => ({
              id: String(el.id),
              name: el.tags.name,
              type: el.tags.railway ? 'Metro / Tren İstasyonu' : 'Otobüs Durağı',
              lines: el.tags.route_ref || el.tags.ref || 'Şehir İçi Hat'
            }));
          setNearbyStops(list);
          setStopsLoading(false);
          return;
        }
      } catch {
        // Fallback
      }
      if (!cancelled) {
        const hub = findNearestTransitHub(fromCity, fromCoord);
        setNearbyStops([
          { id: 'fb1', name: hub.name, type: 'Ana Raylı Sistem İstasyonu', lines: hub.lineCode },
          { id: 'fb2', name: `${fromNeighborhood} Besleme Durağı`, type: 'Belediye Otobüs Durağı', lines: hub.feederBus }
        ]);
        setStopsLoading(false);
      }
    };
    fetchStops();
    return () => {
      cancelled = true;
    };
  }, [step, fromCoord, fromCity, fromNeighborhood]);

  // Hızlı Araç Arama Sonuçları
  const vehicleSearchResults = useMemo(() => {
    const q = vehicleSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits = [];
    Object.entries(VEHICLE_DATABASE).forEach(([bName, models]) => {
      Object.entries(models).forEach(([mName, years]) => {
        Object.entries(years).forEach(([yName, engines]) => {
          engines.forEach((eng) => {
            const full = `${bName} ${mName} ${yName} ${eng.name}`.toLowerCase();
            if (full.includes(q)) {
              hits.push({ brand: bName, model: mName, yearGroup: yName, engine: eng });
            }
          });
        });
      });
    });
    return hits.slice(0, 8);
  }, [vehicleSearch]);

  // Seçili Araç Değiştiğinde (Otomobil / Kamyon / TIR / Otobüs) Lastik, Yük, Bakım & Aks Sınıfını Senkronize Et
  const activeVehicleType = activeEngine?.vehicleType || 'car';
  const maxPayloadTons =
    activeEngine?.maxPayloadTons ?? (activeVehicleType === 'truck' ? 26 : activeVehicleType === 'bus' ? 5 : 1);

  useEffect(() => {
    setAxleClassOverride(null);
    if (activeEngine?.vehicleType === 'truck' || activeEngine?.vehicleType === 'bus') {
      setTireSize(activeEngine.tireSize || '315/70 R22.5 (TIR / Çekici)');
      setTireCount(activeEngine.tireCount || (activeEngine.vehicleType === 'truck' ? 12 : 6));
      setTireUnitPrice(activeEngine.tireUnitPrice || 16500);
      setTireLifeKm(activeEngine.tireLifeKm || 130000);
      setVehicleMarketPrice(activeEngine.marketPrice || 6800000);
      setPeriodicMaintenanceCost(activeEngine.maintenanceCost || 48000);
      setMaintenanceIntervalKm(activeEngine.maintenanceIntervalKm || 40000);
      setAnnualKmDriven(activeEngine.vehicleType === 'truck' ? 95000 : 110000);
      setCargoTons(activeEngine.defaultPayloadTons ?? (activeEngine.vehicleType === 'truck' ? 18 : 3.5));
    } else {
      setTireSize('205/55 R16');
      setTireCount(4);
      setTireUnitPrice(4150);
      setTireLifeKm(45000);
      setVehicleMarketPrice(1450000);
      setPeriodicMaintenanceCost(11500);
      setMaintenanceIntervalKm(15000);
      setAnnualKmDriven(18000);
      setCargoTons(0);
    }
  }, [activeEngine?.id]);

  // Araç Piyasa Değeri + (4/6/10/12) Lastik + Yük Aşınması + Periyodik Bakım → Km Başı Maliyet
  const vehicleTireBreakdown = useMemo(() => {
    const depPerKm = Number(
      (
        ((Number(vehicleMarketPrice) || 0) * ((Number(annualDepreciationPct) || 0) / 100)) /
        Math.max(1000, Number(annualKmDriven) || 15000)
      ).toFixed(2)
    );
    const safeCount = Math.max(2, Number(tireCount) || 4);
    const tireSetTotal = Math.round((Number(tireUnitPrice) || 0) * safeCount);
    const loadRatio = maxPayloadTons > 0 ? Math.min(1.2, Math.max(0, Number(cargoTons) || 0) / maxPayloadTons) : 0;
    const tireLoadWearMult = 1 + loadRatio * 0.18;
    const effectiveTireLifeKm = Math.max(5000, (Number(tireLifeKm) || 45000) / tireLoadWearMult);
    const tirePerKm = Number((tireSetTotal / effectiveTireLifeKm).toFixed(2));
    const maintPerKm = Number(
      (
        (Number(periodicMaintenanceCost) || 0) /
        Math.max(5000, Number(maintenanceIntervalKm) || 15000)
      ).toFixed(2)
    );
    const totalPerKm = Number((depPerKm + tirePerKm + maintPerKm).toFixed(2));
    return {
      depPerKm,
      tireCount: safeCount,
      tireSetTotal,
      tirePerKm,
      maintPerKm,
      totalPerKm
    };
  }, [
    vehicleMarketPrice,
    annualDepreciationPct,
    annualKmDriven,
    tireCount,
    tireUnitPrice,
    tireLifeKm,
    cargoTons,
    maxPayloadTons,
    periodicMaintenanceCost,
    maintenanceIntervalKm
  ]);

  useEffect(() => {
    if (autoSyncOwnershipFromMarket) {
      setOwnershipCostPerKm(vehicleTireBreakdown.totalPerKm);
    }
  }, [autoSyncOwnershipFromMarket, vehicleTireBreakdown.totalPerKm]);

  // ==========================================================================
  // ANA MULTİMODAL MALİYET & KARŞILAŞTIRMA MOTORU (CANLI VERİLERLE + YÜK HESABI)
  // ==========================================================================
  const calculationResult = useMemo(() => {
    const isIntraCity = fromCity === toCity;
    const airKm = calculateHaversineKm(fromCoord.lat, fromCoord.lng, toCoord.lat, toCoord.lng);
    const totalRawKm = osrmData.distanceKm ?? Math.max(1.5, Number((airKm * 1.26).toFixed(1)));
    const totalRawMin = osrmData.durationMin ?? Math.round((totalRawKm / 65) * 60 + 10);

    const tripMult = isRoundTrip ? 2 : 1;
    const trafficMult = trafficLevel === 'fluent' ? 1.0 : trafficLevel === 'normal' ? 1.15 : 1.32;
    const styleMult = drivingStyle === 'eco' ? 0.88 : drivingStyle === 'normal' ? 1.0 : 1.16;

    const urbanSingleKm = isIntraCity
      ? totalRawKm
      : Math.min(totalRawKm * 0.45, (fromCoord.urbanExitKm || 8) + (toCoord.urbanExitKm || 8));
    const highwaySingleKm = Math.max(0, Number((totalRawKm - urbanSingleKm).toFixed(1)));

    const baseCity =
      customCityCons !== '' && !isNaN(Number(customCityCons))
        ? Number(customCityCons)
        : activeEngine.city;
    const baseHighway =
      customHighwayCons !== '' && !isNaN(Number(customHighwayCons))
        ? Number(customHighwayCons)
        : activeEngine.highway;

    // Yük Miktarından Kaynaklanan Ek Yakıt Tüketimi (L veya kWh / 100 km)
    const safeCargoTons = Math.max(0, Number(cargoTons) || 0);
    const extraPerTon =
      activeEngine.extraLPerTon ?? (activeEngine.fuel === 'elektrik_dc' ? 2.4 : 3.5);
    const cargoExtraCity = Number((safeCargoTons * extraPerTon * 1.12).toFixed(2));
    const cargoExtraHighway = Number((safeCargoTons * extraPerTon).toFixed(2));

    const effCityCons = Number((baseCity * trafficMult + cargoExtraCity).toFixed(2));
    const effHwyCons = Number((baseHighway * styleMult + cargoExtraHighway).toFixed(2));

    const fuelType = activeEngine.fuel;
    const isElectric = fuelType === 'elektrik_ac' || fuelType === 'elektrik_dc';
    const unitSymbol = isElectric ? 'kWh' : 'L';
    const unitPrice = Number(
      routeWeightedFuelInfo.weightedPrices[fuelType] ??
        fuelPrices[fuelType] ??
        DEFAULT_FUEL_PRICES[fuelType] ??
        76.0
    );

    const emptySingleFuelUnits = Number(
      ((urbanSingleKm * (baseCity * trafficMult) + highwaySingleKm * (baseHighway * styleMult)) / 100).toFixed(2)
    );
    const singleFuelUnits = Number(
      ((urbanSingleKm * effCityCons + highwaySingleKm * effHwyCons) / 100).toFixed(2)
    );
    const totalFuelUnits = Number((singleFuelUnits * tripMult).toFixed(2));
    const fuelCost = Math.round(totalFuelUnits * unitPrice);
    const cargoExtraFuelUnits = Number((Math.max(0, singleFuelUnits - emptySingleFuelUnits) * tripMult).toFixed(2));
    const cargoFuelExtraCost = Math.round(cargoExtraFuelUnits * unitPrice);
    const routeTireCost = Math.round(totalRawKm * tripMult * vehicleTireBreakdown.tirePerKm);

    // Gişe / Köprü / Tünel Tespiti (Canlı KGM Tarifeleri + Manuel Override)
    const applyTollOverride = (t) => ({
      ...t,
      price:
        tollOverrides[t.id] !== undefined && tollOverrides[t.id] !== ''
          ? Number(tollOverrides[t.id])
          : t.price
    });
    const geoTolls = detectTollsFromPolyline(liveTollGates, osrmData.polyline, effectiveAxleClass).map(
      applyTollOverride
    );
    const highwayTollsSingle =
      geoTolls.length > 0
        ? geoTolls
        : !isIntraCity
        ? getFallbackTollsForPair(liveTollGates, fromCity, toCity, effectiveAxleClass).map(applyTollOverride)
        : [];
    const tollDetectionSource =
      geoTolls.length > 0
        ? `OSRM Rota Geometrisi (${geoTolls.length} gişe otomatik tespit edildi)`
        : highwayTollsSingle.length > 0
        ? 'Canlı KGM Gişe Tablosu'
        : 'Ücretsiz Güzergâh';

    const singleTollCost = highwayTollsSingle.reduce((acc, t) => acc + t.price, 0);
    const totalTollCost = singleTollCost * tripMult;

    // Varış Otoparkı (Canlı İSPARK Tarifeleri + Override + Gece İndirimi)
    const activeParkZone = liveParkingZones.find((z) => z.id === destParkingZoneId) || liveParkingZones[0];
    const zoneCustomHourly =
      customHourlyParking !== ''
        ? customHourlyParking
        : parkingOverrides[destParkingZoneId] !== undefined &&
          parkingOverrides[destParkingZoneId] !== ''
        ? parkingOverrides[destParkingZoneId]
        : '';
    const parkingCost = computeParkingCost(
      liveParkingZones,
      destParkingZoneId,
      destParkingHours,
      zoneCustomHourly,
      isNightParking
    );

    const totalPax = Math.max(1, adultCount + childCount + discountedCount);
    const weightedPaxFactor = adultCount * 1.0 + childCount * 0.5 + discountedCount * 0.65;
    const luggageFee = extraLuggageCount * 95 * tripMult;

    const nearestOriginHub = findNearestTransitHub(fromCity, fromCoord);
    const nearestDestHub = findNearestTransitHub(toCity, toCoord);
    const originTicket =
      corridorPriceOverrides.originCityTicket !== '' &&
      !isNaN(Number(corridorPriceOverrides.originCityTicket))
        ? Number(corridorPriceOverrides.originCityTicket)
        : getCitySingleTicketPrice(fromCity, liveCityTransit);
    const destTicket =
      corridorPriceOverrides.destCityTicket !== '' &&
      !isNaN(Number(corridorPriceOverrides.destCityTicket))
        ? Number(corridorPriceOverrides.destCityTicket)
        : getCitySingleTicketPrice(toCity, liveCityTransit);

    const rawCorridor = getIntercityCorridorData(fromCity, toCity, airKm);
    const corridor = {
      bus: {
        ...rawCorridor.bus,
        price:
          corridorPriceOverrides.bus !== '' && !isNaN(Number(corridorPriceOverrides.bus))
            ? Number(corridorPriceOverrides.bus)
            : rawCorridor.bus.price
      },
      train: {
        ...rawCorridor.train,
        price:
          corridorPriceOverrides.train !== '' && !isNaN(Number(corridorPriceOverrides.train))
            ? Number(corridorPriceOverrides.train)
            : rawCorridor.train.price
      },
      seabus: {
        ...rawCorridor.seabus,
        price:
          corridorPriceOverrides.seabus !== '' && !isNaN(Number(corridorPriceOverrides.seabus))
            ? Number(corridorPriceOverrides.seabus)
            : rawCorridor.seabus.price
      },
      flight: {
        ...rawCorridor.flight,
        price:
          corridorPriceOverrides.flight !== '' && !isNaN(Number(corridorPriceOverrides.flight))
            ? Number(corridorPriceOverrides.flight)
            : rawCorridor.flight.price
      }
    };

    // EV Batarya & DC Şarj Analizi
    let evChargingInfo = null;
    if (isElectric) {
      const evBatteryKwh = activeEngine.batteryKwh || 65;
      const availableRangeKwh = (evBatteryKwh * evStartSoc) / 100;
      const neededKwh = singleFuelUnits;
      const deficitKwh = Math.max(0, Number((neededKwh - availableRangeKwh).toFixed(1)));
      const chargingStops =
        deficitKwh > 0 ? Math.max(1, Math.ceil(deficitKwh / (evBatteryKwh * 0.65))) : 0;
      const pairKey = [fromCity, toCity].sort().join('-');
      const corridorChargerHint =
        pairKey === 'Bursa-İstanbul'
          ? 'O-5 Oksijen OHT (Orhangazi / Gemlik) Trugo & ZES 180-300 kW DC'
          : pairKey === 'Ankara-İstanbul'
          ? 'O-4 Bolu HighWay / Düzce Trugo & Eşarj 180-300 kW DC'
          : pairKey === 'İstanbul-İzmir'
          ? 'O-5 Susurluk / Manisa Oksijen Trugo & ZES DC'
          : 'Otoyol Dinlenme Tesisi Yüksek Hızlı DC (180+ kW)';
      evChargingInfo = {
        neededKwh,
        availableRangeKwh: Number(availableRangeKwh.toFixed(1)),
        deficitKwh,
        chargingStops,
        extraChargeMin: chargingStops * 28,
        corridorChargerHint
      };
    }

    const co2FactorPerUnit =
      fuelType === 'benzin'
        ? 2.31
        : fuelType === 'motorin'
        ? 2.68
        : fuelType === 'lpg'
        ? 1.66
        : 0.42;
    const carCo2Kg = Number((totalFuelUnits * co2FactorPerUnit).toFixed(1));
    const transitCo2Kg = Number((totalRawKm * tripMult * 0.042 * totalPax).toFixed(1));

    const options = [];

    // 1. KENDİ ARACIMLA (OTOYOL & KÖPRÜ)
    if (enabledModes.car_highway) {
      const carTotal = fuelCost + totalTollCost + parkingCost;
      const items = [
        {
          label: `${isElectric ? 'Elektrik Enerjisi' : 'Akaryakıt'} (${totalFuelUnits} ${unitSymbol} × ${unitPrice.toFixed(2)} ₺${!isIntraCity ? ' · %60/%40 Ort.' : ''})`,
          amount: fuelCost,
          category: 'fuel'
        }
      ];
      highwayTollsSingle.forEach((t) => {
        items.push({
          label: `${t.name}${isRoundTrip ? ' (Gidiş-Dönüş)' : ''}`,
          amount: t.price * tripMult,
          category: 'toll'
        });
      });
      if (parkingCost > 0) {
        items.push({
          label: `Varış Otopark (${destParkingHours} saat${isNightParking ? ' · Gece İnd.' : ''})`,
          amount: parkingCost,
          category: 'parking'
        });
      }
      options.push({
        id: 'car_highway',
        group: 'car',
        carKm: totalRawKm,
        title: 'Kendi Aracımla (Otoyol & Köprü)',
        subtitle: `${brand} ${model} • ${Math.round(totalRawKm * tripMult)} km`,
        totalCost: carTotal,
        perPersonCost: Math.round(carTotal / totalPax),
        durationMin: Math.round(totalRawMin * trafficMult) + (evChargingInfo?.extraChargeMin || 0),
        fuelCost,
        tollCost: totalTollCost,
        parkingCost,
        ticketCost: 0,
        co2Kg: carCo2Kg,
        reason: 'Kapıdan kapıya aktarmasız en yüksek zaman esnekliği ve bagaj konforu.',
        items
      });
    }

    // 2. KENDİ ARACIMLA (FERİBOT ALTERNATİFİ)
    const ferry = !isIntraCity ? getFerryCrossingForPair(fromCity, toCity, effectiveAxleClass) : null;
    if (enabledModes.car_ferry && ferry) {
      const reducedKm = Math.max(20, totalRawKm - ferry.savedHighwayKm);
      const ferryFuelUnits = Number(
        (
          ((urbanSingleKm * effCityCons + Math.max(0, reducedKm - urbanSingleKm) * effHwyCons) / 100) *
          tripMult
        ).toFixed(2)
      );
      const ferryFuelCost = Math.round(ferryFuelUnits * unitPrice);
      const nonBridgeTolls = highwayTollsSingle
        .filter((t) => t.id !== 'osmangazi' && t.id !== 'canakkale_1915')
        .reduce((acc, t) => acc + t.price, 0);
      const ferryTotalTolls = (ferry.price + nonBridgeTolls) * tripMult;
      const ferryGrand = ferryFuelCost + ferryTotalTolls + parkingCost;

      const items = [
        { label: `Akaryakıt / Enerji (${ferryFuelUnits} ${unitSymbol})`, amount: ferryFuelCost, category: 'fuel' },
        { label: `${ferry.name}${isRoundTrip ? ' (Gidiş-Dönüş)' : ''}`, amount: ferry.price * tripMult, category: 'toll' }
      ];
      if (nonBridgeTolls > 0) {
        items.push({ label: 'Diğer Köprü / Otoyol Kesimleri', amount: nonBridgeTolls * tripMult, category: 'toll' });
      }
      if (parkingCost > 0) {
        items.push({ label: `Varış Otopark (${destParkingHours} saat)`, amount: parkingCost, category: 'parking' });
      }

      options.push({
        id: 'car_ferry',
        group: 'car',
        carKm: reducedKm,
        title: 'Kendi Aracımla (Arabalı Vapur / Feribot)',
        subtitle: `${ferry.name} • Köprü yerine deniz geçişi`,
        totalCost: ferryGrand,
        perPersonCost: Math.round(ferryGrand / totalPax),
        durationMin: Math.round(totalRawMin * trafficMult) + ferry.extraWaitMin,
        fuelCost: ferryFuelCost,
        tollCost: ferryTotalTolls,
        parkingCost,
        ticketCost: 0,
        co2Kg: Number((carCo2Kg * 0.86).toFixed(1)),
        reason: 'Köprü geçiş ücretini düşürür ve sürüş yorgunluğunu azaltır.',
        items
      });
    }

    // 3. PARK ET & DEVAM ET
    const prDriveSingleKm = nearestOriginHub.driveKm;
    const prDriveTotalKm = Number((prDriveSingleKm * tripMult).toFixed(1));
    const prCo2Kg = Number(
      (((prDriveTotalKm * effCityCons) / 100) * co2FactorPerUnit + transitCo2Kg * 0.85).toFixed(1)
    );
    if (enabledModes.park_and_ride) {
      const prFuelUnits = Number(((prDriveTotalKm * effCityCons) / 100).toFixed(2));
      const prFuelCost = Math.max(12, Math.round(prFuelUnits * unitPrice));
      const prParkFee = Math.round(
        nearestOriginHub.prFee * (originPrHours > 12 ? 2 : 1) * (isNightParking ? 0.65 : 1)
      );
      const originBoardingCost = Math.round(originTicket * weightedPaxFactor * tripMult);
      const destBoardingCost = isIntraCity
        ? 0
        : Math.round(destTicket * weightedPaxFactor * tripMult);
      const localRailCost = originBoardingCost + destBoardingCost;
      const intercityBusPart = isIntraCity
        ? 0
        : Math.round(corridor.bus.price * weightedPaxFactor * tripMult) + luggageFee;
      const prTotal = prFuelCost + prParkFee + localRailCost + intercityBusPart;

      const items = [
        { label: `Ev → ${nearestOriginHub.name} Sürüş (${prDriveTotalKm} km)`, amount: prFuelCost, category: 'fuel' },
        { label: `İstasyon P+R Aktarma Otoparkı (${originPrHours} saat)`, amount: prParkFee, category: 'parking' },
        {
          label: isIntraCity
            ? `${fromCity} Metro/Tramvay Tek Biniş (${originTicket.toFixed(2)} ₺ × ${totalPax} yolcu)`
            : `Kalkış (${originTicket.toFixed(2)} ₺) + Varış (${destTicket.toFixed(2)} ₺) Raylı Binişler (${totalPax} yolcu)`,
          amount: localRailCost,
          category: 'ticket'
        }
      ];
      if (!isIntraCity) {
        items.push({
          label: `Şehirler Arası Otobüs Bileti (${totalPax} yolcu${isRoundTrip ? ' · Gidiş-Dönüş' : ''})`,
          amount: intercityBusPart,
          category: 'ticket'
        });
      }

      options.push({
        id: 'park_and_ride',
        group: 'hybrid',
        carKm: prDriveSingleKm,
        title: 'Park Et & Devam Et (Araba + En Yakın Metro)',
        subtitle: `${nearestOriginHub.name} → ${nearestOriginHub.lineCode}`,
        totalCost: prTotal,
        perPersonCost: Math.round(prTotal / totalPax),
        durationMin: isIntraCity ? Math.round(totalRawMin * 1.15 + 14) : corridor.bus.durationMin + 45,
        fuelCost: prFuelCost,
        tollCost: 0,
        parkingCost: prParkFee,
        ticketCost: localRailCost + intercityBusPart,
        co2Kg: prCo2Kg,
        reason: 'Şehir içi park yeri arama stresini ve köprü/otoyol masrafını sıfırlar.',
        items
      });
    }

    // 4. TAM TOPLU TAŞIMA (OTOBÜS + METRO)
    if (enabledModes.public_transit) {
      const originLegTicket = Math.round(originTicket * weightedPaxFactor * tripMult);
      const destLegTicket = Math.round(destTicket * weightedPaxFactor * tripMult);
      const localTransitTotal = originLegTicket + destLegTicket;
      const intercityPart = isIntraCity
        ? 0
        : Math.round(corridor.bus.price * weightedPaxFactor * tripMult) + luggageFee;
      const ptTotal = localTransitTotal + intercityPart;

      const items = [
        {
          label: isIntraCity
            ? `${fromCity} Kalkış + Aktarma Binişleri (2 × ${originTicket.toFixed(2)} ₺)`
            : `${fromCity} (${originTicket.toFixed(2)} ₺) + ${toCity} (${destTicket.toFixed(2)} ₺) Şehir İçi Binişler`,
          amount: localTransitTotal,
          category: 'ticket'
        }
      ];
      if (!isIntraCity) {
        items.push({
          label: `Şehirler Arası Otobüs (${corridor.bus.operators.split('(')[0].trim()})`,
          amount: intercityPart,
          category: 'ticket'
        });
      }

      options.push({
        id: 'public_transit',
        group: 'transit',
        carKm: 0,
        title: isIntraCity ? 'Tam Toplu Taşıma (Metro + Otobüs)' : 'Şehirler Arası Otobüs + Metro',
        subtitle: isIntraCity ? `${nearestOriginHub.lineCode} & Besleme Hatları` : corridor.bus.operators,
        totalCost: ptTotal,
        perPersonCost: Math.round(ptTotal / totalPax),
        durationMin: isIntraCity ? Math.round(totalRawMin * 1.28 + 18) : corridor.bus.durationMin + 55,
        fuelCost: 0,
        tollCost: 0,
        parkingCost: 0,
        ticketCost: ptTotal,
        co2Kg: transitCo2Kg,
        reason: 'Bütçe dostu, otopark ve yakıt maliyeti olmayan en ekonomik ulaşım.',
        items
      });
    }

    // 5. TCDD YHT HIZLI TREN
    if (enabledModes.intercity_train && !isIntraCity && corridor.train.available) {
      const trainTicketTotal = Math.round(corridor.train.price * weightedPaxFactor * tripMult) + luggageFee;
      const urbanTransferTotal = Math.round((originTicket + destTicket) * weightedPaxFactor * tripMult);
      const trainGrand = trainTicketTotal + urbanTransferTotal;

      options.push({
        id: 'intercity_train',
        group: 'transit',
        carKm: 0,
        title: 'TCDD YHT Yüksek Hızlı Tren + Metro',
        subtitle: corridor.train.operators,
        totalCost: trainGrand,
        perPersonCost: Math.round(trainGrand / totalPax),
        durationMin: corridor.train.durationMin + 40,
        fuelCost: 0,
        tollCost: 0,
        parkingCost: 0,
        ticketCost: trainGrand,
        co2Kg: Number((transitCo2Kg * 0.65).toFixed(1)),
        reason: 'Trafikten bağımsız dakik varış ve raylı sistem konforu.',
        items: [
          {
            label: `TCDD YHT Tren Bileti (${totalPax} yolcu${isRoundTrip ? ' · Gidiş-Dönüş' : ''})`,
            amount: trainTicketTotal,
            category: 'ticket'
          },
          { label: 'Gar Bağlantı Metro / Tramvay Aktarmaları', amount: urbanTransferTotal, category: 'ticket' }
        ]
      });
    }

    // 6. DENİZ OTOBÜSÜ (BUDO / İDO)
    if (enabledModes.sea_bus && !isIntraCity && corridor.seabus.available) {
      const seaTicketTotal = Math.round(corridor.seabus.price * weightedPaxFactor * tripMult) + luggageFee;
      const pierTransferTotal = Math.round((originTicket + destTicket) * weightedPaxFactor * tripMult);
      const seaGrand = seaTicketTotal + pierTransferTotal;

      options.push({
        id: 'sea_bus',
        group: 'transit',
        carKm: 0,
        title: 'Deniz Otobüsü (BUDO / İDO) + Tramvay',
        subtitle: corridor.seabus.operators,
        totalCost: seaGrand,
        perPersonCost: Math.round(seaGrand / totalPax),
        durationMin: corridor.seabus.durationMin + 55,
        fuelCost: 0,
        tollCost: 0,
        parkingCost: 0,
        ticketCost: seaGrand,
        co2Kg: Number((transitCo2Kg * 0.9).toFixed(1)),
        reason: 'Boğaz/Marmara trafiğine takılmadan doğrudan şehir merkezine (Eminönü) varış.',
        items: [
          { label: `BUDO / İDO Deniz Otobüsü (${totalPax} yolcu)`, amount: seaTicketTotal, category: 'ticket' },
          { label: 'İskele Bağlantı Otobüs / T1 Tramvay', amount: pierTransferTotal, category: 'ticket' }
        ]
      });
    }

    // 7. UÇAK + HAVALİMANI TRANSFERİ
    if (enabledModes.intercity_flight && !isIntraCity && corridor.flight.available) {
      const flightTicketTotal =
        Math.round(corridor.flight.price * weightedPaxFactor * tripMult) + luggageFee * 2;
      const airportShuttleTotal = Math.round(340 * totalPax * tripMult);
      const flightGrand = flightTicketTotal + airportShuttleTotal;

      options.push({
        id: 'intercity_flight',
        group: 'transit',
        carKm: 0,
        title: 'Uçak + Havalimanı Transferi (Havaist/Havaş)',
        subtitle: corridor.flight.operators,
        totalCost: flightGrand,
        perPersonCost: Math.round(flightGrand / totalPax),
        durationMin: corridor.flight.durationMin,
        fuelCost: 0,
        tollCost: 0,
        parkingCost: 0,
        ticketCost: flightGrand,
        co2Kg: Number((totalRawKm * tripMult * 0.19 * totalPax).toFixed(1)),
        reason: 'Uzun mesafelerde en kısa uçuş süresi.',
        items: [
          {
            label: `Uçak Bileti (${totalPax} yolcu${isRoundTrip ? ' · Gidiş-Dönüş' : ''})`,
            amount: flightTicketTotal,
            category: 'ticket'
          },
          { label: 'Çift Yön Havalimanı Transferi + Metro', amount: airportShuttleTotal, category: 'ticket' }
        ]
      });
    }

    // 8. HİBRİT (OTOBÜS + SON KİLOMETRE TAKSİ)
    if (enabledModes.hybrid_bus_taxi) {
      const busCore = isIntraCity
        ? Math.round(originTicket * weightedPaxFactor * tripMult)
        : Math.round(corridor.bus.price * weightedPaxFactor * tripMult) + luggageFee;
      const lastMileKm = isIntraCity
        ? Number(Math.max(3.5, Math.min(8.0, totalRawKm * 0.35)).toFixed(1))
        : Number(Math.max(4.5, Math.min(14.0, (toCoord.urbanExitKm || 8.5) * 0.8)).toFixed(1));
      const taxiOpen = 42;
      const taxiPerKm = 36;
      const lastMileTaxi = Math.round((taxiOpen + lastMileKm * taxiPerKm * trafficMult) * tripMult);
      const hybridTotal = busCore + lastMileTaxi;

      options.push({
        id: 'hybrid_bus_taxi',
        group: 'hybrid',
        carKm: 0,
        title: 'Hibrit (Otobüs + Son Kilometre Taksi)',
        subtitle: `Ana hat toplu taşıma + son ${lastMileKm} km kapıya kadar taksi`,
        totalCost: hybridTotal,
        perPersonCost: Math.round(hybridTotal / totalPax),
        durationMin: isIntraCity ? Math.round(totalRawMin * 1.15) : corridor.bus.durationMin + 28,
        fuelCost: 0,
        tollCost: 0,
        parkingCost: 0,
        ticketCost: hybridTotal,
        co2Kg: Number((transitCo2Kg * 1.15).toFixed(1)),
        reason: 'Otobüs ekonomisini korurken valizle son aktarma yorgunluğunu ortadan kaldırır.',
        items: [
          {
            label: isIntraCity
              ? `${fromCity} Ana Hat Metro / Metrobüs (${originTicket.toFixed(2)} ₺)`
              : 'Şehirler Arası Otobüs Bileti',
            amount: busCore,
            category: 'ticket'
          },
          {
            label: `Son Etap Ticari Taksi (${lastMileKm} km × ${taxiPerKm} ₺ × ${trafficMult}x trafik)`,
            amount: lastMileTaxi,
            category: 'ticket'
          }
        ]
      });
    }

    // 9. KAPIYA KADAR TİCARİ TAKSİ
    if (enabledModes.pure_taxi) {
      const taxiOpen = 42;
      const taxiPerKm = 36;
      const taxiMeter = Math.round((taxiOpen + totalRawKm * taxiPerKm) * trafficMult * tripMult);
      const taxiGrand = taxiMeter + totalTollCost;

      options.push({
        id: 'pure_taxi',
        group: 'car',
        carKm: 0,
        title: 'Kapıdan Kapıya Ticari Taksi',
        subtitle: `Taksimetre (~${Math.round(totalRawKm * tripMult)} km) + Köprü/Otoyol`,
        totalCost: taxiGrand,
        perPersonCost: Math.round(taxiGrand / totalPax),
        durationMin: Math.round(totalRawMin * trafficMult),
        fuelCost: 0,
        tollCost: totalTollCost,
        parkingCost: 0,
        ticketCost: taxiMeter,
        co2Kg: carCo2Kg,
        reason: 'Araç kullanmadan ve otopark ödemeden kapıdan kapıya özel ulaşım.',
        items: [
          { label: `Taksimetre Ücreti (Açılış 42 ₺ + ${taxiPerKm} ₺/km)`, amount: taxiMeter, category: 'ticket' },
          ...(totalTollCost > 0
            ? [{ label: 'Köprü & Otoyol Geçişleri', amount: totalTollCost, category: 'toll' }]
            : [])
        ]
      });
    }

    // EKONOMİK KATMAN
    const enrichedOptions = options.map((opt) => {
      const drivenTotalKm = Number(((opt.carKm || 0) * tripMult).toFixed(1));
      const ownershipCost = Math.round(drivenTotalKm * ownershipCostPerKm);
      const totalTripMinutes = opt.durationMin * tripMult;
      const timeCost = hourlyValue > 0 ? Math.round((totalTripMinutes / 60) * hourlyValue) : 0;
      const generalizedCost = opt.totalCost + ownershipCost + timeCost;

      const roundTripCash = isRoundTrip ? opt.totalCost : opt.totalCost * 2;
      const roundTripGen = isRoundTrip ? generalizedCost : generalizedCost * 2;

      const annualCashCost = Math.round(roundTripCash * commuteDaysPerWeek * commuteWeeksPerYear);
      const monthlyCashCost = Math.round(annualCashCost / 12);
      const annualGeneralizedCost = Math.round(roundTripGen * commuteDaysPerWeek * commuteWeeksPerYear);
      const monthlyGeneralizedCost = Math.round(annualGeneralizedCost / 12);

      return {
        ...opt,
        drivenTotalKm,
        ownershipCost,
        timeCost,
        generalizedCost,
        monthlyCashCost,
        annualCashCost,
        monthlyGeneralizedCost,
        annualGeneralizedCost
      };
    });

    const hasEconomicLayer = ownershipCostPerKm > 0 || hourlyValue > 0;
    const activeSortKey = sortByGeneralized && hasEconomicLayer ? 'generalizedCost' : 'totalCost';

    const sorted = [...enrichedOptions].sort((a, b) => a[activeSortKey] - b[activeSortKey]);
    const minCostId = sorted[0]?.id;
    const maxCostId = sorted[sorted.length - 1]?.id;
    const fastestObj = [...sorted].sort((a, b) => a.durationMin - b.durationMin)[0];

    const badgedOptions = sorted.map((opt) => {
      const badges = [];
      if (opt.id === minCostId) {
        badges.push(activeSortKey === 'generalizedCost' ? 'EN EKONOMİK (GERÇEK)' : 'EN UCUZ (NAKİT)');
      }
      if (fastestObj && opt.id === fastestObj.id) badges.push('EN HIZLI');
      if (opt.id === 'park_and_ride') badges.push('PARK & DEVAM ET');
      if (opt.id === 'hybrid_bus_taxi') badges.push('EN DENGELİ');
      if (opt.id === maxCostId && sorted.length > 2) badges.push('EN PAHALI');
      return { ...opt, badges };
    });

    return {
      isIntraCity,
      fromCoord,
      toCoord,
      totalRawKm,
      totalRawMin,
      urbanSingleKm,
      highwaySingleKm,
      effCityCons,
      effHwyCons,
      unitSymbol,
      unitPrice,
      isElectric,
      evChargingInfo,
      carCo2Kg,
      transitCo2Kg,
      prCo2Kg,
      totalPax,
      parkingCost,
      activeParkZone,
      nearestOriginHub,
      nearestDestHub,
      tollDetectionSource,
      detectedTollCount: highwayTollsSingle.length,
      highwayTollsSingle,
      corridor,
      originTicket,
      destTicket,
      totalFuelUnits,
      fuelCost,
      cargoExtraFuelUnits,
      cargoFuelExtraCost,
      routeTireCost,
      cargoTons: safeCargoTons,
      options: badgedOptions
    };
  }, [
    fromCity,
    toCity,
    fromCoord,
    toCoord,
    osrmData,
    isRoundTrip,
    trafficLevel,
    drivingStyle,
    customCityCons,
    customHighwayCons,
    activeEngine,
    fuelPrices,
    effectiveAxleClass,
    liveTollGates,
    liveParkingZones,
    liveCityTransit,
    tollOverrides,
    parkingOverrides,
    corridorPriceOverrides,
    destParkingZoneId,
    destParkingHours,
    originPrHours,
    isNightParking,
    customHourlyParking,
    adultCount,
    childCount,
    discountedCount,
    extraLuggageCount,
    evStartSoc,
    enabledModes,
    routeWeightedFuelInfo,
    ownershipCostPerKm,
    hourlyValue,
    commuteDaysPerWeek,
    commuteWeeksPerYear,
    sortByGeneralized,
    cargoTons,
    vehicleTireBreakdown.tirePerKm
  ]);

  const activeOption = useMemo(() => {
    return (
      calculationResult.options.find((o) => o.id === selectedOptionId) ||
      calculationResult.options[0] ||
      null
    );
  }, [calculationResult.options, selectedOptionId]);

  // Adım 7 Hızlı Rota Animasyonu Önizlemesi için multimodal güzergâh
  const previewItinerary = useMemo(() => {
    return buildMultimodalItinerary({
      modeId: activeOption?.id || 'car_highway',
      option: activeOption,
      fromCity,
      toCity,
      fromLabel: `${fromCity} / ${fromDistrict} / ${fromNeighborhood}`,
      toLabel: `${toCity} / ${toDistrict} / ${toNeighborhood}`,
      fromCoord,
      toCoord,
      osrmDirections: osrmData,
      liveTollGates,
      highwayTollsSingle: calculationResult.highwayTollsSingle,
      nearestOriginHub: calculationResult.nearestOriginHub,
      nearestDestHub: calculationResult.nearestDestHub,
      originTicket: calculationResult.originTicket,
      destTicket: calculationResult.destTicket,
      corridor: calculationResult.corridor,
      calculationResult,
      trafficLevel,
      ownershipCostPerKm,
      isRoundTrip,
      adultCount,
      childCount,
      discountedCount,
      extraLuggageCount
    });
  }, [
    activeOption,
    fromCity,
    toCity,
    fromDistrict,
    toDistrict,
    fromNeighborhood,
    toNeighborhood,
    fromCoord,
    toCoord,
    osrmData,
    liveTollGates,
    calculationResult,
    trafficLevel,
    ownershipCostPerKm,
    isRoundTrip,
    adultCount,
    childCount,
    discountedCount,
    extraLuggageCount
  ]);

  const compareOption = useMemo(() => {
    return (
      calculationResult.options.find((o) => o.id === compareTargetId && o.id !== activeOption?.id) ||
      calculationResult.options.find((o) => o.id !== activeOption?.id) ||
      activeOption
    );
  }, [calculationResult.options, compareTargetId, activeOption]);

  const filteredComparisonOptions = useMemo(() => {
    if (modeCategoryFilter === 'all') return calculationResult.options;
    return calculationResult.options.filter((o) => o.group === modeCategoryFilter);
  }, [calculationResult.options, modeCategoryFilter]);

  const receiptText = useMemo(() => {
    if (!activeOption) return '';
    const dateLabel = formatShortDate(liveSyncMeta.fetchedAt);
    const lines = [
      '========================================',
      '        YOL PARASI MALİYET FİŞİ         ',
      `     ANLIK TARİFE · ${dateLabel}     `,
      '========================================',
      `KALKIŞ : ${fromCity} / ${fromDistrict} / ${fromNeighborhood}`,
      `VARIŞ  : ${toCity} / ${toDistrict} / ${toNeighborhood}`,
      `MESAFE : ~${Math.round(calculationResult.totalRawKm * (isRoundTrip ? 2 : 1))} km (${isRoundTrip ? 'Gidiş-Dönüş' : 'Tek Yön'})`,
      `YOLCU  : ${calculationResult.totalPax} Kişi (Yetişkin:${adultCount}, Çocuk:${childCount}, İnd:${discountedCount})`,
      `ARAÇ   : ${brand} ${model} (${activeEngine.name})`,
      ...(cargoTons > 0 || activeVehicleType !== 'car'
        ? [
            `YÜK    : ${cargoTons} ton (+${(calculationResult.cargoFuelExtraCost || 0).toLocaleString('tr-TR')} ₺ ek yakıt)`,
            `LASTİK : ${vehicleTireBreakdown.tireCount} adet (${tireSize}) · ~${(calculationResult.routeTireCost || 0).toLocaleString('tr-TR')} ₺ aşınma`
          ]
        : []),
      `SEÇİM  : ${activeOption.title}`,
      '----------------------------------------',
      ...activeOption.items.map((it) => `• ${it.label}: ${it.amount.toLocaleString('tr-TR')} ₺`),
      '----------------------------------------',
      `NAKİT TOPLAM : ${activeOption.totalCost.toLocaleString('tr-TR')} ₺`,
      `KİŞİ BAŞI    : ${activeOption.perPersonCost.toLocaleString('tr-TR')} ₺`,
      ...(cargoTons > 0
        ? [`TON BAŞI     : ${Math.round(activeOption.totalCost / cargoTons).toLocaleString('tr-TR')} ₺/ton`]
        : []),
      ...(activeOption.ownershipCost > 0
        ? [`AMORTİSMAN   : +${activeOption.ownershipCost.toLocaleString('tr-TR')} ₺ (${activeOption.drivenTotalKm} km × ${ownershipCostPerKm} ₺)`]
        : []),
      ...(activeOption.timeCost > 0
        ? [`ZAMAN DEĞERİ : +${activeOption.timeCost.toLocaleString('tr-TR')} ₺ (${hourlyValue} ₺/sa)`]
        : []),
      ...(activeOption.ownershipCost > 0 || activeOption.timeCost > 0
        ? [`GERÇEK MALİYET: ${activeOption.generalizedCost.toLocaleString('tr-TR')} ₺`]
        : []),
      ...(isRegularCommute
        ? [`YILLIK TAHMİN: ${activeOption.annualGeneralizedCost.toLocaleString('tr-TR')} ₺/yıl (${commuteDaysPerWeek} gün × ${commuteWeeksPerYear} hf)`]
        : []),
      `TAHMİNİ SÜRE : ${Math.floor(activeOption.durationMin / 60)} sa ${activeOption.durationMin % 60} dk`,
      `KARBON İZİ   : ${activeOption.co2Kg} kg CO2`,
      '========================================'
    ];
    return lines.join('\n');
  }, [
    activeOption,
    liveSyncMeta.fetchedAt,
    fromCity,
    fromDistrict,
    fromNeighborhood,
    toCity,
    toDistrict,
    toNeighborhood,
    calculationResult.totalRawKm,
    calculationResult.totalPax,
    calculationResult.cargoFuelExtraCost,
    calculationResult.routeTireCost,
    isRoundTrip,
    adultCount,
    childCount,
    discountedCount,
    brand,
    model,
    activeEngine.name,
    activeVehicleType,
    cargoTons,
    vehicleTireBreakdown.tireCount,
    tireSize,
    ownershipCostPerKm,
    hourlyValue,
    isRegularCommute,
    commuteDaysPerWeek,
    commuteWeeksPerYear
  ]);

  const handleSaveCurrentRoute = () => {
    const entry = {
      id: Date.now(),
      label: `${fromCity} (${fromNeighborhood}) → ${toCity} (${toNeighborhood})`,
      fromCity,
      fromDistrict,
      fromNeighborhood,
      toCity,
      toDistrict,
      toNeighborhood,
      bestPrice: calculationResult.options[0]?.totalCost || 0,
      date: new Date().toLocaleDateString('tr-TR')
    };
    setSavedRoutes((prev) => [entry, ...prev.slice(0, 9)]);
  };

  const handleCopyReceipt = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(receiptText).catch(() => {});
    }
    setCopiedReceipt(true);
    setTimeout(() => setCopiedReceipt(false), 2200);
  };

  const handleCopyShareUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('fromCity', fromCity);
    url.searchParams.set('toCity', toCity);
    if (activeOption?.id) url.searchParams.set('mode', activeOption.id);
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(url.toString()).catch(() => {});
    }
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2200);
  };

  const handleExportSavedRoutes = () => {
    const blob = new Blob([JSON.stringify(savedRoutes, null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = 'yolparasi-favori-rotalar.json';
    a.click();
    URL.revokeObjectURL(href);
  };

  const handleImportSavedRoutes = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '[]'));
        if (Array.isArray(parsed)) {
          setSavedRoutes((prev) => [...parsed, ...prev].slice(0, 15));
        }
      } catch {
        setApiNotice('JSON dosyası okunamadı; geçerli bir rota yedeği seçin.');
      }
    };
    reader.readAsText(file);
  };

  const getBookingDeepLink = (optionId) => {
    if (optionId === 'intercity_train') {
      return { label: 'TCDD E-Bilet Ara', url: 'https://ebilet.tcddtasimacilik.gov.tr/' };
    }
    if (optionId === 'sea_bus') {
      return { label: 'BUDO Sefer & Bilet', url: 'https://budo.burulas.com.tr/' };
    }
    if (optionId === 'intercity_flight') {
      return { label: 'Uçak Bileti Karşılaştır', url: 'https://www.turkishairlines.com/tr-tr/' };
    }
    if (
      optionId === 'public_transit' ||
      optionId === 'park_and_ride' ||
      optionId === 'hybrid_bus_taxi'
    ) {
      return { label: 'Otobüs Seferleri (Obilet)', url: 'https://www.obilet.com/otobus-bileti' };
    }
    return null;
  };

  // ==========================================================================
  // RENDER — YOL PARASI
  // ==========================================================================
  return (
    <div
      className={`min-h-screen pb-28 transition-colors ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* ÜST BAŞLIK & ANLIK CANLI VERİ ÇUBUĞU */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md ${
          darkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white/90 border-slate-200'
        }`}
      >
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black shadow-lg shadow-emerald-600/20 shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-sm sm:text-base tracking-tight flex items-center gap-1.5 flex-wrap">
                <span>Yol Parası</span>
                <span
                  title={
                    liveSyncMeta.liveModules.length > 0
                      ? `Canlı Modüller: ${liveSyncMeta.liveModules.join(', ')}`
                      : 'Anlık fiyat bağlantısı kontrol ediliyor'
                  }
                  className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold inline-flex items-center gap-1 ${
                    liveSyncMeta.loading
                      ? 'bg-sky-500/15 text-sky-400'
                      : liveSyncMeta.liveModules.length > 0
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  <Radio className={`w-3 h-3 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
                  {liveSyncMeta.loading
                    ? 'Anlık Çekiliyor...'
                    : liveSyncMeta.liveModules.length > 0
                    ? `CANLI · ${formatClockTime(liveSyncMeta.fetchedAt)}`
                    : 'Yedek Tarife'}
                </span>
              </div>
              <div className="text-[11px] opacity-70 truncate max-w-[200px] sm:max-w-md">
                {fromCity} ({fromDistrict}) → {toCity} ({toDistrict})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: true, overrideUserFuel: true })}
              disabled={liveSyncMeta.loading}
              title="Akaryakıt, Köprü, Otopark ve Otobüs/Metro fiyatlarını şimdi canlı çek"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1 border ${
                darkMode
                  ? 'bg-slate-900 border-slate-700 text-emerald-400 hover:border-emerald-500/60'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Anlık Çek</span>
            </button>

            <button
              onClick={() => setActiveNavTab('wizard')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                activeNavTab === 'wizard'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : darkMode
                  ? 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-700'
                  : 'bg-slate-100 border border-slate-200 text-slate-700'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Rota Sihirbazı</span>
            </button>

            <button
              onClick={() => {
                setNavInitialSubMode('taximeter');
                setActiveNavTab('navigation');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                activeNavTab === 'navigation'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : darkMode
                  ? 'bg-slate-900 border border-slate-800 text-sky-400 hover:border-sky-500/50'
                  : 'bg-sky-50 border border-sky-200 text-sky-700'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Canlı Navigasyon</span>
            </button>

            <button
              onClick={() => setActiveNavTab('prices')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                activeNavTab === 'prices'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : darkMode
                  ? 'bg-slate-900 border border-slate-800 text-amber-400 hover:border-amber-500/40'
                  : 'bg-amber-50 border border-amber-200 text-amber-700'
              }`}
            >
              <Tag className="w-3.5 h-3.5" /> Fiyatlar
            </button>

            <button
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Tema Değiştir"
              className={`p-2 rounded-xl border transition ${
                darkMode
                  ? 'bg-slate-900 border-slate-800 text-amber-400'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 7 Adımlı İlerleme Şeridi */}
        {activeNavTab === 'wizard' && (
          <div className="max-w-4xl mx-auto px-4 pb-2.5 overflow-x-auto">
            <div className="flex items-center gap-1.5 min-w-max">
              {WIZARD_STEPS.map((s) => {
                const isCurrent = step === s.id;
                const isDone = step > s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => setStep(s.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 ${
                      isCurrent
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : isDone
                        ? darkMode
                          ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : darkMode
                        ? 'bg-slate-900 text-slate-400 hover:text-slate-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {isDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {s.shortTitle}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* ====================================================================== */}
      {/* CANLI NAVİGASYON & TAKSİMETRE SEKMESİ                                  */}
      {/* ====================================================================== */}
      {activeNavTab === 'navigation' && (
        <LiveNavigationView
          darkMode={darkMode}
          fromCity={fromCity}
          toCity={toCity}
          fromDistrict={fromDistrict}
          toDistrict={toDistrict}
          fromLabel={`${fromCity} / ${fromDistrict} / ${fromNeighborhood}`}
          toLabel={`${toCity} / ${toDistrict} / ${toNeighborhood}`}
          fromCoord={fromCoord}
          toCoord={toCoord}
          osrmDirections={osrmData}
          liveTollGates={liveTollGates}
          calculationResult={calculationResult}
          selectedOptionId={selectedOptionId}
          setSelectedOptionId={setSelectedOptionId}
          trafficLevel={trafficLevel}
          ownershipCostPerKm={ownershipCostPerKm}
          isRoundTrip={isRoundTrip}
          adultCount={adultCount}
          childCount={childCount}
          discountedCount={discountedCount}
          extraLuggageCount={extraLuggageCount}
          vehicleType={activeVehicleType}
          initialSubMode={navInitialSubMode}
          onBackToWizard={() => setActiveNavTab('wizard')}
        />
      )}

      {/* ====================================================================== */}
      {/* FİYATLAR SEKMESİ (ANLIK CANLI KAYNAKLAR + MANUEL DÜZENLEME)            */}
      {/* ====================================================================== */}
      {activeNavTab === 'prices' && (
        <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                Yol Parası • Anlık Canlı Tarife Merkezi ({formatShortDate(liveSyncMeta.fetchedAt)})
              </span>
              <h1 className="text-xl sm:text-2xl font-black mt-0.5 flex items-center gap-2">
                <Tag className="w-6 h-6 text-amber-400" />
                Anlık Çekilen Güncel Fiyatlar
              </h1>
              <p className="text-xs opacity-75 mt-0.5">
                Akaryakıt, EV şarj, KGM köprü-otoyol, İSPARK otopark ve otobüs/metro fiyatları gerçek kaynaklardan anlık çekilir ve hesaplamaya doğrudan yansır.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: true, overrideUserFuel: true })
                }
                disabled={liveSyncMeta.loading}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black flex items-center gap-1.5"
              >
                <RefreshCw className={`w-4 h-4 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
                Tümünü Anlık Güncelle
              </button>
              <button
                onClick={() => setActiveNavTab('wizard')}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5"
              >
                Hesaplamaya Dön <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CANLI VERİ KAYNAKLARI DURUM ŞERİDİ */}
          <section
            className={`p-4 rounded-2xl border space-y-2.5 ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold flex items-center gap-1.5 text-emerald-400">
                <Radio className="w-4 h-4" /> Canlı Veri Kaynakları Durumu
              </span>
              <span className="text-[11px] opacity-70">
                Son Senkronizasyon: <b>{formatClockTime(liveSyncMeta.fetchedAt)}</b>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-[11px]">
              {[
                { label: 'Akaryakıt (81 İl)', info: liveSyncMeta.sources.fuel },
                { label: 'EV Şarj (AC/DC)', info: liveSyncMeta.sources.ev },
                { label: 'Köprü & Otoyol', info: liveSyncMeta.sources.tolls },
                { label: 'İSPARK Otopark', info: liveSyncMeta.sources.parking },
                { label: 'Otobüs & Metro', info: liveSyncMeta.sources.transit }
              ].map((src) => (
                <div
                  key={src.label}
                  className={`p-2.5 rounded-xl border space-y-1 ${
                    darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold truncate">{src.label}</span>
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                        src.info?.live
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-amber-500/20 text-amber-400'
                      }`}
                    >
                      {src.info?.live ? 'CANLI' : 'YEDEK'}
                    </span>
                  </div>
                  {src.info?.sourceUrl ? (
                    <a
                      href={src.info.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-sky-400 hover:underline flex items-center gap-1 truncate"
                    >
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{src.info.sourceName}</span>
                    </a>
                  ) : (
                    <div className="text-[10px] opacity-70 truncate">{src.info?.sourceName}</div>
                  )}
                </div>
              ))}
            </div>
            {liveSyncMeta.error && (
              <div className="text-[11px] text-amber-400 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" /> {liveSyncMeta.error}
              </div>
            )}
          </section>

          {/* Alt Sekme Seçiciler */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'fuel', label: '1. Yakıt & EV Şarj', icon: Fuel },
              { id: 'tolls_parking', label: '2. Otopark, Yol & Köprü', icon: ShieldCheck },
              { id: 'transit', label: '3. Otobüs, Metro & Tren', icon: Train },
              { id: 'vehicle_tire', label: '4. Araç & Lastik', icon: Disc }
            ].map((tab) => {
              const IconComp = tab.icon;
              const isAct = pricesSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setPricesSubTab(tab.id)}
                  className={`p-3 rounded-xl border text-left transition flex items-center gap-2 text-xs font-extrabold ${
                    isAct
                      ? 'bg-amber-600 border-amber-500 text-white shadow-md'
                      : darkMode
                      ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <IconComp className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ALT SEKME 1: AKARYAKIT & ELEKTRİK ŞARJ */}
          {pricesSubTab === 'fuel' && (
            <section
              className={`p-5 rounded-2xl border space-y-5 ${
                darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-emerald-400 flex items-center gap-1.5">
                    <Fuel className="w-4 h-4" /> Canlı Pompa &amp; Şarj Birim Fiyatları ({fromCity}
                    {fromCity !== toCity ? ` → ${toCity}` : ''})
                  </h2>
                  <p className="text-[11px] opacity-70">
                    Kaynak: <b>{liveSyncMeta.sources.fuel.sourceName}</b>
                    {liveSyncMeta.sources.fuel.liveDate ? ` · Tarih: ${liveSyncMeta.sources.fuel.liveDate}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() =>
                      syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: true, overrideUserFuel: true })
                    }
                    disabled={liveSyncMeta.loading}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
                    Pompa Fiyatlarını Anlık Çek
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  { key: 'benzin', label: 'Kurşunsuz Benzin (95)', unit: '₺/L' },
                  { key: 'motorin', label: 'Motorin (Dizel)', unit: '₺/L' },
                  { key: 'lpg', label: 'Otogaz (LPG)', unit: '₺/L' },
                  { key: 'elektrik_ac', label: 'Elektrik AC Şarj', unit: '₺/kWh' },
                  { key: 'elektrik_dc', label: 'Elektrik DC Hızlı Şarj', unit: '₺/kWh' }
                ].map((f) => (
                  <div
                    key={f.key}
                    className={`p-3 rounded-xl border space-y-1.5 ${
                      darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="text-[11px] font-bold opacity-75">{f.label}</div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.05"
                        value={fuelPrices[f.key] ?? DEFAULT_FUEL_PRICES[f.key]}
                        onChange={(e) => {
                          setFuelManuallyEdited(true);
                          setFuelPrices((prev) => ({
                            ...prev,
                            [f.key]: Number(e.target.value)
                          }));
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg text-sm font-black border ${
                          darkMode ? 'bg-slate-900 border-slate-700 text-emerald-400' : 'bg-white border-slate-300'
                        }`}
                      />
                      <span className="text-[11px] font-bold opacity-70">{f.unit}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Canlı Çekilen Marka Dağılımı (Kalkış İli) */}
              {liveOriginFuel?.brands?.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold opacity-85">
                      {fromCity} Anlık Dağıtıcı Pompa Fiyatları (Tek Tıkla Uygula)
                    </span>
                    <a
                      href={liveOriginFuel.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-sky-400 hover:underline flex items-center gap-1"
                    >
                      Kaynağa Git <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                    {liveOriginFuel.brands.slice(0, 8).map((b) => (
                      <button
                        key={b.brand}
                        onClick={() => {
                          setFuelManuallyEdited(true);
                          setFuelPrices((prev) => ({
                            ...prev,
                            benzin: b.benzin ?? prev.benzin,
                            motorin: b.motorin ?? prev.motorin,
                            lpg: b.lpg ?? prev.lpg
                          }));
                        }}
                        className={`p-3 rounded-xl border text-left transition ${
                          darkMode
                            ? 'bg-slate-950/80 border-slate-800 hover:border-emerald-500/50'
                            : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        <div className="font-black text-emerald-400 flex items-center justify-between">
                          <span>{b.brand}</span>
                          {b.date && <span className="text-[10px] opacity-60 font-normal">{b.date}</span>}
                        </div>
                        <div className="text-[11px] opacity-80 mt-1 space-y-0.5">
                          <div>Benzin: <b>{b.benzin ? `${b.benzin.toFixed(2)} ₺` : '—'}</b></div>
                          <div>Motorin: <b>{b.motorin ? `${b.motorin.toFixed(2)} ₺` : '—'}</b></div>
                          <div>LPG: <b>{b.lpg ? `${b.lpg.toFixed(2)} ₺` : '—'}</b></div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Canlı Çekilen EV Şarj Operatörleri */}
              {liveEvData?.operators?.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-800/60">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-sky-400 flex items-center gap-1.5">
                      <Zap className="w-4 h-4" /> Canlı EV Şarj İstasyonu Tarifeleri (Tek Tıkla Uygula)
                    </span>
                    <a
                      href={liveEvData.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-sky-400 hover:underline flex items-center gap-1"
                    >
                      {liveEvData.sourceName} <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                    {liveEvData.operators.map((op) => (
                      <button
                        key={op.operator}
                        onClick={() => {
                          setFuelManuallyEdited(true);
                          setFuelPrices((prev) => ({
                            ...prev,
                            elektrik_ac: op.ac ?? prev.elektrik_ac,
                            elektrik_dc: op.dc ?? prev.elektrik_dc
                          }));
                        }}
                        className={`p-3 rounded-xl border text-left transition ${
                          darkMode
                            ? 'bg-slate-950/80 border-slate-800 hover:border-sky-500/50'
                            : 'bg-slate-50 border-slate-200 hover:border-sky-400'
                        }`}
                      >
                        <div className="font-black text-sky-400">{op.operator}</div>
                        <div className="text-[11px] opacity-85 mt-1">
                          AC: <b>{op.ac ? `${op.ac.toFixed(2)} ₺` : 'Yok'}</b> · DC:{' '}
                          <b>{op.dc ? `${op.dc.toFixed(2)} ₺` : '—'}</b>
                          {op.dcHigh && op.dcHigh !== op.dc ? `–${op.dcHigh.toFixed(2)} ₺` : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ALT SEKME 2: OTOPARK, YOL & KÖPRÜ GEÇİŞ ÜCRETLERİ */}
          {pricesSubTab === 'tolls_parking' && (
            <div className="space-y-4">
              <section
                className={`p-5 rounded-2xl border space-y-3 ${
                  darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-amber-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" /> Canlı KGM Köprü, Tünel &amp; Otoyol Ücretleri ({effectiveAxleClass}. Sınıf Aks)
                    </h2>
                    <p className="text-[11px] opacity-70">
                      Kaynak: {liveSyncMeta.sources.tolls.sourceName} · Durum:{' '}
                      <b>{liveSyncMeta.sources.tolls.live ? 'CANLI ÇEKİLDİ' : 'Yedek Tarife'}</b>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setTollOverrides({});
                        syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: true });
                      }}
                      disabled={liveSyncMeta.loading}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
                      KGM Tarifesini Anlık Çek
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {liveTollGates.map((gate) => {
                    const officialVal = gate.prices[effectiveAxleClass] ?? gate.prices[1];
                    const activeVal =
                      tollOverrides[gate.id] !== undefined && tollOverrides[gate.id] !== ''
                        ? Number(tollOverrides[gate.id])
                        : officialVal;
                    return (
                      <div
                        key={gate.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div>
                          <div className="font-bold">{gate.name}</div>
                          <div className="text-[10px] opacity-65">Canlı Tarife: {officialVal} ₺</div>
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={activeVal}
                            onChange={(e) =>
                              setTollOverrides((prev) => ({ ...prev, [gate.id]: e.target.value }))
                            }
                            className={`w-20 px-2.5 py-1.5 rounded-lg text-right font-black border ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-amber-300' : 'bg-white border-slate-300'
                            }`}
                          />
                          <span className="text-xs font-bold">₺</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section
                className={`p-5 rounded-2xl border space-y-3 ${
                  darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-rose-400 flex items-center gap-1.5">
                      <ParkingSquare className="w-4 h-4" /> Canlı İSPARK &amp; Belediye Otopark Tarifeleri
                    </h2>
                    <p className="text-[11px] opacity-70">
                      Kaynak: {liveSyncMeta.sources.parking.sourceName} · Durum:{' '}
                      <b>{liveSyncMeta.sources.parking.live ? 'CANLI ÇEKİLDİ' : 'Yedek Tarife'}</b>
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setParkingOverrides({});
                      syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: true });
                    }}
                    disabled={liveSyncMeta.loading}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
                    Otoparkları Anlık Çek
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  {liveParkingZones.map((z) => (
                    <div
                      key={z.id}
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                        darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <div className="font-bold">{z.name}</div>
                        <div className="text-[10px] opacity-70">
                          Kademeli (1s / 2s / 4s / 8s / 24s): {z.rates.join(' ₺ · ')} ₺
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] opacity-70">Özel Saatlik:</span>
                        <input
                          type="number"
                          placeholder="Kademeli"
                          value={parkingOverrides[z.id] ?? ''}
                          onChange={(e) =>
                            setParkingOverrides((prev) => ({ ...prev, [z.id]: e.target.value }))
                          }
                          className={`w-24 px-2 py-1.5 rounded-lg text-right font-black border ${
                            darkMode ? 'bg-slate-900 border-slate-700 text-rose-300' : 'bg-white border-slate-300'
                          }`}
                        />
                        <span className="text-xs font-bold">₺/sa</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ALT SEKME 3: OTOBÜS, METRO, TREN (YHT) & UÇAK BİLET FİYATLARI */}
          {pricesSubTab === 'transit' && (
            <div className="space-y-4">
              {/* CANLI BÜYÜKŞEHİR OTOBÜS & METRO TARİFELERİ */}
              <section
                className={`p-5 rounded-2xl border space-y-4 ${
                  darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-sky-400 flex items-center gap-1.5">
                      <Bus className="w-4 h-4" /> Canlı Şehir İçi Otobüs &amp; Metro Tarifeleri (Resmi Kurumlar)
                    </h2>
                    <p className="text-[11px] opacity-70">
                      İETT/İstanbulkart, BURULAŞ/BursaRay, Ankara EGO ve İzmirim Kart resmi sayfalarından anlık çekilir.
                    </p>
                  </div>
                  <button
                    onClick={() => syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: true })}
                    disabled={liveSyncMeta.loading}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
                    Otobüs / Metro Anlık Çek
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {Object.entries(liveCityTransit).map(([cityName, info]) => (
                    <div
                      key={cityName}
                      className={`p-3.5 rounded-xl border space-y-1.5 ${
                        darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-sm">{cityName}</span>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded ${
                            info.live
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-amber-500/20 text-amber-400'
                          }`}
                        >
                          {info.live ? 'RESMİ CANLI' : 'YEDEK'}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-75">{info.agency}</div>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <div>
                          <span className="opacity-70">Tam Biniş: </span>
                          <b className="text-emerald-400 text-sm">{Number(info.singleTicket).toFixed(2)} ₺</b>
                        </div>
                        {info.discountedTicket && (
                          <div>
                            <span className="opacity-70">Öğrenci/İnd.: </span>
                            <b>{Number(info.discountedTicket).toFixed(2)} ₺</b>
                          </div>
                        )}
                      </div>
                      {info.tramTicket && (
                        <div className="text-[10px] opacity-70">
                          Tramvay: {info.tramTicket.toFixed(2)} ₺ · Kısa Hat: {info.shortBusTicket?.toFixed(2)} ₺ · Uzun Hat:{' '}
                          {info.longBusTicket?.toFixed(2)} ₺
                        </div>
                      )}
                      {info.sourceUrl && (
                        <a
                          href={info.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-400 hover:underline pt-0.5"
                        >
                          <ExternalLink className="w-3 h-3" /> Resmi Tarife Sayfası
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* ŞEHİRLER ARASI & MANUEL BİLET OVERRIDE */}
              <section
                className={`p-5 rounded-2xl border space-y-4 ${
                  darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-emerald-400 flex items-center gap-1.5">
                      <Train className="w-4 h-4" /> Aktif Rota Bilet Fiyatları ({fromCity} → {toCity})
                    </h2>
                    <p className="text-[11px] opacity-70">
                      İsterseniz herhangi bir kalemi kendi gördüğünüz kampanyalı bilet fiyatıyla geçersiz kılabilirsiniz.
                    </p>
                  </div>

                  <button
                    onClick={() =>
                      setCorridorPriceOverrides({
                        bus: '',
                        train: '',
                        seabus: '',
                        flight: '',
                        originCityTicket: '',
                        destCityTicket: ''
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
                  >
                    Canlı / Varsayılan Tarifeye Dön
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {[
                    {
                      key: 'bus',
                      label: `Şehirler Arası Otobüs (${fromCity}–${toCity})`,
                      defaultVal: calculationResult.corridor.bus.price,
                      searchUrl: `https://www.obilet.com/otobus-bileti`
                    },
                    {
                      key: 'train',
                      label: `TCDD YHT Hızlı Tren (${fromCity}–${toCity})`,
                      defaultVal: calculationResult.corridor.train.price || 990,
                      searchUrl: `https://ebilet.tcddtasimacilik.gov.tr/`
                    },
                    {
                      key: 'flight',
                      label: `İç Hat Uçak Bileti (${fromCity}–${toCity})`,
                      defaultVal: calculationResult.corridor.flight.price || 2450,
                      searchUrl: `https://www.turkishairlines.com/tr-tr/`
                    },
                    {
                      key: 'seabus',
                      label: 'Deniz Otobüsü (BUDO / İDO)',
                      defaultVal: calculationResult.corridor.seabus.price || 720,
                      searchUrl: 'https://budo.burulas.com.tr/tr/Budo/TicketPrice'
                    },
                    {
                      key: 'originCityTicket',
                      label: `${fromCity} Şehir İçi Metro/Otobüs Biniş`,
                      defaultVal: getCitySingleTicketPrice(fromCity, liveCityTransit),
                      searchUrl: liveCityTransit[fromCity]?.sourceUrl || 'https://www.google.com/search?q=toplu+tasima+ucretleri+2026'
                    },
                    {
                      key: 'destCityTicket',
                      label: `${toCity} Şehir İçi Metro/Otobüs Biniş`,
                      defaultVal: getCitySingleTicketPrice(toCity, liveCityTransit),
                      searchUrl: liveCityTransit[toCity]?.sourceUrl || 'https://www.google.com/search?q=toplu+tasima+ucretleri+2026'
                    }
                  ].map((item) => (
                    <div
                      key={item.key}
                      className={`p-3.5 rounded-xl border space-y-2 ${
                        darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="font-bold">{item.label}</div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          placeholder={`${item.defaultVal}`}
                          value={corridorPriceOverrides[item.key]}
                          onChange={(e) =>
                            setCorridorPriceOverrides((prev) => ({
                              ...prev,
                              [item.key]: e.target.value
                            }))
                          }
                          className={`w-full px-2.5 py-2 rounded-lg text-sm font-black border ${
                            darkMode ? 'bg-slate-900 border-slate-700 text-emerald-300' : 'bg-white border-slate-300'
                          }`}
                        />
                        <span className="font-bold">₺</span>
                      </div>
                      <a
                        href={item.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" /> Canlı Bilet / Tarife Sayfası
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ALT SEKME 4: ARAÇ DEĞERİ & LASTİK */}
          {pricesSubTab === 'vehicle_tire' && (
            <section
              className={`p-5 rounded-2xl border space-y-4 ${
                darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-sky-400 flex items-center gap-1.5">
                    <Disc className="w-4 h-4" /> Araç Piyasa Değeri &amp; 4 Lastik Fiyatından Gerçek Km Maliyeti
                  </h2>
                  <p className="text-[11px] opacity-75">
                    Seçili aracınız (<b>{brand} {model} {yearGroup}</b>) ve lastik ebadına göre km başı yıpranma tutarı otomatik hesaplanır.
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSyncOwnershipFromMarket}
                    onChange={(e) => setAutoSyncOwnershipFromMarket(e.target.checked)}
                    className="accent-emerald-500 w-4 h-4"
                  />
                  Hesaplamaya Otomatik Uygula ({vehicleTireBreakdown.totalPerKm.toFixed(2)} ₺/km)
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(
                    `2026 ${brand} ${model} ${yearGroup} ${activeEngine.name} güncel fiyatı`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" /> Google'da Araç Fiyatını Ara ({brand} {model})
                </a>

                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(
                    `2026 ${tireSize} 4 mevsim yaz lastik fiyatları continental goodyear lassa petlas`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold flex items-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" /> Google'da Lastik Fiyatını Ara ({tireSize})
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className={`p-3.5 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <label className="text-[11px] font-bold opacity-75 block">Araç Güncel Piyasa / Liste Fiyatı (₺)</label>
                  <input
                    type="number"
                    step="10000"
                    value={vehicleMarketPrice}
                    onChange={(e) => setVehicleMarketPrice(Math.max(0, Number(e.target.value)))}
                    className={`w-full px-3 py-2 rounded-lg text-sm font-black border ${darkMode ? 'bg-slate-900 border-slate-700 text-sky-300' : 'bg-white border-slate-300'}`}
                  />
                  <div className="text-[10px] opacity-65">Amortisman Payı: <b>{vehicleTireBreakdown.depPerKm.toFixed(2)} ₺/km</b></div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <label className="text-[11px] font-bold opacity-75 block">Yıllık Değer Kaybı Oranı (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="30"
                    value={annualDepreciationPct}
                    onChange={(e) => setAnnualDepreciationPct(Math.max(0, Number(e.target.value)))}
                    className={`w-full px-3 py-2 rounded-lg text-sm font-black border ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'}`}
                  />
                  <div className="text-[10px] opacity-65">Ortalama yıllık reel aşınma: %7 – %10</div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <label className="text-[11px] font-bold opacity-75 block">Yıllık Ortalama Kullanım (km)</label>
                  <input
                    type="number"
                    step="1000"
                    min="1000"
                    value={annualKmDriven}
                    onChange={(e) => setAnnualKmDriven(Math.max(1000, Number(e.target.value)))}
                    className={`w-full px-3 py-2 rounded-lg text-sm font-black border ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'}`}
                  />
                  <div className="text-[10px] opacity-65">Türkiye binek araç ortalaması: 15.000–20.000 km</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <div className={`p-3.5 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <label className="text-[11px] font-bold opacity-75 block">Lastik Ebadı (Binek / Kamyon / Otobüs)</label>
                  <select
                    value={tireSize}
                    onChange={(e) => {
                      const sz = e.target.value;
                      setTireSize(sz);
                      const found = TIRE_CATALOG.find((t) => t.size === sz);
                      if (found) {
                        setTireUnitPrice(found.unitPrice);
                        setTireCount(found.count);
                        setTireLifeKm(found.lifeKm);
                      }
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-bold border ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'}`}
                  >
                    {TIRE_CATALOG.map((t) => (
                      <option key={t.size} value={t.size}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <label className="text-[11px] font-bold opacity-75 block">Lastik Adedi (4 / 6 / 10 / 12)</label>
                  <input
                    type="number"
                    min="2"
                    max="18"
                    value={tireCount}
                    onChange={(e) => setTireCount(Math.max(2, Number(e.target.value)))}
                    className={`w-full px-2.5 py-2 rounded-lg text-sm font-black border ${darkMode ? 'bg-slate-900 border-slate-700 text-amber-300' : 'bg-white border-slate-300'}`}
                  />
                  <div className="text-[10px] opacity-65">Binek: 4 · Otobüs: 6 · Kırkayak: 10 · TIR: 12</div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <label className="text-[11px] font-bold opacity-75 block">1 Adet Lastik Fiyatı (₺)</label>
                  <input
                    type="number"
                    step="100"
                    value={tireUnitPrice}
                    onChange={(e) => setTireUnitPrice(Math.max(0, Number(e.target.value)))}
                    className={`w-full px-2.5 py-2 rounded-lg text-sm font-black border ${darkMode ? 'bg-slate-900 border-slate-700 text-sky-300' : 'bg-white border-slate-300'}`}
                  />
                  <div className="text-[10px] opacity-65">
                    {vehicleTireBreakdown.tireCount} Lastik Takım: <b>{vehicleTireBreakdown.tireSetTotal.toLocaleString('tr-TR')} ₺</b> ({vehicleTireBreakdown.tirePerKm.toFixed(2)} ₺/km)
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <label className="text-[11px] font-bold opacity-75 block">Lastik Ömrü (km)</label>
                  <input
                    type="number"
                    step="5000"
                    value={tireLifeKm}
                    onChange={(e) => setTireLifeKm(Math.max(10000, Number(e.target.value)))}
                    className={`w-full px-2.5 py-2 rounded-lg text-sm font-black border ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'}`}
                  />
                  <div className="text-[10px] opacity-65">Binek ~45 bin · TIR/Otobüs ~130 bin km</div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <label className="text-[11px] font-bold opacity-75 block">Periyodik Bakım ({maintenanceIntervalKm.toLocaleString('tr-TR')} km)</label>
                  <input
                    type="number"
                    step="500"
                    value={periodicMaintenanceCost}
                    onChange={(e) => setPeriodicMaintenanceCost(Math.max(0, Number(e.target.value)))}
                    className={`w-full px-2.5 py-2 rounded-lg text-sm font-black border ${darkMode ? 'bg-slate-900 border-slate-700 text-emerald-300' : 'bg-white border-slate-300'}`}
                  />
                  <div className="text-[10px] opacity-65">Bakım Payı: <b>{vehicleTireBreakdown.maintPerKm.toFixed(2)} ₺/km</b></div>
                </div>
              </div>

              <div className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${darkMode ? 'bg-sky-950/30 border-sky-500/40' : 'bg-sky-50 border-sky-200'}`}>
                <div className="text-xs space-y-0.5">
                  <div className="font-black text-sky-400">Hesaplanan Toplam Araç Yıpranma + Lastik + Bakım Maliyeti:</div>
                  <div className="text-[11px] opacity-80">
                    Amortisman ({vehicleTireBreakdown.depPerKm.toFixed(2)} ₺) + Lastik ({vehicleTireBreakdown.tirePerKm.toFixed(2)} ₺) + Bakım ({vehicleTireBreakdown.maintPerKm.toFixed(2)} ₺)
                  </div>
                </div>
                <div className="text-2xl font-black text-sky-400">
                  {vehicleTireBreakdown.totalPerKm.toFixed(2)} ₺ / km
                </div>
              </div>
            </section>
          )}
        </main>
      )}

      {/* ====================================================================== */}
      {/* 7 ADIMLI ROTA SİHİRBAZI                                                */}
      {/* ====================================================================== */}
      {activeNavTab === 'wizard' && (
        <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
          {apiNotice && (
            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /> {apiNotice}
              </span>
              <button onClick={() => setApiNotice('')} className="text-[11px] font-bold underline">
                Kapat
              </button>
            </div>
          )}

          {/* CANLI ÖZET ŞERİDİ (ANLIK ÇEKİLEN AKARYAKIT & METRO BİNİŞ ÖNİZLEMESİ) */}
          <div
            className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
              darkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-extrabold text-emerald-400 flex items-center gap-1">
                <Radio className="w-3.5 h-3.5" /> {fromCity} Anlık:
              </span>
              <span>Benzin <b>{Number(fuelPrices.benzin).toFixed(2)} ₺</b></span>
              <span>Motorin <b>{Number(fuelPrices.motorin).toFixed(2)} ₺</b></span>
              <span>LPG <b>{Number(fuelPrices.lpg).toFixed(2)} ₺</b></span>
              <span>Metro/Otobüs <b>{calculationResult.originTicket.toFixed(2)} ₺</b></span>
            </div>
            <button
              onClick={() => setActiveNavTab('prices')}
              className="text-amber-400 font-extrabold hover:underline shrink-0"
            >
              Tüm Canlı Tarifeler →
            </button>
          </div>

          {/* ADIM 1: NEREDEN? */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-500">
                  Adım 1 / 7 • Kalkış Noktası
                </span>
                <h1 className="text-xl sm:text-2xl font-black mt-0.5 flex items-center gap-2">
                  <MapPin className="w-6 h-6 text-emerald-500" />
                  Nereden Yola Çıkıyorsunuz?
                </h1>
                <p className="text-xs opacity-70 mt-1">
                  İl, ilçe ve mahalle seçin ya da açık adres/mahalle aratarak tam nokta belirleyin. Seçtiğiniz ilin akaryakıt ve toplu taşıma fiyatları anlık çekilir.
                </p>
              </div>

              <section className={`p-5 rounded-2xl border space-y-4 ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400 mb-1.5">
                    Konum Servisinden Otomatik Doldur (GPS veya Canlı Adres Ara)
                  </div>
                  <LocationAutocomplete
                    key="loc-from"
                    side="from"
                    darkMode={darkMode}
                    accentColor="emerald"
                    currentCoord={fromCoord}
                    onSelectLocation={(loc) => handleAutoFillLocation('from', loc)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Kalkış İli (81 İl)</label>
                    <select
                      value={fromCity}
                      onChange={(e) => handleSelectFromCity(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {TURKEY_PROVINCES.map((p) => (
                        <option key={p.code} value={p.name}>
                          {p.name} ({p.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Kalkış İlçesi</label>
                    <select
                      value={fromDistrict}
                      onChange={(e) => {
                        const d = e.target.value;
                        setFromDistrict(d);
                        setFromNeighborhood(getNeighborhoodsForDistrict(fromCity, d)[0]);
                        setFromCustomCoord(null);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {getDistrictsForProvince(fromCity).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                      {!getDistrictsForProvince(fromCity).includes(fromDistrict) && (
                        <option value={fromDistrict}>{fromDistrict}</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Kalkış Mahallesi / Adres</label>
                    <select
                      value={fromNeighborhood}
                      onChange={(e) => {
                        setFromNeighborhood(e.target.value);
                        setFromCustomCoord(null);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {getNeighborhoodsForDistrict(fromCity, fromDistrict).map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                      {!getNeighborhoodsForDistrict(fromCity, fromDistrict).includes(fromNeighborhood) && (
                        <option value={fromNeighborhood}>{fromNeighborhood}</option>
                      )}
                    </select>
                  </div>
                </div>
              </section>

              <section className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider opacity-60">Tek Tıkla Hazır Senaryolar</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      title: 'Bursa Ataevler → İstanbul İstiklal',
                      desc: 'Şehirler arası • Osmangazi / Feribot / P+R Metro',
                      fromCity: 'Bursa',
                      fromDistrict: 'Nilüfer',
                      fromNeighborhood: 'Ataevler Mah.',
                      toCity: 'İstanbul',
                      toDistrict: 'Beyoğlu',
                      toNeighborhood: 'İstiklal Cad. / Şehit Muhtar Mah.'
                    },
                    {
                      title: 'Bursa Özlüce → Bursa Heykel',
                      desc: 'Şehir içi • BursaRay M2 vs Özel Araç + Otopark',
                      fromCity: 'Bursa',
                      fromDistrict: 'Nilüfer',
                      fromNeighborhood: 'Özlüce / Yüzüncüyıl Mah.',
                      toCity: 'Bursa',
                      toDistrict: 'Osmangazi',
                      toNeighborhood: 'Heykel / Atatürk Cad.'
                    },
                    {
                      title: 'İstanbul Kadıköy Moda → Beşiktaş Levent',
                      desc: 'Boğaz geçişi • 15 Temmuz / Avrasya / M2+Vapur',
                      fromCity: 'İstanbul',
                      fromDistrict: 'Kadıköy',
                      fromNeighborhood: 'Moda / Caferağa Mah.',
                      toCity: 'İstanbul',
                      toDistrict: 'Beşiktaş',
                      toNeighborhood: 'Levent Mah.'
                    },
                    {
                      title: 'Ankara Kızılay → Eskişehir Odunpazarı',
                      desc: 'YHT Hızlı Tren vs Otobüs vs Kendi Aracım',
                      fromCity: 'Ankara',
                      fromDistrict: 'Çankaya',
                      fromNeighborhood: 'Kızılay / Cumhuriyet Mah.',
                      toCity: 'Eskişehir',
                      toDistrict: 'Odunpazarı',
                      toNeighborhood: 'Tarihi Odunpazarı / Paşa Mah.'
                    }
                  ].map((p) => (
                    <button
                      key={p.title}
                      onClick={() => applyPresetRoute(p)}
                      className={`p-3 rounded-xl border text-left transition ${
                        darkMode
                          ? 'bg-slate-900/70 border-slate-800 hover:border-emerald-500/50'
                          : 'bg-white border-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-emerald-400">{p.title}</div>
                      <div className="text-[11px] opacity-70 mt-0.5">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </section>

              {savedRoutes.length > 0 && (
                <section className={`p-4 rounded-2xl border space-y-2.5 ${darkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <Bookmark className="w-3.5 h-3.5" /> Kayıtlı Favori Rotalarınız
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <button
                        onClick={handleExportSavedRoutes}
                        className="px-2 py-1 rounded-lg border border-slate-700 hover:border-emerald-500/50 flex items-center gap-1 font-bold"
                      >
                        <Download className="w-3 h-3" /> JSON Dışa Aktar
                      </button>
                      <label className="px-2 py-1 rounded-lg border border-slate-700 hover:border-emerald-500/50 flex items-center gap-1 font-bold cursor-pointer">
                        <Upload className="w-3 h-3" /> İçe Aktar
                        <input type="file" accept=".json" onChange={handleImportSavedRoutes} className="hidden" />
                      </label>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {savedRoutes.map((sr) => (
                      <div
                        key={sr.id}
                        className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-slate-950/60 border border-slate-800"
                      >
                        <button
                          onClick={() => applyPresetRoute(sr)}
                          className="text-left font-bold hover:text-emerald-400 truncate"
                        >
                          {sr.label} · <span className="text-emerald-400">En ucuz {sr.bestPrice} ₺</span>
                        </button>
                        <button
                          onClick={() => setSavedRoutes((prev) => prev.filter((x) => x.id !== sr.id))}
                          className="text-rose-400 p-1"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ADIM 2: NEREYE? */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-400">
                    Adım 2 / 7 • Varış Noktası
                  </span>
                  <h1 className="text-xl sm:text-2xl font-black mt-0.5 flex items-center gap-2">
                    <Navigation className="w-6 h-6 text-rose-500" />
                    Nereye Gidiyorsunuz?
                  </h1>
                </div>

                <button
                  onClick={handleSwapEndpoints}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
                    darkMode
                      ? 'bg-slate-900 border-slate-700 hover:border-emerald-500/50 text-emerald-400'
                      : 'bg-white border-slate-300 text-emerald-600'
                  }`}
                >
                  <ArrowLeftRight className="w-4 h-4" /> Kalkış / Varış Yer Değiştir
                </button>
              </div>

              <section className={`p-5 rounded-2xl border space-y-4 ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-400 mb-1.5">
                    Varış Adresini Otomatik Doldur (Canlı Adres Ara veya GPS)
                  </div>
                  <LocationAutocomplete
                    key="loc-to"
                    side="to"
                    darkMode={darkMode}
                    accentColor="rose"
                    currentCoord={toCoord}
                    onSelectLocation={(loc) => handleAutoFillLocation('to', loc)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Varış İli (81 İl)</label>
                    <select
                      value={toCity}
                      onChange={(e) => handleSelectToCity(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {TURKEY_PROVINCES.map((p) => (
                        <option key={p.code} value={p.name}>
                          {p.name} ({p.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Varış İlçesi</label>
                    <select
                      value={toDistrict}
                      onChange={(e) => {
                        const d = e.target.value;
                        setToDistrict(d);
                        setToNeighborhood(getNeighborhoodsForDistrict(toCity, d)[0]);
                        setToCustomCoord(null);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {getDistrictsForProvince(toCity).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                      {!getDistrictsForProvince(toCity).includes(toDistrict) && (
                        <option value={toDistrict}>{toDistrict}</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Varış Mahallesi / Adres</label>
                    <select
                      value={toNeighborhood}
                      onChange={(e) => {
                        setToNeighborhood(e.target.value);
                        setToCustomCoord(null);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {getNeighborhoodsForDistrict(toCity, toDistrict).map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                      {!getNeighborhoodsForDistrict(toCity, toDistrict).includes(toNeighborhood) && (
                        <option value={toNeighborhood}>{toNeighborhood}</option>
                      )}
                    </select>
                  </div>
                </div>
              </section>

              <section className={`p-4 rounded-2xl border space-y-3 ${darkMode ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'}`}>
                <div>
                  <div className="text-xs font-extrabold text-emerald-400">
                    {osrmData.loading
                      ? 'OSRM karayolu güzergâhı hesaplanıyor...'
                      : `${fromCity} (${fromNeighborhood}) → ${toCity} (${toNeighborhood})`}
                  </div>
                  <div className="text-[11px] opacity-80 mt-1">
                    Tek Yön Mesafe: <b>{calculationResult.totalRawKm} km</b> (Şehir içi{' '}
                    {calculationResult.urbanSingleKm.toFixed(1)} km + Uzun yol{' '}
                    {calculationResult.highwaySingleKm.toFixed(1)} km) · {calculationResult.tollDetectionSource}
                  </div>
                </div>

                <InteractiveRouteMap
                  fromCoord={calculationResult.fromCoord}
                  toCoord={calculationResult.toCoord}
                  fromLabel={`${fromCity} / ${fromNeighborhood}`}
                  toLabel={`${toCity} / ${toNeighborhood}`}
                  routePolyline={osrmData.polyline}
                  hubCoord={calculationResult.nearestOriginHub}
                  hubLabel={calculationResult.nearestOriginHub.name}
                  ferryCoord={
                    !calculationResult.isIntraCity
                      ? getFerryCrossingForPair(fromCity, toCity, effectiveAxleClass)?.viaCoord
                      : null
                  }
                  showAllOverlays={true}
                  activeModeId={selectedOptionId}
                  darkMode={darkMode}
                />
              </section>
            </div>
          )}

          {/* ADIM 3: YOLCULUK AYARLARI */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
                  Adım 3 / 7 • Yolculuk &amp; Otopark Parametreleri
                </span>
                <h2 className="text-xl sm:text-2xl font-black mt-0.5 flex items-center gap-2">
                  <SlidersHorizontal className="w-6 h-6 text-sky-400" />
                  Yolcu Sayısı, Trafik &amp; Otopark Süresi
                </h2>
              </div>

              <section className={`p-5 rounded-2xl border space-y-4 ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="text-xs font-extrabold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <Users className="w-4 h-4" /> Yolcu Bilet Kırılımı &amp; Bagaj
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Yetişkin (Tam)', val: adultCount, set: setAdultCount, min: 1, icon: Users },
                    { label: 'Çocuk (-%50)', val: childCount, set: setChildCount, min: 0, icon: Baby },
                    { label: 'Öğrenci / 65+', val: discountedCount, set: setDiscountedCount, min: 0, icon: GraduationCap },
                    { label: 'Ek Bavul', val: extraLuggageCount, set: setExtraLuggageCount, min: 0, icon: Luggage }
                  ].map((item) => {
                    const IconComp = item.icon;
                    return (
                      <div key={item.label} className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="text-[11px] font-bold opacity-75 flex items-center gap-1">
                          <IconComp className="w-3.5 h-3.5 text-sky-400" /> {item.label}
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          <button
                            onClick={() => item.set(Math.max(item.min, item.val - 1))}
                            className="w-7 h-7 rounded-lg bg-slate-800 text-white font-black"
                          >
                            −
                          </button>
                          <span className="font-black text-base">{item.val}</span>
                          <button
                            onClick={() => item.set(item.val + 1)}
                            className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-black"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    onClick={() => setIsRoundTrip(!isRoundTrip)}
                    className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition ${
                      isRoundTrip
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                        : darkMode
                        ? 'bg-slate-950 border-slate-800'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-extrabold">Gidiş – Dönüş Hesapla</div>
                      <div className="text-[11px] opacity-70">Yakıt, geçiş ve biletler 2 yönlü hesaplanır</div>
                    </div>
                    <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-emerald-600 text-white">
                      {isRoundTrip ? 'AÇIK (2x)' : 'TEK YÖN'}
                    </span>
                  </button>

                  <div className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="text-[11px] font-bold opacity-75 mb-1.5">Şehir İçi Trafik Yoğunluğu</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'fluent', label: 'Akıcı (1.0x)' },
                        { id: 'normal', label: 'Orta (1.15x)' },
                        { id: 'heavy', label: 'Yoğun (1.32x)' }
                      ].map((t) => (
                        <button
                          key={t.id}
                          onClick={() => setTrafficLevel(t.id)}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition ${
                            trafficLevel === t.id
                              ? 'bg-sky-600 text-white'
                              : darkMode
                              ? 'bg-slate-900 text-slate-400'
                              : 'bg-white text-slate-600'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section className={`p-5 rounded-2xl border space-y-4 ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <ParkingSquare className="w-4 h-4" /> Canlı Otopark &amp; P+R Süre Ayarları
                  </div>

                  <button
                    onClick={() => setIsNightParking(!isNightParking)}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition ${
                      isNightParking
                        ? 'bg-sky-600/25 border-sky-500 text-sky-300'
                        : darkMode
                        ? 'bg-slate-950 border-slate-800 text-slate-400'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <MoonStar className="w-3.5 h-3.5" /> Gece Tarifesi (-%35) {isNightParking ? 'Aktif' : 'Kapalı'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Varış Noktası Otopark Bölgesi</label>
                    <select
                      value={destParkingZoneId}
                      onChange={(e) => setDestParkingZoneId(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {liveParkingZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name} ({z.rates[0]}–{z.rates[4]} ₺)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold opacity-75 block mb-1">Varış Park (Saat)</label>
                      <input
                        type="number"
                        min="0"
                        max="72"
                        value={destParkingHours}
                        onChange={(e) => setDestParkingHours(Math.max(0, Number(e.target.value)))}
                        className={`w-full px-2.5 py-2.5 rounded-xl text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold opacity-75 block mb-1">P+R İstasyon (Sa)</label>
                      <input
                        type="number"
                        min="1"
                        max="72"
                        value={originPrHours}
                        onChange={(e) => setOriginPrHours(Math.max(1, Number(e.target.value)))}
                        className={`w-full px-2.5 py-2.5 rounded-xl text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold opacity-75 block mb-1">Özel Saatlik (₺)</label>
                      <input
                        type="number"
                        placeholder="Oto"
                        value={customHourlyParking}
                        onChange={(e) => setCustomHourlyParking(e.target.value)}
                        className={`w-full px-2.5 py-2.5 rounded-xl text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                      />
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ADIM 4: ARAÇ SEÇİMİ & CANLI POMPA/GİŞE DOĞRULAMA */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Adım 4 / 7 • Araç &amp; Anlık Pompa Fiyatı
                </span>
                <h2 className="text-xl sm:text-2xl font-black mt-0.5 flex items-center gap-2">
                  <Car className="w-6 h-6 text-emerald-500" />
                  Aracını Seç &amp; Canlı Fiyatları Doğrula
                </h2>
              </div>

              <section className={`p-5 rounded-2xl border space-y-4 ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                {/* ARAÇ SINIFI SEÇİCİ: OTOMOBİL / KAMYON & TIR / OTOBÜS */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'all', label: 'Tümü', icon: Car },
                    { id: 'car', label: 'Otomobil & SUV', icon: Car },
                    { id: 'truck', label: 'Kamyon & TIR', icon: Truck },
                    { id: 'bus', label: 'Otobüs & Midibüs', icon: Bus }
                  ].map((cat) => {
                    const IconC = cat.icon;
                    const isAct = vehicleCategoryFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => {
                          setVehicleCategoryFilter(cat.id);
                          const allBrands = Object.keys(VEHICLE_DATABASE);
                          const filteredBrands =
                            cat.id === 'truck'
                              ? VEHICLE_BRAND_CATEGORIES.truck
                              : cat.id === 'bus'
                              ? VEHICLE_BRAND_CATEGORIES.bus
                              : cat.id === 'car'
                              ? allBrands.filter(
                                  (b) =>
                                    !VEHICLE_BRAND_CATEGORIES.truck.includes(b) &&
                                    !VEHICLE_BRAND_CATEGORIES.bus.includes(b)
                                )
                              : allBrands;
                          if (cat.id === 'truck' || cat.id === 'bus') {
                            setSelectedOptionId('car_highway');
                          }
                          if (!filteredBrands.includes(brand) && filteredBrands.length > 0) {
                            const b = filteredBrands[0];
                            setBrand(b);
                            const m = Object.keys(VEHICLE_DATABASE[b])[0];
                            setModel(m);
                            const y = Object.keys(VEHICLE_DATABASE[b][m])[0];
                            setYearGroup(y);
                            setEngineId(VEHICLE_DATABASE[b][m][y][0].id);
                            setCustomCityCons('');
                            setCustomHighwayCons('');
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                          isAct
                            ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                            : darkMode
                            ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <IconC className="w-4 h-4 shrink-0" />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <div className="flex items-center gap-2">
                    <Search className="w-4 h-4 text-emerald-500 shrink-0" />
                    <input
                      type="text"
                      placeholder="Hızlı araç ara: örn. F-MAX, Actros, Scania, Travego, Tourismo, Temsa, Egea, Togg..."
                      value={vehicleSearch}
                      onChange={(e) => setVehicleSearch(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl text-xs border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    />
                  </div>
                  {vehicleSearchResults.length > 0 && (
                    <div className={`mt-2 p-2 rounded-xl border space-y-1 ${darkMode ? 'bg-slate-950 border-slate-700' : 'bg-white border-slate-200'}`}>
                      {vehicleSearchResults.map((hit) => (
                        <button
                          key={`${hit.brand}-${hit.engine.id}`}
                          onClick={() => {
                            setBrand(hit.brand);
                            setModel(hit.model);
                            setYearGroup(hit.yearGroup);
                            setEngineId(hit.engine.id);
                            setCustomCityCons('');
                            setCustomHighwayCons('');
                            setVehicleSearch('');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-emerald-600/20 text-xs flex items-center justify-between"
                        >
                          <span className="font-bold">{hit.brand} {hit.model} · {hit.engine.name}</span>
                          <span className="text-[11px] text-emerald-400">Ş.İçi {hit.engine.city} / U.Yol {hit.engine.highway}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Marka</label>
                    <select
                      value={brand}
                      onChange={(e) => {
                        const b = e.target.value;
                        setBrand(b);
                        const m = Object.keys(VEHICLE_DATABASE[b])[0];
                        setModel(m);
                        const y = Object.keys(VEHICLE_DATABASE[b][m])[0];
                        setYearGroup(y);
                        setEngineId(VEHICLE_DATABASE[b][m][y][0].id);
                        setCustomCityCons('');
                        setCustomHighwayCons('');
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {Object.keys(VEHICLE_DATABASE)
                        .filter((b) => {
                          if (vehicleCategoryFilter === 'truck') return VEHICLE_BRAND_CATEGORIES.truck.includes(b);
                          if (vehicleCategoryFilter === 'bus') return VEHICLE_BRAND_CATEGORIES.bus.includes(b);
                          if (vehicleCategoryFilter === 'car') {
                            return (
                              !VEHICLE_BRAND_CATEGORIES.truck.includes(b) &&
                              !VEHICLE_BRAND_CATEGORIES.bus.includes(b)
                            );
                          }
                          return true;
                        })
                        .map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Model</label>
                    <select
                      value={model}
                      onChange={(e) => {
                        const m = e.target.value;
                        setModel(m);
                        const y = Object.keys(VEHICLE_DATABASE[brand][m])[0];
                        setYearGroup(y);
                        setEngineId(VEHICLE_DATABASE[brand][m][y][0].id);
                        setCustomCityCons('');
                        setCustomHighwayCons('');
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {Object.keys(VEHICLE_DATABASE[brand] || {}).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Model Yılı / Kasa</label>
                    <select
                      value={yearGroup}
                      onChange={(e) => {
                        const y = e.target.value;
                        setYearGroup(y);
                        setEngineId(VEHICLE_DATABASE[brand][model][y][0].id);
                        setCustomCityCons('');
                        setCustomHighwayCons('');
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {Object.keys(VEHICLE_DATABASE[brand]?.[model] || {}).map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold opacity-75 block mb-1">Motor &amp; Şanzıman</label>
                    <select
                      value={engineId}
                      onChange={(e) => {
                        setEngineId(e.target.value);
                        setCustomCityCons('');
                        setCustomHighwayCons('');
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {(VEHICLE_DATABASE[brand]?.[model]?.[yearGroup] || []).map((eng) => (
                        <option key={eng.id} value={eng.id}>{eng.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* YÜK MİKTARI (TON) & LASTİK / YAKIT MASRAFI HESAPLAMA PANELİ */}
                <div
                  className={`p-4 rounded-xl border space-y-3 ${
                    activeVehicleType === 'truck' || activeVehicleType === 'bus'
                      ? darkMode
                        ? 'bg-orange-950/20 border-orange-500/40'
                        : 'bg-orange-50 border-orange-200'
                      : darkMode
                      ? 'bg-slate-950 border-slate-800'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-orange-400 flex items-center gap-1.5">
                      <Weight className="w-4 h-4" />
                      {activeVehicleType === 'truck'
                        ? `Kamyon / TIR Yük Miktarı & Yakıt + ${vehicleTireBreakdown.tireCount} Lastik Hesabı`
                        : activeVehicleType === 'bus'
                        ? `Otobüs Yolcu & Bagaj Yükü + ${vehicleTireBreakdown.tireCount} Lastik Hesabı`
                        : 'Ek Yük / Bagaj Ağırlığı & Lastik Aşınma Etkisi'}
                    </div>
                    <div className="text-xs font-black text-emerald-400">
                      {cargoTons.toFixed(1)} Ton{' '}
                      {activeEngine?.seatCapacity
                        ? `(~${Math.min(activeEngine.seatCapacity, Math.round(cargoTons / 0.095))} yolcu + bagaj)`
                        : `/ Maks ${maxPayloadTons} Ton`}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <input
                      type="range"
                      min="0"
                      max={maxPayloadTons}
                      step={maxPayloadTons <= 2 ? 0.1 : 0.5}
                      value={cargoTons}
                      onChange={(e) => setCargoTons(Number(e.target.value))}
                      className="w-full flex-1 accent-orange-500 cursor-pointer"
                    />
                    <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                      {[
                        { label: 'Boş (0t)', val: 0 },
                        { label: `Yarı (${Number((maxPayloadTons * 0.5).toFixed(1))}t)`, val: Number((maxPayloadTons * 0.5).toFixed(1)) },
                        { label: `Tam (${maxPayloadTons}t)`, val: maxPayloadTons }
                      ].map((p) => (
                        <button
                          key={p.label}
                          onClick={() => setCargoTons(p.val)}
                          className={`px-2.5 py-1 rounded-lg font-extrabold border transition ${
                            Math.abs(cargoTons - p.val) < 0.05
                              ? 'bg-orange-600 border-orange-500 text-white'
                              : darkMode
                              ? 'bg-slate-900 border-slate-700 text-slate-300'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className={`p-2.5 rounded-lg border ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <div className="text-[10px] opacity-70">Yüklü Tüketim (U.Yol)</div>
                      <div className="font-black text-emerald-400 mt-0.5">
                        {calculationResult.effHwyCons} {calculationResult.unitSymbol}/100km
                      </div>
                      <div className="text-[10px] opacity-65">Boş: {activeEngine.highway} {calculationResult.unitSymbol}</div>
                    </div>

                    <div className={`p-2.5 rounded-lg border ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <div className="text-[10px] opacity-70">Toplam Yakıt Masrafı</div>
                      <div className="font-black text-amber-400 mt-0.5">
                        {calculationResult.fuelCost.toLocaleString('tr-TR')} ₺
                      </div>
                      <div className="text-[10px] opacity-65">
                        {calculationResult.totalFuelUnits} {calculationResult.unitSymbol} (Yük farkı: +{calculationResult.cargoFuelExtraCost.toLocaleString('tr-TR')} ₺)
                      </div>
                    </div>

                    <div className={`p-2.5 rounded-lg border ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <div className="text-[10px] opacity-70">Lastik ({vehicleTireBreakdown.tireCount} Adet)</div>
                      <div className="font-black text-sky-400 mt-0.5">
                        {calculationResult.routeTireCost.toLocaleString('tr-TR')} ₺ / rota
                      </div>
                      <div className="text-[10px] opacity-65 truncate" title={tireSize}>
                        {tireSize.split('(')[0].trim()} · {vehicleTireBreakdown.tirePerKm.toFixed(2)} ₺/km
                      </div>
                    </div>

                    <div className={`p-2.5 rounded-lg border ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <div className="text-[10px] opacity-70">
                        {cargoTons > 0 ? 'Ton Başına Maliyet' : 'Takım Lastik Değeri'}
                      </div>
                      <div className="font-black text-rose-400 mt-0.5">
                        {cargoTons > 0
                          ? `${Math.round(
                              (calculationResult.fuelCost + calculationResult.routeTireCost) / cargoTons
                            ).toLocaleString('tr-TR')} ₺/ton`
                          : `${vehicleTireBreakdown.tireSetTotal.toLocaleString('tr-TR')} ₺`}
                      </div>
                      <div className="text-[10px] opacity-65">
                        Takım: {vehicleTireBreakdown.tireSetTotal.toLocaleString('tr-TR')} ₺
                      </div>
                    </div>
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div>
                    <div className="text-[10px] opacity-70">Fabrika (Boş) / Yüklü Tüketim</div>
                    <div className="font-black text-emerald-400 mt-0.5">
                      Ş.İçi: {calculationResult.effCityCons} • U.Yol: {calculationResult.effHwyCons} {calculationResult.unitSymbol}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] opacity-70 mb-1">Otoyol Sürüş Tarzı</div>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: 'eco', label: '80-90 km/s' },
                        { id: 'normal', label: '100-110' },
                        { id: 'fast', label: '120+ km/s' }
                      ].map((st) => (
                        <button
                          key={st.id}
                          onClick={() => setDrivingStyle(st.id)}
                          className={`py-1 rounded text-[10px] font-extrabold ${
                            drivingStyle === st.id
                              ? 'bg-emerald-600 text-white'
                              : darkMode
                              ? 'bg-slate-900 text-slate-400'
                              : 'bg-white text-slate-600'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] opacity-70 mb-1">HGS / Köprü Aks Sınıfı</div>
                    <select
                      value={effectiveAxleClass}
                      onChange={(e) => setAxleClassOverride(Number(e.target.value))}
                      className={`w-full px-2 py-1 rounded text-[11px] font-bold border ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'}`}
                    >
                      <option value={1}>1. Sınıf (Otomobil / Hafif Ticari)</option>
                      <option value={2}>2. Sınıf (Minibüs / Midibüs / Küçük Kamyon)</option>
                      <option value={3}>3. Sınıf (Şehirler Arası Otobüs / 3 Akslı Kamyon)</option>
                      <option value={4}>4. Sınıf (Kırkayak / 4-5 Akslı Kamyon)</option>
                      <option value={5}>5. Sınıf (TIR / 6+ Akslı Çekici + Dorse)</option>
                      <option value={6}>6. Sınıf (Motosiklet)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] opacity-70 block mb-1">
                      Aktif {activeEngine.fuel.toUpperCase()} Fiyatı (₺/{calculationResult.unitSymbol})
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      value={fuelPrices[activeEngine.fuel] ?? 76.0}
                      onChange={(e) => {
                        setFuelManuallyEdited(true);
                        setFuelPrices((prev) => ({ ...prev, [activeEngine.fuel]: Number(e.target.value) }));
                      }}
                      className={`w-full px-2.5 py-2 rounded-lg text-xs font-black border ${darkMode ? 'bg-slate-950 border-slate-700 text-emerald-400' : 'bg-white border-slate-300'}`}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] opacity-70 block mb-1">Özel Şehir İçi Tüketim</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder={`${activeEngine.city}`}
                      value={customCityCons}
                      onChange={(e) => setCustomCityCons(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded-lg text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300'}`}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] opacity-70 block mb-1">Özel Uzun Yol Tüketim</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder={`${activeEngine.highway}`}
                      value={customHighwayCons}
                      onChange={(e) => setCustomHighwayCons(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded-lg text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300'}`}
                    />
                  </div>
                </div>

                {/* CANLI POMPA FİYATLARI DOĞRULAMA PANELİ */}
                {!calculationResult.isElectric && liveOriginFuel && (
                  <div className={`p-4 rounded-xl border space-y-3 ${darkMode ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-emerald-50/60 border-emerald-200'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5">
                          <Fuel className="w-4 h-4" />
                          Canlı Pompa Fiyatları ({fromCity}{!routeWeightedFuelInfo.isSame ? ` %60 + ${toCity} %40` : ''})
                        </div>
                        <div className="text-[10px] opacity-75 mt-0.5">
                          {liveOriginFuel.sourceName} · Tarih: <b>{liveOriginFuel.liveDate}</b> · Rota Ortalaması:{' '}
                          <b>{calculationResult.unitPrice.toFixed(2)} ₺/L</b>
                        </div>
                      </div>

                      <button
                        onClick={() =>
                          syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: true, overrideUserFuel: true })
                        }
                        disabled={liveSyncMeta.loading}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center gap-1 transition"
                      >
                        <RefreshCw className={`w-3 h-3 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
                        Anlık Yenile
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {[
                        { key: 'benzin', label: 'Benzin (95)' },
                        { key: 'motorin', label: 'Motorin' },
                        { key: 'lpg', label: 'Otogaz (LPG)' }
                      ].map((item) => {
                        const currentVal = Number(fuelPrices[item.key] || 0);
                        const liveVal = Number(liveOriginFuel.prices[item.key] || 0);
                        const delta = Number((liveVal - currentVal).toFixed(2));
                        return (
                          <div key={item.key} className={`p-2.5 rounded-lg border ${darkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                            <div className="text-[10px] opacity-70">{item.label}</div>
                            <div className="font-black text-sm mt-0.5">{liveVal.toFixed(2)} ₺/L</div>
                            <div className="text-[10px] mt-0.5">
                              {delta === 0 ? (
                                <span className="text-emerald-400">Canlı fiyat aktif</span>
                              ) : (
                                <span className={delta > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                                  {delta > 0 ? `+${delta}` : delta} ₺ fark
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {liveOriginFuel.brands?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] opacity-85 pt-0.5">
                        <span className="font-bold">Canlı İstasyonlar ({fromCity}):</span>
                        {liveOriginFuel.brands.slice(0, 5).map((b) => {
                          const val = b[activeEngine.fuel] ?? b.motorin ?? b.benzin;
                          if (!val) return null;
                          return (
                            <span
                              key={b.brand}
                              className={`px-2 py-0.5 rounded border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}
                            >
                              {b.brand}: {val.toFixed(2)} ₺
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* CANLI KGM KÖPRÜ & OTOYOL ÜCRETLERİ PANELİ */}
                <div className={`p-4 rounded-xl border space-y-3 ${darkMode ? 'bg-amber-950/20 border-amber-500/30' : 'bg-amber-50/70 border-amber-200'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-amber-400 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Canlı KGM Köprü &amp; Otoyol Geçiş Ücretleri ({effectiveAxleClass}. Sınıf Aks)
                      </div>
                      <div className="text-[10px] opacity-70 mt-0.5">
                        {liveSyncMeta.sources.tolls.sourceName} · Son Senkronizasyon: {formatClockTime(liveSyncMeta.fetchedAt)}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setTollOverrides({});
                        syncAllLivePrices({ targetFrom: fromCity, targetTo: toCity, force: true });
                      }}
                      disabled={liveSyncMeta.loading}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-extrabold flex items-center gap-1 transition"
                    >
                      <RefreshCw className={`w-3 h-3 ${liveSyncMeta.loading ? 'animate-spin' : ''}`} />
                      KGM Tarifesini Anlık Çek
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                    {liveTollGates.map((gate) => {
                      const officialVal = gate.prices[effectiveAxleClass] ?? gate.prices[1];
                      const activeVal =
                        tollOverrides[gate.id] !== undefined && tollOverrides[gate.id] !== ''
                          ? Number(tollOverrides[gate.id])
                          : officialVal;
                      const isOnCurrentRoute = calculationResult.highwayTollsSingle?.some((t) => t.id === gate.id);

                      return (
                        <div
                          key={gate.id}
                          className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                            isOnCurrentRoute
                              ? 'border-amber-500/60 bg-amber-500/10'
                              : darkMode
                              ? 'bg-slate-950/80 border-slate-800'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold truncate" title={gate.name}>{gate.name}</div>
                            <div className="text-[10px] opacity-65">
                              {isOnCurrentRoute ? 'Bu rotada aktif gişe' : `Canlı: ${officialVal} ₺`}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              type="number"
                              value={activeVal}
                              onChange={(e) => setTollOverrides((prev) => ({ ...prev, [gate.id]: e.target.value }))}
                              className={`w-16 px-2 py-1 rounded text-right text-xs font-black border ${darkMode ? 'bg-slate-900 border-slate-700 text-amber-300' : 'bg-slate-50 border-slate-300'}`}
                            />
                            <span className="text-[10px] font-bold opacity-70">₺</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* EV Batarya & DC Şarj */}
                {calculationResult.isElectric && calculationResult.evChargingInfo && (
                  <div className={`p-4 rounded-xl border space-y-2.5 ${darkMode ? 'bg-sky-950/30 border-sky-500/30' : 'bg-sky-50 border-sky-200'}`}>
                    <div className="flex items-center justify-between text-xs font-extrabold text-sky-400">
                      <span className="flex items-center gap-1.5">
                        <BatteryCharging className="w-4 h-4" /> Elektrikli Araç Batarya &amp; DC Şarj Analizi
                      </span>
                      <span>
                        {calculationResult.evChargingInfo.chargingStops === 0
                          ? 'Tek Şarjla Yeterli'
                          : `${calculationResult.evChargingInfo.chargingStops} DC Şarj Durağı (+${calculationResult.evChargingInfo.extraChargeMin} dk)`}
                      </span>
                    </div>
                    <div className="text-[11px] opacity-80">
                      Canlı Ortalama Şarj: AC <b>{liveEvData.elektrik_ac} ₺</b> · DC <b>{liveEvData.elektrik_dc} ₺/kWh</b> · Koridor:{' '}
                      <b>{calculationResult.evChargingInfo.corridorChargerHint}</b>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span>Başlangıç Şarjı: %{evStartSoc}</span>
                      <input
                        type="range"
                        min="20"
                        max="100"
                        value={evStartSoc}
                        onChange={(e) => setEvStartSoc(Number(e.target.value))}
                        className="flex-1 accent-sky-500"
                      />
                    </div>
                  </div>
                )}

                {/* GERÇEK ARAÇ MALİYETİ & ZAMAN DEĞERİ */}
                <div className={`p-4 rounded-xl border space-y-3.5 ${darkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div>
                    <div className="text-xs font-extrabold text-sky-400 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      Gerçek Araç Maliyeti (Amortisman/Bakım) &amp; Zaman Değeri
                    </div>
                    <div className="text-[10px] opacity-75 mt-0.5">
                      Sadece yakıt yerine yıpranma payını ve yolda geçen sürenin fırsat maliyetini hesaba katın
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className={`p-3 rounded-xl border space-y-2 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-bold">Km Başı Yıpranma &amp; Bakım</span>
                        <span className="font-black text-emerald-400">{ownershipCostPerKm.toFixed(1)} ₺/km</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="10"
                        step="0.2"
                        value={ownershipCostPerKm}
                        onChange={(e) => {
                          setAutoSyncOwnershipFromMarket(false);
                          setOwnershipCostPerKm(Number(e.target.value));
                        }}
                        className="w-full accent-emerald-500"
                      />
                      <div className="grid grid-cols-4 gap-1 text-[10px]">
                        {[
                          { label: 'Kapalı (0)', val: 0 },
                          { label: 'Eko (2.5)', val: 2.5 },
                          { label: 'Orta (3.8)', val: 3.8 },
                          { label: 'SUV (6.5)', val: 6.5 }
                        ].map((p) => (
                          <button
                            key={p.label}
                            onClick={() => {
                              setAutoSyncOwnershipFromMarket(false);
                              setOwnershipCostPerKm(p.val);
                            }}
                            className={`py-1 rounded font-bold ${
                              ownershipCostPerKm === p.val
                                ? 'bg-emerald-600 text-white'
                                : darkMode
                                ? 'bg-slate-950 text-slate-400'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className={`p-3 rounded-xl border space-y-2 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-bold">Saatlik Zaman Değeri</span>
                        <span className="font-black text-sky-400">
                          {hourlyValue === 0 ? 'Kapalı (0 ₺)' : `${hourlyValue} ₺/saat`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1200"
                        step="50"
                        value={hourlyValue}
                        onChange={(e) => setHourlyValue(Number(e.target.value))}
                        className="w-full accent-sky-500"
                      />
                      <div className="grid grid-cols-4 gap-1 text-[10px]">
                        {[
                          { label: 'Kapalı', val: 0 },
                          { label: '150 ₺/sa', val: 150 },
                          { label: '300 ₺/sa', val: 300 },
                          { label: '600 ₺/sa', val: 600 }
                        ].map((p) => (
                          <button
                            key={p.label}
                            onClick={() => setHourlyValue(p.val)}
                            className={`py-1 rounded font-bold ${
                              hourlyValue === p.val
                                ? 'bg-sky-600 text-white'
                                : darkMode
                                ? 'bg-slate-950 text-slate-400'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ADIM 5: ULAŞIM MODLARI */}
          {step === 5 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
                    Adım 5 / 7 • Alternatif Ulaşım Modları
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black mt-0.5 flex items-center gap-2">
                    <Bus className="w-6 h-6 text-sky-400" />
                    Hangi Ulaşım Yollarını Kıyaslayalım?
                  </h2>
                </div>

                <button
                  onClick={() =>
                    setEnabledModes({
                      car_highway: true,
                      car_ferry: true,
                      park_and_ride: true,
                      public_transit: true,
                      intercity_train: true,
                      sea_bus: true,
                      intercity_flight: true,
                      hybrid_bus_taxi: true,
                      pure_taxi: true
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  Tümünü Aç
                </button>
              </div>

              <section className={`p-5 rounded-2xl border space-y-3 ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {MODE_DEFINITIONS.map((m) => {
                    const active = Boolean(enabledModes[m.id]);
                    return (
                      <button
                        key={m.id}
                        onClick={() => setEnabledModes((prev) => ({ ...prev, [m.id]: !prev[m.id] }))}
                        className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-2 ${
                          active
                            ? 'bg-emerald-950/25 border-emerald-500/60'
                            : darkMode
                            ? 'bg-slate-950/70 border-slate-800 opacity-60'
                            : 'bg-slate-50 border-slate-200 opacity-60'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-extrabold">{m.label}</div>
                          <div className="text-[11px] opacity-70 mt-0.5">{m.desc}</div>
                        </div>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded shrink-0 ${active ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
                          {active ? 'AKTİF' : 'KAPALI'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className={`p-4 rounded-2xl border space-y-2.5 ${darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="text-xs font-extrabold text-sky-400 flex items-center gap-1.5">
                  <Train className="w-4 h-4" />
                  {fromNeighborhood} Yakınındaki Metro &amp; Otobüs Durakları ({fromCity} Biniş: {calculationResult.originTicket.toFixed(2)} ₺)
                </div>
                {stopsLoading ? (
                  <div className="text-xs opacity-70">Duraklar ve hatlar sorgulanıyor...</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {nearbyStops.map((st) => (
                      <div key={st.id} className={`p-2.5 rounded-xl border text-xs ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="font-bold">{st.name}</div>
                        <div className="text-[10px] opacity-70">{st.type} · Hatlar: {st.lines}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ADIM 6: MALİYET KARŞILAŞTIRMA */}
          {step === 6 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                    Adım 6 / 7 • En Ucuzdan En Pahalıya Sıralama
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black mt-0.5 flex items-center gap-2">
                    <TrendingDown className="w-6 h-6 text-emerald-500" />
                    Tüm Ulaşım Seçenekleri &amp; Maliyet Kıyaslaması
                  </h2>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setComparisonViewMode('list')}
                    className={`p-2 rounded-lg border ${comparisonViewMode === 'list' ? 'bg-emerald-600 border-emerald-500 text-white' : darkMode ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200'}`}
                    title="Liste Görünümü"
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setComparisonViewMode('grid')}
                    className={`p-2 rounded-lg border ${comparisonViewMode === 'grid' ? 'bg-emerald-600 border-emerald-500 text-white' : darkMode ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200'}`}
                    title="Izgara Görünümü"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 opacity-60 mr-1" />
                  {[
                    { id: 'all', label: `Tümü (${calculationResult.options.length})` },
                    { id: 'transit', label: 'Sadece Toplu Taşıma' },
                    { id: 'hybrid', label: 'Park & Devam Et / Hibrit' },
                    { id: 'car', label: 'Sadece Araba / Taksi' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setModeCategoryFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                        modeCategoryFilter === f.id
                          ? 'bg-emerald-600 text-white'
                          : darkMode
                          ? 'bg-slate-900 text-slate-300 border border-slate-800'
                          : 'bg-white text-slate-700 border border-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {(ownershipCostPerKm > 0 || hourlyValue > 0) && (
                  <div className="flex items-center gap-1 text-[11px]">
                    <button
                      onClick={() => setSortByGeneralized(true)}
                      className={`px-2.5 py-1.5 rounded-lg font-extrabold border ${
                        sortByGeneralized
                          ? 'bg-sky-600 border-sky-500 text-white'
                          : darkMode
                          ? 'bg-slate-900 border-slate-800 text-slate-400'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      Gerçek Maliyete Göre
                    </button>
                    <button
                      onClick={() => setSortByGeneralized(false)}
                      className={`px-2.5 py-1.5 rounded-lg font-extrabold border ${
                        !sortByGeneralized
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : darkMode
                          ? 'bg-slate-900 border-slate-800 text-slate-400'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      Sadece Nakit
                    </button>
                  </div>
                )}
              </div>

              <div className={comparisonViewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-3.5' : 'space-y-3'}>
                {filteredComparisonOptions.map((opt, idx) => {
                  const isSelected = activeOption?.id === opt.id;
                  const totalSafe = Math.max(1, opt.totalCost);
                  const fuelPct = Math.round((opt.fuelCost / totalSafe) * 100);
                  const tollPct = Math.round((opt.tollCost / totalSafe) * 100);
                  const parkPct = Math.round((opt.parkingCost / totalSafe) * 100);
                  const ticketPct = Math.max(0, 100 - fuelPct - tollPct - parkPct);

                  return (
                    <div
                      key={opt.id}
                      onClick={() => setSelectedOptionId(opt.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition space-y-3 ${
                        isSelected
                          ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-950/20'
                          : darkMode
                          ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                          : 'bg-white border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-black px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                              #{idx + 1}
                            </span>
                            {opt.badges.map((b) => (
                              <span
                                key={b}
                                className={`text-[10px] font-black px-2 py-0.5 rounded ${
                                  b.startsWith('EN UCUZ') || b.startsWith('EN EKONOMİK')
                                    ? 'bg-emerald-600 text-white'
                                    : b === 'EN HIZLI'
                                    ? 'bg-sky-600 text-white'
                                    : b === 'PARK & DEVAM ET'
                                    ? 'bg-teal-600 text-white'
                                    : b === 'EN PAHALI'
                                    ? 'bg-rose-600/80 text-white'
                                    : 'bg-amber-600 text-white'
                                }`}
                              >
                                {b}
                              </span>
                            ))}
                          </div>
                          <div className="font-black text-sm sm:text-base">{opt.title}</div>
                          <div className="text-[11px] opacity-75">{opt.subtitle}</div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-xs opacity-70">Nakit Cepten Çıkan</div>
                          <div className="text-xl sm:text-2xl font-black text-emerald-400">
                            {opt.totalCost.toLocaleString('tr-TR')} ₺
                          </div>
                          {(opt.ownershipCost > 0 || opt.timeCost > 0) && (
                            <div className="text-xs font-black text-sky-400 mt-0.5">
                              Gerçek Maliyet: {opt.generalizedCost.toLocaleString('tr-TR')} ₺
                            </div>
                          )}
                          {calculationResult.totalPax > 1 && (
                            <div className="text-[11px] font-bold opacity-75">
                              Kişi başı nakit: {opt.perPersonCost.toLocaleString('tr-TR')} ₺
                            </div>
                          )}
                          <div className="text-[11px] opacity-70 flex items-center justify-end gap-1 mt-0.5">
                            <Clock className="w-3 h-3" /> {Math.floor(opt.durationMin / 60)} sa {opt.durationMin % 60} dk
                          </div>
                        </div>
                      </div>

                      {(opt.ownershipCost > 0 || opt.timeCost > 0) && (
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                          {opt.ownershipCost > 0 && (
                            <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                              Amortisman/Bakım: +{opt.ownershipCost.toLocaleString('tr-TR')} ₺ ({opt.drivenTotalKm} km)
                            </span>
                          )}
                          {opt.timeCost > 0 && (
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              Zaman Değeri: +{opt.timeCost.toLocaleString('tr-TR')} ₺
                            </span>
                          )}
                        </div>
                      )}

                      <div className="w-full h-2 rounded-full overflow-hidden flex bg-slate-800">
                        {fuelPct > 0 && <div style={{ width: `${fuelPct}%` }} className="bg-emerald-500" title="Yakıt" />}
                        {tollPct > 0 && <div style={{ width: `${tollPct}%` }} className="bg-amber-500" title="Köprü/Otoyol" />}
                        {parkPct > 0 && <div style={{ width: `${parkPct}%` }} className="bg-rose-500" title="Otopark" />}
                        {ticketPct > 0 && <div style={{ width: `${ticketPct}%` }} className="bg-sky-500" title="Bilet/Taksi" />}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-80">
                        <span>{opt.reason}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOptionId(opt.id);
                              setNavInitialSubMode('taximeter');
                              setActiveNavTab('navigation');
                            }}
                            className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-extrabold flex items-center gap-1"
                          >
                            <Compass className="w-3.5 h-3.5" /> Canlı Navigasyon
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOptionId(opt.id);
                              setStep(7);
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold"
                          >
                            Fişi &amp; Haritayı Aç →
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ADIM 7: SONUÇLAR, HIZLI ROTA ANİMASYONU, HARİTA & TERMAL FİŞ */}
          {step === 7 && activeOption && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-500">
                    Adım 7 / 7 • Yol Parası Dökümü
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black mt-0.5 flex items-center gap-2">
                    <Receipt className="w-6 h-6 text-emerald-500" />
                    Detay, Animasyon, Harita &amp; Termal Fiş
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setNavInitialSubMode('taximeter');
                      setActiveNavTab('navigation');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition"
                  >
                    <Compass className="w-4 h-4" /> Canlı Navigasyonu Başlat (Taksimetre)
                  </button>

                  <button
                    onClick={() => {
                      setNavInitialSubMode('animation');
                      setActiveNavTab('navigation');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition"
                  >
                    <Film className="w-4 h-4" /> Animasyon Modu (GIF/Video)
                  </button>

                  <button
                    onClick={handleCopyShareUrl}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
                      darkMode ? 'bg-slate-900 border-slate-700 hover:border-sky-500/50 text-sky-400' : 'bg-white border-slate-300 text-sky-600'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    {copiedShareLink ? 'Rota Linki Kopyalandı!' : 'Rota Linkini Kopyala'}
                  </button>

                  <button
                    onClick={handleSaveCurrentRoute}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
                      darkMode ? 'bg-slate-900 border-slate-700 hover:border-amber-500/50 text-amber-400' : 'bg-white border-slate-300 text-amber-600'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" /> Favorilere Kaydet
                  </button>
                </div>
              </div>

              {/* HIZLI ROTA ANİMASYONU ÖNİZLEME (KONUMA GÖRE CANLI) */}
              <RouteAnimationStudio
                compact={true}
                itinerary={previewItinerary}
                fromCity={fromCity}
                toCity={toCity}
                fromDistrict={fromDistrict}
                toDistrict={toDistrict}
                vehicleType={activeVehicleType}
                darkMode={darkMode}
                onOpenFullStudio={() => {
                  setNavInitialSubMode('animation');
                  setActiveNavTab('navigation');
                }}
              />

              <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs ${darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center gap-2 font-bold text-emerald-400">
                  <Leaf className="w-4 h-4" />
                  Karbon Ayak İzi Kıyaslaması:
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px]">
                  <span>Kendi Aracın: <b>{calculationResult.carCo2Kg} kg CO₂</b></span>
                  <span>•</span>
                  <span>Park &amp; Devam Et: <b>{calculationResult.prCo2Kg} kg CO₂</b></span>
                  <span>•</span>
                  <span className="text-emerald-400 font-bold">Toplu Taşıma: {calculationResult.transitCo2Kg} kg CO₂</span>
                </div>
              </div>

              <section className={`p-4 rounded-2xl border space-y-3 ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-sky-400 flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      Düzenli Yolculuk &amp; Aylık / Yıllık Bütçe Projeksiyonu
                    </div>
                    <div className="text-[10px] opacity-75">
                      Bu rotayı işe/okula gidiş-dönüş düzenli kullanıyorsanız yıllık toplam yükünüz
                    </div>
                  </div>

                  <button
                    onClick={() => setIsRegularCommute(!isRegularCommute)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition ${
                      isRegularCommute
                        ? 'bg-sky-600 text-white'
                        : darkMode
                        ? 'bg-slate-950 text-slate-400 border border-slate-700'
                        : 'bg-slate-100 text-slate-600 border border-slate-300'
                    }`}
                  >
                    {isRegularCommute ? '✓ Bu Rotayı Düzenli Yapıyorum' : 'Tek Seferlik Yolculuk'}
                  </button>
                </div>

                {isRegularCommute && (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className={`p-2.5 rounded-xl border ${darkMode ? 'bg-slate-950/85 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <label className="text-[10px] opacity-70 block">Haftada Kaç Gün?</label>
                        <input
                          type="number"
                          min="1"
                          max="7"
                          value={commuteDaysPerWeek}
                          onChange={(e) => setCommuteDaysPerWeek(Math.min(7, Math.max(1, Number(e.target.value) || 1)))}
                          className="w-full mt-1 font-black text-sm bg-transparent outline-none"
                        />
                      </div>

                      <div className={`p-2.5 rounded-xl border ${darkMode ? 'bg-slate-950/85 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <label className="text-[10px] opacity-70 block">Yılda Kaç Hafta?</label>
                        <input
                          type="number"
                          min="1"
                          max="52"
                          value={commuteWeeksPerYear}
                          onChange={(e) => setCommuteWeeksPerYear(Math.min(52, Math.max(1, Number(e.target.value) || 1)))}
                          className="w-full mt-1 font-black text-sm bg-transparent outline-none"
                        />
                      </div>

                      <div className={`p-2.5 rounded-xl border ${darkMode ? 'bg-slate-950/85 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="text-[10px] opacity-70">Aylık Nakit Gider</div>
                        <div className="font-black text-sm text-emerald-400 mt-1">
                          {activeOption.monthlyCashCost.toLocaleString('tr-TR')} ₺/ay
                        </div>
                      </div>

                      <div className={`p-2.5 rounded-xl border ${darkMode ? 'bg-slate-950/85 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="text-[10px] opacity-70">Yıllık Gerçek Maliyet</div>
                        <div className="font-black text-sm text-sky-400 mt-1">
                          {activeOption.annualGeneralizedCost.toLocaleString('tr-TR')} ₺/yıl
                        </div>
                      </div>
                    </div>

                    {compareOption && compareOption.id !== activeOption.id && (
                      <div className="text-[11px] opacity-85 pt-0.5">
                        Yıllık Kıyas: <b>{activeOption.title}</b> ({activeOption.annualGeneralizedCost.toLocaleString('tr-TR')} ₺/yıl) vs{' '}
                        <b>{compareOption.title}</b> ({compareOption.annualGeneralizedCost.toLocaleString('tr-TR')} ₺/yıl) →{' '}
                        {compareOption.annualGeneralizedCost > activeOption.annualGeneralizedCost ? (
                          <span className="text-emerald-400 font-black">
                            Yılda {(compareOption.annualGeneralizedCost - activeOption.annualGeneralizedCost).toLocaleString('tr-TR')} ₺ tasarruf!
                          </span>
                        ) : (
                          <span className="text-amber-400 font-black">
                            Yılda {(activeOption.annualGeneralizedCost - compareOption.annualGeneralizedCost).toLocaleString('tr-TR')} ₺ fark
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </section>

              {compareOption && compareOption.id !== activeOption.id && (
                <section className={`p-4 rounded-2xl border space-y-2.5 ${darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-sky-400">Başa Baş Alternatif Kıyaslama:</span>
                    <select
                      value={compareOption.id}
                      onChange={(e) => setCompareTargetId(e.target.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${darkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300'}`}
                    >
                      {calculationResult.options
                        .filter((o) => o.id !== activeOption.id)
                        .map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.title} ({o.totalCost.toLocaleString('tr-TR')} ₺)
                          </option>
                        ))}
                    </select>
                  </div>

                  {(() => {
                    const diff = compareOption.totalCost - activeOption.totalCost;
                    const pct =
                      compareOption.totalCost > 0 ? Math.round((Math.abs(diff) / compareOption.totalCost) * 100) : 0;
                    return (
                      <div className="text-xs">
                        <b>{activeOption.title}</b> seçeneği, <b>{compareOption.title}</b> seçeneğine göre{' '}
                        {diff > 0 ? (
                          <span className="text-emerald-400 font-black">
                            {diff.toLocaleString('tr-TR')} ₺ (%{pct}) daha ekonomik!
                          </span>
                        ) : diff < 0 ? (
                          <span className="text-amber-400 font-black">
                            {Math.abs(diff).toLocaleString('tr-TR')} ₺ (%{pct}) daha maliyetli.
                          </span>
                        ) : (
                          <span className="font-bold">aynı maliyette.</span>
                        )}
                      </div>
                    );
                  })()}
                </section>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold opacity-80">Çok Katmanlı Güzergâh Haritası</span>
                    <button
                      onClick={() => setShowAllMapOverlays(!showAllMapOverlays)}
                      className="text-[11px] font-bold text-emerald-400 underline"
                    >
                      {showAllMapOverlays ? 'Sadece Seçili Rotayı Göster' : 'Tüm Alternatifleri Göster'}
                    </button>
                  </div>

                  <InteractiveRouteMap
                    fromCoord={calculationResult.fromCoord}
                    toCoord={calculationResult.toCoord}
                    fromLabel={`${fromCity} / ${fromNeighborhood}`}
                    toLabel={`${toCity} / ${toNeighborhood}`}
                    routePolyline={osrmData.polyline}
                    hubCoord={calculationResult.nearestOriginHub}
                    hubLabel={calculationResult.nearestOriginHub.name}
                    ferryCoord={
                      !calculationResult.isIntraCity
                        ? getFerryCrossingForPair(fromCity, toCity, effectiveAxleClass)?.viaCoord
                        : null
                    }
                    showAllOverlays={showAllMapOverlays}
                    activeModeId={activeOption.id}
                    darkMode={darkMode}
                  />
                </div>

                {/* TERMAL MALİYET FİŞİ */}
                <div className={`lg:col-span-5 p-5 rounded-2xl border font-mono text-xs space-y-3 shadow-xl ${darkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}>
                  <div className="text-center border-b border-dashed border-slate-600 pb-3">
                    <div className="font-black text-sm tracking-widest">YOL PARASI FİŞİ</div>
                    <div className="text-[10px] opacity-70 mt-0.5">
                      Canlı Tarife · {formatShortDate(liveSyncMeta.fetchedAt)}
                    </div>
                  </div>

                  <div className="space-y-1 text-[11px] border-b border-dashed border-slate-600 pb-3">
                    <div><b>A:</b> {fromCity} / {fromDistrict} / {fromNeighborhood}</div>
                    <div><b>B:</b> {toCity} / {toDistrict} / {toNeighborhood}</div>
                    <div><b>MOD:</b> {activeOption.title}</div>
                    <div><b>ARAÇ:</b> {brand} {model} ({activeEngine.name})</div>
                    {(cargoTons > 0 || activeVehicleType !== 'car') && (
                      <>
                        <div className="text-orange-400">
                          <b>YÜK:</b> {cargoTons} ton (+{(calculationResult.cargoFuelExtraCost || 0).toLocaleString('tr-TR')} ₺ ek yakıt)
                        </div>
                        <div className="text-amber-300">
                          <b>LASTİK:</b> {vehicleTireBreakdown.tireCount} adet ({tireSize}) · ~{(calculationResult.routeTireCost || 0).toLocaleString('tr-TR')} ₺ aşınma
                        </div>
                      </>
                    )}
                  </div>

                  <div className="space-y-2 border-b border-dashed border-slate-600 pb-3">
                    {activeOption.items.map((item, i) => (
                      <div key={i} className="flex items-start justify-between gap-2">
                        <span className="opacity-85">{item.label}</span>
                        <span className="font-bold shrink-0">{item.amount.toLocaleString('tr-TR')} ₺</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-base font-black text-emerald-400">
                      <span>NAKİT TOPLAM</span>
                      <span>{activeOption.totalCost.toLocaleString('tr-TR')} ₺</span>
                    </div>
                    {cargoTons > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-orange-400 font-bold">
                        <span>Ton Başı Taşıma Maliyeti ({cargoTons} ton)</span>
                        <span>{Math.round(activeOption.totalCost / cargoTons).toLocaleString('tr-TR')} ₺/ton</span>
                      </div>
                    )}
                    {activeOption.ownershipCost > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-sky-400">
                        <span>Amortisman/Bakım ({activeOption.drivenTotalKm} km)</span>
                        <span>+{activeOption.ownershipCost.toLocaleString('tr-TR')} ₺</span>
                      </div>
                    )}
                    {activeOption.timeCost > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-amber-400">
                        <span>Zaman Değeri ({hourlyValue} ₺/sa)</span>
                        <span>+{activeOption.timeCost.toLocaleString('tr-TR')} ₺</span>
                      </div>
                    )}
                    {(activeOption.ownershipCost > 0 || activeOption.timeCost > 0) && (
                      <div className="flex items-center justify-between text-xs font-black text-sky-400 border-t border-dashed border-slate-700 pt-1">
                        <span>GERÇEK TOPLAM MALİYET</span>
                        <span>{activeOption.generalizedCost.toLocaleString('tr-TR')} ₺</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[11px] opacity-80">
                      <span>Kişi Başı ({calculationResult.totalPax} yolcu)</span>
                      <span>{activeOption.perPersonCost.toLocaleString('tr-TR')} ₺</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] opacity-80">
                      <span>Tahmini Süre</span>
                      <span>{Math.floor(activeOption.durationMin / 60)} sa {activeOption.durationMin % 60} dk</span>
                    </div>
                  </div>

                  <div className="pt-2 space-y-2 font-sans">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={handleCopyReceipt}
                        className="py-2.5 px-3 rounded-xl border border-slate-600 hover:border-emerald-500 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        {copiedReceipt ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        {copiedReceipt ? 'Kopyalandı' : 'Fişi Kopyala'}
                      </button>

                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(receiptText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <Share2 className="w-4 h-4" /> WhatsApp Paylaş
                      </a>
                    </div>

                    {(() => {
                      const booking = getBookingDeepLink(activeOption.id);
                      if (!booking) return null;
                      return (
                        <a
                          href={booking.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-2.5 px-3 rounded-xl bg-sky-600/20 border border-sky-500/40 hover:bg-sky-600/30 text-sky-300 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> {booking.label}
                        </a>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* ALT SABİT SAYFA GEÇİŞ ÇUBUĞU */}
      {activeNavTab === 'wizard' && (
        <footer
          className={`fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-md ${
            darkMode ? 'bg-slate-950/95 border-slate-800' : 'bg-white/95 border-slate-200'
          }`}
        >
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
            <button
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition ${
                step === 1
                  ? 'opacity-40 cursor-not-allowed border-slate-800'
                  : darkMode
                  ? 'bg-slate-900 border-slate-700 hover:border-slate-500'
                  : 'bg-slate-100 border-slate-300'
              }`}
            >
              <ArrowLeft className="w-4 h-4" /> Geri
            </button>

            <div className="text-center hidden sm:block">
              <div className="text-[11px] opacity-65">
                Adım {step} / 7 • {WIZARD_STEPS[step - 1]?.title}
              </div>
              {calculationResult.options[0] && (
                <div className="text-xs font-black text-emerald-400">
                  En Ekonomik: {calculationResult.options[0].totalCost.toLocaleString('tr-TR')} ₺ (
                  {calculationResult.options[0].title.split('(')[0].trim()})
                </div>
              )}
            </div>

            {step < 7 ? (
              <button
                onClick={() => setStep((s) => Math.min(7, s + 1))}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 transition"
              >
                {step === 5 ? 'Maliyetleri Karşılaştır' : 'İleri'} <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => setStep(6)}
                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-black flex items-center gap-1.5 transition"
              >
                Tüm Seçeneklere Dön
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
