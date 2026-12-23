// ============================================================================
// 2006–2026 TÜRKİYE SON 20 YILIN EN ÇOK SATAN ARAÇLARI, FİESTA, ELEKTRİKLİLER,
// KAMYONET / HAFİF TİCARİ & MOTOSİKLET VERİTABANI
// ============================================================================

export const EXTRA_MODELS_FOR_EXISTING_BRANDS = {
  Ford: {
    Fiesta: {
      '2018–2023 (Mk8)': [
        { id: 'fiesta_mk8_10_ecoboost', name: '1.0 EcoBoost 100/125 HP (Otomatik)', fuel: 'benzin', city: 6.4, highway: 4.5, combined: 5.2, axleClass: 1 },
        { id: 'fiesta_mk8_11_tivct', name: '1.1 Ti-VCT 75/85 HP (Manuel)', fuel: 'benzin', city: 6.1, highway: 4.4, combined: 5.1, axleClass: 1 },
        { id: 'fiesta_mk8_15_tdci', name: '1.5 TDCi 85/120 HP (Dizel Manuel)', fuel: 'motorin', city: 4.5, highway: 3.4, combined: 3.8, axleClass: 1 }
      ],
      '2009–2017 (Mk7 / Mk7.5)': [
        { id: 'fiesta_mk7_14_tdci', name: '1.4 TDCi 68/70 HP (Dizel Manuel)', fuel: 'motorin', city: 5.1, highway: 3.6, combined: 4.2, axleClass: 1 },
        { id: 'fiesta_mk7_15_tdci', name: '1.5 TDCi 75 HP (Dizel Manuel)', fuel: 'motorin', city: 4.6, highway: 3.5, combined: 3.9, axleClass: 1 },
        { id: 'fiesta_mk7_125', name: '1.25 Trend/MyFiesta 82 HP (Benzin)', fuel: 'benzin', city: 7.3, highway: 4.7, combined: 5.7, axleClass: 1 },
        { id: 'fiesta_mk7_14_auto', name: '1.4i 96 HP (Otomatik / LPG)', fuel: 'lpg', city: 9.4, highway: 6.2, combined: 7.5, axleClass: 1 },
        { id: 'fiesta_mk7_16_ps', name: '1.6 Ti-VCT 105 HP (PowerShift Otomatik)', fuel: 'benzin', city: 8.1, highway: 5.0, combined: 6.2, axleClass: 1 }
      ],
      '2006–2008 (Mk6 Makyajlı)': [
        { id: 'fiesta_mk6_14_tdci', name: '1.4 TDCi Comfort 68 HP (Dizel)', fuel: 'motorin', city: 5.4, highway: 3.8, combined: 4.4, axleClass: 1 },
        { id: 'fiesta_mk6_14_lpg', name: '1.4 16V 80 HP (LPG Dönüşüm)', fuel: 'lpg', city: 9.2, highway: 6.1, combined: 7.3, axleClass: 1 }
      ]
    },
    'Focus (2006–2011 Mk2)': {
      '2006–2011 (Mk2 / Mk2.5)': [
        { id: 'focus2_16_tdci', name: '1.6 TDCi 109 HP (Dizel Manuel)', fuel: 'motorin', city: 5.8, highway: 4.1, combined: 4.8, axleClass: 1 },
        { id: 'focus2_16_lpg', name: '1.6 16V 100/115 HP (LPG)', fuel: 'lpg', city: 10.1, highway: 6.7, combined: 8.0, axleClass: 1 }
      ]
    },
    Mondeo: {
      '2008–2021': [
        { id: 'mondeo_15_ecoboost', name: '1.5 EcoBoost 160 HP (Otomatik)', fuel: 'benzin', city: 9.2, highway: 5.9, combined: 7.2, axleClass: 1 },
        { id: 'mondeo_16_tdci', name: '1.6 TDCi 115 HP (Manuel)', fuel: 'motorin', city: 5.6, highway: 4.1, combined: 4.7, axleClass: 1 }
      ]
    }
  },
  Fiat: {
    'Punto / Grande Punto / Evo': {
      '2006–2018': [
        { id: 'punto_13_mjet', name: '1.3 MultiJet 75/95 HP (Dizel)', fuel: 'motorin', city: 5.2, highway: 3.7, combined: 4.3, axleClass: 1 },
        { id: 'punto_14_fire_lpg', name: '1.4 Fire 77 HP (LPG)', fuel: 'lpg', city: 9.1, highway: 6.1, combined: 7.3, axleClass: 1 },
        { id: 'punto_14_dual', name: '1.4 Fire 77 HP (Dualogic Otomatik)', fuel: 'benzin', city: 7.5, highway: 5.0, combined: 6.0, axleClass: 1 }
      ]
    },
    'Albea / Palio': {
      '2006–2012': [
        { id: 'albea_13_mjet', name: 'Albea 1.3 MultiJet 70 HP (Dizel)', fuel: 'motorin', city: 5.5, highway: 3.9, combined: 4.5, axleClass: 1 },
        { id: 'albea_14_lpg', name: 'Albea / Palio 1.4 Fire (LPG)', fuel: 'lpg', city: 9.3, highway: 6.2, combined: 7.5, axleClass: 1 }
      ]
    }
  },
  Renault: {
    'Clio 3 (2006–2012)': {
      '2006–2012': [
        { id: 'clio3_15_dci', name: '1.5 dCi 65/85 HP (Dizel Manuel)', fuel: 'motorin', city: 5.1, highway: 3.8, combined: 4.3, axleClass: 1 },
        { id: 'clio3_12_16v', name: '1.2 16V 75 HP (Benzin/LPG)', fuel: 'benzin', city: 7.4, highway: 4.9, combined: 5.9, axleClass: 1 }
      ]
    },
    'Megane 2 / Megane 3': {
      '2006–2016': [
        { id: 'megane2_15_dci', name: 'Megane 2 / 3 1.5 dCi 105/110 HP', fuel: 'motorin', city: 5.3, highway: 3.9, combined: 4.5, axleClass: 1 },
        { id: 'megane2_16_lpg', name: 'Megane 2 / 3 1.6 16V 110 HP (LPG)', fuel: 'lpg', city: 9.9, highway: 6.6, combined: 7.9, axleClass: 1 }
      ]
    },
    'Taliant / Kadjar / Talisman': {
      '2016–2026': [
        { id: 'taliant_10_tce', name: 'Taliant 1.0 Turbo 90 HP (X-Tronic)', fuel: 'benzin', city: 6.8, highway: 4.9, combined: 5.7, axleClass: 1 },
        { id: 'kadjar_15_dci', name: 'Kadjar 1.5 dCi 110 HP (EDC)', fuel: 'motorin', city: 5.2, highway: 4.1, combined: 4.5, axleClass: 1 },
        { id: 'talisman_16_dci', name: 'Talisman 1.6 dCi 130/160 HP (EDC)', fuel: 'motorin', city: 5.6, highway: 4.2, combined: 4.8, axleClass: 1 }
      ]
    }
  },
  Volkswagen: {
    'Polo (2006–2026)': {
      '2010–2017 (6R / 6C)': [
        { id: 'polo_14_tdi', name: '1.4 TDI 90 HP (DSG)', fuel: 'motorin', city: 4.6, highway: 3.6, combined: 4.0, axleClass: 1 },
        { id: 'polo_16_tdi', name: '1.6 TDI 90 HP (DSG)', fuel: 'motorin', city: 5.1, highway: 3.8, combined: 4.3, axleClass: 1 },
        { id: 'polo_12_tsi', name: '1.2 TSI 90 HP (DSG)', fuel: 'benzin', city: 6.2, highway: 4.4, combined: 5.1, axleClass: 1 }
      ],
      '2006–2009 (9N3)': [
        { id: 'polo_9n_14_tdi', name: '1.4 TDI 70/80 HP (Manuel)', fuel: 'motorin', city: 5.4, highway: 4.0, combined: 4.6, axleClass: 1 },
        { id: 'polo_9n_14_lpg', name: '1.4 16V 80 HP (LPG)', fuel: 'lpg', city: 9.2, highway: 6.1, combined: 7.3, axleClass: 1 }
      ]
    },
    'Jetta (2006–2018)': {
      '2011–2018 (Mk6)': [
        { id: 'jetta_16_tdi', name: '1.6 TDI 105 HP (DSG)', fuel: 'motorin', city: 5.3, highway: 4.0, combined: 4.5, axleClass: 1 },
        { id: 'jetta_12_tsi', name: '1.2 TSI 105 HP (Manuel/DSG)', fuel: 'benzin', city: 6.8, highway: 4.8, combined: 5.6, axleClass: 1 },
        { id: 'jetta_14_tsi', name: '1.4 TSI 122/125 HP (DSG)', fuel: 'benzin', city: 7.7, highway: 5.2, combined: 6.2, axleClass: 1 }
      ]
    },
    'Golf 5 / Golf 6 (2006–2012)': {
      '2006–2012': [
        { id: 'golf6_16_tdi', name: 'Golf 6 1.6 TDI 105 HP (DSG)', fuel: 'motorin', city: 5.2, highway: 3.9, combined: 4.4, axleClass: 1 },
        { id: 'golf5_16_lpg', name: 'Golf 5/6 1.6 102 HP Hit Motor (LPG)', fuel: 'lpg', city: 10.2, highway: 6.7, combined: 8.1, axleClass: 1 }
      ]
    }
  },
  Hyundai: {
    'Accent Era (2006–2012)': {
      '2006–2012': [
        { id: 'era_15_crdi', name: '1.5 CRDi VGT 110 HP (Dizel)', fuel: 'motorin', city: 5.7, highway: 4.1, combined: 4.7, axleClass: 1 },
        { id: 'era_14_lpg', name: '1.4 Team/Select 97 HP (LPG)', fuel: 'lpg', city: 9.4, highway: 6.2, combined: 7.5, axleClass: 1 }
      ]
    },
    'i10 / i20 (2009–2019) / i30': {
      '2009–2026': [
        { id: 'i10_10_mpi', name: 'i10 1.0 MPI 67 HP (AMT/Manuel)', fuel: 'benzin', city: 6.1, highway: 4.4, combined: 5.1, axleClass: 1 },
        { id: 'i20_old_14_crdi', name: 'i20 1.4 CRDi 90 HP (Dizel)', fuel: 'motorin', city: 5.0, highway: 3.8, combined: 4.3, axleClass: 1 },
        { id: 'i30_16_crdi', name: 'i30 1.6 CRDi 128/136 HP (DCT)', fuel: 'motorin', city: 5.8, highway: 4.3, combined: 4.9, axleClass: 1 }
      ]
    }
  },
  Opel: {
    'Corsa D / E (2007–2019)': {
      '2007–2019': [
        { id: 'corsa_d_13_cdti', name: '1.3 CDTI 75/95 HP (Dizel)', fuel: 'motorin', city: 5.2, highway: 3.7, combined: 4.3, axleClass: 1 },
        { id: 'corsa_e_14_auto', name: '1.4 90 HP (Tam Otomatik / LPG)', fuel: 'lpg', city: 9.5, highway: 6.3, combined: 7.6, axleClass: 1 }
      ]
    },
    'Astra H (2006–2014) / Insignia': {
      '2006–2022': [
        { id: 'astra_h_13_cdti', name: 'Astra H 1.3 CDTI 90 HP (Manuel)', fuel: 'motorin', city: 5.6, highway: 4.0, combined: 4.6, axleClass: 1 },
        { id: 'astra_h_16_lpg', name: 'Astra H 1.6 115 HP (LPG)', fuel: 'lpg', city: 9.9, highway: 6.5, combined: 7.9, axleClass: 1 },
        { id: 'insignia_16_cdti', name: 'Insignia 1.6 CDTI 136 HP (Otomatik)', fuel: 'motorin', city: 6.1, highway: 4.4, combined: 5.1, axleClass: 1 }
      ]
    }
  },
  Honda: {
    'Civic FD6 (2006–2011) / Jazz': {
      '2006–2025': [
        { id: 'civic_fd6_lpg', name: 'Civic FD6 1.6 i-VTEC 125 HP (LPG)', fuel: 'lpg', city: 10.1, highway: 6.6, combined: 8.0, axleClass: 1 },
        { id: 'jazz_14_cvt', name: 'Jazz 1.4 i-VTEC / i-DSI (CVT)', fuel: 'benzin', city: 6.9, highway: 4.9, combined: 5.7, axleClass: 1 },
        { id: 'jazz_ehev', name: 'Jazz 1.5 e:HEV Crosstar Hybrid', fuel: 'benzin', city: 3.8, highway: 4.4, combined: 4.1, axleClass: 1 }
      ]
    }
  },
  Toyota: {
    'Auris / Yaris (2006–2020)': {
      '2006–2020': [
        { id: 'auris_14_d4d', name: 'Auris 1.4 D-4D 90 HP (Dizel)', fuel: 'motorin', city: 5.2, highway: 3.9, combined: 4.4, axleClass: 1 },
        { id: 'auris_16_lpg', name: 'Auris 1.6 Valvematic (LPG)', fuel: 'lpg', city: 9.4, highway: 6.3, combined: 7.5, axleClass: 1 },
        { id: 'yaris_133_auto', name: 'Yaris 1.33 Multidrive S 99 HP', fuel: 'benzin', city: 6.7, highway: 4.8, combined: 5.5, axleClass: 1 }
      ]
    }
  },
  Peugeot: {
    '206 / 207 / 408 / 508': {
      '2006–2026': [
        { id: 'p207_14_hdi', name: '206 / 207 1.4 HDi 70 HP (Dizel)', fuel: 'motorin', city: 5.1, highway: 3.7, combined: 4.3, axleClass: 1 },
        { id: 'p408_12_pt', name: '408 1.2 PureTech 130 HP (EAT8)', fuel: 'benzin', city: 7.1, highway: 5.0, combined: 5.9, axleClass: 1 },
        { id: 'p508_15_bhdi', name: '508 1.5 BlueHDi 130 HP (EAT8)', fuel: 'motorin', city: 5.2, highway: 3.9, combined: 4.4, axleClass: 1 }
      ]
    }
  },
  Citroen: {
    'C-Elysee / C3 / C4 X': {
      '2013–2026': [
        { id: 'celysee_15_bhdi', name: 'C-Elysee 1.5/1.6 BlueHDi 100 HP', fuel: 'motorin', city: 4.6, highway: 3.5, combined: 3.9, axleClass: 1 },
        { id: 'c3_12_pt', name: 'C3 1.2 PureTech 110 HP (EAT6)', fuel: 'benzin', city: 6.5, highway: 4.6, combined: 5.4, axleClass: 1 },
        { id: 'c4x_12_pt', name: 'C4 X 1.2 PureTech 130 HP (EAT8)', fuel: 'benzin', city: 6.8, highway: 4.8, combined: 5.6, axleClass: 1 }
      ]
    }
  },
  Skoda: {
    'Fabia / Rapid / Scala': {
      '2007–2026': [
        { id: 'fabia_10_tsi', name: 'Fabia 1.0 TSI 95/110 HP (DSG)', fuel: 'benzin', city: 6.0, highway: 4.3, combined: 5.0, axleClass: 1 },
        { id: 'rapid_16_tdi', name: 'Rapid 1.6 TDI 90/115 HP (DSG)', fuel: 'motorin', city: 5.0, highway: 3.8, combined: 4.3, axleClass: 1 },
        { id: 'scala_10_tsi', name: 'Scala 1.0 TSI 115 HP (DSG)', fuel: 'benzin', city: 6.2, highway: 4.5, combined: 5.2, axleClass: 1 }
      ]
    }
  }
};

export const EXTRA_BRANDS_DATABASE = {
  // ==========================================================================
  // EK OTOMOBİL MARKALARI (SON 20 YIL)
  // ==========================================================================
  'Chevrolet / Mazda': {
    'Cruze / Aveo / Captiva / Mazda 3': {
      '2006–2022': [
        { id: 'cruze_16_lpg', name: 'Chevrolet Cruze 1.6 124 HP (LPG)', fuel: 'lpg', city: 10.6, highway: 6.9, combined: 8.4, axleClass: 1 },
        { id: 'aveo_13_d', name: 'Chevrolet Aveo 1.3 D 75/95 HP (Dizel)', fuel: 'motorin', city: 5.1, highway: 3.8, combined: 4.3, axleClass: 1 },
        { id: 'captiva_20_d', name: 'Chevrolet Captiva 2.0 D 150 HP (Otomatik)', fuel: 'motorin', city: 9.8, highway: 6.9, combined: 8.1, axleClass: 1 },
        { id: 'mazda3_15_sky', name: 'Mazda 3 1.5 SkyActiv-G 120 HP (Otomatik)', fuel: 'benzin', city: 7.4, highway: 5.1, combined: 6.0, axleClass: 1 }
      ]
    }
  },

  // ==========================================================================
  // ELEKTRİKLİ ARAÇLAR (EV — TÜRKİYE'DE EN ÇOK SATAN ELEKTRİKLİLER)
  // ==========================================================================
  'Togg (Elektrikli EV)': {
    'T10X / T10F': {
      '2023–2026 (EV)': [
        { id: 'ev_togg_t10x_v1', name: 'Togg T10X V1 Standart Menzil (52.4 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 16.5, highway: 19.2, combined: 17.8, batteryKwh: 52.4, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 },
        { id: 'ev_togg_t10x_v2', name: 'Togg T10X V2 Uzun Menzil (88.5 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 16.8, highway: 19.5, combined: 18.1, batteryKwh: 88.5, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 },
        { id: 'ev_togg_t10f_lr', name: 'Togg T10F Uzun Menzil Fastback (88.5 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 15.0, highway: 17.4, combined: 16.2, batteryKwh: 88.5, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 }
      ]
    }
  },
  'Tesla (Elektrikli EV)': {
    'Model Y / Model 3': {
      '2023–2026 (EV)': [
        { id: 'ev_tesla_my_rwd', name: 'Tesla Model Y RWD (60 kWh LFP)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 14.5, highway: 17.4, combined: 15.9, batteryKwh: 60.0, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 },
        { id: 'ev_tesla_my_lr', name: 'Tesla Model Y Long Range AWD (78 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 15.4, highway: 18.2, combined: 16.8, batteryKwh: 78.0, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 },
        { id: 'ev_tesla_m3_hl', name: 'Tesla Model 3 Highland RWD (60 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 13.1, highway: 15.6, combined: 14.3, batteryKwh: 60.0, axleClass: 1, tireSize: '225/45 R17', tireCount: 4 }
      ]
    }
  },
  'BYD (Elektrikli EV)': {
    'Atto 3 / Dolphin / Seal / Seal U EV': {
      '2024–2026 (EV)': [
        { id: 'ev_byd_atto3', name: 'BYD Atto 3 Design (60.4 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 15.6, highway: 18.4, combined: 17.0, batteryKwh: 60.4, axleClass: 1, tireSize: '215/55 R17', tireCount: 4 },
        { id: 'ev_byd_dolphin', name: 'BYD Dolphin (60.4 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 14.2, highway: 17.0, combined: 15.6, batteryKwh: 60.4, axleClass: 1, tireSize: '205/55 R16', tireCount: 4 },
        { id: 'ev_byd_seal', name: 'BYD Seal Excellence AWD (82.5 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 15.8, highway: 18.2, combined: 17.0, batteryKwh: 82.5, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 },
        { id: 'ev_byd_sealu', name: 'BYD Seal U EV (87 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 17.2, highway: 20.1, combined: 18.7, batteryKwh: 87.0, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 }
      ]
    }
  },
  'Hyundai / Kia (Elektrikli EV)': {
    'IONIQ 5 / IONIQ 6 / Kona EV / EV3 / EV6': {
      '2022–2026 (EV)': [
        { id: 'ev_ioniq5', name: 'Hyundai IONIQ 5 (77.4 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 16.0, highway: 19.4, combined: 17.7, batteryKwh: 77.4, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 },
        { id: 'ev_ioniq6', name: 'Hyundai IONIQ 6 (77.4 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 13.6, highway: 16.2, combined: 14.9, batteryKwh: 77.4, axleClass: 1, tireSize: '225/45 R17', tireCount: 4 },
        { id: 'ev_kona_ev', name: 'Hyundai Kona Elektrik (65.4 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 14.4, highway: 17.3, combined: 15.8, batteryKwh: 65.4, axleClass: 1, tireSize: '215/55 R17', tireCount: 4 },
        { id: 'ev_kia_ev3', name: 'Kia EV3 Long Range (81.4 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 14.8, highway: 17.6, combined: 16.2, batteryKwh: 81.4, axleClass: 1, tireSize: '215/55 R17', tireCount: 4 },
        { id: 'ev_kia_ev6', name: 'Kia EV6 GT-Line (77.4 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 15.9, highway: 18.8, combined: 17.3, batteryKwh: 77.4, axleClass: 1, tireSize: '235/50 R19 (SUV/EV)', tireCount: 4 }
      ]
    }
  },
  'Renault / MG / Peugeot / Opel / Volvo / BMW (EV)': {
    'Popüler Elektrikli Modeller': {
      '2020–2026 (EV)': [
        { id: 'ev_megane_etech', name: 'Renault Megane E-Tech (60 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 14.9, highway: 17.9, combined: 16.4, batteryKwh: 60.0, axleClass: 1 },
        { id: 'ev_zoe_52', name: 'Renault Zoe R135 (52 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 13.8, highway: 17.2, combined: 15.5, batteryKwh: 52.0, axleClass: 1 },
        { id: 'ev_mg4', name: 'MG4 Electric Luxury (64 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 14.6, highway: 17.2, combined: 15.9, batteryKwh: 64.0, axleClass: 1 },
        { id: 'ev_peugeot_e2008', name: 'Peugeot e-2008 / e-208 (54 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 14.8, highway: 17.6, combined: 16.2, batteryKwh: 54.0, axleClass: 1 },
        { id: 'ev_opel_corsae', name: 'Opel Corsa-e / Mokka-e (50/54 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 14.9, highway: 17.8, combined: 16.3, batteryKwh: 54.0, axleClass: 1 },
        { id: 'ev_volvo_ex30', name: 'Volvo EX30 Single Motor ER (69 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 15.4, highway: 18.4, combined: 16.9, batteryKwh: 69.0, axleClass: 1 },
        { id: 'ev_bmw_ix1', name: 'BMW iX1 eDrive20 (64.7 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 15.6, highway: 18.5, combined: 17.0, batteryKwh: 64.7, axleClass: 1 },
        { id: 'ev_mb_eqa', name: 'Mercedes-Benz EQA 250+ (70.5 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 15.5, highway: 18.3, combined: 16.9, batteryKwh: 70.5, axleClass: 1 },
        { id: 'ev_skywell_et5', name: 'Skywell ET5 Long Range (86 kWh)', fuel: 'elektrik_dc', vehicleType: 'ev', city: 17.8, highway: 21.0, combined: 19.4, batteryKwh: 86.0, axleClass: 1 }
      ]
    }
  },

  // ==========================================================================
  // KAMYONET & HAFİF TİCARİ (VAN / PANELVAN / PICKUP)
  // ==========================================================================
  'Fiat Ticari (Kamyonet)': {
    'Doblo / Fiorino / Ducato / Pratico': {
      '2006–2026': [
        { id: 'van_doblo_16', name: 'Doblo 1.6 MultiJet 120 HP (1. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 6.5, highway: 4.9, combined: 5.6, maxPayloadTons: 1.0, defaultPayloadTons: 0.3, extraLPerTon: 0.9, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 4, axleClass: 1 },
        { id: 'van_fiorino_13', name: 'Fiorino 1.3 MultiJet 95 HP (1. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 5.5, highway: 4.1, combined: 4.7, maxPayloadTons: 0.7, defaultPayloadTons: 0.2, extraLPerTon: 0.9, tireSize: '185/65 R15', tireCount: 4, axleClass: 1 },
        { id: 'van_ducato_22', name: 'Ducato 2.2/2.3 MultiJet 140 HP Panelvan (2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 9.6, highway: 7.5, combined: 8.4, maxPayloadTons: 1.8, defaultPayloadTons: 0.8, extraLPerTon: 0.85, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 4, axleClass: 2 }
      ]
    }
  },
  'Ford Ticari (Kamyonet)': {
    'Courier / Connect / Custom / Transit / Ranger': {
      '2006–2026': [
        { id: 'van_courier_15', name: 'Tourneo/Transit Courier 1.5 TDCi (1. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 5.6, highway: 4.3, combined: 4.8, maxPayloadTons: 0.7, defaultPayloadTons: 0.2, extraLPerTon: 0.85, axleClass: 1 },
        { id: 'van_connect_18', name: 'Transit Connect 1.8 TDCi 90/110 HP', fuel: 'motorin', vehicleType: 'van', city: 7.4, highway: 5.5, combined: 6.3, maxPayloadTons: 0.9, defaultPayloadTons: 0.3, extraLPerTon: 0.85, axleClass: 1 },
        { id: 'van_custom_20', name: 'Transit Custom 2.0 EcoBlue 130/170 HP (2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 8.6, highway: 6.7, combined: 7.5, maxPayloadTons: 1.4, defaultPayloadTons: 0.5, extraLPerTon: 0.85, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 4, axleClass: 2 },
        { id: 'van_transit_350ed', name: 'Transit 350ED Çift Teker Kamyonet (6 Lastik · 2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 11.4, highway: 8.8, combined: 9.9, maxPayloadTons: 2.5, defaultPayloadTons: 1.2, extraLPerTon: 0.9, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 6, axleClass: 2 },
        { id: 'van_ranger_20', name: 'Ford Ranger 2.0 EcoBlue 4x4 Pickup', fuel: 'motorin', vehicleType: 'van', city: 9.8, highway: 7.6, combined: 8.5, maxPayloadTons: 1.1, defaultPayloadTons: 0.3, extraLPerTon: 0.8, axleClass: 1 }
      ]
    }
  },
  'VW / Mercedes / Renault / PSA Ticari (Kamyonet)': {
    'Caddy / Transporter / Vito / Master / Berlingo': {
      '2006–2026': [
        { id: 'van_caddy_20', name: 'VW Caddy 1.6/2.0 TDI (1. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 6.1, highway: 4.6, combined: 5.2, maxPayloadTons: 0.8, defaultPayloadTons: 0.2, extraLPerTon: 0.85, axleClass: 1 },
        { id: 'van_transporter_t6', name: 'VW Transporter T5/T6 2.0 TDI (2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 8.8, highway: 6.8, combined: 7.7, maxPayloadTons: 1.3, defaultPayloadTons: 0.4, extraLPerTon: 0.85, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 4, axleClass: 2 },
        { id: 'van_vito_114', name: 'Mercedes Vito 114/119 CDI (2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 8.5, highway: 6.4, combined: 7.3, maxPayloadTons: 1.2, defaultPayloadTons: 0.3, extraLPerTon: 0.8, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 4, axleClass: 2 },
        { id: 'van_sprinter_317', name: 'Mercedes Sprinter 317 CDI Panelvan (2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 10.6, highway: 8.2, combined: 9.2, maxPayloadTons: 2.0, defaultPayloadTons: 0.8, extraLPerTon: 0.85, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 4, axleClass: 2 },
        { id: 'van_kangoo_15', name: 'Renault Kangoo 1.5 dCi (1. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 5.6, highway: 4.3, combined: 4.8, maxPayloadTons: 0.7, defaultPayloadTons: 0.2, extraLPerTon: 0.85, axleClass: 1 },
        { id: 'van_master_23', name: 'Renault Master 2.3 dCi Panelvan (2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 10.2, highway: 8.0, combined: 8.9, maxPayloadTons: 2.0, defaultPayloadTons: 0.9, extraLPerTon: 0.85, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 4, axleClass: 2 },
        { id: 'van_rifter_berlingo', name: 'Peugeot Rifter / Citroen Berlingo 1.5 BlueHDi', fuel: 'motorin', vehicleType: 'van', city: 5.8, highway: 4.5, combined: 5.0, maxPayloadTons: 0.8, defaultPayloadTons: 0.2, extraLPerTon: 0.85, axleClass: 1 }
      ]
    }
  },
  'Toyota / Mitsubishi / Isuzu / Iveco / Hyundai (Kamyonet & Pickup)': {
    'Hilux / L200 / Daily / H-100 / Bongo / Canter': {
      '2006–2026': [
        { id: 'van_hilux_24', name: 'Toyota Hilux 2.4 D-4D 4x4 Pickup', fuel: 'motorin', vehicleType: 'van', city: 9.6, highway: 7.4, combined: 8.3, maxPayloadTons: 1.1, defaultPayloadTons: 0.3, extraLPerTon: 0.8, axleClass: 1 },
        { id: 'van_l200_22', name: 'Mitsubishi L200 2.2/2.4 DI-D Pickup', fuel: 'motorin', vehicleType: 'van', city: 9.5, highway: 7.3, combined: 8.2, maxPayloadTons: 1.1, defaultPayloadTons: 0.3, extraLPerTon: 0.8, axleClass: 1 },
        { id: 'van_daily_35c', name: 'Iveco Daily 35C16 Kamyonet (6 Lastik · 2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 11.8, highway: 9.1, combined: 10.2, maxPayloadTons: 3.5, defaultPayloadTons: 1.8, extraLPerTon: 0.85, tireSize: '215/75 R17.5 (Kamyonet / Midibüs)', tireCount: 6, axleClass: 2 },
        { id: 'van_h100_bongo', name: 'Hyundai H-100 / Kia Bongo 2.5 CRDi Kamyonet', fuel: 'motorin', vehicleType: 'van', city: 10.4, highway: 8.1, combined: 9.0, maxPayloadTons: 2.0, defaultPayloadTons: 1.0, extraLPerTon: 0.9, tireSize: '205/75 R16C (Kamyonet / Panelvan)', tireCount: 6, axleClass: 2 },
        { id: 'van_canter_fuso', name: 'Mitsubishi Fuso Canter 3.0D (6 Lastik · 2. Sınıf)', fuel: 'motorin', vehicleType: 'van', city: 13.8, highway: 10.8, combined: 12.1, maxPayloadTons: 4.5, defaultPayloadTons: 2.5, extraLPerTon: 0.85, tireSize: '215/75 R17.5 (Kamyonet / Midibüs)', tireCount: 6, axleClass: 2 }
      ]
    }
  },

  // ==========================================================================
  // MOTOSİKLET & SCOOTER (KGM 6. SINIF AKS · 2 LASTİK)
  // ==========================================================================
  'Honda Motosiklet': {
    'PCX / Dio / Activa / Forza / ADV / NC750X': {
      '2012–2026 (Motosiklet)': [
        { id: 'moto_honda_pcx125', name: 'Honda PCX 125 Scooter (2 Lastik · 6. Sınıf)', fuel: 'benzin', vehicleType: 'moto', city: 2.3, highway: 2.1, combined: 2.2, maxPayloadTons: 0.18, defaultPayloadTons: 0, extraLPerTon: 1.2, tireSize: 'Motosiklet Scooter (2 Lastik)', tireCount: 2, tireUnitPrice: 2450, tireLifeKm: 18000, marketPrice: 175000, maintenanceCost: 2200, maintenanceIntervalKm: 4000, axleClass: 6 },
        { id: 'moto_honda_dio110', name: 'Honda Dio 110 / Activa 125 (Kurye / Şehir İçi)', fuel: 'benzin', vehicleType: 'moto', city: 2.1, highway: 1.9, combined: 2.0, maxPayloadTons: 0.16, defaultPayloadTons: 0, extraLPerTon: 1.2, tireSize: 'Motosiklet Scooter (2 Lastik)', tireCount: 2, tireUnitPrice: 1950, tireLifeKm: 16000, marketPrice: 135000, maintenanceCost: 1800, maintenanceIntervalKm: 4000, axleClass: 6 },
        { id: 'moto_honda_forza250', name: 'Honda Forza 250 / ADV 350 Maxi Scooter', fuel: 'benzin', vehicleType: 'moto', city: 3.4, highway: 3.0, combined: 3.2, maxPayloadTons: 0.2, defaultPayloadTons: 0, extraLPerTon: 1.1, tireSize: 'Motosiklet Touring/Maxi (2 Lastik)', tireCount: 2, tireUnitPrice: 4100, tireLifeKm: 20000, marketPrice: 325000, maintenanceCost: 3500, maintenanceIntervalKm: 6000, axleClass: 6 },
        { id: 'moto_honda_nc750x', name: 'Honda NC750X / Africa Twin 1100 Touring', fuel: 'benzin', vehicleType: 'moto', city: 4.3, highway: 3.7, combined: 4.0, maxPayloadTons: 0.22, defaultPayloadTons: 0, extraLPerTon: 1.0, tireSize: 'Motosiklet Touring/Maxi (2 Lastik)', tireCount: 2, tireUnitPrice: 6800, tireLifeKm: 18000, marketPrice: 640000, maintenanceCost: 5800, maintenanceIntervalKm: 10000, axleClass: 6 }
      ]
    }
  },
  'Yamaha Motosiklet': {
    'NMAX / XMAX / MT-25 / MT-07 / Tracer 9': {
      '2014–2026 (Motosiklet)': [
        { id: 'moto_yamaha_nmax125', name: 'Yamaha NMAX 125 / 155 Scooter', fuel: 'benzin', vehicleType: 'moto', city: 2.4, highway: 2.2, combined: 2.3, maxPayloadTons: 0.18, defaultPayloadTons: 0, extraLPerTon: 1.2, tireSize: 'Motosiklet Scooter (2 Lastik)', tireCount: 2, tireUnitPrice: 2550, tireLifeKm: 18000, marketPrice: 190000, maintenanceCost: 2400, maintenanceIntervalKm: 4000, axleClass: 6 },
        { id: 'moto_yamaha_xmax250', name: 'Yamaha XMAX 250 Tech Max', fuel: 'benzin', vehicleType: 'moto', city: 3.3, highway: 2.9, combined: 3.1, maxPayloadTons: 0.2, defaultPayloadTons: 0, extraLPerTon: 1.1, tireSize: 'Motosiklet Touring/Maxi (2 Lastik)', tireCount: 2, tireUnitPrice: 4200, tireLifeKm: 20000, marketPrice: 335000, maintenanceCost: 3600, maintenanceIntervalKm: 5000, axleClass: 6 },
        { id: 'moto_yamaha_mt25', name: 'Yamaha MT-25 / R25 (250cc)', fuel: 'benzin', vehicleType: 'moto', city: 4.1, highway: 3.4, combined: 3.7, maxPayloadTons: 0.18, defaultPayloadTons: 0, extraLPerTon: 1.1, tireSize: 'Motosiklet Touring/Maxi (2 Lastik)', tireCount: 2, tireUnitPrice: 4800, tireLifeKm: 16000, marketPrice: 310000, maintenanceCost: 3800, maintenanceIntervalKm: 5000, axleClass: 6 },
        { id: 'moto_yamaha_mt07', name: 'Yamaha MT-07 / Tenere 700 / Tracer 9', fuel: 'benzin', vehicleType: 'moto', city: 5.0, highway: 4.2, combined: 4.6, maxPayloadTons: 0.2, defaultPayloadTons: 0, extraLPerTon: 1.0, tireSize: 'Motosiklet Touring/Maxi (2 Lastik)', tireCount: 2, tireUnitPrice: 7200, tireLifeKm: 15000, marketPrice: 590000, maintenanceCost: 6200, maintenanceIntervalKm: 10000, axleClass: 6 }
      ]
    }
  },
  'Bajaj / CFMoto / Vespa / BMW / Yerli (Motosiklet)': {
    'Pulsar / Dominar / CFMoto / Vespa / GS / 125cc': {
      '2015–2026 (Motosiklet)': [
        { id: 'moto_bajaj_ns200', name: 'Bajaj Pulsar NS200 / RS200 (200cc)', fuel: 'benzin', vehicleType: 'moto', city: 3.2, highway: 2.8, combined: 3.0, maxPayloadTons: 0.18, defaultPayloadTons: 0, extraLPerTon: 1.1, tireSize: 'Motosiklet Scooter (2 Lastik)', tireCount: 2, tireUnitPrice: 3100, tireLifeKm: 18000, marketPrice: 175000, maintenanceCost: 2200, maintenanceIntervalKm: 5000, axleClass: 6 },
        { id: 'moto_bajaj_dom400', name: 'Bajaj Dominar D 250 / D 400 Touring', fuel: 'benzin', vehicleType: 'moto', city: 4.2, highway: 3.6, combined: 3.9, maxPayloadTons: 0.2, defaultPayloadTons: 0, extraLPerTon: 1.1, tireSize: 'Motosiklet Touring/Maxi (2 Lastik)', tireCount: 2, tireUnitPrice: 4600, tireLifeKm: 17000, marketPrice: 280000, maintenanceCost: 3400, maintenanceIntervalKm: 5000, axleClass: 6 },
        { id: 'moto_cfmoto_250nk', name: 'CFMoto 250 NK / 250 SR / 450 MT', fuel: 'benzin', vehicleType: 'moto', city: 3.8, highway: 3.2, combined: 3.5, maxPayloadTons: 0.18, defaultPayloadTons: 0, extraLPerTon: 1.1, tireSize: 'Motosiklet Touring/Maxi (2 Lastik)', tireCount: 2, tireUnitPrice: 4400, tireLifeKm: 17000, marketPrice: 240000, maintenanceCost: 3100, maintenanceIntervalKm: 5000, axleClass: 6 },
        { id: 'moto_vespa_150', name: 'Vespa Primavera 150 / GTS 300', fuel: 'benzin', vehicleType: 'moto', city: 3.0, highway: 2.6, combined: 2.8, maxPayloadTons: 0.18, defaultPayloadTons: 0, extraLPerTon: 1.1, tireSize: 'Motosiklet Scooter (2 Lastik)', tireCount: 2, tireUnitPrice: 3600, tireLifeKm: 18000, marketPrice: 310000, maintenanceCost: 3800, maintenanceIntervalKm: 5000, axleClass: 6 },
        { id: 'moto_bmw_gs1300', name: 'BMW R 1250 GS / R 1300 GS Adventure', fuel: 'benzin', vehicleType: 'moto', city: 5.8, highway: 4.9, combined: 5.3, maxPayloadTons: 0.24, defaultPayloadTons: 0, extraLPerTon: 1.0, tireSize: 'Motosiklet Touring/Maxi (2 Lastik)', tireCount: 2, tireUnitPrice: 9500, tireLifeKm: 16000, marketPrice: 1650000, maintenanceCost: 11000, maintenanceIntervalKm: 10000, axleClass: 6 },
        { id: 'moto_local_125', name: 'RKS / Kuba / Mondial / SYM 125cc Scooter', fuel: 'benzin', vehicleType: 'moto', city: 2.5, highway: 2.2, combined: 2.3, maxPayloadTons: 0.15, defaultPayloadTons: 0, extraLPerTon: 1.2, tireSize: 'Motosiklet Scooter (2 Lastik)', tireCount: 2, tireUnitPrice: 1750, tireLifeKm: 15000, marketPrice: 85000, maintenanceCost: 1400, maintenanceIntervalKm: 3000, axleClass: 6 }
      ]
    }
  }
};

export const EXTRA_BRAND_CATEGORY_LISTS = {
  ev: [
    'Togg (Elektrikli EV)',
    'Tesla (Elektrikli EV)',
    'BYD (Elektrikli EV)',
    'Hyundai / Kia (Elektrikli EV)',
    'Renault / MG / Peugeot / Opel / Volvo / BMW (EV)',
    'Togg',
    'Tesla',
    'BYD'
  ],
  van: [
    'Fiat Ticari (Kamyonet)',
    'Ford Ticari (Kamyonet)',
    'VW / Mercedes / Renault / PSA Ticari (Kamyonet)',
    'Toyota / Mitsubishi / Isuzu / Iveco / Hyundai (Kamyonet & Pickup)'
  ],
  moto: [
    'Honda Motosiklet',
    'Yamaha Motosiklet',
    'Bajaj / CFMoto / Vespa / BMW / Yerli (Motosiklet)'
  ]
};

export const EXTRA_TIRE_PRESETS = [
  { size: 'Motosiklet Scooter (2 Lastik)', label: 'Motosiklet Scooter (110/70-130/70 — 2 Lastik)', unitPrice: 2450, count: 2, lifeKm: 18000, category: 'moto' },
  { size: 'Motosiklet Touring/Maxi (2 Lastik)', label: 'Motosiklet Touring / Maxi (120/70-160/60 — 2 Lastik)', unitPrice: 4800, count: 2, lifeKm: 18000, category: 'moto' },
  { size: '205/75 R16C (Kamyonet / Panelvan)', label: '205/75 R16C (Transit / Doblo / Transporter / Ducato — 4-6 Lastik)', unitPrice: 5400, count: 4, lifeKm: 65000, category: 'van' }
];
