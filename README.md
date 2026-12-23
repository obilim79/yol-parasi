# Yol Parası

Türkiye'nin 81 ilinde **akaryakıt, elektrikli araç (AC/DC) şarj, KGM köprü/otoyol geçiş ücretleri, İSPARK otopark ve büyükşehir otobüs/metro tarifelerini** gerçek kaynaklardan anlık çekerek tüm ulaşım seçeneklerini karşılaştıran, **GPS otomatik doldurma** ve **canlı taksimetre navigasyon** destekli multimodal yol maliyeti hesaplayıcı.

## Öne Çıkan Özellikler

- **Sade Tam Ekran Harita Odaklı Navigasyon Arayüzü:** Tek ekranda `Rota`, `Rotalar (10 adet)`, `Garajım` ve `Tarifeler` sekmeleri; sürüklenebilir A/B pinleri ve haritadan tek tıkla konum seçimi.
- **Kayıtlı 10 Güzergâh (İsim + 12 Simge · Ev ↔ İş):** En fazla 10 sık kullanılan rotayı özel isim ve simgeyle (`Ev`, `İş`, `Ev ↔ İş`, `Okul`, `Havalimanı`, `Tatil`, `Kamyon` vb.) kalıcı olarak kaydetme, tek tıkla yükleme, dönüş yönünde ters çevirme, yeniden adlandırma ve silme.
- **Araç Garajı (Otomobil, Kamyon/TIR, Otobüs + Lastik & Yük):** Kendi araçlarınızı takma adıyla garajınıza kaydedin; popüler kamyon/TIR (Ford F-MAX, Actros, Scania, Volvo FH, MAN TGX, DAF XF, Iveco S-Way, Isuzu NPR) ve otobüs/midibüs (Travego, Tourismo, Setra, Lion's Coach, Temsa, Otokar, Isuzu Novo) modelleri, `4–12` lastik aşınması, KGM 1–6. aks sınıfları ve yük tonajına (`₺/ton`) göre yakıt/maliyet hesaplaması.
- **Çok Katmanlı GPS & Konum Bulma:** 2 aşamalı tarayıcı GPS (`highAccuracy` → ağ hassasiyeti), sunucu GeoIP yedeği (`/api/geo/ip`), 3 katmanlı ters geocoding (`/api/geo/reverse` → Nominatim → çevrimdışı Türkiye eşleşmesi) ve haritaya dokunarak anında nokta seçimi.
- **Canlı Navigasyon & Haritada İzlenen Taksimetre:** Yol aldıkça kilometreye göre gerçek zamanlı artan maliyet sayacı (`₺`), köprü/gişe/feribot geçiş bildirimleri, haritada hareket eden araç & maliyet balonu, geçilen parlak rota izi, Türkçe sesli yol tarifi, gerçek GPS (`watchPosition`) ve hızlandırılmış simülasyon (`1x / 10x / 30x / 80x`).
- **Konuma Göre Rota Animasyon Stüdyosu (`GIF / MP4 / WEBM`):** `9:16`, `16:9`, `1:1`, `4:5`, `3:4` kadraj ve `3–30 sn` süre seçenekleriyle gerçek harita karoları üzerinde dönen araç animasyonu ve GIF/video dışa aktarma.

## Canlı Veri Kaynakları (`/api/*`)

- **Akaryakıt (81 İl):** Döviz.com / EPDK pompa fiyatları (`/api/prices/fuel?city=Bursa`)
- **EV Şarj (AC/DC):** Elektrikli Türkiye — ZES, Trugo, Eşarj, Voltrun, TÜVTÜRK, Tesla (`/api/prices/ev`)
- **Köprü & Otoyol (KGM 1–6. Sınıf):** Osmangazi, 15 Temmuz/FSM, Avrasya Tüneli, YSS & KMO, 1915 Çanakkale, O-4, O-5, O-21 (`/api/prices/tolls`)
- **Otopark:** İSPARK canlı saatlik/günlük tarife endeksi (`/api/prices/parking`)
- **Otobüs & Metro:** İstanbulkart (İETT/Metro), BURULAŞ (BursaRay/Tramvay/Otobüs), Ankara EGO, İzmirim Kart (`/api/prices/transit`)
- **Birleşik Senkronizasyon:** `/api/prices/all?fromCity=Bursa&toCity=İstanbul&force=1`
- **Konum, GeoIP, Yol Tarifi & Harita Karosu:** `/api/geo/search`, `/api/geo/reverse`, `/api/geo/ip`, `/api/route/directions`, `/api/map/tile/:z/:x/:y.png`

## Kurulum & Çalıştırma

```bash
npm install
npm start
```

Uygulama ve canlı fiyat/navigasyon API sunucusu varsayılan olarak `http://localhost:3001` adresinde çalışır.

### Geliştirme Modu

```bash
# 1. Terminal — Canlı fiyat ve konum/rota API sunucusu
npm run server

# 2. Terminal — Vite geliştirme sunucusu
npm run dev
```
