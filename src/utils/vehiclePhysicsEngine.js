// ============================================================================
// YOL PARASI — ARAÇ SÜRÜŞ FİZİĞİ, VİTES ARALIKLARI, MOTOR DEVRİ (RPM),
// 100 KM/S DEVİR KALİBRASYONU, GERÇEK KULLANIM TÜKETİMİ, DUR-KALK & EĞİM MOTORU
// ============================================================================

export const TRANSMISSION_PROFILES = {
  auto_4: {
    id: 'auto_4',
    label: '4 İleri Klasik Otomatik (4AT)',
    shortLabel: '4A',
    gears: 4,
    maxSpeeds: [0, 46, 86, 134, 185],
    shiftUpNormal: [0, 28, 56, 88, 999],
    ratios: [0, 2.82, 1.54, 1.0, 0.7]
  },
  manual_5: {
    id: 'manual_5',
    label: '5 İleri Manuel',
    shortLabel: '5M',
    gears: 5,
    maxSpeeds: [0, 34, 62, 95, 132, 195],
    shiftUpNormal: [0, 22, 42, 66, 92, 999],
    ratios: [0, 3.58, 1.95, 1.32, 0.96, 0.74]
  },
  manual_6: {
    id: 'manual_6',
    label: '6 İleri Manuel',
    shortLabel: '6M',
    gears: 6,
    maxSpeeds: [0, 28, 52, 80, 110, 148, 215],
    shiftUpNormal: [0, 20, 38, 60, 84, 112, 999],
    ratios: [0, 3.68, 2.02, 1.35, 0.98, 0.77, 0.63]
  },
  auto_6: {
    id: 'auto_6',
    label: '6 İleri Otomatik (EAT6/Tam Oto.)',
    shortLabel: '6A',
    gears: 6,
    maxSpeeds: [0, 28, 52, 82, 112, 152, 220],
    shiftUpNormal: [0, 18, 36, 58, 82, 108, 999],
    ratios: [0, 3.8, 2.1, 1.38, 1.0, 0.76, 0.62]
  },
  auto_7_8: {
    id: 'auto_7_8',
    label: '7–8 İleri DSG / DCT / EAT8 / ZF8',
    shortLabel: '7-8A',
    gears: 7,
    maxSpeeds: [0, 24, 44, 68, 94, 124, 162, 230],
    shiftUpNormal: [0, 16, 30, 48, 68, 92, 118, 999],
    ratios: [0, 3.9, 2.25, 1.48, 1.06, 0.81, 0.65, 0.54]
  },
  cvt_hybrid: {
    id: 'cvt_hybrid',
    label: 'CVT / e-CVT Hibrit (Kademesiz)',
    shortLabel: 'CVT',
    gears: 1,
    isCvt: true,
    maxSpeeds: [0, 200],
    shiftUpNormal: [0, 999],
    ratios: [0, 1.0]
  },
  ev_single: {
    id: 'ev_single',
    label: 'Elektrikli Tek Vites (EV)',
    shortLabel: 'EV',
    gears: 1,
    isEv: true,
    maxSpeeds: [0, 210],
    shiftUpNormal: [0, 999],
    ratios: [0, 1.0]
  },
  truck_12: {
    id: 'truck_12',
    label: '12 İleri Ağır Vasıta / Otobüs',
    shortLabel: '12A',
    gears: 8,
    maxSpeeds: [0, 14, 24, 36, 48, 62, 78, 94, 120],
    shiftUpNormal: [0, 11, 20, 31, 43, 56, 70, 84, 999],
    ratios: [0, 6.2, 4.4, 3.1, 2.2, 1.6, 1.2, 0.92, 0.76]
  }
};

export const SHIFT_STYLES = {
  eco: {
    id: 'eco',
    label: 'Ekonomik',
    desc: 'Erken vites (1.800–2.200 d/d)',
    shiftSpeedScale: 0.86,
    fuelMultiplier: 0.93
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    desc: 'Dengeli vites (2.200–2.800 d/d)',
    shiftSpeedScale: 1.0,
    fuelMultiplier: 1.0
  },
  sport: {
    id: 'sport',
    label: 'Yüksek Devir',
    desc: 'Geç vites (3.200–4.200 d/d)',
    shiftSpeedScale: 1.22,
    fuelMultiplier: 1.14
  }
};

// ============================================================================
// GERÇEK KULLANIM TESTİ & VİTES / 100 KM/S DEVİR (RPM) REFERANS VERİTABANI
// (Fabrika NEDC/WLTP değil — Türkiye gerçek yol testleri & şanzıman oranları!)
// ============================================================================
const MODEL_DRIVETRAIN_DB = [
  {
    match: /fiesta.*(1\.4.*(otomatik|auto|4\s*ileri|durashift|benzin)|1\.6.*(otomatik|powershift))/i,
    transmission: 'auto_4',
    rpmAt100Kmh: 2950,
    realWorldCity: 8.6,
    realWorldHwy: 6.4,
    factoryCity: 7.4,
    factoryHwy: 4.9,
    fuel: 'benzin',
    note: 'Fiesta 4 İleri Otomatik: 100 km/s hızda ~2.950 d/d (kısa 4. vites nedeniyle gerçek tüketim yüksektir)'
  },
  {
    match: /fiesta.*(1\.25|1\.4\s*benzin|1\.4\s*16v|1\.4\s*lpg|1\.6\s*ti)/i,
    transmission: 'manual_5',
    rpmAt100Kmh: 3000,
    realWorldCity: 7.8,
    realWorldHwy: 5.9,
    factoryCity: 6.9,
    factoryHwy: 4.6,
    fuel: 'benzin',
    note: 'Fiesta Benzinli 5M: 100 km/s hızda ~3.000 d/d (5. vites kısa oranlıdır; 120 km/s ~3.600 d/d)'
  },
  {
    match: /fiesta.*1\.4\s*tdci/i,
    transmission: 'manual_5',
    rpmAt100Kmh: 2250,
    realWorldCity: 6.5,
    realWorldHwy: 4.8,
    factoryCity: 5.1,
    factoryHwy: 3.6,
    fuel: 'motorin',
    note: 'Fiesta 1.4 TDCi 5M: 100 km/s hızda ~2.250 d/d (120 km/s ~2.700 d/d · Gerçek şehir içi 6.2–7.2 L)'
  },
  {
    match: /fiesta.*1\.5\s*tdci/i,
    transmission: 'manual_5',
    rpmAt100Kmh: 2100,
    realWorldCity: 5.8,
    realWorldHwy: 4.4,
    factoryCity: 4.5,
    factoryHwy: 3.5,
    fuel: 'motorin',
    note: 'Fiesta 1.5 TDCi 5M: 100 km/s hızda ~2.100 d/d (120 km/s ~2.520 d/d)'
  },
  {
    match: /fiesta.*1\.0.*ecoboost/i,
    transmission: 'auto_6',
    rpmAt100Kmh: 2350,
    realWorldCity: 7.4,
    realWorldHwy: 5.5,
    factoryCity: 6.0,
    factoryHwy: 4.4,
    fuel: 'benzin',
    note: 'Fiesta 1.0 EcoBoost: 100 km/s hızda ~2.350 d/d (Turbo benzinli gerçek kullanım 7.0–7.6 L)'
  },
  {
    match: /fiesta/i,
    transmission: 'manual_5',
    rpmAt100Kmh: 2650,
    realWorldCity: 7.2,
    realWorldHwy: 5.4,
    factoryCity: 5.8,
    factoryHwy: 4.2,
    note: 'Ford Fiesta 5M: 100 km/s hızda ~2.650 d/d (Dizel ~2.250 d/d, Benzinli ~3.000 d/d)'
  },
  {
    match: /egea.*1\.3\s*(multijet|mjet)/i,
    transmission: 'manual_5',
    rpmAt100Kmh: 2150,
    realWorldCity: 6.1,
    realWorldHwy: 4.6,
    factoryCity: 5.2,
    factoryHwy: 3.8,
    fuel: 'motorin',
    note: 'Egea 1.3 MultiJet 5M: 100 km/s hızda ~2.150 d/d (120 km/s ~2.580 d/d · Gerçek karma ~5.6–6.2 L)'
  },
  {
    match: /egea.*1\.6\s*(multijet|mjet|dct)/i,
    transmission: 'auto_6',
    rpmAt100Kmh: 1850,
    realWorldCity: 6.4,
    realWorldHwy: 4.8,
    factoryCity: 5.5,
    factoryHwy: 4.1,
    fuel: 'motorin',
    note: 'Egea 1.6 MultiJet 6M/DCT: 100 km/s hızda ~1.850 d/d (uzun 6. vites sayesinde otoyolda çok düşük devir)'
  },
  {
    match: /egea.*1\.4\s*fire/i,
    transmission: 'manual_6',
    rpmAt100Kmh: 2850,
    realWorldCity: 8.8,
    realWorldHwy: 6.2,
    factoryCity: 7.9,
    factoryHwy: 5.1,
    fuel: 'benzin',
    note: 'Egea 1.4 Fire 6M: 100 km/s hızda ~2.850 d/d (atmosferik kısa oran, 120 km/s ~3.420 d/d)'
  },
  {
    match: /clio.*1\.5\s*(blue\s*)?dci/i,
    transmission: 'manual_5',
    rpmAt100Kmh: 2050,
    realWorldCity: 5.4,
    realWorldHwy: 4.2,
    factoryCity: 4.4,
    factoryHwy: 3.5,
    fuel: 'motorin',
    note: 'Clio 1.5 dCi: 100 km/s hızda ~2.050 d/d (uzun 5. vites · Gerçek karma ~5.0 L)'
  },
  {
    match: /clio.*(1\.0\s*tce|0\.9\s*tce)/i,
    transmission: 'cvt_hybrid',
    rpmAt100Kmh: 2200,
    realWorldCity: 7.5,
    realWorldHwy: 5.6,
    factoryCity: 6.4,
    factoryHwy: 4.6,
    fuel: 'benzin',
    note: 'Clio 1.0 TCe X-Tronic/5M: 100 km/s hızda ~2.200–2.500 d/d (Gerçek şehir içi 7.2–7.8 L)'
  },
  {
    match: /megane.*1\.3\s*tce/i,
    transmission: 'auto_7_8',
    rpmAt100Kmh: 1950,
    realWorldCity: 7.9,
    realWorldHwy: 5.7,
    factoryCity: 7.2,
    factoryHwy: 4.9,
    fuel: 'benzin',
    note: 'Megane 1.3 TCe 7 EDC: 100 km/s hızda ~1.950 d/d (7. vites çok uzun oranlıdır)'
  },
  {
    match: /(passat|golf|octavia|superb|leon|a3).*1\.5\s*(e?tsi|tfsi)/i,
    transmission: 'auto_7_8',
    rpmAt100Kmh: 1850,
    realWorldCity: 7.8,
    realWorldHwy: 5.6,
    factoryCity: 6.8,
    factoryHwy: 4.7,
    fuel: 'benzin',
    note: '1.5 TSI 7 İleri DSG: 100 km/s hızda ~1.850 d/d (2 silindir kapama + uzun 7. vites)'
  },
  {
    match: /(passat|golf|polo|octavia|superb|a3).*1\.6\s*tdi/i,
    transmission: 'auto_7_8',
    rpmAt100Kmh: 1800,
    realWorldCity: 6.2,
    realWorldHwy: 4.6,
    factoryCity: 5.1,
    factoryHwy: 3.9,
    fuel: 'motorin',
    note: '1.6 TDI 7 DSG: 100 km/s hızda ~1.800 d/d (120 km/s ~2.160 d/d)'
  },
  {
    match: /corolla.*1\.8\s*hybrid/i,
    transmission: 'cvt_hybrid',
    rpmAt100Kmh: 1750,
    realWorldCity: 4.6,
    realWorldHwy: 5.1,
    factoryCity: 4.1,
    factoryHwy: 4.5,
    fuel: 'benzin',
    note: 'Corolla 1.8 Hybrid e-CVT: 100 km/s hızda ~1.750 d/d · Şehir içinde %50+ elektrikli sürüş'
  },
  {
    match: /corolla.*(1\.5|1\.6)/i,
    transmission: 'cvt_hybrid',
    rpmAt100Kmh: 2050,
    realWorldCity: 8.2,
    realWorldHwy: 5.9,
    factoryCity: 7.3,
    factoryHwy: 5.0,
    fuel: 'benzin',
    note: 'Corolla 1.5/1.6 Multidrive S CVT: 100 km/s hızda ~2.050 d/d (Gerçek şehir içi 8.0–8.6 L)'
  },
  {
    match: /i20.*1\.4\s*mpi/i,
    transmission: 'auto_6',
    rpmAt100Kmh: 2700,
    realWorldCity: 8.9,
    realWorldHwy: 6.2,
    factoryCity: 7.8,
    factoryHwy: 5.2,
    fuel: 'benzin',
    note: 'Hyundai i20 1.4 MPI Otomatik: 100 km/s hızda ~2.700 d/d (4AT kasalarda ~2.950 d/d)'
  },
  {
    match: /civic.*(eco|lpg|1\.5|1\.6)/i,
    transmission: 'cvt_hybrid',
    rpmAt100Kmh: 2100,
    realWorldCity: 9.6,
    realWorldHwy: 6.8,
    factoryCity: 8.9,
    factoryHwy: 6.0,
    fuel: 'lpg',
    note: 'Honda Civic ECO CVT: 100 km/s hızda ~2.100 d/d (LPG gerçek şehir içi 9.2–10.0 L)'
  },
  {
    match: /corsa.*1\.2\s*turbo/i,
    transmission: 'auto_7_8',
    rpmAt100Kmh: 1900,
    realWorldCity: 7.3,
    realWorldHwy: 5.2,
    factoryCity: 6.4,
    factoryHwy: 4.5,
    fuel: 'benzin',
    note: 'Opel Corsa 1.2T EAT8: 100 km/s hızda ~1.900 d/d (8 ileri uzun son vites)'
  },
  {
    match: /(3008|2008|c4|c5).*1\.5\s*bluehdi/i,
    transmission: 'auto_7_8',
    rpmAt100Kmh: 1720,
    realWorldCity: 6.4,
    realWorldHwy: 5.0,
    factoryCity: 5.6,
    factoryHwy: 4.4,
    fuel: 'motorin',
    note: 'PSA 1.5 BlueHDi EAT8: 100 km/s hızda ~1.720 d/d (8. viteste çok ekonomik)'
  },
  {
    match: /focus.*1\.5\s*(ecoblue|tdci)/i,
    transmission: 'auto_7_8',
    rpmAt100Kmh: 1750,
    realWorldCity: 6.2,
    realWorldHwy: 4.7,
    factoryCity: 5.3,
    factoryHwy: 4.0,
    fuel: 'motorin',
    note: 'Focus 1.5 EcoBlue 8AT: 100 km/s hızda ~1.750 d/d'
  },
  {
    match: /focus.*1\.6\s*tdci/i,
    transmission: 'manual_6',
    rpmAt100Kmh: 1950,
    realWorldCity: 6.3,
    realWorldHwy: 4.6,
    factoryCity: 5.5,
    factoryHwy: 4.0,
    fuel: 'motorin',
    note: 'Focus 1.6 TDCi 6M: 100 km/s hızda ~1.950 d/d'
  },
  {
    match: /duster.*1\.0\s*eco-g/i,
    transmission: 'manual_6',
    rpmAt100Kmh: 2350,
    realWorldCity: 9.4,
    realWorldHwy: 7.2,
    factoryCity: 8.7,
    factoryHwy: 6.3,
    fuel: 'lpg',
    note: 'Duster 1.0 ECO-G 6M: 100 km/s hızda ~2.350 d/d'
  },
  {
    match: /(f-max|actros|scania|volvo\s*fh|man\s*tgx|axor|travego|tourismo)/i,
    transmission: 'truck_12',
    rpmAt100Kmh: 1480,
    realWorldCity: 34.5,
    realWorldHwy: 28.0,
    factoryCity: 29.0,
    factoryHwy: 24.0,
    fuel: 'motorin',
    note: 'Ağır Vasıta 12 İleri: 85 km/s hızda ~1.250 d/d (100 km/s eşdeğeri ~1.480 d/d · Yeşil bant 1.150–1.450 d/d)'
  }
];

export function lookupModelDrivetrainSpec({
  query = '',
  brand = '',
  model = '',
  yearGroup = '',
  engineName = '',
  vehicleType = 'car',
  fuel = 'benzin'
} = {}) {
  const rawQ = String(query || `${brand} ${model} ${yearGroup} ${engineName}`).trim();
  const lower = rawQ.toLowerCase();
  const vType = String(vehicleType || 'car').toLowerCase();
  const fuelLow = String(fuel || 'benzin').toLowerCase();

  const isEv =
    vType === 'ev' ||
    fuelLow.includes('elektrik') ||
    /\b(ev|elektrik|tesla|togg|byd\s*atto|mg4|ioniq|e-2008)\b/i.test(lower);
  const isHeavy = vType === 'truck' || vType === 'bus';
  const isMoto = vType === 'moto';
  const isHybrid = /\b(hibrit|hybrid|e-cvt|e-tech|e:hev|e-power|dm-i)\b/i.test(lower);
  const isDiesel =
    !isEv &&
    (fuelLow === 'motorin' ||
      /\b(tdci|tdi|dci|cdti|crdi|multijet|mjet|bluehdi|hdi|ecoblue|d-4d|dizel|diesel)\b/i.test(lower));
  const isLpg = !isEv && (fuelLow === 'lpg' || /\b(lpg|eco-g)\b/i.test(lower));

  const googleRpmSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `${rawQ || 'araç'} 100 km hızda kaç devir vites oranları gerçek yakıt tüketimi`
  )}`;

  // 1. Önce model-özel gerçek test veritabanında ara
  if (!isEv && !isMoto) {
    for (const entry of MODEL_DRIVETRAIN_DB) {
      if (entry.match.test(lower)) {
        // Kullanıcı açıkça dizel/benzinli/LPG seçtiyse ve kural genel değilse uyumu kontrol et
        if (entry.fuel && fuelLow && entry.fuel !== fuelLow) {
          const queryMentionsFuel = /\b(tdci|tdi|dci|dizel|benzin|lpg|eco|hybrid|hibrit|otomatik|auto)\b/i.test(lower);
          if (!queryMentionsFuel) continue;
        }
        const rpm100 = entry.rpmAt100Kmh;
        return {
          ok: true,
          matched: true,
          transmission: entry.transmission,
          rpmAt100Kmh: rpm100,
          rpmAt120Kmh: Math.round(rpm100 * 1.2),
          realWorldCityCons: entry.realWorldCity,
          realWorldHighwayCons: entry.realWorldHwy,
          factoryCityCons: entry.factoryCity,
          factoryHighwayCons: entry.factoryHwy,
          fuel: entry.fuel || (isDiesel ? 'motorin' : isLpg ? 'lpg' : 'benzin'),
          source: 'Gerçek Kullanım & Vites/RPM Veritabanı',
          drivetrainNote: entry.note,
          googleRpmSearchUrl
        };
      }
    }
  }

  // 2. Genel şanzıman & motor fiziği tahmini
  let transmission = 'manual_6';
  if (isEv) transmission = 'ev_single';
  else if (isHeavy) transmission = 'truck_12';
  else if (isHybrid || /\b(cvt|multidrive|x-tronic)\b/i.test(lower)) transmission = 'cvt_hybrid';
  else if (/\b(4\s*ileri|4at|4-speed|durashift)\b/i.test(lower)) transmission = 'auto_4';
  else if (/\b(dsg|dct|edc|eat8|zf8|9g|s\s*tronic|7\s*ileri|8\s*ileri)\b/i.test(lower)) transmission = 'auto_7_8';
  else if (/\b(eat6|6at|6\s*ileri\s*oto|otomatik|auto|tiptronic|powershift)\b/i.test(lower)) transmission = 'auto_6';
  else if (isMoto) transmission = /\b(scooter|pcx|nmax|xmax|forza|dio|activa|vespa)\b/i.test(lower) ? 'cvt_hybrid' : 'manual_6';
  else if (/\b(5\s*ileri|5m|1\.3|1\.4|1\.25|1\.0\s*sce|0\.9|1\.2\s*mpi)\b/i.test(lower)) transmission = 'manual_5';

  let rpmAt100Kmh = 2400;
  if (isEv) rpmAt100Kmh = 6800;
  else if (isHeavy) rpmAt100Kmh = 1480;
  else if (isMoto) rpmAt100Kmh = transmission === 'cvt_hybrid' ? 6800 : 5800;
  else if (transmission === 'auto_4') rpmAt100Kmh = isDiesel ? 2450 : 2950;
  else if (transmission === 'manual_5') rpmAt100Kmh = isDiesel ? 2200 : 2900;
  else if (transmission === 'manual_6') rpmAt100Kmh = isDiesel ? 1950 : 2550;
  else if (transmission === 'auto_6') rpmAt100Kmh = isDiesel ? 1900 : 2450;
  else if (transmission === 'auto_7_8') rpmAt100Kmh = isDiesel ? 1780 : 1950;
  else if (transmission === 'cvt_hybrid') rpmAt100Kmh = isHybrid ? 1850 : 2100;

  const literMatch = lower.match(/\b([0-5][.,][0-9])\b/);
  const disp = literMatch ? Number(literMatch[1].replace(',', '.')) : 1.5;

  let factoryCity = 6.8;
  let factoryHwy = 4.9;
  if (isEv) {
    factoryCity = 15.2;
    factoryHwy = 18.0;
  } else if (isHeavy) {
    factoryCity = 29.0;
    factoryHwy = 23.5;
  } else if (isMoto) {
    factoryCity = 2.9;
    factoryHwy = 2.4;
  } else if (isHybrid) {
    factoryCity = Number((3.8 + disp * 0.45).toFixed(1));
    factoryHwy = Number((4.2 + disp * 0.45).toFixed(1));
  } else if (isDiesel) {
    factoryCity = Number((3.9 + disp * 1.1).toFixed(1));
    factoryHwy = Number((2.8 + disp * 0.78).toFixed(1));
  } else if (isLpg) {
    factoryCity = Number((6.4 + disp * 2.1).toFixed(1));
    factoryHwy = Number((4.4 + disp * 1.35).toFixed(1));
  } else {
    factoryCity = Number((4.8 + disp * 1.85).toFixed(1));
    factoryHwy = Number((3.4 + disp * 1.15).toFixed(1));
  }

  // Gerçek kullanım ortalaması: yüksek 100 km/s devri (+kısa şanzıman) gerçek tüketimi fabrika verisinin %14–%26 üzerine çıkarır
  const rpmGapFactor = isEv ? 1.08 : isHeavy ? 1.16 : rpmAt100Kmh >= 2800 ? 1.22 : rpmAt100Kmh >= 2300 ? 1.18 : 1.14;
  const realWorldCityCons = Number((factoryCity * rpmGapFactor).toFixed(1));
  const realWorldHighwayCons = Number((factoryHwy * (isEv ? 1.08 : rpmAt100Kmh >= 2800 ? 1.26 : 1.18)).toFixed(1));
  const profLabel = TRANSMISSION_PROFILES[transmission]?.label || '6 İleri';

  return {
    ok: true,
    matched: false,
    transmission,
    rpmAt100Kmh,
    rpmAt120Kmh: Math.round(rpmAt100Kmh * 1.2),
    realWorldCityCons,
    realWorldHighwayCons,
    factoryCityCons: factoryCity,
    factoryHighwayCons: factoryHwy,
    fuel: isEv ? 'elektrik_dc' : isLpg ? 'lpg' : isDiesel ? 'motorin' : 'benzin',
    source: 'Vites / RPM & Gerçek Kullanım Analizi',
    drivetrainNote: `${profLabel} · 100 km/s'de ~${rpmAt100Kmh.toLocaleString('tr-TR')} d/d (120 km/s ~${Math.round(
      rpmAt100Kmh * 1.2
    ).toLocaleString('tr-TR')} d/d)`,
    googleRpmSearchUrl
  };
}

export function inferDefaultPhysicsConfig(vehicle = {}) {
  const fuel = String(vehicle.fuel || 'benzin').toLowerCase();
  const vType = String(vehicle.vehicleType || 'car').toLowerCase();
  const eng = String(vehicle.engineName || '').toLowerCase();

  const isEv = vType === 'ev' || fuel.includes('elektrik');
  const isDiesel = fuel === 'motorin';
  const isHybrid = /hibrit|hybrid|e-cvt|e-tech|e-power|dm-i/i.test(eng);
  const isHeavy = vType === 'truck' || vType === 'bus';
  const isMoto = vType === 'moto';

  const spec = lookupModelDrivetrainSpec({
    brand: vehicle.brand,
    model: vehicle.model,
    yearGroup: vehicle.yearGroup,
    engineName: vehicle.engineName || vehicle.nickname,
    vehicleType: vType,
    fuel
  });

  const redlineRpm = isEv
    ? 14000
    : isHeavy
    ? 2400
    : isDiesel
    ? 4600
    : isMoto
    ? 9500
    : 6400;
  const idleRpm = isEv ? 0 : isHeavy ? 620 : isDiesel ? 780 : isMoto ? 1350 : 820;

  const userCfg = vehicle.physicsConfig && typeof vehicle.physicsConfig === 'object' ? vehicle.physicsConfig : {};
  const resolvedTransmission =
    userCfg.transmission && TRANSMISSION_PROFILES[userCfg.transmission]
      ? userCfg.transmission
      : spec.transmission;
  const resolvedRpm100 =
    Number.isFinite(Number(userCfg.rpmAt100Kmh)) && Number(userCfg.rpmAt100Kmh) >= 900
      ? Math.round(Number(userCfg.rpmAt100Kmh))
      : spec.rpmAt100Kmh;

  return {
    transmission: resolvedTransmission,
    rpmAt100Kmh: resolvedRpm100,
    shiftStyle: 'normal',
    startStopEnabled: isHybrid || isEv || /mhev|e-tsi|etsi|202[0-6]/i.test(`${vehicle.yearGroup || ''} ${eng}`),
    physicsEnabled: true,
    slopeEnabled: true,
    idleRpm,
    redlineRpm,
    ...userCfg,
    transmission: resolvedTransmission,
    rpmAt100Kmh: resolvedRpm100
  };
}

// Sürekli BSFC (Özgül Yakıt Tüketimi) Devir Çarpanı:
// 100 km/s'de 2.000 d/d vs 3.000 d/d farkını gerçek motor mekaniğiyle hesaplar!
function computeRpmFuelMultiplier(rpm, { isDiesel, isHeavy, isMoto, isEv }) {
  if (isEv) return { rpmZone: rpm <= 6500 ? 'eco' : rpm <= 8500 ? 'optimal' : 'high', rpmFuelFactor: 1.0 };

  if (isHeavy) {
    if (rpm <= 1350) return { rpmZone: 'eco', rpmFuelFactor: 0.96 };
    if (rpm <= 1550) return { rpmZone: 'optimal', rpmFuelFactor: 1.0 };
    if (rpm <= 1850) return { rpmZone: 'high', rpmFuelFactor: Number((1.0 + ((rpm - 1550) / 300) * 0.14).toFixed(3)) };
    return { rpmZone: 'redline', rpmFuelFactor: 1.24 };
  }

  if (isMoto) {
    if (rpm <= 5200) return { rpmZone: 'eco', rpmFuelFactor: 0.96 };
    if (rpm <= 6800) return { rpmZone: 'optimal', rpmFuelFactor: 1.0 };
    if (rpm <= 8200) return { rpmZone: 'high', rpmFuelFactor: 1.12 };
    return { rpmZone: 'redline', rpmFuelFactor: 1.24 };
  }

  // Binek Dizel (verimli tork bandı: 1.650–2.150 d/d) vs Benzin/LPG (1.850–2.450 d/d)
  const sweetLow = isDiesel ? 1600 : 1800;
  const sweetHigh = isDiesel ? 2150 : 2450;
  const highStart = isDiesel ? 2600 : 3000;
  const redStart = isDiesel ? 3400 : 4200;

  if (rpm < sweetLow) {
    // Çok düşük devirde zorlanma (lugging) hafif verim kaybı yapar
    const under = (sweetLow - rpm) / 800;
    return { rpmZone: 'eco', rpmFuelFactor: Number((0.97 + Math.min(0.06, under * 0.05)).toFixed(3)) };
  }
  if (rpm <= sweetHigh) {
    return { rpmZone: 'eco', rpmFuelFactor: 0.96 };
  }
  if (rpm <= highStart) {
    const t = (rpm - sweetHigh) / Math.max(1, highStart - sweetHigh);
    return { rpmZone: 'optimal', rpmFuelFactor: Number((0.98 + t * 0.08).toFixed(3)) };
  }
  if (rpm <= redStart) {
    const t = (rpm - highStart) / Math.max(1, redStart - highStart);
    return { rpmZone: 'high', rpmFuelFactor: Number((1.06 + t * 0.19).toFixed(3)) };
  }
  return { rpmZone: 'redline', rpmFuelFactor: 1.28 };
}

export function estimateGearAndRpm(speedKmh, vehicle = {}, gradePct = 0, accelMs2 = 0) {
  const cfg = inferDefaultPhysicsConfig(vehicle);
  const prof = TRANSMISSION_PROFILES[cfg.transmission] || TRANSMISSION_PROFILES.manual_6;
  const style = SHIFT_STYLES[cfg.shiftStyle] || SHIFT_STYLES.normal;
  const v = Math.max(0, Number(speedKmh) || 0);
  const isDiesel = vehicle.fuel === 'motorin';
  const isHeavy = vehicle.vehicleType === 'truck' || vehicle.vehicleType === 'bus';
  const isMoto = vehicle.vehicleType === 'moto';
  const isEv = prof.isEv || vehicle.fuel?.includes('elektrik') || vehicle.vehicleType === 'ev';

  if (isEv) {
    const rpmAt100 = cfg.rpmAt100Kmh || 6800;
    const evRpm = Math.round((v / 100) * rpmAt100);
    return {
      gearLabel: v < 1 ? 'P/N' : 'D',
      gearNum: v < 1 ? 0 : 1,
      rpm: evRpm,
      redlineRpm: cfg.redlineRpm,
      rpmZone: v < 1 ? 'idle' : v <= 95 ? 'eco' : v <= 125 ? 'optimal' : 'high',
      rpmFuelFactor: 1.0
    };
  }

  if (v < 2.5) {
    return {
      gearLabel: 'N',
      gearNum: 0,
      rpm: cfg.startStopEnabled ? 0 : cfg.idleRpm,
      redlineRpm: cfg.redlineRpm,
      rpmZone: 'idle',
      rpmFuelFactor: 1.0
    };
  }

  if (prof.isCvt) {
    const loadBoost = Math.max(0, gradePct) * 140 + Math.max(0, accelMs2) * 420;
    const rpmAt100 = cfg.rpmAt100Kmh || (isMoto ? 6800 : 2100);
    const baseAtZero = isMoto ? 3000 : cfg.idleRpm + 250;
    const slopePerKmh = Math.max(8, (rpmAt100 - baseAtZero) / 100);
    const baseRpm = baseAtZero + v * slopePerKmh + loadBoost;
    const rpm = Math.round(Math.min(cfg.redlineRpm * 0.92, Math.max(cfg.idleRpm, baseRpm)));
    const { rpmZone, rpmFuelFactor } = computeRpmFuelMultiplier(rpm, { isDiesel, isHeavy, isMoto, isEv: false });
    return {
      gearLabel: 'CVT',
      gearNum: 1,
      rpm,
      redlineRpm: cfg.redlineRpm,
      rpmZone,
      rpmFuelFactor
    };
  }

  // Yokuş yukarı veya sert ivmelenmede vites düşürme / geç büyütme davranışı
  const loadShiftScale =
    style.shiftSpeedScale *
    (gradePct >= 4 ? 1.16 : gradePct >= 2 ? 1.07 : 1.0) *
    (accelMs2 >= 1.1 ? 1.15 : 1.0);

  let gear = 1;
  for (let g = 1; g < prof.gears; g++) {
    if (v >= prof.shiftUpNormal[g] * loadShiftScale) {
      gear = g + 1;
    } else {
      break;
    }
  }

  const ratio = prof.ratios[gear] || 1.0;
  const topGearRatio = prof.ratios[prof.gears] || 0.74;
  // 100 km/s'de son viteste TAM OLARAK cfg.rpmAt100Kmh verecek son dişli kalibrasyonu!
  const calibratedFinalDriveK = (cfg.rpmAt100Kmh || 2400) / (100 * topGearRatio);
  const rawRpm = v * ratio * calibratedFinalDriveK + Math.max(0, accelMs2) * 180;
  const rpm = Math.round(
    Math.min(cfg.redlineRpm * 0.96, Math.max(cfg.idleRpm + 180, rawRpm))
  );

  const { rpmZone, rpmFuelFactor } = computeRpmFuelMultiplier(rpm, { isDiesel, isHeavy, isMoto, isEv: false });

  return {
    gearLabel: `${gear}.V`,
    gearNum: gear,
    rpm,
    redlineRpm: cfg.redlineRpm,
    rpmZone,
    rpmFuelFactor
  };
}

export function getGearSpeedBands(vehicle = {}) {
  const cfg = inferDefaultPhysicsConfig(vehicle);
  const prof = TRANSMISSION_PROFILES[cfg.transmission] || TRANSMISSION_PROFILES.manual_6;
  const style = SHIFT_STYLES[cfg.shiftStyle] || SHIFT_STYLES.normal;
  const isDiesel = vehicle.fuel === 'motorin';
  const unit = vehicle.fuel?.includes('elektrik') || vehicle.vehicleType === 'ev' ? 'kWh' : 'L';

  if (prof.isEv) {
    const sample = computeLivePhysicsConsumption({ speedKmh: 90, vehicle, fuelPrice: 12 });
    return [
      {
        gear: 'D (EV)',
        minKmh: 0,
        maxKmh: 180,
        rpmRange: `100 km/s ≈ ${(cfg.rpmAt100Kmh || 6800).toLocaleString('tr-TR')} d/d`,
        estCons: `${sample.instantUnitsPer100} ${unit}/100`,
        note: 'Tek vites elektrik motoru · İnişte rejenerasyon'
      }
    ];
  }
  if (prof.isCvt) {
    const sample = computeLivePhysicsConsumption({ speedKmh: 100, vehicle, fuelPrice: 80 });
    return [
      {
        gear: 'D (CVT)',
        minKmh: 0,
        maxKmh: 185,
        rpmRange: `100 km/s ≈ ${(cfg.rpmAt100Kmh || 2100).toLocaleString('tr-TR')} d/d`,
        estCons: `${sample.instantUnitsPer100} ${unit}/100`,
        note: isDiesel ? 'Kademesiz dizel/CVT oranı' : 'Kademesiz oran · Şehir içinde en verimli devir bandı'
      }
    ];
  }

  const bands = [];
  const scale = style.shiftSpeedScale;
  const topGearRatio = prof.ratios[prof.gears] || 0.74;
  const calibratedFinalDriveK = (cfg.rpmAt100Kmh || 2400) / (100 * topGearRatio);

  for (let g = 1; g <= prof.gears; g++) {
    const prevCut = g === 1 ? 0 : Math.round(prof.shiftUpNormal[g - 1] * scale * 0.85);
    const nextCut =
      g === prof.gears
        ? prof.maxSpeeds[g]
        : Math.round(prof.shiftUpNormal[g] * scale);
    const ratio = prof.ratios[g] || 1.0;
    const minSpeedForRpm = g === 1 ? 10 : Math.max(12, prevCut);
    const refCruiseSpeed = g === prof.gears ? Math.min(120, Math.max(100, prevCut + 20)) : Math.round((prevCut + nextCut) / 2);
    const rpmLow = Math.max(cfg.idleRpm + 200, Math.round(minSpeedForRpm * ratio * calibratedFinalDriveK));
    const rpmHigh = Math.min(
      cfg.redlineRpm,
      Math.round((g === prof.gears ? 130 : nextCut) * ratio * calibratedFinalDriveK)
    );
    const consSample = computeLivePhysicsConsumption({
      speedKmh: Math.max(12, refCruiseSpeed),
      vehicle,
      fuelPrice: 80
    });

    bands.push({
      gear: `${g}. Vites`,
      minKmh: prevCut,
      maxKmh: nextCut,
      rpmRange: `${rpmLow.toLocaleString('tr-TR')} – ${rpmHigh.toLocaleString('tr-TR')} d/d`,
      estCons: `${consSample.instantUnitsPer100} ${unit}/100`,
      note:
        g === 1
          ? 'Kalkış & dur-kalk'
          : g === prof.gears
          ? `100 km/s = ${(cfg.rpmAt100Kmh || 2400).toLocaleString('tr-TR')} d/d`
          : g === 2
          ? 'Mahalle & yoğun trafik'
          : 'Şehir içi / akıcı sürüş'
    });
  }
  return bands;
}

export function buildSpeedGearRpmFuelTable(vehicle = {}, fuelPrice = 80) {
  const isHeavy = vehicle.vehicleType === 'truck' || vehicle.vehicleType === 'bus';
  const isMoto = vehicle.vehicleType === 'moto';
  const unit = vehicle.fuel?.includes('elektrik') || vehicle.vehicleType === 'ev' ? 'kWh' : 'L';
  const speeds = isHeavy ? [40, 60, 75, 85, 90] : isMoto ? [40, 60, 80, 100, 120] : [50, 70, 90, 100, 120, 130];

  return speeds.map((speedKmh) => {
    const r = computeLivePhysicsConsumption({
      speedKmh,
      accelMs2: 0,
      gradePct: 0,
      stopAndGoIntensity: speedKmh <= 45 ? 0.15 : 0,
      vehicle,
      fuelPrice
    });
    return {
      speedKmh,
      gearLabel: r.gearLabel,
      rpm: r.rpm,
      rpmZone: r.rpmZone,
      unitsPer100: r.instantUnitsPer100,
      costPerKm: Number(r.instantCostPerKm.toFixed(2)),
      rpmFuelFactor: r.rpmFuelFactor,
      unit
    };
  });
}

export function computeLivePhysicsConsumption({
  speedKmh = 0,
  accelMs2 = 0,
  gradePct = 0,
  stopAndGoIntensity = 0, // 0..1
  vehicle = {},
  fuelPrice = 78.4,
  baseCityCons = null,
  baseHighwayCons = null
}) {
  const cfg = inferDefaultPhysicsConfig(vehicle);
  const style = SHIFT_STYLES[cfg.shiftStyle] || SHIFT_STYLES.normal;
  const v = Math.max(0, Number(speedKmh) || 0);
  const fuel = String(vehicle.fuel || 'benzin');
  const isEv = fuel.includes('elektrik') || vehicle.vehicleType === 'ev';
  const isHybrid = /hibrit|hybrid|e-cvt|e-tech|e-power|dm-i/i.test(String(vehicle.engineName || ''));
  const isHeavy = vehicle.vehicleType === 'truck' || vehicle.vehicleType === 'bus';
  const isMoto = vehicle.vehicleType === 'moto';
  const isVan = vehicle.vehicleType === 'van';

  const cityCons = Math.max(1, Number(baseCityCons ?? vehicle.cityCons) || 6.8);
  const hwyCons = Math.max(1, Number(baseHighwayCons ?? vehicle.highwayCons) || 5.0);
  const cargoTons = Math.max(0, Number(vehicle.cargoTons) || 0);
  const extraPerTon = Number(vehicle.extraLPerTon) || (isHeavy ? 0.45 : 0.65);

  const gearInfo = estimateGearAndRpm(v, vehicle, gradePct, accelMs2);

  // 1. Rölanti tüketimi (dururken motor çalışıyorsa saatlik yakıt / klima kWh)
  let idleUnitsPerHour = isEv
    ? 0.9
    : isHeavy
    ? 2.1
    : isMoto
    ? 0.25
    : fuel === 'motorin'
    ? 0.58
    : fuel === 'lpg'
    ? 0.88
    : 0.74;
  if (!isEv && (cfg.startStopEnabled || isHybrid)) {
    idleUnitsPerHour *= 0.3; // Start-Stop / Hibrit dururken motoru kapatır
  }
  const idleCostPerSec = (idleUnitsPerHour / 3600) * (Number(fuelPrice) || 0);

  if (v < 2.5) {
    return {
      isIdle: true,
      isEv,
      idleUnitsPerHour: Number(idleUnitsPerHour.toFixed(2)),
      idleCostPerSec,
      instantUnitsPer100: 0,
      instantCostPerKm: 0,
      aeroMultiplier: 1,
      gradeMultiplier: 1,
      stopGoMultiplier: 1,
      totalMultiplier: 1,
      activeTag: cfg.startStopEnabled && !isEv ? 'Start-Stop' : 'Rölanti',
      gradePct: Number((gradePct || 0).toFixed(1)),
      ...gearInfo
    };
  }

  // 2. Temel tüketim harmanı (hız 0–55 şehir içi, 55–85 geçiş, 85+ şehir dışı baz)
  const blend = Math.max(0, Math.min(1, (v - 45) / 40));
  const baseWithCargo = cityCons * (1 - blend) + hwyCons * blend + cargoTons * extraPerTon;

  if (!cfg.physicsEnabled) {
    const instantCostPerKm = (baseWithCargo / 100) * fuelPrice;
    return {
      isIdle: false,
      isEv,
      idleUnitsPerHour: Number(idleUnitsPerHour.toFixed(2)),
      idleCostPerSec: 0,
      instantUnitsPer100: Number(baseWithCargo.toFixed(2)),
      instantCostPerKm,
      aeroMultiplier: 1,
      gradeMultiplier: 1,
      stopGoMultiplier: 1,
      totalMultiplier: 1,
      activeTag: v <= 60 ? 'Şehir İçi' : 'Şehir Dışı',
      gradePct: Number((gradePct || 0).toFixed(1)),
      ...gearInfo
    };
  }

  // 3. Yüksek Hız Aerodinamik Direnci (F_d ~ v^2)
  const optimalCruiseKmh = isHeavy ? 76 : isVan ? 80 : isMoto ? 72 : 86;
  const dragCoeff = isHeavy ? 0.56 : isVan ? 0.44 : isMoto ? 0.42 : isEv ? 0.38 : 0.34;
  let aeroMultiplier = 1.0;
  if (v > optimalCruiseKmh) {
    const excess = (v - optimalCruiseKmh) / 45;
    aeroMultiplier = 1 + dragCoeff * excess * excess;
  }

  // 4. Dur-Kalk (Stop-and-Go) & Hızlanma Atalet Cezası
  const clampedAccel = Math.max(0, Math.min(3.5, Number(accelMs2) || 0));
  const lowSpeedCongestion = v <= 18 ? 0.24 : v <= 30 ? 0.12 : 0;
  const stopGoPenalty = Math.min(0.42, lowSpeedCongestion + Math.max(0, Math.min(1, stopAndGoIntensity)) * 0.22 + clampedAccel * 0.11);
  const stopGoMultiplier = isEv || isHybrid ? 1 + stopGoPenalty * 0.45 : 1 + stopGoPenalty;

  // 5. Yokuş Yukarı / Yokuş Aşağı (Eğim % — potansiyel enerji & cut-off/rejenerasyon)
  const gPct = cfg.slopeEnabled ? Math.max(-12, Math.min(14, Number(gradePct) || 0)) : 0;
  const massFactor = 1 + (cargoTons / Math.max(1, Number(vehicle.maxPayloadTons) || 2)) * (isHeavy ? 0.48 : 0.22);
  let gradeMultiplier = 1.0;
  if (gPct > 0.4) {
    gradeMultiplier = Math.min(2.45, 1 + gPct * 0.088 * massFactor);
  } else if (gPct < -0.7) {
    if (isEv || isHybrid) {
      gradeMultiplier = Math.max(0.05, 1 + gPct * 0.14);
    } else {
      gradeMultiplier = Math.max(0.18, 1 + gPct * 0.135);
    }
  }

  const totalMultiplier = aeroMultiplier * stopGoMultiplier * gradeMultiplier * gearInfo.rpmFuelFactor * style.fuelMultiplier;
  const instantUnitsPer100 = Math.max(0.4, baseWithCargo * totalMultiplier);
  const instantCostPerKm = (instantUnitsPer100 / 100) * (Number(fuelPrice) || 0);

  let activeTag = 'Ekonomik';
  if (gPct >= 2.2) activeTag = `Yokuş +%${gPct.toFixed(1)}`;
  else if (gPct <= -2.0) activeTag = isEv || isHybrid ? `İniş Rej. %${gPct.toFixed(1)}` : `İniş Cut-Off`;
  else if (stopAndGoIntensity >= 0.45 || v <= 20) activeTag = 'Dur-Kalk';
  else if (v >= 122) activeTag = 'Yüksek Hız';
  else if (gearInfo.rpmZone === 'high' || gearInfo.rpmZone === 'redline') activeTag = 'Yüksek Devir';

  return {
    isIdle: false,
    isEv,
    idleUnitsPerHour: Number(idleUnitsPerHour.toFixed(2)),
    idleCostPerSec: 0,
    instantUnitsPer100: Number(instantUnitsPer100.toFixed(2)),
    instantCostPerKm,
    aeroMultiplier: Number(aeroMultiplier.toFixed(2)),
    gradeMultiplier: Number(gradeMultiplier.toFixed(2)),
    stopGoMultiplier: Number(stopGoMultiplier.toFixed(2)),
    totalMultiplier: Number(totalMultiplier.toFixed(2)),
    activeTag,
    gradePct: Number(gPct.toFixed(1)),
    ...gearInfo
  };
}

// ============================================================================
// OPEN-METEO CANLI ROTA YÜKSEKLİK & EĞİM PROFİLİ (ÜCRETSİZ, API ANAHTARSIZ)
// ============================================================================
const ELEVATION_CACHE = new Map();

function haversineKmFast(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchRouteElevationProfile(polyline = [], totalDistanceKm = 0) {
  if (!Array.isArray(polyline) || polyline.length < 2) return null;
  const first = polyline[0];
  const last = polyline[polyline.length - 1];
  const key = `${first[0].toFixed(3)},${first[1].toFixed(3)}->${last[0].toFixed(3)},${last[1].toFixed(3)}_${Math.round(totalDistanceKm)}`;
  if (ELEVATION_CACHE.has(key)) return ELEVATION_CACHE.get(key);

  const sampleCount = Math.min(22, Math.max(6, Math.round(totalDistanceKm / 3) + 4));
  const samples = [];
  let cumKm = 0;
  const cumArr = [0];
  for (let i = 1; i < polyline.length; i++) {
    cumKm += haversineKmFast(polyline[i - 1][0], polyline[i - 1][1], polyline[i][0], polyline[i][1]);
    cumArr.push(cumKm);
  }
  const actualTotal = Math.max(0.2, cumKm);

  for (let s = 0; s < sampleCount; s++) {
    const idx = Math.min(polyline.length - 1, Math.round((s / (sampleCount - 1)) * (polyline.length - 1)));
    samples.push({
      lat: Number(polyline[idx][0].toFixed(5)),
      lng: Number(polyline[idx][1].toFixed(5)),
      km: Number(((cumArr[idx] / actualTotal) * (totalDistanceKm || actualTotal)).toFixed(2))
    });
  }

  try {
    const lats = samples.map((p) => p.lat).join(',');
    const lngs = samples.map((p) => p.lng).join(',');
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`, {
      signal: ctrl.signal
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const json = await res.json();
    const elevations = Array.isArray(json?.elevation) ? json.elevation : null;
    if (!elevations || elevations.length !== samples.length) return null;

    let totalAscentM = 0;
    let totalDescentM = 0;
    const segments = [];
    for (let i = 1; i < samples.length; i++) {
      const dElevM = (Number(elevations[i]) || 0) - (Number(elevations[i - 1]) || 0);
      const dDistM = Math.max(80, (samples[i].km - samples[i - 1].km) * 1000);
      const gradePct = Math.max(-12, Math.min(14, (dElevM / dDistM) * 100));
      if (dElevM > 3) totalAscentM += dElevM;
      else if (dElevM < -3) totalDescentM += Math.abs(dElevM);
      segments.push({
        startKm: samples[i - 1].km,
        endKm: samples[i].km,
        elevStartM: Math.round(elevations[i - 1]),
        elevEndM: Math.round(elevations[i]),
        gradePct: Number(gradePct.toFixed(1))
      });
    }

    const result = {
      totalAscentM: Math.round(totalAscentM),
      totalDescentM: Math.round(totalDescentM),
      maxGradePct: Number(Math.max(0, ...segments.map((s) => s.gradePct)).toFixed(1)),
      minGradePct: Number(Math.min(0, ...segments.map((s) => s.gradePct)).toFixed(1)),
      segments
    };
    ELEVATION_CACHE.set(key, result);
    return result;
  } catch {
    return null;
  }
}

export function sampleGradeAtKm(elevationProfile, km) {
  if (!elevationProfile?.segments?.length) return 0;
  const k = Math.max(0, Number(km) || 0);
  const seg =
    elevationProfile.segments.find((s) => k >= s.startKm && k <= s.endKm) ||
    elevationProfile.segments[elevationProfile.segments.length - 1];
  return seg ? Number(seg.gradePct) || 0 : 0;
}
