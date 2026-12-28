// ============================================================================
// YOL PARASI — CANLI FİYAT ÇEKME SERVİSİ (AKARYAKIT, EV ŞARJ, KGM, İSPARK, TOPLU TAŞIMA)
// ============================================================================

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 dakika akıllı önbellek
const cache = new Map();

function getCached(key, force = false) {
  if (force) return null;
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  cache.set(key, { ts: Date.now(), data });
  return data;
}

async function fetchHtml(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function parseTrNumber(raw) {
  if (raw == null) return null;
  const cleaned = String(raw)
    .replace(/₺|TL|&#8378;/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned || cleaned === '-') return null;
  // Format examples: "1.170,00" or "76,00" or "1.480" or "59.00"
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  } else if (/^\d+\.\d{3}$/.test(cleaned)) {
    normalized = cleaned.replace('.', '');
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#8378;/gi, '₺')
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTableRows(html) {
  return [...html.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((m) => {
    const cells = [...m[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) =>
      stripTags(c[1])
    );
    return { text: stripTags(m[0]), cells };
  });
}

export function cityToDovizSlug(cityName) {
  const raw = String(cityName || 'İstanbul').trim();
  if (raw === 'İstanbul' || raw.toLowerCase() === 'istanbul') return 'istanbul-avrupa';
  const map = {
    ç: 'c',
    Ç: 'c',
    ğ: 'g',
    Ğ: 'g',
    ı: 'i',
    I: 'i',
    İ: 'i',
    ö: 'o',
    Ö: 'o',
    ş: 's',
    Ş: 's',
    ü: 'u',
    Ü: 'u'
  };
  return raw
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// ============================================================================
// 1. DOĞRULANMIŞ 28 ARALIK 2026 YEDEK TARİFELERİ (FALLBACK)
// ============================================================================
export const FALLBACK_FUEL_PRICES = {
  benzin: 78.4,
  motorin: 90.2,
  lpg: 46.5,
  elektrik_ac: 10.25,
  elektrik_dc: 12.78
};

export const FALLBACK_PROVINCE_FUEL = {
  İstanbul: { benzin: 77.31, motorin: 89.2, lpg: 46.5 },
  Bursa: { benzin: 78.4, motorin: 90.2, lpg: 46.29 },
  Ankara: { benzin: 78.34, motorin: 90.28, lpg: 46.6 },
  İzmir: { benzin: 78.61, motorin: 90.51, lpg: 46.55 },
  Kocaeli: { benzin: 77.65, motorin: 89.55, lpg: 46.35 },
  Antalya: { benzin: 79.15, motorin: 91.1, lpg: 46.95 },
  Eskişehir: { benzin: 78.45, motorin: 90.35, lpg: 46.4 },
  Adana: { benzin: 79.05, motorin: 90.95, lpg: 46.85 },
  Çanakkale: { benzin: 78.95, motorin: 90.85, lpg: 46.45 },
  Trabzon: { benzin: 79.2, motorin: 91.15, lpg: 47.4 }
};

export const FALLBACK_EV_OPERATORS = [
  { operator: 'ZES', ac: 10.99, dc: 12.99, dcHigh: 16.49, note: 'DC-1: 12,99 ₺ · DC-2: 16,49 ₺' },
  { operator: 'Trugo', ac: 9.95, dc: 13.49, dcHigh: 14.98, note: 'Togg ağı · DC 12,00–14,98 ₺' },
  { operator: 'Eşarj', ac: 9.9, dc: 12.4, dcHigh: 14.9, note: 'DC istasyona göre 9,90–14,90 ₺' },
  { operator: 'Voltrun', ac: 10.9, dc: 13.9, dcHigh: 13.9, note: 'Sabit AC/DC tarife' },
  { operator: 'TÜVTÜRK', ac: 9.9, dc: 13.7, dcHigh: 13.7, note: 'Muayene istasyonu soketleri' },
  { operator: 'Tesla Supercharger', ac: null, dc: 13.0, dcHigh: 13.0, note: 'Üyelikle 10,40 ₺/kWh' }
];

export const FALLBACK_TOLLS = [
  {
    id: 'osmangazi',
    name: 'Osmangazi Köprüsü',
    lat: 40.7541,
    lng: 29.5152,
    radiusKm: 4.5,
    prices: { 1: 1170, 2: 1870, 3: 2225, 4: 2950, 5: 3720, 6: 820 }
  },
  {
    id: 'o5_gebze_bursa',
    name: 'O-5 Gebze–Orhangazi–Bursa Otoyolu',
    lat: 40.4215,
    lng: 29.2618,
    radiusKm: 18,
    prices: { 1: 370, 2: 595, 3: 705, 4: 940, 5: 1185, 6: 260 }
  },
  {
    id: 'o5_bursa_izmir',
    name: 'O-5 Bursa–Balıkesir–İzmir Otoyolu',
    lat: 39.2542,
    lng: 27.6815,
    radiusKm: 45,
    prices: { 1: 925, 2: 1480, 3: 1760, 4: 2350, 5: 2960, 6: 650 }
  },
  {
    id: 'bosphorus_15_temmuz',
    name: '15 Temmuz Şehitler / FSM Köprüsü',
    lat: 41.0451,
    lng: 29.0341,
    radiusKm: 4.8,
    prices: { 1: 59, 2: 75, 3: 168, 4: 333, 5: 440, 6: 25 }
  },
  {
    id: 'avrasya_tuneli',
    name: 'Avrasya Tüneli (Gündüz Tarifesi)',
    lat: 41.0012,
    lng: 28.9975,
    radiusKm: 2.8,
    prices: { 1: 330, 2: 495, 3: 495, 4: 495, 5: 495, 6: 257 }
  },
  {
    id: 'yss_kuzey_marmara',
    name: 'Yavuz Sultan Selim Köprüsü & KMO',
    lat: 41.2028,
    lng: 29.1119,
    radiusKm: 8.5,
    prices: { 1: 600, 2: 920, 3: 1150, 4: 1490, 5: 1880, 6: 420 }
  },
  {
    id: 'canakkale_1915',
    name: '1915 Çanakkale Köprüsü & Malkara Otoyolu',
    lat: 40.3401,
    lng: 26.6372,
    radiusKm: 12,
    prices: { 1: 1480, 2: 1960, 3: 3225, 4: 3520, 5: 5560, 6: 370 }
  },
  {
    id: 'o4_anadolu',
    name: 'O-4 Anadolu Otoyolu (Çamlıca–Akıncı)',
    lat: 40.7351,
    lng: 31.6085,
    radiusKm: 55,
    prices: { 1: 338, 2: 435, 3: 640, 4: 845, 5: 1060, 6: 170 }
  },
  {
    id: 'o21_ankara_nigde',
    name: 'O-21 Ankara–Niğde Otoyolu',
    lat: 38.7512,
    lng: 33.6214,
    radiusKm: 55,
    prices: { 1: 925, 2: 1180, 3: 1740, 4: 2290, 5: 2890, 6: 465 }
  }
];

export const FALLBACK_PARKING_ZONES = [
  {
    id: 'ispark_historic',
    name: 'İstanbul İSPARK — Yol Üstü / Tarihi Yarımada & Merkez',
    rates: [170, 220, 300, 400, 500]
  },
  {
    id: 'ispark_1',
    name: 'İstanbul İSPARK — 1. Bölge Açık Otopark (Beşiktaş / Şişli / Kadıköy)',
    rates: [140, 180, 230, 340, 450]
  },
  {
    id: 'ispark_2',
    name: 'İstanbul İSPARK — Kapalı / 2. Bölge Otopark',
    rates: [110, 140, 170, 270, 370]
  },
  {
    id: 'ispark_pr',
    name: 'İstanbul İSPARK P+R (Metro Aktarma Otoparkı)',
    rates: [110, 110, 110, 110, 110]
  },
  {
    id: 'bursa_local',
    name: 'Bursa BURULAŞ / BURPARK / Nilüfer Otopark',
    rates: [65, 95, 130, 175, 230]
  },
  {
    id: 'ankara_izmir',
    name: 'Ankara / İzmir Merkezi Belediye & AVM Otopark',
    rates: [85, 120, 165, 215, 280]
  },
  {
    id: 'antalya_local',
    name: 'Antalya ANTPARK / Muratpaşa & Konyaaltı Otopark',
    rates: [80, 110, 150, 200, 260]
  },
  {
    id: 'free_park',
    name: 'Ücretsiz Sokak / Misafir Otoparkı (0 ₺)',
    rates: [0, 0, 0, 0, 0]
  }
];

export const FALLBACK_CITY_TRANSIT = {
  İstanbul: {
    agency: 'İETT / Metro İstanbul (İstanbulkart)',
    singleTicket: 46.2,
    discountedTicket: 22.55,
    sourceUrl: 'https://metroflow.ist/istanbulkart/',
    live: false
  },
  Ankara: {
    agency: 'EGO Genel Müdürlüğü (BaşkentKart)',
    singleTicket: 40.0,
    discountedTicket: 20.0,
    sourceUrl: 'https://www.ego.gov.tr/sayfa/2098/tasima-ucretleri',
    live: false
  },
  İzmir: {
    agency: 'ESHOT / İzmir Metro (İzmirim Kart)',
    singleTicket: 40.0,
    discountedTicket: 17.5,
    sourceUrl: 'https://www.izmirimkart.com.tr/tarife-ve-ucretlendirme',
    live: false
  },
  Bursa: {
    agency: 'BURULAŞ (BursaRay / Otobüs)',
    singleTicket: 50.0,
    discountedTicket: 12.5,
    tramTicket: 40.75,
    shortBusTicket: 47.0,
    longBusTicket: 65.75,
    sourceUrl: 'https://www.burulas.com.tr/bilgi-merkezi/fiyat-tarifeleri',
    live: false
  },
  Antalya: {
    agency: 'Antalya Büyükşehir (AntalyaKart / AntRay)',
    singleTicket: 42.0,
    discountedTicket: 20.0,
    sourceUrl: 'https://www.antalyakart.com.tr/',
    live: false
  }
};

// ============================================================================
// 2. CANLI AKARYAKIT ÇEKİCİ (DOVIZ.COM — 81 İL DESTEKLİ)
// ============================================================================
export async function fetchLiveFuelForCity(cityName = 'Bursa', force = false) {
  const slug = cityToDovizSlug(cityName);
  const cacheKey = `fuel:${slug}`;
  const cached = getCached(cacheKey, force);
  if (cached) return { ...cached, fromCache: true };

  const url = `https://www.doviz.com/akaryakit-fiyatlari/${slug}`;
  const fetchedAt = new Date().toISOString();

  try {
    const html = await fetchHtml(url, 8000);
    const rows = extractTableRows(html);

    const brands = [];
    const seen = new Set();

    for (const row of rows) {
      if (row.cells.length < 4) continue;
      const brand = row.cells[0];
      if (!brand || /firma|dağıtıcı|marka|ilçe/i.test(brand)) continue;
      if (seen.has(brand)) continue;

      const benzin = parseTrNumber(row.cells[1]);
      const motorin = parseTrNumber(row.cells[2]);
      const lpg = parseTrNumber(row.cells[3]);
      const dateStr = row.cells[4] || '';

      // Gerçekçi Türkiye 2026 fiyat aralığı doğrulaması
      const validBenzin = benzin && benzin > 30 && benzin < 250 ? benzin : null;
      const validMotorin = motorin && motorin > 30 && motorin < 250 ? motorin : null;
      const validLpg = lpg && lpg > 15 && lpg < 180 ? lpg : null;

      if (validBenzin || validMotorin || validLpg) {
        seen.add(brand);
        brands.push({
          brand,
          benzin: validBenzin,
          motorin: validMotorin,
          lpg: validLpg,
          date: dateStr
        });
      }
      if (brands.length >= 10) break;
    }

    if (brands.length === 0) {
      throw new Error('Akaryakıt tablosu ayrıştırılamadı');
    }

    const avg = (arr, fallback) => {
      const vals = arr.filter((v) => typeof v === 'number' && Number.isFinite(v));
      if (vals.length === 0) return fallback;
      return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2));
    };

    const fb = FALLBACK_PROVINCE_FUEL[cityName] || FALLBACK_FUEL_PRICES;
    const prices = {
      benzin: avg(
        brands.map((b) => b.benzin),
        fb.benzin
      ),
      motorin: avg(
        brands.map((b) => b.motorin),
        fb.motorin
      ),
      lpg: avg(
        brands.map((b) => b.lpg),
        fb.lpg
      )
    };

    const liveDate = brands.find((b) => b.date)?.date || new Date().toLocaleDateString('tr-TR');

    return setCached(cacheKey, {
      city: cityName,
      slug,
      prices,
      brands,
      live: true,
      fromCache: false,
      liveDate,
      fetchedAt,
      sourceName: 'Döviz.com / EPDK Canlı Pompa Tarifesi',
      sourceUrl: url
    });
  } catch (err) {
    const fb = FALLBACK_PROVINCE_FUEL[cityName] || FALLBACK_FUEL_PRICES;
    return {
      city: cityName,
      slug,
      prices: { benzin: fb.benzin, motorin: fb.motorin, lpg: fb.lpg },
      brands: [
        {
          brand: 'İl Ortalaması (Yedek Tarife)',
          benzin: fb.benzin,
          motorin: fb.motorin,
          lpg: fb.lpg,
          date: '12.12.2026'
        }
      ],
      live: false,
      fromCache: false,
      liveDate: '12.12.2026',
      fetchedAt,
      error: err.message,
      sourceName: 'Yedek Tarife (12 Ara 2026)',
      sourceUrl: url
    };
  }
}

// ============================================================================
// 3. CANLI ELEKTRİKLİ ARAÇ ŞARJ TARİFESİ (ELEKTRİKLİ TÜRKİYE)
// ============================================================================
export async function fetchLiveEvCharging(force = false) {
  const cacheKey = 'ev:charging';
  const cached = getCached(cacheKey, force);
  if (cached) return { ...cached, fromCache: true };

  const url = 'https://elektrikliturkiye.com/sarj-istasyonu-fiyatlari-karsilastirma/';
  const fetchedAt = new Date().toISOString();

  try {
    const html = await fetchHtml(url, 8000);
    const rows = extractTableRows(html);

    const knownOps = ['ZES', 'Trugo', 'Eşarj', 'TÜVTÜRK', 'Voltrun', 'Astor Şarj', 'Tesla Supercharger'];
    const operators = [];
    const seen = new Set();

    for (const row of rows) {
      if (row.cells.length < 3) continue;
      const opName = knownOps.find((k) => row.cells[0].toLowerCase().includes(k.toLowerCase()));
      if (!opName || seen.has(opName)) continue;

      const acNums = [...row.cells[1].matchAll(/\d+[,\.]\d+/g)].map((m) => parseTrNumber(m[0]));
      const dcNums = [...row.cells[2].matchAll(/\d+[,\.]\d+/g)].map((m) => parseTrNumber(m[0]));

      const ac = acNums.find((n) => n && n > 3 && n < 50) ?? null;
      const dc = dcNums.find((n) => n && n > 5 && n < 60) ?? null;
      const dcHigh = dcNums.length > 1 ? dcNums[1] : dc;

      if (ac || dc) {
        seen.add(opName);
        operators.push({
          operator: opName,
          ac,
          dc,
          dcHigh,
          note: row.cells[3] || ''
        });
      }
    }

    if (operators.length === 0) throw new Error('EV şarj tablosu ayrıştırılamadı');

    const acVals = operators.map((o) => o.ac).filter((v) => typeof v === 'number');
    const dcVals = operators.map((o) => o.dc).filter((v) => typeof v === 'number');

    const elektrik_ac = acVals.length
      ? Number((acVals.reduce((a, b) => a + b, 0) / acVals.length).toFixed(2))
      : FALLBACK_FUEL_PRICES.elektrik_ac;
    const elektrik_dc = dcVals.length
      ? Number((dcVals.reduce((a, b) => a + b, 0) / dcVals.length).toFixed(2))
      : FALLBACK_FUEL_PRICES.elektrik_dc;

    return setCached(cacheKey, {
      elektrik_ac,
      elektrik_dc,
      operators,
      live: true,
      fromCache: false,
      fetchedAt,
      sourceName: 'Elektrikli Türkiye (ZES / Trugo / Eşarj / Voltrun)',
      sourceUrl: url
    });
  } catch (err) {
    return {
      elektrik_ac: FALLBACK_FUEL_PRICES.elektrik_ac,
      elektrik_dc: FALLBACK_FUEL_PRICES.elektrik_dc,
      operators: FALLBACK_EV_OPERATORS,
      live: false,
      fromCache: false,
      fetchedAt,
      error: err.message,
      sourceName: 'Yedek EV Şarj Tarifesi (Aralık 2026)',
      sourceUrl: url
    };
  }
}

// ============================================================================
// 4. CANLI KGM KÖPRÜ & OTOYOL ÜCRETLERİ (HESAPKURDU / KGM 2026)
// ============================================================================
export async function fetchLiveTolls(force = false) {
  const cacheKey = 'tolls:kgm';
  const cached = getCached(cacheKey, force);
  if (cached) return { ...cached, fromCache: true };

  const url = 'https://www.hesapkurdu.com/tasit-kredisi/h/kopru-gecis-ucretleri-hesaplama';
  const fetchedAt = new Date().toISOString();

  try {
    const html = await fetchHtml(url, 8000);
    const plain = stripTags(html);
    const rows = extractTableRows(html);

    // Clone fallback tolls and overlay live parsed values
    const tolls = FALLBACK_TOLLS.map((t) => ({ ...t, prices: { ...t.prices } }));
    const byId = Object.fromEntries(tolls.map((t) => [t.id, t]));
    let parsedCount = 0;

    // Parse Osmangazi sentence or table
    const osmMatch = plain.match(
      /Osmangazi Köprüsü otomobil geçiş ücreti\s*([\d.,]+)\s*TL,\s*hafif ticari araç geçiş ücreti\s*([\d.,]+)\s*TL\s*ve\s*motosiklet geçiş ücreti ise\s*([\d.,]+)\s*TL/i
    );
    if (osmMatch) {
      const c1 = parseTrNumber(osmMatch[1]);
      const c2 = parseTrNumber(osmMatch[2]);
      const c6 = parseTrNumber(osmMatch[3]);
      if (c1) {
        byId.osmangazi.prices[1] = Math.round(c1);
        parsedCount++;
      }
      if (c2) byId.osmangazi.prices[2] = Math.round(c2);
      if (c6) byId.osmangazi.prices[6] = Math.round(c6);
    }

    // Parse 15 Temmuz / FSM
    const fsmMatch = plain.match(
      /15 Temmuz Şehitler Köprüsü tek yön geçiş ücretleri otomobiller için\s*([\d.,]+)\s*TL,\s*hafif ticari araçlar için\s*([\d.,]+)\s*TL\s*ve\s*motosikletler için\s*([\d.,]+)\s*TL/i
    );
    if (fsmMatch) {
      const c1 = parseTrNumber(fsmMatch[1]);
      const c2 = parseTrNumber(fsmMatch[2]);
      const c6 = parseTrNumber(fsmMatch[3]);
      if (c1) {
        byId.bosphorus_15_temmuz.prices[1] = Math.round(c1);
        parsedCount++;
      }
      if (c2) byId.bosphorus_15_temmuz.prices[2] = Math.round(c2);
      if (c6) byId.bosphorus_15_temmuz.prices[6] = Math.round(c6);
    }

    // Parse Avrasya Tüneli
    const avrMatch = plain.match(
      /Avrasya Tüneli 2026 geçiş ücretleri otomobil ile kamyonetler için\s*([\d.,]+)\s*TL,\s*minibüsler için\s*([\d.,]+)\s*TL\s*ve\s*motosikletler için\s*([\d.,]+)\s*TL/i
    );
    if (avrMatch) {
      const c1 = parseTrNumber(avrMatch[1]);
      const c2 = parseTrNumber(avrMatch[2]);
      const c6 = parseTrNumber(avrMatch[3]);
      if (c1) {
        byId.avrasya_tuneli.prices[1] = Math.round(c1);
        parsedCount++;
      }
      if (c2) byId.avrasya_tuneli.prices[2] = Math.round(c2);
      if (c6) byId.avrasya_tuneli.prices[6] = Math.round(c6);
    }

    // Parse Highway Table rows (Ankara-Niğde, Malkara-Çanakkale, KMO, Anadolu Otoyolu, Gebze-İzmir)
    for (const row of rows) {
      if (row.cells.length < 3) continue;
      const road = row.cells[0].toLowerCase();
      const price = parseTrNumber(row.cells[2]);
      if (!price || price < 10) continue;

      if (road.includes('ankara - niğde') || road.includes('ankara-niğde')) {
        byId.o21_ankara_nigde.prices[1] = Math.round(price);
        parsedCount++;
      } else if (road.includes('malkara - çanakkale') || road.includes('malkara-çanakkale')) {
        byId.canakkale_1915.prices[1] = Math.round(price);
        parsedCount++;
      } else if (road.includes('kuzey çevre') || road.includes('kuzey marmara anadolu')) {
        byId.yss_kuzey_marmara.prices[1] = Math.round(price);
        parsedCount++;
      } else if (road.includes('kgm anadolu otoyolu')) {
        byId.o4_anadolu.prices[1] = Math.round(price);
        parsedCount++;
      } else if (road.includes('gebze - orhangazi - izmir') || road.includes('gebze-orhangazi-izmir')) {
        // Toplam Gebze-İzmir (Osmangazi dahil) -> Osmangazi'yi çıkarıp Gebze-Bursa & Bursa-İzmir dilimlerine yansıt
        const highwayOnly = Math.max(400, Math.round(price - byId.osmangazi.prices[1]));
        const gebzeBursa = Math.round(highwayOnly * 0.285);
        const bursaIzmir = highwayOnly - gebzeBursa;
        byId.o5_gebze_bursa.prices[1] = gebzeBursa;
        byId.o5_bursa_izmir.prices[1] = bursaIzmir;
        parsedCount++;
      }
    }

    if (parsedCount === 0) throw new Error('Köprü/otoyol tarifeleri ayrıştırılamadı');

    return setCached(cacheKey, {
      tolls,
      parsedCount,
      live: true,
      fromCache: false,
      fetchedAt,
      sourceName: 'KGM / HesapKurdu Canlı Köprü & Otoyol Tarifesi',
      sourceUrl: url
    });
  } catch (err) {
    return {
      tolls: FALLBACK_TOLLS,
      parsedCount: 0,
      live: false,
      fromCache: false,
      fetchedAt,
      error: err.message,
      sourceName: 'Yedek KGM 2026 Tarifesi',
      sourceUrl: url
    };
  }
}

// ============================================================================
// 5. CANLI OTOPARK TARİFELERİ (İSPARK / ISTPARK.APP)
// ============================================================================
export async function fetchLiveParking(force = false) {
  const cacheKey = 'parking:ispark';
  const cached = getCached(cacheKey, force);
  if (cached) return { ...cached, fromCache: true };

  const url = 'https://istpark.app/ispark-ucretleri/';
  const fetchedAt = new Date().toISOString();

  try {
    const html = await fetchHtml(url, 8000);
    const rows = extractTableRows(html);

    const zones = FALLBACK_PARKING_ZONES.map((z) => ({ ...z, rates: [...z.rates] }));
    const byId = Object.fromEntries(zones.map((z) => [z.id, z]));
    let parsedRows = 0;

    const firstNum = (cell) => {
      const m = String(cell || '').match(/₺\s*([\d.,]+)/);
      return m ? Math.round(parseTrNumber(m[1])) : null;
    };

    for (const row of rows) {
      if (row.cells.length < 5) continue;
      const type = row.cells[0].toLowerCase();
      const h1 = firstNum(row.cells[1]);
      const h2 = firstNum(row.cells[2]);
      const h4 = firstNum(row.cells[3]);
      const h24 = firstNum(row.cells[4]);
      if (!h1 || !h2 || !h4 || !h24) continue;
      const h8 = Math.round((h4 + h24) / 2);

      if (type.includes('yol üstü')) {
        byId.ispark_historic.rates = [h1, h2, h4, h8, h24];
        parsedRows++;
      } else if (type.includes('açık alan')) {
        byId.ispark_1.rates = [h1, h2, h4, h8, h24];
        parsedRows++;
      } else if (type.includes('kapalı')) {
        byId.ispark_2.rates = [h1, h2, h4, h8, h24];
        byId.ispark_pr.rates = [h1, h1, h1, h1, h1];
        parsedRows++;
      }
    }

    if (parsedRows === 0) throw new Error('İSPARK tablosu ayrıştırılamadı');

    return setCached(cacheKey, {
      zones,
      parsedRows,
      live: true,
      fromCache: false,
      fetchedAt,
      sourceName: 'İSPARK Canlı Otopark Endeksi (istpark.app)',
      sourceUrl: url
    });
  } catch (err) {
    return {
      zones: FALLBACK_PARKING_ZONES,
      parsedRows: 0,
      live: false,
      fromCache: false,
      fetchedAt,
      error: err.message,
      sourceName: 'Yedek 2026 İSPARK / Belediye Tarifesi',
      sourceUrl: url
    };
  }
}

// ============================================================================
// 6. CANLI OTOBÜS & METRO TOPLU TAŞIMA TARİFELERİ (BURULAŞ, EGO, İZMİRİM, İSTANBULKART)
// ============================================================================
async function fetchBursaTransit() {
  const url = 'https://www.burulas.com.tr/bilgi-merkezi/fiyat-tarifeleri';
  try {
    const html = await fetchHtml(url, 8000);
    const rows = extractTableRows(html);
    let singleTicket = null;
    let discountedTicket = null;
    let tramTicket = null;
    let shortBusTicket = null;
    let longBusTicket = null;

    for (const row of rows) {
      const upper = row.text.toUpperCase();
      if (upper.includes('BURSARAY') && !upper.includes('VALİDATÖR') && !upper.includes('İADE')) {
        const nums = [...row.text.matchAll(/₺\s*([\d.,]+)/g)].map((m) => parseTrNumber(m[1]));
        if (nums[0] && nums[0] >= 15 && nums[0] <= 200) {
          singleTicket = nums[0];
          discountedTicket = nums[2] || nums[1] || 12.5;
        }
      } else if (upper.includes('T1 TRAMVAY')) {
        const nums = [...row.text.matchAll(/₺\s*([\d.,]+)/g)].map((m) => parseTrNumber(m[1]));
        if (nums[0]) tramTicket = nums[0];
      } else if (upper.includes('KISA HAT')) {
        const nums = [...row.text.matchAll(/₺\s*([\d.,]+)/g)].map((m) => parseTrNumber(m[1]));
        if (nums[0]) shortBusTicket = nums[0];
      } else if (upper.includes('UZUN HAT')) {
        const nums = [...row.text.matchAll(/₺\s*([\d.,]+)/g)].map((m) => parseTrNumber(m[1]));
        if (nums[0]) longBusTicket = nums[0];
      }
    }

    if (!singleTicket) throw new Error('BursaRay satırı bulunamadı');
    return {
      agency: 'BURULAŞ (BursaRay / Otobüs / Tramvay)',
      singleTicket,
      discountedTicket: discountedTicket ?? 12.5,
      tramTicket: tramTicket ?? 40.75,
      shortBusTicket: shortBusTicket ?? 47.0,
      longBusTicket: longBusTicket ?? 65.75,
      sourceUrl: url,
      live: true
    };
  } catch (err) {
    return { ...FALLBACK_CITY_TRANSIT.Bursa, error: err.message };
  }
}

async function fetchIzmirTransit() {
  const url = 'https://www.izmirimkart.com.tr/tarife-ve-ucretlendirme';
  try {
    const html = await fetchHtml(url, 8000);
    const plain = stripTags(html);
    const m = plain.match(/İzmirim Kart Binişi\s+([\d.,]+)\s+([\d.,]+)/i);
    const singleTicket = m ? parseTrNumber(m[1]) : null;
    const discountedTicket = m ? parseTrNumber(m[2]) : null;
    if (!singleTicket || singleTicket < 10 || singleTicket > 200) {
      throw new Error('İzmirim Kart tam biniş bulunamadı');
    }
    return {
      agency: 'ESHOT / İzmir Metro (İzmirim Kart)',
      singleTicket,
      discountedTicket: discountedTicket ?? Number((singleTicket * 0.5).toFixed(2)),
      sourceUrl: url,
      live: true
    };
  } catch (err) {
    return { ...FALLBACK_CITY_TRANSIT.İzmir, error: err.message };
  }
}

async function fetchAnkaraTransit() {
  const url = 'https://www.ego.gov.tr/sayfa/2098/tasima-ucretleri';
  try {
    const html = await fetchHtml(url, 8000);
    const plain = stripTags(html);
    const m = plain.match(/BİR BİNİŞ ÜCRETİ\s+([\d.,]+)\s*TL\s+([\d.,]+)\s*TL\s+([\d.,]+)\s*TL/i);
    const singleTicket = m ? parseTrNumber(m[1]) : null;
    const discountedTicket = m ? parseTrNumber(m[3]) : null;
    if (!singleTicket || singleTicket < 10 || singleTicket > 200) {
      throw new Error('EGO tam biniş bulunamadı');
    }
    return {
      agency: 'EGO Genel Müdürlüğü (BaşkentKart)',
      singleTicket,
      discountedTicket: discountedTicket ?? Number((singleTicket * 0.5).toFixed(2)),
      sourceUrl: url,
      live: true
    };
  } catch (err) {
    return { ...FALLBACK_CITY_TRANSIT.Ankara, error: err.message };
  }
}

async function fetchIstanbulTransit() {
  const url = 'https://metroflow.ist/istanbulkart/';
  try {
    const html = await fetchHtml(url, 8000);
    const plain = stripTags(html);
    const m = plain.match(/tek biniş\s+([\d.,]+)\s*₺/i) || plain.match(/Tam\s+([\d.,]+)\s*₺/i);
    const singleTicket = m ? parseTrNumber(m[1]) : null;
    if (!singleTicket || singleTicket < 15 || singleTicket > 200) {
      throw new Error('İstanbulkart tek biniş bulunamadı');
    }
    return {
      agency: 'İETT / Metro İstanbul (İstanbulkart)',
      singleTicket,
      discountedTicket: Number((singleTicket * 0.487).toFixed(2)),
      sourceUrl: url,
      live: true
    };
  } catch (err) {
    return { ...FALLBACK_CITY_TRANSIT.İstanbul, error: err.message };
  }
}

async function fetchAntalyaTransit() {
  const url = 'https://www.antalyakart.com.tr/';
  try {
    const html = await fetchHtml(url, 8000);
    const plain = stripTags(html);
    const m =
      plain.match(/Tam\s*(?:Biniş|Bilet)?\s*[:\-]?\s*([\d.,]+)\s*(?:TL|₺)/i) ||
      plain.match(/([\d.,]+)\s*(?:TL|₺)\s*Tam/i);
    const singleTicket = m ? parseTrNumber(m[1]) : null;
    if (!singleTicket || singleTicket < 15 || singleTicket > 200) {
      throw new Error('AntalyaKart tam biniş bulunamadı');
    }
    return {
      agency: 'Antalya Büyükşehir (AntalyaKart / AntRay)',
      singleTicket,
      discountedTicket: Number((singleTicket * 0.476).toFixed(2)),
      sourceUrl: url,
      live: true
    };
  } catch (err) {
    return { ...FALLBACK_CITY_TRANSIT.Antalya, error: err.message };
  }
}

export async function fetchLiveTransit(force = false) {
  const cacheKey = 'transit:cities5';
  const cached = getCached(cacheKey, force);
  if (cached) return { ...cached, fromCache: true };

  const fetchedAt = new Date().toISOString();
  const [istanbul, ankara, izmir, bursa, antalya] = await Promise.all([
    fetchIstanbulTransit(),
    fetchAnkaraTransit(),
    fetchIzmirTransit(),
    fetchBursaTransit(),
    fetchAntalyaTransit()
  ]);

  const cities = {
    İstanbul: istanbul,
    Ankara: ankara,
    İzmir: izmir,
    Bursa: bursa,
    Antalya: antalya
  };

  const liveCount = Object.values(cities).filter((c) => c.live).length;

  return setCached(cacheKey, {
    cities,
    defaultCityTicket: 40.0,
    intercityReference: {
      'Bursa-İstanbul': { bus: 550, train: 690, seabus: 720, flight: 0 },
      'Ankara-İstanbul': { bus: 890, train: 990, seabus: 0, flight: 2450 },
      'Ankara-Eskişehir': { bus: 420, train: 480, seabus: 0, flight: 0 },
      'İstanbul-İzmir': { bus: 980, train: 0, seabus: 0, flight: 2390 },
      'İstanbul-Antalya': { bus: 1250, train: 0, seabus: 0, flight: 2650 }
    },
    liveCount,
    live: liveCount > 0,
    fromCache: false,
    fetchedAt,
    sourceName: `5 Büyük İl Resmi Tarifeleri (${liveCount}/5 canlı: İETT, EGO, ESHOT, BURULAŞ, AntalyaKart)`
  });
}

// ============================================================================
// 7. BİRLEŞİK ANLIK SENKRONİZASYON (TÜM KAYNAKLARI PARALEL ÇEK)
// ============================================================================
export async function fetchAllLivePrices({ fromCity = 'Bursa', toCity = 'İstanbul', force = false }) {
  const isSame = fromCity === toCity;
  const tasks = [
    fetchLiveFuelForCity(fromCity, force),
    isSame ? Promise.resolve(null) : fetchLiveFuelForCity(toCity, force),
    fetchLiveEvCharging(force),
    fetchLiveTolls(force),
    fetchLiveParking(force),
    fetchLiveTransit(force)
  ];

  const [fromFuel, toFuelRaw, ev, tolls, parking, transit] = await Promise.all(tasks);
  const toFuel = isSame ? fromFuel : toFuelRaw;

  const mergedFromFuel = {
    ...fromFuel.prices,
    elektrik_ac: ev.elektrik_ac,
    elektrik_dc: ev.elektrik_dc
  };
  const mergedToFuel = {
    ...toFuel.prices,
    elektrik_ac: ev.elektrik_ac,
    elektrik_dc: ev.elektrik_dc
  };

  return {
    fetchedAt: new Date().toISOString(),
    fromCity,
    toCity,
    fuel: {
      from: { ...fromFuel, prices: mergedFromFuel },
      to: { ...toFuel, prices: mergedToFuel }
    },
    ev,
    tolls,
    parking,
    transit,
    summary: {
      allLive: Boolean(fromFuel.live && ev.live && tolls.live && parking.live && transit.live),
      liveModules: [
        fromFuel.live ? 'Akaryakıt' : null,
        ev.live ? 'EV Şarj' : null,
        tolls.live ? 'Köprü/Otoyol' : null,
        parking.live ? 'Otopark' : null,
        transit.live ? '5 Büyük İl Ulaşım' : null
      ].filter(Boolean)
    }
  };
}
