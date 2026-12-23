// ============================================================================
// TÜRKİYE ŞEHİR İÇİ METRO, OTOBÜS, VAPUR, MİNİBÜS/DOLMUŞ HATLARI,
// SEFER SIKLIKLARI & 2026 İNDİ-BİNDİ / AKTARMA TARİFELERİ VERİTABANI
// ============================================================================

export const URBAN_TRANSIT_DATABASE = {
  İstanbul: {
    cardName: 'İstanbulkart',
    transferRule: '120 dk içinde 5 aktarmaya kadar indirimli',
    fares: {
      metroFull: 46.2,
      metroStudent: 22.55,
      busFull: 46.2,
      busStudent: 22.55,
      transfer1: 33.05,
      transfer2: 25.1,
      ferryFull: 51.5,
      ferryStudent: 25.0,
      minibusShort: 32, // İndi-bindi (0-4 km)
      minibusMid: 36,   // 4-8 km
      minibusLong: 42,  // 8+ km
      minibusStudent: 22,
      taxiBase: 48,
      taxiPerKm: 36,
      taxiMinFare: 175, // İndi-bindi taban
      prParkingFee: 110,
      paidParkingHourly: 140
    },
    metroLines: [
      { code: 'M2', name: 'Yenikapı – Taksim – Hacıosman', freqMin: 4, hours: '06:00 – 00:00 (Hafta sonu 24 sa)', fare: 46.2, lat: 41.0369, lng: 28.985 },
      { code: 'M4', name: 'Kadıköy – Kartal – Sabiha Gökçen', freqMin: 5, hours: '06:00 – 00:00', fare: 46.2, lat: 40.9904, lng: 29.0226 },
      { code: 'Marmaray', name: 'Halkalı – Yenikapı – Ayrılık Çeşmesi – Gebze', freqMin: 8, hours: '06:00 – 23:30', fare: 68.5, lat: 41.0055, lng: 28.9518 },
      { code: 'M1A/B', name: 'Yenikapı – Otogar – Kirazlı / Bakırköy', freqMin: 5, hours: '06:00 – 00:00', fare: 46.2, lat: 41.0135, lng: 28.9212 },
      { code: 'M5', name: 'Üsküdar – Ümraniye – Samandıra', freqMin: 5, hours: '06:00 – 00:00', fare: 46.2, lat: 41.0255, lng: 29.0156 },
      { code: 'M7', name: 'Yıldız – Mecidiyeköy – Mahmutbey', freqMin: 6, hours: '06:00 – 00:00', fare: 46.2, lat: 41.0662, lng: 28.9922 },
      { code: 'T1', name: 'Kabataş – Eminönü – Zeytinburnu – Bağcılar Tramvay', freqMin: 4, hours: '06:00 – 00:00', fare: 46.2, lat: 41.0165, lng: 28.9712 },
      { code: '34AS', name: 'Metrobüs (Avcılar – Zincirlikuyu – Söğütlüçeşme)', freqMin: 2, hours: '7/24 Kesintisiz', fare: 68.5, lat: 41.0672, lng: 29.0052 }
    ],
    busLines: [
      { code: '16D', name: 'Altkaynarca – Pendik – Kadıköy (İETT)', freqMin: 10, hours: '06:00 – 23:30', fare: 46.2 },
      { code: '19F', name: 'Fındıklı – Ataşehir – Kadıköy (İETT)', freqMin: 12, hours: '06:00 – 23:45', fare: 46.2 },
      { code: '500T', name: 'Tuzla – Levent – Cevizlibağ (Ekspres)', freqMin: 8, hours: '05:45 – 23:30', fare: 92.4 },
      { code: 'E-10', name: 'Sabiha Gökçen – Kurtköy – Kadıköy', freqMin: 15, hours: '06:00 – 00:30', fare: 92.4 },
      { code: 'DT1', name: 'Ortaköy – Beşiktaş – Taksim', freqMin: 8, hours: '06:15 – 23:45', fare: 46.2 },
      { code: '46Ç', name: 'Kağıthane – Şişli – Eminönü', freqMin: 10, hours: '06:00 – 23:30', fare: 46.2 }
    ],
    ferryLines: [
      { code: 'ŞH-KK', name: 'Kadıköy ↔ Karaköy / Eminönü (Şehir Hatları)', freqMin: 15, hours: '06:45 – 23:30', fare: 51.5, lat: 40.9929, lng: 29.0235 },
      { code: 'ŞH-KB', name: 'Kadıköy ↔ Beşiktaş (Şehir Hatları / Turyol)', freqMin: 20, hours: '07:00 – 23:00', fare: 51.5, lat: 41.0414, lng: 29.0072 },
      { code: 'ŞH-ÜB', name: 'Üsküdar ↔ Beşiktaş / Kabataş Motor & Vapur', freqMin: 12, hours: '06:30 – 23:45', fare: 46.2, lat: 41.0268, lng: 29.0149 },
      { code: 'ŞH-BA', name: 'Bostancı ↔ Kabataş / Adalar', freqMin: 30, hours: '07:15 – 22:00', fare: 62.0, lat: 40.9515, lng: 29.0942 }
    ],
    minibusLines: [
      { code: 'MNB-1', name: 'Kadıköy – Bostancı – Pendik Minibüs Caddesi', freqMin: 3, hours: '05:30 – 00:30', shortFare: 32, longFare: 42 },
      { code: 'MNB-2', name: 'Beşiktaş – Sarıyer / Levent Minibüs', freqMin: 4, hours: '06:00 – 00:00', shortFare: 32, longFare: 40 },
      { code: 'DLM-1', name: 'Kadıköy – Taksim / Beşiktaş – Taksim Sarı Dolmuş', freqMin: 5, hours: '06:00 – 02:00', shortFare: 55, longFare: 62 },
      { code: 'MNB-3', name: 'Bakırköy – Şirinevler – Yenibosna – Avcılar', freqMin: 4, hours: '05:45 – 00:00', shortFare: 32, longFare: 42 }
    ]
  },

  Bursa: {
    cardName: 'BursaKart (BURULAŞ)',
    transferRule: '75 dk içinde 1. aktarma indirimli (25 ₺)',
    fares: {
      metroFull: 50.0,
      metroStudent: 18.0,
      busFull: 48.0,
      busStudent: 18.0,
      transfer1: 25.0,
      transfer2: 20.0,
      ferryFull: 720.0,
      ferryStudent: 580.0,
      minibusShort: 30, // İndi-bindi
      minibusMid: 35,
      minibusLong: 45,
      minibusStudent: 20,
      taxiBase: 40,
      taxiPerKm: 34,
      taxiMinFare: 150, // İndi-bindi taban
      prParkingFee: 55,
      paidParkingHourly: 65
    },
    metroLines: [
      { code: 'M2', name: 'BursaRay M2 (Üniversite – Ataevler – Heykel – Kestel)', freqMin: 6, hours: '06:00 – 00:15', fare: 50.0, lat: 40.2195, lng: 28.9665 },
      { code: 'M1', name: 'BursaRay M1 (Emek – Geçit – Acemler – Arabayatağı)', freqMin: 7, hours: '06:00 – 00:15', fare: 50.0, lat: 40.2112, lng: 29.0125 },
      { code: 'T1', name: 'Heykel – Altıparmak – Kent Meydanı Ring Tramvay', freqMin: 8, hours: '07:00 – 23:00', fare: 32.0, lat: 40.1835, lng: 29.0645 },
      { code: 'T2', name: 'Kent Meydanı – Terminal (İstanbul Yolu Tramvay)', freqMin: 10, hours: '06:30 – 23:30', fare: 32.0, lat: 40.2285, lng: 29.0612 }
    ],
    busLines: [
      { code: 'B/35', name: 'Ataevler – FSM – BursaRay Besleme (BURULAŞ)', freqMin: 10, hours: '06:15 – 23:30', fare: 38.0 },
      { code: 'B/36', name: 'Özlüce – Yüzüncüyıl – BursaRay İstasyonu', freqMin: 12, hours: '06:15 – 23:30', fare: 38.0 },
      { code: '38', name: 'Bursa Terminal – Kent Meydanı – Heykel', freqMin: 8, hours: '06:00 – 00:00', fare: 48.0 },
      { code: '97/G', name: 'Görükle – Özlüce – Ataevler – Terminal', freqMin: 15, hours: '06:00 – 23:15', fare: 48.0 },
      { code: '1/M', name: 'Mudanya – Güzelyalı – Emek BursaRay', freqMin: 15, hours: '06:15 – 23:30', fare: 56.0 },
      { code: '43/H', name: 'Üniversite – Beşevler – Heykel', freqMin: 12, hours: '06:30 – 23:00', fare: 48.0 }
    ],
    ferryLines: [
      { code: 'BUDO', name: 'Mudanya İskelesi ↔ İstanbul Eminönü/Sirkeci', freqMin: 90, hours: '07:00 – 21:00', fare: 720.0, lat: 40.3761, lng: 28.8828 },
      { code: 'İDO', name: 'Güzelyalı İskelesi ↔ Yenikapı / Kadıköy', freqMin: 120, hours: '07:30 – 20:30', fare: 750.0, lat: 40.3489, lng: 28.9214 }
    ],
    minibusLines: [
      { code: 'DLM-N', name: 'Nilüfer (Beşevler / Ataevler) – Çekirge – Heykel', freqMin: 4, hours: '06:00 – 23:30', shortFare: 30, longFare: 35 },
      { code: 'DLM-E', name: 'Emek – Hürriyet – Altıparmak – Heykel Dolmuş', freqMin: 5, hours: '06:00 – 23:30', shortFare: 30, longFare: 35 },
      { code: 'MNB-M', name: 'Bursa – Bademli – Mudanya / Güzelyalı Minibüs', freqMin: 10, hours: '06:30 – 23:00', shortFare: 35, longFare: 45 },
      { code: 'DLM-Y', name: 'Yıldırım – Erikli – Millet – Heykel Dolmuş', freqMin: 5, hours: '06:00 – 23:00', shortFare: 30, longFare: 35 }
    ]
  },

  Ankara: {
    cardName: 'BaşkentKart (EGO)',
    transferRule: '75 dk içinde aktarma %50 indirimli (16 ₺)',
    fares: {
      metroFull: 32.0,
      metroStudent: 16.0,
      busFull: 32.0,
      busStudent: 16.0,
      transfer1: 16.0,
      transfer2: 16.0,
      ferryFull: 0,
      ferryStudent: 0,
      minibusShort: 30,
      minibusMid: 33,
      minibusLong: 38,
      minibusStudent: 20,
      taxiBase: 38,
      taxiPerKm: 32,
      taxiMinFare: 140,
      prParkingFee: 60,
      paidParkingHourly: 85
    },
    metroLines: [
      { code: 'M1-M2', name: 'Kızılay – Batıkent – Çayyolu – Koru Metro', freqMin: 5, hours: '06:00 – 00:00', fare: 32.0, lat: 39.9208, lng: 32.8541 },
      { code: 'M3', name: 'Batıkent – Eryaman – OSB Törekent Metro', freqMin: 7, hours: '06:00 – 00:00', fare: 32.0, lat: 39.9685, lng: 32.7312 },
      { code: 'M4', name: 'Kızılay – AKM – Etlik – Keçiören Metro', freqMin: 7, hours: '06:00 – 00:00', fare: 32.0, lat: 39.9765, lng: 32.8452 },
      { code: 'A1', name: 'Ankaray (AŞTİ – Kızılay – Dikimevi)', freqMin: 5, hours: '06:00 – 00:00', fare: 32.0, lat: 39.9182, lng: 32.8128 },
      { code: 'B1', name: 'Başkentray (Sincan – Ankara Gar – Kayaş)', freqMin: 15, hours: '06:00 – 23:15', fare: 32.0, lat: 39.9362, lng: 32.8448 }
    ],
    busLines: [
      { code: '442', name: 'AŞTİ – Kızılay – Esenboğa Havalimanı (EGO)', freqMin: 20, hours: '05:30 – 00:00', fare: 95.0 },
      { code: '114', name: 'Kırkkonaklar – Kızılay – Ulus (EGO)', freqMin: 10, hours: '06:00 – 23:30', fare: 32.0 },
      { code: '220', name: 'Batıkent – Yenimahalle – Kızılay', freqMin: 12, hours: '06:00 – 23:30', fare: 32.0 },
      { code: '413', name: 'Altınpark – Çankaya – Atakule', freqMin: 10, hours: '06:00 – 23:45', fare: 32.0 }
    ],
    ferryLines: [],
    minibusLines: [
      { code: 'DLM-K', name: 'Kızılay – Tunalı – Çankaya – Yıldız Dolmuş', freqMin: 3, hours: '06:00 – 00:00', shortFare: 30, longFare: 35 },
      { code: 'DLM-B', name: 'Ulus – Demetevler – Batıkent – Ostim Dolmuş', freqMin: 4, hours: '06:00 – 23:30', shortFare: 30, longFare: 38 },
      { code: 'DLM-E', name: 'Kızılay – Etlik – Keçiören Dolmuş', freqMin: 4, hours: '06:00 – 23:30', shortFare: 30, longFare: 35 }
    ]
  },

  İzmir: {
    cardName: 'İzmirim Kart (ESHOT / İZDENİZ)',
    transferRule: '90 dakika içinde tüm aktarmalar ÜCRETSİZ (0 ₺)!',
    fares: {
      metroFull: 30.0,
      metroStudent: 14.0,
      busFull: 30.0,
      busStudent: 14.0,
      transfer1: 0.0, // İzmir 90 dakika ücretsiz aktarma!
      transfer2: 0.0,
      ferryFull: 30.0,
      ferryStudent: 14.0,
      minibusShort: 28,
      minibusMid: 32,
      minibusLong: 36,
      minibusStudent: 20,
      taxiBase: 38,
      taxiPerKm: 33,
      taxiMinFare: 140,
      prParkingFee: 70,
      paidParkingHourly: 85
    },
    metroLines: [
      { code: 'M1', name: 'İzmir Metro (Narlıdere – Fahrettin Altay – Konak – Evka 3)', freqMin: 4, hours: '06:00 – 00:20', fare: 30.0, lat: 38.4192, lng: 27.1287 },
      { code: 'İZBAN', name: 'Aliağa – Karşıyaka – Alsancak – Havalimanı – Cumaovası', freqMin: 12, hours: '05:30 – 00:00', fare: 38.0, lat: 38.4392, lng: 27.1475 },
      { code: 'T1', name: 'Karşıyaka Tramvayı (Alaybey – Bostanlı – Ataşehir)', freqMin: 7, hours: '06:00 – 00:20', fare: 30.0, lat: 38.4565, lng: 27.0985 },
      { code: 'T2', name: 'Konak Tramvayı (Fahrettin Altay – Alsancak – Halkapınar)', freqMin: 6, hours: '06:00 – 00:20', fare: 30.0, lat: 38.4352, lng: 27.1425 }
    ],
    busLines: [
      { code: '121', name: 'Mavişehir – Bostanlı – Konak (ESHOT)', freqMin: 10, hours: '06:00 – 00:00', fare: 30.0 },
      { code: '202', name: 'Cumhuriyet Meydanı – Adnan Menderes Havalimanı', freqMin: 20, hours: '7/24', fare: 60.0 },
      { code: '253', name: 'Halkapınar Metro – Konak – Üçkuyular', freqMin: 8, hours: '06:00 – 00:00', fare: 30.0 },
      { code: '554', name: 'Narlıdere – Konak (ESHOT)', freqMin: 12, hours: '06:00 – 23:30', fare: 30.0 }
    ],
    ferryLines: [
      { code: 'İZ-KK', name: 'Konak ↔ Karşıyaka Vapur (İZDENİZ)', freqMin: 15, hours: '06:45 – 23:30', fare: 30.0, lat: 38.4525, lng: 27.1195 },
      { code: 'İZ-BK', name: 'Bostanlı ↔ Konak Vapur (İZDENİZ)', freqMin: 15, hours: '07:00 – 23:30', fare: 30.0, lat: 38.4542, lng: 27.0955 },
      { code: 'İZ-AK', name: 'Alsancak ↔ Karşıyaka / Pasaport Vapur', freqMin: 20, hours: '07:15 – 22:30', fare: 30.0, lat: 38.4385, lng: 27.1412 }
    ],
    minibusLines: [
      { code: 'DLM-K', name: 'Konak – Hatay – Üçkuyular Dolmuş', freqMin: 4, hours: '06:00 – 23:30', shortFare: 28, longFare: 34 },
      { code: 'DLM-B', name: 'Bornova – Bayraklı – Karşıyaka Dolmuş', freqMin: 5, hours: '06:00 – 23:30', shortFare: 28, longFare: 36 }
    ]
  }
};

const REGIONAL_RAIL_NAMES = {
  Eskişehir: { code: 'EsTram', name: 'EsTram (Otogar – SSK – Osmangazi – Çamlıca)' },
  Antalya: { code: 'AntRay', name: 'AntRay T1A/T1B (Fatih – Meydan – Havalimanı – Expo)' },
  Kocaeli: { code: 'Akçaray', name: 'Akçaray Tramvay (Otogar – İzmit – Kuruçeşme)' },
  Konya: { code: 'T1', name: 'Konya Tramvay (Alaaddin – Selçuk Üniversitesi)' },
  Kayseri: { code: 'Kayseray', name: 'Kayseray T1/T2 (Organize – Cumhuriyet – Talas)' },
  Samsun: { code: 'SamRay', name: 'Samsun Hafif Raylı (Üniversite – Meydan – Tekkeköy)' },
  Gaziantep: { code: 'Gaziray', name: 'Gaziray / Tramvay (İbni Sina – Gar – Üniversite)' },
  Adana: { code: 'Adana M1', name: 'Adana Metro (Hastane – Vilayet – Akıncılar)' }
};

export function getUrbanTransitForCity(cityName, fallbackCoord = { lat: 39.9, lng: 32.8 }) {
  if (URBAN_TRANSIT_DATABASE[cityName]) {
    return URBAN_TRANSIT_DATABASE[cityName];
  }
  const rail = REGIONAL_RAIL_NAMES[cityName];
  const hasSea = ['Antalya', 'Muğla', 'Çanakkale', 'Yalova', 'Kocaeli', 'Tekirdağ', 'Trabzon', 'Samsun', 'Mersin'].includes(cityName);

  return {
    cardName: `${cityName} KentKart`,
    transferRule: '60 dk içinde 1. aktarma indirimli (14 ₺)',
    fares: {
      metroFull: 28.0,
      metroStudent: 14.0,
      busFull: 28.0,
      busStudent: 14.0,
      transfer1: 14.0,
      transfer2: 14.0,
      ferryFull: hasSea ? 40.0 : 0,
      ferryStudent: hasSea ? 22.0 : 0,
      minibusShort: 28,
      minibusMid: 32,
      minibusLong: 36,
      minibusStudent: 20,
      taxiBase: 36,
      taxiPerKm: 32,
      taxiMinFare: 135,
      prParkingFee: 50,
      paidParkingHourly: 65
    },
    metroLines: rail
      ? [{ code: rail.code, name: rail.name, freqMin: 7, hours: '06:00 – 23:45', fare: 28.0, lat: fallbackCoord.lat, lng: fallbackCoord.lng }]
      : [{ code: 'ANA', name: `${cityName} Ana Ekspres / Raylı Koridor`, freqMin: 10, hours: '06:30 – 23:30', fare: 28.0, lat: fallbackCoord.lat, lng: fallbackCoord.lng }],
    busLines: [
      { code: 'HAT-1', name: `${cityName} Merkez – Otogar – Üniversite`, freqMin: 12, hours: '06:30 – 23:30', fare: 28.0 },
      { code: 'HAT-2', name: `${cityName} Şehir İçi Ring / Besleme`, freqMin: 15, hours: '06:30 – 23:00', fare: 28.0 }
    ],
    ferryLines: hasSea
      ? [{ code: 'DENİZ', name: `${cityName} İskele / Deniz Otobüsü Hattı`, freqMin: 45, hours: '07:00 – 21:00', fare: 40.0, lat: fallbackCoord.lat, lng: fallbackCoord.lng }]
      : [],
    minibusLines: [
      { code: 'DLM-1', name: `${cityName} Merkez – Mahalleler Dolmuş / Minibüs`, freqMin: 5, hours: '06:00 – 23:30', shortFare: 28, longFare: 35 }
    ]
  };
}
