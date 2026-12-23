import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  LocateFixed,
  Volume2,
  VolumeX,
  Navigation,
  ShieldCheck,
  Ship,
  Plane,
  Train,
  Bus,
  Car,
  ParkingSquare,
  Flag,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  Clock,
  Gauge,
  CheckCircle2,
  Radio,
  Zap,
  AlertCircle,
  Crosshair,
  Receipt,
  Film
} from 'lucide-react';
import {
  buildMultimodalItinerary,
  computeLiveTaximeterState,
  projectGpsOntoRoute
} from '../utils/navigationEngine';
import RouteAnimationStudio from './RouteAnimationStudio';

function formatDistTr(km) {
  if (km < 1) return `${Math.max(10, Math.round(km * 1000))} m`;
  return `${km.toFixed(1)} km`;
}

function StepIcon({ step, className = 'w-5 h-5' }) {
  if (!step) return <Navigation className={className} />;
  if (step.kind === 'toll') return <ShieldCheck className={className} />;
  if (step.kind === 'ferry') return <Ship className={className} />;
  if (step.kind === 'flight' || step.kind === 'airport') return <Plane className={className} />;
  if (step.kind === 'parking') return <ParkingSquare className={className} />;
  if (step.kind === 'arrive') return <Flag className={className} />;
  if (step.kind === 'transit' || step.kind === 'transfer') return <Train className={className} />;
  if (step.kind === 'taxi') return <Car className={className} />;
  if (step.modifier && step.modifier.includes('left')) return <CornerUpLeft className={className} />;
  if (step.modifier && step.modifier.includes('right')) return <CornerUpRight className={className} />;
  return <ArrowUp className={className} />;
}

// ============================================================================
// CANLI TAKİP HARİTASI (LEAFLET + CANLI HAREKET EDEN ARAÇ İŞARETÇİSİ)
// ============================================================================
function LiveTrackingMap({
  itinerary,
  telemetry,
  autoFollow,
  darkMode
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const staticLayerRef = useRef(null);
  const dynamicLayerRef = useRef(null);
  const vehicleMarkerRef = useRef(null);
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

  // Harita ilk kurulumu + statik rota pinleri
  useEffect(() => {
    if (!leafletReady || !containerRef.current || !window.L) return;
    const L = window.L;

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: true,
        attributionControl: false
      }).setView(itinerary.polyline[0] || [40.5, 29.0], 9);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
      staticLayerRef.current = L.layerGroup().addTo(map);
      dynamicLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setTimeout(() => map.invalidateSize(), 150);
    }

    const map = mapRef.current;
    map.invalidateSize();
    const sGroup = staticLayerRef.current;
    sGroup.clearLayers();

    const makePin = (symbol, bg) =>
      L.divIcon({
        className: 'yp-nav-pin',
        html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};color:#fff;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.45);">${symbol}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      });

    for (const m of itinerary.markers || []) {
      const styleMap = {
        start: ['A', '#10b981'],
        end: ['B', '#f43f5e'],
        toll: ['₺', '#f59e0b'],
        ferry: ['F', '#0284c7'],
        airport: ['✈', '#0ea5e9'],
        hub: ['M', '#0d9488']
      };
      const [sym, bg] = styleMap[m.type] || ['•', '#64748b'];
      L.marker([m.lat, m.lng], { icon: makePin(sym, bg) })
        .bindPopup(`<b>${m.label}</b>`)
        .addTo(sGroup);
    }

    if (itinerary.polyline.length >= 2) {
      try {
        map.fitBounds(L.latLngBounds(itinerary.polyline), { padding: [36, 36] });
      } catch {
        // ignore
      }
    }
  }, [leafletReady, itinerary]);

  // Dinamik hareket eden katman (geçilen/kalan çizgi + canlı araç/mod ikonu)
  useEffect(() => {
    if (!leafletReady || !mapRef.current || !dynamicLayerRef.current || !window.L) return;
    const L = window.L;
    const dGroup = dynamicLayerRef.current;
    dGroup.clearLayers();

    if (telemetry.remainingPolyline.length >= 2) {
      L.polyline(telemetry.remainingPolyline, {
        color: itinerary.modeId === 'intercity_flight' ? '#38bdf8' : '#94a3b8',
        weight: 4,
        dashArray: itinerary.modeId === 'intercity_flight' ? '10, 8' : '6, 8',
        opacity: 0.75
      }).addTo(dGroup);
    }

    if (telemetry.passedPolyline.length >= 2) {
      L.polyline(telemetry.passedPolyline, {
        color: '#10b981',
        weight: 6,
        opacity: 0.95
      }).addTo(dGroup);
    }

    const liveIcon = L.divIcon({
      className: 'yp-live-vehicle',
      html: `<div style="width:36px;height:36px;border-radius:9999px;background:#0f172a;border:3px solid #10b981;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 0 0 6px rgba(16,185,129,0.28), 0 6px 16px rgba(0,0,0,0.55);">${itinerary.modeIcon}</div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });

    vehicleMarkerRef.current = L.marker(telemetry.position, { icon: liveIcon, zIndexOffset: 1000 }).addTo(dGroup);

    if (autoFollow && telemetry.currentKm > 0.05) {
      mapRef.current.panTo(telemetry.position, { animate: true, duration: 0.35 });
    }
  }, [leafletReady, telemetry, itinerary.modeIcon, itinerary.modeId, autoFollow]);

  return (
    <div className="relative w-full h-72 sm:h-96 rounded-2xl overflow-hidden border border-slate-700/70 bg-slate-900">
      <div
        ref={containerRef}
        className={`w-full h-full ${darkMode ? 'dark-map-tiles' : ''}`}
      />
      <div className="absolute bottom-2.5 left-2.5 z-[400] flex flex-wrap gap-2 text-[10px] font-bold bg-slate-950/90 text-slate-200 px-2.5 py-1.5 rounded-xl border border-slate-800 backdrop-blur-sm">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Kat Edilen
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Gişe (₺)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" /> Feribot / Uçak
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-teal-400 inline-block" /> Metro / Gar
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// ANA CANLI NAVİGASYON & TAKSİMETRE EKRANI
// ============================================================================
export default function LiveNavigationView({
  darkMode,
  fromCity,
  toCity,
  fromDistrict,
  toDistrict,
  fromLabel,
  toLabel,
  fromCoord,
  toCoord,
  osrmDirections,
  liveTollGates,
  calculationResult,
  selectedOptionId,
  setSelectedOptionId,
  trafficLevel,
  ownershipCostPerKm,
  isRoundTrip,
  adultCount,
  childCount,
  discountedCount,
  extraLuggageCount,
  vehicleType = 'car',
  initialSubMode = 'taximeter',
  onBackToWizard
}) {
  const [navSubMode, setNavSubMode] = useState(initialSubMode);
  const [currentKm, setCurrentKm] = useState(0);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simSpeed, setSimSpeed] = useState(30); // 1x, 10x, 30x, 80x
  const [isGpsActive, setIsGpsActive] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [autoFollow, setAutoFollow] = useState(false);
  const [includeOwnershipInMeter, setIncludeOwnershipInMeter] = useState(false);
  const [checkpointToast, setCheckpointToast] = useState(null);

  useEffect(() => {
    setNavSubMode(initialSubMode);
  }, [initialSubMode]);

  const gpsWatchIdRef = useRef(null);
  const lastSpokenStepIdRef = useRef(null);
  const prevCrossedCountRef = useRef(0);

  const activeOption = useMemo(() => {
    return (
      calculationResult.options.find((o) => o.id === selectedOptionId) ||
      calculationResult.options[0] ||
      null
    );
  }, [calculationResult.options, selectedOptionId]);

  const activeModeId = activeOption?.id || 'car_highway';

  // Seçili ulaşım modu için tam canlı yol tarifini üret
  const itinerary = useMemo(() => {
    const built = buildMultimodalItinerary({
      modeId: activeModeId,
      option: activeOption,
      fromCity,
      toCity,
      fromLabel,
      toLabel,
      fromCoord,
      toCoord,
      osrmDirections,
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
    if (activeModeId === 'car_highway') {
      if (vehicleType === 'truck') return { ...built, modeIcon: '🚛' };
      if (vehicleType === 'bus') return { ...built, modeIcon: '🚌' };
    }
    return built;
  }, [
    activeModeId,
    activeOption,
    fromCity,
    toCity,
    fromLabel,
    toLabel,
    fromCoord,
    toCoord,
    osrmDirections,
    liveTollGates,
    calculationResult,
    trafficLevel,
    ownershipCostPerKm,
    isRoundTrip,
    adultCount,
    childCount,
    discountedCount,
    extraLuggageCount,
    vehicleType
  ]);

  // Mod veya rota değiştiğinde sayacı temizle
  useEffect(() => {
    setCurrentKm(0);
    setIsSimulating(false);
    setCheckpointToast(null);
    prevCrossedCountRef.current = 0;
    lastSpokenStepIdRef.current = null;
  }, [activeModeId, fromCity, toCity, fromCoord.lat, fromCoord.lng, toCoord.lat, toCoord.lng]);

  // Canlı taksimetre & konum telemetrisini hesapla
  const telemetry = useMemo(
    () =>
      computeLiveTaximeterState(itinerary, currentKm, {
        includeOwnership: includeOwnershipInMeter
      }),
    [itinerary, currentKm, includeOwnershipInMeter]
  );

  // Gişe / Feribot / Bilet geçildiğinde canlı bildirim (Toast) + opsiyonel Türkçe sesli uyarı
  useEffect(() => {
    const count = telemetry.crossedCheckpoints.length;
    if (count > prevCrossedCountRef.current) {
      const latest = telemetry.crossedCheckpoints[count - 1];
      setCheckpointToast({
        title: latest.title,
        amount: latest.checkpointCost,
        kind: latest.kind
      });
      const t = setTimeout(() => setCheckpointToast(null), 3800);
      prevCrossedCountRef.current = count;
      return () => clearTimeout(t);
    }
    if (count < prevCrossedCountRef.current) {
      prevCrossedCountRef.current = count;
    }
  }, [telemetry.crossedCheckpoints]);

  // Türkçe sesli yol tarifi (Web Speech API)
  useEffect(() => {
    if (!voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    const step = telemetry.currentStep;
    if (!step || lastSpokenStepIdRef.current === step.id) return;
    if (currentKm === 0 && !isSimulating && !isGpsActive) return;

    lastSpokenStepIdRef.current = step.id;
    try {
      window.speechSynthesis.cancel();
      const extraCost =
        step.checkpointCost > 0 ? `. Ücret ${step.checkpointCost} lira.` : '';
      const utter = new SpeechSynthesisUtterance(`${step.title}. ${step.instruction}${extraCost}`);
      utter.lang = 'tr-TR';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech errors
    }
  }, [voiceEnabled, telemetry.currentStep, currentKm, isSimulating, isGpsActive]);

  // Simülasyon döngüsü — Taksimetre & harita akıcı ilerler
  useEffect(() => {
    if (!isSimulating) return;
    const avgKmPerSecReal = Math.max(
      0.008,
      itinerary.totalDistanceKm / Math.max(60, itinerary.totalDurationMin * 60)
    );
    const tickMs = 100;
    const timer = setInterval(() => {
      setCurrentKm((prev) => {
        const next = prev + avgKmPerSecReal * simSpeed * (tickMs / 1000);
        if (next >= itinerary.totalDistanceKm) {
          setIsSimulating(false);
          return itinerary.totalDistanceKm;
        }
        return next;
      });
    }, tickMs);

    return () => clearInterval(timer);
  }, [isSimulating, simSpeed, itinerary.totalDistanceKm, itinerary.totalDurationMin]);

  // Gerçek GPS Takibi (watchPosition)
  const toggleRealGps = () => {
    if (isGpsActive) {
      if (gpsWatchIdRef.current != null && navigator?.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
      gpsWatchIdRef.current = null;
      setIsGpsActive(false);
      setGpsStatus('Gerçek GPS takibi durduruldu.');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Bu tarayıcıda canlı GPS (geolocation) desteklenmiyor; Simülasyon modunu kullanabilirsiniz.');
      return;
    }

    setIsSimulating(false);
    setIsGpsActive(true);
    setAutoFollow(true);
    setGpsStatus('Canlı GPS sinyali bekleniyor...');

    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, speed, accuracy } = pos.coords;
        const proj = projectGpsOntoRoute(
          itinerary.polyline,
          itinerary.cumKm,
          latitude,
          longitude,
          itinerary.totalDistanceKm
        );
        setCurrentKm(proj.snappedKm);
        const speedKmh = speed != null && speed >= 0 ? `${Math.round(speed * 3.6)} km/s` : '—';
        setGpsStatus(
          `GPS Aktif (±${Math.round(accuracy)} m) · Rotaya sapma: ${proj.offRouteMeters} m · Hız: ${speedKmh}`
        );
      },
      (err) => {
        setIsGpsActive(false);
        setGpsStatus(
          err.code === 1
            ? 'GPS izni reddedildi — canlı deneyim için Simülasyonu Başlat butonunu kullanabilirsiniz.'
            : 'GPS konumu alınamadı — Simülasyonu Başlat ile canlı taksimetreyi test edebilirsiniz.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
  };

  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current != null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
    };
  }, []);

  const totalPax = Math.max(1, calculationResult.totalPax || 1);
  const displayedMeterValue = includeOwnershipInMeter
    ? telemetry.liveTotalWithOwnership
    : telemetry.liveCashTotal;
  const estSpeedKmh = Math.round(
    (itinerary.totalDistanceKm / Math.max(1, itinerary.totalDurationMin)) * 60
  );

  return (
    <main className="max-w-4xl mx-auto px-4 py-5 space-y-4">
      {/* ÜST BAŞLIK & MOD SEÇİCİ */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" /> Canlı Navigasyon &amp; Taksimetre Maliyet Sayacı
          </span>
          <h1 className="text-lg sm:text-2xl font-black mt-0.5">
            {fromCity} → {toCity} ({itinerary.modeIcon} {itinerary.modeLabel})
          </h1>
        </div>

        <button
          onClick={onBackToWizard}
          className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold transition ${
            darkMode
              ? 'bg-slate-900 border-slate-700 hover:border-emerald-500/50 text-slate-200'
              : 'bg-white border-slate-300 text-slate-700'
          }`}
        >
          ← Rota Ayarlarına Dön
        </button>
      </div>

      {/* HIZLI ULAŞIM MODU DEĞİŞTİRİCİ (GİŞE, FERİBOT, UÇAK, TREN, METRO, TAKSİ) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {calculationResult.options.map((opt) => {
          const isAct = opt.id === activeModeId;
          return (
            <button
              key={opt.id}
              onClick={() => setSelectedOptionId(opt.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border transition flex items-center gap-1.5 ${
                isAct
                  ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                  : darkMode
                  ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <span>{opt.title.split('(')[0].trim()}</span>
              <span className={`text-[10px] ${isAct ? 'text-emerald-100' : 'text-emerald-400'}`}>
                {opt.totalCost.toLocaleString('tr-TR')} ₺
              </span>
            </button>
          );
        })}
      </div>

      {/* ALT MOD SEÇİCİ: CANLI TAKSİMETRE vs SİNEMATİK ANİMASYON MODU (GIF / VİDEO) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setNavSubMode('taximeter')}
          className={`p-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 transition ${
            navSubMode === 'taximeter'
              ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
              : darkMode
              ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          <Gauge className="w-4 h-4" /> Canlı Taksimetre &amp; Yol Tarifi
        </button>

        <button
          onClick={() => {
            setIsSimulating(false);
            setNavSubMode('animation');
          }}
          className={`p-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 transition ${
            navSubMode === 'animation'
              ? 'bg-blue-600 border-blue-500 text-white shadow-md'
              : darkMode
              ? 'bg-slate-900 border-slate-800 text-orange-400 hover:border-orange-500/40'
              : 'bg-white border-slate-200 text-blue-700'
          }`}
        >
          <Film className="w-4 h-4" /> Animasyon Modu (GIF / Video Dışa Aktar)
        </button>
      </div>

      {/* ANİMASYON MODU (KONUMA GÖRE HARİTA ROTA ANİMASYONU & DIŞA AKTAR) */}
      {navSubMode === 'animation' && (
        <RouteAnimationStudio
          itinerary={itinerary}
          fromCity={fromCity}
          toCity={toCity}
          fromDistrict={fromDistrict}
          toDistrict={toDistrict}
          vehicleType={vehicleType}
          darkMode={darkMode}
          compact={false}
        />
      )}

      {navSubMode === 'taximeter' && (
        <>

      {/* CANLI GİŞE / BİLET GEÇİŞ BİLDİRİMİ (TOAST) */}
      {checkpointToast && (
        <div className="p-3.5 rounded-2xl border border-amber-400/70 bg-amber-500/15 text-amber-200 flex items-center justify-between gap-2 shadow-lg animate-pulse">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black">
            <Zap className="w-5 h-5 text-amber-400 shrink-0" />
            <span>{checkpointToast.title} geçildi!</span>
          </div>
          <span className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-black text-xs sm:text-sm shrink-0">
            +{checkpointToast.amount.toLocaleString('tr-TR')} ₺
          </span>
        </div>
      )}

      {/* ÜST YOL TARİFİ YÖNLENDİRME BANNER'I (TURN-BY-TURN) */}
      <section className="p-4 sm:p-5 rounded-2xl bg-emerald-700 text-white shadow-xl space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-emerald-950/50 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <StepIcon step={telemetry.currentStep} className="w-7 h-7 text-emerald-200" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-2 flex-wrap">
                <span>
                  Adım {telemetry.currentStepIdx + 1} / {itinerary.steps.length}
                </span>
                {telemetry.nextStep && (
                  <span>• {formatDistTr(telemetry.distanceToNextEventKm)} sonra sonraki hamle</span>
                )}
              </div>
              <div className="text-base sm:text-xl font-black leading-tight mt-0.5">
                {telemetry.currentStep?.title}
              </div>
              <div className="text-xs sm:text-sm text-emerald-100 mt-0.5">
                {telemetry.currentStep?.instruction}
              </div>
            </div>
          </div>

          <button
            onClick={() => setVoiceEnabled((v) => !v)}
            title="Türkçe Sesli Yol Tarifi"
            className={`p-2.5 rounded-xl border shrink-0 transition ${
              voiceEnabled
                ? 'bg-white text-emerald-800 border-white'
                : 'bg-emerald-800/70 text-emerald-100 border-emerald-500/40 hover:bg-emerald-800'
            }`}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        {/* Sıradaki Gişe / Feribot / Bilet Önizlemesi */}
        {telemetry.nextPaidCheckpoint && (
          <div className="px-3 py-2 rounded-xl bg-emerald-950/45 border border-emerald-400/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Sıradaki Ücretli Nokta: {telemetry.nextPaidCheckpoint.title}
            </span>
            <span className="font-black text-white">
              {formatDistTr(Math.max(0, telemetry.nextPaidCheckpoint.atKm - telemetry.currentKm))} sonra ·{' '}
              +{telemetry.nextPaidCheckpoint.checkpointCost.toLocaleString('tr-TR')} ₺
            </span>
          </div>
        )}
      </section>

      {/* DİJİTAL TAKSİMETRE MALİYET EKRANI (YOL ALDIKÇA ANLIK ARTAR) */}
      <section
        className={`p-5 rounded-2xl border space-y-4 shadow-xl ${
          darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Gauge className="w-4 h-4" /> Canlı Taksimetre — Yol Aldıkça Artan Yol Parası
            </div>
            <div className="flex items-baseline gap-2.5 mt-1">
              <span className="font-mono text-3xl sm:text-4xl font-black tracking-tight text-emerald-400 tabular-nums">
                {displayedMeterValue.toLocaleString('tr-TR', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}{' '}
                ₺
              </span>
              {totalPax > 1 && (
                <span className="text-xs font-bold opacity-75">
                  (Kişi başı: {(displayedMeterValue / totalPax).toFixed(2)} ₺)
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5 text-xs">
            {ownershipCostPerKm > 0 && itinerary.continuousRate?.ownershipPerKm > 0 && (
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold">
                <input
                  type="checkbox"
                  checked={includeOwnershipInMeter}
                  onChange={(e) => setIncludeOwnershipInMeter(e.target.checked)}
                  className="accent-emerald-500"
                />
                Amortisman/Lastik Dahil (+{telemetry.liveOwnershipCost.toFixed(2)} ₺)
              </label>
            )}
            <div className="text-[11px] opacity-70">
              Rota Hedefi: <b>{(activeOption?.totalCost || 0).toLocaleString('tr-TR')} ₺</b> (
              {isRoundTrip ? 'Gidiş-Dönüş toplam; sayaç tek yön seyir' : 'Tek yön'})
            </div>
          </div>
        </div>

        {/* 4 Anlık Maliyet Kırılım Kutusu */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
            <div className="text-[10px] opacity-70">Yakıt / EV / Taksimetre</div>
            <div className="font-mono font-black text-sm text-emerald-400 mt-0.5 tabular-nums">
              {telemetry.liveFuelOrMeterCost.toFixed(2)} ₺
            </div>
            <div className="text-[10px] opacity-60">{telemetry.drivenKm} km sürüş</div>
          </div>

          <div className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
            <div className="text-[10px] opacity-70">Gişe / Köprü / Feribot</div>
            <div className="font-mono font-black text-sm text-amber-400 mt-0.5 tabular-nums">
              {telemetry.liveTollAndFerryCost.toFixed(2)} ₺
            </div>
            <div className="text-[10px] opacity-60">
              {telemetry.crossedCheckpoints.filter((c) => c.costCategory === 'toll').length} geçiş işlendi
            </div>
          </div>

          <div className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
            <div className="text-[10px] opacity-70">Bilet / Metro / Uçak</div>
            <div className="font-mono font-black text-sm text-sky-400 mt-0.5 tabular-nums">
              {telemetry.liveTicketCost.toFixed(2)} ₺
            </div>
            <div className="text-[10px] opacity-60">
              {telemetry.crossedCheckpoints.filter((c) => c.costCategory === 'ticket').length} biniş/aktarma
            </div>
          </div>

          <div className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
            <div className="text-[10px] opacity-70">Otopark &amp; Amortisman</div>
            <div className="font-mono font-black text-sm text-rose-400 mt-0.5 tabular-nums">
              {(telemetry.liveParkingCost + telemetry.liveOwnershipCost).toFixed(2)} ₺
            </div>
            <div className="text-[10px] opacity-60">
              Park: {telemetry.liveParkingCost} ₺ · Yıp: {telemetry.liveOwnershipCost.toFixed(1)} ₺
            </div>
          </div>
        </div>

        {/* İlerleme Çubuğu (Scrubber) + Telemetri Özeti */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between text-[11px] font-bold">
            <span className="text-emerald-400">
              Kat Edilen: {telemetry.currentKm.toFixed(1)} km / {itinerary.totalDistanceKm.toFixed(1)} km (%{telemetry.progressPct})
            </span>
            <span className="flex items-center gap-3 opacity-80">
              <span>Kalan: {telemetry.remainingKm} km</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> ~{Math.floor(telemetry.remainingMin / 60)} sa{' '}
                {telemetry.remainingMin % 60} dk
              </span>
              <span>Ort. {estSpeedKmh} km/s</span>
            </span>
          </div>

          <input
            type="range"
            min="0"
            max={itinerary.totalDistanceKm}
            step="0.1"
            value={currentKm}
            onChange={(e) => {
              setIsSimulating(false);
              setCurrentKm(Number(e.target.value));
            }}
            className="w-full accent-emerald-500 cursor-pointer"
            aria-label="Rota ilerleme kilometresi"
          />
        </div>

        {/* KONTROL BUTONLARI: SİMÜLASYON + HIZ + GERÇEK GPS + SIFIRLA */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                if (currentKm >= itinerary.totalDistanceKm) setCurrentKm(0);
                setIsGpsActive(false);
                setIsSimulating((s) => !s);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition shadow-md ${
                isSimulating
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isSimulating ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isSimulating
                ? 'Duraklat'
                : currentKm > 0 && currentKm < itinerary.totalDistanceKm
                ? 'Devam Et'
                : 'Canlı Simülasyonu Başlat'}
            </button>

            <div className={`flex items-center rounded-xl border p-0.5 text-[11px] font-extrabold ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
              {[1, 10, 30, 80].map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSimSpeed(sp)}
                  className={`px-2 py-1.5 rounded-lg transition ${
                    simSpeed === sp ? 'bg-emerald-600 text-white' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            <button
              onClick={toggleRealGps}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition ${
                isGpsActive
                  ? 'bg-sky-600 border-sky-500 text-white'
                  : darkMode
                  ? 'bg-slate-950 border-slate-700 text-sky-400 hover:border-sky-500/60'
                  : 'bg-sky-50 border-sky-200 text-sky-700'
              }`}
            >
              <LocateFixed className={`w-4 h-4 ${isGpsActive ? 'animate-pulse' : ''}`} />
              {isGpsActive ? 'GPS Takibi Aktif' : 'Gerçek GPS Takibi'}
            </button>

            <button
              onClick={() => {
                setIsSimulating(false);
                setCurrentKm(0);
                setCheckpointToast(null);
                prevCrossedCountRef.current = 0;
              }}
              className={`p-2.5 rounded-xl border transition ${
                darkMode
                  ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                  : 'bg-slate-100 border-slate-300 text-slate-700'
              }`}
              title="Başa Sar"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setAutoFollow((f) => !f)}
            className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 ${
              autoFollow
                ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400'
                : darkMode
                ? 'bg-slate-950 border-slate-800 text-slate-400'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" /> Kamera Takibi: {autoFollow ? 'Açık' : 'Kapalı'}
          </button>
        </div>

        {gpsStatus && (
          <div className="px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-[11px] flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {gpsStatus}
          </div>
        )}
      </section>

      {/* CANLI HARİTA + ADIM ADIM YOL TARİFİ LİSTESİ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 space-y-2">
          <LiveTrackingMap
            itinerary={itinerary}
            telemetry={telemetry}
            autoFollow={autoFollow}
            darkMode={darkMode}
          />
        </div>

        {/* ADIM ADIM YOL TARİFİ & ÜCRET CHECKPOINT LİSTESİ */}
        <section
          className={`lg:col-span-5 rounded-2xl border overflow-hidden ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className={`px-4 py-3 border-b flex items-center justify-between text-xs font-extrabold ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
            <span className="flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-emerald-400" />
              Adım Adım Yol Tarifi ({itinerary.steps.length} adım)
            </span>
            <span className="text-[10px] opacity-65">Tıkla → O km&apos;ye git</span>
          </div>

          <div className="max-h-80 sm:max-h-96 overflow-y-auto divide-y divide-slate-800/60">
            {itinerary.steps.map((st, idx) => {
              const isPast = idx < telemetry.currentStepIdx;
              const isCurrent = idx === telemetry.currentStepIdx;
              const isPaid = st.checkpointCost > 0;

              return (
                <button
                  key={st.id}
                  onClick={() => {
                    setIsSimulating(false);
                    setCurrentKm(st.atKm);
                  }}
                  className={`w-full text-left px-3.5 py-3 flex items-start gap-2.5 transition ${
                    isCurrent
                      ? 'bg-emerald-600/20 border-l-4 border-emerald-500'
                      : isPast
                      ? 'opacity-55 hover:opacity-90'
                      : darkMode
                      ? 'hover:bg-slate-800/60'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isPaid
                        ? 'bg-amber-500/20 text-amber-400'
                        : isCurrent
                        ? 'bg-emerald-600 text-white'
                        : isPast
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : darkMode
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isPast ? <CheckCircle2 className="w-4 h-4" /> : <StepIcon step={st} className="w-4 h-4" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-extrabold truncate">{st.title}</span>
                      <span className="text-[10px] font-mono opacity-65 shrink-0">
                        {st.atKm.toFixed(1)} km
                      </span>
                    </div>
                    <div className="text-[11px] opacity-75 mt-0.5 leading-snug">{st.instruction}</div>
                    {st.badge && (
                      <span className="inline-block mt-1 text-[10px] font-black px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        {st.badge}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
        </>
      )}
    </main>
  );
}
