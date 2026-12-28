// ============================================================================
// TÜRKİYE ŞEHİR İÇİ METRO, OTOBÜS, VAPUR, MİNİBÜS/DOLMUŞ HATLARI,
// SEFER SIKLIKLARI & 2026 İNDİ-BİNDİ / AKTARMA TARİFELERİ VERİTABANI
// ============================================================================

export const TOP_5_CITIES = ['İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya'];

export const URBAN_TRANSIT_DATABASE = {
  İstanbul: {
    cardName: 'İstanbulkart',
    agency: 'İETT / Metro İstanbul / Şehir Hatları',
    updatedLabel: '28 Ara 2026',
    transferRule: '120 dk içinde 5 aktarmaya kadar indirimli (1. aktarma 33,05 ₺)',
    fares: {
      metroFull: 46.2,
      metroStudent: 22.55,
      busFull: 46.2,
      busStudent: 22.55,
      transfer1: 33.05,
      transfer2: 25.1,
      ferryFull: 51.5,
      ferryStudent: 25.0,
      minibusShort: 43, // İndi-bindi (0-4 km, Temmuz 2026)
      minibusMid: 47,   // 4-8 km
      minibusLong: 52,  // 8+ km
      minibusStudent: 26,
      taxiBase: 65.4,
      taxiPerKm: 44,
      taxiMinFare: 230, // Sarı taksi indi-bindi (2026)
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
      { code: 'MNB-1', name: 'Kadıköy – Bostancı – Pendik Minibüs Caddesi', freqMin: 3, hours: '05:30 – 00:30', shortFare: 43, longFare: 52 },
      { code: 'MNB-2', name: 'Beşiktaş – Sarıyer / Levent Minibüs', freqMin: 4, hours: '06:00 – 00:00', shortFare: 43, longFare: 49 },
      { code: 'DLM-1', name: 'Kadıköy – Taksim / Beşiktaş – Taksim Sarı Dolmuş', freqMin: 5, hours: '06:00 – 02:00', shortFare: 62, longFare: 70 },
      { code: 'MNB-3', name: 'Bakırköy – Şirinevler – Yenibosna – Avcılar', freqMin: 4, hours: '05:45 – 00:00', shortFare: 43, longFare: 52 }
    ]
  },

  Bursa: {
    cardName: 'BursaKart (BURULAŞ)',
    agency: 'BURULAŞ (BursaRay / Otobüs / BUDO)',
    updatedLabel: '28 Ara 2026',
    transferRule: '75 dk içinde 1. aktarma indirimli (25 ₺)',
    fares: {
      metroFull: 50.0,
      metroStudent: 12.5,
      busFull: 47.0,
      busStudent: 12.5,
      transfer1: 25.0,
      transfer2: 20.0,
      ferryFull: 720.0,
      ferryStudent: 580.0,
      minibusShort: 35, // İndi-bindi
      minibusMid: 40,
      minibusLong: 48,
      minibusStudent: 22,
      taxiBase: 65, // 11 Ekim 2026 Bursa UKOME tarifesi
      taxiPerKm: 55,
      taxiMinFare: 190,
      prParkingFee: 55,
      paidParkingHourly: 65
    },
    metroLines: [
      { code: 'M2', name: 'BursaRay M2 (Üniversite – Ataevler – Heykel – Kestel)', freqMin: 6, hours: '06:00 – 00:15', fare: 50.0, lat: 40.2195, lng: 28.9665 },
      { code: 'M1', name: 'BursaRay M1 (Emek – Geçit – Acemler – Arabayatağı)', freqMin: 7, hours: '06:00 – 00:15', fare: 50.0, lat: 40.2112, lng: 29.0125 },
      { code: 'T1', name: 'Heykel – Altıparmak – Kent Meydanı Ring Tramvay', freqMin: 8, hours: '07:00 – 23:00', fare: 40.75, lat: 40.1835, lng: 29.0645 },
      { code: 'T2', name: 'Kent Meydanı – Terminal (İstanbul Yolu Tramvay)', freqMin: 10, hours: '06:30 – 23:30', fare: 40.75, lat: 40.2285, lng: 29.0612 }
    ],
    busLines: [
      { code: 'B/35', name: 'Ataevler – FSM – BursaRay Besleme (BURULAŞ)', freqMin: 10, hours: '06:15 – 23:30', fare: 47.0 },
      { code: 'B/36', name: 'Özlüce – Yüzüncüyıl – BursaRay İstasyonu', freqMin: 12, hours: '06:15 – 23:30', fare: 47.0 },
      { code: '38', name: 'Bursa Terminal – Kent Meydanı – Heykel', freqMin: 8, hours: '06:00 – 00:00', fare: 47.0 },
      { code: '97/G', name: 'Görükle – Özlüce – Ataevler – Terminal', freqMin: 15, hours: '06:00 – 23:15', fare: 47.0 },
      { code: '1/M', name: 'Mudanya – Güzelyalı – Emek BursaRay', freqMin: 15, hours: '06:15 – 23:30', fare: 65.75 },
      { code: '43/H', name: 'Üniversite – Beşevler – Heykel', freqMin: 12, hours: '06:30 – 23:00', fare: 47.0 }
    ],
    ferryLines: [
      { code: 'BUDO', name: 'Mudanya İskelesi ↔ İstanbul Eminönü/Sirkeci', freqMin: 90, hours: '07:00 – 21:00', fare: 720.0, lat: 40.3761, lng: 28.8828 },
      { code: 'İDO', name: 'Güzelyalı İskelesi ↔ Yenikapı / Kadıköy', freqMin: 120, hours: '07:30 – 20:30', fare: 750.0, lat: 40.3489, lng: 28.9214 }
    ],
    minibusLines: [
      { code: 'DLM-N', name: 'Nilüfer (Beşevler / Ataevler) – Çekirge – Heykel', freqMin: 4, hours: '06:00 – 23:30', shortFare: 35, longFare: 40 },
      { code: 'DLM-E', name: 'Emek – Hürriyet – Altıparmak – Heykel Dolmuş', freqMin: 5, hours: '06:00 – 23:30', shortFare: 35, longFare: 40 },
      { code: 'MNB-M', name: 'Bursa – Bademli – Mudanya / Güzelyalı Minibüs', freqMin: 10, hours: '06:30 – 23:00', shortFare: 40, longFare: 48 },
      { code: 'DLM-Y', name: 'Yıldırım – Erikli – Millet – Heykel Dolmuş', freqMin: 5, hours: '06:00 – 23:00', shortFare: 35, longFare: 40 }
    ]
  },

  Ankara: {
    cardName: 'BaşkentKart (EGO)',
    agency: 'EGO Genel Müdürlüğü (Metro / Ankaray / Otobüs)',
    updatedLabel: '28 Ara 2026',
    transferRule: '75 dk içinde 2 aktarmaya kadar indirimli (20 ₺)',
    fares: {
      metroFull: 40.0, // 23 Ağustos 2026 EGO tarifesi
      metroStudent: 20.0,
      busFull: 40.0,
      busStudent: 20.0,
      transfer1: 20.0,
      transfer2: 20.0,
      ferryFull: 0,
      ferryStudent: 0,
      minibusShort: 35,
      minibusMid: 38,
      minibusLong: 42,
      minibusStudent: 22,
      taxiBase: 65, // 2026 Ankara taksi tarifesi
      taxiPerKm: 40,
      taxiMinFare: 200,
      prParkingFee: 60,
      paidParkingHourly: 85
    },
    metroLines: [
      { code: 'M1-M2', name: 'Kızılay – Batıkent – Çayyolu – Koru Metro', freqMin: 5, hours: '06:00 – 00:00', fare: 40.0, lat: 39.9208, lng: 32.8541 },
      { code: 'M3', name: 'Batıkent – Eryaman – OSB Törekent Metro', freqMin: 7, hours: '06:00 – 00:00', fare: 40.0, lat: 39.9685, lng: 32.7312 },
      { code: 'M4', name: 'Kızılay – AKM – Etlik – Keçiören Metro', freqMin: 7, hours: '06:00 – 00:00', fare: 40.0, lat: 39.9765, lng: 32.8452 },
      { code: 'A1', name: 'Ankaray (AŞTİ – Kızılay – Dikimevi)', freqMin: 5, hours: '06:00 – 00:00', fare: 40.0, lat: 39.9182, lng: 32.8128 },
      { code: 'B1', name: 'Başkentray (Sincan – Ankara Gar – Kayaş)', freqMin: 15, hours: '06:00 – 23:15', fare: 40.0, lat: 39.9362, lng: 32.8448 }
    ],
    busLines: [
      { code: '442', name: 'AŞTİ – Kızılay – Esenboğa Havalimanı (EGO)', freqMin: 20, hours: '05:30 – 00:00', fare: 150.0 },
      { code: '114', name: 'Kırkkonaklar – Kızılay – Ulus (EGO)', freqMin: 10, hours: '06:00 – 23:30', fare: 40.0 },
      { code: '220', name: 'Batıkent – Yenimahalle – Kızılay', freqMin: 12, hours: '06:00 – 23:30', fare: 40.0 },
      { code: '413', name: 'Altınpark – Çankaya – Atakule', freqMin: 10, hours: '06:00 – 23:45', fare: 40.0 }
    ],
    ferryLines: [],
    minibusLines: [
      { code: 'DLM-K', name: 'Kızılay – Tunalı – Çankaya – Yıldız Dolmuş', freqMin: 3, hours: '06:00 – 00:00', shortFare: 35, longFare: 40 },
      { code: 'DLM-B', name: 'Ulus – Demetevler – Batıkent – Ostim Dolmuş', freqMin: 4, hours: '06:00 – 23:30', shortFare: 35, longFare: 42 },
      { code: 'DLM-E', name: 'Kızılay – Etlik – Keçiören Dolmuş', freqMin: 4, hours: '06:00 – 23:30', shortFare: 35, longFare: 40 }
    ]
  },

  İzmir: {
    cardName: 'İzmirim Kart (ESHOT / İZDENİZ)',
    agency: 'ESHOT / İzmir Metro / İZDENİZ / İZBAN',
    updatedLabel: '28 Ara 2026',
    transferRule: '90 dakika içinde tüm aktarmalar ÜCRETSİZ (0 ₺)!',
    fares: {
      metroFull: 40.0, // 1 Nisan 2026 İzmir Büyükşehir tarifesi
      metroStudent: 17.5,
      busFull: 40.0,
      busStudent: 17.5,
      transfer1: 0.0, // İzmir 90 dakika ücretsiz aktarma!
      transfer2: 0.0,
      ferryFull: 40.0,
      ferryStudent: 17.5,
      minibusShort: 35,
      minibusMid: 38,
      minibusLong: 42,
      minibusStudent: 22,
      taxiBase: 55, // 2026 İzmir taksi tarifesi
      taxiPerKm: 45,
      taxiMinFare: 180,
      prParkingFee: 70,
      paidParkingHourly: 85
    },
    metroLines: [
      { code: 'M1', name: 'İzmir Metro (Narlıdere – Fahrettin Altay – Konak – Evka 3)', freqMin: 4, hours: '06:00 – 00:20', fare: 40.0, lat: 38.4192, lng: 27.1287 },
      { code: 'İZBAN', name: 'Aliağa – Karşıyaka – Alsancak – Havalimanı – Cumaovası', freqMin: 12, hours: '05:30 – 00:00', fare: 48.0, lat: 38.4392, lng: 27.1475 },
      { code: 'T1', name: 'Karşıyaka Tramvayı (Alaybey – Bostanlı – Ataşehir)', freqMin: 7, hours: '06:00 – 00:20', fare: 40.0, lat: 38.4565, lng: 27.0985 },
      { code: 'T2', name: 'Konak Tramvayı (Fahrettin Altay – Alsancak – Halkapınar)', freqMin: 6, hours: '06:00 – 00:20', fare: 40.0, lat: 38.4352, lng: 27.1425 }
    ],
    busLines: [
      { code: '121', name: 'Mavişehir – Bostanlı – Konak (ESHOT)', freqMin: 10, hours: '06:00 – 00:00', fare: 40.0 },
      { code: '202', name: 'Cumhuriyet Meydanı – Adnan Menderes Havalimanı', freqMin: 20, hours: '7/24', fare: 80.0 },
      { code: '253', name: 'Halkapınar Metro – Konak – Üçkuyular', freqMin: 8, hours: '06:00 – 00:00', fare: 40.0 },
      { code: '554', name: 'Narlıdere – Konak (ESHOT)', freqMin: 12, hours: '06:00 – 23:30', fare: 40.0 }
    ],
    ferryLines: [
      { code: 'İZ-KK', name: 'Konak ↔ Karşıyaka Vapur (İZDENİZ)', freqMin: 15, hours: '06:45 – 23:30', fare: 40.0, lat: 38.4525, lng: 27.1195 },
      { code: 'İZ-BK', name: 'Bostanlı ↔ Konak Vapur (İZDENİZ)', freqMin: 15, hours: '07:00 – 23:30', fare: 40.0, lat: 38.4542, lng: 27.0955 },
      { code: 'İZ-AK', name: 'Alsancak ↔ Karşıyaka / Pasaport Vapur', freqMin: 20, hours: '07:15 – 22:30', fare: 40.0, lat: 38.4385, lng: 27.1412 }
    ],
    minibusLines: [
      { code: 'DLM-K', name: 'Konak – Hatay – Üçkuyular Dolmuş', freqMin: 4, hours: '06:00 – 23:30', shortFare: 35, longFare: 40 },
      { code: 'DLM-B', name: 'Bornova – Bayraklı – Karşıyaka Dolmuş', freqMin: 5, hours: '06:00 – 23:30', shortFare: 35, longFare: 42 }
    ]
  },

  Antalya: {
    cardName: 'AntalyaKart (AntRay / ABB)',
    agency: 'Antalya Büyükşehir Belediyesi (AntRay / Otobüs)',
    updatedLabel: '28 Ara 2026',
    transferRule: '60 dk içinde 1. aktarma indirimli (21 ₺) · Temassız kredi kartı 54 ₺',
    fares: {
      metroFull: 42.0, // Mayıs/Ekim 2026 AntalyaKart güncel tarifesi
      metroStudent: 20.0,
      busFull: 42.0,
      busStudent: 20.0,
      transfer1: 21.0,
      transfer2: 21.0,
      ferryFull: 170.0, // Antalya Kaleiçi – Kemer Deniz Otobüsü
      ferryStudent: 120.0,
      minibusShort: 42,
      minibusMid: 50,
      minibusLong: 170, // Kemer ilçe hattı
      minibusStudent: 20,
      taxiBase: 50, // Mayıs 2026 Antalya UKOME taksi tarifesi
      taxiPerKm: 50,
      taxiMinFare: 200,
      prParkingFee: 60,
      paidParkingHourly: 80
    },
    metroLines: [
      { code: 'T1A', name: 'AntRay T1A (Fatih – Otogar – Meydan – Havalimanı)', freqMin: 8, hours: '06:00 – 00:00', fare: 42.0, lat: 36.8969, lng: 30.7133 },
      { code: 'T1B', name: 'AntRay T1B (Fatih – Meydan – Aksu – Expo)', freqMin: 12, hours: '06:15 – 23:45', fare: 42.0, lat: 36.8925, lng: 30.7355 },
      { code: 'T2', name: 'Nostalji Tramvayı (Müze – Kaleiçi – Işıklar – Zerdalilik)', freqMin: 20, hours: '07:00 – 22:00', fare: 42.0, lat: 36.8841, lng: 30.7056 },
      { code: 'T3', name: 'AntRay T3 (Varsak – Otogar – Akdeniz Üni – Müze)', freqMin: 10, hours: '06:00 – 23:45', fare: 42.0, lat: 36.9152, lng: 30.6884 }
    ],
    busLines: [
      { code: '600', name: 'Otogar – Akdeniz Üni – Meydan – Antalya Havalimanı (AYT)', freqMin: 20, hours: '7/24 Kesintisiz', fare: 84.0 },
      { code: '800', name: 'Sarısu – Konyaaltı – Lara – Antalya Havalimanı (AYT)', freqMin: 30, hours: '06:15 – 23:45', fare: 84.0 },
      { code: 'KL08', name: 'Sarısu – Konyaaltı – MarkAntalya – Lara (Ana Hat)', freqMin: 8, hours: '06:00 – 00:00', fare: 42.0 },
      { code: 'KC06', name: 'Sarısu – Akdeniz Üni – Işıklar – Lara', freqMin: 10, hours: '06:00 – 23:45', fare: 42.0 },
      { code: 'UC11', name: 'Üçkapılar – Şehir Hastanesi – Kepez', freqMin: 12, hours: '06:15 – 23:30', fare: 42.0 }
    ],
    ferryLines: [
      { code: 'ANT-KMR', name: 'Antalya Kaleiçi Yat Limanı ↔ Kemer Deniz Otobüsü', freqMin: 120, hours: '09:00 – 19:00 (Sezon)', fare: 170.0, lat: 36.8842, lng: 30.7019 }
    ],
    minibusLines: [
      { code: 'DLM-LR', name: 'Merkez – Işıklar – Lara – Kundu Dolmuş', freqMin: 5, hours: '06:00 – 23:30', shortFare: 42, longFare: 50 },
      { code: 'DLM-KN', name: 'Konyaaltı – Liman – Sarısu Dolmuş', freqMin: 5, hours: '06:00 – 23:30', shortFare: 42, longFare: 48 },
      { code: 'MNB-KM', name: 'Antalya Otogar – Kemer / Alanya İlçe Minibüsü', freqMin: 15, hours: '06:00 – 23:00', shortFare: 170, longFare: 410 }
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

// ============================================================================
// GERÇEK KOORDİNATLI METRO İSTASYONLARI, OTOBÜS DURAKLARI & İSKELELER
// ============================================================================
export const CITY_TRANSIT_STOPS = {
  Bursa: {
    metroStations: [
      { name: 'BursaRay Ataevler İstasyonu', lineCode: 'M2', lat: 40.2192, lng: 28.9585 },
      { name: 'BursaRay İhsaniye (FSM) İstasyonu', lineCode: 'M2', lat: 40.2148, lng: 28.9762 },
      { name: 'BursaRay Özlüce İstasyonu', lineCode: 'M2', lat: 40.2282, lng: 28.9112 },
      { name: 'BursaRay Yüzüncüyıl İstasyonu', lineCode: 'M2', lat: 40.2275, lng: 28.8965 },
      { name: 'BursaRay Üniversite İstasyonu', lineCode: 'M2', lat: 40.2255, lng: 28.8672 },
      { name: 'BursaRay Beşevler / Küçük Sanayi', lineCode: 'M2', lat: 40.2165, lng: 28.9435 },
      { name: 'BursaRay Nilüfer İstasyonu', lineCode: 'M2', lat: 40.2112, lng: 28.9942 },
      { name: 'BursaRay Acemler İstasyonu', lineCode: 'M1', lat: 40.2078, lng: 29.0155 },
      { name: 'BursaRay Kültürpark İstasyonu', lineCode: 'M2', lat: 40.1972, lng: 29.0412 },
      { name: 'BursaRay Osmangazi İstasyonu', lineCode: 'M2', lat: 40.1892, lng: 29.0568 },
      { name: 'BursaRay Şehreküstü (Heykel) İstasyonu', lineCode: 'M2', lat: 40.1858, lng: 29.0642 },
      { name: 'BursaRay Demirtaşpaşa İstasyonu', lineCode: 'M2', lat: 40.1852, lng: 29.0735 },
      { name: 'BursaRay Emek İstasyonu', lineCode: 'M1', lat: 40.2442, lng: 28.9695 }
    ],
    busStops: [
      { name: 'Ataevler Yılmaz Akkılıç Cad. Durağı', lines: ['B/35', '97/G', '43/H'], lat: 40.2242, lng: 28.9524 },
      { name: 'Ataevler Magazin Outlet Durağı', lines: ['B/35', '97/G'], lat: 40.2218, lng: 28.9555 },
      { name: 'FSM Bulvarı İhsaniye Durağı', lines: ['B/35', '43/H'], lat: 40.2162, lng: 28.9782 },
      { name: 'Özlüce Bulvar Durağı', lines: ['B/36', '97/G'], lat: 40.2291, lng: 28.9045 },
      { name: 'Beşevler Yıldırım Cad. Durağı', lines: ['43/H', 'B/35'], lat: 40.2082, lng: 28.9845 },
      { name: 'Görükle Atatürk Cad. Durağı', lines: ['97/G', '43/H'], lat: 40.2265, lng: 28.8428 },
      { name: 'Heykel Atatürk Cad. Durağı', lines: ['38', '43/H'], lat: 40.1831, lng: 29.0668 },
      { name: 'Altıparmak Stadyum Durağı', lines: ['38', '43/H'], lat: 40.1888, lng: 29.0545 },
      { name: 'Çekirge Meydan Durağı', lines: ['43/H', '1/M'], lat: 40.1974, lng: 29.0282 },
      { name: 'Kent Meydanı Aktarma Durağı', lines: ['38', '97/G'], lat: 40.1965, lng: 29.0615 },
      { name: 'Mudanya / Güzelyalı Sahil Durağı', lines: ['1/M'], lat: 40.3489, lng: 28.9214 }
    ],
    ferryPiers: [
      { name: 'BUDO Mudanya İskelesi', lineCode: 'BUDO', lat: 40.3761, lng: 28.8828 },
      { name: 'İDO Güzelyalı İskelesi', lineCode: 'İDO', lat: 40.3489, lng: 28.9214 }
    ]
  },

  İstanbul: {
    metroStations: [
      { name: 'Kadıköy M4 Metro İstasyonu', lineCode: 'M4', lat: 40.9906, lng: 29.0228 },
      { name: 'Ayrılık Çeşmesi (M4 + Marmaray)', lineCode: 'Marmaray', lat: 40.9992, lng: 29.0302 },
      { name: 'Kozyatağı M4 Metro İstasyonu', lineCode: 'M4', lat: 40.9752, lng: 29.0975 },
      { name: 'Üsküdar (M5 + Marmaray)', lineCode: 'M5', lat: 41.0255, lng: 29.0156 },
      { name: 'Yenikapı Aktarma (M1/M2/Marmaray)', lineCode: 'M2', lat: 41.0055, lng: 28.9518 },
      { name: 'Şişhane / İstiklal M2 İstasyonu', lineCode: 'M2', lat: 41.0282, lng: 28.9735 },
      { name: 'Taksim M2 Metro İstasyonu', lineCode: 'M2', lat: 41.0369, lng: 28.9852 },
      { name: 'Osmanbey M2 Metro İstasyonu', lineCode: 'M2', lat: 41.0528, lng: 28.9875 },
      { name: 'Şişli – Mecidiyeköy (M2 + M7 + Metrobüs)', lineCode: 'M2', lat: 41.0645, lng: 28.9932 },
      { name: 'Levent M2 Metro İstasyonu', lineCode: 'M2', lat: 41.0785, lng: 29.0128 },
      { name: 'Yıldız / Beşiktaş M7 İstasyonu', lineCode: 'M7', lat: 41.0512, lng: 29.0072 },
      { name: 'Eminönü T1 Tramvay Durağı', lineCode: 'T1', lat: 41.0168, lng: 28.9718 },
      { name: 'Karaköy T1 Tramvay Durağı', lineCode: 'T1', lat: 41.0226, lng: 28.9762 },
      { name: 'Bakırköy Özgürlük Meydanı (Marmaray)', lineCode: 'Marmaray', lat: 40.9802, lng: 28.8725 }
    ],
    busStops: [
      { name: 'Moda / Bahariye İETT Durağı', lines: ['16D', '19F'], lat: 40.9862, lng: 29.0272 },
      { name: 'Kadıköy Rıhtım Peronları', lines: ['16D', '19F', 'E-10'], lat: 40.9912, lng: 29.0235 },
      { name: 'Suadiye Bağdat Cad. İETT Durağı', lines: ['16D', 'E-10'], lat: 40.9588, lng: 29.0808 },
      { name: 'Beşiktaş Meydan / Barbaros İETT Durağı', lines: ['DT1', '46Ç'], lat: 41.0442, lng: 29.0062 },
      { name: 'Taksim / Tarlabaşı İETT Durağı', lines: ['DT1', '46Ç'], lat: 41.0362, lng: 28.9835 },
      { name: 'Levent Büyükdere Cad. İETT Durağı', lines: ['500T', 'DT1'], lat: 41.0782, lng: 29.0135 },
      { name: 'Mecidiyeköy Halaskargazi İETT Durağı', lines: ['46Ç', '500T'], lat: 41.0582, lng: 28.9882 },
      { name: 'Üsküdar Meydan İETT Durağı', lines: ['16D', '19F'], lat: 41.0248, lng: 29.0155 }
    ],
    ferryPiers: [
      { name: 'Kadıköy Şehir Hatları İskelesi', lineCode: 'ŞH-KB', lat: 40.9929, lng: 29.0235 },
      { name: 'Beşiktaş Şehir Hatları İskelesi', lineCode: 'ŞH-KB', lat: 41.0414, lng: 29.0072 },
      { name: 'Karaköy Vapur İskelesi', lineCode: 'ŞH-KK', lat: 41.0218, lng: 28.9765 },
      { name: 'Eminönü Vapur İskelesi', lineCode: 'ŞH-KK', lat: 41.0182, lng: 28.9722 },
      { name: 'Üsküdar Vapur İskelesi', lineCode: 'ŞH-ÜB', lat: 41.0268, lng: 29.0149 },
      { name: 'Bostancı İskelesi', lineCode: 'ŞH-BA', lat: 40.9515, lng: 29.0942 }
    ]
  },

  Ankara: {
    metroStations: [
      { name: 'Kızılay Metro / Ankaray Aktarma', lineCode: 'M1-M2', lat: 39.9208, lng: 32.8541 },
      { name: 'Bahçelievler Ankaray İstasyonu', lineCode: 'A1', lat: 39.9212, lng: 32.8215 },
      { name: 'Ümitköy M2 Metro İstasyonu', lineCode: 'M1-M2', lat: 39.8995, lng: 32.6952 },
      { name: 'Batıkent M1-M3 Metro İstasyonu', lineCode: 'M3', lat: 39.9685, lng: 32.7312 },
      { name: 'Etlik / Meteoroloji M4 İstasyonu', lineCode: 'M4', lat: 39.9695, lng: 32.8452 },
      { name: 'Ankara YHT Garı / Başkentray', lineCode: 'B1', lat: 39.9362, lng: 32.8448 }
    ],
    busStops: [
      { name: 'Kızılay Güvenpark EGO Durağı', lines: ['114', '413', '442'], lat: 39.9202, lng: 32.8535 },
      { name: 'Tunalı Hilmi Kuğulu EGO Durağı', lines: ['413', '114'], lat: 39.9038, lng: 32.8602 },
      { name: 'Bahçelievler 7. Cadde EGO Durağı', lines: ['220', '114'], lat: 39.9192, lng: 32.8232 },
      { name: 'Batıkent Meydan EGO Durağı', lines: ['220'], lat: 39.9682, lng: 32.7318 }
    ],
    ferryPiers: []
  },

  İzmir: {
    metroStations: [
      { name: 'Konak M1 Metro İstasyonu', lineCode: 'M1', lat: 38.4192, lng: 27.1287 },
      { name: 'Alsancak Gar İZBAN / T2 İstasyonu', lineCode: 'İZBAN', lat: 38.4392, lng: 27.1475 },
      { name: 'Karşıyaka İZBAN / T1 İstasyonu', lineCode: 'T1', lat: 38.4562, lng: 27.1185 },
      { name: 'Bostanlı T1 Tramvay Durağı', lineCode: 'T1', lat: 38.4565, lng: 27.0985 },
      { name: 'Bornova M1 Metro İstasyonu', lineCode: 'M1', lat: 38.4622, lng: 27.2165 },
      { name: 'Göztepe M1 Metro İstasyonu', lineCode: 'M1', lat: 38.3965, lng: 27.0885 }
    ],
    busStops: [
      { name: 'Alsancak Kıbrıs Şehitleri ESHOT Durağı', lines: ['121', '253'], lat: 38.4365, lng: 27.1428 },
      { name: 'Konak Bahribaba ESHOT Peronları', lines: ['121', '253', '554'], lat: 38.4182, lng: 27.1278 },
      { name: 'Bostanlı İskele ESHOT Durağı', lines: ['121'], lat: 38.4558, lng: 27.0972 }
    ],
    ferryPiers: [
      { name: 'Konak Vapur İskelesi (İZDENİZ)', lineCode: 'İZ-KK', lat: 38.4188, lng: 27.1258 },
      { name: 'Karşıyaka Vapur İskelesi (İZDENİZ)', lineCode: 'İZ-KK', lat: 38.4535, lng: 27.1195 },
      { name: 'Bostanlı Vapur İskelesi (İZDENİZ)', lineCode: 'İZ-BK', lat: 38.4542, lng: 27.0955 },
      { name: 'Alsancak Vapur İskelesi (İZDENİZ)', lineCode: 'İZ-AK', lat: 38.4385, lng: 27.1412 }
    ]
  },

  Antalya: {
    metroStations: [
      { name: 'Meydan AntRay T1A/T1B İstasyonu', lineCode: 'T1A', lines: ['T1A', 'T1B'], lat: 36.8902, lng: 30.7295 },
      { name: 'Muratpaşa / Kapalıyol AntRay İstasyonu', lineCode: 'T1A', lines: ['T1A', 'T1B', 'T3'], lat: 36.8895, lng: 30.7068 },
      { name: 'MarkAntalya / Şarampol AntRay İstasyonu', lineCode: 'T1A', lines: ['T1A', 'T1B'], lat: 36.8925, lng: 30.7042 },
      { name: 'Antalya Otogar AntRay İstasyonu', lineCode: 'T1A', lines: ['T1A', 'T1B', 'T3'], lat: 36.9212, lng: 30.6652 },
      { name: 'Müze T2 Nostalji Tramvay Durağı', lineCode: 'T2', lines: ['T2', 'T3'], lat: 36.8855, lng: 30.6798 },
      { name: 'Antalya Havalimanı T1A İstasyonu', lineCode: 'T1A', lines: ['T1A'], lat: 36.8987, lng: 30.8005 }
    ],
    busStops: [
      { name: 'Kapalıyol / MarkAntalya Otobüs Durağı', lines: ['KL08', 'KC06', 'UC11', '600'], lat: 36.8918, lng: 30.7052 },
      { name: 'Konyaaltı Atatürk Bulvarı Durağı', lines: ['KL08', 'KC06', 'UC11'], lat: 36.8768, lng: 30.6512 },
      { name: 'Lara / Güzeloba Otobüs Durağı', lines: ['KL08', '800', 'LF09'], lat: 36.8542, lng: 30.7585 },
      { name: 'Meydan Aktarma Otobüs Peronları', lines: ['600', '800', 'KL08'], lat: 36.8908, lng: 30.7285 }
    ],
    ferryPiers: [
      { name: 'Kaleiçi Yat Limanı Deniz Otobüsü İskelesi', lineCode: 'ANT-KMR', lat: 36.8851, lng: 30.7018 }
    ]
  }
};

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// Çıkış veya varış sokak koordinatına en yakın gerçek otobüs, metro, minibüs ve vapur duraklarını + geçen hatları bulur
export function findNearbyTransitForPoint(cityName, point, liveApiStops = null) {
  const cityDb = getUrbanTransitForCity(cityName, point);
  const stopDb = CITY_TRANSIT_STOPS[cityName] || { metroStations: [], busStops: [], ferryPiers: [] };
  const streetBase = point.street || point.neighborhood || point.district || cityName;

  const pickTopN = (candidates, maxMeters = 15000, limit = 4) => {
    const scored = [];
    for (const c of candidates) {
      if (!Number.isFinite(c.lat) || !Number.isFinite(c.lng)) continue;
      const airM = haversineMeters(point.lat, point.lng, c.lat, c.lng);
      const walkM = Math.max(40, Math.round(airM * 1.24)); // sokak kıvrımı çarpanı
      if (walkM <= maxMeters) {
        scored.push({
          ...c,
          walkMeters: walkM,
          walkMin: Math.max(1, Math.round(walkM / 78)) // ~4.7 km/saat yürüyüş
        });
      }
    }
    scored.sort((a, b) => {
      // Canlı OSM ve katalog aynı duraktaysa canlı OSM + hat sayısı zengin olanı öne al
      if (Math.abs(a.walkMeters - b.walkMeters) <= 60) {
        const aScore = (a.isLiveOsm ? 2 : 0) + ((a.lines?.length || 0) > 0 ? 2 : 0);
        const bScore = (b.isLiveOsm ? 2 : 0) + ((b.lines?.length || 0) > 0 ? 2 : 0);
        if (bScore !== aScore) return bScore - aScore;
      }
      return a.walkMeters - b.walkMeters;
    });

    const deduped = [];
    for (const item of scored) {
      const norm = String(item.name || '').toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
      const dup = deduped.find(
        (d) =>
          String(d.name || '').toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim() === norm &&
          haversineMeters(d.lat, d.lng, item.lat, item.lng) <= 180
      );
      if (dup) {
        const mergedLines = [...new Set([...(dup.lines || []), ...(item.lines || [])])].slice(0, 12);
        dup.lines = mergedLines;
        if (!dup.lineCode && mergedLines[0]) dup.lineCode = mergedLines[0];
        if (item.isLiveOsm) dup.isLiveOsm = true;
      } else {
        deduped.push({ ...item });
      }
      if (deduped.length >= limit) break;
    }
    return deduped;
  };

  // 1. En yakın Otobüs Durakları (canlı OSM durakları + geçen gerçek hatlar + yerel katalog birleşik)
  const livePassingBusCodes = (liveApiStops?.passingRoutes || [])
    .filter((r) => !r.routeType || /bus|trolleybus|share_taxi|minibus/i.test(r.routeType))
    .map((r) => r.ref)
    .filter(Boolean);

  const mergedBusStops = [
    ...(liveApiStops?.busStops || []).map((s) => ({
      ...s,
      lines: Array.isArray(s.lines) && s.lines.length > 0 ? s.lines : [],
      isLiveOsm: true
    })),
    ...stopDb.busStops
  ];
  let nearbyBusStops = pickTopN(mergedBusStops, 2500, 4).map((st) => {
    const fallbackLines =
      livePassingBusCodes.length > 0
        ? livePassingBusCodes.slice(0, 4)
        : cityDb.busLines.slice(0, 3).map((b) => b.code);
    return {
      ...st,
      lines: Array.isArray(st.lines) && st.lines.length > 0 ? st.lines : fallbackLines
    };
  });

  if (nearbyBusStops.length === 0) {
    nearbyBusStops = [
      {
        name: `${streetBase.split(',')[0]} Otobüs Durağı`,
        lines:
          livePassingBusCodes.length > 0
            ? livePassingBusCodes.slice(0, 4)
            : cityDb.busLines.slice(0, 2).map((b) => b.code),
        lat: Number((point.lat + 0.0014).toFixed(6)),
        lng: Number((point.lng + 0.0012).toFixed(6)),
        walkMeters: 210,
        walkMin: 3,
        isLiveOsm: false
      }
    ];
  }
  const nearestBusStop = nearbyBusStops[0];

  // 2. En yakın Metro / Tramvay / Raylı Sistem İstasyonları (gerçek OSM hat kodlarını korur!)
  const livePassingRailCodes = (liveApiStops?.passingRoutes || [])
    .filter((r) => /subway|tram|light_rail|train/i.test(r.routeType || ''))
    .map((r) => r.ref)
    .filter(Boolean);

  const mergedMetro = [
    ...(liveApiStops?.metroStations || []).map((s) => {
      const osmLines = Array.isArray(s.lines) && s.lines.length > 0 ? s.lines : [];
      const detectedCode =
        s.lineCode || osmLines[0] || livePassingRailCodes[0] || cityDb.metroLines[0]?.code || 'M1';
      return {
        ...s,
        lineCode: detectedCode,
        lines: osmLines.length > 0 ? osmLines : [detectedCode],
        isLiveOsm: true
      };
    }),
    ...stopDb.metroStations.map((s) => ({
      ...s,
      lines: Array.isArray(s.lines) && s.lines.length > 0 ? s.lines : [s.lineCode]
    }))
  ];
  let nearbyMetroStations = pickTopN(mergedMetro, 8000, 3);
  if (nearbyMetroStations.length === 0 && cityDb.metroLines.length > 0) {
    const ml = cityDb.metroLines[0];
    nearbyMetroStations = [
      {
        name: `${point.district} ${ml.code} İstasyonu`,
        lineCode: ml.code,
        lines: [ml.code],
        lat: Number((point.lat + 0.0065).toFixed(6)),
        lng: Number((point.lng + 0.0055).toFixed(6)),
        walkMeters: 920,
        walkMin: 12,
        isLiveOsm: false
      }
    ];
  }
  const nearestMetro = nearbyMetroStations[0] || null;

  // 3. En yakın Minibüs / Dolmuş Durağı (genellikle ana cadde üstünde otobüs durağına yakın)
  const minibusLine = cityDb.minibusLines[0] || {
    code: 'DLM-1',
    name: `${cityName} Dolmuş / Minibüs`,
    freqMin: 4,
    hours: '06:00 – 23:30'
  };
  const minibusWalkM = Math.max(90, Math.min(480, Math.round(nearestBusStop.walkMeters * 0.9)));
  const nearestMinibusStop = {
    name: `${streetBase.split(',')[0]} Ana Cadde Minibüs Durağı`,
    lineCode: minibusLine.code,
    lineName: minibusLine.name,
    freqMin: minibusLine.freqMin || 4,
    lat: nearestBusStop.lat,
    lng: nearestBusStop.lng,
    walkMeters: minibusWalkM,
    walkMin: Math.max(1, Math.round(minibusWalkM / 78))
  };

  // 4. En yakın Vapur İskelesi (varsa)
  const mergedFerries = [
    ...(liveApiStops?.ferryPiers || []).map((s) => ({
      ...s,
      lineCode: s.lineCode || (s.lines && s.lines[0]) || cityDb.ferryLines[0]?.code || 'VAPUR',
      isLiveOsm: true
    })),
    ...stopDb.ferryPiers
  ];
  const nearestFerry = pickTopN(mergedFerries, 6000, 1)[0] || null;

  // 5. Bölgedeki yakın duraklardan geçen tüm benzersiz hat kodları
  const passingLines = [
    ...new Set([
      ...nearbyBusStops.flatMap((s) => s.lines || []),
      ...nearbyMetroStations.flatMap((s) => s.lines || [s.lineCode].filter(Boolean)),
      ...livePassingBusCodes,
      ...livePassingRailCodes
    ])
  ]
    .filter(Boolean)
    .slice(0, 16);

  return {
    cityDb,
    nearestBusStop,
    nearbyBusStops,
    nearestMetro,
    nearbyMetroStations,
    nearestMinibusStop,
    nearestFerry,
    passingLines,
    isLiveOsm: Boolean(liveApiStops?.source === 'overpass' || liveApiStops?.source === 'arcgis')
  };
}

