import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Navigation,
  ArrowUpDown,
  Bookmark,
  Car,
  Tag,
  Sun,
  Moon,
  RefreshCw,
  Play,
  Pause,
  RotateCcw,
  LocateFixed,
  Volume2,
  VolumeX,
  Film,
  Receipt,
  Copy,
  Check,
  Share2,
  X,
  ChevronLeft,
  ChevronRight,
  Menu,
  ShieldCheck,
  Ship,
  Plane,
  Train,
  Bus,
  Truck,
  Bike,
  Zap,
  ParkingSquare,
  Flag,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  Plus,
  Clock,
  Fuel,
  Weight,
  SlidersHorizontal,
  ExternalLink,
  Route,
  CheckCircle2,
  Wrench,
  MapPin,
  Star,
  Compass,
  BookOpen
} from 'lucide-react';
import {
  DEFAULT_FUEL_PRICES,
  PROVINCE_FUEL_OVERRIDES,
  DEFAULT_TOLL_GATES_GEO_DB,
  DEFAULT_PARKING_ZONES,
  DEFAULT_CITY_TRANSIT
} from './data/turkeyData';
import {
  MAX_SAVED_ROUTES,
  loadSavedVehicles,
  persistSavedVehicles,
  loadActiveVehicleId,
  persistActiveVehicleId,
  loadSavedRoutes,
  persistSavedRoutes,
  loadSavedAddresses,
  persistSavedAddresses,
  computeVehicleDrivvoAnalytics,
  resolveEffectiveVehicleForNav
} from './utils/storage';
import {
  calculateHaversineKm,
  calculateMultimodalRoute,
  computeVehicleTireAndOwnership,
  detectTollsFromPolyline,
  getFallbackTollsForPair
} from './utils/routeCalculator';
import {
  buildMultimodalItinerary,
  computeLiveTaximeterState,
  projectGpsOntoRoute,
  computeDynamicSegmentSpeed
} from './utils/navigationEngine';
import NavMapCanvas from './components/NavMapCanvas';
import PlaceInput, {
  reverseGeocodeAny,
  detectUserLocationSmart
} from './components/PlaceInput';
import SavedRoutesPanel, {
  RouteIconGlyph,
  getRouteIconBadgeClass
} from './components/SavedRoutesPanel';
import GaragePanel from './components/GaragePanel';
import MyAddressesPanel from './components/MyAddressesPanel';
import RouteAnimationStudio from './components/RouteAnimationStudio';
import AlternativeRoutesPanel from './components/AlternativeRoutesPanel';
import {
  generateSmartAlternatives,
  getCurrentClockHHMM
} from './utils/alternativeTransitEngine';
import { getUrbanTransitForCity, TOP_5_CITIES } from './data/urbanTransitData';
import { formatStreetPointLabel } from './data/streetCatalog';
import LiveNavigationHud from './components/LiveNavigationHud';
import {
  fetchLiveRoadContextAround,
  resolveLiveRoadHudContext
} from './utils/roadSignsService';
import { fetchNearbyTransitClient } from './utils/nearbyTransitService';
import {
  analyzeRouteTraffic,
  findAheadTrafficAlert
} from './utils/trafficService';
import {
  computeLivePhysicsConsumption,
  fetchRouteElevationProfile,
  sampleGradeAtKm
} from './utils/vehiclePhysicsEngine';
import {
  downsampleTelemetryLog,
  buildTelemetryEvents,
  synthesizeFallbackReplaySamples,
  sampleReplayFrameAtTime
} from './utils/tripReplayEngine';

function formatDurationTr(min) {
  const m = Math.max(1, Math.round(min || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} dk`;
  return `${h} sa ${rem} dk`;
}

function formatDistTr(km) {
  if (!Number.isFinite(km) || km <= 0.004) return '0 m';
  if (km < 1) return `${Math.max(10, Math.round(km * 1000))} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

// İstemci tarafı Valhalla Polyline6 çözücü (sunucu yedekli ücretsiz yol için)
function decodePolyline6Client(str) {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coords = [];
  while (index < str.length) {
    let shift = 0;
    let result = 0;
    let b;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    coords.push([Number((lat / 1e6).toFixed(6)), Number((lng / 1e6).toFixed(6))]);
  }
  return coords;
}

function translateClientModifierTr(mod = '') {
  const m = String(mod || '').toLowerCase();
  if (m === 'uturn') return 'U Dönüşü Yapın';
  if (m === 'sharp right') return 'Keskin Sağa Dönün';
  if (m === 'right') return 'Sağa Dönün';
  if (m === 'slight right') return 'Hafif Sağa Yönelin';
  if (m === 'sharp left') return 'Keskin Sola Dönün';
  if (m === 'left') return 'Sola Dönün';
  if (m === 'slight left') return 'Hafif Sola Yönelin';
  return 'Düz Devam Edin';
}

function parseClientOsrmSteps(route, fallbackLat, fallbackLng) {
  const steps = [];
  let cumKm = 0;
  for (const leg of route?.legs || []) {
    for (const s of leg.steps || []) {
      const m = s.maneuver || {};
      const type = String(m.type || '').toLowerCase();
      const mod = String(m.modifier || 'straight').toLowerCase();
      const distKm = Number(((s.distance || 0) / 1000).toFixed(2));
      const durMin = Number(((s.duration || 0) / 60).toFixed(1));
      const roadLabel = [s.ref, s.name].filter(Boolean).join(' · ') || 'Ana Yol';
      const loc = Array.isArray(m.location) ? m.location : [fallbackLng, fallbackLat];

      let title = translateClientModifierTr(mod);
      let instruction = `${title} — ${roadLabel}`;
      let kind = 'turn';

      if (type === 'depart') {
        kind = 'depart';
        title = 'Yola Çıkın';
        instruction = `${roadLabel} yönünde ilerleyin`;
      } else if (type === 'arrive') {
        kind = 'arrive';
        title = 'Hedefe Ulaştınız';
        instruction = `${roadLabel} varış noktasına ulaştınız`;
      } else if (type === 'roundabout' || type === 'rotary') {
        const exit = m.exit ? `${m.exit}. Çıkıştan Dönün` : 'Kavşaktan Dönün';
        title = exit;
        instruction = `Döner kavşaktan ${m.exit ? `${m.exit}. çıkışa` : 'çıkışa'} — ${roadLabel}`;
      } else if (type === 'on ramp' || type === 'merge') {
        title = 'Otoyola / Ana Yola Katılın';
        instruction = `${translateClientModifierTr(mod)} — ${roadLabel}`;
      } else if (type === 'off ramp') {
        title = 'Otoyol / Kavşak Çıkışı';
        instruction = `${translateClientModifierTr(mod)} — ${roadLabel} çıkışından ayrılın`;
      } else if (type === 'fork') {
        title = mod.includes('left') ? 'Soldan Devam Edin' : 'Sağdan Devam Edin';
        instruction = `Yol ayrımında ${mod.includes('left') ? 'sol' : 'sağ'} şeritte kalarak ${roadLabel} yönüne ilerleyin`;
      } else if (type === 'new name' || type === 'continue') {
        title = mod && mod !== 'straight' ? translateClientModifierTr(mod) : 'Düz Devam Edin';
        instruction = `${roadLabel} boyunca ilerleyin`;
      }

      const firstInter = Array.isArray(s.intersections) ? s.intersections[0] : null;
      const lanes = Array.isArray(firstInter?.lanes)
        ? firstInter.lanes.map((l) => ({
            valid: Boolean(l.valid),
            indications: Array.isArray(l.indications) ? l.indications : ['straight']
          }))
        : null;

      steps.push({
        id: `osrm_c_${steps.length}`,
        atKm: Number(cumKm.toFixed(2)),
        distanceKm: distKm,
        durationMin: durMin,
        kind,
        maneuverType: type || 'turn',
        modifier: mod || 'straight',
        title,
        instruction,
        roadOrLine: roadLabel,
        ref: s.ref || '',
        destinations: s.destinations || '',
        lanes,
        lat: Number((loc[1] ?? fallbackLat).toFixed(6)),
        lng: Number((loc[0] ?? fallbackLng).toFixed(6)),
        checkpointCost: 0
      });
      cumKm += distKm;
    }
  }
  return steps;
}

function mapClientValhallaModifier(type) {
  if (type === 9) return 'slight right';
  if (type === 10 || type === 20 || type === 18) return 'right';
  if (type === 11) return 'sharp right';
  if (type === 12 || type === 13) return 'uturn';
  if (type === 14) return 'sharp left';
  if (type === 15 || type === 21 || type === 19) return 'left';
  if (type === 16) return 'slight left';
  return 'straight';
}

function NavStepIcon({ step, className = 'w-6 h-6' }) {
  if (!step) return <Navigation className={className} />;
  if (step.kind === 'toll') return <ShieldCheck className={className} />;
  if (step.kind === 'ferry') return <Ship className={className} />;
  if (step.kind === 'flight' || step.kind === 'airport') return <Plane className={className} />;
  if (step.kind === 'parking') return <ParkingSquare className={className} />;
  if (step.kind === 'arrive') return <Flag className={className} />;
  if (step.kind === 'transit' || step.kind === 'transfer') return <Train className={className} />;
  if (step.modifier && step.modifier.includes('uturn')) return <RotateCcw className={className} />;
  if (step.maneuverType === 'roundabout' || step.maneuverType === 'rotary') return <RefreshCw className={className} />;
  if (step.modifier && step.modifier.includes('left')) return <CornerUpLeft className={className} />;
  if (step.modifier && step.modifier.includes('right')) return <CornerUpRight className={className} />;
  return <ArrowUp className={className} />;
}

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [mapStyle, setMapStyle] = useState('street'); // 'street' | 'dark' | 'satellite' — varsayılan net Yol Haritası (iPhone siyah ekran sıfır!)
  const [activeTab, setActiveTab] = useState('route'); // 'route' | 'alternatif' | 'saved' | 'garage' | 'addresses' | 'prices'
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [routePanelStage, setRoutePanelStage] = useState('home'); // 'home' (Kırmızı+Harita) | 'search' (Sarı: Nereden/Nereye + Favoriler) | 'details' (Yeşil: Tam Menü)
  const [isOriginEmpty, setIsOriginEmpty] = useState(true); // Uygulama açılınca başlangıç (hareket yeri) de boş başlar
  const [isDestinationEmpty, setIsDestinationEmpty] = useState(true); // Hedef de boş başlar
  const [favPickTarget, setFavPickTarget] = useState('from'); // Başlangıç boşsa önce 'from', sonra 'to'

  // KALKIŞ & VARIŞ KONUMLARI (SOKAK / CADDE SEVİYESİNDEN BAŞLAR)
  const [fromPoint, setFromPoint] = useState({
    province: 'Bursa',
    district: 'Nilüfer',
    neighborhood: 'Ataevler Mah.',
    street: 'Yılmaz Akkılıç Cad.',
    lat: 40.2248,
    lng: 28.9518
  });
  const [toPoint, setToPoint] = useState({
    province: 'Bursa',
    district: 'Osmangazi',
    neighborhood: 'Heykel / Atatürk Cad.',
    street: 'Atatürk Cad.',
    lat: 40.1828,
    lng: 29.0672
  });

  const [pickMode, setPickMode] = useState(null); // 'from' | 'to' | null
  const [toastMsg, setToastMsg] = useState(null);

  // KAYITLI ARAÇ GARAJI (localStorage)
  const [vehicles, setVehicles] = useState(() => loadSavedVehicles());
  const [activeVehicleId, setActiveVehicleId] = useState(() =>
    loadActiveVehicleId(loadSavedVehicles())
  );

  useEffect(() => {
    persistSavedVehicles(vehicles);
  }, [vehicles]);

  useEffect(() => {
    persistActiveVehicleId(activeVehicleId);
  }, [activeVehicleId]);

  const activeVehicle = useMemo(
    () => vehicles.find((v) => v.id === activeVehicleId) || vehicles[0],
    [vehicles, activeVehicleId]
  );

  // Aracım bölümündeki Gerçek Yakıt Tüketimi (yakıt fişleri/defter) aktifse navigasyon & rota hesabına uygula!
  const effectiveActiveVehicle = useMemo(
    () => resolveEffectiveVehicleForNav(activeVehicle),
    [activeVehicle]
  );

  const [droppedPin, setDroppedPin] = useState(null); // { lat, lng, loading, point, label }
  const [garageInitialSubMode, setGarageInitialSubMode] = useState(null); // 'trips' | 'drivvo' | null
  const [routeElevation, setRouteElevation] = useState(null);

  const totalUrgentReminders = useMemo(
    () =>
      vehicles.reduce(
        (sum, v) => sum + computeVehicleDrivvoAnalytics(v).urgentReminderCount,
        0
      ),
    [vehicles]
  );

  // KAYITLI 10 GÜZERGÂH (localStorage)
  const [savedRoutes, setSavedRoutes] = useState(() => loadSavedRoutes());

  useEffect(() => {
    persistSavedRoutes(savedRoutes);
  }, [savedRoutes]);

  // ADRESLERİM (EV ADRESİM, İŞ ADRESİM, FAVORİ & KAYITLI ADRESLER)
  const [savedAddresses, setSavedAddresses] = useState(() => loadSavedAddresses());

  useEffect(() => {
    persistSavedAddresses(savedAddresses);
  }, [savedAddresses]);

  // HIZLI YOLCULUK AYARLARI
  const [selectedModeId, setSelectedModeId] = useState('car_highway');
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [trafficLevel, setTrafficLevel] = useState('normal');
  const [parkingHours, setParkingHours] = useState(0);
  const [passengers, setPassengers] = useState(1);
  const [selectedSmartAltId, setSelectedSmartAltId] = useState('bus_metro_transfer');
  const [departureTime, setDepartureTime] = useState(() => getCurrentClockHHMM());
  const [transitCardType, setTransitCardType] = useState('full'); // 'full' | 'student'
  const [parkRideParkType, setParkRideParkType] = useState('free_street');
  const [parkRideLastMile, setParkRideLastMile] = useState('walk');
  const [originLiveStops, setOriginLiveStops] = useState(null);
  const [destLiveStops, setDestLiveStops] = useState(null);
  const [nearbyStopsLoading, setNearbyStopsLoading] = useState(false);
  const [customUrbanFares, setCustomUrbanFares] = useState({});
  const [navSourceMode, setNavSourceMode] = useState('standard'); // 'standard' | 'alternatif'

  // CANLI TARİFE, TRAFİK & FİYAT VERİLERİ
  const [showTrafficLayer, setShowTrafficLayer] = useState(true);
  const [tariffCity, setTariffCity] = useState('Bursa');
  const [liveProvinceFuels, setLiveProvinceFuels] = useState(() => ({ ...PROVINCE_FUEL_OVERRIDES }));
  const [fuelPrices, setFuelPrices] = useState({ ...DEFAULT_FUEL_PRICES });
  const [destFuelPrices, setDestFuelPrices] = useState({ ...DEFAULT_FUEL_PRICES });
  const [liveTollGates, setLiveTollGates] = useState(DEFAULT_TOLL_GATES_GEO_DB);
  const [liveParkingZones, setLiveParkingZones] = useState(DEFAULT_PARKING_ZONES);
  const [liveCityTransit, setLiveCityTransit] = useState(DEFAULT_CITY_TRANSIT);
  const [tollOverrides, setTollOverrides] = useState({});
  const [priceSyncState, setPriceSyncState] = useState({
    loading: false,
    allLive: false,
    liveCount: 0,
    liveModules: [],
    sourceName: '28 Aralık 2026 Güncel Akaryakıt & 5 Büyük İl Tarifesi',
    fetchedAt: new Date().toISOString()
  });

  useEffect(() => {
    if (fromPoint?.province) {
      setTariffCity(fromPoint.province);
    }
  }, [fromPoint?.province]);

  // ÇOKLU ALTERNATİF ROTALAR (ÜCRETLİ OTOYOL + ÜCRETSİZ DEVLET YOLU)
  const [routeAlternatives, setRouteAlternatives] = useState([
    {
      id: 'route_fast',
      label: 'En Hızlı Rota (Otoyol)',
      isTollFree: false,
      distanceKm: 154.8,
      durationMin: 112,
      polyline: [
        [40.2244, 28.9512],
        [41.0338, 28.9778]
      ],
      steps: []
    }
  ]);
  const [selectedAltId, setSelectedAltId] = useState('route_fast');
  const [routesLoading, setRoutesLoading] = useState(false);

  const selectedRouteAlt = useMemo(
    () =>
      routeAlternatives.find((r) => r.id === selectedAltId) || routeAlternatives[0],
    [routeAlternatives, selectedAltId]
  );

  const osrmData = useMemo(
    () => ({
      distanceKm: selectedRouteAlt?.distanceKm ?? 10,
      durationMin: selectedRouteAlt?.durationMin ?? 15,
      polyline: selectedRouteAlt?.polyline || [
        [fromPoint.lat, fromPoint.lng],
        [toPoint.lat, toPoint.lng]
      ],
      steps: selectedRouteAlt?.steps || [],
      isTollFree: Boolean(selectedRouteAlt?.isTollFree),
      loading: routesLoading
    }),
    [selectedRouteAlt, fromPoint, toPoint, routesLoading]
  );

  // CANLI NAVİGASYON, SERBEST SÜRÜŞ & GERÇEKLEŞEN MALİYET STATE
  const [isNavigating, setIsNavigating] = useState(false);
  const [isFreeDrive, setIsFreeDrive] = useState(false);
  const [freeDriveStartMs, setFreeDriveStartMs] = useState(null);
  const [freeDriveNowMs, setFreeDriveNowMs] = useState(() => Date.now());
  const [gpsDrivenTrail, setGpsDrivenTrail] = useState([]);
  const [isRerouting, setIsRerouting] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simSpeed, setSimSpeed] = useState(30);
  const [currentKm, setCurrentKm] = useState(0);
  const [simElapsedSec, setSimElapsedSec] = useState(0);
  const [autoFollow, setAutoFollow] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [isRealGpsTracking, setIsRealGpsTracking] = useState(false);
  const [liveGpsPos, setLiveGpsPos] = useState(null);
  const [liveSpeedKmh, setLiveSpeedKmh] = useState(0);
  const [checkpointToast, setCheckpointToast] = useState(null);
  const [tripSummaryModal, setTripSummaryModal] = useState(null);

  // ROTA DIŞI YENİDEN HESAPLAMADA SIFIRLANMAYAN GERÇEK GPS ODOMETRE, FİZİK & MALİYET DEFTERİ
  const [gpsFixState, setGpsFixState] = useState('idle'); // 'idle' | 'connecting' | 'locked' | 'weak'
  const [gpsOdometerKm, setGpsOdometerKm] = useState(0);
  const [gpsAccruedFuelCost, setGpsAccruedFuelCost] = useState(0);
  const [gpsAccruedTollCost, setGpsAccruedTollCost] = useState(0);
  const [gpsAccruedLiters, setGpsAccruedLiters] = useState(0);
  const [liveGpsGradePct, setLiveGpsGradePct] = useState(0);
  const [liveAccelMs2, setLiveAccelMs2] = useState(0);
  const [liveStopAndGoCount, setLiveStopAndGoCount] = useState(0);
  const [liveIdleSeconds, setLiveIdleSeconds] = useState(0);
  const [tripPlannedEstimate, setTripPlannedEstimate] = useState(null);
  const [osmRoadSnapshot, setOsmRoadSnapshot] = useState(null);

  // DEFTER SEYAHAT KAYDI YENİDEN OYNATMA (GERÇEK SÜRELİ + HIZLANDIRILABİLİR)
  const [replaySession, setReplaySession] = useState(null); // { trip, samples, totalSec }
  const [replayElapsedSec, setReplayElapsedSec] = useState(0);
  const [isReplayPlaying, setIsReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState(1);

  // OPSİYONEL GERÇEK CANLI TRAFİK AKIŞI ANAHTARI (TomTom Traffic Flow — ücretsiz 2.500 istek/gün)
  const [tomtomTrafficKey, setTomtomTrafficKey] = useState(() => {
    try {
      return (
        localStorage.getItem('yolparasi_tomtom_key') ||
        (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TOMTOM_API_KEY) ||
        ''
      );
    } catch {
      return '';
    }
  });
  const [tomtomKeyDraft, setTomtomKeyDraft] = useState(() => {
    try {
      return localStorage.getItem('yolparasi_tomtom_key') || '';
    } catch {
      return '';
    }
  });

  const gpsWatchRef = useRef(null);
  const prevCrossedRef = useRef(0);
  const lastSpokenRef = useRef(null);
  const lastRerouteMsRef = useRef(0);
  const isReroutingRef = useRef(false);
  const rerouteSeqRef = useRef(0);
  const offRouteHitsRef = useRef(0);
  const liveSpeedRef = useRef(0);
  const simTickRef = useRef(0);
  const itineraryRef = useRef(null);
  const prevGpsFixRef = useRef(null);
  const prevOdoFixRef = useRef(null);
  const lastValidHeadingRef = useRef(0);
  const gpsOdometerKmRef = useRef(0);
  const gpsAccruedFuelCostRef = useRef(0);
  const gpsAccruedTollCostRef = useRef(0);
  const gpsAccruedLitersRef = useRef(0);
  const tripLogSamplesRef = useRef([]);
  const lastSampleLoggedMsRef = useRef(0);
  const recordedViaGpsRef = useRef(false);
  const lastGpsFixAtRef = useRef(0);
  const gpsFallbackTimerRef = useRef(null);
  const prevGpsAltRef = useRef(null);
  const wasStoppedRef = useRef(false);
  const stopAndGoCountRef = useRef(0);
  const idleSecondsRef = useRef(0);
  const maxSpeedKmhRef = useRef(0);
  const tripStartMsRef = useRef(null);
  const routeElevationRef = useRef(null);
  const effectiveVehicleRef = useRef(effectiveActiveVehicle);
  const activeFuelUnitPriceRef = useRef(78.4);
  const gpsFirstFixRef = useRef(false);
  const gpsStageRef = useRef('high');
  const wakeLockRef = useRef(null);
  const gpsCrossedTollIdsRef = useRef(new Set());
  const isRealGpsRef = useRef(false);
  const isNavigatingRef = useRef(false);
  const isFreeDriveRef = useRef(false);
  const voiceEnabledRef = useRef(false);
  const toPointRef = useRef(toPoint);
  const selectedRouteAltRef = useRef(selectedRouteAlt);
  const liveTollGatesRef = useRef([]);
  const activeAxleClassRef = useRef(1);
  const calcResultRef = useRef(null);
  const activeVehicleRatesRef = useRef({
    perKmUrban: 4.5,
    perKmHighway: 3.4,
    avgPerKm: 4.1
  });

  // MODALLAR
  const [showAnimModal, setShowAnimModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const showToast = useCallback((type, text, action = null) => {
    setToastMsg({ type, text, action });
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), toastMsg.action ? 10000 : 5500);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // CANLI FİYAT SENKRONİZASYONU (5 BÜYÜK İL + AKARYAKIT + EV + KGM + OTOPARK)
  const syncLivePrices = useCallback(
    async (force = false, overrideCity = null) => {
      const targetCity = overrideCity || fromPoint.province;
      setPriceSyncState((p) => ({ ...p, loading: true }));
      try {
        const qs = new URLSearchParams({
          fromCity: targetCity,
          toCity: toPoint.province,
          force: force ? '1' : '0'
        });
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 12000);
        const res = await fetch(`/api/prices/all?${qs.toString()}`, { signal: ctrl.signal });
        clearTimeout(t);
        if (res.ok) {
          const data = await res.json();
          if (data?.fuel?.from?.prices) {
            setLiveProvinceFuels((prev) => ({
              ...prev,
              [targetCity]: { ...data.fuel.from.prices }
            }));
            if (targetCity === fromPoint.province) {
              setFuelPrices({ ...data.fuel.from.prices });
            }
          }
          if (data?.fuel?.to?.prices) {
            setLiveProvinceFuels((prev) => ({
              ...prev,
              [toPoint.province]: { ...data.fuel.to.prices }
            }));
            setDestFuelPrices({ ...data.fuel.to.prices });
          }
          if (Array.isArray(data?.tolls?.tolls) && data.tolls.tolls.length > 0) {
            setLiveTollGates(data.tolls.tolls);
          }
          if (Array.isArray(data?.parking?.zones) && data.parking.zones.length > 0) {
            setLiveParkingZones(data.parking.zones);
          }
          if (data?.transit?.cities) {
            setLiveCityTransit((prev) => ({ ...prev, ...data.transit.cities }));
          }
          const liveCount = Number(data?.transit?.liveCount || 0);
          const liveModules = Array.isArray(data?.summary?.liveModules)
            ? data.summary.liveModules
            : [];
          const sourceName =
            data?.transit?.sourceName ||
            `5 Büyük İl Resmi Tarifeleri (${liveCount}/5 canlı)`;
          setPriceSyncState({
            loading: false,
            allLive: Boolean(data?.summary?.allLive) || liveCount > 0,
            liveCount,
            liveModules,
            sourceName,
            fetchedAt: data.fetchedAt || new Date().toISOString()
          });
          if (force) {
            const modText = liveModules.length > 0 ? liveModules.join(', ') : '28 Ara 2026 güncel';
            showToast(
              'ok',
              `5 büyük il & akaryakıt tarifeleri kontrol edildi (${liveCount}/5 il canlı · ${modText}).`
            );
          }
          return;
        }
      } catch {
        // Statik dağıtımda (Vercel vb.) doğrulanmış 28 Aralık 2026 akaryakıt & 5 büyük il tarifeleri aktif
      }
      if (force) {
        const refFuel = PROVINCE_FUEL_OVERRIDES[fromPoint.province] || DEFAULT_FUEL_PRICES;
        setLiveProvinceFuels((prev) => ({ ...PROVINCE_FUEL_OVERRIDES, ...prev }));
        if (targetCity === fromPoint.province) {
          setFuelPrices({ ...refFuel });
        }
        setLiveCityTransit((prev) => ({ ...DEFAULT_CITY_TRANSIT, ...prev }));
      }
      setPriceSyncState((p) => ({
        ...p,
        loading: false,
        sourceName: '28 Aralık 2026 Güncel Akaryakıt & 5 Büyük İl Tarifesi',
        fetchedAt: new Date().toISOString()
      }));
      if (force) {
        showToast(
          'ok',
          '28 Aralık 2026 güncel akaryakıt ve 5 büyük il (İST·ANK·İZM·BRS·ANT) tarifeleri kontrol edildi.'
        );
      }
    },
    [fromPoint.province, toPoint.province, showToast]
  );

  useEffect(() => {
    syncLivePrices(false);
  }, [syncLivePrices]);

  // ÜCRETLİ + ÜCRETSİZ ALTERNATİF KARAYOLU ROTALARINI ÇEK (/api/route/directions + doğrudan OSRM & Valhalla yedeği)
  useEffect(() => {
    if (isNavigatingRef.current) return;
    let cancelled = false;
    const air = calculateHaversineKm(fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng);
    const estKm = Math.max(0.8, Number((air * 1.26).toFixed(1)));
    const estMin = Math.max(4, Math.round((estKm / 66) * 60 + 6));

    setRoutesLoading(true);
    setRouteAlternatives([
      {
        id: 'route_fast',
        label: 'En Hızlı Rota (Otoyol)',
        isTollFree: false,
        distanceKm: estKm,
        durationMin: estMin,
        polyline: [
          [fromPoint.lat, fromPoint.lng],
          [toPoint.lat, toPoint.lng]
        ],
        steps: []
      }
    ]);
    setSelectedAltId('route_fast');

    const loadAlternatives = async () => {
      // 1. Önce kendi backend servisimiz (OSRM + Valhalla Ücretsiz Yol paralel)
      try {
        const qs = new URLSearchParams({
          fromLat: String(fromPoint.lat),
          fromLng: String(fromPoint.lng),
          toLat: String(toPoint.lat),
          toLng: String(toPoint.lng)
        });
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 9000);
        const res = await fetch(`/api/route/directions?${qs.toString()}`, { signal: ctrl.signal });
        clearTimeout(t);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && Array.isArray(data?.alternatives) && data.alternatives.length > 0) {
            setRouteAlternatives(data.alternatives);
            setSelectedAltId(data.alternatives[0].id);
            setRoutesLoading(false);
            return;
          }
          if (!cancelled && Array.isArray(data?.polyline) && data.polyline.length >= 2) {
            setRouteAlternatives([
              {
                id: 'route_fast',
                label: 'En Hızlı Rota (Otoyol)',
                isTollFree: false,
                distanceKm: data.distanceKm,
                durationMin: data.durationMin,
                polyline: data.polyline,
                steps: data.steps || []
              }
            ]);
            setSelectedAltId('route_fast');
            setRoutesLoading(false);
            return;
          }
        }
      } catch {
        // Doğrudan istemci OSRM + Valhalla yedeğine geç
      }

      // 2. Doğrudan genel OSRM (hızlı) + Valhalla (ücretsiz yol) paralel çekim
      const alts = [];
      const [osrmDirect, valDirect] = await Promise.allSettled([
        (async () => {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 6500);
          const url = `https://router.project-osrm.org/route/v1/driving/${fromPoint.lng},${fromPoint.lat};${toPoint.lng},${toPoint.lat}?alternatives=2&overview=full&geometries=geojson&steps=true`;
          const r = await fetch(url, { signal: ctrl.signal });
          clearTimeout(t);
          return r.ok ? await r.json() : null;
        })(),
        (async () => {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 7500);
          const r = await fetch('https://valhalla1.openstreetmap.de/route', {
            method: 'POST',
            signal: ctrl.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              locations: [
                { lat: fromPoint.lat, lon: fromPoint.lng },
                { lat: toPoint.lat, lon: toPoint.lng }
              ],
              costing: 'auto',
              costing_options: { auto: { use_tolls: 0, use_ferry: 0, use_highways: 0.35 } },
              directions_options: { units: 'kilometers', language: 'tr-TR' }
            })
          });
          clearTimeout(t);
          return r.ok ? await r.json() : null;
        })()
      ]);

      if (osrmDirect.status === 'fulfilled' && osrmDirect.value?.routes?.length > 0) {
        osrmDirect.value.routes.slice(0, 2).forEach((route, idx) => {
          const coords = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
          alts.push({
            id: idx === 0 ? 'route_fast' : `route_alt_${idx}`,
            label: idx === 0 ? 'En Hızlı Rota (Otoyol)' : `Alternatif Yol ${idx}`,
            isTollFree: false,
            distanceKm: Number((route.distance / 1000).toFixed(1)),
            durationMin: Math.max(2, Math.round(route.duration / 60)),
            polyline: coords,
            steps: parseClientOsrmSteps(route, fromPoint.lat, fromPoint.lng)
          });
        });
      }

      if (valDirect.status === 'fulfilled' && valDirect.value?.trip?.legs?.[0]?.shape) {
        const leg = valDirect.value.trip.legs[0];
        const poly = decodePolyline6Client(leg.shape);
        const tfKm = Number((valDirect.value.trip.summary?.length || estKm).toFixed(1));
        const tfMin = Math.max(2, Math.round((valDirect.value.trip.summary?.time || 0) / 60));
        const steps = (leg.maneuvers || []).map((m, i) => {
          const pt = poly[Math.min(poly.length - 1, Math.max(0, m.begin_shape_index || 0))] || [fromPoint.lat, fromPoint.lng];
          return {
            id: `val_c_${i}`,
            atKm: 0,
            distanceKm: Number((m.length || 0).toFixed(2)),
            durationMin: Number(((m.time || 0) / 60).toFixed(1)),
            kind: m.type <= 3 ? 'depart' : m.type <= 6 ? 'arrive' : 'turn',
            maneuverType: m.type <= 3 ? 'depart' : m.type <= 6 ? 'arrive' : 'turn',
            modifier: mapClientValhallaModifier(m.type),
            title: (m.instruction || 'Devam edin').split('.')[0].slice(0, 56),
            instruction: m.instruction || 'Devam edin',
            roadOrLine: (m.street_names || []).join(' · ') || 'Devlet Yolu',
            lat: pt[0],
            lng: pt[1],
            checkpointCost: 0
          };
        });
        let runKm = 0;
        steps.forEach((s) => {
          s.atKm = Number(runKm.toFixed(2));
          runKm += s.distanceKm;
        });

        const primary = alts[0];
        if (!primary || Math.abs(tfKm - primary.distanceKm) >= 2.5 || Math.abs(tfMin - primary.durationMin) >= 5) {
          alts.push({
            id: 'route_toll_free',
            label: 'Ücretsiz Yol (Gişesiz)',
            isTollFree: true,
            distanceKm: tfKm,
            durationMin: tfMin,
            polyline: poly,
            steps
          });
        } else {
          primary.isTollFree = true;
          primary.label = 'En Hızlı Rota (Ücretsiz)';
        }
      }

      if (!cancelled) {
        if (alts.length > 0) {
          setRouteAlternatives(alts);
          setSelectedAltId(alts[0].id);
        }
        setRoutesLoading(false);
      }
    };

    loadAlternatives();
    return () => {
      cancelled = true;
    };
  }, [fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng]);

  // MALİYET & MULTİMODAL HESAPLAMA (Gerçek yakıt tüketimi aktifse efektif araç tüketimi kullanılır!)
  const calculationResult = useMemo(
    () =>
      calculateMultimodalRoute({
        fromPoint,
        toPoint,
        osrmData,
        vehicle: effectiveActiveVehicle,
        fuelPrices,
        destFuelPrices,
        liveTollGates,
        liveParkingZones,
        liveCityTransit,
        tollOverrides,
        isRoundTrip,
        trafficLevel,
        parkingHours,
        passengers
      }),
    [
      fromPoint,
      toPoint,
      osrmData,
      effectiveActiveVehicle,
      fuelPrices,
      destFuelPrices,
      liveTollGates,
      liveParkingZones,
      liveCityTransit,
      tollOverrides,
      isRoundTrip,
      trafficLevel,
      parkingHours,
      passengers
    ]
  );

  // HER ALTERNATİF YOL (ÜCRETLİ OTOYOL vs ÜCRETSİZ YOL) İÇİN HIZLI MALİYET ÖZETİ
  const alternativeCostCards = useMemo(() => {
    const tripMult = isRoundTrip ? 2 : 1;
    const axleClass = Number(activeVehicle.axleClass) || 1;
    const avgCons = calculationResult.effCityCons * 0.25 + calculationResult.effHwyCons * 0.75;
    const unitPrice = calculationResult.unitPrice;
    const isIntra = fromPoint.province === toPoint.province;

    return routeAlternatives.map((alt) => {
      const fuelAmt = Math.round(((alt.distanceKm * tripMult * avgCons) / 100) * unitPrice);
      let tolls = [];
      if (!alt.isTollFree) {
        const det = detectTollsFromPolyline(liveTollGates, alt.polyline, axleClass);
        tolls =
          det.length > 0
            ? det
            : !isIntra && alt.id === 'route_fast'
            ? getFallbackTollsForPair(liveTollGates, fromPoint.province, toPoint.province, axleClass)
            : [];
      }
      const tollAmt =
        tolls.reduce((s, t) => {
          const ov = tollOverrides[t.id];
          return s + (ov !== undefined && ov !== '' ? Number(ov) : t.price);
        }, 0) * tripMult;
      const total = fuelAmt + tollAmt + (calculationResult.parkingCost || 0);
      return {
        ...alt,
        fuelAmt,
        tollAmt,
        totalCost: total,
        effectivelyTollFree: alt.isTollFree || tollAmt === 0
      };
    });
  }, [
    routeAlternatives,
    isRoundTrip,
    activeVehicle.axleClass,
    calculationResult.effCityCons,
    calculationResult.effHwyCons,
    calculationResult.unitPrice,
    calculationResult.parkingCost,
    liveTollGates,
    tollOverrides,
    fromPoint.province,
    toPoint.province
  ]);

  const activeOption = useMemo(
    () =>
      calculationResult.options.find((o) => o.id === selectedModeId) ||
      calculationResult.options[0],
    [calculationResult.options, selectedModeId]
  );

  // ÇIKIŞ & VARIŞ SOKAKLARINDAKİ GERÇEK OTOBÜS/METRO DURAKLARINI & GEÇEN HATLARI TARA (Backend + Doğrudan Overpass Yedeği)
  useEffect(() => {
    let cancelled = false;
    const fetchStops = async () => {
      setNearbyStopsLoading(true);
      try {
        const [r1, r2] = await Promise.all([
          fetchNearbyTransitClient(fromPoint.lat, fromPoint.lng).catch(() => null),
          fetchNearbyTransitClient(toPoint.lat, toPoint.lng).catch(() => null)
        ]);
        if (!cancelled) {
          setOriginLiveStops(r1);
          setDestLiveStops(r2);
        }
      } finally {
        if (!cancelled) setNearbyStopsLoading(false);
      }
    };
    fetchStops();
    return () => {
      cancelled = true;
    };
  }, [fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng]);

  // DÜŞÜNEN, ADIM ADIM SAATLİ ALTERNATİF YOLCULUK PLANLAYICISI
  const smartAlternativesPlan = useMemo(
    () =>
      generateSmartAlternatives({
        fromPoint,
        toPoint,
        osrmDistanceKm: calculationResult.totalRawKm,
        osrmDurationMin: osrmData.durationMin,
        osrmPolyline: osrmData.polyline,
        activeVehicle,
        fuelPrices,
        customUrbanFares,
        originLiveStops,
        destLiveStops,
        departureTime,
        cardType: transitCardType,
        passengers,
        isRoundTrip,
        parkRideParkType,
        parkRideLastMile,
        carBaselineCost: calculationResult.options[0]?.totalCost ?? null
      }),
    [
      fromPoint,
      toPoint,
      calculationResult.totalRawKm,
      calculationResult.options,
      osrmData.durationMin,
      osrmData.polyline,
      activeVehicle,
      fuelPrices,
      customUrbanFares,
      originLiveStops,
      destLiveStops,
      departureTime,
      transitCardType,
      passengers,
      isRoundTrip,
      parkRideParkType,
      parkRideLastMile
    ]
  );

  const activeSmartAlternative = useMemo(
    () =>
      smartAlternativesPlan.alternatives.find((a) => a.id === selectedSmartAltId) ||
      smartAlternativesPlan.alternatives[0],
    [smartAlternativesPlan, selectedSmartAltId]
  );

  const cityUrbanTransit = useMemo(
    () => getUrbanTransitForCity(fromPoint.province, fromPoint),
    [fromPoint]
  );

  // TARİFELER SEKMESİ: 5 BÜYÜK İL SEÇİLİ ŞEHİR VERİSİ + CANLI BELEDİYE FİYATI BİRLEŞTİRME
  const tariffCityTransit = useMemo(() => {
    const base = getUrbanTransitForCity(
      tariffCity,
      tariffCity === fromPoint.province ? fromPoint : null
    );
    const live = liveCityTransit?.[tariffCity];
    if (!live) return base;
    const liveFull =
      live.live && typeof live.singleTicket === 'number' && live.singleTicket > 0
        ? live.singleTicket
        : null;
    const liveStudent =
      live.live && typeof live.discountedTicket === 'number' && live.discountedTicket > 0
        ? live.discountedTicket
        : null;
    return {
      ...base,
      live: Boolean(live.live),
      liveSource: live.source || base.agency,
      fares: {
        ...base.fares,
        ...(liveFull ? { metroFull: liveFull, busFull: liveFull } : {}),
        ...(liveStudent ? { metroStudent: liveStudent, busStudent: liveStudent } : {})
      }
    };
  }, [tariffCity, fromPoint, liveCityTransit]);

  const top5SummaryRows = useMemo(() => {
    return TOP_5_CITIES.map((city) => {
      const data = getUrbanTransitForCity(city);
      const live = liveCityTransit?.[city];
      const custom = customUrbanFares?.[city] || {};
      const liveFull =
        live?.live && typeof live.singleTicket === 'number' && live.singleTicket > 0
          ? live.singleTicket
          : null;
      const liveStudent =
        live?.live && typeof live.discountedTicket === 'number' && live.discountedTicket > 0
          ? live.discountedTicket
          : null;
      const fullFare = custom.metroFull ?? liveFull ?? data.fares.metroFull;
      const studentFare = custom.metroStudent ?? liveStudent ?? data.fares.metroStudent;
      const transferFare = custom.transfer1 ?? data.fares.transfer1;
      const taxiBase = custom.taxiBase ?? data.fares.taxiBase;
      const taxiMin = custom.taxiMinFare ?? data.fares.taxiMinFare;
      const cityFuel =
        (city === fromPoint.province ? fuelPrices : null) ||
        liveProvinceFuels?.[city] ||
        PROVINCE_FUEL_OVERRIDES[city] ||
        DEFAULT_FUEL_PRICES;
      return {
        city,
        cardName: data.cardName,
        agency: data.agency,
        updatedLabel: data.updatedLabel || '28 Ara 2026',
        fullFare,
        studentFare,
        transferFare,
        taxiBase,
        taxiMin,
        benzin: cityFuel.benzin,
        motorin: cityFuel.motorin,
        isLive: Boolean(live?.live),
        hasCustom: Object.keys(custom).length > 0
      };
    });
  }, [liveCityTransit, customUrbanFares, liveProvinceFuels, fromPoint.province, fuelPrices]);

  // MULTİMODAL NAVİGASYON GÜZERGÂHI & CANLI TAKSİMETRE TELEMETRİSİ
  const standardItinerary = useMemo(
    () =>
      buildMultimodalItinerary({
        modeId: activeOption?.id || 'car_highway',
        option: activeOption,
        fromCity: fromPoint.province,
        toCity: toPoint.province,
        fromLabel: formatStreetPointLabel(fromPoint),
        toLabel: formatStreetPointLabel(toPoint),
        fromCoord: fromPoint,
        toCoord: toPoint,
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
        ownershipCostPerKm: calculationResult.ownership.totalPerKm,
        isRoundTrip,
        adultCount: passengers,
        childCount: 0,
        discountedCount: 0,
        extraLuggageCount: 0,
        vehicleType: activeVehicle.vehicleType
      }),
    [
      activeOption,
      fromPoint,
      toPoint,
      osrmData,
      liveTollGates,
      calculationResult,
      trafficLevel,
      isRoundTrip,
      passengers,
      activeVehicle.vehicleType
    ]
  );

  const isAlternatifActive =
    activeTab === 'alternatif' || (isNavigating && navSourceMode === 'alternatif');
  const itinerary =
    isAlternatifActive && activeSmartAlternative
      ? activeSmartAlternative.itinerary
      : standardItinerary;

  const telemetry = useMemo(
    () => computeLiveTaximeterState(itinerary, currentKm, { includeOwnership: false }),
    [itinerary, currentKm]
  );

  // Üst yönlendirme bandında & seste her zaman SIRADAKİ manevrayı + bir sonraki ("sonra") adımı göster
  const bannerStepIdx = useMemo(() => {
    if (!telemetry || !Array.isArray(itinerary?.steps) || itinerary.steps.length === 0) return 0;
    if (telemetry.nextStep && (telemetry.remainingKm > 0.03 || telemetry.currentStep?.kind === 'depart')) {
      return Math.min(itinerary.steps.length - 1, (telemetry.currentStepIdx || 0) + 1);
    }
    return telemetry.currentStepIdx || 0;
  }, [telemetry, itinerary]);

  const bannerStep = itinerary?.steps?.[bannerStepIdx] || telemetry?.currentStep || null;
  const nextAfterNextStep = itinerary?.steps?.[bannerStepIdx + 1] || null;

  // ROTA DIŞINA ÇIKILSA DA SIFIRLANMAYAN GERÇEKLEŞEN MALİYET (Gerçek GPS Odometresinden + Serbest Sürüş!)
  const useGpsOdometer = isFreeDrive || isRealGpsTracking || gpsOdometerKm > 0;
  const effectiveDrivenKm = useGpsOdometer ? gpsOdometerKm : Number(telemetry.currentKm) || 0;
  const effectiveLiveFuelCost = useGpsOdometer
    ? gpsAccruedFuelCost
    : Number(telemetry.liveFuelOrMeterCost) || 0;
  const activeFuelPriceForHud = Math.max(
    1,
    Number(fuelPrices?.[effectiveActiveVehicle.fuel]) ||
      Number(calculationResult?.unitPrice) ||
      78.4
  );
  const activeFuelUnitSymbol =
    effectiveActiveVehicle.fuel?.includes('elektrik') || effectiveActiveVehicle.vehicleType === 'ev'
      ? 'kWh'
      : 'L';
  const effectiveLiveFuelUnits = useGpsOdometer
    ? Number(
        (gpsAccruedLiters > 0
          ? gpsAccruedLiters
          : effectiveLiveFuelCost / activeFuelPriceForHud
        ).toFixed(2)
      )
    : Number((effectiveLiveFuelCost / activeFuelPriceForHud).toFixed(2));
  const effectiveLiveTollAndOtherCost = isFreeDrive
    ? gpsAccruedTollCost
    : useGpsOdometer
    ? gpsAccruedTollCost +
      (Number(telemetry.liveTicketCost) || 0) +
      (Number(telemetry.liveParkingCost) || 0)
    : (Number(telemetry.liveTollAndFerryCost) || 0) +
      (Number(telemetry.liveTicketCost) || 0) +
      (Number(telemetry.liveParkingCost) || 0);
  const [includeWearInLiveNav, setIncludeWearInLiveNav] = useState(false);
  const activeVehicleOwnership = useMemo(
    () => computeVehicleTireAndOwnership(activeVehicle),
    [activeVehicle]
  );
  const liveWearBreakdown = useMemo(() => {
    const km = Math.max(0, Number(effectiveDrivenKm) || 0);
    const tire = Number((km * activeVehicleOwnership.tirePerKm).toFixed(2));
    const maint = Number((km * activeVehicleOwnership.maintPerKm).toFixed(2));
    const dep = Number((km * activeVehicleOwnership.depPerKm).toFixed(2));
    const total = Number((tire + maint + dep).toFixed(2));
    return {
      tire,
      maint,
      dep,
      total,
      perKm: activeVehicleOwnership.totalPerKm
    };
  }, [effectiveDrivenKm, activeVehicleOwnership]);

  const effectiveLiveCashTotal = Number((effectiveLiveFuelCost + effectiveLiveTollAndOtherCost).toFixed(2));
  const effectiveProgressPct = isFreeDrive
    ? 100
    : useGpsOdometer
    ? Math.min(
        100,
        Math.max(
          0,
          (effectiveDrivenKm /
            Math.max(0.1, effectiveDrivenKm + (Number(telemetry.remainingKm) || 0))) *
            100
        )
      )
    : Number(telemetry.progressPct) || 0;
  const lockedPlannedCost = isFreeDrive
    ? 0
    : tripPlannedEstimate?.cost ??
      (navSourceMode === 'alternatif'
        ? Number(activeSmartAlternative?.totalCost) || 0
        : Number(activeOption?.totalCost) || 0);

  // Seçili aracın rota olmadan anlık km başı yakıt/enerji maliyeti (Serbest Navigasyon + Gerçek GPS)
  const activeVehicleRates = useMemo(() => {
    const unitPrice =
      Number(fuelPrices?.[activeVehicle.fuel]) ||
      Number(calculationResult?.unitPrice) ||
      76;
    const cityCons = Number(calculationResult?.effCityCons) || Number(activeVehicle.city) || 6.5;
    const hwyCons = Number(calculationResult?.effHwyCons) || Number(activeVehicle.highway) || 5.0;
    const perKmUrban = Number(((cityCons / 100) * unitPrice).toFixed(3));
    const perKmHighway = Number(((hwyCons / 100) * unitPrice).toFixed(3));
    const avgPerKm = Number((perKmUrban * 0.65 + perKmHighway * 0.35).toFixed(2));
    return { perKmUrban, perKmHighway, avgPerKm };
  }, [activeVehicle.fuel, activeVehicle.city, activeVehicle.highway, fuelPrices, calculationResult?.unitPrice, calculationResult?.effCityCons, calculationResult?.effHwyCons]);

  // Canlı navigasyon & serbest sürüş geçen süre sayacı (her saniye canlı akar!)
  useEffect(() => {
    if (!isNavigating) return;
    setFreeDriveNowMs(Date.now());
    const t = setInterval(() => setFreeDriveNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [isNavigating, isFreeDrive, freeDriveStartMs]);

  const freeDriveElapsedMin =
    isFreeDrive && freeDriveStartMs
      ? Math.max(0, Math.floor((freeDriveNowMs - freeDriveStartMs) / 60000))
      : 0;

  const elapsedNavSec =
    isFreeDrive || isRealGpsTracking
      ? Math.max(
          0,
          Math.floor(
            (freeDriveNowMs - (freeDriveStartMs || tripStartMsRef.current || freeDriveNowMs)) / 1000
          )
        )
      : Math.max(0, Math.round(simElapsedSec));

  // Canlı OpenStreetMap Overpass Hız Limiti & Trafik Levhası Çekici (~350m hücre önbellekli)
  const navCoordLat =
    (isFreeDrive || isRealGpsTracking) && Number.isFinite(liveGpsPos?.lat)
      ? liveGpsPos.lat
      : isFreeDrive
      ? fromPoint.lat
      : Array.isArray(telemetry.position)
      ? telemetry.position[0]
      : fromPoint.lat;
  const navCoordLng =
    (isFreeDrive || isRealGpsTracking) && Number.isFinite(liveGpsPos?.lng)
      ? liveGpsPos.lng
      : isFreeDrive
      ? fromPoint.lng
      : Array.isArray(telemetry.position)
      ? telemetry.position[1]
      : fromPoint.lng;
  const osmCellKey =
    isNavigating && Number.isFinite(navCoordLat) && Number.isFinite(navCoordLng)
      ? `${(Math.round(navCoordLat * 250) / 250).toFixed(3)},${(Math.round(navCoordLng * 250) / 250).toFixed(3)}`
      : '';

  useEffect(() => {
    if (!isNavigating || !osmCellKey) return;
    let cancelled = false;
    fetchLiveRoadContextAround(navCoordLat, navCoordLng, 520).then((snap) => {
      if (!cancelled && snap) setOsmRoadSnapshot(snap);
    });
    return () => {
      cancelled = true;
    };
  }, [isNavigating, osmCellKey]);

  const fallbackLegalLimitKmh = useMemo(() => {
    if (isFreeDrive) {
      if (liveSpeedKmh >= 98) return activeVehicle.vehicleType === 'truck' ? 90 : activeVehicle.vehicleType === 'bus' ? 100 : 110;
      if (liveSpeedKmh >= 72) return 82;
      return 50;
    }
    const dyn = computeDynamicSegmentSpeed({
      currentKm,
      itinerary,
      vehicleType: activeVehicle.vehicleType,
      cargoTons: activeVehicle.cargoTons || 0,
      trafficLevel,
      isTollFree: Boolean(selectedRouteAlt?.isTollFree),
      prevSpeedKmh: null,
      tickPhase: 0
    });
    return dyn.speedLimitKmh || 50;
  }, [isFreeDrive, liveSpeedKmh, currentKm, itinerary, activeVehicle.vehicleType, activeVehicle.cargoTons, trafficLevel, selectedRouteAlt?.isTollFree]);

  const roadHud = useMemo(
    () =>
      resolveLiveRoadHudContext({
        lat: navCoordLat,
        lng: navCoordLng,
        vehicleType: activeVehicle.vehicleType,
        currentStep: isFreeDrive ? null : telemetry.currentStep,
        bannerStep: isFreeDrive ? null : bannerStep,
        nextAfterNextStep: isFreeDrive ? null : nextAfterNextStep,
        distanceToNextKm: isFreeDrive ? null : telemetry.distanceToNextEventKm,
        fromPoint,
        toPoint: isFreeDrive ? null : toPoint,
        fallbackSpeedLimitKmh: fallbackLegalLimitKmh,
        osmSnapshot: osmRoadSnapshot
      }),
    [
      isFreeDrive,
      navCoordLat,
      navCoordLng,
      activeVehicle.vehicleType,
      telemetry.currentStep,
      bannerStep,
      nextAfterNextStep,
      telemetry.distanceToNextEventKm,
      fromPoint,
      toPoint,
      fallbackLegalLimitKmh,
      osmRoadSnapshot
    ]
  );

  // RENK KODLU TRAFİK DURUMU, SIKIŞMA, BEKLEME & GECİKME ANALİZİ (Mavi/Yeşil/Sarı/Kırmızı)
  const liveSpeedBucket = isRealGpsTracking ? Math.floor((Number(liveSpeedKmh) || 0) / 8) : 0;
  const kmBucket = isNavigating ? Math.floor((Number(currentKm) || 0) * 2) : 0;
  const routeTrafficReport = useMemo(() => {
    if (isFreeDrive || isAlternatifActive) return null;
    const activePoly =
      Array.isArray(itinerary?.polyline) && itinerary.polyline.length >= 2
        ? itinerary.polyline
        : osrmData.polyline;
    return analyzeRouteTraffic({
      polyline: activePoly,
      steps: itinerary?.steps || osrmData.steps || [],
      totalDistanceKm: itinerary?.totalDistanceKm || osrmData.distanceKm || 10,
      totalDurationMin: itinerary?.totalDurationMin || osrmData.durationMin || 15,
      trafficLevel,
      fromCity: fromPoint.province,
      toCity: toPoint.province,
      liveSpeedKmh: isRealGpsTracking ? liveSpeedKmh : 0,
      currentKm,
      isRealGpsTracking,
      isNavigating
    });
  }, [
    isFreeDrive,
    isAlternatifActive,
    itinerary?.polyline,
    itinerary?.steps,
    itinerary?.totalDistanceKm,
    itinerary?.totalDurationMin,
    osrmData.polyline,
    osrmData.steps,
    osrmData.distanceKm,
    osrmData.durationMin,
    trafficLevel,
    fromPoint.province,
    toPoint.province,
    isRealGpsTracking,
    isNavigating,
    liveSpeedBucket,
    kmBucket
  ]);

  const trafficAheadAlert = useMemo(
    () => (isNavigating && !isFreeDrive && showTrafficLayer ? findAheadTrafficAlert(routeTrafficReport, currentKm) : null),
    [isNavigating, isFreeDrive, showTrafficLayer, routeTrafficReport, kmBucket]
  );

  const remainingTrafficDelayMin = useMemo(() => {
    if (!showTrafficLayer || !routeTrafficReport?.segments?.length || isFreeDrive) return 0;
    let remDelay = 0;
    for (const seg of routeTrafficReport.segments) {
      if (seg.endKm <= currentKm) continue;
      if (seg.startKm >= currentKm) {
        remDelay += Number(seg.delayMin) || 0;
      } else {
        const span = Math.max(0.05, seg.endKm - seg.startKm);
        const remFrac = Math.max(0, Math.min(1, (seg.endKm - currentKm) / span));
        remDelay += (Number(seg.delayMin) || 0) * remFrac;
      }
    }
    return Math.round(remDelay);
  }, [showTrafficLayer, routeTrafficReport, currentKm, isFreeDrive]);

  const effectiveRemainingMin =
    (Number(telemetry?.remainingMin) || 0) + (showTrafficLayer ? remainingTrafficDelayMin : 0);

  // ROTA YÜKSEKLİK & EĞİM PROFİLİ (Open-Meteo ücretsiz canlı yükselti verisi — yokuş yukarı/aşağı yakıt hesabı!)
  useEffect(() => {
    let cancelled = false;
    const poly =
      Array.isArray(itinerary?.polyline) && itinerary.polyline.length >= 2
        ? itinerary.polyline
        : osrmData.polyline;
    const dist = Number(itinerary?.totalDistanceKm || osrmData.distanceKm) || 0;
    if (!Array.isArray(poly) || poly.length < 2 || dist < 0.4) {
      setRouteElevation(null);
      return;
    }
    fetchRouteElevationProfile(poly, dist).then((prof) => {
      if (!cancelled) setRouteElevation(prof);
    });
    return () => {
      cancelled = true;
    };
  }, [itinerary?.polyline, itinerary?.totalDistanceKm, osrmData.polyline, osrmData.distanceKm]);

  // CANLI SÜRÜŞ FİZİĞİ TELEMETRİSİ (Vites · Motor Devri · Eğim · Dur-Kalk · Anlık L/100km)
  const livePhysicsTelemetry = useMemo(() => {
    if (!isNavigating) return null;
    const unitPrice =
      Number(fuelPrices?.[effectiveActiveVehicle.fuel]) ||
      Number(calculationResult?.unitPrice) ||
      78.4;
    const routeGrade = !isFreeDrive ? sampleGradeAtKm(routeElevation, currentKm) : 0;
    const activeGrade =
      isRealGpsTracking && Math.abs(liveGpsGradePct) >= 0.5 ? liveGpsGradePct : routeGrade;
    const activeStopGoIntensity = isRealGpsTracking
      ? Math.min(1, liveStopAndGoCount * 0.2 + (liveSpeedKmh <= 20 ? 0.55 : 0))
      : trafficLevel === 'heavy' && liveSpeedKmh <= 38
      ? 0.65
      : liveSpeedKmh <= 22
      ? 0.45
      : 0;

    return computeLivePhysicsConsumption({
      speedKmh: liveSpeedKmh,
      accelMs2: isRealGpsTracking ? liveAccelMs2 : 0,
      gradePct: activeGrade,
      stopAndGoIntensity: activeStopGoIntensity,
      vehicle: effectiveActiveVehicle,
      fuelPrice: unitPrice,
      baseCityCons: calculationResult?.effCityCons || effectiveActiveVehicle.cityCons,
      baseHighwayCons: calculationResult?.effHwyCons || effectiveActiveVehicle.highwayCons
    });
  }, [
    isNavigating,
    isFreeDrive,
    isRealGpsTracking,
    liveSpeedKmh,
    liveAccelMs2,
    liveGpsGradePct,
    liveStopAndGoCount,
    routeElevation,
    currentKm,
    trafficLevel,
    effectiveActiveVehicle,
    fuelPrices,
    calculationResult?.unitPrice,
    calculationResult?.effCityCons,
    calculationResult?.effHwyCons
  ]);

  // Rota veya mod değiştiğinde rota konumunu sıfırla (NOT: Gerçek GPS odometresi & gerçekleşen maliyet ASLA sıfırlanmaz!)
  useEffect(() => {
    setCurrentKm(0);
    setSimElapsedSec(0);
    if (!isRealGpsRef.current) {
      setIsSimulating(false);
    }
    setCheckpointToast(null);
    prevCrossedRef.current = 0;
    lastSpokenRef.current = null;
  }, [
    selectedModeId,
    selectedAltId,
    selectedSmartAltId,
    navSourceMode,
    fromPoint.lat,
    fromPoint.lng,
    toPoint.lat,
    toPoint.lng
  ]);

  // Gişe / Feribot / Aktarma geçildiğinde anlık bildirim (ref tabanlı zamanlayıcı: sonraki tick'lerde iptal olmaz, 3.2 sn sonra KESİN kapanır!)
  const checkpointTimerRef = useRef(null);
  const triggerCheckpointBanner = useCallback((title, amount) => {
    if (checkpointTimerRef.current) {
      clearTimeout(checkpointTimerRef.current);
      checkpointTimerRef.current = null;
    }
    setCheckpointToast({ title, amount });
    checkpointTimerRef.current = setTimeout(() => {
      setCheckpointToast(null);
      checkpointTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    if (!isNavigating) {
      if (checkpointTimerRef.current) {
        clearTimeout(checkpointTimerRef.current);
        checkpointTimerRef.current = null;
      }
      setCheckpointToast(null);
      return;
    }
    const count = telemetry.crossedCheckpoints.length;
    if (count > prevCrossedRef.current) {
      const latest = telemetry.crossedCheckpoints[count - 1];
      prevCrossedRef.current = count;
      triggerCheckpointBanner(latest.title, latest.checkpointCost);
    } else if (count < prevCrossedRef.current) {
      prevCrossedRef.current = count;
    }
  }, [telemetry.crossedCheckpoints, isNavigating, triggerCheckpointBanner]);

  useEffect(
    () => () => {
      if (checkpointTimerRef.current) clearTimeout(checkpointTimerRef.current);
    },
    []
  );

  // Türkçe Sesli Yol Tarifi
  useEffect(() => {
    if (!isNavigating || !voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    const step = bannerStep || telemetry.currentStep;
    if (!step || lastSpokenRef.current === step.id) return;
    if (currentKm === 0 && !isSimulating && !isRealGpsTracking) return;

    lastSpokenRef.current = step.id;
    try {
      window.speechSynthesis.cancel();
      const extra = step.checkpointCost > 0 ? `. Ücret ${step.checkpointCost} lira.` : '';
      const u = new SpeechSynthesisUtterance(`${step.title}. ${step.instruction}${extra}`);
      u.lang = 'tr-TR';
      u.rate = 1.05;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore
    }
  }, [isNavigating, voiceEnabled, bannerStep, telemetry.currentStep, currentKm, isSimulating, isRealGpsTracking]);

  // DEFTER SEYAHAT KAYDI YENİDEN OYNATMA MOTORU (GERÇEK SÜRE + 1x..40x HIZLANDIRMA)
  const isReplayMode = Boolean(replaySession);
  const activeReplayFrame = useMemo(
    () => (replaySession ? sampleReplayFrameAtTime(replaySession.samples, replayElapsedSec) : null),
    [replaySession, replayElapsedSec]
  );

  const replayPhysicsTelemetry = useMemo(() => {
    if (!isReplayMode || !activeReplayFrame) return null;
    const unitPrice =
      Number(fuelPrices?.[effectiveActiveVehicle.fuel]) ||
      Number(calculationResult?.unitPrice) ||
      78.4;
    const phys = computeLivePhysicsConsumption({
      speedKmh: activeReplayFrame.spd,
      accelMs2: 0,
      gradePct: activeReplayFrame.grd || 0,
      stopAndGoIntensity: activeReplayFrame.idle ? 0.65 : activeReplayFrame.spd <= 20 ? 0.45 : 0.1,
      vehicle: effectiveActiveVehicle,
      fuelPrice: unitPrice,
      baseCityCons: calculationResult?.effCityCons || effectiveActiveVehicle.cityCons,
      baseHighwayCons: calculationResult?.effHwyCons || effectiveActiveVehicle.highwayCons
    });
    return {
      ...phys,
      gearLabel: activeReplayFrame.gear || phys.gearLabel,
      rpm: Number.isFinite(activeReplayFrame.rpm) ? activeReplayFrame.rpm : phys.rpm,
      instantUnitsPer100:
        activeReplayFrame.inst > 0 ? activeReplayFrame.inst : phys.instantUnitsPer100,
      gradePct: activeReplayFrame.grd ?? phys.gradePct,
      isIdle: activeReplayFrame.idle,
      activeTag: activeReplayFrame.tag || phys.activeTag
    };
  }, [
    isReplayMode,
    activeReplayFrame,
    fuelPrices,
    effectiveActiveVehicle,
    calculationResult?.unitPrice,
    calculationResult?.effCityCons,
    calculationResult?.effHwyCons
  ]);

  useEffect(() => {
    if (!replaySession || !isReplayPlaying) return;
    const tickMs = 100;
    const totalSec = Math.max(1, Number(replaySession.totalSec) || 1);
    const timer = setInterval(() => {
      setReplayElapsedSec((prev) => {
        const next = prev + (tickMs / 1000) * replaySpeed;
        if (next >= totalSec) {
          setIsReplayPlaying(false);
          return totalSec;
        }
        return next;
      });
    }, tickMs);
    return () => clearInterval(timer);
  }, [replaySession, isReplayPlaying, replaySpeed]);

  // Canlı Sürüş Simülasyonu (Trafik + Araç Tipi + Yol Tipi + Hız Limitlerine Göre Dinamik Hız)
  useEffect(() => {
    if (!isNavigating || !isSimulating || isReplayMode) return;
    const tickMs = 100;
    const isTollFreeRoute = Boolean(selectedRouteAlt?.isTollFree);

    const timer = setInterval(() => {
      simTickRef.current += 1;
      setSimElapsedSec((s) => s + simSpeed * (tickMs / 1000));
      setCurrentKm((prev) => {
        const dyn = computeDynamicSegmentSpeed({
          currentKm: prev,
          itinerary,
          vehicleType: activeVehicle.vehicleType,
          cargoTons: activeVehicle.cargoTons || 0,
          trafficLevel,
          isTollFree: isTollFreeRoute,
          prevSpeedKmh: liveSpeedRef.current > 0 ? liveSpeedRef.current : null,
          tickPhase: simTickRef.current
        });

        liveSpeedRef.current = dyn.speedKmh;
        setLiveSpeedKmh(dyn.speedKmh);
        if (dyn.speedKmh > maxSpeedKmhRef.current) maxSpeedKmhRef.current = dyn.speedKmh;

        const kmPerSec = Math.max(4, dyn.speedKmh) / 3600;
        const next = prev + kmPerSec * simSpeed * (tickMs / 1000);
        const clampedNext = Math.min(itinerary.totalDistanceKm, next);

        // Simülasyon sürüşünü de her ~8 tickte bir Defter loguna kaydet ki tüm kayıtlar yeniden oynatılabilsin!
        if (simTickRef.current % 8 === 0 || clampedNext >= itinerary.totalDistanceKm) {
          const snapState = computeLiveTaximeterState(itinerary, clampedNext, { includeOwnership: false });
          const pos = Array.isArray(snapState.position) ? snapState.position : null;
          if (pos && Number.isFinite(pos[0]) && Number.isFinite(pos[1])) {
            const unitPrice = activeFuelUnitPriceRef.current || 78.4;
            const gradePct = sampleGradeAtKm(routeElevationRef.current, clampedNext);
            const effVeh = effectiveVehicleRef.current;
            const phys = computeLivePhysicsConsumption({
              speedKmh: dyn.speedKmh,
              accelMs2: 0,
              gradePct,
              stopAndGoIntensity: dyn.speedKmh <= 20 ? 0.5 : 0.1,
              vehicle: effVeh,
              fuelPrice: unitPrice
            });
            const lastLoggedT = tripLogSamplesRef.current[tripLogSamplesRef.current.length - 1]?.t || 0;
            const stepDt = Math.max(1, (8 * simSpeed * tickMs) / 1000);
            const fuelC = Number(snapState.liveFuelOrMeterCost) || 0;
            const tollC =
              (Number(snapState.liveTollAndFerryCost) || 0) +
              (Number(snapState.liveTicketCost) || 0) +
              (Number(snapState.liveParkingCost) || 0);
            const remForHdg = Array.isArray(snapState.remainingPolyline) ? snapState.remainingPolyline : [];
            const aheadPt = remForHdg[Math.min(remForHdg.length - 1, 2)] || remForHdg[1];
            let simHdg = tripLogSamplesRef.current[tripLogSamplesRef.current.length - 1]?.hdg || 0;
            if (aheadPt && (Math.abs(aheadPt[0] - pos[0]) > 1e-6 || Math.abs(aheadPt[1] - pos[1]) > 1e-6)) {
              const toRad = (d) => (d * Math.PI) / 180;
              const y = Math.sin(toRad(aheadPt[1] - pos[1])) * Math.cos(toRad(aheadPt[0]));
              const x =
                Math.cos(toRad(pos[0])) * Math.sin(toRad(aheadPt[0])) -
                Math.sin(toRad(pos[0])) * Math.cos(toRad(aheadPt[0])) * Math.cos(toRad(aheadPt[1] - pos[1]));
              simHdg = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
            }
            tripLogSamplesRef.current.push({
              t: Number((tripLogSamplesRef.current.length === 0 ? 0 : lastLoggedT + stepDt).toFixed(1)),
              lat: Number(pos[0].toFixed(6)),
              lng: Number(pos[1].toFixed(6)),
              spd: Math.round(dyn.speedKmh),
              hdg: simHdg,
              km: Number(clampedNext.toFixed(3)),
              cash: Number((fuelC + tollC).toFixed(2)),
              fuel: Number(fuelC.toFixed(2)),
              lit: Number((fuelC / Math.max(1, unitPrice)).toFixed(3)),
              toll: Number(tollC.toFixed(2)),
              grd: Number(gradePct.toFixed(1)),
              gear: phys.gearLabel,
              rpm: Math.round(phys.rpm || 0),
              inst: Number(phys.instantUnitsPer100 || 0),
              idle: dyn.speedKmh < 2.5,
              tag: phys.activeTag || 'Akıcı'
            });
          }
        }

        if (next >= itinerary.totalDistanceKm) {
          setIsSimulating(false);
          liveSpeedRef.current = 0;
          setLiveSpeedKmh(0);
          return itinerary.totalDistanceKm;
        }
        return next;
      });
    }, tickMs);

    return () => clearInterval(timer);
  }, [
    isNavigating,
    isSimulating,
    isReplayMode,
    simSpeed,
    itinerary,
    activeVehicle.vehicleType,
    activeVehicle.cargoTons,
    trafficLevel,
    selectedRouteAlt?.isTollFree
  ]);

  // Her renderda güncel rotayı & GPS defteri referanslarını tut (watchPosition eski veride takılı kalmasın!)
  itineraryRef.current = itinerary;
  isRealGpsRef.current = isRealGpsTracking;
  isNavigatingRef.current = isNavigating;
  isFreeDriveRef.current = isFreeDrive;
  voiceEnabledRef.current = voiceEnabled;
  toPointRef.current = toPoint;
  selectedRouteAltRef.current = selectedRouteAlt;
  liveTollGatesRef.current = liveTollGates;
  activeAxleClassRef.current = activeVehicle?.axleClass || 1;
  calcResultRef.current = calculationResult;
  activeVehicleRatesRef.current = activeVehicleRates;
  effectiveVehicleRef.current = effectiveActiveVehicle;
  activeFuelUnitPriceRef.current =
    Number(fuelPrices?.[effectiveActiveVehicle.fuel]) ||
    Number(calculationResult?.unitPrice) ||
    78.4;
  routeElevationRef.current = routeElevation;
  gpsOdometerKmRef.current = gpsOdometerKm;
  gpsAccruedFuelCostRef.current = gpsAccruedFuelCost;
  gpsAccruedTollCostRef.current = gpsAccruedTollCost;
  gpsAccruedLitersRef.current = gpsAccruedLiters;

  // CANLI ROTA DIŞI ANLIK YENİDEN ROTA ÇİZİMİ (Hızlı OSRM / Backend Yarışı + Valhalla Yedeği — Maliyet & Odometre SIFIRLANMAZ!)
  const triggerLiveReroute = useCallback(
    async (curLat, curLng, reason = 'offroute') => {
      if (isFreeDriveRef.current || !isNavigatingRef.current || isReroutingRef.current) return;
      const dst = toPointRef.current;
      if (!dst || !Number.isFinite(dst.lat) || !Number.isFinite(dst.lng)) return;

      // Hedefe zaten <75m mesafedeysek yeniden rota çizme
      const distToDestM = calculateHaversineKm(curLat, curLng, dst.lat, dst.lng) * 1000;
      if (distToDestM < 75) return;

      isReroutingRef.current = true;
      setIsRerouting(true);
      lastRerouteMsRef.current = Date.now();
      offRouteHitsRef.current = 0;
      const seq = ++rerouteSeqRef.current;
      const preferTollFree = Boolean(selectedRouteAltRef.current?.isTollFree);

      if (reason === 'offroute') {
        showToast(
          'info',
          'Rotadan çıkıldı — hedefe yeni rota çiziliyor (gerçekleşen maliyet korunuyor)...'
        );
      }

      const fetchDirectOsrm = async () => {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 5000);
        try {
          const url = `https://router.project-osrm.org/route/v1/driving/${curLng},${curLat};${dst.lng},${dst.lat}?overview=full&geometries=geojson&steps=true`;
          const r = await fetch(url, { signal: ctrl.signal });
          clearTimeout(t);
          if (!r.ok) return null;
          const json = await r.json();
          const route = json?.routes?.[0];
          const coords = (route?.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
          if (coords.length < 2) return null;
          return {
            distanceKm: Number((route.distance / 1000).toFixed(1)),
            durationMin: Math.max(1, Math.round(route.duration / 60)),
            polyline: coords,
            steps: parseClientOsrmSteps(route, curLat, curLng),
            isTollFree: false
          };
        } catch {
          clearTimeout(t);
          return null;
        }
      };

      const fetchBackendRoute = async () => {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4500);
        try {
          const qs = new URLSearchParams({
            fromLat: String(curLat),
            fromLng: String(curLng),
            toLat: String(dst.lat),
            toLng: String(dst.lng)
          });
          const r = await fetch(`/api/route/directions?${qs.toString()}`, { signal: ctrl.signal });
          clearTimeout(t);
          if (!r.ok) return null;
          const data = await r.json();
          const list = Array.isArray(data?.alternatives) ? data.alternatives : [];
          const picked = preferTollFree
            ? list.find((a) => a.isTollFree) || list[0]
            : list[0];
          if (picked && Array.isArray(picked.polyline) && picked.polyline.length >= 2) {
            return {
              distanceKm: picked.distanceKm,
              durationMin: picked.durationMin,
              polyline: picked.polyline,
              steps: picked.steps || [],
              isTollFree: Boolean(picked.isTollFree)
            };
          }
          if (Array.isArray(data?.polyline) && data.polyline.length >= 2) {
            return {
              distanceKm: data.distanceKm,
              durationMin: data.durationMin,
              polyline: data.polyline,
              steps: data.steps || [],
              isTollFree: false
            };
          }
          return null;
        } catch {
          clearTimeout(t);
          return null;
        }
      };

      const fetchValhallaRoute = async (avoidTolls) => {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 5500);
        try {
          const r = await fetch('https://valhalla1.openstreetmap.de/route', {
            method: 'POST',
            signal: ctrl.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              locations: [
                { lat: curLat, lon: curLng },
                { lat: dst.lat, lon: dst.lng }
              ],
              costing: 'auto',
              costing_options: {
                auto: avoidTolls
                  ? { use_tolls: 0, use_ferry: 0, use_highways: 0.35 }
                  : { use_tolls: 1 }
              },
              directions_options: { units: 'kilometers', language: 'tr-TR' }
            })
          });
          clearTimeout(t);
          if (!r.ok) return null;
          const json = await r.json();
          const leg = json?.trip?.legs?.[0];
          if (!leg?.shape) return null;
          const poly = decodePolyline6Client(leg.shape);
          if (poly.length < 2) return null;
          const km = Number((json.trip.summary?.length || 0).toFixed(1));
          const min = Math.max(1, Math.round((json.trip.summary?.time || 0) / 60));
          const steps = (leg.maneuvers || []).map((m, i) => {
            const pt = poly[Math.min(poly.length - 1, Math.max(0, m.begin_shape_index || 0))] || [curLat, curLng];
            return {
              id: `val_rr_${seq}_${i}`,
              atKm: 0,
              distanceKm: Number((m.length || 0).toFixed(2)),
              durationMin: Number(((m.time || 0) / 60).toFixed(1)),
              kind: m.type <= 3 ? 'depart' : m.type <= 6 ? 'arrive' : 'turn',
              maneuverType: m.type <= 3 ? 'depart' : m.type <= 6 ? 'arrive' : 'turn',
              modifier: mapClientValhallaModifier(m.type),
              title: (m.instruction || 'Devam edin').split('.')[0].slice(0, 56),
              instruction: m.instruction || 'Devam edin',
              roadOrLine: (m.street_names || []).join(' · ') || 'Ana Yol',
              lat: pt[0],
              lng: pt[1],
              checkpointCost: 0
            };
          });
          let runKm = 0;
          steps.forEach((s) => {
            s.atKm = Number(runKm.toFixed(2));
            runKm += s.distanceKm;
          });
          return {
            distanceKm: km,
            durationMin: min,
            polyline: poly,
            steps,
            isTollFree: avoidTolls
          };
        } catch {
          clearTimeout(t);
          return null;
        }
      };

      try {
        let nextRoute = null;
        if (preferTollFree) {
          nextRoute = (await fetchValhallaRoute(true)) || (await fetchDirectOsrm()) || (await fetchBackendRoute());
        } else {
          // OSRM ve yerel backend'i yarıştır — ilk dönen gerçek yol çizgisini beklemeden uygula!
          const raceWinner = await new Promise((resolve) => {
            let settled = false;
            let doneCount = 0;
            const handle = (val) => {
              doneCount += 1;
              if (!settled && val && Array.isArray(val.polyline) && val.polyline.length >= 2) {
                settled = true;
                resolve(val);
              } else if (!settled && doneCount >= 2) {
                settled = true;
                resolve(null);
              }
            };
            fetchDirectOsrm().then(handle);
            fetchBackendRoute().then(handle);
          });
          nextRoute = raceWinner || (await fetchValhallaRoute(false));
        }

        if (
          seq !== rerouteSeqRef.current ||
          !isNavigatingRef.current ||
          isFreeDriveRef.current
        ) {
          return;
        }

        if (nextRoute && Array.isArray(nextRoute.polyline) && nextRoute.polyline.length >= 2) {
          const reroutedId = `route_rerouted_${seq}`;
          const reroutedAlt = {
            id: reroutedId,
            label: nextRoute.isTollFree
              ? 'Güncel Rota (Ücretsiz)'
              : 'Güncel Rota (Yeniden Çizildi)',
            isTollFree: Boolean(nextRoute.isTollFree),
            distanceKm: nextRoute.distanceKm,
            durationMin: nextRoute.durationMin,
            polyline: nextRoute.polyline,
            steps: nextRoute.steps || []
          };

          setRouteAlternatives([reroutedAlt]);
          setSelectedAltId(reroutedId);
          setNavSourceMode('standard');
          setCurrentKm(0);
          prevCrossedRef.current = 0;
          lastSpokenRef.current = null;
          showToast(
            'ok',
            `Yeni rota çizildi: ${formatDistTr(nextRoute.distanceKm)} · ${formatDurationTr(
              nextRoute.durationMin
            )}`
          );

          if (voiceEnabledRef.current && typeof window !== 'undefined' && window.speechSynthesis) {
            try {
              window.speechSynthesis.cancel();
              const u = new SpeechSynthesisUtterance('Rotadan çıkıldı, yeni rota hesaplandı.');
              u.lang = 'tr-TR';
              u.rate = 1.05;
              window.speechSynthesis.speak(u);
            } catch {
              // ignore speech errors
            }
          }
        }
      } finally {
        if (seq === rerouteSeqRef.current) {
          isReroutingRef.current = false;
          setIsRerouting(false);
        }
      }
    },
    [showToast]
  );

  // Gerçek GPS Takibi (Anında Senkron watchPosition + Mikro-Adım Korumalı Odometre + Hız Yedeği + Arkaplan Uyanma + WakeLock)
  const stopRealGpsTracking = useCallback(() => {
    if (gpsFallbackTimerRef.current) {
      clearTimeout(gpsFallbackTimerRef.current);
      gpsFallbackTimerRef.current = null;
    }
    if (gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchRef.current);
      gpsWatchRef.current = null;
    }
    if (wakeLockRef.current) {
      try {
        wakeLockRef.current.release();
      } catch {
        // ignore
      }
      wakeLockRef.current = null;
    }
    prevGpsFixRef.current = null;
    prevOdoFixRef.current = null;
    lastGpsFixAtRef.current = 0;
    gpsFirstFixRef.current = false;
    offRouteHitsRef.current = 0;
    isReroutingRef.current = false;
    setIsRerouting(false);
    isRealGpsRef.current = false;
    setIsRealGpsTracking(false);
    setGpsFixState('idle');
  }, []);

  useEffect(() => () => stopRealGpsTracking(), [stopRealGpsTracking]);

  const startGpsWatchWithOptions = useCallback(
    (highAccuracy) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) return;
      if (gpsFallbackTimerRef.current) {
        clearTimeout(gpsFallbackTimerRef.current);
        gpsFallbackTimerRef.current = null;
      }
      if (gpsWatchRef.current !== null) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
      gpsStageRef.current = highAccuracy ? 'high' : 'low';

      const handleGpsSuccess = (pos) => {
        if (!isRealGpsRef.current) return;
        const { latitude, longitude, accuracy, heading, speed, altitude } = pos.coords || {};
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

        const nowMs = pos.timestamp || Date.now();
        const rawAccuracy = Number.isFinite(accuracy) && accuracy > 0 ? accuracy : 25;
        const prevFix = prevGpsFixRef.current;
        const prevOdoFix = prevOdoFixRef.current;

        lastGpsFixAtRef.current = Date.now();
        if (gpsFallbackTimerRef.current) {
          clearTimeout(gpsFallbackTimerRef.current);
          gpsFallbackTimerRef.current = null;
        }
        setGpsFixState('locked');

        // 1. Gerçek hız, ivmelenme, eğim & yön (speed null VEYA 0 dönüp araç hareket ediyorsa konum farkından hesapla!)
        const gpsReportedKmh =
          Number.isFinite(speed) && speed >= 0 ? Math.round(speed * 3.6) : null;
        let kmh = gpsReportedKmh !== null && gpsReportedKmh > 0 ? gpsReportedKmh : null;
        let resolvedHeading =
          Number.isFinite(heading) &&
          heading >= 0 &&
          heading <= 360 &&
          (gpsReportedKmh === null || gpsReportedKmh >= 3)
            ? heading
            : undefined;

        let validMovedKm = 0;
        let dtSec = 1;
        let accelMs2 = 0;
        let measuredGradePct = 0;
        let odoImpliedKmh = 0;

        // 1a. Odometre ankrajı (prevOdoFixRef): 1 Hz şehir içi mikro-adımlar (1.5–3.8m) ASLA yutulmaz, birikerek eşiği geçince yazılır!
        if (!prevOdoFix) {
          prevOdoFixRef.current = { lat: latitude, lng: longitude, ts: nowMs };
        } else {
          const odoMovedKm = calculateHaversineKm(prevOdoFix.lat, prevOdoFix.lng, latitude, longitude);
          const odoMovedMeters = odoMovedKm * 1000;
          const rawOdoDtSec = Math.max(0.5, (nowMs - prevOdoFix.ts) / 1000);
          odoImpliedKmh = (odoMovedKm / rawOdoDtSec) * 3600;

          if (kmh === null && odoMovedMeters >= 3 && odoImpliedKmh >= 3 && odoImpliedKmh <= 240) {
            kmh = Math.min(220, Math.round(odoImpliedKmh));
          }

          if (resolvedHeading === undefined && odoMovedMeters >= 3) {
            const toRad = (d) => (d * Math.PI) / 180;
            const y = Math.sin(toRad(longitude - prevOdoFix.lng)) * Math.cos(toRad(latitude));
            const x =
              Math.cos(toRad(prevOdoFix.lat)) * Math.sin(toRad(latitude)) -
              Math.sin(toRad(prevOdoFix.lat)) *
                Math.cos(toRad(latitude)) *
                Math.cos(toRad(longitude - prevOdoFix.lng));
            resolvedHeading = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
          }

          // Adaptif GPS sapma filtresi: hareket halindeyken 3m, dururken doğruluk oranlı 4–20m; Wi-Fi/baz (<=600m) destekli!
          const minStepM =
            (kmh || 0) >= 6 ? 3 : Math.max(4, Math.min(20, rawAccuracy * 0.25));
          const accuracyOk =
            rawAccuracy <= 600 || (rawAccuracy <= 1500 && odoMovedMeters >= rawAccuracy * 0.5);

          if (
            odoMovedMeters >= minStepM &&
            odoMovedMeters <= 5000 &&
            odoImpliedKmh <= 260 &&
            accuracyOk
          ) {
            validMovedKm = odoMovedKm;
            prevOdoFixRef.current = { lat: latitude, lng: longitude, ts: nowMs };
          } else if (odoMovedMeters > 5000) {
            // Şehirler arası ani soğuk kilit sıçramasını kilometreye yazmadan yeni ankraj yap
            prevOdoFixRef.current = { lat: latitude, lng: longitude, ts: nowMs };
          }
        }

        if (prevFix) {
          const movedKm = calculateHaversineKm(prevFix.lat, prevFix.lng, latitude, longitude);
          const movedMeters = movedKm * 1000;
          dtSec = Math.max(0.5, Math.min(15, (nowMs - prevFix.ts) / 1000));
          const rawStepDtSec = Math.max(0.5, (nowMs - prevFix.ts) / 1000);
          const impliedKmh = (movedKm / rawStepDtSec) * 3600;
          if (kmh === null) {
            kmh =
              movedMeters >= 2.5 && impliedKmh <= 240
                ? Math.min(220, Math.round(impliedKmh))
                : gpsReportedKmh ?? 0;
          }
          if (resolvedHeading === undefined && movedMeters >= 3) {
            const toRad = (d) => (d * Math.PI) / 180;
            const y = Math.sin(toRad(longitude - prevFix.lng)) * Math.cos(toRad(latitude));
            const x =
              Math.cos(toRad(prevFix.lat)) * Math.sin(toRad(latitude)) -
              Math.sin(toRad(prevFix.lat)) *
                Math.cos(toRad(latitude)) *
                Math.cos(toRad(longitude - prevFix.lng));
            resolvedHeading = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
          }

          // İvmelenme (m/s^2) ve Dur-Kalk döngüsü tespiti
          const prevKmh = Number(prevFix.speedKmh) || 0;
          accelMs2 = Number((((kmh - prevKmh) / 3.6) / dtSec).toFixed(2));
          if (kmh <= 6) {
            wasStoppedRef.current = true;
          } else if (wasStoppedRef.current && kmh >= 16) {
            wasStoppedRef.current = false;
            stopAndGoCountRef.current += 1;
            setLiveStopAndGoCount(stopAndGoCountRef.current);
          }

          // GPS Yükseklikten Gerçek Eğim Hesabı (en az 25m yatay ilerlemede sapma filtrelenir)
          if (Number.isFinite(altitude)) {
            const prevAlt = prevGpsAltRef.current;
            if (prevAlt) {
              const horizM = calculateHaversineKm(prevAlt.lat, prevAlt.lng, latitude, longitude) * 1000;
              if (horizM >= 25) {
                const dAlt = altitude - prevAlt.alt;
                measuredGradePct = Number(
                  Math.max(-12, Math.min(14, (dAlt / horizM) * 100)).toFixed(1)
                );
                prevGpsAltRef.current = { lat: latitude, lng: longitude, alt: altitude };
                setLiveGpsGradePct(measuredGradePct);
              }
            } else {
              prevGpsAltRef.current = { lat: latitude, lng: longitude, alt: altitude };
            }
          }
        }
        if (kmh === null) kmh = 0;
        if (kmh > maxSpeedKmhRef.current) maxSpeedKmhRef.current = kmh;

        if (Number.isFinite(resolvedHeading)) {
          lastValidHeadingRef.current = resolvedHeading;
        }
        const effectiveGpsHeading = Number.isFinite(resolvedHeading)
          ? resolvedHeading
          : lastValidHeadingRef.current;

        prevGpsFixRef.current = { lat: latitude, lng: longitude, ts: nowMs, speedKmh: kmh };
        liveSpeedRef.current = kmh;
        setLiveSpeedKmh(kmh);
        setLiveAccelMs2(accelMs2);
        setLiveGpsPos({
          lat: latitude,
          lng: longitude,
          accuracy: Math.round(rawAccuracy),
          heading: resolvedHeading,
          speedKmh: kmh
        });

        // Gerçek GPS sürüş izini kaydet (Serbest Sürüş + Yeniden Rota Çizimi sonrası kat edilen iz)
        if (!prevFix || validMovedKm > 0) {
          setGpsDrivenTrail((prev) => {
            const last = prev[prev.length - 1];
            if (last && calculateHaversineKm(last[0], last[1], latitude, longitude) * 1000 < 4) {
              return prev;
            }
            const next = [...prev, [latitude, longitude]];
            return next.length > 2500 ? next.slice(next.length - 2500) : next;
          });
        }

        const curItin = itineraryRef.current;
        const effVeh = effectiveVehicleRef.current;
        const unitPrice = activeFuelUnitPriceRef.current || 78.4;
        const stopGoIntensity = Math.min(1, stopAndGoCountRef.current * 0.2 + (kmh <= 20 ? 0.55 : 0));
        const activeGrade =
          Math.abs(measuredGradePct) >= 0.5
            ? measuredGradePct
            : sampleGradeAtKm(routeElevationRef.current, gpsOdometerKmRef.current);

        // 2b. ÖNCE gerçek mesafe varsa hareket fiziğiyle yakıt & maliyet işle (speed:0 bildiren cihazlarda bile asla 0 ₺ olmaz!)
        let latestPhysForLog = null;
        if (validMovedKm > 0) {
          const movementSpeedKmh = Math.max(kmh, Math.min(180, Math.round(odoImpliedKmh || 0)), 8);
          const physMove = computeLivePhysicsConsumption({
            speedKmh: movementSpeedKmh,
            accelMs2,
            gradePct: activeGrade,
            stopAndGoIntensity: stopGoIntensity,
            vehicle: effVeh,
            fuelPrice: unitPrice,
            baseCityCons: calcResultRef.current?.effCityCons || effVeh?.cityCons,
            baseHighwayCons: calcResultRef.current?.effHwyCons || effVeh?.highwayCons
          });
          latestPhysForLog = physMove;
          const isTaxiMode = !isFreeDriveRef.current && curItin?.modeId === 'pure_taxi';
          const cr = isFreeDriveRef.current ? null : curItin?.continuousRate;
          const perKmRate = isTaxiMode
            ? Number(cr?.perKmUrban) || physMove.instantCostPerKm
            : physMove.instantCostPerKm;
          const deltaCost = validMovedKm * perKmRate;
          const deltaUnits = validMovedKm * (physMove.instantUnitsPer100 / 100);
          const nextOdo = Number((gpsOdometerKmRef.current + validMovedKm).toFixed(3));
          gpsOdometerKmRef.current = nextOdo;
          gpsAccruedFuelCostRef.current = Number((gpsAccruedFuelCostRef.current + deltaCost).toFixed(3));
          gpsAccruedLitersRef.current = Number((gpsAccruedLitersRef.current + deltaUnits).toFixed(4));
          setGpsOdometerKm(nextOdo);
          setGpsAccruedFuelCost(gpsAccruedFuelCostRef.current);
          setGpsAccruedLiters(gpsAccruedLitersRef.current);
        } else if (prevFix && kmh < 2.5 && dtSec > 0 && dtSec <= 15) {
          // Rölanti bekleme yakıtı (trafikte dururken geçen süre)
          const physIdle = computeLivePhysicsConsumption({
            speedKmh: 0,
            accelMs2: 0,
            gradePct: activeGrade,
            stopAndGoIntensity: stopGoIntensity,
            vehicle: effVeh,
            fuelPrice: unitPrice,
            baseCityCons: calcResultRef.current?.effCityCons || effVeh?.cityCons,
            baseHighwayCons: calcResultRef.current?.effHwyCons || effVeh?.highwayCons
          });
          latestPhysForLog = physIdle;
          idleSecondsRef.current += dtSec;
          setLiveIdleSeconds(Math.round(idleSecondsRef.current));
          const idleCost = physIdle.idleCostPerSec * dtSec;
          const idleUnits = (physIdle.idleUnitsPerHour / 3600) * dtSec;
          if (idleCost > 0) {
            gpsAccruedFuelCostRef.current = Number((gpsAccruedFuelCostRef.current + idleCost).toFixed(3));
            gpsAccruedLitersRef.current = Number((gpsAccruedLitersRef.current + idleUnits).toFixed(4));
            setGpsAccruedFuelCost(gpsAccruedFuelCostRef.current);
            setGpsAccruedLiters(gpsAccruedLitersRef.current);
          }
        } else {
          latestPhysForLog = computeLivePhysicsConsumption({
            speedKmh: kmh,
            accelMs2,
            gradePct: activeGrade,
            stopAndGoIntensity: stopGoIntensity,
            vehicle: effVeh,
            fuelPrice: unitPrice,
            baseCityCons: calcResultRef.current?.effCityCons || effVeh?.cityCons,
            baseHighwayCons: calcResultRef.current?.effHwyCons || effVeh?.highwayCons
          });
        }

        // 2c. Gerçek GPS konumundan gişe / köprü geçişlerini doğrudan yakala (rota dışından veya serbest sürüşte geçilse bile!)
        let tollCrossedThisTick = false;
        const gates = liveTollGatesRef.current || [];
        const axle = activeAxleClassRef.current || 1;
        for (const gate of gates) {
          if (gpsCrossedTollIdsRef.current.has(gate.id)) continue;
          const dGateKm = calculateHaversineKm(latitude, longitude, gate.lat, gate.lng);
          const triggerRadiusKm = Math.min(0.65, Math.max(0.25, (gate.radiusKm || 2) * 0.2));
          if (dGateKm <= triggerRadiusKm) {
            const tollPrice = Number(gate.prices?.[axle] ?? gate.prices?.[1] ?? 0);
            if (tollPrice > 0) {
              tollCrossedThisTick = true;
              gpsCrossedTollIdsRef.current.add(gate.id);
              gpsAccruedTollCostRef.current = Number((gpsAccruedTollCostRef.current + tollPrice).toFixed(2));
              setGpsAccruedTollCost(gpsAccruedTollCostRef.current);
              triggerCheckpointBanner(`${gate.name} Gişesi`, tollPrice);
            }
          }
        }

        // 2d. GERÇEK GPS SÜRÜŞ LOGU KAYDI (Araç durduysa, hızlandıysa, gişeden geçtiyse birebir zaman damgalı log!)
        recordedViaGpsRef.current = true;
        const lastLogSample = tripLogSamplesRef.current[tripLogSamplesRef.current.length - 1];
        const logNowMs = nowMs || Date.now();
        const isIdleNow = kmh < 2.5;
        const stateFlipped =
          !lastLogSample ||
          Boolean(lastLogSample.idle) !== isIdleNow ||
          Math.abs((Number(lastLogSample.spd) || 0) - kmh) >= 12 ||
          tollCrossedThisTick;
        if (stateFlipped || logNowMs - (lastSampleLoggedMsRef.current || 0) >= 1400) {
          lastSampleLoggedMsRef.current = logNowMs;
          const startAnchor = tripStartMsRef.current || logNowMs;
          const elapsedRealSec = Math.max(0, Number(((logNowMs - startAnchor) / 1000).toFixed(1)));
          const fuelNow = Number(gpsAccruedFuelCostRef.current || 0);
          const tollNow = Number(gpsAccruedTollCostRef.current || 0);
          tripLogSamplesRef.current.push({
            t: tripLogSamplesRef.current.length === 0 ? 0 : Math.max(elapsedRealSec, (lastLogSample?.t || 0) + 0.5),
            lat: Number(latitude.toFixed(6)),
            lng: Number(longitude.toFixed(6)),
            spd: Math.round(kmh),
            hdg: Math.round(effectiveGpsHeading || 0),
            km: Number(gpsOdometerKmRef.current.toFixed(3)),
            cash: Number((fuelNow + tollNow).toFixed(2)),
            fuel: Number(fuelNow.toFixed(2)),
            lit: Number(gpsAccruedLitersRef.current.toFixed(3)),
            toll: Number(tollNow.toFixed(2)),
            grd: Number(activeGrade.toFixed(1)),
            gear: latestPhysForLog?.gearLabel || (isIdleNow ? 'N' : '1.V'),
            rpm: Math.round(latestPhysForLog?.rpm || 0),
            inst: Number(latestPhysForLog?.instantUnitsPer100 || 0),
            idle: isIdleNow,
            tag: isIdleNow ? 'Durdu / Rölanti' : latestPhysForLog?.activeTag || 'Akıcı'
          });
          if (tripLogSamplesRef.current.length > 2400) {
            tripLogSamplesRef.current = downsampleTelemetryLog(tripLogSamplesRef.current, 1200);
          }
        }

        // SERBEST NAVİGASYON MODU: Rota projeksiyonu ve yeniden rota çizimi yok — sadece canlı sürüş & maliyet!
        if (isFreeDriveRef.current) {
          if (!gpsFirstFixRef.current) {
            gpsFirstFixRef.current = true;
            showToast(
              'ok',
              `Serbest Navigasyon GPS bağlandı (±${Math.round(rawAccuracy)} m) — sürüş maliyeti canlı işleniyor.`
            );
          }
          return;
        }

        if (!curItin) return;

        const projected = projectGpsOntoRoute(
          curItin.polyline,
          curItin.cumKm,
          latitude,
          longitude,
          curItin.totalDistanceKm
        );

        // İlk GPS kilidi: kullanıcı mevcut rotadan >90m uzaktaysa doğrudan hedefe yeni yol çiz!
        if (!gpsFirstFixRef.current) {
          gpsFirstFixRef.current = true;
          showToast(
            'ok',
            `Canlı GPS bağlandı (±${Math.round(rawAccuracy)} m) — gidilen gerçek km'den maliyet hesaplanıyor!`
          );
          if (projected && projected.offRouteMeters > 90) {
            triggerLiveReroute(latitude, longitude, 'initial');
            return;
          }
        }

        if (projected && Number.isFinite(projected.snappedKm)) {
          setCurrentKm(projected.snappedKm);

          // ANLIK ROTA DIŞI ALGILAMA: >55m üst üste 2 konumda VEYA >110m tek konumda (6 sn soğuma) → hedefe yeni rota çiz!
          if (projected.offRouteMeters <= 45) {
            offRouteHitsRef.current = 0;
          } else if (projected.offRouteMeters > 55) {
            offRouteHitsRef.current += 1;
            const shouldReroute =
              (offRouteHitsRef.current >= 2 || projected.offRouteMeters > 110) &&
              !isReroutingRef.current &&
              Date.now() - lastRerouteMsRef.current > 6000;
            if (shouldReroute) {
              triggerLiveReroute(latitude, longitude, 'offroute');
            }
          }
        }
      };

      const handleGpsError = (err) => {
        if (!isRealGpsRef.current) return;
        if (err?.code === 1) {
          stopRealGpsTracking();
          const rawMsg = String(err?.message || '');
          const lowMsg = rawMsg.toLowerCase();
          const inIframe =
            typeof window !== 'undefined' && window.self !== window.top;
          const isStandalone =
            typeof window !== 'undefined' &&
            (window.navigator?.standalone === true ||
              window.matchMedia?.('(display-mode: standalone)')?.matches);

          if (
            lowMsg.includes('permissions policy') ||
            lowMsg.includes('disabled in this document') ||
            lowMsg.includes('disallowed') ||
            inIframe
          ) {
            showToast(
              'warn',
              `Önizleme çerçevesi (iframe) GPS'i engelliyor (${rawMsg || 'Permissions-Policy'}). Canlı GPS için sayfayı doğrudan Safari/Chrome'da yeni sekmede açın.`,
              {
                label: 'Yeni Sekmede Aç',
                onClick: () => window.open(window.location.href, '_blank', 'noopener,noreferrer')
              }
            );
          } else if (isStandalone) {
            showToast(
              'warn',
              `Ana Ekran Web Uygulamasında iOS konum iznini reddetti (${rawMsg || 'code:1'}). iPhone: Ayarlar → Gizlilik ve Güvenlik → Konum Servisleri → Safari Web Siteleri → Uygulamayı Kullanırken + Tam Konum AÇIK yapın veya doğrudan Safari'de açın.`
            );
          } else {
            showToast(
              'warn',
              `Tarayıcı konum iznini reddetti (Kod:${err.code} · ${rawMsg || 'İzin yok'} · ${window.location.protocol}). iPhone Safari'de adres çubuğu "aA" → Web Sitesi Ayarları → Konum: İzin Ver.`
            );
          }
          return;
        }
        // Geçici uydu gecikmesi (code 2 veya 3): kilitliyse watchPosition'ı ASLA öldürme; henüz kilitlenmediyse ağ destekli moda geç!
        if (!gpsFirstFixRef.current && gpsStageRef.current === 'high') {
          setGpsFixState('connecting');
          showToast(
            'info',
            `Uydu sinyali bekleniyor (${err?.message || 'zayıf sinyal'}) — Wi-Fi/Ağ destekli canlı GPS ile bağlanılıyor...`
          );
          startGpsWatchWithOptions(false);
        } else {
          setGpsFixState('weak');
          if (!gpsFirstFixRef.current) {
            showToast(
              'warn',
              'GPS sinyali zayıf (kapalı alan olabilir) — dinleme açık, açık alana çıktığınızda otomatik kilitlenecek.'
            );
          }
        }
      };

      const watchOpts = highAccuracy
        ? { enableHighAccuracy: true, timeout: 30000, maximumAge: 3000 }
        : { enableHighAccuracy: false, timeout: 30000, maximumAge: 15000 };

      // 1. KRİTİK DÜZELTME (iOS Safari / Chrome Android): watchPosition'ı doğrudan kullanıcı dokunuşu içinde SENKRON başlat!
      gpsWatchRef.current = navigator.geolocation.watchPosition(
        handleGpsSuccess,
        handleGpsError,
        watchOpts
      );

      // 2. İlk kilit henüz alınmadıysa paralel hızlı ağ/önbellek konumu iste (watchPosition'ı engellemez, hatada iptal etmez!)
      if (!gpsFirstFixRef.current) {
        try {
          navigator.geolocation.getCurrentPosition(
            handleGpsSuccess,
            () => {
              // İlk hızlı kilit başarısız olursa ana watchPosition dinlemeye kesintisiz devam eder
            },
            { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
          );
        } catch {
          // ignore
        }
      }

      // 3. 10 saniye içinde yüksek hassasiyetli uydu kilidi gelmezse otomatik ağ-destekli izlemeye geç (asla kilitli kalmaz!)
      if (highAccuracy && !gpsFirstFixRef.current) {
        gpsFallbackTimerRef.current = setTimeout(() => {
          if (isRealGpsRef.current && !gpsFirstFixRef.current && gpsStageRef.current === 'high') {
            showToast(
              'info',
              'Uydu bağlantısı gecikti — hızlı Wi-Fi/Baz destekli canlı GPS devreye alınıyor...'
            );
            startGpsWatchWithOptions(false);
          }
        }, 10000);
      }
    },
    [stopRealGpsTracking, showToast, triggerLiveReroute, triggerCheckpointBanner]
  );

  // Mobil tarayıcı (iOS Safari / Android Chrome) arkaplandan dönünce veya ekran kilidinden uyanınca GPS & WakeLock'u otomatik canlandır
  useEffect(() => {
    if (!isRealGpsTracking) return;

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible' || !isRealGpsRef.current) return;
      if (!wakeLockRef.current && navigator.wakeLock?.request) {
        navigator.wakeLock
          .request('screen')
          .then((wl) => {
            wakeLockRef.current = wl;
          })
          .catch(() => {});
      }
      const silentMs = Date.now() - (lastGpsFixAtRef.current || 0);
      if (silentMs > 8000) {
        setGpsFixState(gpsFirstFixRef.current ? 'weak' : 'connecting');
        startGpsWatchWithOptions(true);
      }
    };

    const watchdogId = setInterval(() => {
      if (!isRealGpsRef.current) return;
      if (gpsFirstFixRef.current && lastGpsFixAtRef.current > 0) {
        if (Date.now() - lastGpsFixAtRef.current > 20000) {
          setGpsFixState('weak');
        }
      }
    }, 8000);

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(watchdogId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isRealGpsTracking, startGpsWatchWithOptions]);

  const toggleRealGpsTracking = () => {
    if (isRealGpsTracking) {
      stopRealGpsTracking();
      showToast('info', 'Canlı GPS durduruldu.');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('warn', 'Bu tarayıcıda canlı GPS izleme desteklenmiyor.');
      return;
    }
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      showToast(
        'warn',
        `Güvensiz HTTP bağlantısında (${window.location.origin}) iOS/Chrome GPS'e izin vermez — HTTPS adresi gerekir.`
      );
      return;
    }

    setIsSimulating(false);
    setIsRealGpsTracking(true);
    setGpsFixState('connecting');
    isRealGpsRef.current = true;
    gpsFirstFixRef.current = false;
    prevGpsFixRef.current = null;
    prevOdoFixRef.current = null;
    lastGpsFixAtRef.current = 0;
    offRouteHitsRef.current = 0;
    lastRerouteMsRef.current = 0;
    showToast('info', 'Canlı GPS uydusu bağlanıyor... Lütfen konum iznini onaylayın.');

    // KRİTİK (iOS Safari): Geolocation doğrudan tıklama olayında SENKRON çağrılmalı!
    startGpsWatchWithOptions(true);

    // Sürüş sırasında ekran kapanmasın (arkaplanda, GPS çağrısını engellemeden)
    if (navigator.wakeLock?.request) {
      navigator.wakeLock
        .request('screen')
        .then((wl) => {
          wakeLockRef.current = wl;
        })
        .catch(() => {
          // ignore unsupported wakeLock
        });
    }
  };

  // Haritadan Tıklama veya Pin Sürükleme ile Konum Güncelleme
  const handleMapPointUpdate = useCallback(
    async (side, lat, lng) => {
      setPickMode(null);
      setDroppedPin(null);
      const loc = await reverseGeocodeAny(lat, lng);
      const nextPt = {
        province: loc.province,
        district: loc.district,
        neighborhood: loc.neighborhood,
        street: loc.street || '',
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6))
      };
      if (side === 'from') {
        setFromPoint(nextPt);
        setIsOriginEmpty(false);
        setFavPickTarget('to');
        setRoutePanelStage((st) => (isDestinationEmpty ? (st === 'home' ? 'search' : st) : 'details'));
        setSidebarOpen(true);
        showToast('ok', `Kalkış seçildi: ${nextPt.street || nextPt.neighborhood}, ${nextPt.district}, ${nextPt.province}`);
      } else {
        setToPoint(nextPt);
        setIsDestinationEmpty(false);
        setRoutePanelStage(isOriginEmpty ? 'search' : 'details');
        if (isOriginEmpty) setFavPickTarget('from');
        setSidebarOpen(true);
        showToast(
          'ok',
          isOriginEmpty
            ? `Varış seçildi: ${nextPt.street || nextPt.neighborhood} — şimdi başlangıç (Nereden) noktasını seçin.`
            : `Varış seçildi: ${nextPt.street || nextPt.neighborhood}, ${nextPt.district}, ${nextPt.province}`
        );
      }
    },
    [showToast, isOriginEmpty, isDestinationEmpty]
  );

  // HARİTADA HERHANGİ BİR NOKTAYA TIKLAYARAK PİN BIRAKMA (Hedef / Kalkış / Favori Adres)
  const handleTapMapDropPin = useCallback(async (lat, lng) => {
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    setDroppedPin({
      lat: cleanLat,
      lng: cleanLng,
      loading: true,
      point: null,
      label: `${cleanLat.toFixed(4)}, ${cleanLng.toFixed(4)}`
    });
    const loc = await reverseGeocodeAny(cleanLat, cleanLng);
    const resolvedPt = {
      province: loc.province,
      district: loc.district,
      neighborhood: loc.neighborhood,
      street: loc.street || '',
      lat: cleanLat,
      lng: cleanLng
    };
    const label = [resolvedPt.street, resolvedPt.neighborhood, resolvedPt.district, resolvedPt.province]
      .filter(Boolean)
      .slice(0, 3)
      .join(', ');
    setDroppedPin({
      lat: cleanLat,
      lng: cleanLng,
      loading: false,
      point: resolvedPt,
      label
    });
  }, []);

  const handleAssignDroppedPin = useCallback(
    (role, favName = '', favCategory = 'favorite') => {
      if (!droppedPin) return;
      const pt = droppedPin.point || {
        province: fromPoint.province,
        district: fromPoint.district,
        neighborhood: 'Harita Noktası',
        street: '',
        lat: droppedPin.lat,
        lng: droppedPin.lng
      };
      setPickMode(null);
      setDroppedPin(null);

      if (role === 'from') {
        setFromPoint(pt);
        setIsOriginEmpty(false);
        setFavPickTarget('to');
        setActiveTab('route');
        setRoutePanelStage(isDestinationEmpty ? 'search' : 'details');
        setSidebarOpen(true);
        showToast('ok', `Haritadan Kalkış (A) eklendi: ${droppedPin.label || pt.neighborhood}`);
      } else if (role === 'to') {
        setToPoint(pt);
        setIsDestinationEmpty(false);
        setActiveTab('route');
        setRoutePanelStage(isOriginEmpty ? 'search' : 'details');
        if (isOriginEmpty) setFavPickTarget('from');
        setSidebarOpen(true);
        showToast(
          'ok',
          isOriginEmpty
            ? `Haritadan Hedef (B) eklendi — şimdi başlangıç noktasını seçin.`
            : `Haritadan Hedef (B) eklendi: ${droppedPin.label || pt.neighborhood}`
        );
      } else if (role === 'favorite') {
        const cleanName = String(favName || pt.street || pt.neighborhood || 'Harita Favorisi').trim();
        if (favCategory === 'home' || favCategory === 'work') {
          const targetId = favCategory === 'home' ? 'addr_home' : 'addr_work';
          setSavedAddresses((prev) =>
            prev.map((a) => (a.id === targetId ? { ...a, point: { ...pt }, isFavorite: true } : a))
          );
          showToast('ok', `"${favCategory === 'home' ? 'Ev Adresim' : 'İş Adresim'}" haritadan güncellendi!`);
        } else {
          const newAddr = {
            id: `addr_map_${Date.now()}`,
            name: cleanName,
            type: 'favorite',
            icon: 'star',
            isFavorite: true,
            point: { ...pt },
            createdAt: new Date().toISOString()
          };
          setSavedAddresses((prev) => [...prev, newAddr]);
          showToast('ok', `"${cleanName}" favori adreslerinize kaydedildi!`, {
            label: 'Adreslerim',
            onClick: () => {
              setActiveTab('addresses');
              setSidebarOpen(true);
            }
          });
        }
      }
    },
    [droppedPin, fromPoint.province, fromPoint.district, showToast, isOriginEmpty, isDestinationEmpty]
  );

  const handleLocateMeButton = async () => {
    // Navigasyon aktifken "Konum" düğmesine basılırsa kalkış noktasını değiştirip rotayı sıfırlama — canlı GPS'i aç/yenile ve haritayı ortala!
    if (isNavigatingRef.current) {
      setAutoFollow(true);
      if (!isRealGpsRef.current) {
        toggleRealGpsTracking();
        return;
      }
      setGpsFixState(gpsFirstFixRef.current ? 'locked' : 'connecting');
      startGpsWatchWithOptions(true);
      showToast('ok', 'Harita canlı GPS konumunuza kilitlendi ve sinyal yenilendi.');
      return;
    }

    showToast('info', 'GPS konumunuz aranıyor...');
    const res = await detectUserLocationSmart();
    if (res.ok && res.location) {
      const pt = {
        province: res.location.province,
        district: res.location.district,
        neighborhood: res.location.neighborhood,
        lat: res.location.lat,
        lng: res.location.lng
      };
      setFromPoint(pt);
      setIsOriginEmpty(false);
      setFavPickTarget('to');
      setLiveGpsPos({ lat: pt.lat, lng: pt.lng, accuracy: res.accuracy || 60 });
      showToast(
        'ok',
        `${res.source === 'gps' ? 'GPS' : 'Ağ (IP)'} konumu bulundu: ${pt.neighborhood}, ${pt.district}, ${pt.province}`
      );
    } else {
      setPickMode('from');
      showToast('warn', `${res.reason} Haritada bulunduğunuz yere dokunarak kalkışı seçebilirsiniz.`);
    }
  };

  const handleSwapEndpoints = () => {
    setFromPoint(toPoint);
    setToPoint(fromPoint);
    const prevOrig = isOriginEmpty;
    const prevDest = isDestinationEmpty;
    setIsOriginEmpty(prevDest);
    setIsDestinationEmpty(prevOrig);
  };

  // SERBEST NAVİGASYON (Rota olmadan seçili araçla canlı GPS sürüş, anlık maliyet, gişe ve hız limiti!)
  const startFreeDriveNavigation = () => {
    setReplaySession(null);
    setIsReplayPlaying(false);
    setReplayElapsedSec(0);
    setPickMode(null);
    setDroppedPin(null);
    setNavSourceMode('standard');
    setTripPlannedEstimate(null);
    gpsOdometerKmRef.current = 0;
    gpsAccruedFuelCostRef.current = 0;
    gpsAccruedTollCostRef.current = 0;
    gpsAccruedLitersRef.current = 0;
    tripLogSamplesRef.current = [];
    lastSampleLoggedMsRef.current = 0;
    recordedViaGpsRef.current = false;
    setGpsOdometerKm(0);
    setGpsAccruedFuelCost(0);
    setGpsAccruedTollCost(0);
    setGpsAccruedLiters(0);
    setLiveGpsGradePct(0);
    setLiveAccelMs2(0);
    setLiveStopAndGoCount(0);
    setLiveIdleSeconds(0);
    stopAndGoCountRef.current = 0;
    idleSecondsRef.current = 0;
    wasStoppedRef.current = false;
    prevGpsAltRef.current = null;
    prevOdoFixRef.current = null;
    lastGpsFixAtRef.current = 0;
    maxSpeedKmhRef.current = 0;
    tripStartMsRef.current = Date.now();
    setGpsDrivenTrail(
      liveGpsPos && Number.isFinite(liveGpsPos.lat) && Number.isFinite(liveGpsPos.lng)
        ? [[liveGpsPos.lat, liveGpsPos.lng]]
        : []
    );
    gpsCrossedTollIdsRef.current = new Set();
    offRouteHitsRef.current = 0;
    isReroutingRef.current = false;
    setIsRerouting(false);
    setCurrentKm(0);
    liveSpeedRef.current = 0;
    setLiveSpeedKmh(0);
    setIsSimulating(false);
    setAutoFollow(true);
    setFreeDriveStartMs(Date.now());
    setFreeDriveNowMs(Date.now());

    // Ref'leri senkron güncelle ki anlık GPS ilk kilidi hemen Serbest Sürüş modunda çalışsın
    isFreeDriveRef.current = true;
    isNavigatingRef.current = true;
    setIsFreeDrive(true);
    setIsNavigating(true);
    setSidebarOpen(false);

    if (
      typeof navigator !== 'undefined' &&
      navigator.geolocation &&
      (typeof window === 'undefined' || window.isSecureContext)
    ) {
      setIsRealGpsTracking(true);
      setGpsFixState('connecting');
      isRealGpsRef.current = true;
      gpsFirstFixRef.current = false;
      prevGpsFixRef.current = null;
      prevOdoFixRef.current = null;
      showToast(
        'ok',
        `Serbest Navigasyon (${activeVehicle.nickname || activeVehicle.model}) başladı — canlı GPS bağlanıyor...`
      );
      startGpsWatchWithOptions(true);

      if (navigator.wakeLock?.request) {
        navigator.wakeLock
          .request('screen')
          .then((wl) => {
            wakeLockRef.current = wl;
          })
          .catch(() => {
            // ignore unsupported wakeLock
          });
      }
    } else {
      setGpsFixState('idle');
      showToast(
        'info',
        `Serbest Navigasyon (${activeVehicle.nickname || activeVehicle.model}) açıldı — canlı GPS için HTTPS üzerinden konum izni gerekir.`
      );
    }
  };

  // DEFTER KAYITLI SEYAHATİ GERÇEK ZAMANLI YENİDEN OYNAT (1x Gerçek Süre + Hızlandırılabilir)
  const startTripReplay = (trip) => {
    if (!trip) return;
    stopRealGpsTracking();
    setIsSimulating(false);
    setPickMode(null);
    setDroppedPin(null);

    const existingSamples =
      Array.isArray(trip.telemetryLog) && trip.telemetryLog.length >= 2
        ? trip.telemetryLog
        : synthesizeFallbackReplaySamples(
            trip,
            effectiveActiveVehicle,
            activeFuelUnitPriceRef.current || 78.4
          );
    const totalSec = Math.max(
      10,
      Number(existingSamples[existingSamples.length - 1]?.t) ||
        Number(trip.durationSec) ||
        Math.round((Number(trip.durationMin) || 3) * 60)
    );

    isFreeDriveRef.current = false;
    isNavigatingRef.current = true;
    setIsFreeDrive(false);
    setIsRerouting(false);
    setAutoFollow(true);
    setReplaySession({ trip, samples: existingSamples, totalSec });
    setReplayElapsedSec(0);
    setReplaySpeed(1);
    setIsReplayPlaying(true);
    setIsNavigating(true);
    setSidebarOpen(false);
    showToast(
      'ok',
      `Seyahat kaydı oynatılıyor (${trip.from} → ${trip.to}) — gerçek zamanlı 1x hızda, isterseniz hızlandırabilirsiniz.`
    );
  };

  const startNavigation = (source = 'standard') => {
    const initPlannedCost =
      source === 'alternatif'
        ? Number(activeSmartAlternative?.totalCost) || 0
        : Number(activeOption?.totalCost) || 0;
    const initPlannedKm =
      source === 'alternatif'
        ? Number(activeSmartAlternative?.itinerary?.totalDistanceKm) || itinerary.totalDistanceKm
        : itinerary.totalDistanceKm;

    setReplaySession(null);
    setIsReplayPlaying(false);
    setReplayElapsedSec(0);
    isFreeDriveRef.current = false;
    setIsFreeDrive(false);
    setFreeDriveStartMs(null);
    setDroppedPin(null);
    setGpsDrivenTrail([]);
    offRouteHitsRef.current = 0;
    lastRerouteMsRef.current = 0;
    isReroutingRef.current = false;
    setIsRerouting(false);
    setNavSourceMode(source);
    setPickMode(null);
    setTripPlannedEstimate({
      cost: initPlannedCost,
      distanceKm: initPlannedKm,
      from: `${fromPoint.district}, ${fromPoint.province}`,
      to: `${toPoint.district}, ${toPoint.province}`,
      fromPoint: { ...fromPoint },
      toPoint: { ...toPoint }
    });
    gpsOdometerKmRef.current = 0;
    gpsAccruedFuelCostRef.current = 0;
    gpsAccruedTollCostRef.current = 0;
    gpsAccruedLitersRef.current = 0;
    tripLogSamplesRef.current = [];
    lastSampleLoggedMsRef.current = 0;
    recordedViaGpsRef.current = false;
    setGpsOdometerKm(0);
    setGpsAccruedFuelCost(0);
    setGpsAccruedTollCost(0);
    setGpsAccruedLiters(0);
    setLiveGpsGradePct(0);
    setLiveAccelMs2(0);
    setLiveStopAndGoCount(0);
    setLiveIdleSeconds(0);
    stopAndGoCountRef.current = 0;
    idleSecondsRef.current = 0;
    wasStoppedRef.current = false;
    prevGpsAltRef.current = null;
    prevOdoFixRef.current = null;
    lastGpsFixAtRef.current = 0;
    maxSpeedKmhRef.current = 0;
    tripStartMsRef.current = Date.now();
    gpsCrossedTollIdsRef.current = new Set();
    isNavigatingRef.current = true;
    setIsNavigating(true);
    setCurrentKm(0);
    setSimElapsedSec(0);
    liveSpeedRef.current = 0;
    setLiveSpeedKmh(0);
    setIsSimulating(true);
    setSidebarOpen(false);
  };

  const stopNavigation = () => {
    // Kayıt oynatma modundan çıkılıyorsa yeni özet oluşturmadan Deftere geri dön
    if (replaySession) {
      setReplaySession(null);
      setIsReplayPlaying(false);
      setReplayElapsedSec(0);
      isNavigatingRef.current = false;
      isFreeDriveRef.current = false;
      setIsNavigating(false);
      setIsFreeDrive(false);
      setGarageInitialSubMode('trips');
      setActiveTab('garage');
      setSidebarOpen(true);
      return;
    }

    const wasFreeDrive = isFreeDrive;
    const driven = Number(effectiveDrivenKm) || 0;
    const actualCash = Number(effectiveLiveCashTotal) || 0;
    const actualFuelCost = Number(effectiveLiveFuelCost) || 0;
    const plannedTotal = Number(lockedPlannedCost) || 0;
    const plannedKm = wasFreeDrive
      ? driven
      : Number(tripPlannedEstimate?.distanceKm) || itinerary.totalDistanceKm;
    const unitPrice = Math.max(1, Number(activeFuelUnitPriceRef.current) || 78.4);
    const fuelLiters =
      gpsAccruedLiters > 0.01
        ? Number(gpsAccruedLiters.toFixed(2))
        : Number((actualFuelCost / unitPrice).toFixed(2));
    const avgLPer100 = driven >= 0.2 && fuelLiters > 0 ? Number(((fuelLiters / driven) * 100).toFixed(2)) : 0;
    const rawSamples = tripLogSamplesRef.current || [];
    const lastSampleSec = Number(rawSamples[rawSamples.length - 1]?.t) || 0;
    const wallElapsedSec = tripStartMsRef.current
      ? Math.max(1, Math.round((Date.now() - tripStartMsRef.current) / 1000))
      : 0;
    const elapsedSec =
      recordedViaGpsRef.current
        ? Math.max(1, wallElapsedSec, Math.round(lastSampleSec))
        : lastSampleSec > 0
        ? Math.round(lastSampleSec)
        : wallElapsedSec > 0
        ? wallElapsedSec
        : Math.max(60, Math.round((driven / 45) * 3600));
    const elapsedMin = Math.max(1, Math.round(elapsedSec / 60));
    const avgSpeedKmh = driven >= 0.2 ? Math.min(180, Math.round((driven / Math.max(0.016, elapsedSec / 3600)))) : Math.round(liveSpeedKmh || 0);

    const fromLabelSummary = wasFreeDrive
      ? `Serbest Sürüş (${activeVehicle.nickname || activeVehicle.model})`
      : tripPlannedEstimate?.from || `${fromPoint.district}, ${fromPoint.province}`;
    const toLabelSummary = wasFreeDrive
      ? roadHud?.roadName || 'Rota Olmadan Sürüş'
      : tripPlannedEstimate?.to || `${toPoint.district}, ${toPoint.province}`;

    const compressedLog = downsampleTelemetryLog(rawSamples, 420);
    const logEvents = buildTelemetryEvents(compressedLog, {
      from: fromLabelSummary,
      to: toLabelSummary,
      drivenKm: Number(driven.toFixed(1)),
      actualCost: Math.round(actualCash)
    });

    // Serbest sürüşte de başlangıç ve bitiş koordinatlarını sakla ki "Rotayı Yeniden Kullan" çalışsın!
    const derivedFromPoint = wasFreeDrive
      ? compressedLog.length >= 2
        ? {
            province: fromPoint.province || 'Bursa',
            district: fromPoint.district || 'Merkez',
            neighborhood: 'GPS Kalkış',
            lat: compressedLog[0].lat,
            lng: compressedLog[0].lng
          }
        : null
      : tripPlannedEstimate?.fromPoint || { ...fromPoint };
    const derivedToPoint = wasFreeDrive
      ? compressedLog.length >= 2
        ? {
            province: fromPoint.province || 'Bursa',
            district: fromPoint.district || 'Merkez',
            neighborhood: roadHud?.roadName || 'GPS Bitiş',
            lat: compressedLog[compressedLog.length - 1].lat,
            lng: compressedLog[compressedLog.length - 1].lng
          }
        : null
      : tripPlannedEstimate?.toPoint || { ...toPoint };

    isNavigatingRef.current = false;
    isFreeDriveRef.current = false;
    setIsNavigating(false);
    setIsFreeDrive(false);
    setFreeDriveStartMs(null);
    setIsRerouting(false);
    setIsSimulating(false);
    stopRealGpsTracking();
    setSidebarOpen(true);

    const tripTireWear = Number((driven * activeVehicleOwnership.tirePerKm).toFixed(2));
    const tripMaintWear = Number((driven * activeVehicleOwnership.maintPerKm).toFixed(2));
    const tripDepWear = Number((driven * activeVehicleOwnership.depPerKm).toFixed(2));
    const tripTotalWear = Number((tripTireWear + tripMaintWear + tripDepWear).toFixed(2));

    if (driven >= (wasFreeDrive ? 0.05 : 0.3) || compressedLog.length >= 2) {
      setTripSummaryModal({
        isFreeDrive: wasFreeDrive,
        from: fromLabelSummary,
        to: toLabelSummary,
        fromPoint: derivedFromPoint,
        toPoint: derivedToPoint,
        drivenKm: Number(driven.toFixed(1)),
        plannedKm: Number(plannedKm.toFixed(1)),
        durationMin: elapsedMin,
        durationSec: elapsedSec,
        actualCost: Math.round(actualCash),
        plannedCost: wasFreeDrive ? Math.round(actualCash) : Math.round(plannedTotal),
        fuelCost: Math.round(actualFuelCost),
        tollCost: Math.round(Number(effectiveLiveTollAndOtherCost) || 0),
        tireWearCost: tripTireWear,
        maintWearCost: tripMaintWear,
        depWearCost: tripDepWear,
        totalWearCost: tripTotalWear,
        wearPerKm: activeVehicleOwnership.totalPerKm,
        fuelLiters,
        avgLPer100,
        avgSpeedKmh,
        maxSpeedKmh: Math.max(avgSpeedKmh, Math.round(maxSpeedKmhRef.current || liveSpeedKmh || 0)),
        stopAndGoCount: stopAndGoCountRef.current || 0,
        idleSeconds: Math.round(idleSecondsRef.current || 0),
        elevationGainM: routeElevation?.totalAscentM || 0,
        recordedViaGps: Boolean(recordedViaGpsRef.current),
        telemetryLog: compressedLog,
        telemetryEvents: logEvents
      });
    }
  };

  const handleLogTripToDrivvo = (openLogbookAfter = false) => {
    if (!tripSummaryModal) return;
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const nextOdo = Math.round((Number(activeVehicle.odometerKm) || 0) + tripSummaryModal.drivenKm);

    const newTripRecord = {
      id: `trip_${Date.now()}`,
      date: today,
      time: timeStr,
      isFreeDrive: Boolean(tripSummaryModal.isFreeDrive),
      from: tripSummaryModal.from,
      to: tripSummaryModal.to,
      fromPoint: tripSummaryModal.fromPoint || null,
      toPoint: tripSummaryModal.toPoint || null,
      drivenKm: tripSummaryModal.drivenKm,
      plannedKm: tripSummaryModal.plannedKm,
      durationMin: tripSummaryModal.durationMin || 0,
      durationSec: tripSummaryModal.durationSec || Math.round((tripSummaryModal.durationMin || 1) * 60),
      actualCost: tripSummaryModal.actualCost,
      plannedCost: tripSummaryModal.plannedCost,
      fuelCost: tripSummaryModal.fuelCost,
      tollCost: tripSummaryModal.tollCost,
      tireWearCost: Number(tripSummaryModal.tireWearCost) || 0,
      maintWearCost: Number(tripSummaryModal.maintWearCost) || 0,
      depWearCost: Number(tripSummaryModal.depWearCost) || 0,
      totalWearCost: Number(tripSummaryModal.totalWearCost) || 0,
      fuelLiters: tripSummaryModal.fuelLiters || 0,
      avgLPer100: tripSummaryModal.avgLPer100 || 0,
      avgSpeedKmh: tripSummaryModal.avgSpeedKmh || 0,
      maxSpeedKmh: tripSummaryModal.maxSpeedKmh || 0,
      stopAndGoCount: tripSummaryModal.stopAndGoCount || 0,
      idleSeconds: tripSummaryModal.idleSeconds || 0,
      elevationGainM: tripSummaryModal.elevationGainM || 0,
      recordedViaGps: Boolean(tripSummaryModal.recordedViaGps),
      telemetryLog: Array.isArray(tripSummaryModal.telemetryLog) ? tripSummaryModal.telemetryLog : [],
      telemetryEvents: Array.isArray(tripSummaryModal.telemetryEvents) ? tripSummaryModal.telemetryEvents : [],
      odometerAfterKm: nextOdo
    };

    const newExp = {
      id: `exp_trip_${Date.now()}`,
      date: today,
      category: 'trip',
      amount: tripSummaryModal.actualCost,
      odometerKm: nextOdo,
      liters: tripSummaryModal.fuelLiters || 0,
      note: `Navigasyon: ${tripSummaryModal.from} → ${tripSummaryModal.to} (${tripSummaryModal.drivenKm} km${
        tripSummaryModal.avgLPer100 ? ` · ${tripSummaryModal.avgLPer100} L/100` : ''
      })`
    };

    handleUpdateActiveVehicle({
      odometerKm: nextOdo,
      tripLogs: [newTripRecord, ...(activeVehicle.tripLogs || [])].slice(0, 200),
      expenses: [newExp, ...(activeVehicle.expenses || [])]
    });
    setTripSummaryModal(null);

    if (openLogbookAfter) {
      setGarageInitialSubMode('trips');
      setActiveTab('garage');
      setSidebarOpen(true);
      showToast('ok', `Yolculuk kaydedildi ve Sürüş Defteri açıldı!`);
    } else {
      showToast(
        'ok',
        `Yolculuk (${tripSummaryModal.actualCost} ₺ · ${tripSummaryModal.drivenKm} km) Aracım → Sürüş Defteri'ne kaydedildi!`,
        {
          label: 'Defteri Aç',
          onClick: () => {
            setGarageInitialSubMode('trips');
            setActiveTab('garage');
            setSidebarOpen(true);
          }
        }
      );
    }
  };

  // KAYITLI ROTA İŞLEMLERİ
  const handleSaveRoute = (newRoute) => {
    setSavedRoutes((prev) => (prev.length >= MAX_SAVED_ROUTES ? prev : [newRoute, ...prev]));
    showToast('ok', `"${newRoute.name}" güzergâhı kaydedildi.`);
  };

  const handleLoadSavedRoute = (rt) => {
    setFromPoint({ ...rt.from });
    setToPoint({ ...rt.to });
    if (rt.preferredMode) setSelectedModeId(rt.preferredMode);
    setIsOriginEmpty(false);
    setIsDestinationEmpty(false);
    setActiveTab('route');
    setRoutePanelStage('details');
    showToast('ok', `"${rt.name}" yüklendi.`);
  };

  const handleLoadSavedRouteReversed = (rt) => {
    setFromPoint({ ...rt.to });
    setToPoint({ ...rt.from });
    if (rt.preferredMode) setSelectedModeId(rt.preferredMode);
    setIsOriginEmpty(false);
    setIsDestinationEmpty(false);
    setActiveTab('route');
    setRoutePanelStage('details');
    showToast('ok', `"${rt.name}" dönüş yönünde yüklendi.`);
  };

  const handleUpdateSavedRoute = (id, patch) => {
    setSavedRoutes((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleDeleteSavedRoute = (id) => {
    setSavedRoutes((prev) => prev.filter((r) => r.id !== id));
  };

  // ADRESLERİM İŞLEMLERİ (EV / İŞ / FAVORİ ADRESLER ↔ HAZIR ROTALAR ENTEGRASYONU)
  const handleSaveAddress = (newAddr) => {
    setSavedAddresses((prev) => [...prev, newAddr]);
    showToast('ok', `"${newAddr.name}" adreslerinize kaydedildi.`);
  };

  const handleUpdateAddress = (id, patch) => {
    setSavedAddresses((prev) => {
      const next = prev.map((a) => (a.id === id ? { ...a, ...patch } : a));
      // Ev Adresim veya İş Adresim güncellenirse Hazır Rotalardaki "Ev → İş" rotasını da otomatik güncelle!
      if ((id === 'addr_home' || id === 'addr_work') && patch.point) {
        const homePt = id === 'addr_home' ? patch.point : next.find((a) => a.id === 'addr_home')?.point;
        const workPt = id === 'addr_work' ? patch.point : next.find((a) => a.id === 'addr_work')?.point;
        if (homePt && workPt) {
          setSavedRoutes((prevRoutes) =>
            prevRoutes.map((rt) =>
              rt.id === 'route_default_home_work' || rt.name === 'Ev → İş'
                ? { ...rt, from: { ...homePt }, to: { ...workPt } }
                : rt
            )
          );
        }
      }
      return next;
    });
    showToast('ok', 'Adres güncellendi (Hazır Rotalar ile senkronize edildi).');
  };

  const handleDeleteAddress = (id) => {
    if (id === 'addr_home' || id === 'addr_work') return;
    setSavedAddresses((prev) => prev.filter((a) => a.id !== id));
    showToast('info', 'Kayıtlı adres silindi.');
  };

  const handleToggleFavoriteAddress = (id) => {
    setSavedAddresses((prev) =>
      prev.map((a) => (a.id === id ? { ...a, isFavorite: !a.isFavorite } : a))
    );
  };

  const handleLaunchAddressPairRoute = (addrFrom, addrTo, label) => {
    if (!addrFrom?.point || !addrTo?.point) return;
    setFromPoint({ ...addrFrom.point });
    setToPoint({ ...addrTo.point });
    setIsOriginEmpty(false);
    setIsDestinationEmpty(false);
    setActiveTab('route');
    setRoutePanelStage('details');
    showToast('ok', `"${label || `${addrFrom.name} → ${addrTo.name}`}" rotası yüklendi.`);
  };

  const handleAddAddressPairToReadyRoutes = (addrFrom, addrTo) => {
    if (!addrFrom?.point || !addrTo?.point) return;
    if (savedRoutes.length >= MAX_SAVED_ROUTES) {
      showToast('warn', `En fazla ${MAX_SAVED_ROUTES} hazır rota kaydedebilirsiniz.`);
      return;
    }
    const cleanName = `${addrFrom.name.replace(' Adresim', '')} → ${addrTo.name.replace(' Adresim', '')}`;
    handleSaveRoute({
      id: `rt_fav_${Date.now()}`,
      name: cleanName,
      icon: addrTo.type === 'work' ? 'home_work' : addrTo.type || 'star',
      from: { ...addrFrom.point },
      to: { ...addrTo.point },
      preferredMode: activeOption?.id || 'car_highway',
      createdAt: new Date().toISOString()
    });
  };

  // GARAJ İŞLEMLERİ
  const handleAddVehicle = (veh) => {
    setVehicles((prev) => [veh, ...prev]);
    setActiveVehicleId(veh.id);
    if (['truck', 'bus', 'van', 'moto'].includes(veh.vehicleType)) {
      setSelectedModeId('car_highway');
    }
  };

  const handleSelectVehicle = (id) => {
    setActiveVehicleId(id);
    const chosen = vehicles.find((v) => v.id === id);
    if (chosen && ['truck', 'bus', 'van', 'moto'].includes(chosen.vehicleType)) {
      setSelectedModeId('car_highway');
    }
  };

  const handleUpdateActiveVehicle = (patch) => {
    setVehicles((prev) =>
      prev.map((v) => (v.id === activeVehicle.id ? { ...v, ...patch } : v))
    );
  };

  const handleUpdateVehicleById = (id, patch) => {
    setVehicles((prev) =>
      prev.map((v) => (v.id === id ? { ...v, ...patch } : v))
    );
    if (patch?.vehicleType && ['truck', 'bus', 'van', 'moto'].includes(patch.vehicleType) && id === activeVehicle.id) {
      setSelectedModeId('car_highway');
    }
  };

  const handleDeleteVehicle = (id) => {
    setVehicles((prev) => {
      const next = prev.filter((v) => v.id !== id);
      if (activeVehicleId === id && next[0]) setActiveVehicleId(next[0].id);
      return next;
    });
  };

  // TERMAL FİŞ METNİ
  const receiptText = useMemo(() => {
    if (!activeOption) return '';
    const lines = [
      '========================================',
      '        YOL PARASI NAVİGASYON FİŞİ      ',
      '========================================',
      `KALKIŞ : ${fromPoint.neighborhood}, ${fromPoint.district}, ${fromPoint.province}`,
      `VARIŞ  : ${toPoint.neighborhood}, ${toPoint.district}, ${toPoint.province}`,
      `GÜZERGÂH: ${selectedRouteAlt?.label || 'Otoyol'}`,
      `MESAFE : ${formatDistTr(calculationResult.totalRawKm * (isRoundTrip ? 2 : 1))} (${isRoundTrip ? 'Gidiş-Dönüş' : 'Tek Yön'})`,
      `ARAÇ   : ${activeVehicle.nickname} (${activeVehicle.engineName})`,
      ...(activeVehicle.cargoTons > 0 || activeVehicle.vehicleType !== 'car'
        ? [
            `YÜK    : ${activeVehicle.cargoTons} ton (+${calculationResult.cargoFuelExtraCost.toLocaleString('tr-TR')} ₺ ek yakıt)`,
            `LASTİK : ${calculationResult.ownership.tireCount} adet (${activeVehicle.tireSize}) · ~${calculationResult.routeTireCost.toLocaleString('tr-TR')} ₺`
          ]
        : []),
      `MOD    : ${activeOption.title}`,
      '----------------------------------------',
      ...activeOption.items.map((it) => `• ${it.label}: ${it.amount.toLocaleString('tr-TR')} ₺`),
      '----------------------------------------',
      `NAKİT TOPLAM : ${activeOption.totalCost.toLocaleString('tr-TR')} ₺`,
      ...(activeVehicle.cargoTons > 0
        ? [`TON BAŞI     : ${Math.round(activeOption.totalCost / activeVehicle.cargoTons).toLocaleString('tr-TR')} ₺/ton`]
        : []),
      `SÜRE         : ${formatDurationTr(activeOption.durationMin)}`,
      '========================================'
    ];
    return lines.join('\n');
  }, [activeOption, fromPoint, toPoint, selectedRouteAlt, calculationResult, isRoundTrip, activeVehicle]);

  const handleCopyReceipt = async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {
      // ignore
    }
  };

  const fromLabel = formatStreetPointLabel(fromPoint);
  const toLabel = formatStreetPointLabel(toPoint);
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${fromPoint.lat},${fromPoint.lng}&destination=${toPoint.lat},${toPoint.lng}&travelmode=driving`;

  const panelBg = darkMode
    ? 'bg-slate-900/95 border-slate-800 text-slate-100'
    : 'bg-white/95 border-slate-200 text-slate-900';

  const renderActiveVehicleIcon = () => {
    if (activeVehicle.vehicleType === 'truck') return <Truck className="w-4 h-4 text-orange-400 shrink-0" />;
    if (activeVehicle.vehicleType === 'bus') return <Bus className="w-4 h-4 text-sky-400 shrink-0" />;
    if (activeVehicle.vehicleType === 'ev') return <Zap className="w-4 h-4 text-emerald-400 shrink-0" />;
    if (activeVehicle.vehicleType === 'moto') return <Bike className="w-4 h-4 text-amber-400 shrink-0" />;
    if (activeVehicle.vehicleType === 'van') return <Truck className="w-4 h-4 text-teal-400 shrink-0" />;
    return <Car className="w-4 h-4 text-emerald-400 shrink-0" />;
  };

  // KADEMELİ MENÜ MODLARI: Kırmızı (Açılış: Sadece Üst Menü + Harita) -> Sarı (Rota Seçimi) -> Yeşil (Tam Rota/Maliyet)
  const isCompactHomeMode = activeTab === 'route' && routePanelStage === 'home';
  const isCompactSearchMode = activeTab === 'route' && routePanelStage === 'search';
  const isFullHeightPanel = !isCompactHomeMode && !isCompactSearchMode;

  return (
    <div className={`w-screen h-screen overflow-hidden relative font-sans ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
      {/* 1. TAM EKRAN GERÇEK HARİTA (iOS/Android/Masaüstü SIFIR SİYAH EKRAN) */}
      <NavMapCanvas
        fromPoint={fromPoint}
        toPoint={toPoint}
        hasActiveOrigin={!isOriginEmpty}
        hasActiveDestination={!isDestinationEmpty}
        itinerary={itinerary}
        hybridMapLegs={isAlternatifActive ? activeSmartAlternative?.mapLegs || null : null}
        alternativeRoutes={isAlternatifActive ? [] : routeAlternatives}
        selectedAltId={selectedAltId}
        onSelectAlternative={(altId) => {
          setSelectedAltId(altId);
          setSelectedModeId('car_highway');
        }}
        telemetry={telemetry}
        isNavigating={isNavigating}
        isFreeDrive={isFreeDrive}
        isReplayMode={isReplayMode}
        replayFrame={activeReplayFrame}
        gpsDrivenTrail={gpsDrivenTrail}
        showTrafficLayer={showTrafficLayer}
        tomtomTrafficKey={tomtomTrafficKey}
        onToggleTrafficLayer={() => setShowTrafficLayer((v) => !v)}
        trafficReport={routeTrafficReport}
        currentKm={currentKm}
        vehicleType={activeVehicle.vehicleType}
        activeModeId={
          isAlternatifActive ? activeSmartAlternative?.itinerary?.modeId || 'alt_transit' : activeOption?.id || 'car_highway'
        }
        darkMode={darkMode}
        mapStyle={mapStyle}
        onCycleMapStyle={() =>
          setMapStyle((s) => (s === 'street' ? 'dark' : s === 'dark' ? 'satellite' : 'street'))
        }
        pickMode={pickMode}
        droppedPin={droppedPin}
        onTapMapDropPin={handleTapMapDropPin}
        onClearDroppedPin={() => setDroppedPin(null)}
        onAssignDroppedPin={handleAssignDroppedPin}
        onToggleMapPinMode={() => {
          setDroppedPin(null);
          setPickMode((m) => (m === 'any' ? null : 'any'));
          setSidebarOpen(false);
        }}
        autoFollow={autoFollow}
        isRealGpsTracking={isRealGpsTracking}
        displayLiveCashTotal={effectiveLiveCashTotal}
        displayDrivenKm={effectiveDrivenKm}
        liveGpsPos={liveGpsPos}
        onCancelPickMode={() => {
          setPickMode(null);
          setDroppedPin(null);
        }}
        onPickCoordOnMap={handleMapPointUpdate}
        onDragEndpoint={handleMapPointUpdate}
        onToggleAutoFollow={() => setAutoFollow((v) => !v)}
        onLocateUser={handleLocateMeButton}
      />

      {/* BİLDİRİM TOAST */}
      {toastMsg && (
        <div
          className={`fixed ${isNavigating ? 'top-28' : 'top-20'} right-3 z-[1300] max-w-sm px-4 py-2.5 rounded-2xl border shadow-2xl text-xs font-bold flex items-center gap-2 backdrop-blur-md ${
            toastMsg.type === 'ok'
              ? 'bg-slate-950/95 border-emerald-500/50 text-emerald-300'
              : toastMsg.type === 'warn'
              ? 'bg-slate-950/95 border-amber-500/50 text-amber-300'
              : 'bg-slate-950/95 border-sky-500/50 text-sky-300'
          }`}
        >
          <span className="flex-1">{toastMsg.text}</span>
          {toastMsg.action && (
            <button
              type="button"
              onClick={toastMsg.action.onClick}
              className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-black shrink-0"
            >
              {toastMsg.action.label}
            </button>
          )}
          <button type="button" onClick={() => setToastMsg(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SOL PANEL KAPALIYKEN AÇMA DÜĞMESİ */}
      {!sidebarOpen && !isNavigating && (
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className={`fixed top-4 left-4 z-[900] px-3.5 py-2.5 rounded-2xl border shadow-xl font-extrabold text-xs flex items-center gap-2 backdrop-blur-md transition ${panelBg}`}
        >
          <Menu className="w-4 h-4 text-emerald-400" />
          <span>Yol Parası</span>
          <ChevronRight className="w-4 h-4 opacity-60" />
        </button>
      )}

      {/* 2. KADEMELİ YÜZEN ÜST/SOL NAVİGASYON PANELİ (Kırmızı Açılış -> Sarı Rota Seçimi -> Yeşil Tam Menü) */}
      {sidebarOpen && (
        <aside
          data-testid="main-nav-aside"
          data-stage={activeTab === 'route' ? routePanelStage : activeTab}
          className={`fixed top-3 left-3 w-[calc(100vw-24px)] sm:w-[412px] z-[900] rounded-3xl border shadow-2xl backdrop-blur-xl flex flex-col transition-all duration-200 ${
            isFullHeightPanel ? 'bottom-3 overflow-hidden' : 'overflow-visible'
          } ${panelBg}`}
        >
          {/* ÜST BAŞLIK */}
          <header
            className={`px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${
              darkMode ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Navigation className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-black tracking-tight leading-none truncate">
                  Yol Parası
                </h1>
                <p className="text-[10px] opacity-65 mt-0.5 truncate">
                  Canlı Navigasyon · Alternatif Aktarma &amp; Garaj
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="header-map-pick-btn"
                onClick={() => {
                  setDroppedPin(null);
                  setPickMode('any');
                  setSidebarOpen(false);
                }}
                title="Haritayı Göster & Haritadan Nokta Ekle (Hedef / Favori)"
                className={`p-2 rounded-xl border transition ${
                  darkMode
                    ? 'bg-violet-600/20 border-violet-400/45 hover:bg-violet-600/35 text-violet-300'
                    : 'bg-violet-50 border-violet-300 text-violet-700'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => syncLivePrices(true)}
                disabled={priceSyncState.loading}
                title="Canlı Tarifeleri Yenile"
                className={`p-2 rounded-xl border transition ${
                  darkMode ? 'bg-slate-950 border-slate-800 hover:border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${priceSyncState.loading ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                title={darkMode ? 'Açık Tema' : 'Koyu Tema'}
                className={`p-2 rounded-xl border transition ${
                  darkMode ? 'bg-slate-950 border-slate-800 hover:border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-700" />}
              </button>

              <button
                type="button"
                data-testid="free-drive-btn"
                onClick={startFreeDriveNavigation}
                title={`Serbest Navigasyon — Rota olmadan ${activeVehicle.nickname || activeVehicle.model} ile sürüş`}
                className="px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/60 text-white text-[11px] font-black flex items-center gap-1 shadow-sm transition shrink-0"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>Serbest</span>
              </button>
            </div>
          </header>

          {/* 6 SADE SEKME (HER ZAMAN ÜSTTE AÇIK): ROTA · ALTERNATİF · ROTALAR · GARAJIM · ADRESLER · TARİFE */}
          <nav
            data-testid="top-main-tabs"
            className={`grid grid-cols-6 gap-0.5 p-1.5 shrink-0 ${
              isCompactHomeMode
                ? 'rounded-b-3xl'
                : darkMode
                ? 'border-b border-slate-800 bg-slate-950/60'
                : 'border-b border-slate-200 bg-slate-100/80'
            }`}
          >
            {[
              { id: 'route', label: 'Rota', icon: Navigation },
              { id: 'alternatif', label: 'Alternatif', icon: Train },
              { id: 'saved', label: `Rota (${savedRoutes.length})`, icon: Bookmark },
              {
                id: 'garage',
                label: 'Garajım',
                badge: totalUrgentReminders > 0 ? totalUrgentReminders : null,
                icon: Car
              },
              { id: 'addresses', label: 'Adresler', icon: MapPin },
              { id: 'prices', label: 'Tarife', icon: Tag }
            ].map((t) => {
              const Icon = t.icon;
              const isRouteHomeChip = t.id === 'route' && isCompactHomeMode;
              const active = activeTab === t.id && !isCompactHomeMode;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`nav-tab-${t.id}`}
                  onClick={() => {
                    if (t.id === 'route') {
                      if (activeTab !== 'route') {
                        setActiveTab('route');
                        if (routePanelStage === 'home') {
                          setFavPickTarget(isOriginEmpty ? 'from' : 'to');
                          setRoutePanelStage('search');
                        }
                      } else if (routePanelStage === 'home') {
                        setFavPickTarget(isOriginEmpty ? 'from' : 'to');
                        setRoutePanelStage('search');
                      } else if (routePanelStage === 'search') {
                        if (!isOriginEmpty && !isDestinationEmpty) {
                          setRoutePanelStage('details');
                        } else {
                          setRoutePanelStage('home');
                        }
                      } else {
                        setRoutePanelStage('home');
                      }
                      return;
                    }
                    if (activeTab === t.id) {
                      setActiveTab('route');
                      setRoutePanelStage('home');
                    } else {
                      setActiveTab(t.id);
                    }
                  }}
                  className={`py-2 px-0.5 rounded-xl text-[9.5px] font-extrabold flex flex-col items-center justify-center gap-0.5 relative transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : isRouteHomeChip
                      ? 'bg-emerald-600/20 border border-emerald-400/60 text-emerald-300 hover:bg-emerald-600 hover:text-white'
                      : darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{t.label}</span>
                  {t.badge && (
                    <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-amber-500 text-slate-950 text-[9px] font-black flex items-center justify-center">
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* PANEL İÇERİĞİ (Açılışta Sadece Harita + Üst Menü görünür; Rota'ya basınca kademeli Sarı -> Yeşil açılır!) */}
          {!isCompactHomeMode && (
            <div
              className={
                isFullHeightPanel
                  ? 'flex-1 overflow-y-auto p-3.5 space-y-3.5'
                  : 'p-3.5 space-y-2.5 overflow-visible'
              }
            >
              {/* SEKME 1: ROTA — AŞAMA 1 (SARI: BOŞ NEREDEN / BOŞ HEDEF + FAVORİLER & KAYITLI ROTALAR) → AŞAMA 2 (YEŞİL: TÜM ROTA, TRAFİK & MALİYET) */}
              {activeTab === 'route' && (
                <>
                  <div data-testid="route-stage-yellow" className="space-y-2 relative">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <PlaceInput
                          key="place-from"
                          side="from"
                          point={fromPoint}
                          valueLabel={isOriginEmpty ? '' : fromLabel}
                          placeholder="Nereden? (Yazın, GPS, haritadan veya favoriden seçin...)"
                          darkMode={darkMode}
                          isPickActive={pickMode === 'from'}
                          onClear={() => setIsOriginEmpty(true)}
                          onSelectPlace={(loc) => {
                            setFromPoint(loc);
                            setIsOriginEmpty(false);
                            if (!isDestinationEmpty) {
                              setRoutePanelStage('details');
                            } else {
                              setFavPickTarget('to');
                            }
                          }}
                          onRequestMapPick={(s) => {
                            setPickMode((prev) => {
                              const next = prev === s ? null : s;
                              if (next && typeof window !== 'undefined' && window.innerWidth < 640) {
                                setSidebarOpen(false);
                              }
                              return next;
                            });
                          }}
                          onGpsDetected={(_s, res) => {
                            setIsOriginEmpty(false);
                            if (!isDestinationEmpty) {
                              setRoutePanelStage('details');
                            } else {
                              setFavPickTarget('to');
                            }
                            showToast(
                              'ok',
                              `Kalkış (${res.source === 'gps' ? 'GPS' : 'IP'}): ${formatStreetPointLabel(res.location)}`
                            );
                          }}
                          onGpsFallbackNeeded={(_s, reason) => {
                            setPickMode('from');
                            if (typeof window !== 'undefined' && window.innerWidth < 640) setSidebarOpen(false);
                            showToast('warn', `${reason} Haritaya dokunarak kalkış sokağını seçebilirsiniz.`);
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        data-testid="origin-fav-toggle-btn"
                        onClick={() => setFavPickTarget((t) => (t === 'from' ? 'to' : 'from'))}
                        title="Başlangıç (A) noktasını alttaki favori adreslerden seç"
                        className={`p-2.5 rounded-xl border transition shrink-0 ${
                          favPickTarget === 'from'
                            ? 'bg-emerald-600 border-emerald-400 text-white shadow'
                            : darkMode
                            ? 'bg-slate-950 border-slate-800 hover:border-amber-500/60 text-amber-400'
                            : 'bg-slate-50 border-slate-200 hover:border-amber-400 text-amber-600'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${favPickTarget === 'from' ? 'fill-white' : 'fill-amber-400/30'}`} />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <PlaceInput
                          key="place-to"
                          side="to"
                          point={toPoint}
                          valueLabel={isDestinationEmpty ? '' : toLabel}
                          placeholder="Nereye? (Yazın, haritadan veya alttaki favorilerden seçin...)"
                          darkMode={darkMode}
                          isPickActive={pickMode === 'to'}
                          onClear={() => setIsDestinationEmpty(true)}
                          onSelectPlace={(loc) => {
                            setToPoint(loc);
                            setIsDestinationEmpty(false);
                            if (!isOriginEmpty) {
                              setRoutePanelStage('details');
                            } else {
                              setFavPickTarget('from');
                              showToast('info', 'Hedef (B) seçildi — şimdi başlangıç (Nereden) noktasını seçin.');
                            }
                          }}
                          onRequestMapPick={(s) => {
                            setPickMode((prev) => {
                              const next = prev === s ? null : s;
                              if (next && typeof window !== 'undefined' && window.innerWidth < 640) {
                                setSidebarOpen(false);
                              }
                              return next;
                            });
                          }}
                          onGpsDetected={(_s, res) => {
                            setIsDestinationEmpty(false);
                            if (!isOriginEmpty) {
                              setRoutePanelStage('details');
                            } else {
                              setFavPickTarget('from');
                            }
                            showToast(
                              'ok',
                              `Varış (${res.source === 'gps' ? 'GPS' : 'IP'}): ${formatStreetPointLabel(res.location)}`
                            );
                          }}
                          onGpsFallbackNeeded={(_s, reason) => {
                            setPickMode('to');
                            if (typeof window !== 'undefined' && window.innerWidth < 640) setSidebarOpen(false);
                            showToast('warn', `${reason} Haritaya dokunarak varış sokağını seçebilirsiniz.`);
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSwapEndpoints}
                        title="Kalkış ve Varışı Yer Değiştir"
                        className={`p-2.5 rounded-xl border transition shrink-0 ${
                          darkMode
                            ? 'bg-slate-950 border-slate-800 hover:border-slate-600 text-slate-300'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-700'
                        }`}
                      >
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* KAYITLI ROTALAR & FAVORİ ADRESLER (ROTA'YA BASINCA HEMEN GELİR — BAŞLANGIÇ VEYA HEDEF SEÇİMİ) */}
                  <div data-testid="route-favorites-bar" className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold opacity-70 truncate">
                        {routePanelStage === 'details' ? 'Rota & Maliyet Seçenekleri' : 'Favoriler & Hazır Rotalar'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {routePanelStage === 'details' && (
                          <button
                            type="button"
                            onClick={() => setRoutePanelStage('search')}
                            className={`px-2 py-0.5 rounded-lg border font-extrabold transition ${
                              darkMode
                                ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                                : 'bg-slate-100 border-slate-200 text-slate-700'
                            }`}
                          >
                            Sadece Adres
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid="route-back-home-btn"
                          onClick={() => setRoutePanelStage('home')}
                          className={`px-2 py-0.5 rounded-lg border font-extrabold transition ${
                            darkMode
                              ? 'bg-slate-950 border-slate-800 text-emerald-400 hover:border-emerald-500'
                              : 'bg-slate-100 border-slate-200 text-emerald-700'
                          }`}
                        >
                          Harita
                        </button>
                      </div>
                    </div>

                    {/* 1. Satır: Hazır Kayıtlı Rotalar (Ev → İş, Kadıköy → Beşiktaş vb.) */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {savedRoutes.slice(0, 6).map((rt) => (
                        <button
                          key={rt.id}
                          type="button"
                          onClick={() => handleLoadSavedRoute(rt)}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition ${
                            darkMode
                              ? 'bg-slate-950/90 border-slate-800 hover:border-emerald-500/60 text-slate-200'
                              : 'bg-slate-50 border-slate-200 hover:border-emerald-500 text-slate-800'
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-lg flex items-center justify-center ${getRouteIconBadgeClass(rt.icon)}`}>
                            <RouteIconGlyph iconId={rt.icon} className="w-3 h-3" />
                          </span>
                          <span className="max-w-[100px] truncate">{rt.name}</span>
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => setActiveTab('saved')}
                        className={`px-2.5 py-1.5 rounded-xl border border-dashed text-[11px] font-bold flex items-center gap-1 shrink-0 transition ${
                          darkMode
                            ? 'border-slate-700 text-emerald-400 hover:border-emerald-500'
                            : 'border-slate-300 text-emerald-700 hover:border-emerald-500'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" /> Kaydet ({savedRoutes.length}/10)
                      </button>
                    </div>

                    {/* 2. Satır: Favori Adresler — Tek Tıkla Başlangıç (A) veya Hedef (B) Seçimi! */}
                    {savedAddresses.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5 text-[10px]">
                          <span className="font-bold opacity-70 flex items-center gap-1">
                            <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                            Favori Adresten Seç:
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              data-testid="fav-target-from"
                              onClick={() => setFavPickTarget('from')}
                              className={`px-2 py-0.5 rounded-lg border text-[10px] font-black transition ${
                                favPickTarget === 'from'
                                  ? 'bg-emerald-600 border-emerald-400 text-white'
                                  : darkMode
                                  ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                                  : 'bg-slate-100 border-slate-200 text-slate-600'
                              }`}
                            >
                              Başlangıç (A)
                            </button>
                            <button
                              type="button"
                              data-testid="fav-target-to"
                              onClick={() => setFavPickTarget('to')}
                              className={`px-2 py-0.5 rounded-lg border text-[10px] font-black transition ${
                                favPickTarget === 'to'
                                  ? 'bg-rose-600 border-rose-400 text-white'
                                  : darkMode
                                  ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                                  : 'bg-slate-100 border-slate-200 text-slate-600'
                              }`}
                            >
                              Hedef (B)
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          {savedAddresses.map((addr) => (
                            <button
                              key={`quick_addr_${addr.id}`}
                              type="button"
                              data-testid={`fav-addr-chip-${addr.id}`}
                              onClick={() => {
                                if (!addr?.point) return;
                                if (favPickTarget === 'from') {
                                  setFromPoint({ ...addr.point });
                                  setIsOriginEmpty(false);
                                  setFavPickTarget('to');
                                  if (!isDestinationEmpty) {
                                    setRoutePanelStage('details');
                                  }
                                  showToast('ok', `Başlangıç (A) favoriden seçildi: ${addr.name}`);
                                } else {
                                  setToPoint({ ...addr.point });
                                  setIsDestinationEmpty(false);
                                  if (!isOriginEmpty) {
                                    setRoutePanelStage('details');
                                    showToast('ok', `Hedef (B) favoriden seçildi: ${addr.name}`);
                                  } else {
                                    setFavPickTarget('from');
                                    showToast('info', `Hedef (B) seçildi: ${addr.name} — şimdi başlangıç (A) seçin.`);
                                  }
                                }
                              }}
                              title={
                                favPickTarget === 'from'
                                  ? `Başlangıç (A) yap: ${addr.name}`
                                  : `Hedef (B) yap: ${addr.name}`
                              }
                              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition ${
                                favPickTarget === 'from'
                                  ? darkMode
                                    ? 'bg-emerald-950/35 border-emerald-500/40 hover:border-emerald-400 text-emerald-200'
                                    : 'bg-emerald-50 border-emerald-200 hover:border-emerald-400 text-emerald-900'
                                  : darkMode
                                  ? 'bg-amber-950/30 border-amber-500/35 hover:border-amber-400 text-amber-200'
                                  : 'bg-amber-50 border-amber-200 hover:border-amber-400 text-amber-900'
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  favPickTarget === 'from' ? 'bg-emerald-400' : 'bg-rose-400'
                                }`}
                              />
                              <span className="max-w-[115px] truncate">{addr.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* AŞAMA 1 (SARI) ALT ÇUBUĞU: YEŞİL DETAYLARA İLERLE (Başlangıç ve Hedef seçilince aktif!) */}
                  {routePanelStage === 'search' && (
                    <div data-testid="route-search-actions" className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        data-testid="route-stage-continue-btn"
                        disabled={isOriginEmpty || isDestinationEmpty}
                        onClick={() => setRoutePanelStage('details')}
                        className={`w-full py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition ${
                          isOriginEmpty || isDestinationEmpty
                            ? darkMode
                              ? 'bg-slate-800/80 text-slate-400 border border-slate-700 cursor-not-allowed'
                              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        <Route className="w-3.5 h-3.5" />
                        <span>
                          {isOriginEmpty && isDestinationEmpty
                            ? 'Başlangıç ve hedef seçin veya hazır rota seçin'
                            : isOriginEmpty
                            ? 'Başlangıç (Nereden) noktasını seçin'
                            : isDestinationEmpty
                            ? 'Hedef (Nereye) noktasını seçin'
                            : `Rotayı Gör & İlerle (${formatDistTr(calculationResult.totalRawKm)})`}
                        </span>
                        {!isOriginEmpty && !isDestinationEmpty && <ChevronRight className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  )}

                  {/* AŞAMA 2 (YEŞİL): TÜM ROTA ALTERNATİFLERİ, TRAFİK, ARAÇ, MODLAR & CANLI NAVİGASYON */}
                  {routePanelStage === 'details' && (
                    <div data-testid="route-stage-green" className="space-y-3.5">

                {/* AKTİF ARAÇ SEÇİCİ ŞERİT */}
                <div
                  className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                    darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {renderActiveVehicleIcon()}
                    <select
                      value={activeVehicle.id}
                      onChange={(e) => handleSelectVehicle(e.target.value)}
                      aria-label="Aktif Araç"
                      className={`flex-1 min-w-0 text-xs font-extrabold bg-transparent outline-none truncate ${
                        darkMode ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id} className="bg-slate-900 text-white">
                          {v.nickname}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('garage')}
                    className="px-2 py-1 rounded-lg bg-emerald-600/15 text-emerald-400 text-[10px] font-black shrink-0 hover:bg-emerald-600 hover:text-white transition"
                  >
                    Garaj / Bakım
                  </button>
                </div>

                {/* ALTERNATİF YOLLAR: ÜCRETLİ OTOYOL vs ÜCRETSİZ DEVLET YOLU */}
                {alternativeCostCards.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-65 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Route className="w-3 h-3 text-emerald-400" /> Karayolu Alternatifleri (Ücretli / Ücretsiz)
                      </span>
                      {routesLoading && <span className="text-emerald-400">Güncelleniyor...</span>}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {alternativeCostCards.map((alt) => {
                        const isSel = alt.id === selectedAltId && selectedModeId === 'car_highway';
                        const fastestCost = alternativeCostCards[0]?.totalCost || alt.totalCost;
                        const savings = fastestCost - alt.totalCost;
                        return (
                          <button
                            key={alt.id}
                            type="button"
                            onClick={() => {
                              setSelectedAltId(alt.id);
                              setSelectedModeId('car_highway');
                            }}
                            className={`p-2.5 rounded-2xl border text-left transition flex items-center justify-between gap-2 ${
                              isSel
                                ? alt.effectivelyTollFree
                                  ? 'bg-sky-500/15 border-sky-500 text-white'
                                  : 'bg-emerald-500/15 border-emerald-500 text-white'
                                : darkMode
                                ? 'bg-slate-950/75 border-slate-800 hover:border-slate-600 text-slate-300'
                                : 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black truncate">{alt.label}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 ${
                                    alt.effectivelyTollFree
                                      ? 'bg-sky-500/20 text-sky-300'
                                      : 'bg-amber-500/20 text-amber-300'
                                  }`}
                                >
                                  {alt.effectivelyTollFree ? '0 ₺ Gişe' : `${alt.tollAmt.toLocaleString('tr-TR')} ₺ Gişe`}
                                </span>
                              </div>
                              <div className="text-[10px] opacity-70 mt-0.5 flex items-center gap-2">
                                <span>{formatDistTr(alt.distanceKm * (isRoundTrip ? 2 : 1))}</span>
                                <span>•</span>
                                <span>{formatDurationTr(alt.durationMin * (isRoundTrip ? 2 : 1))}</span>
                                {savings > 50 && (
                                  <span className="text-emerald-400 font-black">
                                    {savings.toLocaleString('tr-TR')} ₺ tasarruf!
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-black tabular-nums text-emerald-400">
                                {alt.totalCost.toLocaleString('tr-TR')} ₺
                              </div>
                              <div className="text-[9px] opacity-65">Tahmini</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* CANLI TRAFİK DURUMU (MAVİ/YEŞİL/SARI/KIRMIZI + BEKLEME) & ŞEHİR İÇİ / DIŞI TÜKETİM ÖZETİ */}
                {routeTrafficReport && routeTrafficReport.segments.length > 0 && (
                  <div
                    data-testid="route-traffic-summary"
                    className={`p-2.5 rounded-2xl border space-y-1.5 ${
                      darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-black flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            routeTrafficReport.overallTone === 'red'
                              ? 'bg-red-500 animate-pulse'
                              : routeTrafficReport.overallTone === 'yellow'
                              ? 'bg-yellow-400'
                              : routeTrafficReport.overallTone === 'blue'
                              ? 'bg-sky-400'
                              : 'bg-emerald-400'
                          }`}
                        />
                        <span>Trafik: {routeTrafficReport.summaryLabel}</span>
                        {routeTrafficReport.totalWaitMin > 0 && (
                          <span className="opacity-70 font-bold">
                            · ~{routeTrafficReport.totalWaitMin} dk bekleme
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowTrafficLayer((v) => !v)}
                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-black border transition ${
                          showTrafficLayer
                            ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                            : darkMode
                            ? 'bg-slate-900 border-slate-700 text-slate-400'
                            : 'bg-white border-slate-300 text-slate-600'
                        }`}
                      >
                        {showTrafficLayer ? 'Haritada Açık' : 'Haritada Kapalı'}
                      </button>
                    </div>

                    {/* Mavi / Yeşil / Sarı / Kırmızı Segmentli Trafik Şeridi */}
                    <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-slate-800">
                      {routeTrafficReport.segments.map((seg) => (
                        <div
                          key={seg.id}
                          style={{
                            width: `${Math.max(3, seg.endPct - seg.startPct)}%`,
                            backgroundColor: seg.color
                          }}
                          title={`${seg.roadName}: ${seg.label}${seg.delayMin > 0 ? ` (+${seg.delayMin} dk)` : ''}`}
                          className="h-full"
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[9px] opacity-75 flex-wrap">
                      <span className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-400" /> Açık
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Akıcı
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" /> Yoğun
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> Sıkışık
                        </span>
                      </span>
                      <span className="font-bold tabular-nums">
                        Ş.İçi: <b>{calculationResult.effCityCons}</b> · Ş.Dışı:{' '}
                        <b>{calculationResult.effHwyCons}</b> {calculationResult.unitSymbol}/100km
                      </span>
                    </div>
                  </div>
                )}

                {/* HIZLI AYARLAR */}
                <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setIsRoundTrip((v) => !v)}
                    className={`py-1.5 px-2 rounded-xl border font-extrabold transition ${
                      isRoundTrip
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : darkMode
                        ? 'bg-slate-950 border-slate-800 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {isRoundTrip ? 'Gidiş-Dönüş' : 'Tek Yön'}
                  </button>

                  <select
                    value={trafficLevel}
                    onChange={(e) => setTrafficLevel(e.target.value)}
                    aria-label="Trafik"
                    className={`py-1.5 px-1.5 rounded-xl border font-bold text-center outline-none ${
                      darkMode ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <option value="fluent">Akıcı</option>
                    <option value="normal">Normal</option>
                    <option value="heavy">Yoğun</option>
                  </select>

                  <select
                    value={parkingHours}
                    onChange={(e) => setParkingHours(Number(e.target.value))}
                    aria-label="Otopark Süresi"
                    className={`py-1.5 px-1.5 rounded-xl border font-bold text-center outline-none ${
                      darkMode ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <option value={0}>Park: 0 sa</option>
                    <option value={1}>Park: 1 sa</option>
                    <option value={2}>Park: 2 sa</option>
                    <option value={4}>Park: 4 sa</option>
                    <option value={8}>Park: 8 sa</option>
                    <option value={24}>Park: 24 sa</option>
                  </select>

                  <select
                    value={passengers}
                    onChange={(e) => setPassengers(Number(e.target.value))}
                    aria-label="Yolcu Sayısı"
                    className={`py-1.5 px-1.5 rounded-xl border font-bold text-center outline-none ${
                      darkMode ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n} Kişi</option>
                    ))}
                  </select>
                </div>

                {/* DİĞER ULAŞIM MODLARI (FERİBOT, OTOBÜS, TREN, UÇAK, TAKSİ) */}
                <div className="grid grid-cols-2 gap-1.5">
                  {calculationResult.options.map((opt) => {
                    const active = activeOption?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedModeId(opt.id)}
                        className={`p-2 rounded-2xl border text-left transition ${
                          active
                            ? 'bg-emerald-600/15 border-emerald-500 text-white'
                            : darkMode
                            ? 'bg-slate-950/75 border-slate-800 hover:border-slate-700 text-slate-300'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-extrabold truncate">{opt.shortLabel}</span>
                          <span className="text-[10px] opacity-65 shrink-0">{formatDurationTr(opt.durationMin)}</span>
                        </div>
                        <div className={`text-sm font-black tabular-nums mt-0.5 ${active ? 'text-emerald-400' : ''}`}>
                          {opt.totalCost.toLocaleString('tr-TR')} ₺
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* YOLCULUK ÖNCESİ TAHMİN & CANLI NAVİGASYON BAŞLATMA KARTI */}
                {activeOption && (
                  <div
                    className={`p-4 rounded-2xl border space-y-3 ${
                      darkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                          Yolculuk Öncesi Tahmini Maliyet
                        </div>
                        <div className="text-2xl font-black tabular-nums mt-0.5">
                          {activeOption.totalCost.toLocaleString('tr-TR')} ₺
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-black tabular-nums">
                          {formatDistTr(calculationResult.totalRawKm * (isRoundTrip ? 2 : 1))}
                        </div>
                        <div className="text-[11px] opacity-65 flex items-center justify-end gap-1">
                          <Clock className="w-3 h-3" /> {formatDurationTr(activeOption.durationMin)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      {activeOption.id === 'car_highway' && (
                        <>
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center gap-1">
                            <Fuel className="w-3 h-3" /> Yakıt {calculationResult.fuelCost.toLocaleString('tr-TR')} ₺
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-400">
                            Gişe {calculationResult.totalTollCost.toLocaleString('tr-TR')} ₺
                          </span>
                          <span
                            data-testid="route-wear-breakdown-badge"
                            className="px-2 py-0.5 rounded-lg bg-sky-500/10 text-sky-400"
                            title={`Garajım (${calculationResult.ownership.totalPerKm.toFixed(2)} ₺/km) · Yıpranma Dahil Toplam: ${activeOption.generalizedCost.toLocaleString('tr-TR')} ₺`}
                          >
                            Lastik {calculationResult.routeTireCost.toLocaleString('tr-TR')} ₺ · Bakım {calculationResult.routeMaintCost.toLocaleString('tr-TR')} ₺ · Eskime {calculationResult.routeDepCost.toLocaleString('tr-TR')} ₺
                          </span>
                          {activeOption.ownershipCost > 0 && (
                            <span className="px-2 py-0.5 rounded-lg bg-violet-500/15 text-violet-300">
                              Yıpranma Dahil: {activeOption.generalizedCost.toLocaleString('tr-TR')} ₺
                            </span>
                          )}
                          {activeVehicle.cargoTons > 0 && (
                            <span className="px-2 py-0.5 rounded-lg bg-orange-500/15 text-orange-400 flex items-center gap-1">
                              <Weight className="w-3 h-3" /> {activeVehicle.cargoTons}t · {Math.round(activeOption.totalCost / activeVehicle.cargoTons).toLocaleString('tr-TR')} ₺/ton
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => startNavigation('standard')}
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg transition"
                    >
                      <Navigation className="w-4 h-4" />
                      Canlı Navigasyonu Başlat (Gerçekleşen Maliyet)
                    </button>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowAnimModal(true)}
                        className="py-2 rounded-xl bg-orange-600/15 hover:bg-orange-600 text-orange-400 hover:text-white border border-orange-500/30 text-[10px] font-extrabold flex items-center justify-center gap-1 transition"
                      >
                        <Film className="w-3.5 h-3.5" /> GIF
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowReceiptModal(true)}
                        className={`py-2 rounded-xl border text-[10px] font-extrabold flex items-center justify-center gap-1 transition ${
                          darkMode
                            ? 'bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-200'
                            : 'bg-white border-slate-300 text-slate-800'
                        }`}
                      >
                        <Receipt className="w-3.5 h-3.5" /> Fiş
                      </button>

                      <a
                        href={googleMapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`py-2 rounded-xl border text-[10px] font-extrabold flex items-center justify-center gap-1 transition ${
                          darkMode
                            ? 'bg-slate-900 border-slate-700 hover:border-sky-500 text-sky-400'
                            : 'bg-white border-slate-300 text-sky-700'
                        }`}
                      >
                        <ExternalLink className="w-3 h-3" /> G.Maps
                      </a>
                    </div>
                  </div>
                )}

                {/* HIZLI ALTERNATİF ULAŞIM & AKTARMA GEÇİŞ KARTI */}
                <button
                  type="button"
                  onClick={() => setActiveTab('alternatif')}
                  className={`w-full p-3 rounded-2xl border text-left transition flex items-center justify-between gap-2 ${
                    darkMode
                      ? 'bg-cyan-950/30 border-cyan-500/35 hover:border-cyan-400'
                      : 'bg-cyan-50 border-cyan-200 hover:border-cyan-400'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-cyan-400 flex items-center gap-1.5">
                      <Train className="w-3.5 h-3.5" /> Alternatif Yolculuklar (Adım Adım Saatli)
                    </div>
                    <div className="text-[10px] opacity-75 truncate mt-0.5">
                      {smartAlternativesPlan.cheapestAlternative?.title || 'Otobüs + Metro + Minibüs + Vapur'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-black text-emerald-400 tabular-nums">
                      {(smartAlternativesPlan.cheapestAlternative?.totalCost || 0).toLocaleString('tr-TR')} ₺
                    </div>
                    <div className="text-[9px] opacity-70">
                      {smartAlternativesPlan.cheapestAlternative?.departClock} →{' '}
                      {smartAlternativesPlan.cheapestAlternative?.arriveClock}
                    </div>
                  </div>
                </button>

                {/* HIZLI ROTA ANİMASYONU ÖNİZLEME */}
                <RouteAnimationStudio
                  compact={true}
                  itinerary={itinerary}
                  fromCity={fromPoint.province}
                  toCity={toPoint.province}
                  fromDistrict={fromPoint.district}
                  toDistrict={toPoint.district}
                  vehicleType={activeVehicle.vehicleType}
                  darkMode={darkMode}
                  onOpenFullStudio={() => setShowAnimModal(true)}
                />
                    </div>
                  )}
                </>
              )}

            {/* SEKME 2: DÜŞÜNEN, ADIM ADIM SAATLİ ALTERNATİF ULAŞIM PLANLAYICISI */}
            {activeTab === 'alternatif' && (
              <AlternativeRoutesPanel
                darkMode={darkMode}
                fromPoint={fromPoint}
                toPoint={toPoint}
                plan={smartAlternativesPlan}
                selectedAltId={selectedSmartAltId}
                onSelectAltId={(id) => setSelectedSmartAltId(id)}
                departureTime={departureTime}
                onChangeDepartureTime={(t) => setDepartureTime(t)}
                cardType={transitCardType}
                onChangeCardType={(ct) => setTransitCardType(ct)}
                parkRideParkType={parkRideParkType}
                onChangeParkRideParkType={(pt) => setParkRideParkType(pt)}
                parkRideLastMile={parkRideLastMile}
                onChangeParkRideLastMile={(lm) => setParkRideLastMile(lm)}
                nearbyLoading={nearbyStopsLoading}
                onStartAlternativeNav={(alt) => {
                  if (alt?.id) setSelectedSmartAltId(alt.id);
                  startNavigation('alternatif');
                }}
                onSaveAlternativeRoute={(alt) => {
                  const routeTitle = `${alt?.badge || 'Alternatif'}: ${fromPoint.district} → ${toPoint.district}`;
                  handleSaveRoute({
                    id: `rt_alt_${Date.now()}`,
                    name: routeTitle,
                    icon: 'home_work',
                    from: { ...fromPoint },
                    to: { ...toPoint },
                    preferredMode: 'public_transit',
                    createdAt: new Date().toISOString()
                  });
                }}
              />
            )}

            {/* SEKME 3: KAYITLI 10 GÜZERGÂH */}
            {activeTab === 'saved' && (
              <SavedRoutesPanel
                routes={savedRoutes}
                savedAddresses={savedAddresses}
                fromPoint={fromPoint}
                toPoint={toPoint}
                activeModeId={activeOption?.id || 'car_highway'}
                darkMode={darkMode}
                onSaveRoute={handleSaveRoute}
                onLoadRoute={handleLoadSavedRoute}
                onLoadRouteReversed={handleLoadSavedRouteReversed}
                onUpdateRoute={handleUpdateSavedRoute}
                onDeleteRoute={handleDeleteSavedRoute}
              />
            )}

            {/* SEKME 4: GARAJIM + SÜRÜŞ DEFTERİ + DRIVVO (BAKIM, LASTİK ESKİME PAYI, TAKVİM, HATIRLATMA) */}
            {activeTab === 'garage' && (
              <GaragePanel
                vehicles={vehicles}
                activeVehicle={activeVehicle}
                calculationResult={calculationResult}
                darkMode={darkMode}
                initialSubMode={garageInitialSubMode}
                onClearInitialSubMode={() => setGarageInitialSubMode(null)}
                onSelectVehicle={handleSelectVehicle}
                onAddVehicle={handleAddVehicle}
                onUpdateActiveVehicle={handleUpdateActiveVehicle}
                onUpdateVehicle={handleUpdateVehicleById}
                onDeleteVehicle={handleDeleteVehicle}
                onReplayTrip={startTripReplay}
                onReloadTripRoute={async (trip) => {
                  if (trip?.fromPoint && trip?.toPoint) {
                    setFromPoint({ ...trip.fromPoint });
                    setToPoint({ ...trip.toPoint });
                    setIsOriginEmpty(false);
                    setIsDestinationEmpty(false);
                    setActiveTab('route');
                    setRoutePanelStage('details');
                    showToast('ok', 'Geçmiş yolculuk rotası tekrar yüklendi.');
                    return;
                  }
                  const logPts = Array.isArray(trip?.telemetryLog) ? trip.telemetryLog : [];
                  if (logPts.length >= 2) {
                    const pStart = logPts[0];
                    const pEnd = logPts[logPts.length - 1];
                    const [locA, locB] = await Promise.all([
                      reverseGeocodeAny(pStart.lat, pStart.lng),
                      reverseGeocodeAny(pEnd.lat, pEnd.lng)
                    ]);
                    setFromPoint({ ...locA, lat: pStart.lat, lng: pStart.lng });
                    setToPoint({ ...locB, lat: pEnd.lat, lng: pEnd.lng });
                    setIsOriginEmpty(false);
                    setIsDestinationEmpty(false);
                    setActiveTab('route');
                    setRoutePanelStage('details');
                    showToast('ok', 'Kayıtlı GPS sürüşünün başlangıç ve bitiş rotası yüklendi.');
                  }
                }}
              />
            )}

            {/* SEKME 5: ADRESLERİM (EV, İŞ, YENİ & FAVORİ ADRESLER ↔ HAZIR ROTALAR) */}
            {activeTab === 'addresses' && (
              <MyAddressesPanel
                addresses={savedAddresses}
                fromPoint={fromPoint}
                toPoint={toPoint}
                darkMode={darkMode}
                onSaveAddress={handleSaveAddress}
                onUpdateAddress={handleUpdateAddress}
                onDeleteAddress={handleDeleteAddress}
                onToggleFavorite={handleToggleFavoriteAddress}
                onUseAsOrigin={(addr) => {
                  setFromPoint({ ...addr.point });
                  setIsOriginEmpty(false);
                  setFavPickTarget('to');
                  setActiveTab('route');
                  setRoutePanelStage(isDestinationEmpty ? 'search' : 'details');
                  showToast('ok', `Kalkış: "${addr.name}" ayarlandı.`);
                }}
                onUseAsDestination={(addr) => {
                  setToPoint({ ...addr.point });
                  setIsDestinationEmpty(false);
                  setActiveTab('route');
                  if (!isOriginEmpty) {
                    setRoutePanelStage('details');
                    showToast('ok', `Varış: "${addr.name}" ayarlandı.`);
                  } else {
                    setFavPickTarget('from');
                    setRoutePanelStage('search');
                    showToast('info', `Varış: "${addr.name}" ayarlandı — şimdi başlangıç (Nereden) seçin.`);
                  }
                }}
                onLaunchPairRoute={handleLaunchAddressPairRoute}
                onAddPairToReadyRoutes={handleAddAddressPairToReadyRoutes}
              />
            )}

            {/* SEKME 5: CANLI TARİFELER + 5 BÜYÜK İL + ŞEHİR İÇİ METRO/OTOBÜS/VAPUR/MİNİBÜS HATLARI */}
            {activeTab === 'prices' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-black truncate">
                      5 Büyük İl Tarifeleri
                    </h2>
                    <p className="text-[11px] opacity-65">
                      İstanbul, Ankara, İzmir, Bursa, Antalya · Akaryakıt, KGM gişe &amp; hatlar
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => syncLivePrices(true, tariffCity)}
                    disabled={priceSyncState.loading}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 shadow-sm"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${priceSyncState.loading ? 'animate-spin' : ''}`}
                    />
                    {priceSyncState.loading ? 'Kontrol...' : 'Güncelle'}
                  </button>
                </div>

                {/* CANLI GÜNCELLEME / KONTROL DURUM ÇUBUĞU */}
                <div
                  className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-[10px] ${
                    darkMode
                      ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-200'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        priceSyncState.loading
                          ? 'bg-amber-400 animate-pulse'
                          : priceSyncState.allLive
                          ? 'bg-emerald-400'
                          : 'bg-cyan-400'
                      }`}
                    />
                    <span className="font-bold truncate">{priceSyncState.sourceName}</span>
                  </div>
                  <span className="font-mono font-bold opacity-80 shrink-0">
                    {new Date(priceSyncState.fetchedAt).toLocaleTimeString('tr-TR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>

                {/* GERÇEK CANLI TRAFİK AKIŞI KAYNAĞI (TomTom Canlı Trafik Katmanı vs Tahmini Model) */}
                <div
                  data-testid="live-traffic-source-card"
                  className={`p-3 rounded-2xl border space-y-2 text-[10px] ${
                    darkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sky-400 flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          tomtomTrafficKey ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                        }`}
                      />
                      Canlı Trafik Akışı:{' '}
                      {tomtomTrafficKey ? 'TomTom Gerçek Canlı Aktif' : 'Saatlik Tahmin + GPS Hızınız'}
                    </span>
                    <a
                      href="https://developer.tomtom.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[9.5px] font-bold text-cyan-400 hover:underline flex items-center gap-0.5 shrink-0"
                    >
                      Ücretsiz Key <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                  <p className="opacity-75 leading-relaxed">
                    Google Maps &amp; Yandex trafik verisini milyonlarca telefondan topladığı kapalı ağdan alır (ücretsiz açık API sunmaz). Gerçek canlı yol trafiği için{' '}
                    <b>TomTom</b> ücretsiz geliştirici anahtarı (günde 2.500 ücretsiz istek) girerseniz tüm Türkiye yolları haritada birebir canlı renklenir.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={tomtomKeyDraft}
                      onChange={(e) => setTomtomKeyDraft(e.target.value)}
                      placeholder="TomTom API Key yapıştır (opsiyonel)..."
                      className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-xl text-[11px] font-mono border outline-none ${
                        darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = tomtomKeyDraft.trim();
                        setTomtomTrafficKey(clean);
                        try {
                          if (clean) localStorage.setItem('yolparasi_tomtom_key', clean);
                          else localStorage.removeItem('yolparasi_tomtom_key');
                        } catch {
                          // ignore
                        }
                        showToast(
                          'ok',
                          clean
                            ? 'TomTom Gerçek Canlı Trafik katmanı haritada etkinleştirildi!'
                            : 'TomTom anahtarı temizlendi — saatlik tahmin + canlı GPS hızına dönüldü.'
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black shrink-0"
                    >
                      {tomtomKeyDraft.trim() ? 'Aktifleştir' : 'Temizle'}
                    </button>
                  </div>
                </div>

                {/* 5 BÜYÜK İL HIZLI SEÇİCİ SEKMELER */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ...TOP_5_CITIES,
                    ...(TOP_5_CITIES.includes(fromPoint.province) ? [] : [fromPoint.province])
                  ].map((city) => {
                    const isActive = tariffCity === city;
                    const isLiveCity = Boolean(liveCityTransit?.[city]?.live);
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => setTariffCity(city)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition flex items-center gap-1 ${
                          isActive
                            ? 'bg-cyan-600 text-white border-cyan-400 shadow-sm'
                            : darkMode
                            ? 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:border-cyan-500/50'
                            : 'bg-white border-slate-300 text-slate-700 hover:border-cyan-500'
                        }`}
                      >
                        <span>{city}</span>
                        {isLiveCity && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive ? 'bg-emerald-300' : 'bg-emerald-400'
                            }`}
                            title="Resmi kaynaktan canlı kontrol edildi"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* 5 BÜYÜK İL KARŞILAŞTIRMALI TARİFE TABLOSU */}
                <div
                  className={`p-3 rounded-2xl border space-y-2 ${
                    darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-emerald-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" /> 5 Büyük İl Karşılaştırmalı Tarifeler
                    </span>
                    <span className="text-[9px] opacity-65 font-bold">Satıra tıkla → Detay</span>
                  </div>
                  <div className="overflow-x-auto -mx-1 px-1">
                    <table className="w-full text-[10px] border-collapse">
                      <thead>
                        <tr
                          className={`border-b text-left opacity-70 ${
                            darkMode ? 'border-slate-800' : 'border-slate-200'
                          }`}
                        >
                          <th className="py-1 pr-1.5 font-extrabold">İl / Kart</th>
                          <th className="py-1 px-1 font-extrabold text-right">Tam / Öğr.</th>
                          <th className="py-1 px-1 font-extrabold text-right">Aktarma</th>
                          <th className="py-1 pl-1 font-extrabold text-right">Taksi (İB)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {top5SummaryRows.map((row) => {
                          const isSelected = tariffCity === row.city;
                          return (
                            <tr
                              key={row.city}
                              onClick={() => setTariffCity(row.city)}
                              className={`cursor-pointer border-b last:border-b-0 transition ${
                                darkMode ? 'border-slate-800/60' : 'border-slate-200/80'
                              } ${
                                isSelected
                                  ? darkMode
                                    ? 'bg-cyan-500/15'
                                    : 'bg-cyan-50'
                                  : darkMode
                                  ? 'hover:bg-slate-900/70'
                                  : 'hover:bg-slate-100'
                              }`}
                            >
                              <td className="py-1.5 pr-1.5">
                                <div className="font-black flex items-center gap-1">
                                  <span className={isSelected ? 'text-cyan-400' : ''}>
                                    {row.city}
                                  </span>
                                  <span
                                    className={`text-[8px] px-1 py-0.5 rounded font-extrabold ${
                                      row.isLive
                                        ? 'bg-emerald-500/20 text-emerald-400'
                                        : darkMode
                                        ? 'bg-slate-800 text-slate-400'
                                        : 'bg-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {row.isLive ? 'Canlı' : row.updatedLabel}
                                  </span>
                                </div>
                                <div className="text-[9px] opacity-60 truncate max-w-[115px]">
                                  {row.cardName} · Benzin {row.benzin.toFixed(1)}₺
                                </div>
                              </td>
                              <td className="py-1.5 px-1 text-right tabular-nums whitespace-nowrap">
                                <div className="font-black text-cyan-300">
                                  {Number(row.fullFare).toFixed(row.fullFare % 1 === 0 ? 0 : 2)} ₺
                                </div>
                                <div className="text-[9px] opacity-65">
                                  Öğr: {Number(row.studentFare).toFixed(row.studentFare % 1 === 0 ? 0 : 2)} ₺
                                </div>
                              </td>
                              <td className="py-1.5 px-1 text-right tabular-nums whitespace-nowrap">
                                {Number(row.transferFare) === 0 ? (
                                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 font-black text-[9px]">
                                    0 ₺ (90dk)
                                  </span>
                                ) : (
                                  <span className="font-bold">
                                    {Number(row.transferFare).toFixed(
                                      row.transferFare % 1 === 0 ? 0 : 2
                                    )}{' '}
                                    ₺
                                  </span>
                                )}
                              </td>
                              <td className="py-1.5 pl-1 text-right tabular-nums whitespace-nowrap">
                                <div className="font-black text-amber-400">{row.taxiMin} ₺</div>
                                <div className="text-[9px] opacity-65">Aç: {row.taxiBase}₺</div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* ŞEHİR İÇİ TOPLU TAŞIMA İNDİ-BİNDİ & AKTARMA TARİFELERİ (DÜZENLENEBİLİR) */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-cyan-400 flex items-center gap-1.5 min-w-0">
                      <Train className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {tariffCity} · {tariffCityTransit.cardName}
                      </span>
                    </span>
                    {customUrbanFares[tariffCity] &&
                      Object.keys(customUrbanFares[tariffCity]).length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCustomUrbanFares((prev) => {
                              const next = { ...prev };
                              delete next[tariffCity];
                              return next;
                            })
                          }
                          className="text-[10px] font-bold text-amber-400 hover:underline shrink-0"
                        >
                          Sıfırla
                        </button>
                      )}
                  </div>
                  <div className="text-[10px] opacity-75">
                    {tariffCityTransit.agency ? `${tariffCityTransit.agency} · ` : ''}
                    {tariffCityTransit.transferRule}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ['metroFull', 'Metro / Raylı Tam (₺)'],
                      ['busFull', 'Belediye Otobüs Tam (₺)'],
                      ['transfer1', '1. Aktarma Ücreti (₺)'],
                      ['ferryFull', 'Vapur / Deniz (₺)'],
                      ['minibusShort', 'Minibüs İndi-Bindi (₺)'],
                      ['taxiMinFare', 'Taksi İndi-Bindi Min. (₺)'],
                      ['taxiBase', 'Taksi Açılış (₺)'],
                      ['taxiPerKm', 'Taksi Km Ücreti (₺)']
                    ].map(([fKey, label]) => {
                      const val =
                        customUrbanFares[tariffCity]?.[fKey] ??
                        tariffCityTransit.fares[fKey] ??
                        0;
                      return (
                        <div key={fKey}>
                          <label className="text-[10px] opacity-65 block mb-0.5">{label}</label>
                          <input
                            type="number"
                            step="0.5"
                            value={val}
                            onChange={(e) => {
                              const num = Number(e.target.value) || 0;
                              setCustomUrbanFares((prev) => ({
                                ...prev,
                                [tariffCity]: {
                                  ...(prev[tariffCity] || {}),
                                  [fKey]: num
                                }
                              }));
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-black tabular-nums border outline-none ${
                              darkMode
                                ? 'bg-slate-900 border-slate-700 text-cyan-300'
                                : 'bg-white border-slate-300'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* METRO / OTOBÜS / VAPUR / MİNİBÜS HAT & SEFER SIKLIĞI LİSTELERİ */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-3 ${
                    darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="text-xs font-black text-emerald-400">
                    {tariffCity} Metro, Otobüs, Vapur &amp; Minibüs Hatları
                  </div>

                  {/* Metro & Raylı */}
                  <div className="space-y-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400">
                      Metro / Tramvay / Raylı Hatlar
                    </div>
                    {tariffCityTransit.metroLines.map((l) => (
                      <div
                        key={l.code}
                        className="text-[11px] flex items-center justify-between gap-2 py-1 border-b border-slate-800/50 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <span className="font-black text-cyan-300 mr-1.5">{l.code}</span>
                          <span className="opacity-85">{l.name}</span>
                          <div className="text-[9px] opacity-60">
                            Her {l.freqMin} dk · {l.hours}
                          </div>
                        </div>
                        <span className="font-black text-emerald-400 shrink-0 tabular-nums">
                          {l.fare} ₺
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Otobüs Hatları */}
                  <div className="space-y-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-400">
                      Belediye Otobüs Seferleri
                    </div>
                    {tariffCityTransit.busLines.map((l) => (
                      <div
                        key={l.code}
                        className="text-[11px] flex items-center justify-between gap-2 py-1 border-b border-slate-800/50 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <span className="font-black text-sky-300 mr-1.5">{l.code}</span>
                          <span className="opacity-85">{l.name}</span>
                          <div className="text-[9px] opacity-60">
                            Her {l.freqMin} dk · {l.hours}
                          </div>
                        </div>
                        <span className="font-black text-emerald-400 shrink-0 tabular-nums">
                          {l.fare} ₺
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Vapur Hatları */}
                  {tariffCityTransit.ferryLines.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-400">
                        Vapur &amp; Deniz Hatları
                      </div>
                      {tariffCityTransit.ferryLines.map((l) => (
                        <div
                          key={l.code}
                          className="text-[11px] flex items-center justify-between gap-2 py-1 border-b border-slate-800/50 last:border-b-0"
                        >
                          <div className="min-w-0">
                            <span className="font-black text-blue-300 mr-1.5">{l.code}</span>
                            <span className="opacity-85">{l.name}</span>
                            <div className="text-[9px] opacity-60">
                              Her {l.freqMin} dk · {l.hours}
                            </div>
                          </div>
                          <span className="font-black text-emerald-400 shrink-0 tabular-nums">
                            {l.fare} ₺
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Minibüs / Dolmuş Hatları */}
                  <div className="space-y-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                      Minibüs / Dolmuş Hatları (İndi-Bindi)
                    </div>
                    {tariffCityTransit.minibusLines.map((l) => (
                      <div
                        key={l.code}
                        className="text-[11px] flex items-center justify-between gap-2 py-1 border-b border-slate-800/50 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <span className="font-black text-amber-300 mr-1.5">{l.code}</span>
                          <span className="opacity-85">{l.name}</span>
                          <div className="text-[9px] opacity-60">
                            Her {l.freqMin} dk · {l.hours}
                          </div>
                        </div>
                        <span className="font-black text-amber-400 shrink-0 tabular-nums">
                          {l.shortFare}–{l.longFare} ₺
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* AKARYAKIT & EV */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-black flex items-center gap-1.5 text-emerald-400">
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Yakıt &amp; Şarj Birim Fiyatları (₺)
                    </div>
                    {tariffCity !== fromPoint.province && (
                      <button
                        type="button"
                        onClick={() => {
                          const cityF =
                            liveProvinceFuels?.[tariffCity] ||
                            PROVINCE_FUEL_OVERRIDES[tariffCity] ||
                            DEFAULT_FUEL_PRICES;
                          setFuelPrices({ ...cityF });
                          showToast('ok', `${tariffCity} akaryakıt birim fiyatları uygulandı.`);
                        }}
                        className="text-[10px] font-bold text-cyan-400 hover:underline shrink-0"
                      >
                        {tariffCity} Yakıtını Uygula
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ['benzin', 'Benzin (₺/L)'],
                      ['motorin', 'Motorin (₺/L)'],
                      ['lpg', 'LPG (₺/L)'],
                      ['elektrik_dc', 'EV DC (₺/kWh)']
                    ].map(([key, label]) => (
                      <div key={key}>
                        <label className="text-[10px] opacity-65 block mb-0.5">{label}</label>
                        <input
                          type="number"
                          step="0.05"
                          value={fuelPrices[key] ?? ''}
                          onChange={(e) =>
                            setFuelPrices((p) => ({ ...p, [key]: Number(e.target.value) || 0 }))
                          }
                          className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-black tabular-nums border outline-none ${
                            darkMode
                              ? 'bg-slate-900 border-slate-700 text-white'
                              : 'bg-white border-slate-300'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* KGM GİŞELER */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2 ${
                    darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="text-xs font-black text-amber-400">
                    KGM Köprü &amp; Otoyol ({activeVehicle.axleClass}. Sınıf Aks)
                  </div>
                  <div className="space-y-1.5">
                    {liveTollGates.map((g) => {
                      const std = g.prices?.[activeVehicle.axleClass] ?? g.prices?.[1] ?? 0;
                      const val = tollOverrides[g.id] !== undefined ? tollOverrides[g.id] : std;
                      return (
                        <div key={g.id} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate opacity-85">{g.name}</span>
                          <input
                            type="number"
                            value={val}
                            onChange={(e) =>
                              setTollOverrides((prev) => ({ ...prev, [g.id]: e.target.value }))
                            }
                            className={`w-20 px-2 py-1 rounded-lg text-right font-black tabular-nums border outline-none shrink-0 ${
                              darkMode
                                ? 'bg-slate-900 border-slate-700 text-amber-300'
                                : 'bg-white border-slate-300'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
          )}
        </aside>
      )}

      {/* 3 & 4. YENİ PRO COCKPIT CANLI NAVİGASYON HUD (4 MODLU HIZ/DEVİR + KAYIT OYNATMA + MANEVRA + ODOMETRE TAKSİMETRE + SERBEST SÜRÜŞ) */}
      {isNavigating && (
        <LiveNavigationHud
          isFreeDrive={isFreeDrive}
          isReplayMode={isReplayMode}
          replayTrip={replaySession?.trip || null}
          replayFrame={activeReplayFrame}
          isReplayPlaying={isReplayPlaying}
          replaySpeed={replaySpeed}
          onToggleReplayPlay={() => {
            if (activeReplayFrame?.finished) {
              setReplayElapsedSec(0);
              setIsReplayPlaying(true);
            } else {
              setIsReplayPlaying((p) => !p);
            }
          }}
          onChangeReplaySpeed={(val) => setReplaySpeed(val)}
          onScrubReplaySec={(sec) => setReplayElapsedSec(Math.max(0, sec))}
          onRestartReplay={() => {
            setReplayElapsedSec(0);
            setIsReplayPlaying(true);
          }}
          isRerouting={isRerouting}
          activeVehicleName={activeVehicle.nickname || `${activeVehicle.brand} ${activeVehicle.model}`}
          freeDriveElapsedMin={freeDriveElapsedMin}
          elapsedNavSec={isReplayMode ? Math.round(activeReplayFrame?.t || 0) : elapsedNavSec}
          freeDrivePerKmRate={activeVehicleRates.avgPerKm}
          trafficReport={routeTrafficReport}
          trafficAhead={trafficAheadAlert}
          showTrafficLayer={showTrafficLayer}
          physicsTelemetry={isReplayMode ? replayPhysicsTelemetry : livePhysicsTelemetry}
          bannerStep={bannerStep}
          nextAfterNextStep={nextAfterNextStep}
          distanceToNextEventKm={telemetry.distanceToNextEventKm}
          roadHud={roadHud}
          liveSpeedKmh={isReplayMode ? activeReplayFrame?.spd || 0 : liveSpeedKmh}
          liveCashTotal={isReplayMode ? activeReplayFrame?.cash || 0 : effectiveLiveCashTotal}
          liveFuelCost={isReplayMode ? activeReplayFrame?.fuel || 0 : effectiveLiveFuelCost}
          liveFuelUnits={isReplayMode ? activeReplayFrame?.lit || 0 : effectiveLiveFuelUnits}
          fuelUnitSymbol={activeFuelUnitSymbol}
          liveTollAndOtherCost={isReplayMode ? activeReplayFrame?.toll || 0 : effectiveLiveTollAndOtherCost}
          liveParkingCost={isFreeDrive || isReplayMode ? 0 : Number(telemetry.liveParkingCost) || 0}
          liveWearBreakdown={isReplayMode ? null : liveWearBreakdown}
          includeWearInTotal={includeWearInLiveNav}
          onToggleIncludeWear={() => setIncludeWearInLiveNav((v) => !v)}
          plannedEstimateCost={lockedPlannedCost}
          effectiveDrivenKm={isReplayMode ? activeReplayFrame?.km || 0 : effectiveDrivenKm}
          remainingKm={telemetry.remainingKm}
          remainingMin={effectiveRemainingMin}
          progressPct={effectiveProgressPct}
          currentKm={currentKm}
          totalDistanceKm={itinerary.totalDistanceKm}
          isRealGpsTracking={isRealGpsTracking}
          gpsFixState={gpsFixState}
          gpsAccuracyM={liveGpsPos?.accuracy ?? null}
          isSimulating={isSimulating}
          simSpeed={simSpeed}
          voiceEnabled={voiceEnabled}
          checkpointToast={checkpointToast}
          formatDistTr={formatDistTr}
          formatDurationTr={formatDurationTr}
          onToggleVoice={() => setVoiceEnabled((v) => !v)}
          onStopNavigation={stopNavigation}
          onToggleRealGps={toggleRealGpsTracking}
          onToggleSimulate={() => {
            stopRealGpsTracking();
            setIsSimulating((s) => !s);
          }}
          onChangeSimSpeed={(val) => setSimSpeed(val)}
          onScrubKm={(nextKm) => {
            setCurrentKm(nextKm);
            const totalKmSafe = Math.max(0.1, Number(itinerary?.totalDistanceKm) || 1);
            const totalDurSec = Math.max(60, (Number(itinerary?.totalDurationMin) || 10) * 60);
            setSimElapsedSec(Math.round((nextKm / totalKmSafe) * totalDurSec));
            if (!isRealGpsTracking) {
              const dyn = computeDynamicSegmentSpeed({
                currentKm: nextKm,
                itinerary,
                vehicleType: activeVehicle.vehicleType,
                cargoTons: activeVehicle.cargoTons || 0,
                trafficLevel,
                isTollFree: Boolean(selectedRouteAlt?.isTollFree),
                prevSpeedKmh: null,
                tickPhase: simTickRef.current
              });
              liveSpeedRef.current = dyn.speedKmh;
              setLiveSpeedKmh(dyn.speedKmh);
            }
          }}
          onResetSim={() => {
            setCurrentKm(0);
            setSimElapsedSec(0);
            setGpsOdometerKm(0);
            setGpsAccruedFuelCost(0);
            setGpsAccruedTollCost(0);
            setGpsAccruedLiters(0);
            gpsCrossedTollIdsRef.current = new Set();
            setIsSimulating(false);
          }}
          onOpenAnimModal={() => setShowAnimModal(true)}
        />
      )}

      {/* 5. YOLCULUK SONU ÖZETİ (TAHMİNİ vs GERÇEKLEŞEN → SÜRÜŞ DEFTERİNE & TAKVİME KAYDET) */}
      {tripSummaryModal && (
        <div className="fixed inset-0 z-[1400] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div data-testid="trip-summary-modal" className={`w-full max-w-md rounded-3xl border shadow-2xl p-5 space-y-3.5 ${panelBg}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm text-emerald-400">
                <CheckCircle2 className="w-5 h-5" /> Yolculuk Özeti (Tahmini vs Gerçekleşen)
              </div>
              <button
                type="button"
                onClick={() => setTripSummaryModal(null)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs opacity-85">
              <b>{tripSummaryModal.from}</b> → <b>{tripSummaryModal.to}</b> ({activeVehicle.nickname})
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
                <div className="text-[10px] opacity-65">Yolculuk Öncesi Tahmin</div>
                <div className="text-xl font-black tabular-nums mt-0.5">
                  {tripSummaryModal.plannedCost.toLocaleString('tr-TR')} ₺
                </div>
                <div className="text-[10px] opacity-65">{tripSummaryModal.plannedKm} km</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/40">
                <div className="text-[10px] text-emerald-300 font-bold">Gerçekleşen Maliyet</div>
                <div className="text-xl font-black tabular-nums text-emerald-400 mt-0.5">
                  {tripSummaryModal.actualCost.toLocaleString('tr-TR')} ₺
                </div>
                <div className="text-[10px] text-emerald-300">
                  {tripSummaryModal.drivenKm} km · {tripSummaryModal.durationMin || 1} dk
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10px] text-center">
              <div className="p-2 rounded-xl bg-slate-950/75 border border-slate-800">
                <div className="opacity-65">Yakıt</div>
                <div className="font-black text-emerald-400 tabular-nums">
                  {tripSummaryModal.fuelCost.toLocaleString('tr-TR')} ₺
                </div>
                <div className="text-[9px] opacity-70">
                  {tripSummaryModal.fuelLiters || 0} {activeVehicle.fuel?.includes('elektrik') ? 'kWh' : 'L'}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-slate-950/75 border border-slate-800">
                <div className="opacity-65">Ort. Tüketim</div>
                <div className="font-black text-amber-400 tabular-nums">
                  {tripSummaryModal.avgLPer100 || '—'}
                </div>
                <div className="text-[9px] opacity-70">
                  {activeVehicle.fuel?.includes('elektrik') ? 'kWh/100km' : 'L/100km'}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-slate-950/75 border border-slate-800">
                <div className="opacity-65">Gişe / Dur-Kalk</div>
                <div className="font-black text-sky-400 tabular-nums">
                  {tripSummaryModal.tollCost.toLocaleString('tr-TR')} ₺
                </div>
                <div className="text-[9px] opacity-70">
                  {tripSummaryModal.stopAndGoCount > 0 ? `${tripSummaryModal.stopAndGoCount} dur-kalk` : `${tripSummaryModal.avgSpeedKmh || 0} km/s ort.`}
                </div>
              </div>
            </div>

            {Number(tripSummaryModal.totalWearCost) > 0 && (
              <div className="p-2.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-1.5 text-[10px]">
                <div className="flex items-center justify-between font-black text-sky-300">
                  <span>Garajım Yıpranma Payı ({Number(tripSummaryModal.wearPerKm || 0).toFixed(2)} ₺/km)</span>
                  <span className="tabular-nums">+{Number(tripSummaryModal.totalWearCost).toLocaleString('tr-TR')} ₺</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="p-1.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <div className="text-[9px] opacity-65">Lastik</div>
                    <div className="font-black text-amber-300 tabular-nums">{Number(tripSummaryModal.tireWearCost || 0).toLocaleString('tr-TR')} ₺</div>
                  </div>
                  <div className="p-1.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <div className="text-[9px] opacity-65">Yağ &amp; Bakım</div>
                    <div className="font-black text-sky-300 tabular-nums">{Number(tripSummaryModal.maintWearCost || 0).toLocaleString('tr-TR')} ₺</div>
                  </div>
                  <div className="p-1.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <div className="text-[9px] opacity-65">Araç Eskime</div>
                    <div className="font-black text-violet-300 tabular-nums">{Number(tripSummaryModal.depWearCost || 0).toLocaleString('tr-TR')} ₺</div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10.5px] font-black text-emerald-300 pt-1 border-t border-sky-500/20">
                  <span>Yıpranma Dahil Tam Maliyet</span>
                  <span className="tabular-nums">
                    {(Number(tripSummaryModal.actualCost || 0) + Number(tripSummaryModal.totalWearCost || 0)).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ₺
                  </span>
                </div>
              </div>
            )}

            <div className="px-2.5 py-2 rounded-xl bg-violet-500/10 border border-violet-500/30 text-[10px] text-violet-200 leading-snug">
              <b>Kayıt Yeri:</b> <b>Aracım → Defter</b> (Geçmiş Yolculuklar: rota, tüketim, maliyet) ve <b>Bakım → Masraflar / Takvim</b> içine kalıcı olarak kaydedilir.
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="trip-save-only-btn"
                onClick={() => handleLogTripToDrivvo(false)}
                className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-extrabold flex items-center justify-center gap-1"
              >
                <BookOpen className="w-3.5 h-3.5 text-violet-400" /> Kaydet
              </button>
              <button
                type="button"
                data-testid="trip-save-and-open-btn"
                onClick={() => handleLogTripToDrivvo(true)}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" /> Kaydet &amp; Defteri Aç
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. TAM ANİMASYON STÜDYOSU MODALI */}
      {showAnimModal && (
        <div className="fixed inset-0 z-[1400] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div
            className={`w-full max-w-4xl rounded-3xl border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col ${panelBg}`}
          >
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 font-black text-sm">
                <Film className="w-4 h-4 text-orange-400" />
                Rota Animasyon Stüdyosu (GIF / MP4 / WebM)
              </div>
              <button
                type="button"
                onClick={() => setShowAnimModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              <RouteAnimationStudio
                compact={false}
                itinerary={itinerary}
                fromCity={fromPoint.province}
                toCity={toPoint.province}
                fromDistrict={fromPoint.district}
                toDistrict={toPoint.district}
                vehicleType={activeVehicle.vehicleType}
                darkMode={darkMode}
              />
            </div>
          </div>
        </div>
      )}

      {/* 7. DETAYLI MALİYET & TERMAL FİŞ MODALI */}
      {showReceiptModal && activeOption && (
        <div className="fixed inset-0 z-[1400] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-3xl border shadow-2xl p-5 space-y-4 font-mono text-xs ${panelBg}`}
          >
            <div className="flex items-center justify-between border-b border-dashed border-slate-700 pb-3">
              <div>
                <div className="font-black text-sm tracking-wider">YOL PARASI FİŞİ</div>
                <div className="text-[10px] opacity-65">Canlı Tarife Dökümü</div>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiptModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-700 pb-3">
              <div><b>A:</b> {fromLabel}</div>
              <div><b>B:</b> {toLabel}</div>
              <div><b>GÜZERGÂH:</b> {selectedRouteAlt?.label || 'Otoyol'}</div>
              <div><b>ARAÇ:</b> {activeVehicle.nickname}</div>
              <div><b>MOD:</b> {activeOption.title}</div>
              {(activeVehicle.cargoTons > 0 || activeVehicle.vehicleType !== 'car') && (
                <>
                  <div className="text-orange-400">
                    <b>YÜK:</b> {activeVehicle.cargoTons} ton (+{calculationResult.cargoFuelExtraCost.toLocaleString('tr-TR')} ₺ ek yakıt)
                  </div>
                  <div className="text-amber-300">
                    <b>LASTİK:</b> {calculationResult.ownership.tireCount} adet ({activeVehicle.tireSize}) · ~{calculationResult.routeTireCost.toLocaleString('tr-TR')} ₺
                  </div>
                </>
              )}
            </div>

            <div className="space-y-1.5 border-b border-dashed border-slate-700 pb-3">
              {activeOption.items.map((it, idx) => (
                <div key={idx} className="flex items-start justify-between gap-2">
                  <span className="opacity-85">{it.label}</span>
                  <span className="font-bold shrink-0">{it.amount.toLocaleString('tr-TR')} ₺</span>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-base font-black text-emerald-400">
                <span>NAKİT TOPLAM</span>
                <span>{activeOption.totalCost.toLocaleString('tr-TR')} ₺</span>
              </div>
              {activeVehicle.cargoTons > 0 && (
                <div className="flex items-center justify-between text-[11px] text-orange-400 font-bold">
                  <span>Ton Başı Taşıma</span>
                  <span>{Math.round(activeOption.totalCost / activeVehicle.cargoTons).toLocaleString('tr-TR')} ₺/ton</span>
                </div>
              )}
              {activeOption.ownershipCost > 0 && (
                <div className="pt-1.5 mt-1 border-t border-dashed border-slate-700 space-y-0.5 text-[11px] text-sky-300">
                  <div className="flex items-center justify-between">
                    <span>Lastik Eskimesi ({calculationResult.ownership.tirePerKm.toFixed(2)} ₺/km)</span>
                    <span>+{calculationResult.routeTireCost.toLocaleString('tr-TR')} ₺</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Yağ &amp; Periyodik Bakım ({calculationResult.ownership.maintPerKm.toFixed(2)} ₺/km)</span>
                    <span>+{calculationResult.routeMaintCost.toLocaleString('tr-TR')} ₺</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Araç Değer Kaybı / Eskime ({calculationResult.ownership.depPerKm.toFixed(2)} ₺/km)</span>
                    <span>+{calculationResult.routeDepCost.toLocaleString('tr-TR')} ₺</span>
                  </div>
                  <div className="flex items-center justify-between font-black text-violet-300 pt-1">
                    <span>YIPRANMA DAHİL TAM MALİYET</span>
                    <span>{activeOption.generalizedCost.toLocaleString('tr-TR')} ₺</span>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 font-sans pt-1">
              <button
                type="button"
                onClick={handleCopyReceipt}
                className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                {copiedReceipt ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedReceipt ? 'Kopyalandı' : 'Fişi Kopyala'}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(receiptText)}`}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" /> WhatsApp Paylaş
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
