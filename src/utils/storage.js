// ============================================================================
// YOL PARASI — KALICI ARAÇ GARAJI, DRIVVO MASRAF/BAKIM/LASTİK & 10 GÜZERGÂH
// ============================================================================
import { VEHICLE_DATABASE, TIRE_CATALOG } from '../data/turkeyData';

export const MAX_SAVED_ROUTES = 10;

const STORAGE_KEYS = {
  VEHICLES: 'yolparasi_garage_v3',
  ACTIVE_VEHICLE: 'yolparasi_active_vehicle_v3',
  ROUTES: 'yolparasi_saved_routes_v2',
  ADDRESSES: 'yolparasi_saved_addresses_v1'
};

export const ROUTE_ICONS = [
  { id: 'home', label: 'Ev', color: 'emerald' },
  { id: 'briefcase', label: 'İş / Ofis', color: 'sky' },
  { id: 'home_work', label: 'Ev ↔ İş', color: 'teal' },
  { id: 'graduation', label: 'Okul', color: 'amber' },
  { id: 'shopping', label: 'Alışveriş', color: 'rose' },
  { id: 'plane', label: 'Havalimanı', color: 'sky' },
  { id: 'sun', label: 'Tatil / Sahil', color: 'amber' },
  { id: 'hospital', label: 'Hastane', color: 'rose' },
  { id: 'truck', label: 'Kamyon / Yük', color: 'orange' },
  { id: 'bus', label: 'Otobüs Hattı', color: 'emerald' },
  { id: 'coffee', label: 'Kafe / Sosyal', color: 'amber' },
  { id: 'star', label: 'Favori', color: 'yellow' }
];

export const EXPENSE_CATEGORIES = [
  { id: 'fuel', label: 'Yakıt / Şarj', color: 'emerald' },
  { id: 'maintenance', label: 'Periyodik Bakım', color: 'sky' },
  { id: 'tire', label: 'Lastik', color: 'amber' },
  { id: 'insurance', label: 'Sigorta / Kasko', color: 'teal' },
  { id: 'tax_inspect', label: 'MTV / Muayene', color: 'orange' },
  { id: 'repair', label: 'Tamir / Parça', color: 'rose' },
  { id: 'trip', label: 'Yol / Gişe / Otopark', color: 'slate' }
];

function daysFromTodayISO(deltaDays) {
  const d = new Date();
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function buildDefaultDrivvoData(vehicleType, tireCount, tireUnitPrice, tireLifeKm) {
  const today = daysFromTodayISO(0);
  const startOdo =
    vehicleType === 'truck'
      ? 248000
      : vehicleType === 'bus'
      ? 312000
      : vehicleType === 'moto'
      ? 14200
      : 86500;
  const tireBuyKm = Math.max(0, startOdo - (vehicleType === 'moto' ? 4500 : 16200));
  const tireBuyTotal = Math.round((Number(tireUnitPrice) || 4150) * (Number(tireCount) || 4));
  const tireBuyDate = daysFromTodayISO(-310);

  return {
    odometerKm: startOdo,
    tireInfo: {
      purchaseDate: tireBuyDate,
      purchaseKm: tireBuyKm,
      purchaseTotal: tireBuyTotal,
      lifeKm: Number(tireLifeKm) || (vehicleType === 'moto' ? 18000 : 45000),
      maxYears: vehicleType === 'truck' || vehicleType === 'bus' ? 4 : 5
    },
    expenses: [
      {
        id: `exp_seed_1_${vehicleType}`,
        date: daysFromTodayISO(-12),
        category: 'fuel',
        amount: vehicleType === 'truck' ? 18500 : vehicleType === 'moto' ? 680 : 2850,
        odometerKm: startOdo - 480,
        liters: vehicleType === 'truck' ? 215 : vehicleType === 'moto' ? 9 : 33,
        note: 'Tam depo yakıt dolumu'
      },
      {
        id: `exp_seed_2_${vehicleType}`,
        date: daysFromTodayISO(-4),
        category: 'fuel',
        amount: vehicleType === 'truck' ? 16900 : vehicleType === 'moto' ? 620 : 2620,
        odometerKm: startOdo,
        liters: vehicleType === 'truck' ? 195 : vehicleType === 'moto' ? 8.2 : 30.2,
        note: 'Güncel yakıt alımı'
      },
      {
        id: `exp_seed_3_${vehicleType}`,
        date: daysFromTodayISO(-45),
        category: 'maintenance',
        amount: vehicleType === 'truck' ? 38000 : vehicleType === 'moto' ? 2200 : 10800,
        odometerKm: Math.max(0, startOdo - 3200),
        liters: 0,
        note: 'Yağ, filtre & periyodik bakım'
      },
      {
        id: `exp_seed_4_${vehicleType}`,
        date: tireBuyDate,
        category: 'tire',
        amount: tireBuyTotal,
        odometerKm: tireBuyKm,
        liters: 0,
        note: `${tireCount} adet yeni lastik takımı`
      }
    ],
    reminders: [
      {
        id: `rem_oil_${vehicleType}`,
        title: 'Yağ & Filtre Bakımı',
        dueDate: daysFromTodayISO(55),
        dueKm: startOdo + (vehicleType === 'moto' ? 4000 : 12000),
        done: false
      },
      {
        id: `rem_tuv_${vehicleType}`,
        title: 'TÜVTÜRK Muayene',
        dueDate: daysFromTodayISO(18),
        dueKm: null,
        done: false
      },
      {
        id: `rem_ins_${vehicleType}`,
        title: 'Trafik Sigortası / Kasko',
        dueDate: daysFromTodayISO(72),
        dueKm: null,
        done: false
      }
    ],
    lastUpdated: today
  };
}

export function normalizeVehicleRecord(v) {
  const vType = v.vehicleType || (v.fuel?.includes('elektrik') ? 'ev' : 'car');
  const tireCount =
    Number(v.tireCount) || (vType === 'truck' ? 12 : vType === 'bus' ? 6 : vType === 'moto' ? 2 : 4);
  const tireUnitPrice = Number(v.tireUnitPrice) || (vType === 'moto' ? 2450 : 4150);
  const tireLifeKm = Number(v.tireLifeKm) || (vType === 'moto' ? 18000 : 45000);
  const defaults = buildDefaultDrivvoData(vType, tireCount, tireUnitPrice, tireLifeKm);

  return {
    ...v,
    vehicleType: vType,
    tireCount,
    tireUnitPrice,
    tireLifeKm,
    odometerKm: Number.isFinite(Number(v.odometerKm)) ? Number(v.odometerKm) : defaults.odometerKm,
    tireInfo: {
      ...defaults.tireInfo,
      ...(v.tireInfo || {})
    },
    expenses: Array.isArray(v.expenses) ? v.expenses : defaults.expenses,
    reminders: Array.isArray(v.reminders) ? v.reminders : defaults.reminders,
    tripLogs: Array.isArray(v.tripLogs) ? v.tripLogs : [],
    useRealFuelInNav: Boolean(v.useRealFuelInNav),
    physicsConfig: v.physicsConfig && typeof v.physicsConfig === 'object' ? v.physicsConfig : null
  };
}

export function computeVehicleTireAging(vehicle) {
  const v = normalizeVehicleRecord(vehicle);
  const ti = v.tireInfo;
  const usedKm = Math.max(0, (Number(v.odometerKm) || 0) - (Number(ti.purchaseKm) || 0));
  const lifeKm = Math.max(3000, Number(ti.lifeKm) || 45000);
  const kmWearPct = Math.min(100, (usedKm / lifeKm) * 100);

  const buyTime = new Date(ti.purchaseDate || daysFromTodayISO(-180)).getTime();
  const ageDays = Math.max(0, Math.round((Date.now() - (Number.isFinite(buyTime) ? buyTime : Date.now())) / 86400000));
  const maxYears = Math.max(1, Number(ti.maxYears) || 5);
  const ageYears = Number((ageDays / 365.25).toFixed(1));
  const ageWearPct = Math.min(100, (ageYears / maxYears) * 100);

  // Lastik eskime payı: KM aşınması ve kauçuk yaşlanmasının baskın olanı
  const effectiveWearPct = Number(Math.min(100, Math.max(kmWearPct, ageWearPct)).toFixed(1));
  const purchaseTotal = Math.max(0, Number(ti.purchaseTotal) || v.tireCount * v.tireUnitPrice);
  const depreciatedAmount = Math.round((purchaseTotal * effectiveWearPct) / 100);
  const remainingValue = Math.max(0, purchaseTotal - depreciatedAmount);
  const remainingKm = Math.max(0, Math.round(lifeKm - usedKm));
  const costPerKm = Number((purchaseTotal / lifeKm).toFixed(2));
  const monthlyDepreciation = Math.round(purchaseTotal / (maxYears * 12));

  return {
    usedKm,
    remainingKm,
    lifeKm,
    kmWearPct: Number(kmWearPct.toFixed(1)),
    ageDays,
    ageYears,
    maxYears,
    ageWearPct: Number(ageWearPct.toFixed(1)),
    effectiveWearPct,
    purchaseTotal,
    depreciatedAmount,
    remainingValue,
    costPerKm,
    monthlyDepreciation
  };
}

export function computeVehicleDrivvoAnalytics(vehicle) {
  const v = normalizeVehicleRecord(vehicle);
  const expenses = [...(v.expenses || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const totalSpent = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const byCategory = {};
  EXPENSE_CATEGORIES.forEach((c) => {
    byCategory[c.id] = 0;
  });
  expenses.forEach((e) => {
    const key = byCategory[e.category] !== undefined ? e.category : 'trip';
    byCategory[key] += Number(e.amount) || 0;
  });

  // Gerçek yakıt analizi (en az 2 yakıt kaydı varsa km farkından gerçek L/100km ve ₺/km hesapla)
  const fuelLogs = expenses
    .filter((e) => e.category === 'fuel' && Number(e.odometerKm) > 0 && Number(e.liters) > 0)
    .sort((a, b) => Number(a.odometerKm) - Number(b.odometerKm));

  let realLPer100 = null;
  let realFuelCostPerKm = null;
  let fuelSpanKm = 0;
  if (fuelLogs.length >= 2) {
    const first = fuelLogs[0];
    const last = fuelLogs[fuelLogs.length - 1];
    fuelSpanKm = Math.max(0, Number(last.odometerKm) - Number(first.odometerKm));
    if (fuelSpanKm >= 30) {
      const litersAfterFirst = fuelLogs.slice(1).reduce((s, x) => s + (Number(x.liters) || 0), 0);
      const costAfterFirst = fuelLogs.slice(1).reduce((s, x) => s + (Number(x.amount) || 0), 0);
      realLPer100 = Number(((litersAfterFirst / fuelSpanKm) * 100).toFixed(2));
      realFuelCostPerKm = Number((costAfterFirst / fuelSpanKm).toFixed(2));
    }
  }

  // Kayıtlı Sürüş Defteri (Navigasyon Geçmişi) istatistikleri
  const tripLogs = [...(v.tripLogs || [])];
  const totalTripKm = Number(tripLogs.reduce((s, t) => s + (Number(t.drivenKm) || 0), 0).toFixed(1));
  const totalTripCost = Math.round(tripLogs.reduce((s, t) => s + (Number(t.actualCost) || 0), 0));
  const totalTripLiters = Number(tripLogs.reduce((s, t) => s + (Number(t.fuelLiters) || 0), 0).toFixed(2));
  const avgTripLPer100 = totalTripKm >= 1 && totalTripLiters > 0 ? Number(((totalTripLiters / totalTripKm) * 100).toFixed(2)) : null;

  // Bakım + masraf km başı tahmin
  const tireAging = computeVehicleTireAging(v);
  const maintPerKm = Number(((Number(v.maintenanceCost) || 11000) / Math.max(3000, Number(v.maintenanceIntervalKm) || 15000)).toFixed(2));

  // Yaklaşan / geciken hatırlatmalar
  const nowMs = Date.now();
  const reminders = (v.reminders || []).map((r) => {
    const dueMs = r.dueDate ? new Date(r.dueDate).getTime() : null;
    const daysLeft = dueMs ? Math.ceil((dueMs - nowMs) / 86400000) : null;
    const kmLeft = r.dueKm ? Math.round(Number(r.dueKm) - Number(v.odometerKm || 0)) : null;
    const urgent =
      !r.done &&
      ((daysLeft !== null && daysLeft <= 30) || (kmLeft !== null && kmLeft <= 1500));
    const overdue =
      !r.done &&
      ((daysLeft !== null && daysLeft < 0) || (kmLeft !== null && kmLeft < 0));
    return { ...r, daysLeft, kmLeft, urgent, overdue };
  });

  const urgentReminderCount = reminders.filter((r) => r.urgent || r.overdue).length;

  return {
    totalSpent,
    byCategory,
    fuelLogs,
    realLPer100,
    realFuelCostPerKm,
    fuelSpanKm,
    tripLogs,
    tripCount: tripLogs.length,
    totalTripKm,
    totalTripCost,
    totalTripLiters,
    avgTripLPer100,
    tireAging,
    maintPerKm,
    totalRealPerKm: Number(((realFuelCostPerKm || 0) + tireAging.costPerKm + maintPerKm).toFixed(2)),
    reminders,
    urgentReminderCount
  };
}

// Aracım bölümündeki Gerçek Yakıt Tüketimi (yakıt fişlerinden ölçülen) navigasyon & rota hesabına bağlanır
export function resolveEffectiveVehicleForNav(vehicle) {
  const v = normalizeVehicleRecord(vehicle);
  const analytics = computeVehicleDrivvoAnalytics(v);
  const measured = analytics.realLPer100 || analytics.avgTripLPer100 || null;
  const catalogCity = Number(v.cityCons) || 6.5;
  const catalogHwy = Number(v.highwayCons) || 4.8;
  const catalogBlend = Math.max(0.5, catalogCity * 0.45 + catalogHwy * 0.55);

  if (v.useRealFuelInNav && measured && measured > 0.4) {
    const scale = Math.max(0.55, Math.min(1.85, measured / catalogBlend));
    return {
      ...v,
      cityCons: Number((catalogCity * scale).toFixed(2)),
      highwayCons: Number((catalogHwy * scale).toFixed(2)),
      _realFuelApplied: true,
      _measuredLPer100: measured,
      _catalogCityCons: catalogCity,
      _catalogHighwayCons: catalogHwy
    };
  }

  return {
    ...v,
    _realFuelApplied: false,
    _measuredLPer100: measured,
    _catalogCityCons: catalogCity,
    _catalogHighwayCons: catalogHwy
  };
}

export function createVehicleFromCatalog(brand, model, yearGroup, engineId, nickname = '') {
  const bObj = VEHICLE_DATABASE[brand] || VEHICLE_DATABASE['Fiat'];
  const actualBrand = VEHICLE_DATABASE[brand] ? brand : 'Fiat';
  const actualModel = bObj[model] ? model : Object.keys(bObj)[0];
  const mObj = bObj[actualModel];
  const actualYear = mObj[yearGroup] ? yearGroup : Object.keys(mObj)[0];
  const engList = mObj[actualYear] || [];
  const eng = engList.find((e) => e.id === engineId) || engList[0];

  const vType =
    eng?.vehicleType || (eng?.fuel?.includes('elektrik') ? 'ev' : 'car');
  const defaultTire =
    TIRE_CATALOG.find((t) => t.size === eng?.tireSize) ||
    (vType === 'truck'
      ? TIRE_CATALOG.find((t) => t.category === 'truck')
      : vType === 'bus'
      ? TIRE_CATALOG.find((t) => t.category === 'bus')
      : vType === 'moto'
      ? TIRE_CATALOG.find((t) => t.category === 'moto')
      : vType === 'van'
      ? TIRE_CATALOG.find((t) => t.category === 'van')
      : TIRE_CATALOG.find((t) => t.size === '205/55 R16')) ||
    TIRE_CATALOG[0];

  const tireCount = eng?.tireCount ?? defaultTire.count ?? 4;
  const tireUnitPrice = eng?.tireUnitPrice ?? defaultTire.unitPrice ?? 4150;
  const tireLifeKm = eng?.tireLifeKm ?? defaultTire.lifeKm ?? 45000;

  return normalizeVehicleRecord({
    id: `veh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    nickname: nickname.trim() || `${actualBrand} ${actualModel}`,
    brand: actualBrand,
    model: actualModel,
    yearGroup: actualYear,
    engineId: eng.id,
    engineName: eng.name,
    vehicleType: vType,
    fuel: eng.fuel,
    cityCons: eng.city,
    highwayCons: eng.highway,
    axleClass: eng.axleClass || (vType === 'moto' ? 6 : 1),
    batteryKwh: eng.batteryKwh || 60,
    maxPayloadTons: eng.maxPayloadTons ?? (vType === 'truck' ? 26 : vType === 'bus' ? 5 : vType === 'van' ? 1.5 : vType === 'moto' ? 0.2 : 1),
    cargoTons: eng.defaultPayloadTons ?? 0,
    extraLPerTon: eng.extraLPerTon ?? (eng.fuel === 'elektrik_dc' ? 2.4 : vType === 'truck' ? 0.42 : vType === 'bus' ? 0.55 : 0.6),
    tireCount,
    tireSize: eng.tireSize || defaultTire.size,
    tireUnitPrice,
    tireLifeKm,
    marketPrice: eng.marketPrice ?? (vType === 'truck' ? 6800000 : vType === 'bus' ? 14500000 : vType === 'moto' ? 195000 : 1450000),
    maintenanceCost: eng.maintenanceCost ?? (vType === 'truck' ? 42000 : vType === 'bus' ? 48000 : vType === 'moto' ? 2400 : 11500),
    maintenanceIntervalKm: eng.maintenanceIntervalKm ?? (vType === 'truck' ? 60000 : vType === 'bus' ? 40000 : vType === 'moto' ? 5000 : 15000),
    annualKm: vType === 'truck' ? 110000 : vType === 'bus' ? 130000 : vType === 'moto' ? 9000 : 18000
  });
}

export const DEFAULT_SAVED_VEHICLES = [
  {
    ...createVehicleFromCatalog('Fiat', 'Egea Sedan', '2020–2026 (Makyajlı)', 'egea_13_mjet', 'Şahsi Aracım (Egea 1.3)'),
    id: 'veh_default_egea'
  },
  {
    ...createVehicleFromCatalog('Ford', 'Fiesta', '2009–2017 (Mk7 / Mk7.5)', 'fiesta_mk7_14_tdci', 'Ford Fiesta 1.4 TDCi'),
    id: 'veh_default_fiesta'
  },
  {
    ...createVehicleFromCatalog('Togg (Elektrikli EV)', 'T10X / T10F', '2023–2026 (EV)', 'ev_togg_t10x_v2', 'Togg T10X V2 (Elektrikli)'),
    id: 'veh_default_togg'
  },
  {
    ...createVehicleFromCatalog('Ford Trucks (Kamyon/TIR)', 'F-MAX 500 Çekici (TIR)', '2019–2026', 'ford_fmax_500', 'Şirket TIR (F-MAX 500)'),
    id: 'veh_default_fmax'
  }
];

export const DEFAULT_SAVED_ROUTES = [
  {
    id: 'route_default_home_work',
    name: 'Ev → İş',
    icon: 'home_work',
    from: {
      province: 'Bursa',
      district: 'Nilüfer',
      neighborhood: 'Ataevler Mah.',
      street: 'Yılmaz Akkılıç Cad.',
      lat: 40.2248,
      lng: 28.9518
    },
    to: {
      province: 'Bursa',
      district: 'Osmangazi',
      neighborhood: 'Heykel / Atatürk Cad.',
      street: 'Atatürk Cad.',
      lat: 40.1828,
      lng: 29.0672
    },
    preferredMode: 'car_highway',
    createdAt: '2026-12-20T08:00:00.000Z'
  },
  {
    id: 'route_default_kadikoy_besiktas',
    name: 'Kadıköy → Beşiktaş',
    icon: 'coffee',
    from: {
      province: 'İstanbul',
      district: 'Kadıköy',
      neighborhood: 'Caferağa Mah.',
      street: 'Moda Cad.',
      lat: 40.9852,
      lng: 29.0268
    },
    to: {
      province: 'İstanbul',
      district: 'Beşiktaş',
      neighborhood: 'Sinanpaşa Mah.',
      street: 'Barbaros Bulvarı',
      lat: 41.0458,
      lng: 29.0068
    },
    preferredMode: 'car_highway',
    createdAt: '2026-12-20T08:30:00.000Z'
  },
  {
    id: 'route_default_bursa_ist',
    name: 'Bursa → İstanbul',
    icon: 'star',
    from: {
      province: 'Bursa',
      district: 'Nilüfer',
      neighborhood: 'Ataevler Mah.',
      street: 'Yılmaz Akkılıç Cad.',
      lat: 40.2248,
      lng: 28.9518
    },
    to: {
      province: 'İstanbul',
      district: 'Beyoğlu',
      neighborhood: 'Şehit Muhtar Mah.',
      street: 'İstiklal Cad.',
      lat: 41.0338,
      lng: 28.9778
    },
    preferredMode: 'car_highway',
    createdAt: '2026-12-20T09:00:00.000Z'
  }
];

export function loadSavedVehicles() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.VEHICLES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(normalizeVehicleRecord);
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_SAVED_VEHICLES;
}

export function persistSavedVehicles(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.VEHICLES, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function loadActiveVehicleId(vehicles) {
  try {
    const id = localStorage.getItem(STORAGE_KEYS.ACTIVE_VEHICLE);
    if (id && vehicles.some((v) => v.id === id)) return id;
  } catch {
    // ignore
  }
  return vehicles[0]?.id || DEFAULT_SAVED_VEHICLES[0].id;
}

export function persistActiveVehicleId(id) {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_VEHICLE, String(id));
  } catch {
    // ignore
  }
}

export function loadSavedRoutes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ROUTES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, MAX_SAVED_ROUTES);
    }
  } catch {
    // ignore
  }
  return DEFAULT_SAVED_ROUTES;
}

export function persistSavedRoutes(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.ROUTES, JSON.stringify(list.slice(0, MAX_SAVED_ROUTES)));
  } catch {
    // ignore
  }
}

// ============================================================================
// ADRESLERİM (EV ADRESİM, İŞ ADRESİM, FAVORİ & KAYITLI ADRESLER)
// ============================================================================
export const DEFAULT_SAVED_ADDRESSES = [
  {
    id: 'addr_home',
    name: 'Ev Adresim',
    type: 'home',
    isFavorite: true,
    isPinned: true,
    point: {
      province: 'Bursa',
      district: 'Nilüfer',
      neighborhood: 'Ataevler Mah.',
      street: 'Yılmaz Akkılıç Cad.',
      houseNumber: '',
      lat: 40.2248,
      lng: 28.9518
    },
    createdAt: '2026-12-20T08:00:00.000Z'
  },
  {
    id: 'addr_work',
    name: 'İş Adresim',
    type: 'work',
    isFavorite: true,
    isPinned: true,
    point: {
      province: 'Bursa',
      district: 'Osmangazi',
      neighborhood: 'Heykel / Atatürk Cad.',
      street: 'Atatürk Cad.',
      houseNumber: '',
      lat: 40.1828,
      lng: 29.0672
    },
    createdAt: '2026-12-20T08:05:00.000Z'
  }
];

export function loadSavedAddresses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ADDRESSES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Ev ve İş her zaman mevcut olsun
        const hasHome = parsed.some((a) => a.id === 'addr_home');
        const hasWork = parsed.some((a) => a.id === 'addr_work');
        const result = [...parsed];
        if (!hasWork) result.unshift(DEFAULT_SAVED_ADDRESSES[1]);
        if (!hasHome) result.unshift(DEFAULT_SAVED_ADDRESSES[0]);
        return result;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_SAVED_ADDRESSES;
}

export function persistSavedAddresses(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.ADDRESSES, JSON.stringify(list));
  } catch {
    // ignore
  }
}

