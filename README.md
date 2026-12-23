# Yol Parası

Türkiye'nin 81 ilinde **akaryakıt, elektrikli araç (AC/DC) şarj, KGM köprü/otoyol geçiş ücretleri, İSPARK otopark ve büyükşehir otobüs/metro tarifelerini** gerçek kaynaklardan anlık çekerek tüm ulaşım seçeneklerini karşılaştıran, **GPS otomatik doldurma** ve **canlı taksimetre navigasyon** destekli multimodal yol maliyeti hesaplayıcı.

## Öne Çıkan Özellikler

- **Konum Servislerinden Otomatik Doldurma:** Tarayıcı GPS (`Konumumu Bul`) ile ters geocoding (`/api/geo/reverse`) ve 81 il + mahalle + havalimanı + YHT garı destekli canlı adres otomatik tamamlama (`/api/geo/search`).
- **Canlı Multimodal Navigasyon & Yol Tarifi:** Otoyol/köprü/gişe (OSRM gerçek adım adım Türkçe yol tarifi — `/api/route/directions`), arabalı vapur/feribot, BUDO/İDO deniz otobüsü, uçak + havalimanı transferi, TCDD YHT, otobüs + metro, Park Et & Devam Et ve ticari taksi modları için adım adım yönlendirme ve Türkçe sesli yol tarifi.
- **Canlı Taksimetre Maliyet Sayacı:** Yol aldıkça yakıt/EV/taksimetre maliyetini anlık artıran, köprü/otoyol gişeleri, feribot iskeleleri ve toplu taşıma binişlerinde ücreti anında yansıtan gerçek GPS (`watchPosition`) ve hızlandırılmış simülasyon (`1x / 10x / 30x / 80x`) modu.
- **Konuma Göre Rota Animasyon Stüdyosu & Hızlı Önizleme:** Adım 7 (Sonuç) ekranında canlı hızlı önizleme ve Canlı Navigasyon altında tam dışa aktarma stüdyosu (`9:16`, `16:9`, `1:1`, `4:5`, `3:4` kadraj; `GIF`, `MP4`, `WEBM` çıktı; `3–30 sn` süre; dönen araç/kamyon/otobüs/feribot/tren/uçak ikonları ve canlı maliyet HUD'u).
- **Kamyon / TIR, Otobüs, Ticari Lastik & Yük (Ton) Hesaplayıcı:** Türkiye'deki popüler kamyon/TIR (Ford F-MAX, Actros, Scania, Volvo FH, MAN TGX, DAF XF, Iveco S-Way, Isuzu NPR) ve otobüs/midibüs (Travego, Tourismo, Setra, Lion's Coach, Temsa Maraton/Prestij, Otokar Sultan, Isuzu Novo) modelleri; KGM 1–6. aks sınıfları, `4–12` adet ticari lastik aşınması ve yük tonajına göre ek yakıt ile `₺/ton` taşıma maliyeti hesaplaması.

## Canlı Veri Kaynakları (`/api/*`)

- **Akaryakıt (81 İl):** Döviz.com / EPDK pompa fiyatları (`/api/prices/fuel?city=Bursa`)
- **EV Şarj (AC/DC):** Elektrikli Türkiye — ZES, Trugo, Eşarj, Voltrun, TÜVTÜRK, Tesla (`/api/prices/ev`)
- **Köprü & Otoyol (KGM 1–6. Sınıf):** Osmangazi, 15 Temmuz/FSM, Avrasya Tüneli, YSS & KMO, 1915 Çanakkale, O-4, O-5, O-21 (`/api/prices/tolls`)
- **Otopark:** İSPARK canlı saatlik/günlük tarife endeksi (`/api/prices/parking`)
- **Otobüs & Metro:** İstanbulkart (İETT/Metro), BURULAŞ (BursaRay/Tramvay/Otobüs), Ankara EGO, İzmirim Kart (`/api/prices/transit`)
- **Birleşik Senkronizasyon:** `/api/prices/all?fromCity=Bursa&toCity=İstanbul&force=1`
- **Konum, Yol Tarifi & Harita Karosu:** `/api/geo/search`, `/api/geo/reverse`, `/api/route/directions`, `/api/map/tile/:z/:x/:y.png`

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
