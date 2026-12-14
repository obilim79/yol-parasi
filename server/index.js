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
  fetchOsrmDirections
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

// Live Location Autocomplete (Turkey)
app.get('/api/geo/search', async (req, res) => {
  try {
    const q = String(req.query.q || '');
    const limit = Math.min(10, Math.max(1, Number(req.query.limit || 7)));
    const results = await searchTurkeyLocations(q, limit);
    res.json({ query: q, results });
  } catch (err) {
    res.status(500).json({ error: 'Konum araması başarısız', detail: err.message, results: [] });
  }
});

// Live GPS Reverse Geocoding -> Province / District / Neighborhood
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
