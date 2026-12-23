// ============================================================================
// YOL PARASI — 3 ETAPLI HİBRİT & AKTARMALI ŞEHİR İÇİ ULAŞIM MOTORU
// (Araba + Ücretsiz Sokak / P+R Park + Metro / Otobüs / Vapur / Minibüs + Yürü / Taksi)
// ============================================================================
import { getUrbanTransitForCity } from '../data/urbanTransitData';
import { calculateHaversineKm, findNearestTransitHub } from './routeCalculator';
import { buildCumulativeKm } from './navigationEngine';

export const DEFAULT_HYBRID_CONFIG = {
  leg1Mode: 'car',          // 'car' | 'walk' | 'bus' | 'minibus' | 'taxi'
  parkingType: 'street_free', // 'street_free' | 'pr_park' | 'paid_park'
  leg1Km: 1.8,              // Evden ilk durağa mesafe (km)
  leg2Mode: 'metro',        // 'metro' | 'bus' | 'ferry' | 'minibus'
  leg2LineCode: '',         // Boşsa şehrin ilk hattı otomatik seçilir
  leg3Mode: 'walk',         // 'walk' | 'bus' | 'minibus' | 'taxi'
  leg3Km: 1.2,              // İndikten sonra hedefe mesafe (km)
  cardType: 'full'          // 'full' | 'student'
};

function interpolateCoord(a, b, t) {
  return {
    lat: Number((a.lat + (b.lat - a.lat) * t).toFixed(6)),
    lng: Number((a.lng + (b.lng - a.lng) * t).toFixed(6))
  };
}

function slicePolylineByFraction(polyline, tStart, tEnd) {
  if (!Array.isArray(polyline) || polyline.length < 2) return [];
  const lastIdx = polyline.length - 1;
  const i0 = Math.max(0, Math.min(lastIdx, Math.floor(tStart * lastIdx)));
  const i1 = Math.max(i0 + 1, Math.min(lastIdx, Math.ceil(tEnd * lastIdx)));
  const seg = polyline.slice(i0, i1 + 1);
  return seg.length >= 2 ? seg : [polyline[0], polyline[lastIdx]];
}

export function computeHybridTransitPlan({
  config,
  fromPoint,
  toPoint,
  totalRoadKm,
  vehicle,
  fuelPricePerUnit,
  isRoundTrip = false,
  passengers = 1,
  parkingHours = 8,
  customFares = null,
  osrmPolyline = null
}) {
  const city = fromPoint.province;
  const cityDb = getUrbanTransitForCity(city, fromPoint);
  const fares = { ...cityDb.fares, ...(customFares || {}) };
  const isStudent = config.cardType === 'student';
  const pax = Math.max(1, Number(passengers) || 1);
  const mult = isRoundTrip ? 2 : 1;

  const safeTotalKm = Math.max(2.0, Number(totalRoadKm) || calculateHaversineKm(fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng) * 1.25);

  // Etap mesafelerini toplam rotaya orantılı ama kullanıcı ayarını koruyarak hesapla
  const maxLeg1 = Math.min(safeTotalKm * 0.4, 15);
  const maxLeg3 = Math.min(safeTotalKm * 0.4, 15);
  const leg1Km = Number(Math.max(0.3, Math.min(maxLeg1, Number(config.leg1Km) || 1.5)).toFixed(1));
  const leg3Km = Number(Math.max(0.2, Math.min(maxLeg3, Number(config.leg3Km) || 1.0)).toFixed(1));
  const leg2Km = Number(Math.max(1.0, safeTotalKm - leg1Km - leg3Km).toFixed(1));

  // Şehrin aktif hatlarını seç
  const availableLeg2Lines =
    config.leg2Mode === 'metro'
      ? cityDb.metroLines
      : config.leg2Mode === 'bus'
      ? cityDb.busLines
      : config.leg2Mode === 'ferry'
      ? cityDb.ferryLines.length > 0
        ? cityDb.ferryLines
        : cityDb.busLines
      : cityDb.minibusLines;

  const selectedLine =
    availableLeg2Lines.find((l) => l.code === config.leg2LineCode) ||
    availableLeg2Lines[0] || {
      code: 'HAT',
      name: `${city} Ana Toplu Taşıma Hattı`,
      freqMin: 10,
      hours: '06:00 – 23:30',
      fare: fares.busFull
    };

  const nearestHub = findNearestTransitHub(city, fromPoint);
  const destHub = findNearestTransitHub(toPoint.province, toPoint);

  // Belediye kartı aktarma sayacı (aynı kartla peş peşe binişlerde indirim uygula!)
  let municipalBoardings = 0;
  const chargeMunicipalTicket = (baseFull, baseStudent) => {
    municipalBoardings += 1;
    if (isStudent) {
      if (municipalBoardings === 1) return baseStudent;
      return Math.min(baseStudent, fares.transfer1 === 0 ? 0 : Math.round(baseStudent * 0.55));
    }
    if (municipalBoardings === 1) return baseFull;
    if (municipalBoardings === 2) return fares.transfer1;
    return fares.transfer2;
  };

  const calcMinibusFare = (km) => {
    if (isStudent) return fares.minibusStudent;
    if (km <= 4.5) return fares.minibusShort; // İndi-bindi
    if (km <= 9) return fares.minibusMid;
    return fares.minibusLong;
  };

  const calcTaxiFare = (km) => {
    const raw = fares.taxiBase + km * fares.taxiPerKm;
    return Math.round(Math.max(fares.taxiMinFare, raw));
  };

  const legs = [];
  let transferSavings = 0;

  // ==========================================================================
  // ETAP 1: EV / KALKIŞTAN İLK DURAĞA / İSTASYONA
  // ==========================================================================
  if (config.leg1Mode === 'car') {
    const fuelUnits = Number(((leg1Km * (vehicle.cityCons || 6.5)) / 100).toFixed(2));
    const fuelCostSingle = Math.round(fuelUnits * (Number(fuelPricePerUnit) || 75));
    const fuelCostTotal = fuelCostSingle * mult;

    let parkCost = 0;
    let parkLabel = 'Sokak / Ücretsiz Park (0 ₺)';
    if (config.parkingType === 'pr_park') {
      parkCost = fares.prParkingFee;
      parkLabel = `${city} P+R Aktarma Otoparkı (${parkCost} ₺)`;
    } else if (config.parkingType === 'paid_park') {
      const hrs = Math.max(1, Number(parkingHours) || 6);
      parkCost = Math.min(fares.paidParkingHourly * 4, Math.round(fares.paidParkingHourly * Math.min(hrs, 5) * 0.75));
      parkLabel = `Ücretli Otopark (${hrs} sa · ${parkCost} ₺)`;
    }

    legs.push({
      stepNo: 1,
      id: 'leg1',
      mode: 'car',
      badge: 'Aracım + Park',
      title: `Aracınla ${nearestHub.name} yakınına git`,
      detail: `${leg1Km} km sürüş (${fuelCostTotal} ₺ yakıt) + ${parkLabel}`,
      km: leg1Km,
      durationMin: Math.max(4, Math.round((leg1Km / 26) * 60) + 3),
      cost: fuelCostTotal + parkCost,
      singleTripCost: fuelCostSingle + parkCost,
      fuelPart: fuelCostTotal,
      parkPart: parkCost,
      parkLabel,
      color: '#f97316',
      dashed: false,
      freqText: 'Anında hareket'
    });
  } else if (config.leg1Mode === 'walk') {
    const walkMin = Math.max(4, Math.round((leg1Km / 4.8) * 60));
    legs.push({
      stepNo: 1,
      id: 'leg1',
      mode: 'walk',
      badge: 'Yürüyüş',
      title: `En yakın durağa yürü (${nearestHub.name})`,
      detail: `${leg1Km} km yürüyüş · Ücretsiz`,
      km: leg1Km,
      durationMin: walkMin,
      cost: 0,
      singleTripCost: 0,
      color: '#10b981',
      dashed: true,
      freqText: 'Ücretsiz'
    });
  } else if (config.leg1Mode === 'bus') {
    const busLine = cityDb.busLines[0];
    const single = chargeMunicipalTicket(busLine?.fare || fares.busFull, fares.busStudent);
    const total = Math.round(single * pax * mult);
    legs.push({
      stepNo: 1,
      id: 'leg1',
      mode: 'bus',
      badge: `Otobüs ${busLine?.code || ''}`,
      title: `${busLine ? `${busLine.code} (${busLine.name})` : 'Belediye Otobüsü'} ile aktarma durağına`,
      detail: `${cityDb.cardName} ilk biniş (${single.toFixed(2)} ₺) · Her ${busLine?.freqMin || 10} dk`,
      km: leg1Km,
      durationMin: Math.max(6, Math.round((leg1Km / 18) * 60) + Math.round((busLine?.freqMin || 10) / 2)),
      cost: total,
      singleTripCost: single * pax,
      color: '#3b82f6',
      dashed: false,
      freqText: `Her ${busLine?.freqMin || 10} dk · ${busLine?.hours || '06:00-23:30'}`
    });
  } else if (config.leg1Mode === 'minibus') {
    const mb = cityDb.minibusLines[0];
    const single = calcMinibusFare(leg1Km);
    const total = Math.round(single * pax * mult);
    legs.push({
      stepNo: 1,
      id: 'leg1',
      mode: 'minibus',
      badge: 'Minibüs İndi-Bindi',
      title: `${mb ? mb.name : 'Minibüs / Dolmuş'} (İndi-Bindi)`,
      detail: `İndi-bindi tarife (${single} ₺ nakit) · Her ${mb?.freqMin || 4} dk`,
      km: leg1Km,
      durationMin: Math.max(5, Math.round((leg1Km / 22) * 60) + 3),
      cost: total,
      singleTripCost: single * pax,
      color: '#eab308',
      dashed: false,
      freqText: `Her ${mb?.freqMin || 4} dk · Nakit`
    });
  } else {
    const single = calcTaxiFare(leg1Km);
    const total = single * mult;
    legs.push({
      stepNo: 1,
      id: 'leg1',
      mode: 'taxi',
      badge: 'Taksi',
      title: `Durağa ticari taksi ile git (${leg1Km} km)`,
      detail: `Açılış ${fares.taxiBase} ₺ + km (İndi-bindi min. ${fares.taxiMinFare} ₺)`,
      km: leg1Km,
      durationMin: Math.max(4, Math.round((leg1Km / 28) * 60) + 2),
      cost: total,
      singleTripCost: single,
      color: '#f59e0b',
      dashed: false,
      freqText: 'Kapıdan kapıya'
    });
  }

  // ==========================================================================
  // ETAP 2: ANA HAT (METRO / OTOBÜS / VAPUR / MİNİBÜS) — AKTARMA İNDİRİMLİ!
  // ==========================================================================
  if (config.leg2Mode === 'metro') {
    const stdFull = selectedLine.fare || fares.metroFull;
    const charged = chargeMunicipalTicket(stdFull, fares.metroStudent);
    const isTransfer = municipalBoardings > 1;
    if (isTransfer) transferSavings += Math.max(0, (isStudent ? fares.metroStudent : stdFull) - charged) * pax * mult;
    const total = Math.round(charged * pax * mult);
    legs.push({
      stepNo: 2,
      id: 'leg2',
      mode: 'metro',
      badge: `Metro ${selectedLine.code}`,
      title: `${selectedLine.code} — ${selectedLine.name}`,
      detail: `${isTransfer ? `Aktarma indirimli biniş (${charged.toFixed(2)} ₺)` : `${cityDb.cardName} (${charged.toFixed(2)} ₺)`} · Her ${selectedLine.freqMin} dk`,
      km: leg2Km,
      durationMin: Math.max(8, Math.round((leg2Km / 36) * 60) + Math.round((selectedLine.freqMin || 6) / 2)),
      cost: total,
      singleTripCost: charged * pax,
      color: '#06b6d4',
      dashed: true,
      freqText: `Her ${selectedLine.freqMin} dk · ${selectedLine.hours}`
    });
  } else if (config.leg2Mode === 'ferry') {
    const stdFull = selectedLine.fare || fares.ferryFull || fares.busFull;
    const charged = stdFull > 120 ? (isStudent ? fares.ferryStudent : stdFull) : chargeMunicipalTicket(stdFull, fares.ferryStudent || fares.busStudent);
    const isTransfer = stdFull <= 120 && municipalBoardings > 1;
    if (isTransfer) transferSavings += Math.max(0, (isStudent ? fares.ferryStudent : stdFull) - charged) * pax * mult;
    const total = Math.round(charged * pax * mult);
    legs.push({
      stepNo: 2,
      id: 'leg2',
      mode: 'ferry',
      badge: `Vapur ${selectedLine.code}`,
      title: `${selectedLine.code} — ${selectedLine.name}`,
      detail: `${isTransfer ? `Aktarmalı deniz geçişi (${charged.toFixed(2)} ₺)` : `Vapur / Deniz bileti (${charged.toFixed(2)} ₺)`} · Her ${selectedLine.freqMin} dk`,
      km: leg2Km,
      durationMin: Math.max(15, Math.round((leg2Km / 26) * 60) + Math.min(20, Math.round((selectedLine.freqMin || 20) / 2))),
      cost: total,
      singleTripCost: charged * pax,
      color: '#0284c7',
      dashed: true,
      freqText: `Her ${selectedLine.freqMin} dk · ${selectedLine.hours}`
    });
  } else if (config.leg2Mode === 'bus') {
    const stdFull = selectedLine.fare || fares.busFull;
    const charged = chargeMunicipalTicket(stdFull, fares.busStudent);
    const isTransfer = municipalBoardings > 1;
    if (isTransfer) transferSavings += Math.max(0, (isStudent ? fares.busStudent : stdFull) - charged) * pax * mult;
    const total = Math.round(charged * pax * mult);
    legs.push({
      stepNo: 2,
      id: 'leg2',
      mode: 'bus',
      badge: `Otobüs ${selectedLine.code}`,
      title: `${selectedLine.code} — ${selectedLine.name}`,
      detail: `${isTransfer ? `Aktarma indirimli (${charged.toFixed(2)} ₺)` : `Biniş (${charged.toFixed(2)} ₺)`} · Her ${selectedLine.freqMin} dk`,
      km: leg2Km,
      durationMin: Math.max(10, Math.round((leg2Km / 24) * 60) + Math.round((selectedLine.freqMin || 10) / 2)),
      cost: total,
      singleTripCost: charged * pax,
      color: '#3b82f6',
      dashed: false,
      freqText: `Her ${selectedLine.freqMin} dk · ${selectedLine.hours}`
    });
  } else {
    const single = calcMinibusFare(leg2Km);
    const total = Math.round(single * pax * mult);
    legs.push({
      stepNo: 2,
      id: 'leg2',
      mode: 'minibus',
      badge: `Minibüs ${selectedLine.code}`,
      title: `${selectedLine.name || 'Minibüs / Dolmuş Hattı'}`,
      detail: `Mesafe tarifesi (${single} ₺ · ${leg2Km} km) · Her ${selectedLine.freqMin || 4} dk`,
      km: leg2Km,
      durationMin: Math.max(9, Math.round((leg2Km / 26) * 60) + 3),
      cost: total,
      singleTripCost: single * pax,
      color: '#eab308',
      dashed: false,
      freqText: `Her ${selectedLine.freqMin || 4} dk · ${selectedLine.hours || '06:00-23:30'}`
    });
  }

  // ==========================================================================
  // ETAP 3: İNDİKTEN SONRA HEDEFE / İŞE (YÜRÜ / OTOBÜS / MİNİBÜS / TAKSİ)
  // ==========================================================================
  if (config.leg3Mode === 'walk') {
    const walkMin = Math.max(3, Math.round((leg3Km / 4.8) * 60));
    legs.push({
      stepNo: 3,
      id: 'leg3',
      mode: 'walk',
      badge: 'Yürüyüş',
      title: `İstasyondan ${toPoint.neighborhood} hedefine yürü`,
      detail: `${leg3Km} km yürüyüş · Ücretsiz (0 ₺)`,
      km: leg3Km,
      durationMin: walkMin,
      cost: 0,
      singleTripCost: 0,
      color: '#10b981',
      dashed: true,
      freqText: 'Ücretsiz'
    });
  } else if (config.leg3Mode === 'bus') {
    const busLine = cityDb.busLines[1] || cityDb.busLines[0];
    const stdFull = busLine?.fare || fares.busFull;
    const charged = chargeMunicipalTicket(stdFull, fares.busStudent);
    const isTransfer = municipalBoardings > 1;
    if (isTransfer) transferSavings += Math.max(0, (isStudent ? fares.busStudent : stdFull) - charged) * pax * mult;
    const total = Math.round(charged * pax * mult);
    legs.push({
      stepNo: 3,
      id: 'leg3',
      mode: 'bus',
      badge: `Otobüs Aktarma`,
      title: `${busLine ? `${busLine.code}` : 'Ring Otobüsü'} ile ${toPoint.district} hedefine`,
      detail: `${isTransfer ? `Aktarma indirimli (${charged.toFixed(2)} ₺)` : `Biniş (${charged.toFixed(2)} ₺)`} · Her ${busLine?.freqMin || 10} dk`,
      km: leg3Km,
      durationMin: Math.max(6, Math.round((leg3Km / 18) * 60) + 5),
      cost: total,
      singleTripCost: charged * pax,
      color: '#3b82f6',
      dashed: false,
      freqText: `Her ${busLine?.freqMin || 10} dk`
    });
  } else if (config.leg3Mode === 'minibus') {
    const single = calcMinibusFare(leg3Km);
    const total = Math.round(single * pax * mult);
    legs.push({
      stepNo: 3,
      id: 'leg3',
      mode: 'minibus',
      badge: 'Minibüs İndi-Bindi',
      title: `Minibüs / Dolmuş ile ${toPoint.neighborhood} hedefine`,
      detail: `İndi-bindi tarife (${single} ₺ nakit · ${leg3Km} km)`,
      km: leg3Km,
      durationMin: Math.max(5, Math.round((leg3Km / 22) * 60) + 3),
      cost: total,
      singleTripCost: single * pax,
      color: '#eab308',
      dashed: false,
      freqText: 'Her 4 dk · Nakit'
    });
  } else {
    const single = calcTaxiFare(leg3Km);
    const total = single * mult;
    legs.push({
      stepNo: 3,
      id: 'leg3',
      mode: 'taxi',
      badge: 'Son KM Taksi',
      title: `İstasyondan hedefe taksi (${leg3Km} km)`,
      detail: `Taksi indi-bindi min. ${fares.taxiMinFare} ₺ (Toplam ${total} ₺)`,
      km: leg3Km,
      durationMin: Math.max(4, Math.round((leg3Km / 26) * 60) + 2),
      cost: total,
      singleTripCost: single,
      color: '#f59e0b',
      dashed: false,
      freqText: 'Anında'
    });
  }

  const totalCost = legs.reduce((s, l) => s + l.cost, 0);
  const totalDurationMin = legs.reduce((s, l) => s + l.durationMin, 0) * mult;
  const totalKm = Number((leg1Km + leg2Km + leg3Km).toFixed(1));

  // HARİTA ÇOK RENKLİ ETAP POLYLİNE'LARI & CANLI TAKSİMETRE ITINERARY
  const frac1 = Math.max(0.08, Math.min(0.35, leg1Km / totalKm));
  const frac2End = Math.max(frac1 + 0.2, Math.min(0.92, (leg1Km + leg2Km) / totalKm));
  const hasRealPoly = Array.isArray(osrmPolyline) && osrmPolyline.length >= 6;

  const leg1Poly = hasRealPoly
    ? slicePolylineByFraction(osrmPolyline, 0, frac1)
    : [
        [fromPoint.lat, fromPoint.lng],
        [interpolateCoord(fromPoint, toPoint, frac1).lat, interpolateCoord(fromPoint, toPoint, frac1).lng]
      ];
  const leg2Poly = hasRealPoly
    ? slicePolylineByFraction(osrmPolyline, frac1, frac2End)
    : [
        leg1Poly[leg1Poly.length - 1],
        [interpolateCoord(fromPoint, toPoint, frac2End).lat, interpolateCoord(fromPoint, toPoint, frac2End).lng]
      ];
  const leg3Poly = hasRealPoly
    ? slicePolylineByFraction(osrmPolyline, frac2End, 1)
    : [leg2Poly[leg2Poly.length - 1], [toPoint.lat, toPoint.lng]];

  const boardPt = leg1Poly[leg1Poly.length - 1];
  const alightPt = leg2Poly[leg2Poly.length - 1];

  const fullPolyline = [...leg1Poly, ...leg2Poly.slice(1), ...leg3Poly.slice(1)];
  const cumKm = buildCumulativeKm(fullPolyline);

  const mapLegs = [
    { ...legs[0], polyline: leg1Poly },
    { ...legs[1], polyline: leg2Poly },
    { ...legs[2], polyline: leg3Poly }
  ];

  const variableFuelCost = legs[0].mode === 'car' ? legs[0].fuelPart || 0 : 0;
  const leg1ParkCost = legs[0].mode === 'car' ? legs[0].parkPart || 0 : 0;
  const leg1RatePerKm = legs[0].mode === 'car' && leg1Km > 0 ? variableFuelCost / leg1Km : 0;

  // Canlı Navigasyon / Taksimetre için tam uyumlu itinerary nesnesi
  const steps = [
    {
      id: 'hyb_s1',
      atKm: 0,
      distanceKm: leg1Km,
      durationMin: legs[0].durationMin,
      kind: legs[0].mode === 'car' ? 'depart' : 'transit',
      modifier: 'straight',
      title: `1. Etap: ${legs[0].badge}`,
      instruction: legs[0].title,
      roadOrLine: legs[0].detail,
      lat: fromPoint.lat,
      lng: fromPoint.lng,
      checkpointCost: legs[0].mode === 'car' ? 0 : legs[0].cost,
      costCategory: legs[0].mode === 'car' ? 'fuel' : 'ticket'
    },
    ...(leg1ParkCost > 0
      ? [
          {
            id: 'hyb_park',
            atKm: Number(Math.max(0.1, leg1Km - 0.05).toFixed(2)),
            distanceKm: 0,
            durationMin: 2,
            kind: 'parking',
            modifier: 'straight',
            title: `Otopark: ${legs[0].parkLabel}`,
            instruction: `Aracını ${originHub.name} otoparkına bırak (${leg1ParkCost} ₺)`,
            roadOrLine: legs[0].parkLabel,
            lat: boardPt[0],
            lng: boardPt[1],
            checkpointCost: leg1ParkCost,
            costCategory: 'parking'
          }
        ]
      : []),
    {
      id: 'hyb_s2',
      atKm: leg1Km,
      distanceKm: leg2Km,
      durationMin: legs[1].durationMin,
      kind: legs[1].mode === 'ferry' ? 'ferry' : 'transit',
      modifier: 'straight',
      title: `2. Etap Aktarma: ${legs[1].badge}`,
      instruction: `${legs[1].title} (${legs[1].freqText})`,
      roadOrLine: legs[1].detail,
      lat: boardPt[0],
      lng: boardPt[1],
      checkpointCost: legs[1].cost,
      costCategory: 'ticket'
    },
    {
      id: 'hyb_s3',
      atKm: Number((leg1Km + leg2Km).toFixed(2)),
      distanceKm: leg3Km,
      durationMin: legs[2].durationMin,
      kind: legs[2].mode === 'taxi' ? 'taxi' : 'transfer',
      modifier: 'straight',
      title: `3. Etap Son KM: ${legs[2].badge}`,
      instruction: legs[2].title,
      roadOrLine: legs[2].detail,
      lat: alightPt[0],
      lng: alightPt[1],
      checkpointCost: legs[2].cost,
      costCategory: 'ticket'
    },
    {
      id: 'hyb_end',
      atKm: totalKm,
      distanceKm: 0,
      durationMin: 0,
      kind: 'arrive',
      modifier: 'straight',
      title: 'Hedefe Ulaştınız',
      instruction: `${toPoint.neighborhood}, ${toPoint.district}`,
      roadOrLine: `Toplam Hibrit Maliyet: ${totalCost.toLocaleString('tr-TR')} ₺`,
      lat: toPoint.lat,
      lng: toPoint.lng,
      checkpointCost: 0,
      costCategory: 'ticket'
    }
  ];

  const itinerary = {
    modeId: 'hybrid_custom',
    modeLabel: `${legs[0].badge} → ${legs[1].badge} → ${legs[2].badge}`,
    totalDistanceKm: totalKm,
    totalDurationMin,
    totalCashCost: totalCost,
    variableCostTotal: variableFuelCost,
    variableRatePerKm: Number(leg1RatePerKm.toFixed(2)),
    ownershipRatePerKm: 0,
    continuousRate:
      legs[0].mode === 'car' && leg1RatePerKm > 0
        ? {
            driveStartKm: 0,
            driveEndKm: leg1Km,
            urbanSplitKm: leg1Km,
            perKmUrban: leg1RatePerKm,
            perKmHighway: leg1RatePerKm,
            ownershipPerKm: 0
          }
        : null,
    polyline: fullPolyline,
    cumKm,
    steps,
    markers: [
      { type: 'start', lat: fromPoint.lat, lng: fromPoint.lng, label: `Kalkış: ${fromPoint.neighborhood}` },
      {
        type: legs[1].mode === 'ferry' ? 'ferry' : 'hub',
        lat: boardPt[0],
        lng: boardPt[1],
        label:
          legs[0].mode === 'car'
            ? `Park (${legs[0].parkLabel}) + ${legs[1].badge} Biniş`
            : `${legs[1].badge} Biniş Durağı`
      },
      {
        type: 'hub',
        lat: alightPt[0],
        lng: alightPt[1],
        label: `İniş + ${legs[2].badge} (${destHub.name})`
      },
      { type: 'end', lat: toPoint.lat, lng: toPoint.lng, label: `Varış: ${toPoint.neighborhood}` }
    ]
  };

  return {
    cityDb,
    fares,
    availableLeg2Lines,
    selectedLine,
    legs,
    mapLegs,
    totalCost,
    totalDurationMin,
    totalKm,
    transferSavings: Math.round(transferSavings),
    itinerary
  };
}
