// ============================================================================
// YOL PARASI — KALICI ARAÇ GARAJI & KAYITLI 10 GÜZERGÂH YÖNETİMİ (localStorage)
// ============================================================================
import { VEHICLE_DATABASE, TIRE_CATALOG } from '../data/turkeyData';

export const MAX_SAVED_ROUTES = 10;

const STORAGE_KEYS = {
  VEHICLES: 'yolparasi_garage_v2',
  ACTIVE_VEHICLE: 'yolparasi_active_vehicle_v2',
  ROUTES: 'yolparasi_saved_routes_v2'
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

export function createVehicleFromCatalog(brand, model, yearGroup, engineId, nickname = '') {
  const bObj = VEHICLE_DATABASE[brand] || VEHICLE_DATABASE['Fiat'];
  const actualBrand = VEHICLE_DATABASE[brand] ? brand : 'Fiat';
  const actualModel = bObj[model] ? model : Object.keys(bObj)[0];
  const mObj = bObj[actualModel];
  const actualYear = mObj[yearGroup] ? yearGroup : Object.keys(mObj)[0];
  const engList = mObj[actualYear] || [];
  const eng = engList.find((e) => e.id === engineId) || engList[0];

  const vType = eng?.vehicleType || 'car';
  const defaultTire =
    TIRE_CATALOG.find((t) => t.size === eng?.tireSize) ||
    (vType === 'truck' ? TIRE_CATALOG[5] : vType === 'bus' ? TIRE_CATALOG[7] : TIRE_CATALOG[1]);

  return {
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
    axleClass: eng.axleClass || 1,
    batteryKwh: eng.batteryKwh || 60,
    maxPayloadTons: eng.maxPayloadTons ?? (vType === 'truck' ? 26 : vType === 'bus' ? 5 : 1),
    cargoTons: eng.defaultPayloadTons ?? 0,
    extraLPerTon: eng.extraLPerTon ?? (eng.fuel === 'elektrik_dc' ? 2.4 : vType === 'truck' ? 0.42 : vType === 'bus' ? 0.55 : 0.6),
    tireCount: eng.tireCount ?? defaultTire.count ?? 4,
    tireSize: eng.tireSize || defaultTire.size,
    tireUnitPrice: eng.tireUnitPrice ?? defaultTire.unitPrice,
    tireLifeKm: eng.tireLifeKm ?? defaultTire.lifeKm,
    marketPrice: eng.marketPrice ?? (vType === 'truck' ? 6800000 : vType === 'bus' ? 14500000 : 1450000),
    maintenanceCost: eng.maintenanceCost ?? (vType === 'truck' ? 42000 : vType === 'bus' ? 48000 : 11500),
    maintenanceIntervalKm: eng.maintenanceIntervalKm ?? (vType === 'truck' ? 60000 : vType === 'bus' ? 40000 : 15000),
    annualKm: vType === 'truck' ? 110000 : vType === 'bus' ? 130000 : 18000
  };
}

export const DEFAULT_SAVED_VEHICLES = [
  {
    ...createVehicleFromCatalog('Fiat', 'Egea Sedan', '2020–2026 (Makyajlı)', 'egea_13_mjet', 'Şahsi Aracım (Egea 1.3)'),
    id: 'veh_default_egea'
  },
  {
    ...createVehicleFromCatalog('Ford Trucks (Kamyon/TIR)', 'F-MAX 500 Çekici (TIR)', '2019–2026', 'ford_fmax_500', 'Şirket TIR (F-MAX 500)'),
    id: 'veh_default_fmax'
  },
  {
    ...createVehicleFromCatalog('Mercedes-Benz Otobüs', 'Travego 16 SHD / Tourismo 16', '2018–2026 (Euro 6)', 'mb_travego_16shd', 'Turizm Otobüsü (Travego 16)'),
    id: 'veh_default_travego'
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
      lat: 40.2244,
      lng: 28.9512
    },
    to: {
      province: 'Bursa',
      district: 'Osmangazi',
      neighborhood: 'Heykel / Atatürk Cad.',
      lat: 40.1828,
      lng: 29.0672
    },
    preferredMode: 'car_highway',
    createdAt: '2026-12-20T08:00:00.000Z'
  },
  {
    id: 'route_default_bursa_ist',
    name: 'Bursa → İstanbul',
    icon: 'star',
    from: {
      province: 'Bursa',
      district: 'Nilüfer',
      neighborhood: 'Ataevler Mah.',
      lat: 40.2244,
      lng: 28.9512
    },
    to: {
      province: 'İstanbul',
      district: 'Beyoğlu',
      neighborhood: 'İstiklal Cad. / Şehit Muhtar Mah.',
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
        return parsed.map((v) => ({
          ...v,
          tireCount: Number(v.tireCount) || (v.vehicleType === 'truck' ? 12 : v.vehicleType === 'bus' ? 6 : 4)
        }));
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
