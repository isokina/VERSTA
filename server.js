import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getCliFlag(name) {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return null;
}

const cliPort = Number(getCliFlag('--port'));
const PORT = (Number.isInteger(cliPort) && cliPort > 0 && cliPort < 65536)
  ? cliPort
  : (Number(process.env.DEFAULT_APP_PORT) || 3000);
const HOST = getCliFlag('--host') || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';
const USER_AGENT = 'VERSTA-RoutePlanner/2.0 (https://github.com/versta-map)';
const UPSTREAM_TIMEOUT_MS = 8000;

// Strictly allowlisted upstream tile templates (no arbitrary URLs ever fetched).
const TILE_PROVIDERS = {
  osm: [
    (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    (z, x, y) => `https://a.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}.png`,
  ],
  voyager: [
    (z, x, y) => `https://a.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}.png`,
    (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
  ],
  topo: [
    (z, x, y) => `https://a.tile.opentopomap.org/${z}/${x}/${y}.png`,
    (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
  ],
  dark: [
    (z, x, y) => `https://a.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}.png`,
    (z, x, y) => `https://b.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}.png`,
  ],
};

// Strictly allowlisted routing profiles.
const ROUTE_PROVIDERS = {
  driving: [
    'https://routing.openstreetmap.de/routed-car/route/v1/driving',
    'https://router.project-osrm.org/route/v1/driving',
  ],
  cycling: [
    'https://routing.openstreetmap.de/routed-bike/route/v1/driving',
    'https://router.project-osrm.org/route/v1/driving',
  ],
  walking: [
    'https://routing.openstreetmap.de/routed-foot/route/v1/driving',
    'https://router.project-osrm.org/route/v1/driving',
  ],
};

// Bounded LRU in-memory tile cache to keep pan/zoom instant and limit memory usage.
const MAX_CACHED_TILES = 400;
const tileCache = new Map();

function getCachedTile(key) {
  const entry = tileCache.get(key);
  if (!entry) return null;
  tileCache.delete(key);
  tileCache.set(key, entry);
  return entry;
}

function setCachedTile(key, value) {
  if (tileCache.has(key)) {
    tileCache.delete(key);
  } else if (tileCache.size >= MAX_CACHED_TILES) {
    const oldestKey = tileCache.keys().next().value;
    if (oldestKey !== undefined) {
      tileCache.delete(oldestKey);
    }
  }
  tileCache.set(key, value);
}

function parseStrictInt(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const num = Number.parseInt(value, 10);
  return Number.isSafeInteger(num) ? num : null;
}

function parseCoordList(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 1500) return null;
  const segments = raw.split(';');
  if (segments.length < 2 || segments.length > 25) return null;

  const validated = [];
  for (const seg of segments) {
    const parts = seg.split(',');
    if (parts.length !== 2) return null;
    const lon = Number(parts[0]);
    const lat = Number(parts[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    validated.push(`${lon.toFixed(6)},${lat.toFixed(6)}`);
  }
  return validated.join(';');
}

async function fetchWithTimeout(url, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        ...headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // 1. Same-origin map tile proxy with automatic provider fallback & bounded LRU cache.
  app.get('/api/tiles/:style/:z/:x/:y.png', async (req, res) => {
    const style = req.params.style;
    const templates = TILE_PROVIDERS[style];
    if (!templates) {
      return res.status(400).json({ error: 'Unsupported map style' });
    }

    const z = parseStrictInt(req.params.z);
    const x = parseStrictInt(req.params.x);
    const y = parseStrictInt(req.params.y);
    if (z === null || x === null || y === null || z < 0 || z > 19) {
      return res.status(400).json({ error: 'Invalid tile zoom or coordinates' });
    }

    const maxTileIndex = 2 ** z;
    if (x < 0 || x >= maxTileIndex || y < 0 || y >= maxTileIndex) {
      return res.status(400).json({ error: 'Tile coordinates out of bounds' });
    }

    const cacheKey = `${style}/${z}/${x}/${y}`;
    const cached = getCachedTile(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.status(200).send(cached.buffer);
    }

    for (const buildUrl of templates) {
      try {
        const upstream = await fetchWithTimeout(buildUrl(z, x, y), {
          Accept: 'image/png,image/*;q=0.8',
        });
        if (!upstream.ok) continue;

        const contentType = upstream.headers.get('content-type') || 'image/png';
        if (!contentType.startsWith('image/')) continue;

        const arrayBuf = await upstream.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        if (buffer.length === 0 || buffer.length > 512 * 1024) continue;

        setCachedTile(cacheKey, { buffer, contentType });
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.status(200).send(buffer);
      } catch {
        // Try next fallback provider.
      }
    }

    return res.status(502).json({ error: 'Upstream tile servers unavailable' });
  });

  // 2. Same-origin forward geocoding proxy (Nominatim).
  app.get('/api/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 200) {
      return res.status(400).json({ error: 'Invalid search query' });
    }
    const lang = req.query.lang === 'en' ? 'en' : 'ru';

    const params = new URLSearchParams({
      q,
      format: 'jsonv2',
      limit: '6',
      addressdetails: '1',
      'accept-language': lang,
    });

    try {
      const upstream = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/search?${params.toString()}`,
        { Accept: 'application/json' }
      );
      if (!upstream.ok) {
        return res.status(502).json({ error: `Geocoding upstream HTTP ${upstream.status}` });
      }
      const data = await upstream.json();
      return res.json(data);
    } catch {
      return res.status(502).json({ error: 'Geocoding service unavailable' });
    }
  });

  // 3. Same-origin reverse geocoding proxy (Nominatim).
  app.get('/api/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({ error: 'Invalid coordinates' });
    }
    const lang = req.query.lang === 'en' ? 'en' : 'ru';

    const params = new URLSearchParams({
      lat: lat.toFixed(6),
      lon: lon.toFixed(6),
      format: 'jsonv2',
      zoom: '18',
      'accept-language': lang,
    });

    try {
      const upstream = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
        { Accept: 'application/json' }
      );
      if (!upstream.ok) {
        return res.status(502).json({ error: `Reverse geocoding upstream HTTP ${upstream.status}` });
      }
      const data = await upstream.json();
      return res.json(data);
    } catch {
      return res.status(502).json({ error: 'Reverse geocoding unavailable' });
    }
  });

  // 4. Same-origin street routing proxy (OSRM with automatic fallback).
  app.get('/api/route', async (req, res) => {
    const profile = typeof req.query.profile === 'string' && ROUTE_PROVIDERS[req.query.profile]
      ? req.query.profile
      : 'driving';
    const coords = parseCoordList(req.query.coords);
    if (!coords) {
      return res.status(400).json({ error: 'Invalid route coordinates' });
    }

    const providers = ROUTE_PROVIDERS[profile];
    for (const baseUrl of providers) {
      try {
        const upstream = await fetchWithTimeout(
          `${baseUrl}/${coords}?overview=full&geometries=geojson&steps=true`,
          { Accept: 'application/json' }
        );
        if (!upstream.ok) continue;
        const data = await upstream.json();
        if (data?.code === 'Ok' && Array.isArray(data.routes) && data.routes.length > 0) {
          return res.json(data);
        }
      } catch {
        // Try fallback routing server.
      }
    }

    return res.status(502).json({ error: 'Routing servers unavailable' });
  });

  // 5. Frontend serving: bind port 3000 immediately and serve clean self-contained bundle from dist/.
  // Rebuild automatically only if dist/index.html is missing or older than source files.
  const distDir = path.join(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  let activeBuild = null;

  function getNewestSourceMtime() {
    let newest = 0;
    const candidates = [
      path.join(__dirname, 'index.html'),
      path.join(__dirname, 'vite.config.js'),
    ];
    for (const dir of ['js', 'css']) {
      const fullDir = path.join(__dirname, dir);
      if (!fs.existsSync(fullDir)) continue;
      for (const name of fs.readdirSync(fullDir)) {
        candidates.push(path.join(fullDir, name));
      }
    }
    for (const file of candidates) {
      try {
        const mtime = fs.statSync(file).mtimeMs;
        if (mtime > newest) newest = mtime;
      } catch {
        // Ignore missing optional files.
      }
    }
    return newest;
  }

  function needsBuild() {
    if (!fs.existsSync(distIndex)) return true;
    if (IS_PROD) return false;
    try {
      const distMtime = fs.statSync(distIndex).mtimeMs;
      return getNewestSourceMtime() > distMtime;
    } catch {
      return true;
    }
  }

  function ensureBundleReady() {
    if (activeBuild) return activeBuild;
    if (!needsBuild()) return Promise.resolve();

    activeBuild = (async () => {
      const { build } = await import('vite');
      await build({
        root: __dirname,
        logLevel: 'warn',
      });
    })().finally(() => {
      activeBuild = null;
    });
    return activeBuild;
  }

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true, proxy: true });
  });

  const blocked = new Set(['/server.js', '/vite.config.js', '/package.json', '/package-lock.json']);
  app.use((req, res, next) => {
    if (blocked.has(req.path)) return res.status(404).end();
    next();
  });

  app.use(async (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    try {
      await ensureBundleReady();
      next();
    } catch (err) {
      console.error('Frontend bundle build failed:', err);
      res.status(500).send('Failed to prepare frontend assets');
    }
  });

  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );

  app.get('/', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(distIndex);
  });

  const server = app.listen(PORT, HOST, () => {
    console.log(`VERSTA unified server (${IS_PROD ? 'prod' : 'dev'}) listening on http://${HOST}:${PORT}`);
    // Pre-warm dist/ in background after the port is already open if a rebuild is needed.
    if (needsBuild()) {
      ensureBundleReady().catch((err) => {
        console.error('Background frontend build error:', err);
      });
    }
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start VERSTA server:', err);
  process.exit(1);
});
