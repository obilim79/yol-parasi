# Yol Parası

Türkiye'nin 81 ilinde **akaryakıt, elektrikli araç (AC/DC) şarj, KGM köprü/otoyol geçiş ücretleri, İSPARK otopark ve büyükşehir otobüs/metro tarifelerini** gerçek kaynaklardan anlık çekerek tüm ulaşım seçeneklerini karşılaştıran multimodal yol maliyeti hesaplayıcı.

## Canlı Veri Kaynakları (`/api/prices/*`)

- **Akaryakıt (81 İl):** Döviz.com / EPDK pompa fiyatları (`/api/prices/fuel?city=Bursa`)
- **EV Şarj (AC/DC):** Elektrikli Türkiye — ZES, Trugo, Eşarj, Voltrun, TÜVTÜRK, Tesla (`/api/prices/ev`)
- **Köprü & Otoyol (KGM):** Osmangazi, 15 Temmuz/FSM, Avrasya Tüneli, YSS & KMO, 1915 Çanakkale, O-4, O-5, O-21 (`/api/prices/tolls`)
- **Otopark:** İSPARK canlı saatlik/günlük tarife endeksi (`/api/prices/parking`)
- **Otobüs & Metro:** İstanbulkart (İETT/Metro), BURULAŞ (BursaRay/Tramvay/Otobüs), Ankara EGO, İzmirim Kart (`/api/prices/transit`)
- **Birleşik Senkronizasyon:** `/api/prices/all?fromCity=Bursa&toCity=İstanbul&force=1`

## Kurulum & Çalıştırma

```bash
npm install
npm start
```

Uygulama ve canlı fiyat API sunucusu varsayılan olarak `http://localhost:3001` adresinde çalışır.

### Geliştirme Modu

```bash
# 1. Terminal — Canlı fiyat API sunucusu
npm run server

# 2. Terminal — Vite geliştirme sunucusu
npm run dev
```
