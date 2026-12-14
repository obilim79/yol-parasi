// ============================================================================
// YOL PARASI — MULTİMODAL CANLI YOL TARİFİ & TAKSİMETRE MALİYET MOTORU
// Desteklenen Modlar: Otoyol/Gişe/Köprü, Feribot, Park & Devam Et,
// Metro/Otobüs, TCDD YHT Tren, BUDO/İDO Deniz Otobüsü, Uçak, Hibrit & Taksi
// ============================================================================

export const TURKEY_AIRPORTS = {
  'İstanbul': { code: 'IST / SAW', name: 'İstanbul Havalimanı (IST)', lat: 41.2753, lng: 28.7519 },
  'Ankara': { code: 'ESB', name: 'Ankara Esenboğa Havalimanı (ESB)', lat: 40.1281, lng: 32.9951 },
  'İzmir': { code: 'ADB', name: 'İzmir Adnan Menderes Havalimanı (ADB)', lat: 38.2924, lng: 27.157 },
  'Antalya': { code: 'AYT', name: 'Antalya Havalimanı (AYT)', lat: 36.8987, lng: 30.8005 },
  'Adana': { code: 'COV', name: 'Çukurova Uluslararası Havalimanı (COV)', lat: 36.8962, lng: 35.0695 },
  'Bursa': { code: 'YEI', name: 'Bursa Yenişehir Havalimanı (YEI)', lat: 40.2552, lng: 29.5626 },
  'Trabzon': { code: 'TZX', name: 'Trabzon Havalimanı (TZX)', lat: 40.9951, lng: 39.7897 },
  'Gaziantep': { code: 'GZT', name: 'Gaziantep Havalimanı (GZT)', lat: 36.9472, lng: 37.4787 },
  'Diyarbakır': { code: 'DIY', name: 'Diyarbakır Havalimanı (DIY)', lat: 37.8939, lng: 40.201 },
  'Kayseri': { code: 'ASR', name: 'Kayseri Erkilet Havalimanı (ASR)', lat: 38.7704, lng: 35.4954 },
  'Samsun': { code: 'SZF', name: 'Samsun Çarşamba Havalimanı (SZF)', lat: 41.2545, lng: 36.5671 },
  'Konya': { code: 'KYA', name: 'Konya Havalimanı (KYA)', lat: 37.979, lng: 32.5619 },
  'Erzurum': { code: 'ERZ', name: 'Erzurum Havalimanı (ERZ)', lat: 39.9565, lng: 41.1702 },
  'Van': { code: 'VAN', name: 'Van Ferit Melen Havalimanı (VAN)', lat: 38.4682, lng: 43.3323 },
  'Muğla': { code: 'DLM', name: 'Dalaman Havalimanı (DLM)', lat: 36.7131, lng: 28.7925 },
  'Eskişehir': { code: 'AOE', name: 'Eskişehir Hasan Polatkan Havalimanı', lat: 39.8099, lng: 30.5194 }
};

export const TURKEY_YHT_STATIONS = {
  'İstanbul': { name: 'İstanbul Söğütlüçeşme YHT Garı', lat: 40.9907, lng: 29.0369 },
  'Ankara': { name: 'Ankara YHT Garı', lat: 39.9362, lng: 32.8439 },
  'Eskişehir': { name: 'Eskişehir YHT Garı', lat: 39.7805, lng: 30.5082 },
  'Konya': { name: 'Konya YHT Garı', lat: 37.8685, lng: 32.4765 },
  'Bursa': { name: 'Bilecik YHT Bağlantı Garı (Bursa Transfer)', lat: 40.1452, lng: 29.9795 },
  'Kocaeli': { name: 'İzmit YHT Garı', lat: 40.7615, lng: 29.9206 },
  'Sakarya': { name: 'Arifiye YHT Garı', lat: 40.7138, lng: 30.3612 },
  'Sivas': { name: 'Sivas YHT Garı', lat: 39.7385, lng: 37.0052 }
};

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildCumulativeKm(polyline) {
  if (!Array.isArray(polyline) || polyline.length === 0) return [0];
  const cum = [0];
  for (let i = 1; i < polyline.length; i++) {
    const seg = haversineKm(polyline[i - 1][0], polyline[i - 1][1], polyline[i][0], polyline[i][1]);
    cum.push(cum[i - 1] + seg);
  }
  return cum;
}

function interpolateStraight(a, b, segments = 24, arcHeightDeg = 0) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const curve = arcHeightDeg ? Math.sin(Math.PI * t) * arcHeightDeg : 0;
    pts.push([
      Number((a[0] + (b[0] - a[0]) * t + curve).toFixed(6)),
      Number((a[1] + (b[1] - a[1]) * t).toFixed(6))
    ]);
  }
  return pts;
}

function concatPolylines(parts) {
  const merged = [];
  for (const part of parts) {
    if (!Array.isArray(part) || part.length === 0) continue;
    for (let i = 0; i < part.length; i++) {
      const pt = part[i];
      const prev = merged[merged.length - 1];
      if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) {
        merged.push(pt);
      }
    }
  }
  return merged;
}

function findClosestKmOnPolyline(polyline, cumKm, targetLat, targetLng, totalTargetKm) {
  if (!Array.isArray(polyline) || polyline.length < 2) return totalTargetKm * 0.5;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < polyline.length; i++) {
    const d = haversineKm(polyline[i][0], polyline[i][1], targetLat, targetLng);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  const polyTotal = Math.max(0.001, cumKm[cumKm.length - 1]);
  const scaledKm = (cumKm[bestIdx] / polyTotal) * totalTargetKm;
  return Number(Math.max(0.2, Math.min(totalTargetKm - 0.2, scaledKm)).toFixed(2));
}

export function interpolatePositionAtKm(polyline, cumKm, targetKm, totalDistanceKm) {
  if (!Array.isArray(polyline) || polyline.length === 0) {
    return { lat: 40.5, lng: 29.0, splitIndex: 0 };
  }
  if (polyline.length === 1 || totalDistanceKm <= 0) {
    return { lat: polyline[0][0], lng: polyline[0][1], splitIndex: 0 };
  }
  const polyTotal = Math.max(0.0001, cumKm[cumKm.length - 1]);
  const ratio = Math.max(0, Math.min(1, targetKm / totalDistanceKm));
  const scaledTarget = ratio * polyTotal;

  for (let i = 1; i < cumKm.length; i++) {
    if (cumKm[i] >= scaledTarget) {
      const segLen = Math.max(0.00001, cumKm[i] - cumKm[i - 1]);
      const localT = (scaledTarget - cumKm[i - 1]) / segLen;
      const lat = polyline[i - 1][0] + (polyline[i][0] - polyline[i - 1][0]) * localT;
      const lng = polyline[i - 1][1] + (polyline[i][1] - polyline[i - 1][1]) * localT;
      return { lat, lng, splitIndex: i };
    }
  }
  const last = polyline[polyline.length - 1];
  return { lat: last[0], lng: last[1], splitIndex: polyline.length - 1 };
}

export function projectGpsOntoRoute(polyline, cumKm, gpsLat, gpsLng, totalDistanceKm) {
  if (!Array.isArray(polyline) || polyline.length < 2) {
    return { snappedKm: 0, offRouteMeters: 0 };
  }
  let bestIdx = 0;
  let bestDistKm = Infinity;
  for (let i = 0; i < polyline.length; i++) {
    const d = haversineKm(polyline[i][0], polyline[i][1], gpsLat, gpsLng);
    if (d < bestDistKm) {
      bestDistKm = d;
      bestIdx = i;
    }
  }
  const polyTotal = Math.max(0.001, cumKm[cumKm.length - 1]);
  const snappedKm = (cumKm[bestIdx] / polyTotal) * totalDistanceKm;
  return {
    snappedKm: Number(Math.max(0, Math.min(totalDistanceKm, snappedKm)).toFixed(2)),
    offRouteMeters: Math.round(bestDistKm * 1000)
  };
}

function getAirportForCity(cityName, fallbackCoord) {
  if (TURKEY_AIRPORTS[cityName]) return TURKEY_AIRPORTS[cityName];
  return {
    code: cityName.slice(0, 3).toUpperCase(),
    name: `${cityName} Havalimanı`,
    lat: fallbackCoord.lat + 0.08,
    lng: fallbackCoord.lng + 0.08
  };
}

function getYhtStationForCity(cityName, fallbackCoord) {
  if (TURKEY_YHT_STATIONS[cityName]) return TURKEY_YHT_STATIONS[cityName];
  return {
    name: `${cityName} YHT Garı`,
    lat: fallbackCoord.lat + 0.015,
    lng: fallbackCoord.lng + 0.015
  };
}

// ============================================================================
// ANA MULTİMODAL YOL TARİFİ OLUŞTURUCU
// ============================================================================
export function buildMultimodalItinerary({
  modeId,
  option,
  fromCity,
  toCity,
  fromLabel,
  toLabel,
  fromCoord,
  toCoord,
  osrmDirections,
  liveTollGates,
  highwayTollsSingle,
  nearestOriginHub,
  nearestDestHub,
  originTicket,
  destTicket,
  corridor,
  calculationResult,
  trafficLevel,
  ownershipCostPerKm,
  isRoundTrip,
  adultCount,
  childCount,
  discountedCount,
  extraLuggageCount
}) {
  const startLL = [fromCoord.lat, fromCoord.lng];
  const endLL = [toCoord.lat, toCoord.lng];
  const isIntraCity = fromCity === toCity;
  const totalPax = Math.max(1, adultCount + childCount + discountedCount);
  const weightedPax = adultCount * 1.0 + childCount * 0.5 + discountedCount * 0.65;
  const luggageFee = extraLuggageCount * 95;
  const trafficMult = trafficLevel === 'fluent' ? 1.0 : trafficLevel === 'normal' ? 1.15 : 1.32;

  const basePolyline =
    Array.isArray(osrmDirections?.polyline) && osrmDirections.polyline.length >= 2
      ? osrmDirections.polyline
      : interpolateStraight(startLL, endLL, 36);

  const baseDistKm = Math.max(
    1.2,
    Number(osrmDirections?.distanceKm || calculationResult.totalRawKm || 10)
  );
  const baseDurMin = Math.max(5, Number(option?.durationMin || calculationResult.totalRawMin || 25));

  // Yakıt / EV km başı oranlar (Tek yön temelinde, gidiş-dönüş çarpanı bilgisini koruyarak)
  const fuelUrbanPerKm = Number(
    ((calculationResult.effCityCons / 100) * calculationResult.unitPrice).toFixed(3)
  );
  const fuelHighwayPerKm = Number(
    ((calculationResult.effHwyCons / 100) * calculationResult.unitPrice).toFixed(3)
  );
  const urbanExitKm = Math.min(baseDistKm * 0.4, (fromCoord.urbanExitKm || 8));

  // --------------------------------------------------------------------------
  // 1. KENDİ ARACIMLA (OTOYOL & KÖPRÜ) veya KAPIYA KADAR TİCARİ TAKSİ
  // --------------------------------------------------------------------------
  if (modeId === 'car_highway' || modeId === 'pure_taxi') {
    const cumKm = buildCumulativeKm(basePolyline);
    const isTaxi = modeId === 'pure_taxi';

    const steps =
      Array.isArray(osrmDirections?.steps) && osrmDirections.steps.length > 0
        ? osrmDirections.steps.map((s) => ({ ...s, checkpointCost: 0, costCategory: null }))
        : [
            {
              id: 'dep_0',
              atKm: 0,
              distanceKm: Number((baseDistKm * 0.35).toFixed(1)),
              durationMin: Math.round(baseDurMin * 0.35),
              kind: 'depart',
              title: 'Yolculuğa Başlayın',
              instruction: `${fromLabel} noktasından ana yola çıkın`,
              roadOrLine: `${fromCity} Şehir İçi`,
              lat: startLL[0],
              lng: startLL[1],
              checkpointCost: 0
            },
            {
              id: 'hwy_1',
              atKm: Number((baseDistKm * 0.35).toFixed(1)),
              distanceKm: Number((baseDistKm * 0.5).toFixed(1)),
              durationMin: Math.round(baseDurMin * 0.45),
              kind: 'highway',
              title: 'Otoyol / Ana Arter Seyri',
              instruction: `${toCity} istikametinde ana yoldan devam edin`,
              roadOrLine: `${fromCity}–${toCity} Karayolu`,
              lat: basePolyline[Math.floor(basePolyline.length / 2)][0],
              lng: basePolyline[Math.floor(basePolyline.length / 2)][1],
              checkpointCost: 0
            },
            {
              id: 'arr_2',
              atKm: baseDistKm,
              distanceKm: 0,
              durationMin: 0,
              kind: 'arrive',
              title: 'Hedefe Ulaştınız',
              instruction: `${toLabel} varış noktasına ulaştınız`,
              roadOrLine: toCity,
              lat: endLL[0],
              lng: endLL[1],
              checkpointCost: 0
            }
          ];

    // Taksi açılış ücreti 0. km checkpoint olarak eklenir
    if (isTaxi && steps.length > 0) {
      steps[0] = {
        ...steps[0],
        kind: 'taxi',
        title: 'Taksimetre Açıldı (42 ₺)',
        instruction: `${fromLabel} konumundan ticari taksi ile yola çıkıldı`,
        checkpointCost: 42,
        costCategory: 'ticket',
        badge: 'TAKSİ AÇILIŞ'
      };
    }

    // Gişe & Köprü checkpoint'lerini gerçek GPS konumlarına göre rotanın tam km'sine yerleştir
    const tollSteps = (highwayTollsSingle || []).map((toll) => {
      const gateDef = (liveTollGates || []).find((g) => g.id === toll.id);
      const gLat = gateDef?.lat ?? basePolyline[Math.floor(basePolyline.length / 2)][0];
      const gLng = gateDef?.lng ?? basePolyline[Math.floor(basePolyline.length / 2)][1];
      const atKm = findClosestKmOnPolyline(basePolyline, cumKm, gLat, gLng, baseDistKm);
      return {
        id: `toll_${toll.id}`,
        atKm,
        distanceKm: 0.2,
        durationMin: 1,
        kind: 'toll',
        title: `${toll.name} Gişesi`,
        instruction: `HGS / gişe geçişi — ${toll.price.toLocaleString('tr-TR')} ₺ tahsil edilecek`,
        roadOrLine: toll.name,
        lat: gLat,
        lng: gLng,
        checkpointCost: toll.price,
        costCategory: 'toll',
        badge: `GİŞE · ${toll.price.toLocaleString('tr-TR')} ₺`
      };
    });

    const mergedSteps = [...steps, ...tollSteps].sort((a, b) => a.atKm - b.atKm);

    return {
      modeId,
      modeIcon: isTaxi ? '🚕' : '🚗',
      modeLabel: option?.title || (isTaxi ? 'Ticari Taksi' : 'Kendi Aracımla (Otoyol)'),
      polyline: basePolyline,
      cumKm,
      totalDistanceKm: baseDistKm,
      totalDurationMin: baseDurMin,
      steps: mergedSteps,
      markers: [
        { type: 'start', label: fromLabel, lat: startLL[0], lng: startLL[1] },
        ...tollSteps.map((ts) => ({
          type: 'toll',
          label: `${ts.title} (${ts.checkpointCost} ₺)`,
          lat: ts.lat,
          lng: ts.lng
        })),
        { type: 'end', label: toLabel, lat: endLL[0], lng: endLL[1] }
      ],
      continuousRate: isTaxi
        ? {
            mode: 'taxi',
            perKmUrban: Number((36 * trafficMult).toFixed(2)),
            perKmHighway: Number((36 * trafficMult).toFixed(2)),
            urbanSplitKm: baseDistKm,
            ownershipPerKm: 0,
            driveStartKm: 0,
            driveEndKm: baseDistKm
          }
        : {
            mode: 'car',
            perKmUrban: fuelUrbanPerKm,
            perKmHighway: fuelHighwayPerKm,
            urbanSplitKm: isIntraCity ? baseDistKm : urbanExitKm,
            ownershipPerKm: ownershipCostPerKm,
            driveStartKm: 0,
            driveEndKm: baseDistKm
          },
      destinationParkingCost: isTaxi ? 0 : calculationResult.parkingCost || 0,
      isRoundTrip
    };
  }

  // --------------------------------------------------------------------------
  // 2. KENDİ ARACIMLA (FERİBOT / ARABALI VAPUR)
  // --------------------------------------------------------------------------
  if (modeId === 'car_ferry') {
    const isCanakkale = [fromCity, toCity].includes('Çanakkale');
    const pierA = isCanakkale
      ? { name: 'Gelibolu / Eceabat Feribot İskelesi', lat: 40.4095, lng: 26.6735 }
      : fromCity === 'İstanbul'
      ? { name: 'Eskihisar Arabalı Vapur İskelesi', lat: 40.7705, lng: 29.4295 }
      : { name: 'Topçular Arabalı Vapur İskelesi', lat: 40.6928, lng: 29.4395 };
    const pierB = isCanakkale
      ? { name: 'Lapseki / Çanakkale İskelesi', lat: 40.3435, lng: 26.6852 }
      : fromCity === 'İstanbul'
      ? { name: 'Topçular Arabalı Vapur İskelesi', lat: 40.6928, lng: 29.4395 }
      : { name: 'Eskihisar Arabalı Vapur İskelesi', lat: 40.7705, lng: 29.4295 };

    const leg1Poly = interpolateStraight(startLL, [pierA.lat, pierA.lng], 22);
    const seaPoly = interpolateStraight([pierA.lat, pierA.lng], [pierB.lat, pierB.lng], 12);
    const leg3Poly = interpolateStraight([pierB.lat, pierB.lng], endLL, 22);
    const polyline = concatPolylines([leg1Poly, seaPoly, leg3Poly]);
    const cumKm = buildCumulativeKm(polyline);

    const leg1Km = Math.max(4, Number((haversineKm(startLL[0], startLL[1], pierA.lat, pierA.lng) * 1.24).toFixed(1)));
    const seaKm = Math.max(4, Number(haversineKm(pierA.lat, pierA.lng, pierB.lat, pierB.lng).toFixed(1)));
    const leg3Km = Math.max(4, Number((haversineKm(pierB.lat, pierB.lng, endLL[0], endLL[1]) * 1.24).toFixed(1)));
    const totalKm = Number((leg1Km + seaKm + leg3Km).toFixed(1));
    const ferryPrice = option?.tollCost
      ? Math.round(option.tollCost / (isRoundTrip ? 2 : 1))
      : isCanakkale
      ? 790
      : 850;

    const steps = [
      {
        id: 'cf_0',
        atKm: 0,
        distanceKm: leg1Km,
        durationMin: Math.round((leg1Km / 65) * 60),
        kind: 'depart',
        title: `${pierA.name} Yönüne Sürün`,
        instruction: `${fromLabel} noktasından D-100 / devlet yolunu izleyerek iskeleye ilerleyin (köprü gişesine girmeden)`,
        roadOrLine: `${fromCity} → ${pierA.name}`,
        lat: startLL[0],
        lng: startLL[1],
        checkpointCost: 0
      },
      {
        id: 'cf_1',
        atKm: leg1Km,
        distanceKm: seaKm,
        durationMin: 38,
        kind: 'ferry',
        title: `Arabalı Vapur Binişi (${pierA.name})`,
        instruction: `Gişeden geçiş yapın (${ferryPrice.toLocaleString('tr-TR')} ₺) ve arabalı vapur ile ${pierB.name} yönüne geçin`,
        roadOrLine: isCanakkale ? 'GESTAŞ Arabalı Vapur' : 'İDO / Negmar Eskihisar–Topçular',
        lat: pierA.lat,
        lng: pierA.lng,
        checkpointCost: ferryPrice,
        costCategory: 'toll',
        badge: `FERİBOT · ${ferryPrice.toLocaleString('tr-TR')} ₺`
      },
      {
        id: 'cf_2',
        atKm: Number((leg1Km + seaKm).toFixed(1)),
        distanceKm: leg3Km,
        durationMin: Math.round((leg3Km / 62) * 60),
        kind: 'highway',
        title: `${pierB.name} Çıkışı → Hedef`,
        instruction: `Vapurdan inin ve ${toLabel} yönüne karayolundan devam edin`,
        roadOrLine: `${pierB.name} → ${toCity}`,
        lat: pierB.lat,
        lng: pierB.lng,
        checkpointCost: 0
      },
      {
        id: 'cf_3',
        atKm: totalKm,
        distanceKm: 0,
        durationMin: 0,
        kind: 'arrive',
        title: 'Hedefe Ulaştınız',
        instruction: `${toLabel} varış noktasındasınız`,
        roadOrLine: toCity,
        lat: endLL[0],
        lng: endLL[1],
        checkpointCost: 0
      }
    ];

    return {
      modeId,
      modeIcon: '⛴️',
      modeLabel: option?.title || 'Kendi Aracımla (Feribot)',
      polyline,
      cumKm,
      totalDistanceKm: totalKm,
      totalDurationMin: baseDurMin,
      steps,
      markers: [
        { type: 'start', label: fromLabel, lat: startLL[0], lng: startLL[1] },
        { type: 'ferry', label: `${pierA.name} (${ferryPrice} ₺)`, lat: pierA.lat, lng: pierA.lng },
        { type: 'ferry', label: pierB.name, lat: pierB.lat, lng: pierB.lng },
        { type: 'end', label: toLabel, lat: endLL[0], lng: endLL[1] }
      ],
      continuousRate: {
        mode: 'car',
        perKmUrban: fuelUrbanPerKm,
        perKmHighway: fuelHighwayPerKm,
        urbanSplitKm: urbanExitKm,
        ownershipPerKm: ownershipCostPerKm,
        driveStartKm: 0,
        driveEndKm: totalKm,
        skipInterval: [leg1Km, leg1Km + seaKm] // Denizde motor kapalı, yakıt yazmaz!
      },
      destinationParkingCost: calculationResult.parkingCost || 0,
      isRoundTrip
    };
  }

  // --------------------------------------------------------------------------
  // 3. UÇAK + HAVALİMANI TRANSFERİ
  // --------------------------------------------------------------------------
  if (modeId === 'intercity_flight') {
    const depAirport = getAirportForCity(fromCity, fromCoord);
    const arrAirport = getAirportForCity(toCity, toCoord);

    const leg1Poly = interpolateStraight(startLL, [depAirport.lat, depAirport.lng], 12);
    const flightPoly = interpolateStraight(
      [depAirport.lat, depAirport.lng],
      [arrAirport.lat, arrAirport.lng],
      32,
      0.55 // Gökyüzü uçuş yayı
    );
    const leg3Poly = interpolateStraight([arrAirport.lat, arrAirport.lng], endLL, 12);
    const polyline = concatPolylines([leg1Poly, flightPoly, leg3Poly]);
    const cumKm = buildCumulativeKm(polyline);

    const leg1Km = Math.max(8, Number((haversineKm(startLL[0], startLL[1], depAirport.lat, depAirport.lng) * 1.25).toFixed(1)));
    const airKm = Math.max(180, Number(haversineKm(depAirport.lat, depAirport.lng, arrAirport.lat, arrAirport.lng).toFixed(1)));
    const leg3Km = Math.max(8, Number((haversineKm(arrAirport.lat, arrAirport.lng, endLL[0], endLL[1]) * 1.25).toFixed(1)));
    const totalKm = Number((leg1Km + airKm + leg3Km).toFixed(1));

    const shuttleLegCost = Math.round(170 * totalPax);
    const flightTicketCost = Math.round((corridor?.flight?.price || 2450) * weightedPax) + luggageFee * 2;

    const steps = [
      {
        id: 'fl_0',
        atKm: 0,
        distanceKm: leg1Km,
        durationMin: 40,
        kind: 'airport',
        title: `Havalimanı Transferi → ${depAirport.code}`,
        instruction: `${fromLabel} noktasından Havaist / Havaş veya metro ile ${depAirport.name} terminaline gidin`,
        roadOrLine: `Havaş / Havaist Transfer`,
        lat: startLL[0],
        lng: startLL[1],
        checkpointCost: shuttleLegCost,
        costCategory: 'ticket',
        badge: `TRANSFER · ${shuttleLegCost.toLocaleString('tr-TR')} ₺`
      },
      {
        id: 'fl_1',
        atKm: leg1Km,
        distanceKm: airKm,
        durationMin: Math.max(55, Math.round((airKm / 680) * 60 + 25)),
        kind: 'flight',
        title: `Uçuş: ${depAirport.code} ✈ ${arrAirport.code}`,
        instruction: `${depAirport.name} kalkışlı uçuşa binin — ${arrAirport.name} iniş (Biniş kartı & güvenlik dahil)`,
        roadOrLine: corridor?.flight?.operators || 'THY / AJet / Pegasus İç Hat',
        lat: depAirport.lat,
        lng: depAirport.lng,
        checkpointCost: flightTicketCost,
        costCategory: 'ticket',
        badge: `UÇAK BİLETİ · ${flightTicketCost.toLocaleString('tr-TR')} ₺`
      },
      {
        id: 'fl_2',
        atKm: Number((leg1Km + airKm).toFixed(1)),
        distanceKm: leg3Km,
        durationMin: 45,
        kind: 'transfer',
        title: `${arrAirport.code} İniş → Şehir Merkezi Transferi`,
        instruction: `${arrAirport.name} çıkışından Havaist / Havaş & metro ile ${toLabel} hedefine ilerleyin`,
        roadOrLine: `${toCity} Havalimanı Transfer`,
        lat: arrAirport.lat,
        lng: arrAirport.lng,
        checkpointCost: shuttleLegCost,
        costCategory: 'ticket',
        badge: `TRANSFER · ${shuttleLegCost.toLocaleString('tr-TR')} ₺`
      },
      {
        id: 'fl_3',
        atKm: totalKm,
        distanceKm: 0,
        durationMin: 0,
        kind: 'arrive',
        title: 'Hedefe Ulaştınız',
        instruction: `${toLabel} varış noktasındasınız`,
        roadOrLine: toCity,
        lat: endLL[0],
        lng: endLL[1],
        checkpointCost: 0
      }
    ];

    return {
      modeId,
      modeIcon: '✈️',
      modeLabel: option?.title || 'Uçak + Havalimanı Transferi',
      polyline,
      cumKm,
      totalDistanceKm: totalKm,
      totalDurationMin: baseDurMin,
      steps,
      markers: [
        { type: 'start', label: fromLabel, lat: startLL[0], lng: startLL[1] },
        { type: 'airport', label: depAirport.name, lat: depAirport.lat, lng: depAirport.lng },
        { type: 'airport', label: arrAirport.name, lat: arrAirport.lat, lng: arrAirport.lng },
        { type: 'end', label: toLabel, lat: endLL[0], lng: endLL[1] }
      ],
      continuousRate: null,
      destinationParkingCost: 0,
      isRoundTrip
    };
  }

  // --------------------------------------------------------------------------
  // 4. DENİZ OTOBÜSÜ (BUDO / İDO) + TRAMVAY / METRO
  // --------------------------------------------------------------------------
  if (modeId === 'sea_bus') {
    const pierA =
      fromCity === 'Bursa'
        ? { name: 'Mudanya BUDO İskelesi', lat: 40.3768, lng: 28.8842 }
        : { name: 'Eminönü / Sirkeci BUDO İskelesi', lat: 41.0176, lng: 28.9725 };
    const pierB =
      fromCity === 'Bursa'
        ? { name: 'Eminönü / Sirkeci BUDO İskelesi', lat: 41.0176, lng: 28.9725 }
        : { name: 'Mudanya BUDO İskelesi', lat: 40.3768, lng: 28.8842 };

    const leg1Poly = interpolateStraight(startLL, [pierA.lat, pierA.lng], 14);
    const seaPoly = interpolateStraight([pierA.lat, pierA.lng], [pierB.lat, pierB.lng], 24, 0.08);
    const leg3Poly = interpolateStraight([pierB.lat, pierB.lng], endLL, 12);
    const polyline = concatPolylines([leg1Poly, seaPoly, leg3Poly]);
    const cumKm = buildCumulativeKm(polyline);

    const leg1Km = Math.max(2, Number((haversineKm(startLL[0], startLL[1], pierA.lat, pierA.lng) * 1.2).toFixed(1)));
    const seaKm = Math.max(55, Number(haversineKm(pierA.lat, pierA.lng, pierB.lat, pierB.lng).toFixed(1)));
    const leg3Km = Math.max(1.5, Number((haversineKm(pierB.lat, pierB.lng, endLL[0], endLL[1]) * 1.2).toFixed(1)));
    const totalKm = Number((leg1Km + seaKm + leg3Km).toFixed(1));

    const origTkt = Math.round(originTicket * weightedPax);
    const destTkt = Math.round(destTicket * weightedPax);
    const seaTkt = Math.round((corridor?.seabus?.price || 720) * weightedPax) + luggageFee;

    const steps = [
      {
        id: 'sb_0',
        atKm: 0,
        distanceKm: leg1Km,
        durationMin: 30,
        kind: 'transit',
        title: `${pierA.name} İskele Bağlantısı`,
        instruction: `${fromLabel} durağından otobüs/metro (F/1, 1/M veya T1) ile ${pierA.name} iskelesine ulaşın`,
        roadOrLine: `${fromCity} İskele Bağlantı Hattı`,
        lat: startLL[0],
        lng: startLL[1],
        checkpointCost: origTkt,
        costCategory: 'ticket',
        badge: `ŞEHİR İÇİ · ${origTkt} ₺`
      },
      {
        id: 'sb_1',
        atKm: leg1Km,
        distanceKm: seaKm,
        durationMin: 115,
        kind: 'ferry',
        title: `BUDO / İDO Deniz Otobüsü Seferi`,
        instruction: `${pierA.name} kalkışlı deniz otobüsüne binin — Marmara geçişi ile ${pierB.name} varış`,
        roadOrLine: corridor?.seabus?.operators || 'BUDO Deniz Otobüsü',
        lat: pierA.lat,
        lng: pierA.lng,
        checkpointCost: seaTkt,
        costCategory: 'ticket',
        badge: `DENİZ OTOBÜSÜ · ${seaTkt.toLocaleString('tr-TR')} ₺`
      },
      {
        id: 'sb_2',
        atKm: Number((leg1Km + seaKm).toFixed(1)),
        distanceKm: leg3Km,
        durationMin: 20,
        kind: 'transfer',
        title: `İskele → Tramvay / Metro Aktarması`,
        instruction: `${pierB.name} çıkışından T1 Tramvay / Metro ile ${toLabel} durağına ilerleyin`,
        roadOrLine: `${toCity} Raylı Sistem`,
        lat: pierB.lat,
        lng: pierB.lng,
        checkpointCost: destTkt,
        costCategory: 'ticket',
        badge: `AKTARMA · ${destTkt} ₺`
      },
      {
        id: 'sb_3',
        atKm: totalKm,
        distanceKm: 0,
        durationMin: 0,
        kind: 'arrive',
        title: 'Hedefe Ulaştınız',
        instruction: `${toLabel} konumundasınız`,
        roadOrLine: toCity,
        lat: endLL[0],
        lng: endLL[1],
        checkpointCost: 0
      }
    ];

    return {
      modeId,
      modeIcon: '⛴️',
      modeLabel: option?.title || 'Deniz Otobüsü (BUDO/İDO)',
      polyline,
      cumKm,
      totalDistanceKm: totalKm,
      totalDurationMin: baseDurMin,
      steps,
      markers: [
        { type: 'start', label: fromLabel, lat: startLL[0], lng: startLL[1] },
        { type: 'ferry', label: pierA.name, lat: pierA.lat, lng: pierA.lng },
        { type: 'ferry', label: pierB.name, lat: pierB.lat, lng: pierB.lng },
        { type: 'end', label: toLabel, lat: endLL[0], lng: endLL[1] }
      ],
      continuousRate: null,
      destinationParkingCost: 0,
      isRoundTrip
    };
  }

  // --------------------------------------------------------------------------
  // 5. TCDD YHT YÜKSEK HIZLI TREN + METRO
  // --------------------------------------------------------------------------
  if (modeId === 'intercity_train') {
    const depGar = getYhtStationForCity(fromCity, fromCoord);
    const arrGar = getYhtStationForCity(toCity, toCoord);

    const leg1Poly = interpolateStraight(startLL, [depGar.lat, depGar.lng], 12);
    const railPoly = interpolateStraight([depGar.lat, depGar.lng], [arrGar.lat, arrGar.lng], 30);
    const leg3Poly = interpolateStraight([arrGar.lat, arrGar.lng], endLL, 12);
    const polyline = concatPolylines([leg1Poly, railPoly, leg3Poly]);
    const cumKm = buildCumulativeKm(polyline);

    const leg1Km = Math.max(2, Number((haversineKm(startLL[0], startLL[1], depGar.lat, depGar.lng) * 1.2).toFixed(1)));
    const railKm = Math.max(40, Number((haversineKm(depGar.lat, depGar.lng, arrGar.lat, arrGar.lng) * 1.15).toFixed(1)));
    const leg3Km = Math.max(2, Number((haversineKm(arrGar.lat, arrGar.lng, endLL[0], endLL[1]) * 1.2).toFixed(1)));
    const totalKm = Number((leg1Km + railKm + leg3Km).toFixed(1));

    const origTkt = Math.round(originTicket * weightedPax);
    const destTkt = Math.round(destTicket * weightedPax);
    const yhtTkt = Math.round((corridor?.train?.price || 990) * weightedPax) + luggageFee;

    const steps = [
      {
        id: 'tr_0',
        atKm: 0,
        distanceKm: leg1Km,
        durationMin: 22,
        kind: 'transit',
        title: `Gar Bağlantı Metro / Otobüs`,
        instruction: `${fromLabel} noktasından ${depGar.name} istasyonuna ulaşın`,
        roadOrLine: `${fromCity} Şehir İçi Raylı / Otobüs`,
        lat: startLL[0],
        lng: startLL[1],
        checkpointCost: origTkt,
        costCategory: 'ticket',
        badge: `ŞEHİR İÇİ · ${origTkt} ₺`
      },
      {
        id: 'tr_1',
        atKm: leg1Km,
        distanceKm: railKm,
        durationMin: corridor?.train?.durationMin || 180,
        kind: 'transit',
        title: `TCDD YHT Hızlı Tren (${depGar.name})`,
        instruction: `Turnikeden geçin ve ${arrGar.name} yönündeki YHT seferine binin`,
        roadOrLine: corridor?.train?.operators || 'TCDD YHT Yüksek Hızlı Tren',
        lat: depGar.lat,
        lng: depGar.lng,
        checkpointCost: yhtTkt,
        costCategory: 'ticket',
        badge: `YHT BİLETİ · ${yhtTkt.toLocaleString('tr-TR')} ₺`
      },
      {
        id: 'tr_2',
        atKm: Number((leg1Km + railKm).toFixed(1)),
        distanceKm: leg3Km,
        durationMin: 18,
        kind: 'transfer',
        title: `${arrGar.name} → Metro / Marmaray Aktarması`,
        instruction: `Gardan inin, şehir içi raylı sistemle ${toLabel} hedefine devam edin`,
        roadOrLine: `${toCity} Metro / Marmaray`,
        lat: arrGar.lat,
        lng: arrGar.lng,
        checkpointCost: destTkt,
        costCategory: 'ticket',
        badge: `AKTARMA · ${destTkt} ₺`
      },
      {
        id: 'tr_3',
        atKm: totalKm,
        distanceKm: 0,
        durationMin: 0,
        kind: 'arrive',
        title: 'Hedefe Ulaştınız',
        instruction: `${toLabel} varış noktasındasınız`,
        roadOrLine: toCity,
        lat: endLL[0],
        lng: endLL[1],
        checkpointCost: 0
      }
    ];

    return {
      modeId,
      modeIcon: '🚆',
      modeLabel: option?.title || 'TCDD YHT Hızlı Tren',
      polyline,
      cumKm,
      totalDistanceKm: totalKm,
      totalDurationMin: baseDurMin,
      steps,
      markers: [
        { type: 'start', label: fromLabel, lat: startLL[0], lng: startLL[1] },
        { type: 'hub', label: depGar.name, lat: depGar.lat, lng: depGar.lng },
        { type: 'hub', label: arrGar.name, lat: arrGar.lat, lng: arrGar.lng },
        { type: 'end', label: toLabel, lat: endLL[0], lng: endLL[1] }
      ],
      continuousRate: null,
      destinationParkingCost: 0,
      isRoundTrip
    };
  }

  // --------------------------------------------------------------------------
  // 6. PARK ET & DEVAM ET (ARABA → EN YAKIN METRO P+R → RAYLI / OTOBÜS)
  // --------------------------------------------------------------------------
  if (modeId === 'park_and_ride') {
    const hubLL = [nearestOriginHub.lat, nearestOriginHub.lng];
    const destHubLL = [nearestDestHub.lat, nearestDestHub.lng];

    const drivePoly = interpolateStraight(startLL, hubLL, 10);
    const transitPoly = isIntraCity
      ? interpolateStraight(hubLL, endLL, 24)
      : concatPolylines([
          interpolateStraight(hubLL, destHubLL, 28),
          interpolateStraight(destHubLL, endLL, 10)
        ]);
    const polyline = concatPolylines([drivePoly, transitPoly]);
    const cumKm = buildCumulativeKm(polyline);

    const driveKm = Math.max(0.8, Number(nearestOriginHub.driveKm || 2.0));
    const mainTransitKm = Math.max(2, Number((baseDistKm - driveKm).toFixed(1)));
    const destTransferKm = isIntraCity ? 0 : Math.min(8, Number((mainTransitKm * 0.12).toFixed(1)));
    const coreKm = Math.max(1.5, Number((mainTransitKm - destTransferKm).toFixed(1)));
    const totalKm = Number((driveKm + coreKm + destTransferKm).toFixed(1));

    const prParkFee = option?.parkingCost ? Math.round(option.parkingCost) : nearestOriginHub.prFee || 55;
    const origTkt = Math.round(originTicket * weightedPax);
    const destTkt = isIntraCity ? 0 : Math.round(destTicket * weightedPax);
    const busTkt = isIntraCity ? 0 : Math.round((corridor?.bus?.price || 550) * weightedPax) + luggageFee;

    const steps = [
      {
        id: 'pr_0',
        atKm: 0,
        distanceKm: driveKm,
        durationMin: Math.max(4, Math.round((driveKm / 30) * 60)),
        kind: 'depart',
        title: `Aracınızla ${nearestOriginHub.name} Yönüne Sürün`,
        instruction: `${fromLabel} noktasından en yakın metro P+R otoparkına (${driveKm} km) sürün`,
        roadOrLine: `${fromCity} Kısa Araç Etabı`,
        lat: startLL[0],
        lng: startLL[1],
        checkpointCost: 0
      },
      {
        id: 'pr_1',
        atKm: driveKm,
        distanceKm: 0.1,
        durationMin: 4,
        kind: 'parking',
        title: `P+R Park Et & Metro Turnikesinden Geç`,
        instruction: `Aracı ${nearestOriginHub.name} otoparkına bırakın (${prParkFee} ₺) ve ${nearestOriginHub.lineCode} hattına binin (${origTkt} ₺)`,
        roadOrLine: nearestOriginHub.lineCode,
        lat: hubLL[0],
        lng: hubLL[1],
        checkpointCost: prParkFee + origTkt,
        costCategory: 'parking',
        badge: `P+R + METRO · ${(prParkFee + origTkt).toLocaleString('tr-TR')} ₺`
      },
      ...(!isIntraCity
        ? [
            {
              id: 'pr_2',
              atKm: Number((driveKm + 1.5).toFixed(1)),
              distanceKm: coreKm,
              durationMin: corridor?.bus?.durationMin || 155,
              kind: 'transit',
              title: `Şehirler Arası Otobüs Binişi (${fromCity} → ${toCity})`,
              instruction: `Terminal aktarmasıyla ${toCity} otobüsüne binin (${busTkt.toLocaleString('tr-TR')} ₺)`,
              roadOrLine: corridor?.bus?.operators || 'Şehirler Arası Otobüs',
              lat: hubLL[0],
              lng: hubLL[1],
              checkpointCost: busTkt,
              costCategory: 'ticket',
              badge: `OTOBÜS · ${busTkt.toLocaleString('tr-TR')} ₺`
            },
            {
              id: 'pr_3',
              atKm: Number((driveKm + coreKm).toFixed(1)),
              distanceKm: destTransferKm,
              durationMin: 20,
              kind: 'transfer',
              title: `${toCity} Metro / Tramvay Aktarması`,
              instruction: `${nearestDestHub.name} üzerinden şehir içi raylı sistemle ${toLabel} hedefine ulaşın`,
              roadOrLine: nearestDestHub.lineCode,
              lat: destHubLL[0],
              lng: destHubLL[1],
              checkpointCost: destTkt,
              costCategory: 'ticket',
              badge: `METRO · ${destTkt} ₺`
            }
          ]
        : []),
      {
        id: 'pr_end',
        atKm: totalKm,
        distanceKm: 0,
        durationMin: 0,
        kind: 'arrive',
        title: 'Hedefe Ulaştınız',
        instruction: `${toLabel} konumundasınız — şehir içi park ve gişe stresi olmadan ulaştınız`,
        roadOrLine: toCity,
        lat: endLL[0],
        lng: endLL[1],
        checkpointCost: 0
      }
    ];

    return {
      modeId,
      modeIcon: '🅿️',
      modeLabel: option?.title || 'Park Et & Devam Et',
      polyline,
      cumKm,
      totalDistanceKm: totalKm,
      totalDurationMin: baseDurMin,
      steps,
      markers: [
        { type: 'start', label: fromLabel, lat: startLL[0], lng: startLL[1] },
        { type: 'hub', label: `${nearestOriginHub.name} (P+R)`, lat: hubLL[0], lng: hubLL[1] },
        ...(!isIntraCity ? [{ type: 'hub', label: nearestDestHub.name, lat: destHubLL[0], lng: destHubLL[1] }] : []),
        { type: 'end', label: toLabel, lat: endLL[0], lng: endLL[1] }
      ],
      continuousRate: {
        mode: 'car',
        perKmUrban: fuelUrbanPerKm,
        perKmHighway: fuelUrbanPerKm,
        urbanSplitKm: driveKm,
        ownershipPerKm: ownershipCostPerKm,
        driveStartKm: 0,
        driveEndKm: driveKm // Sadece istasyona kadar araç sürülür!
      },
      destinationParkingCost: 0,
      isRoundTrip
    };
  }

  // --------------------------------------------------------------------------
  // 7. TAM TOPLU TAŞIMA (OTOBÜS + METRO) veya HİBRİT (OTOBÜS + SON KM TAKSİ)
  // --------------------------------------------------------------------------
  const isHybridTaxi = modeId === 'hybrid_bus_taxi';
  const hubLL = [nearestOriginHub.lat, nearestOriginHub.lng];
  const destHubLL = [nearestDestHub.lat, nearestDestHub.lng];

  const leg1Poly = interpolateStraight(startLL, hubLL, 8);
  const midPoly = isIntraCity
    ? interpolateStraight(hubLL, endLL, 22)
    : interpolateStraight(hubLL, destHubLL, 28);
  const leg3Poly = isIntraCity ? [] : interpolateStraight(destHubLL, endLL, 10);
  const polyline = concatPolylines([leg1Poly, midPoly, leg3Poly]);
  const cumKm = buildCumulativeKm(polyline);

  const lastMileKm = isHybridTaxi
    ? isIntraCity
      ? Number(Math.max(3.5, Math.min(8.0, baseDistKm * 0.35)).toFixed(1))
      : Number(Math.max(4.5, Math.min(14.0, (toCoord.urbanExitKm || 8.5) * 0.8)).toFixed(1))
    : isIntraCity
    ? 0
    : Math.min(8, Number((baseDistKm * 0.1).toFixed(1)));

  const firstLegKm = isIntraCity ? Number((baseDistKm * 0.45).toFixed(1)) : 2.5;
  const mainLegKm = Math.max(1.5, Number((baseDistKm - firstLegKm - lastMileKm).toFixed(1)));
  const totalKm = Number((firstLegKm + mainLegKm + lastMileKm).toFixed(1));

  const origTkt = Math.round(originTicket * weightedPax);
  const destTkt = Math.round(destTicket * weightedPax);
  const busTkt = isIntraCity ? 0 : Math.round((corridor?.bus?.price || 550) * weightedPax) + luggageFee;

  const steps = isHybridTaxi
    ? [
        {
          id: 'hb_0',
          atKm: 0,
          distanceKm: Number((firstLegKm + mainLegKm).toFixed(1)),
          durationMin: isIntraCity ? Math.round(baseDurMin * 0.65) : corridor?.bus?.durationMin || 155,
          kind: 'transit',
          title: isIntraCity
            ? `${nearestOriginHub.lineCode} Ana Hat Binişi`
            : `Şehirler Arası Otobüs (${fromCity} → ${toCity})`,
          instruction: isIntraCity
            ? `${nearestOriginHub.name} istasyonundan raylı/otobüs hattına binin (${origTkt} ₺)`
            : `${fromCity} otogarından ${toCity} otobüsüne binin (${busTkt.toLocaleString('tr-TR')} ₺)`,
          roadOrLine: isIntraCity ? nearestOriginHub.lineCode : corridor?.bus?.operators || 'Otobüs',
          lat: startLL[0],
          lng: startLL[1],
          checkpointCost: isIntraCity ? origTkt : busTkt,
          costCategory: 'ticket',
          badge: isIntraCity ? `METRO · ${origTkt} ₺` : `OTOBÜS · ${busTkt.toLocaleString('tr-TR')} ₺`
        },
        {
          id: 'hb_1',
          atKm: Number((firstLegKm + mainLegKm).toFixed(1)),
          distanceKm: lastMileKm,
          durationMin: Math.max(8, Math.round((lastMileKm / 26) * 60)),
          kind: 'taxi',
          title: `Son Kilometre Ticari Taksi (Açılış 42 ₺)`,
          instruction: `${nearestDestHub.name} / otogardan taksiye binin — ${lastMileKm} km boyunca taksimetre işler`,
          roadOrLine: `${toCity} Ticari Taksi`,
          lat: destHubLL[0],
          lng: destHubLL[1],
          checkpointCost: 42,
          costCategory: 'ticket',
          badge: 'TAKSİ AÇILIŞ · 42 ₺'
        },
        {
          id: 'hb_2',
          atKm: totalKm,
          distanceKm: 0,
          durationMin: 0,
          kind: 'arrive',
          title: 'Hedefe Ulaştınız',
          instruction: `${toLabel} kapısına ulaştınız`,
          roadOrLine: toCity,
          lat: endLL[0],
          lng: endLL[1],
          checkpointCost: 0
        }
      ]
    : [
        {
          id: 'pt_0',
          atKm: 0,
          distanceKm: firstLegKm,
          durationMin: 18,
          kind: 'transit',
          title: `${fromCity} Metro / Otobüs Binişi`,
          instruction: `${nearestOriginHub.name} üzerinden ${nearestOriginHub.lineCode} hattına binin (${origTkt} ₺)`,
          roadOrLine: nearestOriginHub.lineCode,
          lat: startLL[0],
          lng: startLL[1],
          checkpointCost: origTkt,
          costCategory: 'ticket',
          badge: `BİNİŞ · ${origTkt} ₺`
        },
        ...(!isIntraCity
          ? [
              {
                id: 'pt_1',
                atKm: firstLegKm,
                distanceKm: mainLegKm,
                durationMin: corridor?.bus?.durationMin || 155,
                kind: 'transit',
                title: `Şehirler Arası Otobüs (${fromCity} → ${toCity})`,
                instruction: `Otogardan ${toCity} seferine binin (${busTkt.toLocaleString('tr-TR')} ₺)`,
                roadOrLine: corridor?.bus?.operators || 'Şehirler Arası Otobüs',
                lat: hubLL[0],
                lng: hubLL[1],
                checkpointCost: busTkt,
                costCategory: 'ticket',
                badge: `OTOBÜS · ${busTkt.toLocaleString('tr-TR')} ₺`
              }
            ]
          : []),
        {
          id: 'pt_2',
          atKm: Number((firstLegKm + mainLegKm).toFixed(1)),
          distanceKm: Math.max(0.5, lastMileKm),
          durationMin: 18,
          kind: 'transfer',
          title: `${toCity} Şehir İçi Aktarma`,
          instruction: `${nearestDestHub.name} noktasından metro/otobüs aktarmasıyla ${toLabel} durağına ilerleyin (${destTkt} ₺)`,
          roadOrLine: nearestDestHub.lineCode,
          lat: destHubLL[0],
          lng: destHubLL[1],
          checkpointCost: destTkt,
          costCategory: 'ticket',
          badge: `AKTARMA · ${destTkt} ₺`
        },
        {
          id: 'pt_3',
          atKm: totalKm,
          distanceKm: 0,
          durationMin: 0,
          kind: 'arrive',
          title: 'Hedefe Ulaştınız',
          instruction: `${toLabel} varış noktasındasınız`,
          roadOrLine: toCity,
          lat: endLL[0],
          lng: endLL[1],
          checkpointCost: 0
        }
      ];

  return {
    modeId,
    modeIcon: isHybridTaxi ? '🚌' : '🚇',
    modeLabel: option?.title || (isHybridTaxi ? 'Hibrit (Otobüs + Taksi)' : 'Toplu Taşıma (Otobüs + Metro)'),
    polyline,
    cumKm,
    totalDistanceKm: totalKm,
    totalDurationMin: baseDurMin,
    steps,
    markers: [
      { type: 'start', label: fromLabel, lat: startLL[0], lng: startLL[1] },
      { type: 'hub', label: nearestOriginHub.name, lat: hubLL[0], lng: hubLL[1] },
      ...(!isIntraCity ? [{ type: 'hub', label: nearestDestHub.name, lat: destHubLL[0], lng: destHubLL[1] }] : []),
      { type: 'end', label: toLabel, lat: endLL[0], lng: endLL[1] }
    ],
    continuousRate: isHybridTaxi
      ? {
          mode: 'taxi',
          perKmUrban: Number((36 * trafficMult).toFixed(2)),
          perKmHighway: Number((36 * trafficMult).toFixed(2)),
          urbanSplitKm: totalKm,
          ownershipPerKm: 0,
          driveStartKm: Number((firstLegKm + mainLegKm).toFixed(1)),
          driveEndKm: totalKm
        }
      : null,
    destinationParkingCost: 0,
    isRoundTrip
  };
}

// ============================================================================
// CANLI TAKSİMETRE & TELEMETRİ HESAPLAYICI (HER ADIMDA ANLIK MALİYET ARTIŞI)
// ============================================================================
export function computeLiveTaximeterState(itinerary, rawCurrentKm, { includeOwnership = false } = {}) {
  const totalKm = Math.max(0.1, itinerary.totalDistanceKm || 1);
  const currentKm = Math.max(0, Math.min(totalKm, Number(rawCurrentKm) || 0));
  const progressPct = Math.min(100, Math.max(0, (currentKm / totalKm) * 100));

  let liveFuelOrMeterCost = 0;
  let liveOwnershipCost = 0;
  let drivenKm = 0;

  // 1. Sürekli (Taksimetre / Yakıt / Amortisman) km başına artan gider
  const cr = itinerary.continuousRate;
  if (cr) {
    const startK = cr.driveStartKm ?? 0;
    const endK = cr.driveEndKm ?? totalKm;
    const clamped = Math.max(0, Math.min(currentKm, endK) - startK);

    // Feribot deniz etabında yakıt akmasın
    let effectiveDriven = clamped;
    if (Array.isArray(cr.skipInterval) && cr.skipInterval.length === 2) {
      const [skipA, skipB] = cr.skipInterval;
      if (currentKm > skipA) {
        const skippedSoFar = Math.min(currentKm, skipB) - skipA;
        effectiveDriven = Math.max(0, clamped - skippedSoFar);
      }
    }

    drivenKm = Number(effectiveDriven.toFixed(2));
    const urbanDriven = Math.min(effectiveDriven, cr.urbanSplitKm || 0);
    const highwayDriven = Math.max(0, effectiveDriven - urbanDriven);

    liveFuelOrMeterCost = urbanDriven * cr.perKmUrban + highwayDriven * cr.perKmHighway;
    liveOwnershipCost = effectiveDriven * (cr.ownershipPerKm || 0);
  }

  // 2. Geçilen Gişe / Köprü / Feribot / Bilet / Otopark Checkpoint'leri
  let liveTollAndFerryCost = 0;
  let liveTicketCost = 0;
  let liveParkingCost = 0;
  const crossedCheckpoints = [];

  for (const st of itinerary.steps) {
    if (st.checkpointCost > 0 && currentKm >= st.atKm) {
      if (st.costCategory === 'toll') liveTollAndFerryCost += st.checkpointCost;
      else if (st.costCategory === 'parking') liveParkingCost += st.checkpointCost;
      else liveTicketCost += st.checkpointCost;
      crossedCheckpoints.push(st);
    }
  }

  // Varışta otopark ücreti (araç modları için hedefe varıldığında)
  if (itinerary.destinationParkingCost > 0 && currentKm >= totalKm - 0.05) {
    liveParkingCost += itinerary.destinationParkingCost;
  }

  const liveCashTotal = liveFuelOrMeterCost + liveTollAndFerryCost + liveTicketCost + liveParkingCost;
  const liveTotalWithOwnership = liveCashTotal + (includeOwnership ? liveOwnershipCost : 0);

  // 3. Aktif adım & sıradaki manevra / gişe
  let currentStepIdx = 0;
  for (let i = 0; i < itinerary.steps.length; i++) {
    if (currentKm >= itinerary.steps[i].atKm - 0.01) {
      currentStepIdx = i;
    }
  }
  const currentStep = itinerary.steps[currentStepIdx] || itinerary.steps[0];
  const nextStep = itinerary.steps[currentStepIdx + 1] || null;
  const distanceToNextEventKm = nextStep ? Math.max(0, Number((nextStep.atKm - currentKm).toFixed(2))) : 0;

  const nextPaidCheckpoint =
    itinerary.steps.find((st) => st.checkpointCost > 0 && st.atKm > currentKm + 0.01) || null;

  // 4. Harita pozisyonu ve geçilen/kalan polyline
  const pos = interpolatePositionAtKm(itinerary.polyline, itinerary.cumKm, currentKm, totalKm);
  const passedPolyline =
    pos.splitIndex > 0
      ? [...itinerary.polyline.slice(0, pos.splitIndex), [pos.lat, pos.lng]]
      : [itinerary.polyline[0], [pos.lat, pos.lng]];
  const remainingPolyline =
    pos.splitIndex < itinerary.polyline.length
      ? [[pos.lat, pos.lng], ...itinerary.polyline.slice(pos.splitIndex)]
      : [[pos.lat, pos.lng]];

  const remainingKm = Math.max(0, Number((totalKm - currentKm).toFixed(1)));
  const remainingMin = Math.max(0, Math.round(itinerary.totalDurationMin * (1 - progressPct / 100)));

  return {
    currentKm: Number(currentKm.toFixed(2)),
    drivenKm,
    remainingKm,
    remainingMin,
    progressPct: Number(progressPct.toFixed(1)),
    liveCashTotal: Number(liveCashTotal.toFixed(2)),
    liveFuelOrMeterCost: Number(liveFuelOrMeterCost.toFixed(2)),
    liveTollAndFerryCost: Number(liveTollAndFerryCost.toFixed(2)),
    liveTicketCost: Number(liveTicketCost.toFixed(2)),
    liveParkingCost: Number(liveParkingCost.toFixed(2)),
    liveOwnershipCost: Number(liveOwnershipCost.toFixed(2)),
    liveTotalWithOwnership: Number(liveTotalWithOwnership.toFixed(2)),
    currentStepIdx,
    currentStep,
    nextStep,
    distanceToNextEventKm,
    nextPaidCheckpoint,
    crossedCheckpoints,
    position: [pos.lat, pos.lng],
    passedPolyline,
    remainingPolyline
  };
}
