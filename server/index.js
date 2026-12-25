import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import {
  fetchAllLivePrices,
  fetchLiveFuelForCity,
  fetchLiveEvCharging,
  fetchLiveTolls,
  fetchLiveParking,
  fetchLiveTransit
} from './priceService.js';
import {
  searchTurkeyLocations,
  reverseGeocodeTurkey,
  fetchOsrmDirections,
  lookupVehicleFuelWeb,
  fetchNearbyTransitStops
} from './geoService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'Yol Parası', timestamp: new Date().toISOString() });
});

// Combined live prices endpoint (fuel for fromCity & toCity + EV + tolls + parking + transit)
app.get('/api/prices/all', async (req, res) => {
  try {
    const fromCity = String(req.query.fromCity || 'Bursa');
    const toCity = String(req.query.toCity || 'İstanbul');
    const force = req.query.force === '1' || req.query.force === 'true';
    const data = await fetchAllLivePrices({ fromCity, toCity, force });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Canlı fiyatlar alınırken hata oluştu', detail: err.message });
  }
});

// Individual endpoints for targeted refresh
app.get('/api/prices/fuel', async (req, res) => {
  try {
    const city = String(req.query.city || 'Bursa');
    const force = req.query.force === '1' || req.query.force === 'true';
    const [fuel, ev] = await Promise.all([
      fetchLiveFuelForCity(city, force),
      fetchLiveEvCharging(force)
    ]);
    res.json({
      ...fuel,
      prices: { ...fuel.prices, elektrik_ac: ev.elektrik_ac, elektrik_dc: ev.elektrik_dc },
      ev
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/prices/ev', async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    res.json(await fetchLiveEvCharging(force));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/prices/tolls', async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    res.json(await fetchLiveTolls(force));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/prices/parking', async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    res.json(await fetchLiveParking(force));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/prices/transit', async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    res.json(await fetchLiveTransit(force));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Live Location & POI Autocomplete (Turkey — ArcGIS + Photon + Nominatim)
app.get('/api/geo/search', async (req, res) => {
  try {
    const q = String(req.query.q || '');
    const limit = Math.min(10, Math.max(1, Number(req.query.limit || 8)));
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : null;
    const lng = req.query.lng !== undefined ? Number(req.query.lng) : null;
    const results = await searchTurkeyLocations(q, limit, lat, lng);
    res.json({ query: q, results });
  } catch (err) {
    res.status(500).json({ error: 'Konum araması başarısız', detail: err.message, results: [] });
  }
});

// Live GPS Reverse Geocoding -> Street / Neighborhood / District / Province
app.get('/api/geo/reverse', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const location = await reverseGeocodeTurkey(lat, lng);
    res.json({ ok: true, location });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'GPS konumu çözümlenemedi', detail: err.message });
  }
});

// Nearby real transit stops (Overpass OSM + graceful fallback)
app.get('/api/transit/nearby', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const data = await fetchNearbyTransitStops(lat, lng);
    res.json({ ok: true, ...data });
  } catch (err) {
    res.json({ ok: false, busStops: [], metroStations: [], ferryPiers: [], source: 'fallback' });
  }
});

// Live OSRM Turn-by-Turn Turkish Directions
app.get('/api/route/directions', async (req, res) => {
  try {
    const data = await fetchOsrmDirections({
      fromLat: req.query.fromLat,
      fromLng: req.query.fromLng,
      toLat: req.query.toLat,
      toLng: req.query.toLng,
      viaLat: req.query.viaLat,
      viaLng: req.query.viaLng
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Yol tarifi alınamadı', detail: err.message });
  }
});

// Server-side GeoIP fallback when browser Geolocation API is unavailable/blocked
app.get('/api/geo/ip', async (req, res) => {
  try {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const rawIp = fwd || req.socket?.remoteAddress || '';
    const isPrivate =
      !rawIp ||
      rawIp === '::1' ||
      rawIp.startsWith('127.') ||
      rawIp.startsWith('10.') ||
      rawIp.startsWith('192.168.') ||
      rawIp.startsWith('::ffff:127.') ||
      rawIp.startsWith('::ffff:10.') ||
      rawIp.startsWith('::ffff:192.168.');
    const ipParam = isPrivate ? '' : encodeURIComponent(rawIp.replace(/^::ffff:/, ''));

    const providers = [
      ipParam ? `https://ipwho.is/${ipParam}` : 'https://ipwho.is/',
      ipParam ? `https://ipapi.co/${ipParam}/json/` : 'https://ipapi.co/json/'
    ];

    for (const url of providers) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      try {
        const upstream = await fetch(url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'YolParasiApp/2.0' }
        });
        clearTimeout(timer);
        if (!upstream.ok) continue;
        const data = await upstream.json();
        const lat = Number(data.latitude ?? data.lat);
        const lng = Number(data.longitude ?? data.lon);
        const countryCode = String(data.country_code || data.countryCode || '').toUpperCase();
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          const inTurkey =
            countryCode === 'TR' || (lat >= 35.5 && lat <= 42.5 && lng >= 25.5 && lng <= 45.0);
          if (inTurkey) {
            let loc = null;
            try {
              loc = await reverseGeocodeTurkey(lat, lng);
            } catch {
              loc = {
                province: data.region || data.city || 'İstanbul',
                district: data.city || 'Merkez',
                neighborhood: `${data.city || 'Merkez'} (Ağ Konumu)`,
                shortLabel: `${data.city || 'Merkez'} — ${data.region || 'Türkiye'}`,
                lat,
                lng
              };
            }
            return res.json({ ok: true, source: 'ip', inTurkey: true, location: loc });
          }
          return res.json({
            ok: false,
            inTurkey: false,
            countryCode,
            error: 'Ağ konumu Türkiye dışında görünüyor'
          });
        }
      } catch {
        clearTimeout(timer);
      }
    }
    return res.json({ ok: false, error: 'Ağ konum servisine erişilemedi' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Live web / smart fuel consumption lookup for manual vehicles
app.get('/api/vehicle/lookup', async (req, res) => {
  try {
    const query = String(req.query.q || '').trim();
    const category = String(req.query.category || 'car');
    const fuelHint = String(req.query.fuel || '');
    const data = await lookupVehicleFuelWeb({ query, category, fuelHint });
    res.json(data);
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// Same-origin cached OpenStreetMap tile proxy for Canvas Animation & GIF/Video Export
const tileCache = new Map();
app.get('/api/map/tile/:z/:x/:y.png', async (req, res) => {
  const z = Number(req.params.z);
  const x = Number(req.params.x);
  const y = Number(req.params.y);
  if (
    !Number.isInteger(z) ||
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    z < 0 ||
    z > 18 ||
    x < 0 ||
    y < 0
  ) {
    return res.status(400).send('Invalid tile coordinates');
  }

  const key = `${z}/${x}/${y}`;
  const cached = tileCache.get(key);
  if (cached) {
    res.setHeader('Content-Type', cached.contentType || 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(cached.buf);
  }

  try {
    const candidates = [
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`,
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`
    ];

    let lastStatus = 502;
    for (const tileUrl of candidates) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const upstream = await fetch(tileUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'image/jpeg,image/png,image/*,*/*;q=0.8'
          }
        });
        clearTimeout(timer);

        if (upstream.ok) {
          const contentType = upstream.headers.get('content-type') || 'image/jpeg';
          const buf = Buffer.from(await upstream.arrayBuffer());
          if (buf.length < 500) continue;
          if (tileCache.size > 600) {
            const firstKey = tileCache.keys().next().value;
            tileCache.delete(firstKey);
          }
          tileCache.set(key, { buf, contentType });

          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.setHeader('Access-Control-Allow-Origin', '*');
          return res.send(buf);
        }
        lastStatus = upstream.status;
      } catch {
        clearTimeout(timer);
      }
    }
    return res.status(lastStatus).send('Tile upstream error');
  } catch (err) {
    return res.status(502).send(`Tile fetch failed: ${err.message}`);
  }
});

// Serve built React frontend if dist exists
const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Yol Parası API & Web sunucusu http://localhost:${PORT} adresinde çalışıyor.`);
});
