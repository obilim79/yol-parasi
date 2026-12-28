// ============================================================================
// YOL PARASI — VARSAYILAN (28 ARALIK 2026) REFERANS TARİFELER, 81 İL & ARAÇ VERİTABANI
// Canlı veriler /api/prices/all üzerinden anlık güncellenir; bu veriler ilk yükleme ve yedek olarak kullanılır.
// ============================================================================

import {
  EXTRA_MODELS_FOR_EXISTING_BRANDS,
  EXTRA_BRANDS_DATABASE,
  EXTRA_BRAND_CATEGORY_LISTS,
  EXTRA_TIRE_PRESETS
} from './extraVehicles';

export const DEFAULT_FUEL_PRICES = {
  benzin: 78.4,
  motorin: 90.2,
  lpg: 46.5,
  elektrik_ac: 10.25,
  elektrik_dc: 12.78
};

export const PROVINCE_FUEL_OVERRIDES = {
  'İstanbul': { benzin: 77.31, motorin: 89.2, lpg: 46.5, elektrik_ac: 10.25, elektrik_dc: 12.78 },
  'Bursa': { benzin: 78.4, motorin: 90.2, lpg: 46.29, elektrik_ac: 10.25, elektrik_dc: 12.78 },
  'Ankara': { benzin: 78.34, motorin: 90.28, lpg: 46.6, elektrik_ac: 10.25, elektrik_dc: 12.78 },
  'İzmir': { benzin: 78.61, motorin: 90.51, lpg: 46.55, elektrik_ac: 10.25, elektrik_dc: 12.78 },
  'Kocaeli': { benzin: 77.65, motorin: 89.55, lpg: 46.35, elektrik_ac: 10.25, elektrik_dc: 12.78 },
  'Antalya': { benzin: 79.15, motorin: 91.1, lpg: 46.95, elektrik_ac: 10.25, elektrik_dc: 12.78 },
  'Eskişehir': { benzin: 78.45, motorin: 90.35, lpg: 46.4, elektrik_ac: 10.25, elektrik_dc: 12.78 },
  'Adana': { benzin: 79.05, motorin: 90.95, lpg: 46.85, elektrik_ac: 10.25, elektrik_dc: 12.78 }
};

export const DEFAULT_TOLL_GATES_GEO_DB = [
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

export const DEFAULT_PARKING_ZONES = [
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

export const DEFAULT_CITY_TRANSIT = {
  'İstanbul': {
    agency: 'İETT / Metro İstanbul (İstanbulkart)',
    singleTicket: 46.2,
    discountedTicket: 22.55,
    sourceUrl: 'https://metroflow.ist/istanbulkart/',
    live: false
  },
  'Ankara': {
    agency: 'EGO Genel Müdürlüğü (BaşkentKart)',
    singleTicket: 40.0,
    discountedTicket: 20.0,
    sourceUrl: 'https://www.ego.gov.tr/sayfa/2098/tasima-ucretleri',
    live: false
  },
  'İzmir': {
    agency: 'ESHOT / İzmir Metro (İzmirim Kart)',
    singleTicket: 40.0,
    discountedTicket: 17.5,
    sourceUrl: 'https://www.izmirimkart.com.tr/tarife-ve-ucretlendirme',
    live: false
  },
  'Bursa': {
    agency: 'BURULAŞ (BursaRay / Otobüs / Tramvay)',
    singleTicket: 50.0,
    discountedTicket: 12.5,
    tramTicket: 40.75,
    shortBusTicket: 47.0,
    longBusTicket: 65.75,
    sourceUrl: 'https://www.burulas.com.tr/bilgi-merkezi/fiyat-tarifeleri',
    live: false
  },
  'Antalya': {
    agency: 'Antalya Büyükşehir (AntalyaKart / AntRay)',
    singleTicket: 42.0,
    discountedTicket: 20.0,
    sourceUrl: 'https://www.antalyakart.com.tr/',
    live: false
  }
};

export const RAW_PROVINCES = [
  ['01', 'Adana', 37.0, 35.3213],
  ['02', 'Adıyaman', 37.7648, 38.2786],
  ['03', 'Afyonkarahisar', 38.7507, 30.5567],
  ['04', 'Ağrı', 39.7191, 43.0503],
  ['05', 'Amasya', 40.6499, 35.8353],
  ['06', 'Ankara', 39.9334, 32.8597],
  ['07', 'Antalya', 36.8969, 30.7133],
  ['08', 'Artvin', 41.1828, 41.8183],
  ['09', 'Aydın', 37.856, 27.8416],
  ['10', 'Balıkesir', 39.6484, 27.8826],
  ['11', 'Bilecik', 40.0567, 30.0665],
  ['12', 'Bingöl', 38.8854, 40.4966],
  ['13', 'Bitlis', 38.4006, 42.1095],
  ['14', 'Bolu', 40.7392, 31.6089],
  ['15', 'Burdur', 37.7203, 30.2908],
  ['16', 'Bursa', 40.1885, 29.061],
  ['17', 'Çanakkale', 40.1553, 26.4142],
  ['18', 'Çankırı', 40.6013, 33.6134],
  ['19', 'Çorum', 40.5506, 34.9556],
  ['20', 'Denizli', 37.7765, 29.0864],
  ['21', 'Diyarbakır', 37.9144, 40.2306],
  ['22', 'Edirne', 41.6818, 26.5623],
  ['23', 'Elazığ', 38.681, 39.2264],
  ['24', 'Erzincan', 39.75, 39.5],
  ['25', 'Erzurum', 39.9, 41.27],
  ['26', 'Eskişehir', 39.7767, 30.5206],
  ['27', 'Gaziantep', 37.0662, 37.3833],
  ['28', 'Giresun', 40.9128, 38.3895],
  ['29', 'Gümüşhane', 40.4386, 39.5086],
  ['30', 'Hakkari', 37.5833, 43.7333],
  ['31', 'Hatay', 36.4018, 36.3498],
  ['32', 'Isparta', 37.7648, 30.5566],
  ['33', 'Mersin', 36.8, 34.6333],
  ['34', 'İstanbul', 41.0082, 28.9784],
  ['35', 'İzmir', 38.4237, 27.1428],
  ['36', 'Kars', 40.6167, 43.1],
  ['37', 'Kastamonu', 41.3887, 33.7827],
  ['38', 'Kayseri', 38.7312, 35.4787],
  ['39', 'Kırklareli', 41.7333, 27.2167],
  ['40', 'Kırşehir', 39.1425, 34.1709],
  ['41', 'Kocaeli', 40.8533, 29.8815],
  ['42', 'Konya', 37.8667, 32.4833],
  ['43', 'Kütahya', 39.4167, 29.9833],
  ['44', 'Malatya', 38.3552, 38.3095],
  ['45', 'Manisa', 38.6191, 27.4289],
  ['46', 'Kahramanmaraş', 37.5858, 36.9371],
  ['47', 'Mardin', 37.3212, 40.7245],
  ['48', 'Muğla', 37.2153, 28.3636],
  ['49', 'Muş', 38.9462, 41.7539],
  ['50', 'Nevşehir', 38.6939, 34.6857],
  ['51', 'Niğde', 37.9667, 34.6833],
  ['52', 'Ordu', 40.9839, 37.8764],
  ['53', 'Rize', 41.0201, 40.5234],
  ['54', 'Sakarya', 40.7569, 30.3783],
  ['55', 'Samsun', 41.2928, 36.3313],
  ['56', 'Siirt', 37.9333, 41.95],
  ['57', 'Sinop', 42.0231, 35.1531],
  ['58', 'Sivas', 39.7477, 37.0179],
  ['59', 'Tekirdağ', 40.9833, 27.5167],
  ['60', 'Tokat', 40.3167, 36.55],
  ['61', 'Trabzon', 41.0015, 39.7178],
  ['62', 'Tunceli', 39.1079, 39.5401],
  ['63', 'Şanlıurfa', 37.1591, 38.7969],
  ['64', 'Uşak', 38.6823, 29.4082],
  ['65', 'Van', 38.4891, 43.4089],
  ['66', 'Yozgat', 39.8181, 34.8147],
  ['67', 'Zonguldak', 41.4564, 31.7987],
  ['68', 'Aksaray', 38.3687, 34.037],
  ['69', 'Bayburt', 40.2552, 40.2249],
  ['70', 'Karaman', 37.1759, 33.2287],
  ['71', 'Kırıkkale', 39.8468, 33.5153],
  ['72', 'Batman', 37.8812, 41.1351],
  ['73', 'Şırnak', 37.4187, 42.4918],
  ['74', 'Bartın', 41.6344, 32.3375],
  ['75', 'Ardahan', 41.1105, 42.7022],
  ['76', 'Iğdır', 39.9167, 44.0333],
  ['77', 'Yalova', 40.65, 29.2667],
  ['78', 'Karabük', 41.2061, 32.6204],
  ['79', 'Kilis', 36.7184, 37.1212],
  ['80', 'Osmaniye', 37.0742, 36.2478],
  ['81', 'Düzce', 40.8438, 31.1565]
];

export const TURKEY_PROVINCES = RAW_PROVINCES.map(([code, name, lat, lng]) => ({
  code,
  name,
  lat,
  lng,
  prices: PROVINCE_FUEL_OVERRIDES[name] || DEFAULT_FUEL_PRICES
}));

export const CITY_DISTRICTS_DB = {
  'Bursa': {
    'Nilüfer': [
      { name: 'Ataevler Mah.', lat: 40.2244, lng: 28.9512, urbanExitKm: 9.5 },
      { name: 'Özlüce / Yüzüncüyıl Mah.', lat: 40.2298, lng: 28.9024, urbanExitKm: 11.2 },
      { name: 'Görükle / Dumlupınar Mah.', lat: 40.2261, lng: 28.8421, urbanExitKm: 13.5 },
      { name: 'İhsaniye / FSM Bulvarı', lat: 40.2156, lng: 28.9792, urbanExitKm: 8.5 },
      { name: 'Beşevler / Konak Mah.', lat: 40.2072, lng: 28.9865, urbanExitKm: 8.0 }
    ],
    'Osmangazi': [
      { name: 'Heykel / Atatürk Cad.', lat: 40.1828, lng: 29.0672, urbanExitKm: 7.5 },
      { name: 'Çekirge / Kükürtlü Mah.', lat: 40.1974, lng: 29.0278, urbanExitKm: 8.2 },
      { name: 'Soğanlı / Demirtaş', lat: 40.2361, lng: 29.0695, urbanExitKm: 6.0 }
    ],
    'Yıldırım': [
      { name: 'Setbaşı / Yeşil', lat: 40.1806, lng: 29.0751, urbanExitKm: 8.5 },
      { name: 'Millet / Erikli Mah.', lat: 40.1932, lng: 29.1185, urbanExitKm: 7.5 }
    ],
    'Mudanya': [
      { name: 'Güzelyalı / BUDO İskelesi', lat: 40.3489, lng: 28.9214, urbanExitKm: 5.5 },
      { name: 'Bademli Mah.', lat: 40.2892, lng: 28.9381, urbanExitKm: 6.5 }
    ],
    'Gemlik': [
      { name: 'Gemlik Merkez / İskele', lat: 40.4321, lng: 29.1564, urbanExitKm: 4.5 }
    ]
  },
  'İstanbul': {
    'Beyoğlu': [
      { name: 'İstiklal Cad. / Şehit Muhtar Mah.', lat: 41.0338, lng: 28.9778, urbanExitKm: 14.5 },
      { name: 'Karaköy / Kemankeş Mah.', lat: 41.0226, lng: 28.9768, urbanExitKm: 14.0 },
      { name: 'Cihangir / Gümüşsuyu', lat: 41.0315, lng: 28.9852, urbanExitKm: 14.0 }
    ],
    'Kadıköy': [
      { name: 'Moda / Caferağa Mah.', lat: 40.9836, lng: 29.0258, urbanExitKm: 11.0 },
      { name: 'Suadiye / Bağdat Cad.', lat: 40.9585, lng: 29.0812, urbanExitKm: 9.5 },
      { name: 'Kozyatağı / Acıbadem', lat: 40.9752, lng: 29.0975, urbanExitKm: 8.5 }
    ],
    'Beşiktaş': [
      { name: 'Levent Mah.', lat: 41.0785, lng: 29.0132, urbanExitKm: 11.5 },
      { name: 'Beşiktaş Çarşı / Sinanpaşa', lat: 41.0432, lng: 29.0056, urbanExitKm: 12.5 },
      { name: 'Etiler / Bebek', lat: 41.0792, lng: 29.0355, urbanExitKm: 12.0 }
    ],
    'Şişli': [
      { name: 'Mecidiyeköy / Nişantaşı', lat: 41.0645, lng: 28.9935, urbanExitKm: 12.0 }
    ],
    'Fatih': [
      { name: 'Eminönü / Sultanahmet', lat: 41.0165, lng: 28.9712, urbanExitKm: 15.0 }
    ],
    'Üsküdar': [
      { name: 'Üsküdar Meydan / Altunizade', lat: 41.0235, lng: 29.0156, urbanExitKm: 9.5 }
    ],
    'Ataşehir': [
      { name: 'Barbaros / Batı Ataşehir', lat: 40.9925, lng: 29.1055, urbanExitKm: 7.5 }
    ],
    'Bakırköy': [
      { name: 'Ataköy / Florya', lat: 40.9785, lng: 28.8542, urbanExitKm: 11.0 }
    ]
  },
  'Ankara': {
    'Çankaya': [
      { name: 'Kızılay / Cumhuriyet Mah.', lat: 39.9208, lng: 32.8541, urbanExitKm: 10.5 },
      { name: 'Bahçelievler / Tunalı Hilmi', lat: 39.9145, lng: 32.8255, urbanExitKm: 11.0 },
      { name: 'Çayyolu / Ümitköy', lat: 39.8925, lng: 32.6952, urbanExitKm: 8.5 }
    ],
    'Yenimahalle': [
      { name: 'Batıkent / Ostim', lat: 39.9685, lng: 32.7312, urbanExitKm: 8.0 }
    ],
    'Keçiören': [
      { name: 'Etlik / Aktepe', lat: 39.9765, lng: 32.8452, urbanExitKm: 9.5 }
    ]
  },
  'İzmir': {
    'Konak': [
      { name: 'Alsancak / Kültür Mah.', lat: 38.4352, lng: 27.1425, urbanExitKm: 9.5 },
      { name: 'Göztepe / Güzelyalı', lat: 38.3965, lng: 27.0885, urbanExitKm: 10.0 }
    ],
    'Karşıyaka': [
      { name: 'Bostanlı / Mavişehir', lat: 38.4565, lng: 27.0985, urbanExitKm: 8.5 }
    ],
    'Bornova': [
      { name: 'Küçükpark / Erzene Mah.', lat: 38.4622, lng: 27.2165, urbanExitKm: 7.0 }
    ]
  },
  'Eskişehir': {
    'Odunpazarı': [
      { name: 'Tarihi Odunpazarı / Paşa Mah.', lat: 39.7642, lng: 30.5255, urbanExitKm: 6.5 },
      { name: 'Vişnelik / Kırmızıtoprak', lat: 39.7685, lng: 30.5085, urbanExitKm: 6.0 }
    ],
    'Tepebaşı': [
      { name: 'İsmet İnönü Cad. / Bağlar', lat: 39.7825, lng: 30.5112, urbanExitKm: 6.0 }
    ]
  },
  'Antalya': {
    'Muratpaşa': [
      { name: 'Lara / Fener Mah.', lat: 36.8542, lng: 30.7585, urbanExitKm: 8.5 },
      { name: 'Kaleiçi / Işıklar', lat: 36.8842, lng: 30.7055, urbanExitKm: 9.0 }
    ],
    'Konyaaltı': [
      { name: 'Liman / Hurma Mah.', lat: 36.8585, lng: 30.6125, urbanExitKm: 8.0 }
    ]
  },
  'Kocaeli': {
    'İzmit': [
      { name: 'Yahya Kaptan / Yenişehir', lat: 40.7685, lng: 29.9685, urbanExitKm: 5.5 }
    ],
    'Gebze': [
      { name: 'Gebze Merkez / Osman Yılmaz', lat: 40.8025, lng: 29.4312, urbanExitKm: 4.5 }
    ]
  }
};

export const VEHICLE_DATABASE = {
  'Fiat': {
    'Egea Sedan': {
      '2020–2026 (Makyajlı)': [
        { id: 'egea_14_fire', name: '1.4 Fire 95 HP (Manuel)', fuel: 'benzin', city: 7.9, highway: 5.1, combined: 6.1, axleClass: 1 },
        { id: 'egea_13_mjet', name: '1.3 MultiJet 95 HP (Manuel)', fuel: 'motorin', city: 5.2, highway: 3.8, combined: 4.3, axleClass: 1 },
        { id: 'egea_16_dct', name: '1.6 MultiJet 130 HP (DCT Otomatik)', fuel: 'motorin', city: 5.5, highway: 4.1, combined: 4.6, axleClass: 1 },
        { id: 'egea_15_hybrid', name: '1.5 T4 Hibrit 130 HP (Otomatik)', fuel: 'benzin', city: 5.1, highway: 4.7, combined: 4.9, axleClass: 1 },
        { id: 'egea_14_lpg', name: '1.4 Fire Fabrika/Dönüşüm LPG', fuel: 'lpg', city: 9.4, highway: 6.4, combined: 7.5, axleClass: 1 }
      ],
      '2015–2020 (İlk Nesil)': [
        { id: 'egea_old_13', name: '1.3 MultiJet 95 HP (Manuel)', fuel: 'motorin', city: 5.4, highway: 3.9, combined: 4.5, axleClass: 1 },
        { id: 'egea_old_14', name: '1.4 Fire 95 HP (Manuel)', fuel: 'benzin', city: 8.1, highway: 5.2, combined: 6.3, axleClass: 1 }
      ]
    },
    'Egea Cross / Hatchback': {
      '2021–2026': [
        { id: 'egea_cross_14', name: '1.4 Fire 95 HP (Manuel)', fuel: 'benzin', city: 8.2, highway: 5.4, combined: 6.5, axleClass: 1 },
        { id: 'egea_cross_16', name: '1.6 MultiJet 130 HP (DCT)', fuel: 'motorin', city: 5.7, highway: 4.3, combined: 4.8, axleClass: 1 },
        { id: 'egea_cross_hyb', name: '1.5 T4 Hibrit 130 HP (Otomatik)', fuel: 'benzin', city: 5.3, highway: 4.9, combined: 5.1, axleClass: 1 }
      ]
    },
    'Linea': {
      '2010–2018': [
        { id: 'linea_13_mjet', name: '1.3 MultiJet 95 HP (Manuel)', fuel: 'motorin', city: 5.8, highway: 4.1, combined: 4.8, axleClass: 1 },
        { id: 'linea_14_lpg', name: '1.4 Fire 77 HP (LPG)', fuel: 'lpg', city: 9.8, highway: 6.6, combined: 7.8, axleClass: 1 }
      ]
    },
    'Doblo / Fiorino': {
      '2010–2026 (Hafif Ticari)': [
        { id: 'doblo_16_mjet', name: 'Doblo 1.6 MultiJet 120 HP', fuel: 'motorin', city: 6.4, highway: 4.9, combined: 5.5, axleClass: 1 },
        { id: 'fiorino_13_mjet', name: 'Fiorino 1.3 MultiJet 95 HP', fuel: 'motorin', city: 5.6, highway: 4.2, combined: 4.7, axleClass: 1 }
      ]
    }
  },
  'Renault': {
    'Clio': {
      '2020–2026 (Clio 5)': [
        { id: 'clio5_10_tce', name: '1.0 TCe 90 HP (X-Tronic Otomatik)', fuel: 'benzin', city: 6.4, highway: 4.6, combined: 5.3, axleClass: 1 },
        { id: 'clio5_10_sce', name: '1.0 SCe 65 HP (Manuel)', fuel: 'benzin', city: 6.2, highway: 4.5, combined: 5.1, axleClass: 1 },
        { id: 'clio5_15_dci', name: '1.5 Blue dCi 115 HP (Manuel)', fuel: 'motorin', city: 4.4, highway: 3.5, combined: 3.9, axleClass: 1 },
        { id: 'clio5_etech', name: '1.6 E-Tech Full Hybrid 145 HP', fuel: 'benzin', city: 4.0, highway: 4.4, combined: 4.2, axleClass: 1 }
      ],
      '2012–2019 (Clio 4)': [
        { id: 'clio4_15_dci', name: '1.5 dCi 90 HP (EDC Otomatik)', fuel: 'motorin', city: 4.6, highway: 3.6, combined: 4.0, axleClass: 1 },
        { id: 'clio4_09_tce', name: '0.9 TCe 90 HP (Manuel)', fuel: 'benzin', city: 6.3, highway: 4.5, combined: 5.2, axleClass: 1 }
      ]
    },
    'Megane Sedan': {
      '2016–2026 (Megane 4)': [
        { id: 'megane_13_tce', name: '1.3 TCe 140 HP (EDC Otomatik)', fuel: 'benzin', city: 7.2, highway: 4.9, combined: 5.8, axleClass: 1 },
        { id: 'megane_15_dci', name: '1.5 Blue dCi 115 HP (EDC Otomatik)', fuel: 'motorin', city: 4.9, highway: 3.8, combined: 4.2, axleClass: 1 },
        { id: 'megane_16_lpg', name: '1.6 Joy 115 HP (LPG Dönüşüm)', fuel: 'lpg', city: 9.2, highway: 6.3, combined: 7.4, axleClass: 1 }
      ]
    },
    'Austral / Captur': {
      '2021–2026 (SUV)': [
        { id: 'austral_13_mhev', name: 'Austral 1.3 Mild Hybrid 160 HP', fuel: 'benzin', city: 7.5, highway: 5.4, combined: 6.3, axleClass: 1 },
        { id: 'captur_13_tce', name: 'Captur 1.3 TCe 140 HP (EDC)', fuel: 'benzin', city: 7.1, highway: 5.0, combined: 5.8, axleClass: 1 }
      ]
    },
    'Fluence / Symbol': {
      '2010–2017': [
        { id: 'fluence_15_dci', name: 'Fluence 1.5 dCi 110 HP (EDC)', fuel: 'motorin', city: 5.2, highway: 4.0, combined: 4.5, axleClass: 1 },
        { id: 'symbol_15_dci', name: 'Symbol 1.5 dCi 90 HP (Manuel)', fuel: 'motorin', city: 4.7, highway: 3.7, combined: 4.1, axleClass: 1 }
      ]
    }
  },
  'Volkswagen': {
    'Passat': {
      '2015–2024 (B8 / B8.5)': [
        { id: 'passat_15_tsi', name: '1.5 TSI 150 HP (DSG)', fuel: 'benzin', city: 7.4, highway: 5.1, combined: 6.0, axleClass: 1 },
        { id: 'passat_16_tdi', name: '1.6 TDI 120 HP (DSG)', fuel: 'motorin', city: 5.3, highway: 4.0, combined: 4.5, axleClass: 1 },
        { id: 'passat_20_tdi', name: '2.0 TDI 150 HP (DSG)', fuel: 'motorin', city: 5.8, highway: 4.3, combined: 4.9, axleClass: 1 }
      ],
      '2010–2014 (B7)': [
        { id: 'passat_b7_tdi', name: '1.6 TDI 105 HP (DSG)', fuel: 'motorin', city: 5.6, highway: 4.2, combined: 4.7, axleClass: 1 }
      ]
    },
    'Golf / Polo': {
      '2013–2026 (Golf 7/8 & Polo)': [
        { id: 'golf_10_etsi', name: 'Golf 1.0 eTSI 110 HP (DSG)', fuel: 'benzin', city: 6.1, highway: 4.4, combined: 5.1, axleClass: 1 },
        { id: 'golf_16_tdi', name: 'Golf 1.6 TDI 115 HP (DSG)', fuel: 'motorin', city: 4.9, highway: 3.8, combined: 4.2, axleClass: 1 },
        { id: 'polo_10_tsi', name: 'Polo 1.0 TSI 95 HP (DSG)', fuel: 'benzin', city: 6.0, highway: 4.3, combined: 5.0, axleClass: 1 }
      ]
    },
    'Tiguan / T-Roc / Taigo': {
      '2016–2026 (SUV)': [
        { id: 'tiguan_15_tsi', name: 'Tiguan 1.5 TSI 150 HP (DSG)', fuel: 'benzin', city: 8.3, highway: 5.8, combined: 6.8, axleClass: 1 },
        { id: 'troc_15_tsi', name: 'T-Roc 1.5 TSI 150 HP (DSG)', fuel: 'benzin', city: 7.6, highway: 5.3, combined: 6.2, axleClass: 1 },
        { id: 'taigo_10_tsi', name: 'Taigo 1.0 TSI 110 HP (DSG)', fuel: 'benzin', city: 6.5, highway: 4.7, combined: 5.4, axleClass: 1 }
      ]
    },
    'Transporter / Caddy': {
      '2010–2026 (Ticari)': [
        { id: 'caddy_20_tdi', name: 'Caddy 2.0 TDI 122 HP (DSG · 1. Sınıf)', fuel: 'motorin', city: 6.0, highway: 4.5, combined: 5.1, axleClass: 1 },
        { id: 'transporter_20_tdi', name: 'Transporter 2.0 TDI 150 HP (2. Sınıf Aks)', fuel: 'motorin', city: 8.8, highway: 6.9, combined: 7.7, axleClass: 2 }
      ]
    }
  },
  'Toyota': {
    'Corolla': {
      '2019–2026 (12. Nesil)': [
        { id: 'corolla_18_hybrid', name: '1.8 Hybrid 140 HP (e-CVT)', fuel: 'benzin', city: 4.1, highway: 4.5, combined: 4.3, axleClass: 1 },
        { id: 'corolla_15_dream', name: '1.5 Vision/Dream 125 HP (Multidrive S)', fuel: 'benzin', city: 7.3, highway: 5.0, combined: 5.9, axleClass: 1 },
        { id: 'corolla_15_lpg', name: '1.5 125 HP (LPG Dönüşümlü)', fuel: 'lpg', city: 8.8, highway: 6.1, combined: 7.1, axleClass: 1 }
      ],
      '2010–2018 (10-11. Nesil)': [
        { id: 'corolla_14_d4d', name: '1.4 D-4D 90 HP (Manuel/MMT)', fuel: 'motorin', city: 5.4, highway: 4.1, combined: 4.6, axleClass: 1 },
        { id: 'corolla_16_valvematic', name: '1.6 Valvematic 132 HP (LPG)', fuel: 'lpg', city: 9.6, highway: 6.5, combined: 7.7, axleClass: 1 }
      ]
    },
    'C-HR / Corolla Cross / Yaris': {
      '2017–2026 (Hibrit)': [
        { id: 'chr_18_hybrid', name: 'C-HR 1.8 Hybrid 140 HP (e-CVT)', fuel: 'benzin', city: 4.3, highway: 4.8, combined: 4.6, axleClass: 1 },
        { id: 'ccross_18_hybrid', name: 'Corolla Cross 1.8 Hybrid 140 HP', fuel: 'benzin', city: 4.7, highway: 5.2, combined: 5.0, axleClass: 1 },
        { id: 'yaris_15_hybrid', name: 'Yaris 1.5 Hybrid 116 HP (e-CVT)', fuel: 'benzin', city: 3.7, highway: 4.2, combined: 3.9, axleClass: 1 }
      ]
    }
  },
  'Togg': {
    'T10X': {
      '2023–2026 (Elektrikli SUV)': [
        { id: 'togg_v1_std', name: 'V1 RWD Standart Menzil (52.4 kWh)', fuel: 'elektrik_dc', city: 16.5, highway: 19.2, combined: 17.8, batteryKwh: 52.4, axleClass: 1 },
        { id: 'togg_v2_long', name: 'V2 RWD Uzun Menzil (88.5 kWh)', fuel: 'elektrik_dc', city: 16.8, highway: 19.5, combined: 18.1, batteryKwh: 88.5, axleClass: 1 }
      ]
    },
    'T10F': {
      '2025–2026 (Elektrikli Fastback)': [
        { id: 'togg_t10f_lr', name: 'T10F RWD Uzun Menzil (88.5 kWh)', fuel: 'elektrik_dc', city: 15.2, highway: 17.6, combined: 16.4, batteryKwh: 88.5, axleClass: 1 }
      ]
    }
  },
  'Tesla': {
    'Model Y': {
      '2023–2026 (Elektrikli SUV)': [
        { id: 'tesla_my_rwd', name: 'Model Y Arkadan İtiş (60 kWh LFP)', fuel: 'elektrik_dc', city: 14.5, highway: 17.4, combined: 15.9, batteryKwh: 60.0, axleClass: 1 },
        { id: 'tesla_my_lr', name: 'Model Y Long Range AWD (78 kWh)', fuel: 'elektrik_dc', city: 15.4, highway: 18.2, combined: 16.8, batteryKwh: 78.0, axleClass: 1 }
      ]
    }
  },
  'BYD': {
    'Atto 3 / Seal U / Dolphin': {
      '2024–2026': [
        { id: 'byd_atto3', name: 'Atto 3 Design (60.4 kWh Blade EV)', fuel: 'elektrik_dc', city: 15.6, highway: 18.4, combined: 17.0, batteryKwh: 60.4, axleClass: 1 },
        { id: 'byd_sealu_dmi', name: 'Seal U DM-i (Şarj Edilebilir Hibrit)', fuel: 'benzin', city: 3.9, highway: 5.4, combined: 4.7, axleClass: 1 }
      ]
    }
  },
  'Ford': {
    'Focus': {
      '2019–2026 (Focus 4)': [
        { id: 'focus4_15_ecoblue', name: '1.5 EcoBlue 115 HP (Otomatik)', fuel: 'motorin', city: 5.3, highway: 4.0, combined: 4.5, axleClass: 1 },
        { id: 'focus4_10_mhev', name: '1.0 EcoBoost Hybrid 125 HP (Otomatik)', fuel: 'benzin', city: 6.4, highway: 4.7, combined: 5.4, axleClass: 1 }
      ],
      '2011–2018 (Focus 3)': [
        { id: 'focus3_16_tdci', name: '1.6 TDCi 115 HP (Manuel)', fuel: 'motorin', city: 5.5, highway: 4.0, combined: 4.6, axleClass: 1 },
        { id: 'focus3_16_lpg', name: '1.6 Ti-VCT 125 HP (LPG)', fuel: 'lpg', city: 9.7, highway: 6.4, combined: 7.7, axleClass: 1 }
      ]
    },
    'Puma / Kuga / Fiesta': {
      '2012–2026': [
        { id: 'puma_10_mhev', name: 'Puma 1.0 EcoBoost Hybrid 125 HP', fuel: 'benzin', city: 6.3, highway: 4.6, combined: 5.3, axleClass: 1 },
        { id: 'kuga_15_ecoblue', name: 'Kuga 1.5 EcoBlue 120 HP (Otomatik)', fuel: 'motorin', city: 6.1, highway: 4.7, combined: 5.2, axleClass: 1 },
        { id: 'fiesta_15_tdci', name: 'Fiesta 1.5 TDCi 85 HP (Manuel)', fuel: 'motorin', city: 4.5, highway: 3.6, combined: 3.9, axleClass: 1 }
      ]
    },
    'Courier / Transit': {
      '2014–2026 (Ticari)': [
        { id: 'courier_15_tdci', name: 'Tourneo Courier 1.5 TDCi (1. Sınıf)', fuel: 'motorin', city: 5.6, highway: 4.3, combined: 4.8, axleClass: 1 },
        { id: 'transit_350', name: 'Transit V363 Minibüs/Panelvan (2. Sınıf Aks)', fuel: 'motorin', city: 9.8, highway: 7.6, combined: 8.5, axleClass: 2 }
      ]
    }
  },
  'Hyundai': {
    'i20 / Bayon': {
      '2020–2026': [
        { id: 'i20_14_mpi', name: 'i20 1.4 MPI 100 HP (6 İleri Otomatik)', fuel: 'benzin', city: 7.8, highway: 5.2, combined: 6.2, axleClass: 1 },
        { id: 'i20_10_tgdi', name: 'i20 1.0 T-GDI 100 HP (DCT)', fuel: 'benzin', city: 6.5, highway: 4.6, combined: 5.3, axleClass: 1 },
        { id: 'bayon_14_lpg', name: 'Bayon 1.4 MPI (LPG Dönüşüm)', fuel: 'lpg', city: 9.3, highway: 6.4, combined: 7.6, axleClass: 1 }
      ]
    },
    'Tucson / Elantra / Accent Blue': {
      '2011–2026': [
        { id: 'tucson_16_crdi', name: 'Tucson 1.6 CRDi 136 HP (DCT)', fuel: 'motorin', city: 6.1, highway: 4.8, combined: 5.3, axleClass: 1 },
        { id: 'tucson_16_tgdi', name: 'Tucson 1.6 T-GDI 180 HP (DCT)', fuel: 'benzin', city: 8.6, highway: 6.1, combined: 7.1, axleClass: 1 },
        { id: 'accent_blue_crdi', name: 'Accent Blue 1.6 CRDi 136 HP (DCT)', fuel: 'motorin', city: 5.6, highway: 4.1, combined: 4.7, axleClass: 1 }
      ]
    }
  },
  'Honda': {
    'Civic': {
      '2021–2026 (FE1)': [
        { id: 'civic_fe1_eco', name: '1.5 VTEC Turbo ECO 129 HP (Fabrika LPG)', fuel: 'lpg', city: 8.9, highway: 6.0, combined: 7.2, axleClass: 1 },
        { id: 'civic_fe1_benzin', name: '1.5 VTEC Turbo 182 HP (CVT)', fuel: 'benzin', city: 7.9, highway: 5.3, combined: 6.3, axleClass: 1 }
      ],
      '2016–2021 (FC5)': [
        { id: 'civic_fc5_eco', name: '1.6 i-VTEC ECO 125 HP (Fabrika LPG)', fuel: 'lpg', city: 9.2, highway: 6.2, combined: 7.4, axleClass: 1 }
      ],
      '2010–2016 (FB7)': [
        { id: 'civic_fb7_eco', name: '1.6 i-VTEC 125 HP (LPG)', fuel: 'lpg', city: 9.5, highway: 6.4, combined: 7.6, axleClass: 1 }
      ]
    },
    'City / HR-V / CR-V': {
      '2015–2026': [
        { id: 'city_15_ivtec', name: 'City 1.5 i-VTEC 121 HP (CVT)', fuel: 'benzin', city: 7.1, highway: 4.9, combined: 5.8, axleClass: 1 },
        { id: 'hrv_ehev', name: 'HR-V 1.5 e:HEV Full Hybrid 131 HP', fuel: 'benzin', city: 4.2, highway: 5.1, combined: 4.7, axleClass: 1 }
      ]
    }
  },
  'Peugeot': {
    '2008 / 3008 / 5008': {
      '2020–2026': [
        { id: 'p3008_15_bluehdi', name: '3008 1.5 BlueHDi 130 HP (EAT8)', fuel: 'motorin', city: 5.6, highway: 4.4, combined: 4.9, axleClass: 1 },
        { id: 'p2008_12_puretech', name: '2008 1.2 PureTech 130 HP (EAT8)', fuel: 'benzin', city: 6.9, highway: 4.9, combined: 5.7, axleClass: 1 },
        { id: 'e2008_ev', name: 'e-2008 Elektrikli (54 kWh)', fuel: 'elektrik_dc', city: 14.8, highway: 17.5, combined: 16.1, batteryKwh: 54.0, axleClass: 1 }
      ]
    },
    '208 / 308 / 301': {
      '2013–2026': [
        { id: 'p301_15_bluehdi', name: '301 1.5 BlueHDi 100 HP (Manuel)', fuel: 'motorin', city: 4.7, highway: 3.6, combined: 4.0, axleClass: 1 },
        { id: 'p308_12_puretech', name: '308 1.2 PureTech 130 HP (EAT8)', fuel: 'benzin', city: 6.6, highway: 4.7, combined: 5.5, axleClass: 1 }
      ]
    }
  },
  'Opel': {
    'Corsa / Astra': {
      '2020–2026 (F & L Kasa)': [
        { id: 'corsa_12_turbo', name: 'Corsa 1.2 Turbo 100 HP (EAT8)', fuel: 'benzin', city: 6.4, highway: 4.5, combined: 5.3, axleClass: 1 },
        { id: 'astra_15_diesel', name: 'Astra 1.5 Dizel 130 HP (EAT8)', fuel: 'motorin', city: 5.1, highway: 3.9, combined: 4.4, axleClass: 1 }
      ],
      '2010–2019 (J & K Kasa)': [
        { id: 'astra_j_13_cdti', name: 'Astra J 1.3 CDTI 95 HP (Manuel)', fuel: 'motorin', city: 5.5, highway: 4.0, combined: 4.6, axleClass: 1 },
        { id: 'astra_j_14_lpg', name: 'Astra J 1.4 Turbo 140 HP (LPG)', fuel: 'lpg', city: 9.8, highway: 6.6, combined: 7.9, axleClass: 1 }
      ]
    },
    'Crossland / Mokka / Grandland': {
      '2018–2026 (SUV)': [
        { id: 'mokka_12_turbo', name: 'Mokka 1.2 Turbo 130 HP (EAT8)', fuel: 'benzin', city: 6.8, highway: 4.9, combined: 5.7, axleClass: 1 },
        { id: 'grandland_15_d', name: 'Grandland 1.5 Dizel 130 HP (EAT8)', fuel: 'motorin', city: 5.5, highway: 4.3, combined: 4.8, axleClass: 1 }
      ]
    }
  },
  'Dacia': {
    'Duster / Sandero Stepway / Jogger': {
      '2018–2026': [
        { id: 'duster_10_ecolpg', name: 'Duster 1.0 ECO-G 100 HP (Fabrika LPG)', fuel: 'lpg', city: 8.7, highway: 6.3, combined: 7.3, axleClass: 1 },
        { id: 'duster_15_dci', name: 'Duster 1.5 Blue dCi 115 HP', fuel: 'motorin', city: 5.4, highway: 4.3, combined: 4.8, axleClass: 1 },
        { id: 'sandero_10_tce', name: 'Sandero Stepway 1.0 TCe 90 HP (CVT)', fuel: 'benzin', city: 6.7, highway: 4.9, combined: 5.6, axleClass: 1 },
        { id: 'jogger_10_lpg', name: 'Jogger 1.0 ECO-G 100 HP (7 Kişilik LPG)', fuel: 'lpg', city: 8.9, highway: 6.5, combined: 7.5, axleClass: 1 }
      ]
    }
  },
  'Skoda': {
    'Octavia / Superb': {
      '2014–2026': [
        { id: 'octavia_15_etsi', name: 'Octavia 1.5 TSI e-TEC 150 HP (DSG)', fuel: 'benzin', city: 6.6, highway: 4.5, combined: 5.3, axleClass: 1 },
        { id: 'superb_16_tdi', name: 'Superb 1.6 TDI 120 HP (DSG)', fuel: 'motorin', city: 5.3, highway: 4.0, combined: 4.5, axleClass: 1 },
        { id: 'superb_15_tsi', name: 'Superb 1.5 TSI 150 HP (DSG)', fuel: 'benzin', city: 7.3, highway: 5.0, combined: 5.9, axleClass: 1 }
      ]
    },
    'Kamiq / Karoq / Kodiaq': {
      '2018–2026 (SUV)': [
        { id: 'kamiq_10_tsi', name: 'Kamiq 1.0 TSI 110 HP (DSG)', fuel: 'benzin', city: 6.5, highway: 4.7, combined: 5.4, axleClass: 1 },
        { id: 'kodiaq_15_tsi', name: 'Kodiaq 1.5 TSI 150 HP (DSG)', fuel: 'benzin', city: 8.4, highway: 5.9, combined: 6.9, axleClass: 1 }
      ]
    }
  },
  'Chery': {
    'Tiggo 7 Pro / Tiggo 8 Pro / Omoda 5': {
      '2023–2026': [
        { id: 'tiggo7_16_tgdi', name: 'Tiggo 7 Pro 1.6 TGDI 183 HP (DCT)', fuel: 'benzin', city: 9.8, highway: 6.8, combined: 8.0, axleClass: 1 },
        { id: 'tiggo8_16_tgdi', name: 'Tiggo 8 Pro 1.6 TGDI 183 HP (DCT)', fuel: 'benzin', city: 10.2, highway: 7.1, combined: 8.4, axleClass: 1 },
        { id: 'omoda5_16_tgdi', name: 'Omoda 5 1.6 TGDI 183 HP (DCT)', fuel: 'benzin', city: 9.3, highway: 6.4, combined: 7.6, axleClass: 1 }
      ]
    }
  },
  'Citroen': {
    'C3 / C4 / C5 Aircross / Berlingo': {
      '2016–2026': [
        { id: 'c4_12_puretech', name: 'C4 1.2 PureTech 130 HP (EAT8)', fuel: 'benzin', city: 6.7, highway: 4.8, combined: 5.6, axleClass: 1 },
        { id: 'c5ac_15_bluehdi', name: 'C5 Aircross 1.5 BlueHDi 130 HP (EAT8)', fuel: 'motorin', city: 5.6, highway: 4.4, combined: 4.9, axleClass: 1 },
        { id: 'berlingo_15_bhdi', name: 'Berlingo 1.5 BlueHDi 130 HP (EAT8)', fuel: 'motorin', city: 5.8, highway: 4.5, combined: 5.0, axleClass: 1 }
      ]
    }
  },
  'Mercedes-Benz': {
    'C-Serisi / E-Serisi / A-Serisi': {
      '2014–2026': [
        { id: 'c200_15_mhev', name: 'C 200 4MATIC 1.5 Turbo 204 HP (9G-Tronic)', fuel: 'benzin', city: 8.4, highway: 5.7, combined: 6.8, axleClass: 1 },
        { id: 'c200d_16', name: 'C 200 d 1.6 Dizel 160 HP (9G-Tronic)', fuel: 'motorin', city: 5.7, highway: 4.3, combined: 4.9, axleClass: 1 },
        { id: 'e180_16', name: 'E 180 1.6 Turbo 156 HP (9G-Tronic)', fuel: 'benzin', city: 8.6, highway: 5.8, combined: 6.9, axleClass: 1 },
        { id: 'sprinter_minibus', name: 'Sprinter 317 CDI Minibüs (2. Sınıf Aks)', fuel: 'motorin', city: 10.6, highway: 8.2, combined: 9.2, axleClass: 2 }
      ]
    }
  },
  'BMW': {
    '3 Serisi / 5 Serisi / 1 Serisi / X1': {
      '2012–2026': [
        { id: 'bmw_320i_g20', name: '320i Sedan 1.6 Turbo 170 HP (ZF8)', fuel: 'benzin', city: 8.5, highway: 5.6, combined: 6.8, axleClass: 1 },
        { id: 'bmw_320d_f30', name: '320d 2.0 Dizel 184/190 HP (ZF8)', fuel: 'motorin', city: 5.8, highway: 4.2, combined: 4.8, axleClass: 1 },
        { id: 'bmw_520i_g30', name: '520i 1.6 Turbo 170 HP (ZF8)', fuel: 'benzin', city: 8.9, highway: 5.9, combined: 7.1, axleClass: 1 }
      ]
    }
  },
  'Audi': {
    'A3 / A4 / A6 / Q3': {
      '2013–2026': [
        { id: 'audi_a3_35tfsi', name: 'A3 Sedan 35 TFSI 150 HP (S tronic)', fuel: 'benzin', city: 6.8, highway: 4.7, combined: 5.5, axleClass: 1 },
        { id: 'audi_a4_40tdi', name: 'A4 40 TDI 204 HP (S tronic)', fuel: 'motorin', city: 6.0, highway: 4.4, combined: 5.0, axleClass: 1 },
        { id: 'audi_q3_35tfsi', name: 'Q3 35 TFSI 150 HP (S tronic)', fuel: 'benzin', city: 7.9, highway: 5.6, combined: 6.5, axleClass: 1 }
      ]
    }
  },
  'Nissan': {
    'Qashqai / Juke / X-Trail': {
      '2014–2026': [
        { id: 'qashqai_13_mhev', name: 'Qashqai 1.3 DIG-T Mild Hybrid 158 HP (X-Tronic)', fuel: 'benzin', city: 7.8, highway: 5.5, combined: 6.4, axleClass: 1 },
        { id: 'qashqai_epower', name: 'Qashqai e-POWER 190 HP (Elektrik Çekişli Hibrit)', fuel: 'benzin', city: 5.1, highway: 5.8, combined: 5.4, axleClass: 1 },
        { id: 'qashqai_15_dci', name: 'Qashqai 1.5 dCi 115 HP (DCT)', fuel: 'motorin', city: 5.3, highway: 4.2, combined: 4.6, axleClass: 1 }
      ]
    }
  },
  'Kia': {
    'Sportage / Stonic / Ceed / Rio': {
      '2015–2026': [
        { id: 'sportage_16_crdi', name: 'Sportage 1.6 CRDi 136 HP (DCT)', fuel: 'motorin', city: 6.2, highway: 4.9, combined: 5.4, axleClass: 1 },
        { id: 'sportage_16_tgdi', name: 'Sportage 1.6 T-GDI Mild Hybrid 150 HP (DCT)', fuel: 'benzin', city: 8.2, highway: 5.9, combined: 6.8, axleClass: 1 },
        { id: 'stonic_14_mpi', name: 'Stonic 1.4 MPI 100 HP (Otomatik)', fuel: 'benzin', city: 7.7, highway: 5.2, combined: 6.2, axleClass: 1 }
      ]
    }
  },
  'Seat / Cupra': {
    'Leon / Ibiza / Ateca / Formentor': {
      '2014–2026': [
        { id: 'leon_15_etsi', name: 'Leon 1.5 eTSI 150 HP (DSG)', fuel: 'benzin', city: 6.7, highway: 4.6, combined: 5.4, axleClass: 1 },
        { id: 'formentor_15_tsi', name: 'Cupra Formentor 1.5 TSI 150 HP (DSG)', fuel: 'benzin', city: 7.7, highway: 5.4, combined: 6.3, axleClass: 1 }
      ]
    }
  },
  'Volvo': {
    'XC40 / XC60 / S60 / S90': {
      '2015–2026': [
        { id: 'xc40_t3_b4', name: 'XC40 B4 Mild Hybrid 197 HP (Geartronic)', fuel: 'benzin', city: 8.5, highway: 6.0, combined: 7.0, axleClass: 1 },
        { id: 's90_b5_d5', name: 'S90 B5 Dizel Mild Hybrid 235 HP (AWD)', fuel: 'motorin', city: 6.6, highway: 4.8, combined: 5.5, axleClass: 1 }
      ]
    }
  },
  'Suzuki / MG': {
    'Vitara / S-Cross / MG4 / ZS': {
      '2018–2026': [
        { id: 'vitara_14_hybrid', name: 'Suzuki Vitara 1.4 Boosterjet Hybrid 129 HP', fuel: 'benzin', city: 6.2, highway: 4.8, combined: 5.4, axleClass: 1 },
        { id: 'mg4_ev', name: 'MG4 Electric Comfort/Luxury (64 kWh)', fuel: 'elektrik_dc', city: 14.6, highway: 17.2, combined: 15.9, batteryKwh: 64.0, axleClass: 1 }
      ]
    }
  },

  // ==========================================================================
  // POPÜLER KAMYON & ÇEKİCİ (TIR) MODELLERİ — YÜK & AĞIR VASITA LASTİK DESTEKLİ
  // ==========================================================================
  'Ford Trucks (Kamyon/TIR)': {
    'F-MAX 500 Çekici (TIR)': {
      '2019–2026 (4×2 + 3 Dingil Dorse)': [
        {
          id: 'ford_fmax_500',
          name: 'F-MAX 12.7L Ecotorq 500 HP (Otomatik · 12 Lastik)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 27.5,
          highway: 22.5,
          combined: 24.5,
          maxPayloadTons: 26,
          defaultPayloadTons: 18,
          extraLPerTon: 0.42,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16500,
          tireLifeKm: 135000,
          marketPrice: 6850000,
          maintenanceCost: 48000,
          maintenanceIntervalKm: 40000,
          axleClass: 5
        },
        {
          id: 'ford_1848t',
          name: '1848T / 1842T Çekici 480 HP (12 Lastik)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 28.2,
          highway: 23.0,
          combined: 25.0,
          maxPayloadTons: 26,
          defaultPayloadTons: 18,
          extraLPerTon: 0.44,
          tireSize: '315/80 R22.5 (Ağır Yük Kamyon)',
          tireCount: 12,
          tireUnitPrice: 17200,
          tireLifeKm: 130000,
          marketPrice: 5400000,
          maintenanceCost: 45000,
          maintenanceIntervalKm: 40000,
          axleClass: 5
        }
      ]
    },
    '2533 / 3233S Kırkayak Kamyon': {
      '2016–2026 (6×2 / 8×2 Kamyon)': [
        {
          id: 'ford_3233s_kirkayak',
          name: '3233S Kırkayak 330 HP (10 Lastik · 4. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 26.2,
          highway: 21.4,
          combined: 23.4,
          maxPayloadTons: 20,
          defaultPayloadTons: 14,
          extraLPerTon: 0.48,
          tireSize: '315/80 R22.5 (Ağır Yük Kamyon)',
          tireCount: 10,
          tireUnitPrice: 17200,
          tireLifeKm: 125000,
          marketPrice: 4950000,
          maintenanceCost: 39000,
          maintenanceIntervalKm: 35000,
          axleClass: 4
        },
        {
          id: 'ford_2533_6x2',
          name: '2533 6×2 On Teker Kamyon (10 Lastik · 3. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 24.8,
          highway: 20.2,
          combined: 22.0,
          maxPayloadTons: 16,
          defaultPayloadTons: 10,
          extraLPerTon: 0.50,
          tireSize: '315/80 R22.5 (Ağır Yük Kamyon)',
          tireCount: 10,
          tireUnitPrice: 17200,
          tireLifeKm: 125000,
          marketPrice: 4250000,
          maintenanceCost: 36000,
          maintenanceIntervalKm: 35000,
          axleClass: 3
        }
      ]
    }
  },

  'Mercedes-Benz Kamyon': {
    'Actros 1848 / 1851 LS (TIR)': {
      '2018–2026 (MP5 / MP4 Çekici)': [
        {
          id: 'mb_actros_1848',
          name: 'Actros 1848 LS 480 HP (PowerShift · 12 Lastik)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 26.8,
          highway: 21.8,
          combined: 23.8,
          maxPayloadTons: 26,
          defaultPayloadTons: 18,
          extraLPerTon: 0.40,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16800,
          tireLifeKm: 140000,
          marketPrice: 7600000,
          maintenanceCost: 52000,
          maintenanceIntervalKm: 45000,
          axleClass: 5
        },
        {
          id: 'mb_actros_1851',
          name: 'Actros 1851 LS 510 HP (GigaSpace · 12 Lastik)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 27.2,
          highway: 22.1,
          combined: 24.1,
          maxPayloadTons: 26,
          defaultPayloadTons: 20,
          extraLPerTon: 0.39,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16800,
          tireLifeKm: 140000,
          marketPrice: 8100000,
          maintenanceCost: 54000,
          maintenanceIntervalKm: 45000,
          axleClass: 5
        }
      ]
    },
    'Axor 1840 / 3240 & Atego': {
      '2012–2026 (Dağıtım & Şantiye)': [
        {
          id: 'mb_axor_3240',
          name: 'Axor 3240 Kırkayak 400 HP (10 Lastik · 4. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 28.8,
          highway: 23.6,
          combined: 25.8,
          maxPayloadTons: 22,
          defaultPayloadTons: 15,
          extraLPerTon: 0.46,
          tireSize: '315/80 R22.5 (Ağır Yük Kamyon)',
          tireCount: 10,
          tireUnitPrice: 17200,
          tireLifeKm: 120000,
          marketPrice: 4800000,
          maintenanceCost: 42000,
          maintenanceIntervalKm: 35000,
          axleClass: 4
        },
        {
          id: 'mb_atego_1518',
          name: 'Atego 1518 / 1621 Dağıtım Kamyonu (6 Lastik · 2. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 19.5,
          highway: 15.8,
          combined: 17.4,
          maxPayloadTons: 10,
          defaultPayloadTons: 6,
          extraLPerTon: 0.55,
          tireSize: '285/70 R19.5 (Dağıtım Kamyonu)',
          tireCount: 6,
          tireUnitPrice: 11800,
          tireLifeKm: 110000,
          marketPrice: 3650000,
          maintenanceCost: 28000,
          maintenanceIntervalKm: 30000,
          axleClass: 2
        }
      ]
    }
  },

  'Scania (TIR / Çekici)': {
    'R450 / S500 Super': {
      '2018–2026 (Yeni Nesil Çekici)': [
        {
          id: 'scania_r450_super',
          name: 'Scania R450 Super 450 HP (Opticruise · 12 Lastik)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 25.8,
          highway: 21.0,
          combined: 22.9,
          maxPayloadTons: 26,
          defaultPayloadTons: 18,
          extraLPerTon: 0.39,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16800,
          tireLifeKm: 145000,
          marketPrice: 8200000,
          maintenanceCost: 55000,
          maintenanceIntervalKm: 45000,
          axleClass: 5
        },
        {
          id: 'scania_s500',
          name: 'Scania S500 Highline 500 HP (12 Lastik)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 26.5,
          highway: 21.6,
          combined: 23.5,
          maxPayloadTons: 26,
          defaultPayloadTons: 20,
          extraLPerTon: 0.40,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16800,
          tireLifeKm: 145000,
          marketPrice: 8900000,
          maintenanceCost: 58000,
          maintenanceIntervalKm: 45000,
          axleClass: 5
        }
      ]
    }
  },

  'Volvo Trucks (TIR)': {
    'FH 500 / FH 460 I-Save': {
      '2018–2026 (4×2 Çekici)': [
        {
          id: 'volvo_fh500_isave',
          name: 'Volvo FH 500 I-Save (I-Shift · 12 Lastik)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 26.0,
          highway: 21.2,
          combined: 23.1,
          maxPayloadTons: 26,
          defaultPayloadTons: 18,
          extraLPerTon: 0.39,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16800,
          tireLifeKm: 145000,
          marketPrice: 8450000,
          maintenanceCost: 56000,
          maintenanceIntervalKm: 45000,
          axleClass: 5
        }
      ]
    }
  },

  'MAN / DAF / Iveco / Isuzu (Kamyon)': {
    'TGX / XF / S-Way / NPR': {
      '2017–2026 (Çekici & Kamyon)': [
        {
          id: 'man_tgx_18470',
          name: 'MAN TGX 18.470 / 18.510 Çekici (12 Lastik · 5. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 26.4,
          highway: 21.5,
          combined: 23.4,
          maxPayloadTons: 26,
          defaultPayloadTons: 18,
          extraLPerTon: 0.40,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16500,
          tireLifeKm: 140000,
          marketPrice: 7450000,
          maintenanceCost: 50000,
          maintenanceIntervalKm: 45000,
          axleClass: 5
        },
        {
          id: 'daf_xf_480',
          name: 'DAF XF 480 / XG 530 Çekici (12 Lastik · 5. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 26.2,
          highway: 21.4,
          combined: 23.3,
          maxPayloadTons: 26,
          defaultPayloadTons: 18,
          extraLPerTon: 0.40,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16500,
          tireLifeKm: 140000,
          marketPrice: 7300000,
          maintenanceCost: 49000,
          maintenanceIntervalKm: 45000,
          axleClass: 5
        },
        {
          id: 'iveco_sway_490',
          name: 'Iveco S-Way 490 Çekici (12 Lastik · 5. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 26.8,
          highway: 21.9,
          combined: 23.8,
          maxPayloadTons: 26,
          defaultPayloadTons: 18,
          extraLPerTon: 0.41,
          tireSize: '315/70 R22.5 (TIR / Çekici)',
          tireCount: 12,
          tireUnitPrice: 16500,
          tireLifeKm: 135000,
          marketPrice: 6900000,
          maintenanceCost: 47000,
          maintenanceIntervalKm: 40000,
          axleClass: 5
        },
        {
          id: 'isuzu_npr10_long',
          name: 'Isuzu NPR 8 / NPR 10 Long Kamyon (6 Lastik · 2. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'truck',
          city: 15.8,
          highway: 12.6,
          combined: 14.0,
          maxPayloadTons: 6.5,
          defaultPayloadTons: 4,
          extraLPerTon: 0.62,
          tireSize: '215/75 R17.5 (Kamyonet / Midibüs)',
          tireCount: 6,
          tireUnitPrice: 7400,
          tireLifeKm: 95000,
          marketPrice: 2450000,
          maintenanceCost: 19500,
          maintenanceIntervalKm: 20000,
          axleClass: 2
        }
      ]
    }
  },

  // ==========================================================================
  // POPÜLER OTOBÜS & MİDİBÜS MODELLERİ — YOLCU/BAGAJ YÜKÜ & LASTİK DESTEKLİ
  // ==========================================================================
  'Mercedes-Benz Otobüs': {
    'Travego 16 SHD / Tourismo 16': {
      '2018–2026 (Şehirler Arası Turizm Otobüsü)': [
        {
          id: 'mb_travego_16_shd',
          name: 'Travego 16 SHD 428 HP (46+1 · 6 Lastik · 3. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'bus',
          city: 27.5,
          highway: 22.6,
          combined: 24.4,
          maxPayloadTons: 5.0,
          defaultPayloadTons: 3.5,
          extraLPerTon: 0.72,
          seatCapacity: 46,
          tireSize: '295/80 R22.5 (Şehirler Arası Otobüs)',
          tireCount: 6,
          tireUnitPrice: 15800,
          tireLifeKm: 130000,
          marketPrice: 14800000,
          maintenanceCost: 62000,
          maintenanceIntervalKm: 40000,
          axleClass: 3
        },
        {
          id: 'mb_tourismo_16_rhd',
          name: 'Tourismo 16 RHD 428 HP (50+1 · 6 Lastik · 3. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'bus',
          city: 27.0,
          highway: 22.2,
          combined: 24.0,
          maxPayloadTons: 5.4,
          defaultPayloadTons: 3.8,
          extraLPerTon: 0.72,
          seatCapacity: 50,
          tireSize: '295/80 R22.5 (Şehirler Arası Otobüs)',
          tireCount: 6,
          tireUnitPrice: 15800,
          tireLifeKm: 130000,
          marketPrice: 13900000,
          maintenanceCost: 58000,
          maintenanceIntervalKm: 40000,
          axleClass: 3
        }
      ]
    }
  },

  'Setra / MAN Otobüs': {
    'S 516 HDH / Lion\'s Coach': {
      '2018–2026 (Uzun Yol Otobüs)': [
        {
          id: 'setra_s516_hdh',
          name: 'Setra S 516 HDH 476 HP (50+1 · 8 Lastik · 3. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'bus',
          city: 28.4,
          highway: 23.2,
          combined: 25.1,
          maxPayloadTons: 5.5,
          defaultPayloadTons: 4.0,
          extraLPerTon: 0.70,
          seatCapacity: 50,
          tireSize: '295/80 R22.5 (Şehirler Arası Otobüs)',
          tireCount: 8,
          tireUnitPrice: 15800,
          tireLifeKm: 135000,
          marketPrice: 16200000,
          maintenanceCost: 68000,
          maintenanceIntervalKm: 45000,
          axleClass: 3
        },
        {
          id: 'man_lions_coach',
          name: 'MAN Lion\'s Coach 470 HP (50+1 · 6 Lastik · 3. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'bus',
          city: 26.8,
          highway: 22.0,
          combined: 23.8,
          maxPayloadTons: 5.4,
          defaultPayloadTons: 3.8,
          extraLPerTon: 0.72,
          seatCapacity: 50,
          tireSize: '295/80 R22.5 (Şehirler Arası Otobüs)',
          tireCount: 6,
          tireUnitPrice: 15800,
          tireLifeKm: 130000,
          marketPrice: 13500000,
          maintenanceCost: 56000,
          maintenanceIntervalKm: 40000,
          axleClass: 3
        }
      ]
    }
  },

  'Temsa / Otokar / Isuzu (Otobüs & Midibüs)': {
    'Maraton / Safir / Sultan / Novo': {
      '2016–2026 (Otobüs & Servis Midibüs)': [
        {
          id: 'temsa_maraton_13',
          name: 'Temsa Maraton 13 / Safir Plus (46+1 · 6 Lastik · 3. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'bus',
          city: 26.5,
          highway: 21.8,
          combined: 23.5,
          maxPayloadTons: 5.0,
          defaultPayloadTons: 3.5,
          extraLPerTon: 0.72,
          seatCapacity: 46,
          tireSize: '295/80 R22.5 (Şehirler Arası Otobüs)',
          tireCount: 6,
          tireUnitPrice: 15800,
          tireLifeKm: 125000,
          marketPrice: 11800000,
          maintenanceCost: 52000,
          maintenanceIntervalKm: 40000,
          axleClass: 3
        },
        {
          id: 'temsa_prestij_sx',
          name: 'Temsa Prestij SX (29+1 Midibüs · 6 Lastik · 2. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'bus',
          city: 17.5,
          highway: 14.2,
          combined: 15.6,
          maxPayloadTons: 3.0,
          defaultPayloadTons: 2.0,
          extraLPerTon: 0.85,
          seatCapacity: 29,
          tireSize: '215/75 R17.5 (Kamyonet / Midibüs)',
          tireCount: 6,
          tireUnitPrice: 7400,
          tireLifeKm: 100000,
          marketPrice: 4450000,
          maintenanceCost: 26000,
          maintenanceIntervalKm: 25000,
          axleClass: 2
        },
        {
          id: 'otokar_sultan_mega',
          name: 'Otokar Sultan Mega / Doruk T (35+1 · 6 Lastik · 2. Sınıf)',
          fuel: 'motorin',
          vehicleType: 'bus',
          city: 18.8,
          highway: 15.0,
          combined: 16.5,
          maxPayloadTons: 3.6,
          defaultPayloadTons: 2.5,
          extraLPerTon: 0.82,
          seatCapacity: 35,
          tireSize: '235/75 R17.5 (Midibüs / Sultan)',
          tireCount: 6,
          tireUnitPrice: 8200,
          tireLifeKm: 105000,
          marketPrice: 4950000,
          maintenanceCost: 29000,
          maintenanceIntervalKm: 25000,
          axleClass: 2
        },
        {
          id: 'isuzu_novo_lux',
          name: 'Anadolu Isuzu Novo Lux / Turquoise (29+1 · 6 Lastik)',
          fuel: 'motorin',
          vehicleType: 'bus',
          city: 17.2,
          highway: 13.8,
          combined: 15.2,
          maxPayloadTons: 3.0,
          defaultPayloadTons: 2.0,
          extraLPerTon: 0.85,
          seatCapacity: 29,
          tireSize: '215/75 R17.5 (Kamyonet / Midibüs)',
          tireCount: 6,
          tireUnitPrice: 7400,
          tireLifeKm: 100000,
          marketPrice: 4350000,
          maintenanceCost: 25000,
          maintenanceIntervalKm: 25000,
          axleClass: 2
        }
      ]
    }
  }
};

// 2006–2026 ek modelleri mevcut markalara ve yeni markalara birleştir (Fiesta, EV, Kamyonet, Motosiklet)
Object.entries(EXTRA_MODELS_FOR_EXISTING_BRANDS).forEach(([brandName, extraModels]) => {
  if (!VEHICLE_DATABASE[brandName]) {
    VEHICLE_DATABASE[brandName] = {};
  }
  Object.entries(extraModels).forEach(([modelName, yearsObj]) => {
    VEHICLE_DATABASE[brandName][modelName] = {
      ...(VEHICLE_DATABASE[brandName][modelName] || {}),
      ...yearsObj
    };
  });
});

Object.entries(EXTRA_BRANDS_DATABASE).forEach(([brandName, modelsObj]) => {
  VEHICLE_DATABASE[brandName] = {
    ...(VEHICLE_DATABASE[brandName] || {}),
    ...modelsObj
  };
});

export const VEHICLE_BRAND_CATEGORIES = {
  ev: EXTRA_BRAND_CATEGORY_LISTS.ev,
  van: EXTRA_BRAND_CATEGORY_LISTS.van,
  moto: EXTRA_BRAND_CATEGORY_LISTS.moto,
  truck: [
    'Ford Trucks (Kamyon/TIR)',
    'Mercedes-Benz Kamyon',
    'Scania (TIR / Çekici)',
    'Volvo Trucks (TIR)',
    'MAN / DAF / Iveco / Isuzu (Kamyon)'
  ],
  bus: [
    'Mercedes-Benz Otobüs',
    'Setra / MAN Otobüs',
    'Temsa / Otokar / Isuzu (Otobüs & Midibüs)'
  ]
};

export const TIRE_CATALOG = [
  ...EXTRA_TIRE_PRESETS,
  { size: '185/65 R15', label: '185/65 R15 (Ekonomik Binek)', unitPrice: 3250, count: 4, lifeKm: 45000, category: 'car' },
  { size: '205/55 R16', label: '205/55 R16 (C-Sedan / HB)', unitPrice: 4150, count: 4, lifeKm: 45000, category: 'car' },
  { size: '215/55 R17', label: '215/55 R17 (Crossover)', unitPrice: 5650, count: 4, lifeKm: 45000, category: 'car' },
  { size: '225/45 R17', label: '225/45 R17 (Sport / D-Seg)', unitPrice: 4850, count: 4, lifeKm: 42000, category: 'car' },
  { size: '235/50 R19 (SUV/EV)', label: '235/50 R19 (SUV / Togg / EV)', unitPrice: 8950, count: 4, lifeKm: 45000, category: 'car' },
  { size: '215/75 R17.5 (Kamyonet / Midibüs)', label: '215/75 R17.5 (Isuzu NPR / Prestij / Novo — 6 Lastik)', unitPrice: 7400, count: 6, lifeKm: 100000, category: 'heavy' },
  { size: '235/75 R17.5 (Midibüs / Sultan)', label: '235/75 R17.5 (Otokar Sultan / Doruk — 6 Lastik)', unitPrice: 8200, count: 6, lifeKm: 105000, category: 'heavy' },
  { size: '285/70 R19.5 (Dağıtım Kamyonu)', label: '285/70 R19.5 (Mercedes Atego — 6 Lastik)', unitPrice: 11800, count: 6, lifeKm: 110000, category: 'heavy' },
  { size: '295/80 R22.5 (Şehirler Arası Otobüs)', label: '295/80 R22.5 (Travego / Tourismo / Setra / MAN — 6 Lastik)', unitPrice: 15800, count: 6, lifeKm: 130000, category: 'bus' },
  { size: '315/70 R22.5 (TIR / Çekici)', label: '315/70 R22.5 (F-MAX / Actros / Scania / Volvo — 12 Lastik)', unitPrice: 16500, count: 12, lifeKm: 140000, category: 'truck' },
  { size: '315/80 R22.5 (Ağır Yük Kamyon)', label: '315/80 R22.5 (Kırkayak / Axor / Şantiye — 10 Lastik)', unitPrice: 17200, count: 10, lifeKm: 125000, category: 'truck' }
];

export function getAllVehicleCatalogEntries() {
  const entries = [];
  Object.entries(VEHICLE_DATABASE).forEach(([brand, models]) => {
    Object.entries(models).forEach(([model, years]) => {
      Object.entries(years).forEach(([yearGroup, engines]) => {
        engines.forEach((engine) => {
          entries.push({
            brand,
            model,
            yearGroup,
            engine,
            searchText: `${brand} ${model} ${yearGroup} ${engine.name} ${engine.fuel}`.toLocaleLowerCase('tr-TR')
          });
        });
      });
    });
  });
  return entries;
}


