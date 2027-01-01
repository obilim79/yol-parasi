// ============================================================================
// YOL PARASI — MULTİMODAL MALİYET, YÜK (TON), LASTİK & GİŞE HESAPLAMA MOTORU
// ============================================================================
import {
  DEFAULT_FUEL_PRICES,
  DEFAULT_CITY_TRANSIT,
  TURKEY_PROVINCES
} from '../data/turkeyData';

export function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export function detectTollsFromPolyline(tollGatesDb, polyline, axleClass) {
  if (!Array.isArray(polyline) || polyline.length < 2) return [];
  const detected = [];
  for (const gate of tollGatesDb) {
    let hit = false;
    const step = polyline.length > 180 ? 2 : 1;
    for (let i = 0; i < polyline.length; i += step) {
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
        lat: gate.lat,
        lng: gate.lng,
        price: gate.prices?.[axleClass] ?? gate.prices?.[1] ?? 0
      });
    }
  }
  return detected;
}

export function getFallbackTollsForPair(tollGatesDb, fromCity, toCity, axleClass) {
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
      lat: g.lat,
      lng: g.lng,
      price: g.prices?.[axleClass] ?? g.prices?.[1] ?? 0
    }));
}

export function getFerryCrossingForPair(fromCity, toCity, axleClass) {
  const pair = [fromCity, toCity].sort().join('-');
  if (pair === 'Bursa-İstanbul' || pair === 'İstanbul-Yalova') {
    const prices = { 1: 850, 2: 1460, 3: 1950, 4: 2450, 5: 3150, 6: 450 };
    return {
      name: 'Eskihisar–Topçular Arabalı Vapur (İDO/Negmar)',
      price: prices[axleClass] ?? prices[1],
      savedHighwayKm: 42,
      extraWaitMin: 35,
      viaCoord: [40.7685, 29.4292]
    };
  }
  if (pair === 'Çanakkale-İstanbul' || pair === 'Çanakkale-Tekirdağ') {
    const prices = { 1: 790, 2: 1090, 3: 1520, 4: 1850, 5: 2450, 6: 350 };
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

export function findNearestTransitHub(cityName, coord) {
  if (cityName === 'Bursa') {
    const hubs = [
      { name: 'BursaRay Ataevler / İhsaniye', lat: 40.2195, lng: 28.9665, lineCode: 'BursaRay M2', prFee: 55 },
      { name: 'BursaRay Özlüce / Yüzüncüyıl', lat: 40.2282, lng: 28.9112, lineCode: 'BursaRay M2', prFee: 55 },
      { name: 'BursaRay Şehreküstü / Osmangazi', lat: 40.1865, lng: 29.0612, lineCode: 'BursaRay M1/M2', prFee: 65 }
    ];
    let best = hubs[0];
    let minD = Infinity;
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
      { name: 'M2 Yenikapı / Taksim & Marmaray', lat: 41.0055, lng: 28.9518, lineCode: 'M2 + Marmaray', prFee: 110 },
      { name: 'Kadıköy Ayrılık Çeşmesi (M4)', lat: 40.9965, lng: 29.0315, lineCode: 'M4 + Marmaray', prFee: 110 }
    ];
    let best = hubs[0];
    let minD = Infinity;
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
    name: `${cityName} Merkez Aktarma`,
    lat: prov.lat,
    lng: prov.lng,
    lineCode: `${cityName} Raylı Sistem / Otobüs`,
    prFee: 70,
    driveKm: 2.0
  };
}

export function getCitySingleTicketPrice(cityName, liveTransit = DEFAULT_CITY_TRANSIT) {
  return liveTransit?.[cityName]?.full ?? DEFAULT_CITY_TRANSIT[cityName]?.full ?? 32.0;
}

export function computeParkingCost(zones, zoneId, hours) {
  const hrs = Math.max(0, Number(hours) || 0);
  if (hrs === 0) return 0;
  const zone = zones.find((z) => z.id === zoneId) || zones[0];
  if (!zone || !Array.isArray(zone.rates)) return 0;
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
  return days * h24 + remCost;
}

export function getIntercityCorridorData(fromCity, toCity, airKm) {
  const pair = [fromCity, toCity].sort().join('-');
  if (pair === 'Bursa-İstanbul') {
    return {
      bus: { price: 550, durationMin: 155, operators: 'Kamil Koç / Pamukkale / Nilüfer / BBBUS' },
      train: { available: true, price: 690, durationMin: 185, operators: 'Bursa–Bilecik + TCDD YHT' },
      seabus: { available: true, price: 720, durationMin: 115, operators: 'BUDO / İDO (Mudanya ↔ Eminönü)' },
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
      train: { available: true, price: 990, durationMin: 265, operators: 'TCDD YHT Ekspres' },
      seabus: { available: false, price: 0, durationMin: 0, operators: '' },
      flight: { available: true, price: 2450, durationMin: 195, operators: 'THY / AJet / Pegasus' }
    };
  }
  if (pair === 'İstanbul-İzmir') {
    return {
      bus: { price: 980, durationMin: 360, operators: 'Pamukkale / Kamil Koç / Metro' },
      train: { available: false, price: 0, durationMin: 0, operators: '' },
      seabus: { available: false, price: 0, durationMin: 0, operators: '' },
      flight: { available: true, price: 2390, durationMin: 190, operators: 'THY / Pegasus / SunExpress' }
    };
  }

  const estBusPrice = Math.max(300, Math.round(airKm * 1.9));
  const yhtCities = ['Ankara', 'İstanbul', 'Eskişehir', 'Konya', 'Kocaeli', 'Sakarya', 'Bilecik', 'Sivas', 'Yozgat', 'Karaman'];
  const hasYht = yhtCities.includes(fromCity) && yhtCities.includes(toCity);
  const hasFlight = airKm >= 290;

  return {
    bus: { price: estBusPrice, durationMin: Math.round(((airKm * 1.25) / 74) * 60 + 25), operators: 'Şehirler Arası Otobüs' },
    train: { available: hasYht, price: Math.round(estBusPrice * 1.18), durationMin: Math.round(((airKm * 1.15) / 138) * 60 + 25), operators: 'TCDD YHT' },
    seabus: { available: false, price: 0, durationMin: 0, operators: '' },
    flight: { available: hasFlight, price: Math.max(2150, Math.round(2100 + airKm * 1.35)), durationMin: 200, operators: 'THY / AJet / Pegasus' }
  };
}

export function computeVehicleTireAndOwnership(vehicle = {}) {
  const safeCount = Math.max(2, Number(vehicle.tireCount) || 4);
  const cargoMult = 1 + Math.min(0.45, (Math.max(0, Number(vehicle.cargoTons) || 0) / Math.max(1, vehicle.maxPayloadTons || 1)) * 0.22);
  const garajTireTotal = Number(vehicle.tireInfo?.purchaseTotal);
  const tireSetTotal =
    Number.isFinite(garajTireTotal) && garajTireTotal > 0
      ? Math.round(garajTireTotal)
      : Math.round((Number(vehicle.tireUnitPrice) || 4000) * safeCount);
  const garajTireLife = Number(vehicle.tireInfo?.lifeKm);
  const tireLifeKm = Math.max(
    5000,
    Number.isFinite(garajTireLife) && garajTireLife > 0 ? garajTireLife : Number(vehicle.tireLifeKm) || 45000
  );
  const tirePerKm = Number(((tireSetTotal / tireLifeKm) * cargoMult).toFixed(2));
  const depPct = Number.isFinite(Number(vehicle.annualDepreciationPct))
    ? Math.max(0, Math.min(35, Number(vehicle.annualDepreciationPct)))
    : 8;
  const depPerKm = Number((((Number(vehicle.marketPrice) || 1400000) * (depPct / 100)) / Math.max(2000, Number(vehicle.annualKm) || 18000)).toFixed(2));
  const maintPerKm = Number(((Number(vehicle.maintenanceCost) || 11500) / Math.max(3000, Number(vehicle.maintenanceIntervalKm) || 15000)).toFixed(2));
  const totalPerKm = Number((depPerKm + tirePerKm + maintPerKm).toFixed(2));
  return { tireCount: safeCount, tireSetTotal, tireLifeKm, tirePerKm, depPerKm, maintPerKm, totalPerKm };
}

export function calculateMultimodalRoute({
  fromPoint,
  toPoint,
  osrmData,
  vehicle,
  fuelPrices,
  destFuelPrices,
  liveTollGates,
  liveParkingZones,
  liveCityTransit,
  tollOverrides = {},
  isRoundTrip = false,
  trafficLevel = 'normal',
  parkingHours = 0,
  passengers = 1
}) {
  const fromCity = fromPoint.province;
  const toCity = toPoint.province;
  const isIntraCity = fromCity === toCity;
  const airKm = calculateHaversineKm(fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng);
  const totalRawKm = osrmData.distanceKm ?? Math.max(1.0, Number((airKm * 1.26).toFixed(1)));
  const totalRawMin = osrmData.durationMin ?? Math.max(5, Math.round((totalRawKm / 65) * 60 + 8));

  const tripMult = isRoundTrip ? 2 : 1;
  const trafficMult = trafficLevel === 'fluent' ? 1.0 : trafficLevel === 'normal' ? 1.12 : 1.28;
  const urbanSingleKm = isIntraCity ? totalRawKm : Math.min(totalRawKm * 0.42, 16);
  const highwaySingleKm = Math.max(0, Number((totalRawKm - urbanSingleKm).toFixed(1)));

  const safeCargoTons = Math.max(0, Number(vehicle.cargoTons) || 0);
  const extraPerTon = Number(vehicle.extraLPerTon) || 0.45;
  const cargoExtraCity = Number((safeCargoTons * extraPerTon * 1.12).toFixed(2));
  const cargoExtraHighway = Number((safeCargoTons * extraPerTon).toFixed(2));

  // Araç 100 km/s hızda yüksek devirle (örn. 3.000 d/d) dönüyorsa otoyol tüketimi gerçekçi olarak artar
  const customRpm100 = Number(vehicle?.physicsConfig?.rpmAt100Kmh);
  const isDieselVeh = vehicle.fuel === 'motorin';
  const isEvVeh = vehicle.fuel === 'elektrik_ac' || vehicle.fuel === 'elektrik_dc' || vehicle.vehicleType === 'ev';
  const isHeavyVeh = vehicle.vehicleType === 'truck' || vehicle.vehicleType === 'bus';
  let hwyRpmFactor = 1.0;
  if (!isEvVeh && !isHeavyVeh && Number.isFinite(customRpm100) && customRpm100 >= 1200) {
    const neutralRpm = isDieselVeh ? 2150 : 2450;
    const diff = customRpm100 - neutralRpm;
    if (diff > 150) {
      hwyRpmFactor = Math.min(1.22, 1 + (diff / 1000) * 0.14);
    } else if (diff < -150) {
      hwyRpmFactor = Math.max(0.92, 1 + (diff / 1000) * 0.08);
    }
  }

  const effCityCons = Number((vehicle.cityCons * trafficMult + cargoExtraCity).toFixed(2));
  const effHwyCons = Number((vehicle.highwayCons * hwyRpmFactor + cargoExtraHighway).toFixed(2));

  const fuelType = vehicle.fuel || 'benzin';
  const isElectric = fuelType === 'elektrik_ac' || fuelType === 'elektrik_dc';
  const unitSymbol = isElectric ? 'kWh' : 'L';
  const oPrice = Number(fuelPrices?.[fuelType] ?? DEFAULT_FUEL_PRICES[fuelType] ?? 75);
  const dPrice = Number(destFuelPrices?.[fuelType] ?? oPrice);
  const unitPrice = isIntraCity ? oPrice : Number((oPrice * 0.6 + dPrice * 0.4).toFixed(2));

  const emptySingleUnits = Number(((urbanSingleKm * (vehicle.cityCons * trafficMult) + highwaySingleKm * vehicle.highwayCons) / 100).toFixed(2));
  const singleFuelUnits = Number(((urbanSingleKm * effCityCons + highwaySingleKm * effHwyCons) / 100).toFixed(2));
  const totalFuelUnits = Number((singleFuelUnits * tripMult).toFixed(2));
  const fuelCost = Math.round(totalFuelUnits * unitPrice);
  const cargoExtraFuelUnits = Number((Math.max(0, singleFuelUnits - emptySingleUnits) * tripMult).toFixed(2));
  const cargoFuelExtraCost = Math.round(cargoExtraFuelUnits * unitPrice);

  const ownership = computeVehicleTireAndOwnership(vehicle);
  const routeTireCost = Number((totalRawKm * tripMult * ownership.tirePerKm).toFixed(2));
  const routeMaintCost = Number((totalRawKm * tripMult * ownership.maintPerKm).toFixed(2));
  const routeDepCost = Number((totalRawKm * tripMult * ownership.depPerKm).toFixed(2));
  const axleClass = Number(vehicle.axleClass) || 1;

  const applyTollOverride = (t) => ({
    ...t,
    price: tollOverrides[t.id] !== undefined && tollOverrides[t.id] !== '' ? Number(tollOverrides[t.id]) : t.price
  });

  const geoTolls = osrmData?.isTollFree
    ? []
    : detectTollsFromPolyline(liveTollGates, osrmData.polyline, axleClass).map(applyTollOverride);
  const highwayTollsSingle = osrmData?.isTollFree
    ? []
    : geoTolls.length > 0
    ? geoTolls
    : !isIntraCity
    ? getFallbackTollsForPair(liveTollGates, fromCity, toCity, axleClass).map(applyTollOverride)
    : [];
  const totalTollCost = highwayTollsSingle.reduce((acc, t) => acc + t.price, 0) * tripMult;

  const destParkZoneId = toCity === 'İstanbul' ? 'ispark_1' : toCity === 'Bursa' ? 'bursa_local' : 'ankara_izmir';
  const parkingCost = computeParkingCost(liveParkingZones, destParkZoneId, parkingHours);

  const nearestOriginHub = findNearestTransitHub(fromCity, fromPoint);
  const nearestDestHub = findNearestTransitHub(toCity, toPoint);
  const originTicket = getCitySingleTicketPrice(fromCity, liveCityTransit);
  const destTicket = getCitySingleTicketPrice(toCity, liveCityTransit);
  const corridor = getIntercityCorridorData(fromCity, toCity, airKm);
  const totalPax = Math.max(1, Number(passengers) || 1);

  const carDuration = Math.round(totalRawMin * (trafficLevel === 'heavy' ? 1.25 : trafficLevel === 'normal' ? 1.08 : 1.0) * tripMult);
  const drivenKm = Number((totalRawKm * tripMult).toFixed(1));
  const ownershipCost = Math.round(drivenKm * ownership.totalPerKm);

  const options = [];

  // 1. Kendi Aracım (Otoyol & Köprü)
  const carItems = [
    {
      label: `Yakıt / Enerji (${totalFuelUnits} ${unitSymbol} × ${unitPrice.toFixed(2)} ₺)`,
      amount: fuelCost,
      cat: 'fuel'
    },
    ...highwayTollsSingle.map((t) => ({
      label: `${t.name} (${axleClass}. Sınıf${isRoundTrip ? ' ×2' : ''})`,
      amount: t.price * tripMult,
      cat: 'toll'
    }))
  ];
  if (parkingCost > 0) {
    carItems.push({ label: `Varış Otopark (${parkingHours} saat)`, amount: parkingCost, cat: 'parking' });
  }
  const carTotal = carItems.reduce((s, i) => s + i.amount, 0);
  options.push({
    id: 'car_highway',
    shortLabel: vehicle.vehicleType === 'truck' ? 'Kamyon / TIR' : vehicle.vehicleType === 'bus' ? 'Otobüs' : 'Araba',
    title:
      vehicle.vehicleType === 'truck'
        ? 'Kamyon / TIR (Otoyol & Gişe)'
        : vehicle.vehicleType === 'bus'
        ? 'Otobüs / Midibüs (Otoyol)'
        : 'Kendi Aracımla (Otoyol & Köprü)',
    totalCost: carTotal,
    perPersonCost: Math.round(carTotal / totalPax),
    ownershipCost,
    generalizedCost: carTotal + ownershipCost,
    durationMin: carDuration,
    drivenTotalKm: drivenKm,
    fuelCost,
    tollCost: totalTollCost,
    parkingCost,
    items: carItems
  });

  // 2. Arabalı Vapur / Feribot
  const ferry = !isIntraCity ? getFerryCrossingForPair(fromCity, toCity, axleClass) : null;
  if (ferry) {
    const ferryKm = Math.max(5, totalRawKm - ferry.savedHighwayKm);
    const ferryFuelUnits = Number(((ferryKm / Math.max(1, totalRawKm)) * singleFuelUnits * tripMult).toFixed(2));
    const ferryFuelCost = Math.round(ferryFuelUnits * unitPrice);
    const ferryTollCost = ferry.price * tripMult;
    const items = [
      { label: `Yakıt (${ferryFuelUnits} ${unitSymbol})`, amount: ferryFuelCost, cat: 'fuel' },
      { label: `${ferry.name}${isRoundTrip ? ' ×2' : ''}`, amount: ferryTollCost, cat: 'toll' },
      ...(parkingCost > 0 ? [{ label: `Varış Otopark (${parkingHours} saat)`, amount: parkingCost, cat: 'parking' }] : [])
    ];
    const total = items.reduce((s, i) => s + i.amount, 0);
    options.push({
      id: 'car_ferry',
      shortLabel: 'Feribot',
      title: 'Arabalı Vapur / Feribot',
      totalCost: total,
      perPersonCost: Math.round(total / totalPax),
      ownershipCost: Math.round(ferryKm * tripMult * ownership.totalPerKm),
      generalizedCost: total + Math.round(ferryKm * tripMult * ownership.totalPerKm),
      durationMin: carDuration + ferry.extraWaitMin * tripMult,
      drivenTotalKm: Number((ferryKm * tripMult).toFixed(1)),
      fuelCost: ferryFuelCost,
      tollCost: ferryTollCost,
      parkingCost,
      items
    });
  }

  // 3. Park Et & Devam Et (P+R)
  if (vehicle.vehicleType === 'car') {
    const prDriveSingle = nearestOriginHub.driveKm;
    const prFuelCost = Math.round(((prDriveSingle * effCityCons) / 100) * unitPrice * tripMult);
    const prParkFee = nearestOriginHub.prFee;
    const transitTickets = Math.round((isIntraCity ? originTicket : originTicket + destTicket) * totalPax * tripMult);
    const intercityBus = isIntraCity ? 0 : Math.round(corridor.bus.price * totalPax * tripMult);
    const items = [
      { label: `İstasyona Sürüş (${(prDriveSingle * tripMult).toFixed(1)} km)`, amount: prFuelCost, cat: 'fuel' },
      { label: `P+R Otopark (${nearestOriginHub.name})`, amount: prParkFee, cat: 'parking' },
      { label: `Şehir İçi Raylı / Otobüs (${totalPax} kişi)`, amount: transitTickets, cat: 'ticket' },
      ...(intercityBus > 0 ? [{ label: `Şehirler Arası Otobüs (${totalPax} kişi)`, amount: intercityBus, cat: 'ticket' }] : [])
    ];
    const total = items.reduce((s, i) => s + i.amount, 0);
    options.push({
      id: 'park_and_ride',
      shortLabel: 'Park & Metro',
      title: 'Park Et & Devam Et (Araba + Metro)',
      totalCost: total,
      perPersonCost: Math.round(total / totalPax),
      ownershipCost: Math.round(prDriveSingle * tripMult * ownership.totalPerKm),
      generalizedCost: total + Math.round(prDriveSingle * tripMult * ownership.totalPerKm),
      durationMin: (isIntraCity ? Math.round(totalRawMin * 1.15) : corridor.bus.durationMin + 30) * tripMult,
      drivenTotalKm: Number((prDriveSingle * tripMult).toFixed(1)),
      items
    });
  }

  // 4. Toplu Taşıma (Metro + Otobüs)
  {
    const cityTickets = Math.round((isIntraCity ? originTicket * 2 : originTicket + destTicket) * totalPax * tripMult);
    const intercityBus = isIntraCity ? 0 : Math.round(corridor.bus.price * totalPax * tripMult);
    const items = [
      { label: `Şehir İçi Metro / Otobüs (${totalPax} kişi)`, amount: cityTickets, cat: 'ticket' },
      ...(intercityBus > 0 ? [{ label: `Şehirler Arası Otobüs (${corridor.bus.operators})`, amount: intercityBus, cat: 'ticket' }] : [])
    ];
    const total = items.reduce((s, i) => s + i.amount, 0);
    options.push({
      id: 'public_transit',
      shortLabel: 'Toplu Taşıma',
      title: isIntraCity ? 'Tam Toplu Taşıma (Metro / Otobüs)' : 'Şehirler Arası Otobüs + Metro',
      totalCost: total,
      perPersonCost: Math.round(total / totalPax),
      ownershipCost: 0,
      generalizedCost: total,
      durationMin: (isIntraCity ? Math.round(totalRawMin * 1.25 + 10) : corridor.bus.durationMin + 35) * tripMult,
      drivenTotalKm: 0,
      items
    });
  }

  // 5. TCDD YHT Hızlı Tren
  if (!isIntraCity && corridor.train.available) {
    const trainFare = Math.round(corridor.train.price * totalPax * tripMult);
    const localFare = Math.round((originTicket + destTicket) * totalPax * tripMult);
    const items = [
      { label: `TCDD YHT Bileti (${totalPax} kişi)`, amount: trainFare, cat: 'ticket' },
      { label: 'Gar Metro / Tramvay Aktarmaları', amount: localFare, cat: 'ticket' }
    ];
    const total = trainFare + localFare;
    options.push({
      id: 'intercity_train',
      shortLabel: 'YHT Tren',
      title: 'TCDD YHT Yüksek Hızlı Tren',
      totalCost: total,
      perPersonCost: Math.round(total / totalPax),
      ownershipCost: 0,
      generalizedCost: total,
      durationMin: (corridor.train.durationMin + 25) * tripMult,
      drivenTotalKm: 0,
      items
    });
  }

  // 6. Deniz Otobüsü (BUDO / İDO)
  if (!isIntraCity && corridor.seabus.available) {
    const seaFare = Math.round(corridor.seabus.price * totalPax * tripMult);
    const localFare = Math.round((originTicket + destTicket) * totalPax * tripMult);
    const total = seaFare + localFare;
    options.push({
      id: 'sea_bus',
      shortLabel: 'Deniz Otobüsü',
      title: 'BUDO / İDO Deniz Otobüsü',
      totalCost: total,
      perPersonCost: Math.round(total / totalPax),
      ownershipCost: 0,
      generalizedCost: total,
      durationMin: (corridor.seabus.durationMin + 30) * tripMult,
      drivenTotalKm: 0,
      items: [
        { label: `Deniz Otobüsü (${corridor.seabus.operators})`, amount: seaFare, cat: 'ticket' },
        { label: 'İskele Aktarmaları', amount: localFare, cat: 'ticket' }
      ]
    });
  }

  // 7. Uçak
  if (!isIntraCity && corridor.flight.available) {
    const flightFare = Math.round(corridor.flight.price * totalPax * tripMult);
    const transferFare = Math.round(320 * totalPax * tripMult);
    const total = flightFare + transferFare;
    options.push({
      id: 'intercity_flight',
      shortLabel: 'Uçak',
      title: 'Uçak + Havalimanı Transferi',
      totalCost: total,
      perPersonCost: Math.round(total / totalPax),
      ownershipCost: 0,
      generalizedCost: total,
      durationMin: corridor.flight.durationMin * tripMult,
      drivenTotalKm: 0,
      items: [
        { label: `Uçak Bileti (${corridor.flight.operators})`, amount: flightFare, cat: 'ticket' },
        { label: 'Havaist / Havaş & Metro Transferi', amount: transferFare, cat: 'ticket' }
      ]
    });
  }

  // 8. Ticari Taksi
  {
    const taxiMeter = Math.round((42 + totalRawKm * 41) * tripMult);
    const total = taxiMeter + totalTollCost;
    options.push({
      id: 'pure_taxi',
      shortLabel: 'Taksi',
      title: 'Kapıdan Kapıya Ticari Taksi',
      totalCost: total,
      perPersonCost: Math.round(total / totalPax),
      ownershipCost: 0,
      generalizedCost: total,
      durationMin: carDuration,
      drivenTotalKm: 0,
      items: [
        { label: `Taksimetre (${drivenKm} km)`, amount: taxiMeter, cat: 'ticket' },
        ...(totalTollCost > 0 ? [{ label: 'Köprü & Otoyol Gişeleri', amount: totalTollCost, cat: 'toll' }] : [])
      ]
    });
  }

  return {
    isIntraCity,
    airKm,
    totalRawKm,
    totalRawMin,
    urbanSingleKm,
    highwaySingleKm,
    effCityCons,
    effHwyCons,
    unitSymbol,
    unitPrice,
    isElectric,
    totalFuelUnits,
    fuelCost,
    cargoExtraFuelUnits,
    cargoFuelExtraCost,
    routeTireCost,
    routeMaintCost,
    routeDepCost,
    cargoTons: safeCargoTons,
    ownership,
    highwayTollsSingle,
    totalTollCost,
    parkingCost,
    nearestOriginHub,
    nearestDestHub,
    originTicket,
    destTicket,
    corridor,
    totalPax,
    options
  };
}
