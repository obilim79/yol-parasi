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
  ParkingSquare,
  Flag,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  Plus,
  Clock,
  Fuel,
  Weight,
  SlidersHorizontal
} from 'lucide-react';
import {
  DEFAULT_FUEL_PRICES,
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
  persistSavedRoutes
} from './utils/storage';
import {
  calculateHaversineKm,
  calculateMultimodalRoute
} from './utils/routeCalculator';
import {
  buildMultimodalItinerary,
  computeLiveTaximeterState,
  projectGpsOntoRoute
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
import RouteAnimationStudio from './components/RouteAnimationStudio';

function formatDurationTr(min) {
  const m = Math.max(1, Math.round(min || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} dk`;
  return `${h} sa ${rem} dk`;
}

function formatDistTr(km) {
  if (km < 1) return `${Math.max(10, Math.round(km * 1000))} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

function NavStepIcon({ step, className = 'w-6 h-6' }) {
  if (!step) return <Navigation className={className} />;
  if (step.kind === 'toll') return <ShieldCheck className={className} />;
  if (step.kind === 'ferry') return <Ship className={className} />;
  if (step.kind === 'flight' || step.kind === 'airport') return <Plane className={className} />;
  if (step.kind === 'parking') return <ParkingSquare className={className} />;
  if (step.kind === 'arrive') return <Flag className={className} />;
  if (step.kind === 'transit' || step.kind === 'transfer') return <Train className={className} />;
  if (step.modifier && step.modifier.includes('left')) return <CornerUpLeft className={className} />;
  if (step.modifier && step.modifier.includes('right')) return <CornerUpRight className={className} />;
  return <ArrowUp className={className} />;
}

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState('route'); // 'route' | 'saved' | 'garage' | 'prices'
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // KALKIŞ & VARIŞ KONUMLARI
  const [fromPoint, setFromPoint] = useState({
    province: 'Bursa',
    district: 'Nilüfer',
    neighborhood: 'Ataevler Mah.',
    lat: 40.2244,
    lng: 28.9512
  });
  const [toPoint, setToPoint] = useState({
    province: 'İstanbul',
    district: 'Beyoğlu',
    neighborhood: 'İstiklal Cad. / Şehit Muhtar Mah.',
    lat: 41.0338,
    lng: 28.9778
  });

  // HARİTADAN TIKLAYARAK KONUM SEÇME MODU ('from' | 'to' | null)
  const [pickMode, setPickMode] = useState(null);
  const [toastMsg, setToastMsg] = useState(null); // { type: 'ok' | 'info' | 'warn', text: string }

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

  // KAYITLI 10 GÜZERGÂH (localStorage)
  const [savedRoutes, setSavedRoutes] = useState(() => loadSavedRoutes());

  useEffect(() => {
    persistSavedRoutes(savedRoutes);
  }, [savedRoutes]);

  // HIZLI YOLCULUK AYARLARI
  const [selectedModeId, setSelectedModeId] = useState('car_highway');
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [trafficLevel, setTrafficLevel] = useState('normal'); // fluent | normal | heavy
  const [parkingHours, setParkingHours] = useState(2);
  const [passengers, setPassengers] = useState(1);

  // CANLI TARİFE & FİYAT VERİLERİ
  const [fuelPrices, setFuelPrices] = useState({ ...DEFAULT_FUEL_PRICES });
  const [destFuelPrices, setDestFuelPrices] = useState({ ...DEFAULT_FUEL_PRICES });
  const [liveTollGates, setLiveTollGates] = useState(DEFAULT_TOLL_GATES_GEO_DB);
  const [liveParkingZones, setLiveParkingZones] = useState(DEFAULT_PARKING_ZONES);
  const [liveCityTransit, setLiveCityTransit] = useState(DEFAULT_CITY_TRANSIT);
  const [tollOverrides, setTollOverrides] = useState({});
  const [priceSyncState, setPriceSyncState] = useState({
    loading: false,
    allLive: false,
    fetchedAt: new Date().toISOString()
  });

  // OSRM KARAYOLU ROTASI & ADIM ADIM TARİF
  const [osrmData, setOsrmData] = useState({
    distanceKm: 154.8,
    durationMin: 112,
    polyline: [
      [40.2244, 28.9512],
      [41.0338, 28.9778]
    ],
    steps: [],
    loading: false,
    isFallback: true
  });

  // CANLI NAVİGASYON & TAKSİMETRE STATE
  const [isNavigating, setIsNavigating] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simSpeed, setSimSpeed] = useState(30); // 1x | 10x | 30x | 80x
  const [currentKm, setCurrentKm] = useState(0);
  const [autoFollow, setAutoFollow] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [isRealGpsTracking, setIsRealGpsTracking] = useState(false);
  const [liveGpsPos, setLiveGpsPos] = useState(null);
  const [checkpointToast, setCheckpointToast] = useState(null);

  const gpsWatchRef = useRef(null);
  const prevCrossedRef = useRef(0);
  const lastSpokenRef = useRef(null);

  // MODALLAR (ANİMASYON STÜDYOSU & MALİYET FİŞİ)
  const [showAnimModal, setShowAnimModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const showToast = useCallback((type, text) => {
    setToastMsg({ type, text });
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 5000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // CANLI FİYAT SENKRONİZASYONU (/api/prices/all)
  const syncLivePrices = useCallback(
    async (force = false) => {
      setPriceSyncState((p) => ({ ...p, loading: true }));
      try {
        const qs = new URLSearchParams({
          fromCity: fromPoint.province,
          toCity: toPoint.province,
          force: force ? '1' : '0'
        });
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 5500);
        const res = await fetch(`/api/prices/all?${qs.toString()}`, { signal: ctrl.signal });
        clearTimeout(t);
        if (res.ok) {
          const data = await res.json();
          if (data?.fuel?.from?.prices) setFuelPrices({ ...data.fuel.from.prices });
          if (data?.fuel?.to?.prices) setDestFuelPrices({ ...data.fuel.to.prices });
          if (Array.isArray(data?.tolls?.tolls) && data.tolls.tolls.length > 0) {
            setLiveTollGates(data.tolls.tolls);
          }
          if (Array.isArray(data?.parking?.zones) && data.parking.zones.length > 0) {
            setLiveParkingZones(data.parking.zones);
          }
          if (data?.transit?.cities) setLiveCityTransit(data.transit.cities);
          setPriceSyncState({
            loading: false,
            allLive: Boolean(data?.summary?.allLive),
            fetchedAt: data.fetchedAt || new Date().toISOString()
          });
          return;
        }
      } catch {
        // yerel tarifeler aktif kalır
      }
      setPriceSyncState((p) => ({ ...p, loading: false }));
    },
    [fromPoint.province, toPoint.province]
  );

  useEffect(() => {
    syncLivePrices(false);
  }, [syncLivePrices]);

  // ANLIK OSRM ROTA & ADIM ADIM YOL TARİFİ ÇEKİMİ (0 ms ANINDA YENİLENİR)
  useEffect(() => {
    let cancelled = false;
    const air = calculateHaversineKm(fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng);
    const estKm = Math.max(0.8, Number((air * 1.26).toFixed(1)));
    const estMin = Math.max(4, Math.round((estKm / 66) * 60 + 6));

    // Konum değiştiği anda eski rotayı hemen yenisiyle değiştir
    setOsrmData({
      distanceKm: estKm,
      durationMin: estMin,
      polyline: [
        [fromPoint.lat, fromPoint.lng],
        [toPoint.lat, toPoint.lng]
      ],
      steps: [],
      loading: true,
      isFallback: true
    });

    const loadRoute = async () => {
      // 1. Kendi sunucumuz (/api/route/directions)
      try {
        const qs = new URLSearchParams({
          fromLat: String(fromPoint.lat),
          fromLng: String(fromPoint.lng),
          toLat: String(toPoint.lat),
          toLng: String(toPoint.lng)
        });
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch(`/api/route/directions?${qs.toString()}`, { signal: ctrl.signal });
        clearTimeout(t);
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
        // doğrudan OSRM yedeğine geç
      }

      // 2. Doğrudan genel OSRM
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 5000);
        const url = `https://router.project-osrm.org/route/v1/driving/${fromPoint.lng},${fromPoint.lat};${toPoint.lng},${toPoint.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(t);
        if (res.ok) {
          const data = await res.json();
          const route = data?.routes?.[0];
          if (!cancelled && route) {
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
        }
      } catch {
        // Haversine tahmini kalır
      }

      if (!cancelled) {
        setOsrmData((prev) => ({ ...prev, loading: false }));
      }
    };

    loadRoute();
    return () => {
      cancelled = true;
    };
  }, [fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng]);

  // MALİYET & MULTİMODAL HESAPLAMA
  const calculationResult = useMemo(
    () =>
      calculateMultimodalRoute({
        fromPoint,
        toPoint,
        osrmData,
        vehicle: activeVehicle,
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
      activeVehicle,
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

  const activeOption = useMemo(
    () =>
      calculationResult.options.find((o) => o.id === selectedModeId) ||
      calculationResult.options[0],
    [calculationResult.options, selectedModeId]
  );

  // MULTİMODAL NAVİGASYON GÜZERGÂHI & CANLI TAKSİMETRE TELEMETRİSİ
  const itinerary = useMemo(
    () =>
      buildMultimodalItinerary({
        modeId: activeOption?.id || 'car_highway',
        option: activeOption,
        fromCity: fromPoint.province,
        toCity: toPoint.province,
        fromLabel: `${fromPoint.neighborhood}, ${fromPoint.district}, ${fromPoint.province}`,
        toLabel: `${toPoint.neighborhood}, ${toPoint.district}, ${toPoint.province}`,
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

  const telemetry = useMemo(
    () => computeLiveTaximeterState(itinerary, currentKm, { includeOwnership: false }),
    [itinerary, currentKm]
  );

  // Rota veya mod değiştiğinde canlı taksimetreyi sıfırla
  useEffect(() => {
    setCurrentKm(0);
    setIsSimulating(false);
    setCheckpointToast(null);
    prevCrossedRef.current = 0;
    lastSpokenRef.current = null;
  }, [selectedModeId, fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng]);

  // Gişe / Feribot / Aktarma geçildiğinde anlık bildirim
  useEffect(() => {
    if (!isNavigating) return;
    const count = telemetry.crossedCheckpoints.length;
    if (count > prevCrossedRef.current) {
      const latest = telemetry.crossedCheckpoints[count - 1];
      setCheckpointToast({
        title: latest.title,
        amount: latest.checkpointCost
      });
      prevCrossedRef.current = count;
      const t = setTimeout(() => setCheckpointToast(null), 3500);
      return () => clearTimeout(t);
    }
    if (count < prevCrossedRef.current) {
      prevCrossedRef.current = count;
    }
  }, [telemetry.crossedCheckpoints, isNavigating]);

  // Türkçe Sesli Yol Tarifi
  useEffect(() => {
    if (!isNavigating || !voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    const step = telemetry.currentStep;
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
  }, [isNavigating, voiceEnabled, telemetry.currentStep, currentKm, isSimulating, isRealGpsTracking]);

  // Canlı Sürüş Simülasyonu (KM arttıkça maliyet gerçek zamanlı artar)
  useEffect(() => {
    if (!isNavigating || !isSimulating) return;
    const avgKmPerSecReal = Math.max(
      0.01,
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
  }, [isNavigating, isSimulating, simSpeed, itinerary.totalDistanceKm, itinerary.totalDurationMin]);

  // Gerçek GPS Takibi (watchPosition)
  const stopRealGpsTracking = useCallback(() => {
    if (gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchRef.current);
      gpsWatchRef.current = null;
    }
    setIsRealGpsTracking(false);
  }, []);

  useEffect(() => () => stopRealGpsTracking(), [stopRealGpsTracking]);

  const toggleRealGpsTracking = () => {
    if (isRealGpsTracking) {
      stopRealGpsTracking();
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('warn', 'Bu tarayıcıda canlı GPS izleme desteklenmiyor — Simülasyon modunu kullanabilirsiniz.');
      return;
    }
    setIsSimulating(false);
    setIsRealGpsTracking(true);
    gpsWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setLiveGpsPos({ lat: latitude, lng: longitude, accuracy });
        const projected = projectGpsOntoRoute(
          itinerary.polyline,
          itinerary.cumKm,
          latitude,
          longitude
        );
        if (projected && Number.isFinite(projected.snappedKm)) {
          setCurrentKm(projected.snappedKm);
        }
      },
      () => {
        stopRealGpsTracking();
        showToast(
          'warn',
          'Canlı GPS sinyali alınamadı — Sürüşü haritada izlemek için Simülasyon (Başlat) başlatıldı.'
        );
        setIsSimulating(true);
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 5000 }
    );
  };

  // Haritadan Tıklama veya Pin Sürükleme ile Konum Güncelleme
  const handleMapPointUpdate = useCallback(
    async (side, lat, lng) => {
      setPickMode(null);
      const loc = await reverseGeocodeAny(lat, lng);
      const nextPt = {
        province: loc.province,
        district: loc.district,
        neighborhood: loc.neighborhood,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6))
      };
      if (side === 'from') {
        setFromPoint(nextPt);
        showToast('ok', `Kalkış seçildi: ${nextPt.neighborhood}, ${nextPt.district}, ${nextPt.province}`);
      } else {
        setToPoint(nextPt);
        showToast('ok', `Varış seçildi: ${nextPt.neighborhood}, ${nextPt.district}, ${nextPt.province}`);
      }
    },
    [showToast]
  );

  // Harita üzerindeki sağ alt "Konumumu Bul" düğmesi
  const handleLocateMeButton = async () => {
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
  };

  const startNavigation = () => {
    setPickMode(null);
    setIsNavigating(true);
    setCurrentKm(0);
    setIsSimulating(true);
    setSidebarOpen(false);
  };

  const stopNavigation = () => {
    setIsNavigating(false);
    setIsSimulating(false);
    stopRealGpsTracking();
    setSidebarOpen(true);
  };

  // KAYITLI ROTA İŞLEMLERİ (MAKS 10)
  const handleSaveRoute = (newRoute) => {
    setSavedRoutes((prev) => {
      if (prev.length >= MAX_SAVED_ROUTES) return prev;
      return [newRoute, ...prev];
    });
    showToast('ok', `"${newRoute.name}" güzergâhı kaydedildi.`);
  };

  const handleLoadSavedRoute = (rt) => {
    setFromPoint({ ...rt.from });
    setToPoint({ ...rt.to });
    if (rt.preferredMode) setSelectedModeId(rt.preferredMode);
    setActiveTab('route');
    showToast('ok', `"${rt.name}" yüklendi.`);
  };

  const handleLoadSavedRouteReversed = (rt) => {
    setFromPoint({ ...rt.to });
    setToPoint({ ...rt.from });
    if (rt.preferredMode) setSelectedModeId(rt.preferredMode);
    setActiveTab('route');
    showToast('ok', `"${rt.name}" dönüş yönünde yüklendi.`);
  };

  const handleUpdateSavedRoute = (id, patch) => {
    setSavedRoutes((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleDeleteSavedRoute = (id) => {
    setSavedRoutes((prev) => prev.filter((r) => r.id !== id));
  };

  // GARAJ İŞLEMLERİ
  const handleAddVehicle = (veh) => {
    setVehicles((prev) => [veh, ...prev]);
    setActiveVehicleId(veh.id);
    if (veh.vehicleType === 'truck' || veh.vehicleType === 'bus') {
      setSelectedModeId('car_highway');
    }
  };

  const handleSelectVehicle = (id) => {
    setActiveVehicleId(id);
    const chosen = vehicles.find((v) => v.id === id);
    if (chosen && (chosen.vehicleType === 'truck' || chosen.vehicleType === 'bus')) {
      setSelectedModeId('car_highway');
    }
  };

  const handleUpdateActiveVehicle = (patch) => {
    setVehicles((prev) =>
      prev.map((v) => (v.id === activeVehicle.id ? { ...v, ...patch } : v))
    );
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
  }, [activeOption, fromPoint, toPoint, calculationResult, isRoundTrip, activeVehicle]);

  const handleCopyReceipt = async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {
      // ignore
    }
  };

  const fromLabel = `${fromPoint.neighborhood}, ${fromPoint.district}, ${fromPoint.province}`;
  const toLabel = `${toPoint.neighborhood}, ${toPoint.district}, ${toPoint.province}`;

  const panelBg = darkMode
    ? 'bg-slate-900/95 border-slate-800 text-slate-100'
    : 'bg-white/95 border-slate-200 text-slate-900';

  return (
    <div className={`w-screen h-screen overflow-hidden relative font-sans ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
      {/* 1. TAM EKRAN CANLI HARİTA */}
      <NavMapCanvas
        fromPoint={fromPoint}
        toPoint={toPoint}
        itinerary={itinerary}
        telemetry={telemetry}
        isNavigating={isNavigating}
        vehicleType={activeVehicle.vehicleType}
        activeModeId={activeOption?.id || 'car_highway'}
        darkMode={darkMode}
        pickMode={pickMode}
        autoFollow={autoFollow}
        liveGpsPos={liveGpsPos}
        onCancelPickMode={() => setPickMode(null)}
        onPickCoordOnMap={handleMapPointUpdate}
        onDragEndpoint={handleMapPointUpdate}
        onToggleAutoFollow={() => setAutoFollow((v) => !v)}
        onLocateUser={handleLocateMeButton}
      />

      {/* BİLDİRİM TOAST */}
      {toastMsg && (
        <div
          className={`fixed top-20 right-4 z-[1300] max-w-sm px-4 py-2.5 rounded-2xl border shadow-2xl text-xs font-bold flex items-center gap-2 backdrop-blur-md ${
            toastMsg.type === 'ok'
              ? 'bg-slate-950/95 border-emerald-500/50 text-emerald-300'
              : toastMsg.type === 'warn'
              ? 'bg-slate-950/95 border-amber-500/50 text-amber-300'
              : 'bg-slate-950/95 border-sky-500/50 text-sky-300'
          }`}
        >
          <span className="flex-1">{toastMsg.text}</span>
          <button type="button" onClick={() => setToastMsg(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SOL PANEL KAPALIYKEN AÇMA DÜĞMESİ */}
      {!sidebarOpen && (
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

      {/* 2. SADE YÜZEN SOL NAVİGASYON PANELİ */}
      {sidebarOpen && (
        <aside
          className={`fixed top-3 left-3 bottom-3 w-[calc(100vw-24px)] sm:w-[400px] z-[900] rounded-3xl border shadow-2xl backdrop-blur-xl flex flex-col overflow-hidden ${panelBg}`}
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
                  Canlı Navigasyon &amp; Maliyet Taksimetresi
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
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
                title={darkMode ? 'Gündüz Haritası' : 'Gece Haritası'}
                className={`p-2 rounded-xl border transition ${
                  darkMode ? 'bg-slate-950 border-slate-800 hover:border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-700" />}
              </button>

              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                title="Paneli Gizle (Tam Harita)"
                className={`p-2 rounded-xl border transition ${
                  darkMode ? 'bg-slate-950 border-slate-800 hover:border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* 4 SADE SEKME: ROTA · ROTALARIM · GARAJIM · TARİFELER */}
          <nav
            className={`grid grid-cols-4 gap-1 p-1.5 border-b shrink-0 ${
              darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-100/80'
            }`}
          >
            {[
              { id: 'route', label: 'Rota', icon: Navigation },
              { id: 'saved', label: `Rotalar (${savedRoutes.length})`, icon: Bookmark },
              { id: 'garage', label: 'Garajım', icon: Car },
              { id: 'prices', label: 'Tarifeler', icon: Tag }
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`py-2 px-1 rounded-xl text-[11px] font-extrabold flex flex-col items-center justify-center gap-0.5 transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </nav>

          {/* PANEL İÇERİĞİ */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
            {/* SEKME 1: ROTA & NAVİGASYON */}
            {activeTab === 'route' && (
              <>
                {/* NEREDEN → NEREYE GİRİŞ BLOĞU */}
                <div className="space-y-2 relative">
                  <PlaceInput
                    key="place-from"
                    side="from"
                    valueLabel={fromLabel}
                    placeholder="Nereden? (Adres, mahalle, GPS...)"
                    darkMode={darkMode}
                    isPickActive={pickMode === 'from'}
                    onSelectPlace={(loc) => setFromPoint(loc)}
                    onRequestMapPick={(s) => setPickMode((prev) => (prev === s ? null : s))}
                    onGpsDetected={(_s, res) =>
                      showToast(
                        'ok',
                        `Kalkış (${res.source === 'gps' ? 'GPS' : 'IP'}): ${res.location.neighborhood}, ${res.location.province}`
                      )
                    }
                    onGpsFallbackNeeded={(_s, reason) => {
                      setPickMode('from');
                      showToast('warn', `${reason} Haritaya dokunarak kalkış noktasını seçebilirsiniz.`);
                    }}
                  />

                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <PlaceInput
                        key="place-to"
                        side="to"
                        valueLabel={toLabel}
                        placeholder="Nereye gidiyorsunuz? (Adres, il, yer...)"
                        darkMode={darkMode}
                        isPickActive={pickMode === 'to'}
                        onSelectPlace={(loc) => setToPoint(loc)}
                        onRequestMapPick={(s) => setPickMode((prev) => (prev === s ? null : s))}
                        onGpsDetected={(_s, res) =>
                          showToast(
                            'ok',
                            `Varış (${res.source === 'gps' ? 'GPS' : 'IP'}): ${res.location.neighborhood}, ${res.location.province}`
                          )
                        }
                        onGpsFallbackNeeded={(_s, reason) => {
                          setPickMode('to');
                          showToast('warn', `${reason} Haritaya dokunarak varış noktasını seçebilirsiniz.`);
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

                {/* KAYITLI ROTALAR HIZLI ŞERİDİ (EV ↔ İŞ vb.) */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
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

                {/* AKTİF ARAÇ SEÇİCİ ŞERİT */}
                <div
                  className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                    darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {activeVehicle.vehicleType === 'truck' ? (
                      <Truck className="w-4 h-4 text-orange-400 shrink-0" />
                    ) : activeVehicle.vehicleType === 'bus' ? (
                      <Bus className="w-4 h-4 text-sky-400 shrink-0" />
                    ) : (
                      <Car className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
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
                    Garajım
                  </button>
                </div>

                {/* HIZLI AYARLAR (GİDİŞ-DÖNÜŞ · OTOPARK · TRAFİK · YOLCU) */}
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

                {/* ULAŞIM MODU SEÇİCİ */}
                <div className="grid grid-cols-2 gap-1.5">
                  {calculationResult.options.map((opt) => {
                    const active = activeOption?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedModeId(opt.id)}
                        className={`p-2.5 rounded-2xl border text-left transition ${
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

                {/* ANA SONUÇ & CANLI NAVİGASYON KARTI */}
                {activeOption && (
                  <div
                    className={`p-4 rounded-2xl border space-y-3 ${
                      darkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                          {activeOption.title}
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

                    {/* Yük / Lastik / Gişe Özet Rozetleri */}
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      {activeOption.id === 'car_highway' && (
                        <>
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center gap-1">
                            <Fuel className="w-3 h-3" /> Yakıt {calculationResult.fuelCost.toLocaleString('tr-TR')} ₺
                          </span>
                          {calculationResult.totalTollCost > 0 && (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-400">
                              Gişe {calculationResult.totalTollCost.toLocaleString('tr-TR')} ₺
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

                    {/* BİRİNCİL EYLEM: CANLI NAVİGASYONU BAŞLAT */}
                    <button
                      type="button"
                      onClick={startNavigation}
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg transition"
                    >
                      <Navigation className="w-4 h-4" />
                      Canlı Navigasyonu Başlat (Taksimetre)
                    </button>

                    {/* İKİNCİL EYLEMLER: ANİMASYON / GIF + MALİYET FİŞİ */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAnimModal(true)}
                        className="py-2 rounded-xl bg-orange-600/15 hover:bg-orange-600 text-orange-400 hover:text-white border border-orange-500/30 text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition"
                      >
                        <Film className="w-3.5 h-3.5" /> Animasyon / GIF
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowReceiptModal(true)}
                        className={`py-2 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition ${
                          darkMode
                            ? 'bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-200'
                            : 'bg-white border-slate-300 hover:border-slate-400 text-slate-800'
                        }`}
                      >
                        <Receipt className="w-3.5 h-3.5" /> Detay &amp; Fiş
                      </button>
                    </div>
                  </div>
                )}

                {/* HIZLI ROTA ANİMASYONU ÖNİZLEME KARTI */}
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
              </>
            )}

            {/* SEKME 2: KAYITLI 10 GÜZERGÂH */}
            {activeTab === 'saved' && (
              <SavedRoutesPanel
                routes={savedRoutes}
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

            {/* SEKME 3: GARAJIM (ARAÇ KAYDETME + KAMYON/OTOBÜS + YÜK + LASTİK) */}
            {activeTab === 'garage' && (
              <GaragePanel
                vehicles={vehicles}
                activeVehicle={activeVehicle}
                calculationResult={calculationResult}
                darkMode={darkMode}
                onSelectVehicle={handleSelectVehicle}
                onAddVehicle={handleAddVehicle}
                onUpdateActiveVehicle={handleUpdateActiveVehicle}
                onDeleteVehicle={handleDeleteVehicle}
              />
            )}

            {/* SEKME 4: CANLI TARİFELER */}
            {activeTab === 'prices' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-black">Canlı Tarifeler</h2>
                    <p className="text-[11px] opacity-65">
                      {fromPoint.province} akaryakıt, EV şarj &amp; KGM gişeleri
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => syncLivePrices(true)}
                    disabled={priceSyncState.loading}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${priceSyncState.loading ? 'animate-spin' : ''}`} /> Yenile
                  </button>
                </div>

                {/* Akaryakıt & EV Düzenleme */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="text-xs font-black flex items-center gap-1.5 text-emerald-400">
                    <SlidersHorizontal className="w-3.5 h-3.5" /> Yakıt &amp; Şarj Birim Fiyatları (₺)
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
                            darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* KGM Gişe Ücretleri (Aktif Aks Sınıfı) */}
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
                              darkMode ? 'bg-slate-900 border-slate-700 text-amber-300' : 'bg-white border-slate-300'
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
        </aside>
      )}

      {/* 3. CANLI NAVİGASYON ÜST YÖNLENDİRME BANDI */}
      {isNavigating && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[950] w-[calc(100vw-32px)] max-w-xl">
          <div className="rounded-2xl bg-slate-950/95 border border-emerald-500/40 text-white shadow-2xl p-3.5 flex items-center gap-3 backdrop-blur-xl">
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <NavStepIcon step={telemetry.currentStep} className="w-7 h-7" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                <span>
                  {telemetry.nextStep && Number.isFinite(telemetry.distanceToNextEventKm)
                    ? `${formatDistTr(telemetry.distanceToNextEventKm)} sonra`
                    : 'Hedefe Yaklaşıldı'}
                </span>
                <span>•</span>
                <span className="truncate">{activeOption?.shortLabel}</span>
              </div>
              <div className="text-sm font-black truncate mt-0.5">
                {telemetry.currentStep?.title || 'Yola Çıkın'}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {telemetry.currentStep?.instruction}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setVoiceEnabled((v) => !v)}
                title={voiceEnabled ? 'Sesi Kapat' : 'Türkçe Sesli Tarif'}
                className={`p-2 rounded-xl border transition ${
                  voiceEnabled
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={stopNavigation}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black"
              >
                Bitir
              </button>
            </div>
          </div>

          {/* Gişe / Feribot Geçiş Toast'ı */}
          {checkpointToast && (
            <div className="mt-2 mx-auto w-fit px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs shadow-xl flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              <span>{checkpointToast.title}</span>
              <span>+{(Number(checkpointToast.amount) || 0).toLocaleString('tr-TR')} ₺</span>
            </div>
          )}
        </div>
      )}

      {/* 4. CANLI NAVİGASYON ALT TAKSİMETRE HUD'U (KM ARTTIKÇA MALİYET YAZAR) */}
      {isNavigating && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[950] w-[calc(100vw-24px)] max-w-2xl">
          <div className="rounded-3xl bg-slate-950/95 border border-slate-800 text-white shadow-2xl p-4 space-y-3 backdrop-blur-xl">
            {/* Üst Satır: Canlı Maliyet (₺) + Kat Edilen KM + Kalan Süre */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Canlı Yol Maliyeti (Taksimetre)
                </div>
                <div className="text-3xl font-black tabular-nums text-emerald-400 leading-tight">
                  {(Number(telemetry.liveCashTotal) || 0).toLocaleString('tr-TR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                  })}{' '}
                  ₺
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-right">
                <div>
                  <div className="text-[10px] text-slate-400 font-bold">Gidilen</div>
                  <div className="text-sm font-black tabular-nums text-orange-400">
                    {formatDistTr(Number(telemetry.currentKm) || 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-bold">Kalan</div>
                  <div className="text-sm font-black tabular-nums">
                    {formatDistTr(Number(telemetry.remainingKm) || 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-bold">Süre</div>
                  <div className="text-sm font-black tabular-nums text-sky-400">
                    {formatDurationTr(Number(telemetry.remainingMin) || 0)}
                  </div>
                </div>
              </div>
            </div>

            {/* İlerleme Çubuğu (Elle de kaydırılabilir) */}
            <input
              type="range"
              min="0"
              max={Math.max(0.1, itinerary.totalDistanceKm)}
              step="0.1"
              value={currentKm}
              onChange={(e) => setCurrentKm(Number(e.target.value))}
              className="w-full accent-orange-500 h-1.5"
            />

            {/* Alt Kırılım & Sürüş Kontrolleri */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 tabular-nums">
                  Yakıt/Km:{' '}
                  <b className="text-emerald-400">
                    {Math.round(Number(telemetry.liveFuelOrMeterCost) || 0).toLocaleString('tr-TR')} ₺
                  </b>
                </span>
                <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 tabular-nums">
                  Gişe/Bilet:{' '}
                  <b className="text-amber-400">
                    {Math.round(
                      (Number(telemetry.liveTollAndFerryCost) || 0) +
                        (Number(telemetry.liveTicketCost) || 0) +
                        (Number(telemetry.liveParkingCost) || 0)
                    ).toLocaleString('tr-TR')}{' '}
                    ₺
                  </b>
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    stopRealGpsTracking();
                    setIsSimulating((s) => !s);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 ${
                    isSimulating ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 text-white'
                  }`}
                >
                  {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isSimulating ? 'Duraklat' : 'Sür'}
                </button>

                <button
                  type="button"
                  onClick={toggleRealGpsTracking}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 border ${
                    isRealGpsTracking
                      ? 'bg-sky-600 border-sky-400 text-white'
                      : 'bg-slate-900 border-slate-700 text-sky-400'
                  }`}
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {isRealGpsTracking ? 'GPS Aktif' : 'Gerçek GPS'}
                </button>

                <select
                  value={simSpeed}
                  onChange={(e) => setSimSpeed(Number(e.target.value))}
                  aria-label="Simülasyon Hızı"
                  className="px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-black text-slate-200 outline-none"
                >
                  <option value={1}>1x</option>
                  <option value={10}>10x</option>
                  <option value={30}>30x</option>
                  <option value={80}>80x</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setCurrentKm(0);
                    setIsSimulating(false);
                  }}
                  title="Sıfırla"
                  className="p-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowAnimModal(true)}
                  title="Animasyon / GIF Dışa Aktar"
                  className="p-1.5 rounded-xl bg-orange-600/20 border border-orange-500/40 text-orange-400 hover:bg-orange-600 hover:text-white"
                >
                  <Film className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. TAM ANİMASYON STÜDYOSU MODALI (GIF / MP4 / WEBM) */}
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

      {/* 6. DETAYLI MALİYET & TERMAL FİŞ MODALI */}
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
                <div className="flex items-center justify-between text-[11px] text-sky-400">
                  <span>Lastik + Bakım + Amortisman</span>
                  <span>+{activeOption.ownershipCost.toLocaleString('tr-TR')} ₺</span>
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
