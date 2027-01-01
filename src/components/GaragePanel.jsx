import React, { useState, useMemo, useEffect } from 'react';
import {
  Car,
  Truck,
  Bus,
  Zap,
  Bike,
  Plus,
  Trash2,
  CheckCircle2,
  Weight,
  Disc,
  Fuel,
  Save,
  Search,
  Globe,
  Loader2,
  Wrench,
  ExternalLink,
  Bell,
  BookOpen,
  Gauge,
  Mountain,
  RotateCcw,
  Sliders,
  Pencil,
  X,
  Play,
  Activity,
  ChevronDown,
  ChevronUp,
  Clock
} from 'lucide-react';
import {
  VEHICLE_DATABASE,
  VEHICLE_BRAND_CATEGORIES,
  TIRE_CATALOG,
  getAllVehicleCatalogEntries
} from '../data/turkeyData';
import {
  createVehicleFromCatalog,
  normalizeVehicleRecord,
  computeVehicleDrivvoAnalytics,
  resolveEffectiveVehicleForNav
} from '../utils/storage';
import { computeVehicleTireAndOwnership } from '../utils/routeCalculator';
import {
  TRANSMISSION_PROFILES,
  SHIFT_STYLES,
  inferDefaultPhysicsConfig,
  getGearSpeedBands,
  computeLivePhysicsConsumption,
  lookupModelDrivetrainSpec,
  buildSpeedGearRpmFuelTable
} from '../utils/vehiclePhysicsEngine';
import {
  formatReplayClock,
  buildTelemetryEvents
} from '../utils/tripReplayEngine';
import VehicleDrivvoPanel from './VehicleDrivvoPanel';

const ALL_CATALOG = getAllVehicleCatalogEntries();

function parseDecimalInput(raw, fallback) {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(',', '.');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Number(num.toFixed(2));
}

async function fetchGoogleFuelConsumption({ query, category = 'car', fuel = 'benzin' }) {
  const q = String(query || '').trim();
  if (q.length < 2) {
    return {
      ok: false,
      text: 'Önce en azından Marka ve Model yazın (örn. Ford Fiesta 1.4 TDCi).'
    };
  }
  const localSpec = lookupModelDrivetrainSpec({ query: q, vehicleType: category, fuel });
  try {
    const qs = new URLSearchParams({ q, category, fuel });
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(`/api/vehicle/lookup?${qs.toString()}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (data?.ok) {
        const rpm100 = data.rpmAt100Kmh || localSpec.rpmAt100Kmh;
        const trans = data.transmission || localSpec.transmission;
        const unit = (data.fuel || fuel)?.includes('elektrik') ? 'kWh/100km' : 'L/100km';
        return {
          ok: true,
          cityCons: data.cityCons,
          highwayCons: data.highwayCons,
          realWorldCityCons: data.realWorldCityCons ?? data.cityCons,
          realWorldHighwayCons: data.realWorldHighwayCons ?? data.highwayCons,
          factoryCityCons: data.factoryCityCons ?? localSpec.factoryCityCons,
          factoryHighwayCons: data.factoryHighwayCons ?? localSpec.factoryHighwayCons,
          transmission: trans,
          rpmAt100Kmh: rpm100,
          rpmAt120Kmh: data.rpmAt120Kmh || Math.round(rpm100 * 1.2),
          drivetrainNote: data.drivetrainNote || localSpec.drivetrainNote,
          fuel: data.fuel || fuel,
          category: data.category || category,
          axleClass: data.axleClass,
          tireCount: data.tireCount,
          text: `${data.source}: Gerçek Ş.İçi ${data.cityCons} / U.Yol ${data.highwayCons} ${unit} · 100 km/s ≈ ${rpm100.toLocaleString('tr-TR')} d/d`,
          googleUrl: data.googleSearchUrl,
          googleRpmUrl: data.googleRpmSearchUrl || localSpec.googleRpmSearchUrl
        };
      }
    }
  } catch {
    // İstemci tarafı gerçek test + vites/RPM veritabanı yedeği (Vercel statik dağıtım için!)
  }

  const unit = localSpec.fuel?.includes('elektrik') ? 'kWh/100km' : 'L/100km';
  return {
    ok: true,
    cityCons: localSpec.realWorldCityCons,
    highwayCons: localSpec.realWorldHighwayCons,
    realWorldCityCons: localSpec.realWorldCityCons,
    realWorldHighwayCons: localSpec.realWorldHighwayCons,
    factoryCityCons: localSpec.factoryCityCons,
    factoryHighwayCons: localSpec.factoryHighwayCons,
    transmission: localSpec.transmission,
    rpmAt100Kmh: localSpec.rpmAt100Kmh,
    rpmAt120Kmh: localSpec.rpmAt120Kmh,
    drivetrainNote: localSpec.drivetrainNote,
    fuel: localSpec.fuel,
    category,
    text: `${localSpec.source}: Gerçek Ş.İçi ${localSpec.realWorldCityCons} / U.Yol ${localSpec.realWorldHighwayCons} ${unit} · 100 km/s ≈ ${localSpec.rpmAt100Kmh.toLocaleString('tr-TR')} d/d`,
    googleUrl: `https://www.google.com/search?q=${encodeURIComponent(`${q} gerçek yakıt tüketimi kullanıcı yorumları`)}`,
    googleRpmUrl: localSpec.googleRpmSearchUrl
  };
}

function getBrandsForCategory(catId) {
  const all = Object.keys(VEHICLE_DATABASE);
  if (catId === 'ev') return VEHICLE_BRAND_CATEGORIES.ev.filter((b) => VEHICLE_DATABASE[b]);
  if (catId === 'van') return VEHICLE_BRAND_CATEGORIES.van.filter((b) => VEHICLE_DATABASE[b]);
  if (catId === 'moto') return VEHICLE_BRAND_CATEGORIES.moto.filter((b) => VEHICLE_DATABASE[b]);
  if (catId === 'truck') return VEHICLE_BRAND_CATEGORIES.truck.filter((b) => VEHICLE_DATABASE[b]);
  if (catId === 'bus') return VEHICLE_BRAND_CATEGORIES.bus.filter((b) => VEHICLE_DATABASE[b]);
  const nonCar = new Set([
    ...VEHICLE_BRAND_CATEGORIES.ev,
    ...VEHICLE_BRAND_CATEGORIES.van,
    ...VEHICLE_BRAND_CATEGORIES.moto,
    ...VEHICLE_BRAND_CATEGORIES.truck,
    ...VEHICLE_BRAND_CATEGORIES.bus
  ]);
  return all.filter((b) => !nonCar.has(b));
}

export default function GaragePanel({
  vehicles,
  activeVehicle,
  calculationResult,
  darkMode,
  initialSubMode = null,
  onClearInitialSubMode,
  onSelectVehicle,
  onAddVehicle,
  onUpdateActiveVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onReloadTripRoute,
  onReplayTrip
}) {
  const [garageMode, setGarageMode] = useState(initialSubMode || 'vehicles'); // 'vehicles' | 'trips' | 'drivvo'
  const [expandedLogTripId, setExpandedLogTripId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addMode, setAddMode] = useState('catalog'); // 'catalog' | 'manual'
  const [showPhysicsPanel, setShowPhysicsPanel] = useState(true);

  useEffect(() => {
    if (initialSubMode) {
      setGarageMode(initialSubMode);
      setShowAddForm(false);
      if (onClearInitialSubMode) onClearInitialSubMode();
    }
  }, [initialSubMode, onClearInitialSubMode]);

  // Katalog arama & seçim state
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catFilter, setCatFilter] = useState('car'); // 'car' | 'ev' | 'van' | 'moto' | 'truck' | 'bus'
  const [brand, setBrand] = useState('Ford');
  const [model, setModel] = useState('Fiesta');
  const [yearGroup, setYearGroup] = useState('2009–2017 (Mk7 / Mk7.5)');
  const [engineId, setEngineId] = useState('fiesta_mk7_14_tdci');
  const [nickname, setNickname] = useState('');
  const [customAxle, setCustomAxle] = useState(1);
  const [customTireSize, setCustomTireSize] = useState('205/55 R16');
  const [customTireCount, setCustomTireCount] = useState(4);
  const [customCargoTons, setCustomCargoTons] = useState(0);
  const [customCityCons, setCustomCityCons] = useState('5.1');
  const [customHwyCons, setCustomHwyCons] = useState('3.6');
  const [catLookupBusy, setCatLookupBusy] = useState(false);
  const [catLookupInfo, setCatLookupInfo] = useState(null);

  // Manuel Araç Ekleme + Google/Web Yakıt Tüketimi Arama State
  const [manBrand, setManBrand] = useState('');
  const [manModel, setManModel] = useState('');
  const [manYear, setManYear] = useState('2020');
  const [manEngine, setManEngine] = useState('');
  const [manCategory, setManCategory] = useState('car');
  const [manFuel, setManFuel] = useState('benzin');
  const [manCityCons, setManCityCons] = useState('7.2');
  const [manHwyCons, setManHwyCons] = useState('5.1');
  const [manAxle, setManAxle] = useState(1);
  const [manTireCount, setManTireCount] = useState(4);
  const [manLookupBusy, setManLookupBusy] = useState(false);
  const [manLookupInfo, setManLookupInfo] = useState(null);

  // Kayıtlı Araç Düzenleme State (Garajdaki herhangi bir aracın tüketimi ve bilgileri düzenlenebilir!)
  const [editingVehicleId, setEditingVehicleId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editLookupBusy, setEditLookupBusy] = useState(false);
  const [editLookupInfo, setEditLookupInfo] = useState(null);

  // Aktif Araç Hızlı Yakıt Tüketimi Düzenleyici State
  const [quickCityCons, setQuickCityCons] = useState(String(activeVehicle.cityCons ?? ''));
  const [quickHwyCons, setQuickHwyCons] = useState(String(activeVehicle.highwayCons ?? ''));
  const [quickLookupBusy, setQuickLookupBusy] = useState(false);
  const [quickLookupInfo, setQuickLookupInfo] = useState(null);

  useEffect(() => {
    setQuickCityCons(String(activeVehicle.cityCons ?? ''));
    setQuickHwyCons(String(activeVehicle.highwayCons ?? ''));
    setQuickLookupInfo(null);
  }, [activeVehicle.id, activeVehicle.cityCons, activeVehicle.highwayCons]);

  const [notice, setNotice] = useState('');

  const availableBrands = useMemo(() => getBrandsForCategory(catFilter), [catFilter]);

  const searchHits = useMemo(() => {
    const q = catalogSearch.trim().toLocaleLowerCase('tr-TR');
    if (q.length < 2) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return ALL_CATALOG.filter((e) => tokens.every((t) => e.searchText.includes(t))).slice(0, 8);
  }, [catalogSearch]);

  const applyCatalogDefaults = (b, m, y, eId) => {
    const eng =
      VEHICLE_DATABASE[b]?.[m]?.[y]?.find((x) => x.id === eId) ||
      VEHICLE_DATABASE[b]?.[m]?.[y]?.[0];
    if (!eng) return;
    setCustomAxle(eng.axleClass || (eng.vehicleType === 'moto' ? 6 : 1));
    const vType = eng.vehicleType || (eng.fuel?.includes('elektrik') ? 'ev' : 'car');
    const tirePreset =
      TIRE_CATALOG.find((t) => t.size === eng.tireSize) ||
      TIRE_CATALOG.find((t) => t.category === vType) ||
      TIRE_CATALOG.find((t) => t.size === '205/55 R16');
    setCustomTireSize(eng.tireSize || tirePreset?.size || '205/55 R16');
    setCustomTireCount(eng.tireCount ?? tirePreset?.count ?? (vType === 'moto' ? 2 : 4));
    setCustomCargoTons(eng.defaultPayloadTons ?? 0);
    setCustomCityCons(String(eng.city ?? 6.5));
    setCustomHwyCons(String(eng.highway ?? 4.8));
    setCatLookupInfo(null);
  };

  const handleCategoryChange = (nextCat) => {
    setCatFilter(nextCat);
    const brands = getBrandsForCategory(nextCat);
    if (!brands.length) return;
    const b = brands[0];
    const m = Object.keys(VEHICLE_DATABASE[b])[0];
    const y = Object.keys(VEHICLE_DATABASE[b][m])[0];
    const eId = VEHICLE_DATABASE[b][m][y][0].id;
    setBrand(b);
    setModel(m);
    setYearGroup(y);
    setEngineId(eId);
    applyCatalogDefaults(b, m, y, eId);
  };

  const handlePickSearchHit = (hit) => {
    setBrand(hit.brand);
    setModel(hit.model);
    setYearGroup(hit.yearGroup);
    setEngineId(hit.engine.id);
    applyCatalogDefaults(hit.brand, hit.model, hit.yearGroup, hit.engine.id);
    setCatalogSearch('');
    setNotice(`Seçildi: ${hit.brand} ${hit.model} (${hit.engine.name})`);
  };

  const handleLookupCatalogFuel = async () => {
    const eng =
      VEHICLE_DATABASE[brand]?.[model]?.[yearGroup]?.find((x) => x.id === engineId) ||
      VEHICLE_DATABASE[brand]?.[model]?.[yearGroup]?.[0];
    const q = `${brand} ${model} ${yearGroup} ${eng?.name || ''}`.trim();
    setCatLookupBusy(true);
    setCatLookupInfo(null);
    const res = await fetchGoogleFuelConsumption({
      query: q,
      category: eng?.vehicleType || catFilter,
      fuel: eng?.fuel || 'benzin'
    });
    if (res.ok) {
      setCustomCityCons(String(res.cityCons));
      setCustomHwyCons(String(res.highwayCons));
    }
    setCatLookupInfo(res);
    setCatLookupBusy(false);
  };

  const handleSaveCatalogVehicle = (e) => {
    e.preventDefault();
    const base = createVehicleFromCatalog(brand, model, yearGroup, engineId, nickname);
    const tirePreset = TIRE_CATALOG.find((t) => t.size === customTireSize);
    const finalVeh = normalizeVehicleRecord({
      ...base,
      cityCons: parseDecimalInput(customCityCons, base.cityCons),
      highwayCons: parseDecimalInput(customHwyCons, base.highwayCons),
      axleClass: Number(customAxle) || base.axleClass,
      tireSize: customTireSize || base.tireSize,
      tireCount: Number(customTireCount) || base.tireCount,
      tireUnitPrice: tirePreset ? tirePreset.unitPrice : base.tireUnitPrice,
      tireLifeKm: tirePreset ? tirePreset.lifeKm : base.tireLifeKm,
      cargoTons: Math.max(0, Number(customCargoTons) || 0)
    });
    onAddVehicle(finalVeh);
    setNickname('');
    setShowAddForm(false);
    setNotice(`"${finalVeh.nickname}" garajınıza kaydedildi ve aktif seçildi.`);
  };

  // GOOGLE / WEB'DEN MANUEL ARAÇ YAKIT TÜKETİMİ ÇEKME
  const handleLookupManualFuel = async () => {
    const q = `${manBrand} ${manModel} ${manYear} ${manEngine}`.trim();
    setManLookupBusy(true);
    setManLookupInfo(null);
    const res = await fetchGoogleFuelConsumption({
      query: q,
      category: manCategory,
      fuel: manFuel
    });
    if (res.ok) {
      setManCityCons(String(res.cityCons));
      setManHwyCons(String(res.highwayCons));
      if (res.fuel) setManFuel(res.fuel);
      if (res.category) setManCategory(res.category);
      if (res.axleClass) setManAxle(res.axleClass);
      if (res.tireCount) setManTireCount(res.tireCount);
    }
    setManLookupInfo(res);
    setManLookupBusy(false);
  };

  const handleSaveManualVehicle = (e) => {
    e.preventDefault();
    const bName = manBrand.trim() || 'Özel Araç';
    const mName = manModel.trim() || 'Model';
    const vType = manCategory;
    const tirePreset =
      TIRE_CATALOG.find((t) => t.category === vType) ||
      TIRE_CATALOG.find((t) => t.size === '205/55 R16');
    const finalVeh = normalizeVehicleRecord({
      id: `veh_man_${Date.now()}`,
      nickname: nickname.trim() || `${bName} ${mName} (${manYear})`,
      brand: bName,
      model: mName,
      yearGroup: manYear || '2020',
      engineId: 'manual_custom',
      engineName: manEngine.trim() || `${manFuel.toUpperCase()} Manuel`,
      vehicleType: vType,
      fuel: manFuel,
      cityCons: parseDecimalInput(manCityCons, 7.0),
      highwayCons: parseDecimalInput(manHwyCons, 5.2),
      axleClass: Number(manAxle) || (vType === 'moto' ? 6 : 1),
      maxPayloadTons: vType === 'truck' ? 26 : vType === 'bus' ? 5 : vType === 'van' ? 2 : vType === 'moto' ? 0.2 : 1,
      cargoTons: 0,
      extraLPerTon: vType === 'truck' ? 0.42 : vType === 'bus' ? 0.55 : 0.65,
      tireCount: Number(manTireCount) || (vType === 'moto' ? 2 : 4),
      tireSize: tirePreset?.size || '205/55 R16',
      tireUnitPrice: tirePreset?.unitPrice || 4150,
      tireLifeKm: tirePreset?.lifeKm || 45000
    });
    onAddVehicle(finalVeh);
    setNickname('');
    setManBrand('');
    setManModel('');
    setManEngine('');
    setShowAddForm(false);
    setNotice(`Manuel araç "${finalVeh.nickname}" garajınıza kaydedildi.`);
  };

  // KAYITLI ARAÇ DÜZENLEME İŞLEMLERİ
  const commitVehicleUpdate = (vehId, patch) => {
    if (onUpdateVehicle) {
      onUpdateVehicle(vehId, patch);
    } else if (vehId === activeVehicle.id && onUpdateActiveVehicle) {
      onUpdateActiveVehicle(patch);
    }
  };

  const handleStartEditVehicle = (v) => {
    if (editingVehicleId === v.id) {
      setEditingVehicleId(null);
      setEditForm(null);
      setEditLookupInfo(null);
      return;
    }
    const phys = inferDefaultPhysicsConfig(v);
    setEditingVehicleId(v.id);
    setEditLookupInfo(null);
    setShowAddForm(false);
    setEditForm({
      nickname: v.nickname || '',
      brand: v.brand || '',
      model: v.model || '',
      yearGroup: v.yearGroup || '',
      engineName: v.engineName || '',
      vehicleType: v.vehicleType || 'car',
      fuel: v.fuel || 'benzin',
      cityCons: String(v.cityCons ?? 6.5),
      highwayCons: String(v.highwayCons ?? 4.8),
      transmission: phys.transmission || 'manual_5',
      rpmAt100Kmh: String(phys.rpmAt100Kmh || 2400),
      axleClass: Number(v.axleClass) || 1,
      tireCount: Number(v.tireCount) || 4,
      tireSize: v.tireSize || '205/55 R16'
    });
  };

  const handleLookupEditVehicleFuel = async () => {
    if (!editForm) return;
    const q = `${editForm.brand} ${editForm.model} ${editForm.yearGroup} ${editForm.engineName}`.trim() || editForm.nickname;
    setEditLookupBusy(true);
    setEditLookupInfo(null);
    const res = await fetchGoogleFuelConsumption({
      query: q,
      category: editForm.vehicleType,
      fuel: editForm.fuel
    });
    if (res.ok) {
      setEditForm((prev) =>
        prev
          ? {
              ...prev,
              cityCons: String(res.cityCons),
              highwayCons: String(res.highwayCons),
              fuel: res.fuel || prev.fuel,
              transmission: res.transmission || prev.transmission,
              rpmAt100Kmh: res.rpmAt100Kmh ? String(res.rpmAt100Kmh) : prev.rpmAt100Kmh
            }
          : prev
      );
    }
    setEditLookupInfo(res);
    setEditLookupBusy(false);
  };

  const handleSaveVehicleEdit = (e) => {
    e.preventDefault();
    if (!editingVehicleId || !editForm) return;
    const targetVeh = vehicles.find((x) => x.id === editingVehicleId);
    const existingPhys = inferDefaultPhysicsConfig(targetVeh || {});
    const nextCity = parseDecimalInput(editForm.cityCons, targetVeh?.cityCons || 6.5);
    const nextHwy = parseDecimalInput(editForm.highwayCons, targetVeh?.highwayCons || 4.8);
    const parsedRpm100 = Math.round(
      Math.max(1000, Math.min(9500, parseDecimalInput(editForm.rpmAt100Kmh, existingPhys.rpmAt100Kmh || 2400)))
    );
    const consChanged =
      !targetVeh ||
      Math.abs(nextCity - Number(targetVeh.cityCons || 0)) > 0.001 ||
      Math.abs(nextHwy - Number(targetVeh.highwayCons || 0)) > 0.001;
    const vType = editForm.vehicleType || targetVeh?.vehicleType || 'car';
    const nextNick =
      editForm.nickname.trim() ||
      `${editForm.brand.trim() || 'Araç'} ${editForm.model.trim() || ''}`.trim();

    const patch = {
      nickname: nextNick,
      brand: editForm.brand.trim() || targetVeh?.brand || 'Özel Araç',
      model: editForm.model.trim() || targetVeh?.model || 'Model',
      yearGroup: editForm.yearGroup.trim() || targetVeh?.yearGroup || '2020',
      engineName: editForm.engineName.trim() || targetVeh?.engineName || 'Özel Motor',
      vehicleType: vType,
      fuel: editForm.fuel || 'benzin',
      cityCons: nextCity,
      highwayCons: nextHwy,
      axleClass: Number(editForm.axleClass) || (vType === 'moto' ? 6 : 1),
      tireCount: Number(editForm.tireCount) || (vType === 'moto' ? 2 : 4),
      tireSize: editForm.tireSize.trim() || targetVeh?.tireSize || '205/55 R16',
      physicsConfig: {
        ...existingPhys,
        transmission: editForm.transmission || existingPhys.transmission,
        rpmAt100Kmh: parsedRpm100
      }
    };
    if (consChanged) {
      patch.useRealFuelInNav = false;
    }

    commitVehicleUpdate(editingVehicleId, patch);
    setEditingVehicleId(null);
    setEditForm(null);
    setEditLookupInfo(null);
    const unit = patch.fuel.includes('elektrik') ? 'kWh' : 'L';
    const tLabel = TRANSMISSION_PROFILES[patch.physicsConfig.transmission]?.shortLabel || '5M';
    setNotice(
      `"${patch.nickname}" güncellendi — Ş.İçi ${nextCity} / U.Yol ${nextHwy} ${unit} · ${tLabel} · 100 km/s = ${parsedRpm100.toLocaleString('tr-TR')} d/d.`
    );
  };

  // AKTİF ARAÇ HIZLI TÜKETİM KAYDET & GOOGLE'DAN ÇEK
  const handleQuickSaveActiveCons = () => {
    const nextCity = parseDecimalInput(quickCityCons, activeVehicle.cityCons || 6.5);
    const nextHwy = parseDecimalInput(quickHwyCons, activeVehicle.highwayCons || 4.8);
    onUpdateActiveVehicle({
      cityCons: nextCity,
      highwayCons: nextHwy,
      useRealFuelInNav: false
    });
    const unit = activeVehicle.fuel?.includes('elektrik') ? 'kWh' : 'L';
    setNotice(
      `"${activeVehicle.nickname}" tüketimi güncellendi: Ş.İçi ${nextCity} / Uzun Yol ${nextHwy} ${unit}/100km.`
    );
  };

  const handleQuickGoogleLookupActive = async () => {
    const q = `${activeVehicle.brand || ''} ${activeVehicle.model || ''} ${activeVehicle.yearGroup || ''} ${
      activeVehicle.engineName || ''
    }`.trim() || activeVehicle.nickname;
    setQuickLookupBusy(true);
    setQuickLookupInfo(null);
    const res = await fetchGoogleFuelConsumption({
      query: q,
      category: activeVehicle.vehicleType || 'car',
      fuel: activeVehicle.fuel || 'benzin'
    });
    if (res.ok) {
      setQuickCityCons(String(res.cityCons));
      setQuickHwyCons(String(res.highwayCons));
      const existingPhys = inferDefaultPhysicsConfig(activeVehicle);
      onUpdateActiveVehicle({
        cityCons: res.cityCons,
        highwayCons: res.highwayCons,
        useRealFuelInNav: false,
        physicsConfig: {
          ...existingPhys,
          transmission: res.transmission || existingPhys.transmission,
          rpmAt100Kmh: res.rpmAt100Kmh || existingPhys.rpmAt100Kmh
        }
      });
    }
    setQuickLookupInfo(res);
    setQuickLookupBusy(false);
  };

  const activeOwnership = useMemo(
    () => computeVehicleTireAndOwnership(activeVehicle),
    [activeVehicle]
  );
  const activeDrivvo = useMemo(
    () => computeVehicleDrivvoAnalytics(activeVehicle),
    [activeVehicle]
  );
  const effectiveNavVehicle = useMemo(
    () => resolveEffectiveVehicleForNav(activeVehicle),
    [activeVehicle]
  );
  const activePhysicsCfg = useMemo(
    () => inferDefaultPhysicsConfig(activeVehicle),
    [activeVehicle]
  );
  const gearSpeedBands = useMemo(
    () => getGearSpeedBands(effectiveNavVehicle),
    [effectiveNavVehicle]
  );
  const activeSpeedRpmTable = useMemo(
    () => buildSpeedGearRpmFuelTable(effectiveNavVehicle, calculationResult?.unitPrice || 80),
    [effectiveNavVehicle, calculationResult?.unitPrice]
  );
  const editPreviewSpeedTable = useMemo(() => {
    if (!editForm) return [];
    const targetVeh = vehicles.find((x) => x.id === editingVehicleId) || activeVehicle;
    const basePhys = inferDefaultPhysicsConfig(targetVeh);
    const draftVeh = {
      ...targetVeh,
      vehicleType: editForm.vehicleType || targetVeh.vehicleType,
      fuel: editForm.fuel || targetVeh.fuel,
      cityCons: parseDecimalInput(editForm.cityCons, targetVeh.cityCons || 6.5),
      highwayCons: parseDecimalInput(editForm.highwayCons, targetVeh.highwayCons || 4.8),
      physicsConfig: {
        ...basePhys,
        transmission: editForm.transmission || basePhys.transmission,
        rpmAt100Kmh: Math.round(
          Math.max(1000, Math.min(9500, parseDecimalInput(editForm.rpmAt100Kmh, basePhys.rpmAt100Kmh || 2400)))
        )
      }
    };
    return buildSpeedGearRpmFuelTable(draftVeh, calculationResult?.unitPrice || 80);
  }, [editForm, editingVehicleId, vehicles, activeVehicle, calculationResult?.unitPrice]);
  const physicsPreviewScenarios = useMemo(() => {
    const unit = activeVehicle.fuel?.includes('elektrik') ? 'kWh' : 'L';
    const mk = (label, opts) => {
      const r = computeLivePhysicsConsumption({
        vehicle: effectiveNavVehicle,
        fuelPrice: 80,
        ...opts
      });
      return { label, val: r.instantUnitsPer100, gear: r.gearLabel, rpm: r.rpm, unit };
    };
    return [
      mk('Dur-Kalk (18 km/s)', { speedKmh: 18, accelMs2: 0.9, stopAndGoIntensity: 0.75, gradePct: 0 }),
      mk('Ekonomik (85 km/s)', { speedKmh: 85, accelMs2: 0, stopAndGoIntensity: 0, gradePct: 0 }),
      mk('Otoyol (130 km/s)', { speedKmh: 130, accelMs2: 0, stopAndGoIntensity: 0, gradePct: 0 }),
      mk('Yokuş (+%6)', { speedKmh: 75, accelMs2: 0.2, stopAndGoIntensity: 0, gradePct: 6 }),
      mk('İniş (-%5)', { speedKmh: 85, accelMs2: 0, stopAndGoIntensity: 0, gradePct: -5 })
    ];
  }, [activeVehicle.fuel, effectiveNavVehicle]);

  const modelsForBrand = Object.keys(VEHICLE_DATABASE[brand] || {});
  const yearsForModel = Object.keys(VEHICLE_DATABASE[brand]?.[model] || {});
  const enginesForYear = VEHICLE_DATABASE[brand]?.[model]?.[yearGroup] || [];

  const getVehicleIcon = (type) => {
    if (type === 'truck') return <Truck className="w-4 h-4 text-orange-400" />;
    if (type === 'bus') return <Bus className="w-4 h-4 text-sky-400" />;
    if (type === 'ev') return <Zap className="w-4 h-4 text-emerald-400" />;
    if (type === 'moto') return <Bike className="w-4 h-4 text-amber-400" />;
    if (type === 'van') return <Truck className="w-4 h-4 text-teal-400" />;
    return <Car className="w-4 h-4 text-emerald-400" />;
  };

  const inputCls = darkMode
    ? 'bg-slate-900 border-slate-700 text-white'
    : 'bg-white border-slate-300 text-slate-900';

  const handleDeleteTripLog = (tripId) => {
    onUpdateActiveVehicle({
      tripLogs: (activeVehicle.tripLogs || []).filter((t) => t.id !== tripId)
    });
  };

  const handleUpdatePhysics = (patch) => {
    onUpdateActiveVehicle({
      physicsConfig: {
        ...activePhysicsCfg,
        ...patch
      }
    });
  };

  return (
    <div className="space-y-3.5">
      {/* Üst Başlık & Araç Ekle */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black">Garajım &amp; Araç Defteri</h2>
          <p className="text-[11px] opacity-65">Araçlar, sürüş defteri, vites/devir fiziği &amp; Drivvo</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddForm((v) => !v);
            setGarageMode('vehicles');
            setNotice('');
          }}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 transition"
        >
          <Plus className="w-3.5 h-3.5" /> {showAddForm ? 'Kapat' : 'Araç Ekle'}
        </button>
      </div>

      {/* Üst 3 Alt-Görünüm Geçişi: Araçlarım | Sürüş Defteri (Geçmiş Yolculuklar) | Bakım & Masraf (Drivvo) */}
      <div className="grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => setGarageMode('vehicles')}
          className={`py-2 px-1.5 rounded-xl text-[11px] font-extrabold border flex items-center justify-center gap-1 transition ${
            garageMode === 'vehicles'
              ? 'bg-emerald-600 border-emerald-500 text-white'
              : darkMode
              ? 'bg-slate-950 border-slate-800 text-slate-300'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          <Car className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Araçlar ({vehicles.length})</span>
        </button>
        <button
          type="button"
          data-testid="garage-trips-tab"
          onClick={() => {
            setGarageMode('trips');
            setShowAddForm(false);
          }}
          className={`py-2 px-1.5 rounded-xl text-[11px] font-extrabold border flex items-center justify-center gap-1 transition ${
            garageMode === 'trips'
              ? 'bg-violet-600 border-violet-500 text-white'
              : darkMode
              ? 'bg-slate-950 border-slate-800 text-slate-300'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Defter ({activeDrivvo.tripCount})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setGarageMode('drivvo');
            setShowAddForm(false);
          }}
          className={`py-2 px-1.5 rounded-xl text-[11px] font-extrabold border flex items-center justify-center gap-1 transition ${
            garageMode === 'drivvo'
              ? 'bg-sky-600 border-sky-500 text-white'
              : darkMode
              ? 'bg-slate-950 border-slate-800 text-slate-300'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Bakım</span>
          {activeDrivvo.urgentReminderCount > 0 && (
            <span className="px-1 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[9px] font-black shrink-0">
              {activeDrivvo.urgentReminderCount}
            </span>
          )}
        </button>
      </div>

      {notice && (
        <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold">
          {notice}
        </div>
      )}

      {/* SÜRÜŞ DEFTERİ (GEÇMİŞ YOLCULUKLAR, ROTA, TÜKETİM & MALİYET ARŞİVİ) */}
      {garageMode === 'trips' && (
        <div data-testid="trip-logbook-panel" className="space-y-3">
          <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
            <span className="text-[10px] font-bold opacity-70 shrink-0">Sürüş Defteri:</span>
            <select
              value={activeVehicle.id}
              onChange={(e) => onSelectVehicle(e.target.value)}
              className={`flex-1 min-w-0 text-xs font-black bg-transparent outline-none truncate ${darkMode ? 'text-violet-300' : 'text-violet-700'}`}
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id} className="bg-slate-900 text-white">
                  {v.nickname} ({(v.tripLogs || []).length} kayıt)
                </option>
              ))}
            </select>
          </div>

          {/* Özet KPI Şeridi */}
          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className="text-[9px] opacity-65">Yolculuk</div>
              <div className="text-xs font-black text-violet-400 tabular-nums mt-0.5">{activeDrivvo.tripCount}</div>
            </div>
            <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className="text-[9px] opacity-65">Toplam KM</div>
              <div className="text-xs font-black text-sky-400 tabular-nums mt-0.5">{activeDrivvo.totalTripKm}</div>
            </div>
            <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className="text-[9px] opacity-65">Harcama</div>
              <div className="text-xs font-black text-emerald-400 tabular-nums mt-0.5">
                {activeDrivvo.totalTripCost.toLocaleString('tr-TR')} ₺
              </div>
            </div>
            <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className="text-[9px] opacity-65">Ort. Tük.</div>
              <div className="text-xs font-black text-amber-400 tabular-nums mt-0.5">
                {activeDrivvo.avgTripLPer100 ? `${activeDrivvo.avgTripLPer100}` : '—'}
              </div>
            </div>
          </div>

          {activeDrivvo.tripLogs.length === 0 ? (
            <div className={`p-4 rounded-2xl border text-center space-y-1.5 ${darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <BookOpen className="w-6 h-6 mx-auto text-violet-400 opacity-80" />
              <div className="text-xs font-black">Henüz kayıtlı sürüş yok</div>
              <p className="text-[11px] opacity-70 leading-relaxed">
                Canlı navigasyon veya serbest sürüş bittiğinde <b>&quot;Sürüş Defterine Kaydet&quot;</b> dediğiniz her yolculuğun
                rotası, gidilen km, yakıt litresi, ortalama L/100km, dur-kalk ve tahmini/gerçekleşen maliyeti burada kalıcı
                olarak saklanır.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeDrivvo.tripLogs.map((trip) => {
                const diff = Math.round((Number(trip.actualCost) || 0) - (Number(trip.plannedCost) || 0));
                const unitLabel = activeVehicle.fuel?.includes('elektrik') ? 'kWh' : 'L';
                const logSamples = Array.isArray(trip.telemetryLog) ? trip.telemetryLog : [];
                const logEvents =
                  Array.isArray(trip.telemetryEvents) && trip.telemetryEvents.length > 0
                    ? trip.telemetryEvents
                    : logSamples.length > 0
                    ? buildTelemetryEvents(logSamples, trip)
                    : [];
                const isLogExpanded = expandedLogTripId === trip.id;
                const canReloadRoute =
                  Boolean(trip.fromPoint && trip.toPoint) || logSamples.length >= 2;
                const durationLabel = trip.durationSec
                  ? formatReplayClock(trip.durationSec)
                  : trip.durationMin
                  ? `${trip.durationMin} dk`
                  : '—';
                // Mini hız profili çubukları (en fazla 28 çubuk: kırmızı/amber duruş, yeşil/mavi akış)
                const sparkBars = [];
                if (logSamples.length >= 2) {
                  const barCount = Math.min(28, logSamples.length);
                  const maxSpd = Math.max(40, ...logSamples.map((s) => Number(s.spd) || 0));
                  for (let b = 0; b < barCount; b++) {
                    const sIdx = Math.min(
                      logSamples.length - 1,
                      Math.floor((b / Math.max(1, barCount - 1)) * (logSamples.length - 1))
                    );
                    const sp = Number(logSamples[sIdx]?.spd) || 0;
                    sparkBars.push({
                      pct: Math.max(10, Math.round((sp / maxSpd) * 100)),
                      idle: sp < 3,
                      fast: sp >= 75,
                      spd: sp,
                      t: logSamples[sIdx]?.t || 0
                    });
                  }
                }
                return (
                  <div
                    key={trip.id}
                    data-testid="saved-trip-card"
                    className={`p-3 rounded-2xl border space-y-2 ${
                      darkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300">
                            {trip.date} {trip.time || ''}
                          </span>
                          {trip.isFreeDrive && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                              Serbest Sürüş
                            </span>
                          )}
                          {logSamples.length >= 2 ? (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                              {trip.recordedViaGps ? 'GPS Log' : 'Sürüş Logu'} · {logSamples.length} nokta
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-700/40 text-slate-300">
                              Özet Kayıt
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-black mt-1 leading-snug">
                          {trip.from} <span className="text-emerald-400">→</span> {trip.to}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTripLog(trip.id)}
                        title="Kaydı Sil"
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white transition shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                      <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="opacity-65">Gerçekleşen</div>
                        <div className="text-xs font-black text-emerald-400 tabular-nums">
                          {Number(trip.actualCost || 0).toLocaleString('tr-TR')} ₺
                        </div>
                        {!trip.isFreeDrive && trip.plannedCost > 0 && (
                          <div className={`text-[9px] font-bold ${diff > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                            Tahmin: {trip.plannedCost} ₺ ({diff >= 0 ? `+${diff}` : diff} ₺)
                          </div>
                        )}
                      </div>
                      <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="opacity-65">Mesafe &amp; Süre</div>
                        <div className="text-xs font-black text-sky-400 tabular-nums">
                          {trip.drivenKm} km
                        </div>
                        <div className="text-[9px] opacity-70 tabular-nums">
                          {durationLabel}
                          {trip.avgSpeedKmh ? ` · ${trip.avgSpeedKmh} km/s` : ''}
                        </div>
                      </div>
                      <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="opacity-65">Yakıt &amp; Ort.</div>
                        <div className="text-xs font-black text-amber-400 tabular-nums">
                          {trip.avgLPer100 ? `${trip.avgLPer100} ${unitLabel}/100` : `${trip.fuelCost || 0} ₺`}
                        </div>
                        <div className="text-[9px] opacity-70">
                          {trip.fuelLiters ? `${trip.fuelLiters} ${unitLabel}` : `Gişe: ${trip.tollCost || 0} ₺`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-[10px] opacity-80">
                      <span>Yakıt: <b>{trip.fuelCost || 0} ₺</b></span>
                      <span>Gişe: <b>{trip.tollCost || 0} ₺</b></span>
                      {Number(trip.totalWearCost) > 0 && (
                        <span
                          className="text-sky-300"
                          title={`Lastik: ${trip.tireWearCost || 0} ₺ · Yağ/Bakım: ${trip.maintWearCost || 0} ₺ · Araç Eskime: ${trip.depWearCost || 0} ₺`}
                        >
                          Yıpranma: <b>+{Number(trip.totalWearCost).toLocaleString('tr-TR')} ₺</b>
                        </span>
                      )}
                      {Number(trip.maxSpeedKmh) > 0 && <span>Maks: <b>{trip.maxSpeedKmh} km/s</b></span>}
                      {Number(trip.stopAndGoCount) > 0 && <span>Dur-Kalk: <b>{trip.stopAndGoCount}</b></span>}
                      {Number(trip.idleSeconds) >= 10 && (
                        <span>
                          Rölanti:{' '}
                          <b>
                            {trip.idleSeconds >= 60
                              ? `${Math.round(trip.idleSeconds / 60)} dk`
                              : `${trip.idleSeconds} sn`}
                          </b>
                        </span>
                      )}
                    </div>

                    {/* Aksiyon Çubuğu: Seyahati Yeniden Oynat · Sürüş Logu · Rotayı Yeniden Kullan */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-800/60">
                      {onReplayTrip && (
                        <button
                          type="button"
                          data-testid="replay-trip-btn"
                          onClick={() => onReplayTrip(trip)}
                          className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[10.5px] font-black flex items-center gap-1 shadow-sm transition"
                        >
                          <Play className="w-3 h-3 fill-current" /> Seyahati Oynat
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid="toggle-trip-log-btn"
                        onClick={() => setExpandedLogTripId(isLogExpanded ? null : trip.id)}
                        className={`px-2 py-1.5 rounded-lg text-[10.5px] font-extrabold border flex items-center gap-1 transition ${
                          isLogExpanded
                            ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                            : darkMode
                            ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                            : 'bg-slate-100 border-slate-300 text-slate-700'
                        }`}
                      >
                        <Activity className="w-3 h-3" />
                        Sürüş Logu
                        {isLogExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>

                      {onReloadTripRoute && canReloadRoute && (
                        <button
                          type="button"
                          data-testid="reload-trip-route-btn"
                          onClick={() => onReloadTripRoute(trip)}
                          className="px-2 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-300 hover:text-white text-[10.5px] font-extrabold flex items-center gap-1 transition ml-auto"
                        >
                          <RotateCcw className="w-3 h-3" /> Rotayı Yeniden Kullan
                        </button>
                      )}
                    </div>

                    {/* AÇILIR GERÇEK SÜRÜŞ LOGU & HIZ PROFİLİ */}
                    {isLogExpanded && (
                      <div
                        data-testid="trip-log-detail-panel"
                        className={`p-2.5 rounded-xl border space-y-2 text-[10px] ${
                          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {/* Hız Profili Çubuk Grafiği (Durdu vs Hızlı Gitti) */}
                        {sparkBars.length > 0 && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[9px] font-bold opacity-75">
                              <span>Hız &amp; Duruş Profili (00:00 → {durationLabel})</span>
                              <span>Maks {trip.maxSpeedKmh || 0} km/s</span>
                            </div>
                            <div className="h-9 flex items-end gap-[2px] px-1 pt-1 rounded-lg bg-slate-950/80 border border-slate-800">
                              {sparkBars.map((bar, idx) => (
                                <div
                                  key={idx}
                                  title={`${formatReplayClock(bar.t)} · ${bar.spd} km/s`}
                                  style={{ height: `${bar.pct}%` }}
                                  className={`flex-1 rounded-t-sm ${
                                    bar.idle
                                      ? 'bg-amber-500/80'
                                      : bar.fast
                                      ? 'bg-sky-400'
                                      : 'bg-emerald-400'
                                  }`}
                                />
                              ))}
                            </div>
                            <div className="flex items-center gap-3 text-[8.5px] opacity-70">
                              <span className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" /> Durdu / Rölanti
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-xs bg-emerald-400 inline-block" /> Normal Seyir
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-xs bg-sky-400 inline-block" /> Hızlı Seyir (75+)
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Zaman Damgalı Olay Günlüğü */}
                        <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                          {logEvents.length > 0 ? (
                            logEvents.map((ev, i) => (
                              <div
                                key={`${ev.t}_${i}`}
                                className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/60 last:border-b-0"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono text-[9px] font-bold shrink-0">
                                    {formatReplayClock(ev.t)}
                                  </span>
                                  <span
                                    className={`font-bold truncate ${
                                      ev.type === 'stop'
                                        ? 'text-amber-300'
                                        : ev.type === 'peak'
                                        ? 'text-sky-300'
                                        : ev.type === 'toll'
                                        ? 'text-rose-300'
                                        : 'text-slate-200'
                                    }`}
                                  >
                                    {ev.label}
                                  </span>
                                </div>
                                <span className="opacity-70 font-mono text-[9px] shrink-0">{ev.detail}</span>
                              </div>
                            ))
                          ) : (
                            <div className="space-y-1 text-[10px] opacity-80">
                              <div className="flex items-center gap-1.5">
                                <Clock className="w-3 h-3 text-violet-400 shrink-0" />
                                <span>
                                  Özet kayıt ({trip.drivenKm} km · {durationLabel} · Dur-Kalk: {trip.stopAndGoCount || 0} · Rölanti:{' '}
                                  {Math.round((trip.idleSeconds || 0) / 60)} dk).
                                </span>
                              </div>
                              <div className="text-[9.5px] text-emerald-300/90">
                                <b>&quot;Seyahati Oynat&quot;</b> ile bu seyahati gerçek süreyle haritada yeniden izleyebilirsiniz. Bundan sonraki tüm GPS sürüşleriniz saniye saniye detaylı loglanır.
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DRIVVO GÖRÜNÜMÜ — AKTİF ARACA ÖZEL BAKIM, LASTİK ESKİME PAYI, TAKVİM, HATIRLATICI */}
      {garageMode === 'drivvo' && (
        <div className="space-y-3">
          {/* Araç Seçici Çubuk (Her araç ayrı ayrı hesaplanır!) */}
          <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
            <span className="text-[10px] font-bold opacity-70 shrink-0">Hesaplanan Araç:</span>
            <select
              value={activeVehicle.id}
              onChange={(e) => onSelectVehicle(e.target.value)}
              className={`flex-1 min-w-0 text-xs font-black bg-transparent outline-none truncate ${darkMode ? 'text-emerald-400' : 'text-emerald-700'}`}
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id} className="bg-slate-900 text-white">
                  {v.nickname}
                </option>
              ))}
            </select>
          </div>

          <VehicleDrivvoPanel
            key={activeVehicle.id}
            vehicle={activeVehicle}
            darkMode={darkMode}
            onUpdateVehicle={onUpdateActiveVehicle}
          />
        </div>
      )}

      {/* ARAÇLARIM & YENİ ARAÇ EKLEME GÖRÜNÜMÜ */}
      {garageMode === 'vehicles' && (
        <>
          {showAddForm && (
            <div
              className={`p-3.5 rounded-2xl border space-y-3 ${
                darkMode ? 'bg-slate-950/90 border-slate-700' : 'bg-slate-50 border-slate-300'
              }`}
            >
              {/* Katalogdan Seç vs Manuel Ekle (Google'dan Yakıt Çek) */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAddMode('catalog')}
                  className={`py-1.5 rounded-xl text-[11px] font-black border transition ${
                    addMode === 'catalog'
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : darkMode
                      ? 'bg-slate-900 border-slate-800 text-slate-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  Katalogdan Seç (200+ Araç)
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('manual')}
                  className={`py-1.5 rounded-xl text-[11px] font-black border transition flex items-center justify-center gap-1 ${
                    addMode === 'manual'
                      ? 'bg-sky-600 border-sky-500 text-white'
                      : darkMode
                      ? 'bg-slate-900 border-slate-800 text-slate-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" /> Manuel + Google Yakıt
                </button>
              </div>

              {addMode === 'catalog' ? (
                <form onSubmit={handleSaveCatalogVehicle} className="space-y-2.5">
                  {/* HIZLI MARKA / MODEL / MOTOR ARAMA */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 opacity-55 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="Hızlı ara: Fiesta, Tesla, PCX, Doblo, Clio, F-MAX..."
                      className={`w-full pl-8 pr-2.5 py-2 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                    />
                    {searchHits.length > 0 && (
                      <div
                        className={`absolute left-0 right-0 z-50 mt-1 rounded-xl border shadow-2xl max-h-48 overflow-y-auto ${
                          darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
                        }`}
                      >
                        {searchHits.map((h, i) => (
                          <button
                            key={`${h.engine.id}_${i}`}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handlePickSearchHit(h);
                            }}
                            onClick={() => handlePickSearchHit(h)}
                            className={`w-full text-left px-3 py-2 text-[11px] border-b last:border-b-0 transition ${
                              darkMode ? 'border-slate-800 hover:bg-slate-800' : 'border-slate-100 hover:bg-slate-50'
                            }`}
                          >
                            <div className="font-extrabold">
                              {h.brand} {h.model} <span className="opacity-65">({h.yearGroup})</span>
                            </div>
                            <div className="text-[10px] opacity-75">
                              {h.engine.name} · {h.engine.city}/{h.engine.highway}{' '}
                              {h.engine.fuel.includes('elektrik') ? 'kWh' : 'L'}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                    {catalogSearch.trim().length >= 3 && searchHits.length === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const parts = catalogSearch.trim().split(/\s+/);
                          setManBrand(parts[0] || '');
                          setManModel(parts.slice(1).join(' ') || '');
                          setAddMode('manual');
                        }}
                        className="w-full mt-1 py-1.5 px-2.5 rounded-xl bg-sky-600/15 border border-sky-500/40 text-sky-400 text-[11px] font-bold text-left"
                      >
                        Listede yok → "{catalogSearch}" aracını Manuel + Google'dan ekle →
                      </button>
                    )}
                  </div>

                  {/* 6 KATEGORİ */}
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'car', label: 'Otomobil', icon: Car },
                      { id: 'ev', label: 'Elektrikli', icon: Zap },
                      { id: 'van', label: 'Kamyonet', icon: Truck },
                      { id: 'moto', label: 'Motosiklet', icon: Bike },
                      { id: 'truck', label: 'Kamyon/TIR', icon: Truck },
                      { id: 'bus', label: 'Otobüs', icon: Bus }
                    ].map((c) => {
                      const Icon = c.icon;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleCategoryChange(c.id)}
                          className={`py-1.5 px-1.5 rounded-xl border text-[10px] font-extrabold flex items-center justify-center gap-1 transition ${
                            catFilter === c.id
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : darkMode
                              ? 'bg-slate-900 border-slate-800 text-slate-300'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <Icon className="w-3 h-3" /> {c.label}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={36}
                    placeholder="Takma ad (örn. Eşim Fiesta, Kurye PCX, Şirket TIR)"
                    className={`w-full px-3 py-2 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5">Marka</label>
                      <select
                        value={brand}
                        onChange={(e) => {
                          const b = e.target.value;
                          const m = Object.keys(VEHICLE_DATABASE[b])[0];
                          const y = Object.keys(VEHICLE_DATABASE[b][m])[0];
                          const eId = VEHICLE_DATABASE[b][m][y][0].id;
                          setBrand(b);
                          setModel(m);
                          setYearGroup(y);
                          setEngineId(eId);
                          applyCatalogDefaults(b, m, y, eId);
                        }}
                        className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${inputCls}`}
                      >
                        {availableBrands.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5">Model</label>
                      <select
                        value={model}
                        onChange={(e) => {
                          const m = e.target.value;
                          const y = Object.keys(VEHICLE_DATABASE[brand][m])[0];
                          const eId = VEHICLE_DATABASE[brand][m][y][0].id;
                          setModel(m);
                          setYearGroup(y);
                          setEngineId(eId);
                          applyCatalogDefaults(brand, m, y, eId);
                        }}
                        className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${inputCls}`}
                      >
                        {modelsForBrand.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5">Yıl</label>
                      <select
                        value={yearGroup}
                        onChange={(e) => {
                          const y = e.target.value;
                          const eId = VEHICLE_DATABASE[brand][model][y][0].id;
                          setYearGroup(y);
                          setEngineId(eId);
                          applyCatalogDefaults(brand, model, y, eId);
                        }}
                        className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${inputCls}`}
                      >
                        {yearsForModel.map((y) => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5">Motor Seçeneği</label>
                      <select
                        value={engineId}
                        onChange={(e) => {
                          setEngineId(e.target.value);
                          applyCatalogDefaults(brand, model, yearGroup, e.target.value);
                        }}
                        className={`w-full px-2 py-2 rounded-xl text-xs font-bold border ${inputCls}`}
                      >
                        {enginesForYear.map((eng) => (
                          <option key={eng.id} value={eng.id}>{eng.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5">KGM Aks</label>
                      <select
                        value={customAxle}
                        onChange={(e) => setCustomAxle(Number(e.target.value))}
                        className={`w-full px-1.5 py-1.5 rounded-xl text-[11px] font-bold border ${inputCls}`}
                      >
                        <option value={1}>1. Sınıf</option>
                        <option value={2}>2. Sınıf</option>
                        <option value={3}>3. Sınıf</option>
                        <option value={4}>4. Sınıf</option>
                        <option value={5}>5. Sınıf</option>
                        <option value={6}>6. Sınıf (Moto)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5">Lastik</label>
                      <select
                        value={customTireCount}
                        onChange={(e) => setCustomTireCount(Number(e.target.value))}
                        className={`w-full px-1.5 py-1.5 rounded-xl text-[11px] font-bold border ${inputCls}`}
                      >
                        {[2, 4, 6, 8, 10, 12].map((n) => (
                          <option key={n} value={n}>{n} Adet</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5">Yük (Ton)</label>
                      <input
                        type="number"
                        min="0"
                        max="40"
                        step="0.5"
                        value={customCargoTons}
                        onChange={(e) => setCustomCargoTons(Number(e.target.value) || 0)}
                        className={`w-full px-2 py-1.5 rounded-xl text-[11px] font-bold border ${inputCls}`}
                      />
                    </div>
                  </div>

                  {/* KATALOG ARACINDA DA DÜZENLENEBİLİR YAKIT TÜKETİMİ + GOOGLE'DAN ÇEK */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold opacity-75">
                        Yakıt Tüketimi ({catFilter === 'ev' ? 'kWh' : 'L'}/100km — Düzenlenebilir)
                      </span>
                      <button
                        type="button"
                        onClick={handleLookupCatalogFuel}
                        disabled={catLookupBusy}
                        className="px-2 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-300 hover:text-white text-[10px] font-black flex items-center gap-1 transition"
                      >
                        {catLookupBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Globe className="w-3 h-3" />
                        )}
                        Google&apos;dan Al
                      </button>
                    </div>
                    {catLookupInfo && (
                      <div
                        className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-between gap-2 ${
                          catLookupInfo.ok
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                            : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        }`}
                      >
                        <span>{catLookupInfo.text}</span>
                        {catLookupInfo.googleUrl && (
                          <a
                            href={catLookupInfo.googleUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 underline flex items-center gap-0.5 text-sky-400"
                          >
                            Google <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] opacity-65 block mb-0.5">
                          Şehir İçi ({catFilter === 'ev' ? 'kWh' : 'L'}/100km)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={customCityCons}
                          onChange={(e) => setCustomCityCons(e.target.value)}
                          className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-black border ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] opacity-65 block mb-0.5">
                          Uzun Yol ({catFilter === 'ev' ? 'kWh' : 'L'}/100km)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={customHwyCons}
                          onChange={(e) => setCustomHwyCons(e.target.value)}
                          className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-black border ${inputCls}`}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Save className="w-4 h-4" /> Aracı Garaja Kaydet ve Seç
                  </button>
                </form>
              ) : (
                /* MANUEL ARAÇ EKLEME + GOOGLE / WEB YAKIT TÜKETİMİ ARAMA */
                <form onSubmit={handleSaveManualVehicle} className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Marka (örn. Ford, Honda)"
                      value={manBrand}
                      onChange={(e) => setManBrand(e.target.value)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                    />
                    <input
                      type="text"
                      required
                      placeholder="Model (örn. Fiesta, PCX 125)"
                      value={manModel}
                      onChange={(e) => setManModel(e.target.value)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="number"
                      min="1990"
                      max="2027"
                      placeholder="Yıl"
                      value={manYear}
                      onChange={(e) => setManYear(e.target.value)}
                      className={`px-2 py-2 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
                    />
                    <input
                      type="text"
                      placeholder="Motor (1.4 TDCi)"
                      value={manEngine}
                      onChange={(e) => setManEngine(e.target.value)}
                      className={`col-span-2 px-2.5 py-2 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={manCategory}
                      onChange={(e) => {
                        const c = e.target.value;
                        setManCategory(c);
                        if (c === 'ev') setManFuel('elektrik_dc');
                        if (c === 'moto') {
                          setManAxle(6);
                          setManTireCount(2);
                        } else if (c === 'truck') {
                          setManAxle(5);
                          setManTireCount(12);
                        } else if (c === 'bus') {
                          setManAxle(3);
                          setManTireCount(6);
                        } else {
                          setManAxle(1);
                          setManTireCount(4);
                        }
                      }}
                      className={`px-2 py-2 rounded-xl text-xs font-bold border ${inputCls}`}
                    >
                      <option value="car">Otomobil / SUV</option>
                      <option value="ev">Elektrikli (EV)</option>
                      <option value="van">Kamyonet / Panelvan</option>
                      <option value="moto">Motosiklet / Scooter</option>
                      <option value="truck">Kamyon / TIR</option>
                      <option value="bus">Otobüs / Midibüs</option>
                    </select>

                    <select
                      value={manFuel}
                      onChange={(e) => setManFuel(e.target.value)}
                      className={`px-2 py-2 rounded-xl text-xs font-bold border ${inputCls}`}
                    >
                      <option value="benzin">Benzin</option>
                      <option value="motorin">Motorin (Dizel)</option>
                      <option value="lpg">LPG</option>
                      <option value="elektrik_dc">Elektrik (kWh)</option>
                    </select>
                  </div>

                  {/* WEB / GOOGLE'DAN YAKIT TÜKETİMİNİ OTOMATİK AL */}
                  <button
                    type="button"
                    onClick={handleLookupManualFuel}
                    disabled={manLookupBusy}
                    className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center justify-center gap-1.5 transition"
                  >
                    {manLookupBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Globe className="w-3.5 h-3.5" />
                    )}
                    {manLookupBusy ? 'Web / Google taranıyor...' : "Google / Web'den Yakıt Tüketimini Al"}
                  </button>

                  {manLookupInfo && (
                    <div
                      className={`px-2.5 py-2 rounded-xl border text-[10px] font-bold flex items-center justify-between gap-2 ${
                        manLookupInfo.ok
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                      }`}
                    >
                      <span>{manLookupInfo.text}</span>
                      {manLookupInfo.googleUrl && (
                        <a
                          href={manLookupInfo.googleUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 underline flex items-center gap-0.5 text-sky-400"
                        >
                          Google <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] opacity-65 block mb-0.5">
                        Şehir İçi ({manFuel.includes('elektrik') ? 'kWh' : 'L'}/100km)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={manCityCons}
                        onChange={(e) => setManCityCons(e.target.value)}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-black border ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] opacity-65 block mb-0.5">
                        Uzun Yol ({manFuel.includes('elektrik') ? 'kWh' : 'L'}/100km)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={manHwyCons}
                        onChange={(e) => setManHwyCons(e.target.value)}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-black border ${inputCls}`}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Save className="w-4 h-4" /> Manuel Aracı Kaydet ve Seç
                  </button>
                </form>
              )}
            </div>
          )}

          {/* KAYITLI ARAÇLAR LİSTESİ (HER BİRİNİN AYRI DÜZENLEME, ESKİME & UYARI ROZETİYLE) */}
          <div className="space-y-2">
            {vehicles.map((v) => {
              const isAct = v.id === activeVehicle.id;
              const isEditingThis = editingVehicleId === v.id && editForm;
              const stats = computeVehicleDrivvoAnalytics(v);
              return (
                <div key={v.id} className="space-y-1.5">
                  <div
                    onClick={() => onSelectVehicle(v.id)}
                    className={`p-3 rounded-2xl border cursor-pointer transition flex items-start gap-2.5 ${
                      isAct
                        ? 'bg-emerald-500/10 border-emerald-500/60'
                        : darkMode
                        ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        darkMode ? 'bg-slate-950' : 'bg-slate-100'
                      }`}
                    >
                      {getVehicleIcon(v.vehicleType)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black truncate">{v.nickname}</span>
                        {isAct && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      </div>
                      <div className="text-[10px] opacity-70 truncate mt-0.5">
                        {v.engineName} · {v.axleClass}. Sınıf · {v.tireCount} Lastik
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1.5 text-[10px] font-bold">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditVehicle(v);
                          }}
                          title="Yakıt tüketimini ve araç bilgilerini düzenle"
                          className="px-1.5 py-0.5 rounded bg-slate-800/80 hover:bg-emerald-600/30 border border-slate-700/70 hover:border-emerald-400/60 text-slate-200 flex items-center gap-1 transition"
                        >
                          <span>
                            {v.cityCons}/{v.highwayCons} {v.fuel.includes('elektrik') ? 'kWh' : 'L'}
                          </span>
                          <Pencil className="w-2.5 h-2.5 text-emerald-400" />
                        </button>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">
                          Lastik %{stats.tireAging.effectiveWearPct}
                        </span>
                        {stats.urgentReminderCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 flex items-center gap-0.5">
                            <Bell className="w-2.5 h-2.5" /> {stats.urgentReminderCount}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-testid={`edit-vehicle-btn-${v.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditVehicle(v);
                          }}
                          title="Aracı ve yakıt tüketimini düzenle"
                          className={`p-1.5 rounded-lg transition ${
                            isEditingThis
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-500/15 hover:bg-emerald-600 text-emerald-400 hover:text-white'
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectVehicle(v.id);
                            setGarageMode('drivvo');
                          }}
                          title="Bu aracın masraf, lastik & takvimini aç"
                          className="p-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-600 text-sky-400 hover:text-white transition"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {vehicles.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (editingVehicleId === v.id) {
                              setEditingVehicleId(null);
                              setEditForm(null);
                            }
                            onDeleteVehicle(v.id);
                          }}
                          title="Garajdan Sil"
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white transition self-end"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* KAYITLI ARAÇ DÜZENLEME FORMU (TÜKETİM + GOOGLE ARAMA + TÜM BİLGİLER) */}
                  {isEditingThis && (
                    <form
                      data-testid="vehicle-edit-form"
                      onSubmit={handleSaveVehicleEdit}
                      onClick={(e) => e.stopPropagation()}
                      className={`p-3 rounded-2xl border space-y-2.5 ${
                        darkMode
                          ? 'bg-slate-950/95 border-emerald-500/45 shadow-lg'
                          : 'bg-slate-50 border-emerald-400 shadow'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                          <Pencil className="w-3.5 h-3.5" /> Aracı &amp; Yakıt Tüketimini Düzenle
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVehicleId(null);
                            setEditForm(null);
                            setEditLookupInfo(null);
                          }}
                          className="p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300"
                          title="Kapat"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <input
                        type="text"
                        data-testid="edit-vehicle-nickname"
                        value={editForm.nickname}
                        onChange={(e) => setEditForm((p) => ({ ...p, nickname: e.target.value }))}
                        maxLength={40}
                        placeholder="Araç adı / Takma ad"
                        className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
                      />

                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={editForm.brand}
                          onChange={(e) => setEditForm((p) => ({ ...p, brand: e.target.value }))}
                          placeholder="Marka"
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                        />
                        <input
                          type="text"
                          value={editForm.model}
                          onChange={(e) => setEditForm((p) => ({ ...p, model: e.target.value }))}
                          placeholder="Model"
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="text"
                          value={editForm.yearGroup}
                          onChange={(e) => setEditForm((p) => ({ ...p, yearGroup: e.target.value }))}
                          placeholder="Yıl"
                          className={`px-2 py-1.5 rounded-xl text-xs font-bold border outline-none ${inputCls}`}
                        />
                        <input
                          type="text"
                          value={editForm.engineName}
                          onChange={(e) => setEditForm((p) => ({ ...p, engineName: e.target.value }))}
                          placeholder="Motor (örn. 1.4 TDCi)"
                          className={`col-span-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none ${inputCls}`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={editForm.vehicleType}
                          onChange={(e) => {
                            const c = e.target.value;
                            setEditForm((p) => ({
                              ...p,
                              vehicleType: c,
                              fuel: c === 'ev' ? 'elektrik_dc' : p.fuel
                            }));
                          }}
                          className={`px-2 py-1.5 rounded-xl text-xs font-bold border ${inputCls}`}
                        >
                          <option value="car">Otomobil / SUV</option>
                          <option value="ev">Elektrikli (EV)</option>
                          <option value="van">Kamyonet / Panelvan</option>
                          <option value="moto">Motosiklet / Scooter</option>
                          <option value="truck">Kamyon / TIR</option>
                          <option value="bus">Otobüs / Midibüs</option>
                        </select>

                        <select
                          value={editForm.fuel}
                          onChange={(e) => setEditForm((p) => ({ ...p, fuel: e.target.value }))}
                          className={`px-2 py-1.5 rounded-xl text-xs font-bold border ${inputCls}`}
                        >
                          <option value="benzin">Benzin</option>
                          <option value="motorin">Motorin (Dizel)</option>
                          <option value="lpg">LPG</option>
                          <option value="elektrik_dc">Elektrik (kWh)</option>
                        </select>
                      </div>

                      {/* GOOGLE / WEB'DEN VİTES, RPM & GERÇEK KULLANIM TÜKETİMİNİ AL */}
                      <button
                        type="button"
                        data-testid="edit-google-lookup-btn"
                        onClick={handleLookupEditVehicleFuel}
                        disabled={editLookupBusy}
                        className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition"
                      >
                        {editLookupBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Globe className="w-3.5 h-3.5" />
                        )}
                        {editLookupBusy
                          ? 'Google / Web taranıyor...'
                          : "Google / Web'den Vites, RPM & Gerçek Tüketimi Al"}
                      </button>

                      {editLookupInfo && (
                        <div
                          data-testid="edit-google-lookup-result"
                          className={`p-2.5 rounded-xl border text-[10px] space-y-1.5 ${
                            editLookupInfo.ok
                              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                          }`}
                        >
                          <div className="font-bold leading-snug">{editLookupInfo.text}</div>
                          {editLookupInfo.drivetrainNote && (
                            <div className="text-[9.5px] opacity-85 leading-snug text-slate-200">
                              {editLookupInfo.drivetrainNote}
                            </div>
                          )}
                          {editLookupInfo.ok && (
                            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                              <div className="flex flex-wrap gap-1">
                                {editLookupInfo.realWorldCityCons && (
                                  <button
                                    type="button"
                                    data-testid="apply-realworld-cons-btn"
                                    onClick={() =>
                                      setEditForm((p) => ({
                                        ...p,
                                        cityCons: String(editLookupInfo.realWorldCityCons),
                                        highwayCons: String(editLookupInfo.realWorldHighwayCons)
                                      }))
                                    }
                                    className="px-2 py-0.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600 border border-emerald-400/50 text-white text-[9.5px] font-black transition"
                                  >
                                    Gerçek Test ({editLookupInfo.realWorldCityCons}/{editLookupInfo.realWorldHighwayCons})
                                  </button>
                                )}
                                {editLookupInfo.factoryCityCons && (
                                  <button
                                    type="button"
                                    data-testid="apply-factory-cons-btn"
                                    onClick={() =>
                                      setEditForm((p) => ({
                                        ...p,
                                        cityCons: String(editLookupInfo.factoryCityCons),
                                        highwayCons: String(editLookupInfo.factoryHighwayCons)
                                      }))
                                    }
                                    className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[9.5px] font-bold transition"
                                  >
                                    Fabrika ({editLookupInfo.factoryCityCons}/{editLookupInfo.factoryHighwayCons})
                                  </button>
                                )}
                              </div>
                              {(editLookupInfo.googleRpmUrl || editLookupInfo.googleUrl) && (
                                <a
                                  href={editLookupInfo.googleRpmUrl || editLookupInfo.googleUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="shrink-0 underline flex items-center gap-0.5 text-sky-400 font-black"
                                >
                                  Google&apos;da RPM &amp; Test <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* DÜZENLENEBİLİR ŞEHİR İÇİ & UZUN YOL TÜKETİM ALANLARI (GERÇEK KULLANIM DEĞERİNİZİ YAZIN) */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-emerald-400 block mb-0.5">
                            Şehir İçi ({editForm.fuel?.includes('elektrik') ? 'kWh' : 'L'}/100km)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            data-testid="edit-city-cons-input"
                            value={editForm.cityCons}
                            onChange={(e) => setEditForm((p) => ({ ...p, cityCons: e.target.value }))}
                            className={`w-full px-2.5 py-2 rounded-xl text-xs font-black tabular-nums border outline-none focus:border-emerald-400 ${inputCls}`}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-sky-400 block mb-0.5">
                            Uzun Yol ({editForm.fuel?.includes('elektrik') ? 'kWh' : 'L'}/100km)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            data-testid="edit-hwy-cons-input"
                            value={editForm.highwayCons}
                            onChange={(e) => setEditForm((p) => ({ ...p, highwayCons: e.target.value }))}
                            className={`w-full px-2.5 py-2 rounded-xl text-xs font-black tabular-nums border outline-none focus:border-sky-400 ${inputCls}`}
                          />
                        </div>
                      </div>

                      {/* VİTES, 100 KM/S MOTOR DEVRİ (RPM) & KAÇ VİTES / KAÇ DEVİRDE KAÇ YAKAR TABLOSU */}
                      <div
                        data-testid="edit-rpm-section"
                        className={`p-2.5 rounded-xl border space-y-2 ${
                          darkMode ? 'bg-slate-900/90 border-violet-500/35' : 'bg-white border-violet-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-black text-violet-400 flex items-center gap-1">
                            <Gauge className="w-3.5 h-3.5" /> Vites &amp; 100 km/s Devir (RPM) Kalibrasyonu
                          </span>
                          <span className="text-[9.5px] font-bold opacity-75 tabular-nums">
                            100 km/s = {Math.round(parseDecimalInput(editForm.rpmAt100Kmh, 2400)).toLocaleString('tr-TR')} d/d
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <div>
                            <label className="text-[9.5px] opacity-70 block mb-0.5">Şanzıman / Vites</label>
                            <select
                              data-testid="edit-transmission-select"
                              value={editForm.transmission || 'manual_5'}
                              onChange={(e) => setEditForm((p) => ({ ...p, transmission: e.target.value }))}
                              className={`w-full px-2 py-1.5 rounded-xl text-[11px] font-bold border ${inputCls}`}
                            >
                              {Object.values(TRANSMISSION_PROFILES).map((tp) => (
                                <option key={tp.id} value={tp.id}>
                                  {tp.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[9.5px] opacity-70 block mb-0.5">100 km/s&apos;de Devir (d/d)</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              data-testid="edit-rpm100-input"
                              value={editForm.rpmAt100Kmh ?? ''}
                              onChange={(e) => setEditForm((p) => ({ ...p, rpmAt100Kmh: e.target.value }))}
                              placeholder="örn. 2250 veya 3000"
                              className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-black tabular-nums border outline-none focus:border-violet-400 ${inputCls}`}
                            />
                          </div>
                        </div>

                        {/* Hızlı 100 km/s Devir Kıyaslama Düğmeleri (2.000 vs 2.500 vs 3.000 d/d) */}
                        <div className="flex items-center gap-1 text-[9.5px]">
                          <span className="opacity-65 shrink-0">Hızlı Test:</span>
                          {[1900, 2250, 2600, 3000].map((presetRpm) => (
                            <button
                              key={presetRpm}
                              type="button"
                              data-testid={`edit-rpm-preset-${presetRpm}`}
                              onClick={() => setEditForm((p) => ({ ...p, rpmAt100Kmh: String(presetRpm) }))}
                              className={`px-1.5 py-0.5 rounded-lg border font-black tabular-nums transition ${
                                Math.round(parseDecimalInput(editForm.rpmAt100Kmh, 0)) === presetRpm
                                  ? 'bg-violet-600 border-violet-400 text-white'
                                  : darkMode
                                  ? 'bg-slate-950 border-slate-700 text-slate-300 hover:border-violet-400'
                                  : 'bg-slate-100 border-slate-300 text-slate-700'
                              }`}
                            >
                              {presetRpm.toLocaleString('tr-TR')}
                            </button>
                          ))}
                        </div>

                        {/* CANLI: KAÇ KM/S · KAÇ VİTES · KAÇ DEVİR · KAÇ L/100KM YAKAR? */}
                        {editPreviewSpeedTable.length > 0 && (
                          <div data-testid="edit-rpm-fuel-table" className="space-y-1 pt-0.5">
                            <div className="text-[9.5px] font-bold opacity-75">
                              Canlı Hız → Vites → Devir → Yakıt Tablosu (Navigasyona Entegre)
                            </div>
                            <div className="grid grid-cols-3 gap-1 text-[9.5px]">
                              {editPreviewSpeedTable.map((row) => (
                                <div
                                  key={row.speedKmh}
                                  data-testid={`edit-rpm-row-${row.speedKmh}`}
                                  className={`px-1.5 py-1 rounded-lg border text-center ${
                                    row.speedKmh === 100
                                      ? 'bg-violet-500/15 border-violet-400/60'
                                      : darkMode
                                      ? 'bg-slate-950/90 border-slate-800'
                                      : 'bg-slate-50 border-slate-200'
                                  }`}
                                >
                                  <div className="flex items-center justify-between font-black">
                                    <span>{row.speedKmh} km/s</span>
                                    <span className="text-violet-300">{row.gearLabel}</span>
                                  </div>
                                  <div
                                    className={`text-[9px] font-bold tabular-nums ${
                                      row.rpmZone === 'redline'
                                        ? 'text-rose-400'
                                        : row.rpmZone === 'high'
                                        ? 'text-amber-400'
                                        : 'text-emerald-400'
                                    }`}
                                  >
                                    {row.rpm.toLocaleString('tr-TR')} d/d
                                  </div>
                                  <div className="text-[10.5px] font-black text-amber-300 tabular-nums">
                                    {row.unitsPer100} {row.unit}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <div>
                          <label className="text-[10px] opacity-65 block mb-0.5">KGM Aks</label>
                          <select
                            value={editForm.axleClass}
                            onChange={(e) => setEditForm((p) => ({ ...p, axleClass: Number(e.target.value) }))}
                            className={`w-full px-1.5 py-1.5 rounded-xl text-[11px] font-bold border ${inputCls}`}
                          >
                            <option value={1}>1. Sınıf</option>
                            <option value={2}>2. Sınıf</option>
                            <option value={3}>3. Sınıf</option>
                            <option value={4}>4. Sınıf</option>
                            <option value={5}>5. Sınıf</option>
                            <option value={6}>6. Sınıf</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] opacity-65 block mb-0.5">Lastik</label>
                          <select
                            value={editForm.tireCount}
                            onChange={(e) => setEditForm((p) => ({ ...p, tireCount: Number(e.target.value) }))}
                            className={`w-full px-1.5 py-1.5 rounded-xl text-[11px] font-bold border ${inputCls}`}
                          >
                            {[2, 4, 6, 8, 10, 12].map((n) => (
                              <option key={n} value={n}>{n} Adet</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] opacity-65 block mb-0.5">Ebat</label>
                          <input
                            type="text"
                            value={editForm.tireSize}
                            onChange={(e) => setEditForm((p) => ({ ...p, tireSize: e.target.value }))}
                            placeholder="205/55 R16"
                            className={`w-full px-2 py-1.5 rounded-xl text-[11px] font-bold border outline-none ${inputCls}`}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVehicleId(null);
                            setEditForm(null);
                            setEditLookupInfo(null);
                          }}
                          className={`py-2 rounded-xl text-xs font-bold border ${
                            darkMode
                              ? 'bg-slate-900 border-slate-700 text-slate-300'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          İptal
                        </button>
                        <button
                          type="submit"
                          data-testid="save-vehicle-edit-btn"
                          className="col-span-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5"
                        >
                          <Save className="w-3.5 h-3.5" /> Değişiklikleri Kaydet
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>

          {/* AKTİF ARAÇ YÜK (TON) & LASTİK CANLI HESAPLAYICI */}
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black flex items-center gap-1.5 text-orange-400">
                <Weight className="w-4 h-4" /> Aktif Araç Yük &amp; Lastik Etkisi
              </span>
              <span className="text-xs font-black tabular-nums">
                {activeVehicle.cargoTons} / {activeVehicle.maxPayloadTons} Ton
              </span>
            </div>

            <input
              type="range"
              min="0"
              max={activeVehicle.maxPayloadTons}
              step={activeVehicle.maxPayloadTons > 5 ? '0.5' : '0.1'}
              value={activeVehicle.cargoTons}
              onChange={(e) => onUpdateActiveVehicle({ cargoTons: Number(e.target.value) })}
              className="w-full accent-orange-500"
            />

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="text-[10px] opacity-65 flex items-center gap-1">
                  <Fuel className="w-3 h-3 text-emerald-400" /> Rota Yakıt
                </div>
                <div className="font-black text-emerald-400 tabular-nums mt-0.5">
                  {calculationResult.fuelCost.toLocaleString('tr-TR')} ₺
                </div>
                {calculationResult.cargoFuelExtraCost > 0 && (
                  <div className="text-[9px] text-orange-400">
                    +{calculationResult.cargoFuelExtraCost.toLocaleString('tr-TR')} ₺ yük
                  </div>
                )}
              </div>

              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="text-[10px] opacity-65 flex items-center gap-1">
                  <Disc className="w-3 h-3 text-amber-400" /> {activeOwnership.tireCount} Lastik
                </div>
                <div className="font-black text-amber-400 tabular-nums mt-0.5">
                  {calculationResult.routeTireCost.toLocaleString('tr-TR')} ₺
                </div>
                <div className="text-[9px] opacity-65">%{activeDrivvo.tireAging.effectiveWearPct} eskidi</div>
              </div>

              <div className={`p-2 rounded-xl border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="text-[10px] opacity-65">Ton Başı</div>
                <div className="font-black text-sky-400 tabular-nums mt-0.5">
                  {activeVehicle.cargoTons > 0
                    ? `${Math.round((calculationResult.options[0]?.totalCost || 0) / activeVehicle.cargoTons).toLocaleString('tr-TR')} ₺`
                    : '—'}
                </div>
                <div className="text-[9px] opacity-65">₺ / ton</div>
              </div>
            </div>
          </div>

          {/* GERÇEK YAKIT TÜKETİMİ ↔ NAVİGASYON BAĞLANTISI + HIZLI TÜKETİM DÜZENLEYİCİ */}
          <div
            data-testid="real-fuel-nav-card"
            className={`p-3 rounded-2xl border space-y-2.5 ${
              effectiveNavVehicle._realFuelApplied
                ? 'bg-emerald-500/10 border-emerald-500/45'
                : darkMode
                ? 'bg-slate-950/75 border-slate-800'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-black text-sky-400 flex items-center gap-1.5">
                  <Fuel className="w-3.5 h-3.5" /> Gerçek Yakıt Tüketimi &amp; Navigasyon
                </div>
                <div className="text-[10px] opacity-75 mt-0.5 leading-snug">
                  {effectiveNavVehicle._measuredLPer100
                    ? `Defter ölçümü: ${effectiveNavVehicle._measuredLPer100} ${
                        activeVehicle.fuel?.includes('elektrik') ? 'kWh' : 'L'
                      }/100km · Aktif rota tüketimi: Ş.İçi ${effectiveNavVehicle.cityCons} / Ş.Dışı ${effectiveNavVehicle.highwayCons}`
                    : `Aktif araç tüketimi: Ş.İçi ${activeVehicle.cityCons} / Ş.Dışı ${activeVehicle.highwayCons} (Yakıt fişi veya sürüş kaydı ekledikçe gerçek ortalama çıkar)`}
                </div>
              </div>
              <button
                type="button"
                data-testid="toggle-real-fuel-nav"
                disabled={!effectiveNavVehicle._measuredLPer100}
                onClick={() => onUpdateActiveVehicle({ useRealFuelInNav: !activeVehicle.useRealFuelInNav })}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black shrink-0 transition disabled:opacity-40 ${
                  effectiveNavVehicle._realFuelApplied
                    ? 'bg-emerald-600 text-white shadow'
                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                }`}
              >
                {effectiveNavVehicle._realFuelApplied ? 'Navigasyonda Aktif ✓' : 'Navigasyona Uygula'}
              </button>
            </div>

            {/* Aktif Araç Şehir İçi / Uzun Yol Hızlı Tüketim Düzenleme & Google'dan Çek */}
            <div
              data-testid="quick-cons-editor"
              className={`pt-2 border-t space-y-1.5 ${darkMode ? 'border-slate-800/90' : 'border-slate-200'}`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-bold opacity-80 truncate">
                  {activeVehicle.nickname} — Tüketimi Düzenle ({activeVehicle.fuel?.includes('elektrik') ? 'kWh' : 'L'}/100km)
                </span>
                <button
                  type="button"
                  data-testid="quick-google-cons-btn"
                  onClick={handleQuickGoogleLookupActive}
                  disabled={quickLookupBusy}
                  className="px-2 py-0.5 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-300 hover:text-white font-black flex items-center gap-1 shrink-0 transition"
                >
                  {quickLookupBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Globe className="w-3 h-3" />}
                  Google&apos;dan Al
                </button>
              </div>

              {quickLookupInfo && (
                <div
                  className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-between gap-2 ${
                    quickLookupInfo.ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  }`}
                >
                  <span>{quickLookupInfo.text}</span>
                  {quickLookupInfo.googleUrl && (
                    <a
                      href={quickLookupInfo.googleUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 underline flex items-center gap-0.5 text-sky-400"
                    >
                      Google <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-5 gap-1.5 items-end">
                <div className="col-span-2">
                  <label className="text-[9px] opacity-65 block mb-0.5">Şehir İçi</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="quick-city-cons"
                    value={quickCityCons}
                    onChange={(e) => setQuickCityCons(e.target.value)}
                    className={`w-full px-2 py-1.5 rounded-xl text-xs font-black tabular-nums border outline-none ${inputCls}`}
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[9px] opacity-65 block mb-0.5">Uzun Yol</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-testid="quick-hwy-cons"
                    value={quickHwyCons}
                    onChange={(e) => setQuickHwyCons(e.target.value)}
                    className={`w-full px-2 py-1.5 rounded-xl text-xs font-black tabular-nums border outline-none ${inputCls}`}
                  />
                </div>
                <button
                  type="button"
                  data-testid="quick-save-cons-btn"
                  onClick={handleQuickSaveActiveCons}
                  className="py-1.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center justify-center gap-1 transition h-[34px]"
                  title="Tüketim değerlerini kaydet"
                >
                  <Save className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* VİTES ARALIKLARI, MOTOR DEVRİ (RPM) & SÜRÜŞ FİZİĞİ AYARLARI */}
          <div
            data-testid="vehicle-physics-card"
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              darkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowPhysicsPanel((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-black flex items-center gap-1.5 text-violet-400">
                <Gauge className="w-4 h-4" /> Vites, Devir (RPM) &amp; Sürüş Fiziği
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 tabular-nums">
                {TRANSMISSION_PROFILES[activePhysicsCfg.transmission]?.shortLabel || '6M'} ·{' '}
                {(activePhysicsCfg.rpmAt100Kmh || 2400).toLocaleString('tr-TR')} d/d
              </span>
            </button>

            {showPhysicsPanel && (
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 gap-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5 flex items-center gap-1">
                        <Sliders className="w-3 h-3" /> Şanzıman / Vites Tipi
                      </label>
                      <select
                        data-testid="physics-transmission-select"
                        value={activePhysicsCfg.transmission}
                        onChange={(e) => handleUpdatePhysics({ transmission: e.target.value })}
                        className={`w-full px-2 py-1.5 rounded-xl text-[11px] font-bold border outline-none ${inputCls}`}
                      >
                        {Object.values(TRANSMISSION_PROFILES).map((tp) => (
                          <option key={tp.id} value={tp.id}>
                            {tp.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold opacity-65 block mb-0.5">
                        100 km/s Devir (d/d)
                      </label>
                      <input
                        type="number"
                        min="1000"
                        max="9500"
                        step="50"
                        data-testid="physics-rpm100-input"
                        value={activePhysicsCfg.rpmAt100Kmh || 2400}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 1000 && v <= 9500) {
                            handleUpdatePhysics({ rpmAt100Kmh: Math.round(v) });
                          }
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-black tabular-nums border outline-none ${inputCls}`}
                      />
                    </div>
                  </div>

                  {/* Vites Değiştirme Devri / Karakteri */}
                  <div>
                    <label className="text-[10px] font-bold opacity-65 block mb-1">
                      Vites Değiştirme Devri &amp; Sürüş Karakteri
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {Object.values(SHIFT_STYLES).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleUpdatePhysics({ shiftStyle: st.id })}
                          className={`py-1.5 px-1.5 rounded-xl text-[10px] font-black border text-center transition ${
                            activePhysicsCfg.shiftStyle === st.id
                              ? 'bg-violet-600 border-violet-400 text-white'
                              : darkMode
                              ? 'bg-slate-900 border-slate-800 text-slate-300'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <div>{st.label}</div>
                          <div className="text-[8px] font-semibold opacity-75 truncate">{st.desc.split('(')[1]?.replace(')', '')}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Fizik Anahtarları */}
                  <div className="grid grid-cols-3 gap-1 text-[10px]">
                    <button
                      type="button"
                      onClick={() => handleUpdatePhysics({ startStopEnabled: !activePhysicsCfg.startStopEnabled })}
                      className={`py-1.5 px-1.5 rounded-xl font-extrabold border transition ${
                        activePhysicsCfg.startStopEnabled
                          ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                          : darkMode
                          ? 'bg-slate-900 border-slate-800 text-slate-400'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      Start-Stop {activePhysicsCfg.startStopEnabled ? 'Açık' : 'Kapalı'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdatePhysics({ physicsEnabled: !activePhysicsCfg.physicsEnabled })}
                      className={`py-1.5 px-1.5 rounded-xl font-extrabold border transition ${
                        activePhysicsCfg.physicsEnabled
                          ? 'bg-sky-600/20 border-sky-500/50 text-sky-300'
                          : darkMode
                          ? 'bg-slate-900 border-slate-800 text-slate-400'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      Dur-Kalk/Hız {activePhysicsCfg.physicsEnabled ? 'Açık' : 'Kapalı'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdatePhysics({ slopeEnabled: !activePhysicsCfg.slopeEnabled })}
                      className={`py-1.5 px-1.5 rounded-xl font-extrabold border transition flex items-center justify-center gap-0.5 ${
                        activePhysicsCfg.slopeEnabled
                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                          : darkMode
                          ? 'bg-slate-900 border-slate-800 text-slate-400'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      <Mountain className="w-3 h-3" /> Eğim {activePhysicsCfg.slopeEnabled ? 'Açık' : 'Kapalı'}
                    </button>
                  </div>
                </div>

                {/* Hız -> Vites -> Devir (RPM) -> Yakıt (L/100km & ₺/km) Matrisi */}
                <div data-testid="active-rpm-fuel-table" className="space-y-1">
                  <div className="text-[10px] font-black opacity-75">
                    Kaç Hız · Kaç Vites · Kaç Devir → Kaç Yakar?
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[9.5px]">
                    {activeSpeedRpmTable.map((row) => (
                      <div
                        key={row.speedKmh}
                        className={`px-2 py-1.5 rounded-xl border text-center ${
                          row.speedKmh === 100
                            ? 'bg-violet-500/15 border-violet-400/55'
                            : darkMode
                            ? 'bg-slate-900/90 border-slate-800'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between font-black">
                          <span>{row.speedKmh} km/s</span>
                          <span className="text-violet-300">{row.gearLabel}</span>
                        </div>
                        <div
                          className={`text-[9px] font-bold tabular-nums mt-0.5 ${
                            row.rpmZone === 'redline'
                              ? 'text-rose-400'
                              : row.rpmZone === 'high'
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {row.rpm.toLocaleString('tr-TR')} d/d
                        </div>
                        <div className="text-[10.5px] font-black text-amber-400 tabular-nums">
                          {row.unitsPer100} {row.unit}/100
                        </div>
                        <div className="text-[8.5px] opacity-65 tabular-nums">{row.costPerKm} ₺/km</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Vites Hız Aralıkları & Devir Bandı Tablosu */}
                <div className="space-y-1">
                  <div className="text-[10px] font-black opacity-75">
                    Vites Hız Aralıkları, Devir Bandı &amp; Tahmini Tüketim
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    {gearSpeedBands.map((b) => (
                      <div
                        key={b.gear}
                        className={`px-2 py-1.5 rounded-xl border ${
                          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between font-black">
                          <span className="text-violet-300">{b.gear}</span>
                          <span className="tabular-nums text-emerald-400">
                            {b.minKmh}–{b.maxKmh} km/s
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[9px] opacity-75 mt-0.5 gap-1">
                          <span className="truncate">{b.rpmRange}</span>
                          {b.estCons && <span className="font-black text-amber-400 shrink-0">{b.estCons}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Canlı Fizik Senaryo Önizlemesi */}
                <div className="space-y-1">
                  <div className="text-[10px] font-black opacity-75">
                    Anlık Fizik Tüketim Yorumu (Dur-Kalk · Hız · Yokuş)
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-center text-[9px]">
                    {physicsPreviewScenarios.map((sc) => (
                      <div
                        key={sc.label}
                        className={`p-1.5 rounded-xl border ${
                          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="font-bold opacity-70 leading-tight truncate" title={sc.label}>
                          {sc.label.split(' ')[0]}
                        </div>
                        <div className="text-[11px] font-black text-amber-400 tabular-nums mt-0.5">
                          {sc.val}
                        </div>
                        <div className="text-[8px] opacity-60 tabular-nums">
                          {sc.gear} · {sc.rpm > 0 ? `${(sc.rpm / 1000).toFixed(1)}k` : '0'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
