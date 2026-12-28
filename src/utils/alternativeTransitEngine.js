// ============================================================================
// YOL PARASI — DÜŞÜNEN, ADIM ADIM SAATLİ & DURAKLI ALTERNATİF ULAŞIM MOTORU
// Çıkış sokağındaki gerçek otobüs/metro/minibüs/vapur olanaklarını analiz eder;
// "hangi durağa ne kadar yürürüm, hangi hat kaçta gelir, nerede inerim,
// aktarmaya kaç metre yürürüm, ne kadar tutar?" sorularını tek tek çözer.
// ============================================================================
import { calculateHaversineKm, getIntercityCorridorData } from './routeCalculator';
import { findNearbyTransitForPoint } from '../data/urbanTransitData';
import { formatShortStreetLabel } from '../data/streetCatalog';
import { buildCumulativeKm } from './navigationEngine';

export function getCurrentClockHHMM() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseClockToMin(hhmm) {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }
  return (Number(m[1]) % 24) * 60 + (Number(m[2]) % 60);
}

function formatMinToClock(totalMin) {
  const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function nextDepartureAfter(arriveMin, freqMin) {
  const freq = Math.max(2, Number(freqMin) || 8);
  const rem = Math.ceil(arriveMin) % freq;
  const wait = rem === 0 ? 1 : freq - rem;
  const clampedWait = Math.max(1, Math.min(freq, wait));
  return {
    waitMin: clampedWait,
    departMin: Math.ceil(arriveMin) + clampedWait
  };
}

function formatMetersLabel(meters) {
  const m = Math.max(30, Math.round(meters));
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${m} m`;
}

function slicePolylineByFraction(poly, startFrac, endFrac) {
  if (!Array.isArray(poly) || poly.length < 2) return [];
  const last = poly.length - 1;
  const i0 = Math.max(0, Math.min(last - 1, Math.floor(last * startFrac)));
  const i1 = Math.max(i0 + 1, Math.min(last, Math.ceil(last * endFrac)));
  return poly.slice(i0, i1 + 1);
}

function lineCoordsBetween(a, b, steps = 5) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([
      Number((a.lat + (b.lat - a.lat) * t).toFixed(6)),
      Number((a.lng + (b.lng - a.lng) * t).toFixed(6))
    ]);
  }
  return pts;
}

function buildItineraryFromSteps(alt, fromPoint, toPoint, rawSteps) {
  const mapLegs = [];
  const fullPolyline = [];
  const navSteps = [];
  const markers = [
    {
      type: 'start',
      lat: fromPoint.lat,
      lng: fromPoint.lng,
      label: `Kalkış: ${formatShortStreetLabel(fromPoint)}`
    }
  ];

  let cumDistanceKm = 0;
  let continuousRate = null;
  let legIdx = 0;

  for (const st of rawSteps) {
    const legKm = Math.max(0.08, Number((st.distanceMeters / 1000).toFixed(2)));
    const poly =
      Array.isArray(st.polyline) && st.polyline.length >= 2
        ? st.polyline
        : lineCoordsBetween(st.fromCoord, st.toCoord, 5);

    if (fullPolyline.length === 0) {
      fullPolyline.push(...poly);
    } else {
      fullPolyline.push(...poly.slice(1));
    }

    legIdx += 1;
    mapLegs.push({
      stepNo: legIdx,
      id: st.id,
      mode: st.type,
      badge: st.shortBadge,
      cost: Math.round(st.cost || 0),
      color: st.color,
      dashed: Boolean(st.dashed),
      polyline: poly
    });

    if ((st.type === 'car' || st.type === 'taxi') && st.variableCost > 0 && !continuousRate) {
      const perKm = st.variableCost / Math.max(0.2, legKm);
      continuousRate = {
        driveStartKm: Number(cumDistanceKm.toFixed(2)),
        driveEndKm: Number((cumDistanceKm + legKm).toFixed(2)),
        urbanSplitKm: legKm,
        perKmUrban: perKm,
        perKmHighway: perKm,
        ownershipPerKm: 0
      };
    }

    const checkpointCost =
      st.type === 'car'
        ? st.parkFee || 0
        : st.type === 'taxi'
        ? st.baseFee || 0
        : Math.round(st.cost || 0);

    navSteps.push({
      id: st.id,
      atKm: Number(cumDistanceKm.toFixed(2)),
      distanceKm: legKm,
      durationMin: st.durationMin,
      kind:
        st.type === 'car'
          ? 'depart'
          : st.type === 'ferry'
          ? 'ferry'
          : st.type === 'taxi'
          ? 'taxi'
          : st.type === 'park'
          ? 'parking'
          : 'transit',
      modifier: 'straight',
      title: `${st.clockStart} · ${st.shortBadge}`,
      instruction: st.title,
      roadOrLine: st.detail,
      lat: st.fromCoord.lat,
      lng: st.fromCoord.lng,
      checkpointCost: st.type === 'car' ? 0 : checkpointCost,
      costCategory: st.type === 'park' ? 'parking' : st.type === 'car' ? 'fuel' : 'ticket'
    });

    if (st.type === 'car' && (st.parkFee || 0) > 0) {
      navSteps.push({
        id: `${st.id}_park`,
        atKm: Number(Math.max(cumDistanceKm + 0.05, cumDistanceKm + legKm - 0.05).toFixed(2)),
        distanceKm: 0,
        durationMin: 2,
        kind: 'parking',
        modifier: 'straight',
        title: `Otopark Ücreti (${st.parkLabel || 'P+R'})`,
        instruction: `${st.alightStop || 'İstasyon Otoparkı'} park ücreti`,
        roadOrLine: st.parkLabel || 'P+R',
        lat: st.toCoord.lat,
        lng: st.toCoord.lng,
        checkpointCost: st.parkFee,
        costCategory: 'parking'
      });
    }

    if (st.boardMarker) {
      markers.push(st.boardMarker);
    }

    cumDistanceKm += legKm;
  }

  navSteps.push({
    id: `${alt.id}_arrive`,
    atKm: Number(cumDistanceKm.toFixed(2)),
    distanceKm: 0,
    durationMin: 0,
    kind: 'arrive',
    modifier: 'straight',
    title: `${alt.arriveClock} · Hedefe Ulaştınız`,
    instruction: formatShortStreetLabel(toPoint),
    roadOrLine: `Toplam Maliyet: ${alt.totalCost.toLocaleString('tr-TR')} ₺`,
    lat: toPoint.lat,
    lng: toPoint.lng,
    checkpointCost: 0,
    costCategory: 'ticket'
  });

  markers.push({
    type: 'end',
    lat: toPoint.lat,
    lng: toPoint.lng,
    label: `Varış: ${formatShortStreetLabel(toPoint)}`
  });

  const cumKm = buildCumulativeKm(fullPolyline);

  return {
    mapLegs,
    itinerary: {
      modeId: `alt_${alt.id}`,
      modeLabel: alt.title,
      totalDistanceKm: Number(Math.max(0.2, cumDistanceKm).toFixed(1)),
      totalDurationMin: alt.totalDurationMin,
      totalCashCost: alt.totalCost,
      variableCostTotal: continuousRate ? Math.round((continuousRate.driveEndKm - continuousRate.driveStartKm) * continuousRate.perKmUrban) : 0,
      variableRatePerKm: continuousRate ? Number(continuousRate.perKmUrban.toFixed(2)) : 0,
      ownershipRatePerKm: 0,
      continuousRate,
      polyline: fullPolyline,
      cumKm,
      steps: navSteps,
      markers
    }
  };
}

// ============================================================================
// ANA MOTOR: ÇIKIŞ SOKAĞINDAN VARIŞ SOKAĞINA AKILLI ADIM ADIM ALTERNATİFLER
// ============================================================================
export function generateSmartAlternatives({
  fromPoint,
  toPoint,
  osrmDistanceKm = 12,
  osrmDurationMin = 24,
  osrmPolyline = [],
  activeVehicle,
  fuelPrices,
  customUrbanFares = {},
  originLiveStops = null,
  destLiveStops = null,
  departureTime = getCurrentClockHHMM(),
  cardType = 'full', // 'full' | 'student'
  passengers = 1,
  isRoundTrip = false,
  parkRideParkType = 'free_street', // 'free_street' | 'pr_lot' | 'paid_lot'
  parkRideLastMile = 'walk', // 'walk' | 'bus' | 'minibus' | 'taxi'
  carBaselineCost = null
}) {
  const startMin = parseClockToMin(departureTime);
  const mult = isRoundTrip ? 2 : 1;
  const pax = Math.max(1, Number(passengers) || 1);
  const isStudent = cardType === 'student';
  const sameCity = fromPoint.province === toPoint.province;
  const airKm = Math.max(0.4, calculateHaversineKm(fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng));
  const roadKm = Math.max(0.8, Number(osrmDistanceKm) || Number((airKm * 1.25).toFixed(1)));
  const roadCarMin = Math.max(5, Number(osrmDurationMin) || Math.round((roadKm / 34) * 60));

  const originCtx = findNearbyTransitForPoint(fromPoint.province, fromPoint, originLiveStops);
  const destCtx = findNearbyTransitForPoint(toPoint.province, toPoint, destLiveStops);
  const cityDb = originCtx.cityDb;
  const destCityDb = destCtx.cityDb;

  const fares = {
    ...cityDb.fares,
    ...(customUrbanFares?.[fromPoint.province] || {})
  };
  const destFares = {
    ...destCityDb.fares,
    ...(customUrbanFares?.[toPoint.province] || {})
  };

  // Araç şehir içi km yakıt maliyeti
  const fuelKey = activeVehicle?.fuel || 'motorin';
  const unitFuelPrice = Number(fuelPrices?.[fuelKey] ?? fuelPrices?.motorin ?? 96);
  const cityCons = Number(activeVehicle?.cityCons || 6.0);
  const carCityPerKm = (cityCons / 100) * unitFuelPrice;

  const fromStreetLabel = formatShortStreetLabel(fromPoint);
  const toStreetLabel = formatShortStreetLabel(toPoint);

  const calcMinibus = (km) => {
    if (isStudent) return fares.minibusStudent;
    if (km <= 4.5) return fares.minibusShort;
    if (km <= 9.5) return fares.minibusMid;
    return fares.minibusLong;
  };

  const calcTaxi = (km) =>
    Math.max(fares.taxiMinFare, Math.round(fares.taxiBase + km * fares.taxiPerKm));

  const getMunicipalFare = (fullVal, studentVal, boardingNo) => {
    if (boardingNo === 1) return isStudent ? studentVal : fullVal;
    if (boardingNo === 2) return isStudent ? Math.round(fares.transfer1 * 0.45) : fares.transfer1;
    return isStudent ? Math.round(fares.transfer2 * 0.45) : fares.transfer2;
  };

  // Hat objesi yardımcıları
  const findBusLine = (code, db = cityDb) =>
    db.busLines.find((b) => b.code === code) || db.busLines[0];
  const findMetroLine = (code, db = cityDb) =>
    db.metroLines.find((m) => m.code === code) || db.metroLines[0];

  const oBus = originCtx.nearestBusStop;
  const oMetro = originCtx.nearestMetro;
  const oMinibus = originCtx.nearestMinibusStop;
  const oFerry = originCtx.nearestFerry;

  const dBus = destCtx.nearestBusStop;
  const dMetro = destCtx.nearestMetro;
  const dMinibus = destCtx.nearestMinibusStop;
  const dFerry = destCtx.nearestFerry;

  const originFeederBusLine = findBusLine(oBus.lines?.[0], cityDb);
  const directBusLine =
    cityDb.busLines.find((b) => oBus.lines?.includes(b.code) && dBus.lines?.includes(b.code)) ||
    cityDb.busLines.find((b) => dBus.lines?.includes(b.code)) ||
    cityDb.busLines[1] ||
    originFeederBusLine;
  const mainMetroLine = findMetroLine(oMetro?.lineCode, cityDb);
  const minibusLine = cityDb.minibusLines[0];

  // Çıkış sokağı çevresi özeti (UI'da üstte "Çıkış Noktanda Neler Var?" kartı için)
  const originAnalysis = {
    streetLabel: fromStreetLabel,
    isLiveOsm: Boolean(originCtx.isLiveOsm),
    passingLines: originCtx.passingLines || [],
    busStop: {
      name: oBus.name,
      walkMeters: oBus.walkMeters,
      walkMin: oBus.walkMin,
      lines: oBus.lines,
      nextInMin: nextDepartureAfter(startMin + oBus.walkMin, originFeederBusLine.freqMin).waitMin,
      nextClock: formatMinToClock(
        nextDepartureAfter(startMin + oBus.walkMin, originFeederBusLine.freqMin).departMin
      ),
      isLiveOsm: Boolean(oBus.isLiveOsm)
    },
    nearbyBusStops: (originCtx.nearbyBusStops || [oBus]).map((st) => ({
      name: st.name,
      walkMeters: st.walkMeters,
      walkMin: st.walkMin,
      lines: st.lines || [],
      isLiveOsm: Boolean(st.isLiveOsm)
    })),
    metroStation: oMetro
      ? {
          name: oMetro.name,
          lineCode: oMetro.lineCode,
          lines: oMetro.lines || [oMetro.lineCode].filter(Boolean),
          walkMeters: oMetro.walkMeters,
          walkMin: oMetro.walkMin,
          nextInMin: nextDepartureAfter(startMin + oMetro.walkMin, mainMetroLine.freqMin).waitMin,
          nextClock: formatMinToClock(
            nextDepartureAfter(startMin + oMetro.walkMin, mainMetroLine.freqMin).departMin
          ),
          isLiveOsm: Boolean(oMetro.isLiveOsm)
        }
      : null,
    nearbyMetroStations: (originCtx.nearbyMetroStations || (oMetro ? [oMetro] : [])).map((st) => ({
      name: st.name,
      lineCode: st.lineCode,
      lines: st.lines || [st.lineCode].filter(Boolean),
      walkMeters: st.walkMeters,
      walkMin: st.walkMin,
      isLiveOsm: Boolean(st.isLiveOsm)
    })),
    minibusStop: {
      name: oMinibus.name,
      lineName: oMinibus.lineName,
      walkMeters: oMinibus.walkMeters,
      walkMin: oMinibus.walkMin,
      freqMin: oMinibus.freqMin
    },
    ferryPier: oFerry
      ? {
          name: oFerry.name,
          walkMeters: oFerry.walkMeters,
          walkMin: oFerry.walkMin
        }
      : null
  };

  const alternatives = [];
  const hasRealPoly = Array.isArray(osrmPolyline) && osrmPolyline.length >= 6;

  // ==========================================================================
  // ŞEHİR İÇİ ROTA ALTERNATİFLERİ (AYNI İL İÇİNDE DETAYLI AKTARMA DÜŞÜNCESİ)
  // ==========================================================================
  if (sameCity) {
    // ------------------------------------------------------------------------
    // ALTERNATİF 1: OTOBÜS + METRO AKTARMALI (Çıkış sokağından en yakın otobüs → metro → hedef)
    // ------------------------------------------------------------------------
    if (oMetro && dMetro && oMetro.name !== dMetro.name) {
      let cur = startMin;
      const steps = [];
      let boardCount = 0;
      let transferDiscount = 0;

      // 1) Sokağından en yakın otobüs durağına yürü
      const w1End = cur + oBus.walkMin;
      steps.push({
        id: 'bm_w1',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(oBus.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(w1End),
        durationMin: oBus.walkMin,
        distanceMeters: oBus.walkMeters,
        title: `${fromStreetLabel} çıkışından ${oBus.name}'na yürü`,
        detail: `${formatMetersLabel(oBus.walkMeters)} yürüyüş (${oBus.walkMin} dk) · Geçen hatlar: ${oBus.lines.join(', ')}`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: fromPoint,
        toCoord: oBus
      });
      cur = w1End;

      // 2) Otobüs bekle + bin → metro yakınındaki durakta in
      const busWait = nextDepartureAfter(cur, originFeederBusLine.freqMin);
      const busToMetroKm = Math.max(0.9, Number((calculateHaversineKm(oBus.lat, oBus.lng, oMetro.lat, oMetro.lng) * 1.25).toFixed(1)));
      const busRideMin = Math.max(4, Math.round((busToMetroKm / 19) * 60) + 1);
      const busStopsCount = Math.max(2, Math.round(busToMetroKm * 2.4));
      const busAlightMin = busWait.departMin + busRideMin;
      boardCount += 1;
      const busFareSingle = getMunicipalFare(originFeederBusLine.fare || fares.busFull, fares.busStudent, boardCount);
      const busCost = Math.round(busFareSingle * pax * mult);

      const metroTransferStopCoord = {
        lat: Number((oMetro.lat + (oBus.lat - oMetro.lat) * 0.15).toFixed(6)),
        lng: Number((oMetro.lng + (oBus.lng - oMetro.lng) * 0.15).toFixed(6))
      };

      steps.push({
        id: 'bm_bus',
        type: 'bus',
        shortBadge: `Otobüs ${originFeederBusLine.code}`,
        clockStart: formatMinToClock(busWait.departMin),
        clockEnd: formatMinToClock(busAlightMin),
        durationMin: busWait.waitMin + busRideMin,
        distanceMeters: Math.round(busToMetroKm * 1000),
        title: `${originFeederBusLine.code} otobüsüne ${oBus.name}'ndan bin (${busWait.waitMin} dk sonra ${formatMinToClock(busWait.departMin)}'te gelir)`,
        detail: `${busStopsCount} durak (${busRideMin} dk) → ${oMetro.name} Önü durağında ${formatMinToClock(busAlightMin)}'te in · Her ${originFeederBusLine.freqMin} dk`,
        cost: busCost,
        fareNote: `${cityDb.cardName} ${busFareSingle.toFixed(2)} ₺`,
        color: '#3b82f6',
        dashed: false,
        fromCoord: oBus,
        toCoord: metroTransferStopCoord,
        boardMarker: {
          type: 'hub',
          lat: oBus.lat,
          lng: oBus.lng,
          label: `Otobüs Biniş: ${oBus.name} (${originFeederBusLine.code})`
        }
      });
      cur = busAlightMin;

      // 3) Otobüsten inince metro girişine yürü
      const transferWalkM = Math.max(90, Math.min(320, Math.round(calculateHaversineKm(metroTransferStopCoord.lat, metroTransferStopCoord.lng, oMetro.lat, oMetro.lng) * 1250)));
      const transferWalkMin = Math.max(2, Math.round(transferWalkM / 76));
      steps.push({
        id: 'bm_w2',
        type: 'walk',
        shortBadge: `Aktarma ${transferWalkM} m`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + transferWalkMin),
        durationMin: transferWalkMin,
        distanceMeters: transferWalkM,
        title: `Otobüsten in → ${oMetro.name} girişine yürü`,
        detail: `${transferWalkM} m yürüyüş (${transferWalkMin} dk) · Aktarma süresi içinde`,
        cost: 0,
        fareNote: 'Aktarma yürüyüşü',
        color: '#10b981',
        dashed: true,
        fromCoord: metroTransferStopCoord,
        toCoord: oMetro
      });
      cur += transferWalkMin;

      // 4) Metroya bin → hedef metro istasyonunda in
      const metroWait = nextDepartureAfter(cur, mainMetroLine.freqMin);
      const metroDistKm = Math.max(1.5, Number((calculateHaversineKm(oMetro.lat, oMetro.lng, dMetro.lat, dMetro.lng) * 1.15).toFixed(1)));
      const metroRideMin = Math.max(5, Math.round((metroDistKm / 34) * 60) + 2);
      const metroStopsCount = Math.max(2, Math.round(metroDistKm * 1.1));
      const metroAlightMin = metroWait.departMin + metroRideMin;
      boardCount += 1;
      const metroFullStd = isStudent ? fares.metroStudent : mainMetroLine.fare || fares.metroFull;
      const metroFareSingle = getMunicipalFare(mainMetroLine.fare || fares.metroFull, fares.metroStudent, boardCount);
      transferDiscount += Math.max(0, metroFullStd - metroFareSingle) * pax * mult;
      const metroCost = Math.round(metroFareSingle * pax * mult);

      steps.push({
        id: 'bm_metro',
        type: 'metro',
        shortBadge: `Metro ${mainMetroLine.code}`,
        clockStart: formatMinToClock(metroWait.departMin),
        clockEnd: formatMinToClock(metroAlightMin),
        durationMin: metroWait.waitMin + metroRideMin,
        distanceMeters: Math.round(metroDistKm * 1000),
        title: `${mainMetroLine.code} metrosuna ${oMetro.name}'ndan bin (${metroWait.waitMin} dk sonra ${formatMinToClock(metroWait.departMin)}'te gelir)`,
        detail: `${metroStopsCount} istasyon (${metroRideMin} dk) → ${dMetro.name}'nda ${formatMinToClock(metroAlightMin)}'te in · Her ${mainMetroLine.freqMin} dk`,
        cost: metroCost,
        fareNote:
          metroFareSingle === 0
            ? 'Ücretsiz Aktarma (0 ₺)'
            : `Aktarma İndirimli ${metroFareSingle.toFixed(2)} ₺`,
        color: '#06b6d4',
        dashed: false,
        fromCoord: oMetro,
        toCoord: dMetro,
        polyline: hasRealPoly ? slicePolylineByFraction(osrmPolyline, 0.16, 0.86) : lineCoordsBetween(oMetro, dMetro, 8),
        boardMarker: {
          type: 'hub',
          lat: oMetro.lat,
          lng: oMetro.lng,
          label: `Metro Biniş: ${oMetro.name} (${mainMetroLine.code})`
        }
      });
      cur = metroAlightMin;

      // 5) Hedef istasyondan hedef sokağa yürü (veya uzaksa otobüs)
      const finalWalkM = dMetro.walkMeters;
      const finalWalkMin = dMetro.walkMin;
      steps.push({
        id: 'bm_w3',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(finalWalkM)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + finalWalkMin),
        durationMin: finalWalkMin,
        distanceMeters: finalWalkM,
        title: `${dMetro.name}'ndan ${toStreetLabel} adresine yürü`,
        detail: `${formatMetersLabel(finalWalkM)} yürüyüş (${finalWalkMin} dk) · Hedefe varış ${formatMinToClock(cur + finalWalkMin)}`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: dMetro,
        toCoord: toPoint,
        boardMarker: {
          type: 'hub',
          lat: dMetro.lat,
          lng: dMetro.lng,
          label: `Metro İniş: ${dMetro.name}`
        }
      });
      cur += finalWalkMin;

      const totalCost = steps.reduce((s, x) => s + x.cost, 0);
      const totalWalkM = oBus.walkMeters + transferWalkM + finalWalkM;
      const alt = {
        id: 'bus_metro_transfer',
        category: 'transit',
        title: `Otobüs (${originFeederBusLine.code}) + Metro (${mainMetroLine.code}) Aktarmalı`,
        subtitle: `${oBus.name} → ${oMetro.name} → ${dMetro.name}`,
        badge: 'Akıllı Aktarma',
        badgeColor: 'cyan',
        departClock: formatMinToClock(startMin),
        arriveClock: formatMinToClock(cur),
        totalDurationMin: Math.max(8, cur - startMin),
        totalCost,
        transferCount: 1,
        transferDiscount: Math.round(transferDiscount),
        totalWalkMeters: totalWalkM,
        legChain: [
          { type: 'walk', text: `${oBus.walkMin} dk` },
          { type: 'bus', text: originFeederBusLine.code },
          { type: 'walk', text: `${transferWalkMin} dk` },
          { type: 'metro', text: mainMetroLine.code },
          { type: 'walk', text: `${finalWalkMin} dk` }
        ],
        steps
      };
      alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
    }

    // ------------------------------------------------------------------------
    // ALTERNATİF 2: YÜRÜ + METRO / RAYLI SİSTEM (Sadece Metro, otobüssüz!)
    // ------------------------------------------------------------------------
    if (oMetro && dMetro && oMetro.name !== dMetro.name && oMetro.walkMeters <= 2400) {
      let cur = startMin;
      const steps = [];

      steps.push({
        id: 'm_w1',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(oMetro.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + oMetro.walkMin),
        durationMin: oMetro.walkMin,
        distanceMeters: oMetro.walkMeters,
        title: `${fromStreetLabel} çıkışından ${oMetro.name}'na doğrudan yürü`,
        detail: `${formatMetersLabel(oMetro.walkMeters)} yürüyüş (${oMetro.walkMin} dk) · Otobüs beklemeden direkt metroya`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: fromPoint,
        toCoord: oMetro
      });
      cur += oMetro.walkMin;

      const mWait = nextDepartureAfter(cur, mainMetroLine.freqMin);
      const mKm = Math.max(1.5, Number((calculateHaversineKm(oMetro.lat, oMetro.lng, dMetro.lat, dMetro.lng) * 1.15).toFixed(1)));
      const mRide = Math.max(5, Math.round((mKm / 34) * 60) + 2);
      const mStops = Math.max(2, Math.round(mKm * 1.1));
      const mEnd = mWait.departMin + mRide;
      const mFare = getMunicipalFare(mainMetroLine.fare || fares.metroFull, fares.metroStudent, 1);
      const mCost = Math.round(mFare * pax * mult);

      steps.push({
        id: 'm_rail',
        type: 'metro',
        shortBadge: `Metro ${mainMetroLine.code}`,
        clockStart: formatMinToClock(mWait.departMin),
        clockEnd: formatMinToClock(mEnd),
        durationMin: mWait.waitMin + mRide,
        distanceMeters: Math.round(mKm * 1000),
        title: `${mainMetroLine.code} metrosuna ${oMetro.name}'ndan bin (${mWait.waitMin} dk sonra ${formatMinToClock(mWait.departMin)}'te gelir)`,
        detail: `${mStops} istasyon (${mRide} dk) → ${dMetro.name}'nda ${formatMinToClock(mEnd)}'te in · ${mainMetroLine.hours}`,
        cost: mCost,
        fareNote: `${cityDb.cardName} ${mFare.toFixed(2)} ₺`,
        color: '#06b6d4',
        dashed: false,
        fromCoord: oMetro,
        toCoord: dMetro,
        polyline: hasRealPoly ? slicePolylineByFraction(osrmPolyline, 0.12, 0.88) : lineCoordsBetween(oMetro, dMetro, 8),
        boardMarker: {
          type: 'hub',
          lat: oMetro.lat,
          lng: oMetro.lng,
          label: `Metro Biniş: ${oMetro.name}`
        }
      });
      cur = mEnd;

      steps.push({
        id: 'm_w2',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(dMetro.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + dMetro.walkMin),
        durationMin: dMetro.walkMin,
        distanceMeters: dMetro.walkMeters,
        title: `${dMetro.name}'ndan ${toStreetLabel} hedefine yürü`,
        detail: `${formatMetersLabel(dMetro.walkMeters)} yürüyüş (${dMetro.walkMin} dk) · Varış ${formatMinToClock(cur + dMetro.walkMin)}`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: dMetro,
        toCoord: toPoint,
        boardMarker: {
          type: 'hub',
          lat: dMetro.lat,
          lng: dMetro.lng,
          label: `Metro İniş: ${dMetro.name}`
        }
      });
      cur += dMetro.walkMin;

      const alt = {
        id: 'direct_metro',
        category: 'transit',
        title: `Direkt Metro (${mainMetroLine.code}) — Aktarmasız`,
        subtitle: `${oMetro.name} → ${dMetro.name}`,
        badge: 'Aktarmasız Raylı',
        badgeColor: 'emerald',
        departClock: formatMinToClock(startMin),
        arriveClock: formatMinToClock(cur),
        totalDurationMin: Math.max(8, cur - startMin),
        totalCost: mCost,
        transferCount: 0,
        transferDiscount: 0,
        totalWalkMeters: oMetro.walkMeters + dMetro.walkMeters,
        legChain: [
          { type: 'walk', text: `${oMetro.walkMin} dk` },
          { type: 'metro', text: mainMetroLine.code },
          { type: 'walk', text: `${dMetro.walkMin} dk` }
        ],
        steps
      };
      alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
    }

    // ------------------------------------------------------------------------
    // ALTERNATİF 3: DİREKT BELEDİYE OTOBÜSÜ (Aktarmasız kapıya yakın!)
    // ------------------------------------------------------------------------
    {
      let cur = startMin;
      const steps = [];

      steps.push({
        id: 'db_w1',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(oBus.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + oBus.walkMin),
        durationMin: oBus.walkMin,
        distanceMeters: oBus.walkMeters,
        title: `${fromStreetLabel} çıkışından ${oBus.name}'na yürü`,
        detail: `${formatMetersLabel(oBus.walkMeters)} yürüyüş (${oBus.walkMin} dk)`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: fromPoint,
        toCoord: oBus
      });
      cur += oBus.walkMin;

      const bWait = nextDepartureAfter(cur, directBusLine.freqMin);
      const bRide = Math.max(8, Math.round((roadKm / 21) * 60) + 4);
      const bStops = Math.max(3, Math.round(roadKm * 2.1));
      const bEnd = bWait.departMin + bRide;
      const bFare = getMunicipalFare(directBusLine.fare || fares.busFull, fares.busStudent, 1);
      const bCost = Math.round(bFare * pax * mult);

      steps.push({
        id: 'db_bus',
        type: 'bus',
        shortBadge: `Direkt ${directBusLine.code}`,
        clockStart: formatMinToClock(bWait.departMin),
        clockEnd: formatMinToClock(bEnd),
        durationMin: bWait.waitMin + bRide,
        distanceMeters: Math.round(roadKm * 1000),
        title: `${directBusLine.code} otobüsüne ${oBus.name}'ndan bin (${bWait.waitMin} dk sonra ${formatMinToClock(bWait.departMin)}'te gelir)`,
        detail: `Aktarmasız · ${bStops} durak (${bRide} dk) → ${dBus.name}'nda ${formatMinToClock(bEnd)}'te in · ${directBusLine.hours}`,
        cost: bCost,
        fareNote: `${cityDb.cardName} ${bFare.toFixed(2)} ₺`,
        color: '#3b82f6',
        dashed: false,
        fromCoord: oBus,
        toCoord: dBus,
        polyline: hasRealPoly ? slicePolylineByFraction(osrmPolyline, 0.05, 0.95) : lineCoordsBetween(oBus, dBus, 8),
        boardMarker: {
          type: 'hub',
          lat: oBus.lat,
          lng: oBus.lng,
          label: `Direkt Otobüs Biniş: ${oBus.name} (${directBusLine.code})`
        }
      });
      cur = bEnd;

      steps.push({
        id: 'db_w2',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(dBus.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + dBus.walkMin),
        durationMin: dBus.walkMin,
        distanceMeters: dBus.walkMeters,
        title: `${dBus.name}'ndan ${toStreetLabel} hedefine yürü`,
        detail: `${formatMetersLabel(dBus.walkMeters)} yürüyüş (${dBus.walkMin} dk) · Varış ${formatMinToClock(cur + dBus.walkMin)}`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: dBus,
        toCoord: toPoint,
        boardMarker: {
          type: 'hub',
          lat: dBus.lat,
          lng: dBus.lng,
          label: `Otobüs İniş: ${dBus.name}`
        }
      });
      cur += dBus.walkMin;

      const alt = {
        id: 'direct_bus',
        category: 'transit',
        title: `Direkt Otobüs (${directBusLine.code}) — Aktarmasız`,
        subtitle: `${oBus.name} → ${dBus.name}`,
        badge: 'Tek Otobüs',
        badgeColor: 'blue',
        departClock: formatMinToClock(startMin),
        arriveClock: formatMinToClock(cur),
        totalDurationMin: Math.max(10, cur - startMin),
        totalCost: bCost,
        transferCount: 0,
        transferDiscount: 0,
        totalWalkMeters: oBus.walkMeters + dBus.walkMeters,
        legChain: [
          { type: 'walk', text: `${oBus.walkMin} dk` },
          { type: 'bus', text: directBusLine.code },
          { type: 'walk', text: `${dBus.walkMin} dk` }
        ],
        steps
      };
      alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
    }

    // ------------------------------------------------------------------------
    // ALTERNATİF 4: MİNİBÜS / DOLMUŞ HATTI (İndi-Bindi, sık sefer!)
    // ------------------------------------------------------------------------
    if (minibusLine) {
      let cur = startMin;
      const steps = [];

      steps.push({
        id: 'mb_w1',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(oMinibus.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + oMinibus.walkMin),
        durationMin: oMinibus.walkMin,
        distanceMeters: oMinibus.walkMeters,
        title: `${fromStreetLabel} çıkışından ${oMinibus.name}'na yürü`,
        detail: `${formatMetersLabel(oMinibus.walkMeters)} yürüyüş (${oMinibus.walkMin} dk) · Ana cadde güzergâhı`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: fromPoint,
        toCoord: oMinibus
      });
      cur += oMinibus.walkMin;

      const mbWait = nextDepartureAfter(cur, minibusLine.freqMin || 4);
      const mbRide = Math.max(7, Math.round((roadKm / 25) * 60) + 2);
      const mbEnd = mbWait.departMin + mbRide;
      const mbFare = calcMinibus(roadKm);
      const mbCost = Math.round(mbFare * pax * mult);

      steps.push({
        id: 'mb_ride',
        type: 'minibus',
        shortBadge: `Minibüs ${minibusLine.code}`,
        clockStart: formatMinToClock(mbWait.departMin),
        clockEnd: formatMinToClock(mbEnd),
        durationMin: mbWait.waitMin + mbRide,
        distanceMeters: Math.round(roadKm * 1000),
        title: `${minibusLine.name} minibüsüne bin (${mbWait.waitMin} dk sonra ${formatMinToClock(mbWait.departMin)}'te geçer)`,
        detail: `Her ${minibusLine.freqMin} dk · ${mbRide} dk yolculuk → ${dMinibus.name}'nda ${formatMinToClock(mbEnd)}'te in`,
        cost: mbCost,
        fareNote: `İndi-Bindi / Mesafe ${mbFare} ₺ (Nakit)`,
        color: '#eab308',
        dashed: false,
        fromCoord: oMinibus,
        toCoord: dMinibus,
        polyline: hasRealPoly ? slicePolylineByFraction(osrmPolyline, 0.04, 0.96) : lineCoordsBetween(oMinibus, dMinibus, 8),
        boardMarker: {
          type: 'hub',
          lat: oMinibus.lat,
          lng: oMinibus.lng,
          label: `Minibüs Biniş: ${oMinibus.name}`
        }
      });
      cur = mbEnd;

      steps.push({
        id: 'mb_w2',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(dMinibus.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + dMinibus.walkMin),
        durationMin: dMinibus.walkMin,
        distanceMeters: dMinibus.walkMeters,
        title: `Minibüsten in → ${toStreetLabel} adresine yürü`,
        detail: `${formatMetersLabel(dMinibus.walkMeters)} yürüyüş (${dMinibus.walkMin} dk) · Varış ${formatMinToClock(cur + dMinibus.walkMin)}`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: dMinibus,
        toCoord: toPoint
      });
      cur += dMinibus.walkMin;

      const alt = {
        id: 'minibus_dolmus',
        category: 'transit',
        title: `Minibüs / Dolmuş (${minibusLine.code}) — İndi-Bindi`,
        subtitle: `${minibusLine.name}`,
        badge: 'En Ekonomik / Sık',
        badgeColor: 'amber',
        departClock: formatMinToClock(startMin),
        arriveClock: formatMinToClock(cur),
        totalDurationMin: Math.max(9, cur - startMin),
        totalCost: mbCost,
        transferCount: 0,
        transferDiscount: 0,
        totalWalkMeters: oMinibus.walkMeters + dMinibus.walkMeters,
        legChain: [
          { type: 'walk', text: `${oMinibus.walkMin} dk` },
          { type: 'minibus', text: minibusLine.code },
          { type: 'walk', text: `${dMinibus.walkMin} dk` }
        ],
        steps
      };
      alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
    }

    // ------------------------------------------------------------------------
    // ALTERNATİF 5: VAPUR / DENİZ HATTI (İstanbul / İzmir vb. iskele varsa!)
    // ------------------------------------------------------------------------
    if (oFerry && dFerry && oFerry.name !== dFerry.name && cityDb.ferryLines.length > 0) {
      const fLine =
        cityDb.ferryLines.find((f) => f.code === oFerry.lineCode || f.code === dFerry.lineCode) ||
        cityDb.ferryLines[0];
      let cur = startMin;
      const steps = [];

      steps.push({
        id: 'f_w1',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(oFerry.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + oFerry.walkMin),
        durationMin: oFerry.walkMin,
        distanceMeters: oFerry.walkMeters,
        title: `${fromStreetLabel} çıkışından ${oFerry.name}'ne yürü`,
        detail: `${formatMetersLabel(oFerry.walkMeters)} yürüyüş (${oFerry.walkMin} dk)`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: fromPoint,
        toCoord: oFerry
      });
      cur += oFerry.walkMin;

      const fWait = nextDepartureAfter(cur, fLine.freqMin || 15);
      const seaKm = Math.max(2.0, Number(calculateHaversineKm(oFerry.lat, oFerry.lng, dFerry.lat, dFerry.lng).toFixed(1)));
      const fRide = Math.max(15, Math.round((seaKm / 22) * 60) + 4);
      const fEnd = fWait.departMin + fRide;
      const fFare = getMunicipalFare(fLine.fare || fares.ferryFull, fares.ferryStudent, 1);
      const fCost = Math.round(fFare * pax * mult);

      steps.push({
        id: 'f_sea',
        type: 'ferry',
        shortBadge: `Vapur ${fLine.code}`,
        clockStart: formatMinToClock(fWait.departMin),
        clockEnd: formatMinToClock(fEnd),
        durationMin: fWait.waitMin + fRide,
        distanceMeters: Math.round(seaKm * 1000),
        title: `${fLine.name} vapuruna bin (${fWait.waitMin} dk sonra ${formatMinToClock(fWait.departMin)}'te kalkar)`,
        detail: `Trafiksiz deniz geçişi (${fRide} dk) → ${dFerry.name}'nde ${formatMinToClock(fEnd)}'te in · Her ${fLine.freqMin} dk`,
        cost: fCost,
        fareNote: `${cityDb.cardName} ${fFare.toFixed(2)} ₺`,
        color: '#0284c7',
        dashed: true,
        fromCoord: oFerry,
        toCoord: dFerry,
        boardMarker: {
          type: 'ferry',
          lat: oFerry.lat,
          lng: oFerry.lng,
          label: `Vapur Biniş: ${oFerry.name}`
        }
      });
      cur = fEnd;

      steps.push({
        id: 'f_w2',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(dFerry.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + dFerry.walkMin),
        durationMin: dFerry.walkMin,
        distanceMeters: dFerry.walkMeters,
        title: `${dFerry.name}'nden ${toStreetLabel} hedefine yürü`,
        detail: `${formatMetersLabel(dFerry.walkMeters)} yürüyüş (${dFerry.walkMin} dk) · Varış ${formatMinToClock(cur + dFerry.walkMin)}`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: dFerry,
        toCoord: toPoint,
        boardMarker: {
          type: 'ferry',
          lat: dFerry.lat,
          lng: dFerry.lng,
          label: `Vapur İniş: ${dFerry.name}`
        }
      });
      cur += dFerry.walkMin;

      const alt = {
        id: 'ferry_urban',
        category: 'transit',
        title: `Vapur (${fLine.code}) + Yürüyüş — Trafiksiz Deniz`,
        subtitle: `${oFerry.name} → ${dFerry.name}`,
        badge: 'Vapur Hattı',
        badgeColor: 'sky',
        departClock: formatMinToClock(startMin),
        arriveClock: formatMinToClock(cur),
        totalDurationMin: Math.max(15, cur - startMin),
        totalCost: fCost,
        transferCount: 0,
        transferDiscount: 0,
        totalWalkMeters: oFerry.walkMeters + dFerry.walkMeters,
        legChain: [
          { type: 'walk', text: `${oFerry.walkMin} dk` },
          { type: 'ferry', text: fLine.code },
          { type: 'walk', text: `${dFerry.walkMin} dk` }
        ],
        steps
      };
      alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
    }

    // ------------------------------------------------------------------------
    // ALTERNATİF 6: ARACIM + PARK (SOKAK ÜCRETSİZ / P+R) + METRO + SON ETAP
    // ------------------------------------------------------------------------
    if (oMetro && dMetro && oMetro.name !== dMetro.name) {
      let cur = startMin;
      const steps = [];
      let boardCount = 0;
      let transferDiscount = 0;

      const driveToMetroKm = Math.max(0.8, Number((oMetro.walkMeters / 1000).toFixed(1)));
      const driveMin = Math.max(4, Math.round((driveToMetroKm / 26) * 60) + 3);
      const fuelPart = Math.round(driveToMetroKm * carCityPerKm * mult);
      const parkFee =
        parkRideParkType === 'free_street'
          ? 0
          : parkRideParkType === 'pr_lot'
          ? fares.prParkingFee
          : fares.paidParkingHourly * 4;
      const parkLabel =
        parkRideParkType === 'free_street'
          ? 'Sokak Ücretsiz (0 ₺)'
          : parkRideParkType === 'pr_lot'
          ? `P+R Park (${fares.prParkingFee} ₺)`
          : `Ücretli Otopark (${parkFee} ₺)`;

      steps.push({
        id: 'pr_car',
        type: 'car',
        shortBadge: 'Aracım + Park',
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + driveMin),
        durationMin: driveMin,
        distanceMeters: Math.round(driveToMetroKm * 1000),
        title: `Aracınla ${fromStreetLabel} adresinden ${oMetro.name} yakınına sür ve park et`,
        detail: `${driveToMetroKm} km sürüş (${fuelPart} ₺ yakıt) + ${parkLabel} · Park & yürüyüş ~${driveMin} dk`,
        cost: fuelPart + parkFee,
        variableCost: fuelPart,
        parkFee,
        parkLabel,
        alightStop: oMetro.name,
        fareNote: `${fuelPart} ₺ yakıt + ${parkFee} ₺ park`,
        color: '#f97316',
        dashed: false,
        fromCoord: fromPoint,
        toCoord: oMetro,
        boardMarker: {
          type: 'hub',
          lat: oMetro.lat,
          lng: oMetro.lng,
          label: `Park (${parkLabel}) + ${oMetro.name}`
        }
      });
      cur += driveMin;

      // Metroya bin
      const mWait = nextDepartureAfter(cur, mainMetroLine.freqMin);
      const mKm = Math.max(1.5, Number((calculateHaversineKm(oMetro.lat, oMetro.lng, dMetro.lat, dMetro.lng) * 1.15).toFixed(1)));
      const mRide = Math.max(5, Math.round((mKm / 34) * 60) + 2);
      const mStops = Math.max(2, Math.round(mKm * 1.1));
      const mEnd = mWait.departMin + mRide;
      boardCount += 1;
      const mFare = getMunicipalFare(mainMetroLine.fare || fares.metroFull, fares.metroStudent, boardCount);
      const mCost = Math.round(mFare * pax * mult);

      steps.push({
        id: 'pr_metro',
        type: 'metro',
        shortBadge: `Metro ${mainMetroLine.code}`,
        clockStart: formatMinToClock(mWait.departMin),
        clockEnd: formatMinToClock(mEnd),
        durationMin: mWait.waitMin + mRide,
        distanceMeters: Math.round(mKm * 1000),
        title: `${mainMetroLine.code} metrosuna ${oMetro.name}'ndan bin (${mWait.waitMin} dk sonra ${formatMinToClock(mWait.departMin)}'te gelir)`,
        detail: `${mStops} istasyon (${mRide} dk) → ${dMetro.name}'nda ${formatMinToClock(mEnd)}'te in`,
        cost: mCost,
        fareNote: `${cityDb.cardName} ${mFare.toFixed(2)} ₺`,
        color: '#06b6d4',
        dashed: false,
        fromCoord: oMetro,
        toCoord: dMetro,
        polyline: hasRealPoly ? slicePolylineByFraction(osrmPolyline, 0.14, 0.86) : lineCoordsBetween(oMetro, dMetro, 8)
      });
      cur = mEnd;

      // Son etap: Yürü / Otobüs / Minibüs / Taksi
      const lastKm = Math.max(0.4, Number((dMetro.walkMeters / 1000).toFixed(1)));
      let lastChain = { type: 'walk', text: `${dMetro.walkMin} dk` };
      if (parkRideLastMile === 'walk') {
        steps.push({
          id: 'pr_last',
          type: 'walk',
          shortBadge: `Yürü ${formatMetersLabel(dMetro.walkMeters)}`,
          clockStart: formatMinToClock(cur),
          clockEnd: formatMinToClock(cur + dMetro.walkMin),
          durationMin: dMetro.walkMin,
          distanceMeters: dMetro.walkMeters,
          title: `${dMetro.name}'ndan ${toStreetLabel} adresine yürü`,
          detail: `${formatMetersLabel(dMetro.walkMeters)} yürüyüş (${dMetro.walkMin} dk) · Ücretsiz`,
          cost: 0,
          fareNote: 'Ücretsiz',
          color: '#10b981',
          dashed: true,
          fromCoord: dMetro,
          toCoord: toPoint
        });
        cur += dMetro.walkMin;
      } else if (parkRideLastMile === 'bus') {
        const lastBusLine = findBusLine(dBus.lines?.[0], cityDb);
        const lbWait = nextDepartureAfter(cur, lastBusLine.freqMin);
        const lbRide = Math.max(4, Math.round((lastKm / 18) * 60) + 1);
        boardCount += 1;
        const lbFull = isStudent ? fares.busStudent : lastBusLine.fare || fares.busFull;
        const lbFare = getMunicipalFare(lastBusLine.fare || fares.busFull, fares.busStudent, boardCount);
        transferDiscount += Math.max(0, lbFull - lbFare) * pax * mult;
        const lbCost = Math.round(lbFare * pax * mult);
        steps.push({
          id: 'pr_last',
          type: 'bus',
          shortBadge: `Otobüs ${lastBusLine.code}`,
          clockStart: formatMinToClock(lbWait.departMin),
          clockEnd: formatMinToClock(lbWait.departMin + lbRide),
          durationMin: lbWait.waitMin + lbRide,
          distanceMeters: Math.round(lastKm * 1000),
          title: `${dMetro.name} çıkışında ${lastBusLine.code} otobüsüne bin (${lbWait.waitMin} dk sonra)`,
          detail: `${lbRide} dk → ${dBus.name}'nda in · Aktarma indirimli`,
          cost: lbCost,
          fareNote: lbFare === 0 ? 'Ücretsiz Aktarma' : `Aktarma ${lbFare.toFixed(2)} ₺`,
          color: '#3b82f6',
          dashed: false,
          fromCoord: dMetro,
          toCoord: toPoint
        });
        cur = lbWait.departMin + lbRide;
        lastChain = { type: 'bus', text: lastBusLine.code };
      } else if (parkRideLastMile === 'minibus') {
        const lmFare = calcMinibus(lastKm);
        const lmCost = Math.round(lmFare * pax * mult);
        const lmMin = Math.max(4, Math.round((lastKm / 22) * 60) + 2);
        steps.push({
          id: 'pr_last',
          type: 'minibus',
          shortBadge: 'Minibüs İndi-Bindi',
          clockStart: formatMinToClock(cur + 2),
          clockEnd: formatMinToClock(cur + 2 + lmMin),
          durationMin: lmMin + 2,
          distanceMeters: Math.round(lastKm * 1000),
          title: `${dMetro.name} önünden minibüse bin → ${toStreetLabel}`,
          detail: `İndi-bindi tarife (${lmFare} ₺) · ~${lmMin} dk`,
          cost: lmCost,
          fareNote: `İndi-Bindi ${lmFare} ₺`,
          color: '#eab308',
          dashed: false,
          fromCoord: dMetro,
          toCoord: toPoint
        });
        cur += lmMin + 2;
        lastChain = { type: 'minibus', text: 'Minibüs' };
      } else {
        const ltFare = calcTaxi(lastKm);
        const ltCost = ltFare * mult;
        const ltMin = Math.max(3, Math.round((lastKm / 26) * 60) + 2);
        steps.push({
          id: 'pr_last',
          type: 'taxi',
          shortBadge: 'Son KM Taksi',
          clockStart: formatMinToClock(cur + 1),
          clockEnd: formatMinToClock(cur + 1 + ltMin),
          durationMin: ltMin + 1,
          distanceMeters: Math.round(lastKm * 1000),
          title: `${dMetro.name} taksi durağından ${toStreetLabel} adresine git`,
          detail: `Taksi indi-bindi min. ${fares.taxiMinFare} ₺ · ~${ltMin} dk`,
          cost: ltCost,
          fareNote: `Taksi ${ltFare} ₺`,
          color: '#f59e0b',
          dashed: false,
          fromCoord: dMetro,
          toCoord: toPoint
        });
        cur += ltMin + 1;
        lastChain = { type: 'taxi', text: 'Taksi' };
      }

      const totalCost = steps.reduce((s, x) => s + x.cost, 0);
      const alt = {
        id: 'park_and_ride_smart',
        category: 'hybrid',
        isParkAndRide: true,
        title: `Aracım (${parkRideParkType === 'free_street' ? 'Ücretsiz Sokak' : parkRideParkType === 'pr_lot' ? 'P+R' : 'Otopark'}) + Metro ${mainMetroLine.code}`,
        subtitle: `${oMetro.name} yakınına bırak → ${dMetro.name} → ${parkRideLastMile === 'walk' ? 'Yürü' : parkRideLastMile === 'bus' ? 'Otobüs' : parkRideLastMile === 'minibus' ? 'Minibüs' : 'Taksi'}`,
        badge: 'Park Et + Metro',
        badgeColor: 'orange',
        departClock: formatMinToClock(startMin),
        arriveClock: formatMinToClock(cur),
        totalDurationMin: Math.max(10, cur - startMin),
        totalCost,
        transferCount: parkRideLastMile === 'walk' ? 1 : 2,
        transferDiscount: Math.round(transferDiscount),
        totalWalkMeters: parkRideLastMile === 'walk' ? dMetro.walkMeters : 140,
        legChain: [
          { type: 'car', text: parkRideParkType === 'free_street' ? 'Araç (0₺ Park)' : 'Araç+P+R' },
          { type: 'metro', text: mainMetroLine.code },
          lastChain
        ],
        steps
      };
      alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
    }
  } else {
    // ========================================================================
    // ŞEHİRLER ARASI AKTARMALI ALTERNATİFLER (SOKAKTAN SOKAĞA SAATLİ!)
    // ========================================================================
    const corridor = getIntercityCorridorData(fromPoint.province, toPoint.province, airKm);

    // 1) Şehirler Arası Otobüs + Şehir İçi Otobüs/Metro
    {
      let cur = startMin;
      const steps = [];
      steps.push({
        id: 'ic_w1',
        type: 'walk',
        shortBadge: `Yürü ${formatMetersLabel(oBus.walkMeters)}`,
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + oBus.walkMin),
        durationMin: oBus.walkMin,
        distanceMeters: oBus.walkMeters,
        title: `${fromStreetLabel} çıkışından ${oBus.name}'na yürü`,
        detail: `${formatMetersLabel(oBus.walkMeters)} (${oBus.walkMin} dk) · Otogar bağlantısı`,
        cost: 0,
        fareNote: 'Ücretsiz',
        color: '#10b981',
        dashed: true,
        fromCoord: fromPoint,
        toCoord: oBus
      });
      cur += oBus.walkMin;

      const f1 = Math.round(getMunicipalFare(fares.busFull, fares.busStudent, 1) * pax * mult);
      steps.push({
        id: 'ic_feeder',
        type: 'bus',
        shortBadge: `Otogar ${originFeederBusLine.code}`,
        clockStart: formatMinToClock(cur + 4),
        clockEnd: formatMinToClock(cur + 24),
        durationMin: 24,
        distanceMeters: 6500,
        title: `${originFeederBusLine.code} ile ${fromPoint.province} Şehirler Arası Terminali'ne git`,
        detail: `Her ${originFeederBusLine.freqMin} dk · ~20 dk sürüş`,
        cost: f1,
        fareNote: `${cityDb.cardName} ${f1} ₺`,
        color: '#3b82f6',
        dashed: false,
        fromCoord: oBus,
        toCoord: oMetro || oBus
      });
      cur += 24;

      const icBusPrice = Math.round(corridor.bus.price * pax * mult);
      const icDur = corridor.bus.durationMin;
      steps.push({
        id: 'ic_bus',
        type: 'bus',
        shortBadge: 'Şehirler Arası Otobüs',
        clockStart: formatMinToClock(cur + 15),
        clockEnd: formatMinToClock(cur + 15 + icDur),
        durationMin: icDur + 15,
        distanceMeters: Math.round(roadKm * 1000),
        title: `${fromPoint.province} → ${toPoint.province} Şehirler Arası Otobüs`,
        detail: `${corridor.bus.operators} · ${icDur} dk yolculuk`,
        cost: icBusPrice,
        fareNote: `Bilet ${corridor.bus.price} ₺`,
        color: '#06b6d4',
        dashed: false,
        fromCoord: oMetro || fromPoint,
        toCoord: dMetro || toPoint,
        polyline: hasRealPoly ? slicePolylineByFraction(osrmPolyline, 0.08, 0.92) : lineCoordsBetween(fromPoint, toPoint, 10)
      });
      cur += 15 + icDur;

      const dTicket = Math.round((isStudent ? destFares.metroStudent : destFares.metroFull) * pax * mult);
      steps.push({
        id: 'ic_dest',
        type: 'metro',
        shortBadge: `${toPoint.province} Metro + Yürü`,
        clockStart: formatMinToClock(cur + 5),
        clockEnd: formatMinToClock(cur + 25 + dMetro.walkMin),
        durationMin: 25 + dMetro.walkMin,
        distanceMeters: 5000 + dMetro.walkMeters,
        title: `${dMetro?.name || `${toPoint.district} İstasyonu`} üzerinden ${toStreetLabel} adresine ulaş`,
        detail: `Son yürüyüş ${formatMetersLabel(dMetro.walkMeters)} (${dMetro.walkMin} dk)`,
        cost: dTicket,
        fareNote: `${destCityDb.cardName} ${dTicket} ₺`,
        color: '#3b82f6',
        dashed: false,
        fromCoord: dMetro || dBus,
        toCoord: toPoint
      });
      cur += 25 + dMetro.walkMin;

      const totalCost = steps.reduce((s, x) => s + x.cost, 0);
      const alt = {
        id: 'intercity_bus_combo',
        category: 'transit',
        title: `Şehir İçi + Şehirler Arası Otobüs + ${toPoint.province} Metro`,
        subtitle: `${fromPoint.district} → Terminal → ${toPoint.district}`,
        badge: 'En Ekonomik',
        badgeColor: 'emerald',
        departClock: formatMinToClock(startMin),
        arriveClock: formatMinToClock(cur),
        totalDurationMin: cur - startMin,
        totalCost,
        transferCount: 2,
        transferDiscount: 0,
        totalWalkMeters: oBus.walkMeters + dMetro.walkMeters,
        legChain: [
          { type: 'bus', text: originFeederBusLine.code },
          { type: 'bus', text: 'Otobüs' },
          { type: 'metro', text: dMetro?.lineCode || 'Metro' }
        ],
        steps
      };
      alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
    }

    // 2) Deniz Otobüsü (BUDO / İDO) varsa
    if (corridor.seabus?.available) {
      let cur = startMin;
      const steps = [];
      const seaPrice = Math.round(corridor.seabus.price * pax * mult);
      const f1 = Math.round(getMunicipalFare(fares.busFull, fares.busStudent, 1) * pax * mult);
      const dTicket = Math.round((isStudent ? destFares.metroStudent : destFares.metroFull) * pax * mult);

      steps.push({
        id: 'ic_sea1',
        type: 'bus',
        shortBadge: 'İskele Aktarma',
        clockStart: formatMinToClock(cur),
        clockEnd: formatMinToClock(cur + 35),
        durationMin: 35,
        distanceMeters: 16000,
        title: `${fromStreetLabel} → ${oFerry?.name || 'Mudanya İskelesi'} aktarma otobüsü`,
        detail: `İskeleye gidiş ~35 dk`,
        cost: f1,
        fareNote: `${cityDb.cardName} ${f1} ₺`,
        color: '#3b82f6',
        dashed: false,
        fromCoord: fromPoint,
        toCoord: oFerry || fromPoint
      });
      cur += 35;

      steps.push({
        id: 'ic_sea2',
        type: 'ferry',
        shortBadge: 'BUDO / İDO Deniz',
        clockStart: formatMinToClock(cur + 15),
        clockEnd: formatMinToClock(cur + 15 + corridor.seabus.durationMin),
        durationMin: 15 + corridor.seabus.durationMin,
        distanceMeters: 78000,
        title: `${corridor.seabus.operators}`,
        detail: `Trafiksiz deniz yolculuğu (${corridor.seabus.durationMin} dk)`,
        cost: seaPrice,
        fareNote: `Deniz bileti ${corridor.seabus.price} ₺`,
        color: '#0284c7',
        dashed: true,
        fromCoord: oFerry || fromPoint,
        toCoord: dFerry || toPoint
      });
      cur += 15 + corridor.seabus.durationMin;

      steps.push({
        id: 'ic_sea3',
        type: 'metro',
        shortBadge: 'Tramvay / Metro + Yürü',
        clockStart: formatMinToClock(cur + 5),
        clockEnd: formatMinToClock(cur + 22),
        durationMin: 22,
        distanceMeters: 3500,
        title: `İskeleden ${toStreetLabel} adresine tramvay/metro + yürüyüş`,
        detail: `Son yürüyüş ~${dMetro?.walkMin || 5} dk`,
        cost: dTicket,
        fareNote: `${destCityDb.cardName} ${dTicket} ₺`,
        color: '#06b6d4',
        dashed: false,
        fromCoord: dFerry || toPoint,
        toCoord: toPoint
      });
      cur += 22;

      const alt = {
        id: 'intercity_seabus_combo',
        category: 'transit',
        title: 'Deniz Otobüsü (BUDO / İDO) + Tramvay',
        subtitle: `${fromPoint.province} İskele ↔ ${toPoint.province} İskele`,
        badge: 'Trafiksiz Deniz',
        badgeColor: 'sky',
        departClock: formatMinToClock(startMin),
        arriveClock: formatMinToClock(cur),
        totalDurationMin: cur - startMin,
        totalCost: f1 + seaPrice + dTicket,
        transferCount: 2,
        transferDiscount: 0,
        totalWalkMeters: 520,
        legChain: [
          { type: 'bus', text: 'İskele' },
          { type: 'ferry', text: 'BUDO/İDO' },
          { type: 'metro', text: 'Raylı' }
        ],
        steps
      };
      alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
    }
  }

  // ==========================================================================
  // TİCARİ TAKSİ (Kapıdan Kapıya — hem şehir içi hem referans!)
  // ==========================================================================
  {
    const taxiSingle = calcTaxi(roadKm);
    const taxiCost = taxiSingle * mult;
    const taxiDur = Math.max(5, Math.round(roadCarMin * 0.95));
    const steps = [
      {
        id: 'tx_door',
        type: 'taxi',
        shortBadge: 'Ticari Taksi',
        clockStart: formatMinToClock(startMin + 2),
        clockEnd: formatMinToClock(startMin + 2 + taxiDur),
        durationMin: taxiDur + 2,
        distanceMeters: Math.round(roadKm * 1000),
        title: `${fromStreetLabel} kapısından ${toStreetLabel} kapısına Ticari Taksi`,
        detail: `Açılış ${fares.taxiBase} ₺ + ${roadKm} km × ${fares.taxiPerKm} ₺/km (İndi-bindi min. ${fares.taxiMinFare} ₺) · ~${taxiDur} dk`,
        cost: taxiCost,
        baseFee: fares.taxiBase * mult,
        variableCost: Math.max(0, taxiCost - fares.taxiBase * mult),
        fareNote: `Taksimetre ~${taxiCost.toLocaleString('tr-TR')} ₺`,
        color: '#f59e0b',
        dashed: false,
        fromCoord: fromPoint,
        toCoord: toPoint,
        polyline: hasRealPoly ? osrmPolyline : lineCoordsBetween(fromPoint, toPoint, 8)
      }
    ];

    const alt = {
      id: 'commercial_taxi',
      category: 'taxi',
      title: 'Kapıdan Kapıya Ticari Taksi',
      subtitle: 'Yürüyüş & aktarma yok · Anında kapıdan kalkış',
      badge: 'Konfor / Direkt',
      badgeColor: 'amber',
      departClock: formatMinToClock(startMin + 2),
      arriveClock: formatMinToClock(startMin + 2 + taxiDur),
      totalDurationMin: taxiDur + 2,
      totalCost: taxiCost,
      transferCount: 0,
      transferDiscount: 0,
      totalWalkMeters: 0,
      legChain: [{ type: 'taxi', text: `${roadKm} km Taksi` }],
      steps
    };
    alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
  }

  // ==========================================================================
  // KENDİ ARACIMLA KAPIDAN KAPIYA (Kıyaslama Referansı)
  // ==========================================================================
  {
    const fuelOnly = Math.round(roadKm * carCityPerKm * mult);
    const estPark = sameCity ? fares.paidParkingHourly * 2 : 250;
    const carTotal = carBaselineCost != null ? Math.round(carBaselineCost) : fuelOnly + estPark;
    const steps = [
      {
        id: 'car_full',
        type: 'car',
        shortBadge: 'Kendi Aracım',
        clockStart: formatMinToClock(startMin),
        clockEnd: formatMinToClock(startMin + roadCarMin),
        durationMin: roadCarMin,
        distanceMeters: Math.round(roadKm * 1000),
        title: `${activeVehicle?.nickname || 'Aracın'} ile ${fromStreetLabel} → ${toStreetLabel}`,
        detail: `${roadKm} km sürüş · Yakıt + varsa gişe & varış otoparkı dahil toplam ${carTotal.toLocaleString('tr-TR')} ₺`,
        cost: carTotal,
        variableCost: fuelOnly,
        parkFee: Math.max(0, carTotal - fuelOnly),
        parkLabel: 'Varış Otoparkı / Gişe',
        fareNote: `Toplam ~${carTotal.toLocaleString('tr-TR')} ₺`,
        color: '#10b981',
        dashed: false,
        fromCoord: fromPoint,
        toCoord: toPoint,
        polyline: hasRealPoly ? osrmPolyline : lineCoordsBetween(fromPoint, toPoint, 8)
      }
    ];

    const alt = {
      id: 'own_car_direct',
      category: 'car',
      title: `Kendi Aracımla Direkt (${activeVehicle?.nickname || 'Aracım'})`,
      subtitle: 'Kapıdan kapıya sürüş + varış otoparkı kıyaslaması',
      badge: 'Referans Araç',
      badgeColor: 'slate',
      departClock: formatMinToClock(startMin),
      arriveClock: formatMinToClock(startMin + roadCarMin),
      totalDurationMin: roadCarMin,
      totalCost: carTotal,
      transferCount: 0,
      transferDiscount: 0,
      totalWalkMeters: 0,
      legChain: [{ type: 'car', text: `${roadKm} km Sürüş` }],
      steps
    };
    alternatives.push({ ...alt, ...buildItineraryFromSteps(alt, fromPoint, toPoint, steps) });
  }

  // En ucuz alternatifi işaretle
  const transitAlts = alternatives.filter((a) => a.id !== 'own_car_direct');
  const cheapest = [...transitAlts].sort((a, b) => a.totalCost - b.totalCost)[0];
  const fastest = [...transitAlts].sort((a, b) => a.totalDurationMin - b.totalDurationMin)[0];

  const enriched = alternatives.map((a) => ({
    ...a,
    isCheapest: cheapest && a.id === cheapest.id,
    isFastest: fastest && a.id === fastest.id
  }));

  return {
    sameCity,
    cityDb,
    fares,
    originAnalysis,
    alternatives: enriched,
    cheapestAlternative: cheapest || enriched[0]
  };
}
