let activeSearchController = null;
let activeRouteController = null;
let proxyCheckPromise = null;

const SPEED_MPS = {
  driving: 13.9, // ~50 km/h average fallback
  cycling: 4.4, // ~16 km/h
  walking: 1.35, // ~4.9 km/h
};

const DIRECT_ROUTE_PROVIDERS = {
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

export function isStaticHostHint() {
  try {
    const { protocol, hostname } = window.location;
    if (protocol === 'file:') return true;
    return hostname.endsWith('.github.io');
  } catch {
    return false;
  }
}

/**
 * Detects whether the local VERSTA Express proxy (/api/*) is available.
 * Returns false immediately on GitHub Pages (*.github.io) so static hosting
 * uses direct Nominatim / OSRM / OSM tile endpoints with zero delay.
 */
export function detectLocalProxy() {
  if (proxyCheckPromise) return proxyCheckPromise;
  if (isStaticHostHint()) {
    proxyCheckPromise = Promise.resolve(false);
    return proxyCheckPromise;
  }

  proxyCheckPromise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1500);
    try {
      const res = await fetch('./api/health', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data && data.proxy === true);
    } catch {
      return false;
    } finally {
      window.clearTimeout(timer);
    }
  })();

  return proxyCheckPromise;
}

/**
 * Supports direct coordinate entry like "47.0945, 51.9236" in addition to geocoding.
 */
function parseDirectCoordinates(query) {
  const match = query.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return {
    lat,
    lon,
    name: `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
    address: 'GPS Coordinates',
  };
}

function normalizeSearchItems(data, fallbackQuery) {
  if (!Array.isArray(data)) return [];
  return data.map((item) => {
    const parts = (item.display_name || '').split(',').map((s) => s.trim());
    const primary = item.name || parts[0] || fallbackQuery;
    const secondary = parts.slice(item.name ? 1 : 0, 4).join(', ');
    return {
      lat: Number(item.lat),
      lon: Number(item.lon),
      name: primary,
      address: secondary || item.display_name || '',
    };
  });
}

export async function searchPlaces(query, lang = 'ru') {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const direct = parseDirectCoordinates(trimmed);
  if (direct) return [direct];

  if (activeSearchController) {
    activeSearchController.abort();
  }
  activeSearchController = new AbortController();
  const { signal } = activeSearchController;
  const safeLang = lang === 'en' ? 'en' : 'ru';
  const useProxy = await detectLocalProxy();

  if (useProxy) {
    try {
      const params = new URLSearchParams({ q: trimmed, lang: safeLang });
      const response = await fetch(`./api/search?${params.toString()}`, {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        return normalizeSearchItems(await response.json(), trimmed);
      }
    } catch (err) {
      if (err.name === 'AbortError') throw err;
    }
  }

  // Direct Nominatim geocoding (used on GitHub Pages & static deployments).
  const directParams = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    limit: '6',
    addressdetails: '1',
    'accept-language': safeLang,
  });

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${directParams.toString()}`,
    {
      signal,
      headers: { Accept: 'application/json' },
    }
  );

  if (!response.ok) {
    throw new Error(`Search HTTP ${response.status}`);
  }

  return normalizeSearchItems(await response.json(), trimmed);
}

function normalizeReverseResult(data, lat, lon) {
  if (!data || typeof data !== 'object') return null;
  const addr = data.address || {};
  const road = [addr.road, addr.house_number].filter(Boolean).join(', ');
  const locality = addr.city || addr.town || addr.village || addr.suburb || '';
  const name = data.name || road || locality || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  return {
    name,
    address: data.display_name || '',
  };
}

export async function reverseGeocode(lat, lon, lang = 'ru') {
  const safeLang = lang === 'en' ? 'en' : 'ru';
  const useProxy = await detectLocalProxy();

  if (useProxy) {
    try {
      const params = new URLSearchParams({
        lat: String(lat),
        lon: String(lon),
        lang: safeLang,
      });
      const response = await fetch(`./api/reverse?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        return normalizeReverseResult(await response.json(), lat, lon);
      }
    } catch {
      // Fall through to direct Nominatim reverse geocoding.
    }
  }

  try {
    const directParams = new URLSearchParams({
      lat: Number(lat).toFixed(6),
      lon: Number(lon).toFixed(6),
      format: 'jsonv2',
      zoom: '18',
      'accept-language': safeLang,
    });
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${directParams.toString()}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!response.ok) return null;
    return normalizeReverseResult(await response.json(), lat, lon);
  } catch {
    return null;
  }
}

export function haversineMeters(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function buildDirectFallbackRoute(points, profile) {
  let distance = 0;
  for (let i = 1; i < points.length; i += 1) {
    distance += haversineMeters(points[i - 1], points[i]);
  }
  const speed = SPEED_MPS[profile] || SPEED_MPS.driving;
  const duration = distance / speed;
  return {
    distance,
    duration,
    profile,
    isFallback: true,
    geometry: {
      type: 'LineString',
      coordinates: points.map((p) => [p.lon, p.lat]),
    },
    steps: [],
  };
}

function formatOsrmRoute(rawRoute, profile) {
  const steps = [];
  for (const leg of rawRoute.legs || []) {
    for (const step of leg.steps || []) {
      steps.push({
        distance: step.distance,
        duration: step.duration,
        name: step.name || '',
        maneuver: step.maneuver || {},
      });
    }
  }

  return {
    distance: rawRoute.distance,
    duration: rawRoute.duration,
    geometry: rawRoute.geometry,
    steps,
    profile,
    isFallback: false,
  };
}

export async function fetchRoute(points, profile = 'driving') {
  if (!points || points.length < 2) {
    throw new Error('At least two waypoints are required');
  }

  if (activeRouteController) {
    activeRouteController.abort();
  }
  activeRouteController = new AbortController();
  const { signal } = activeRouteController;

  const safeProfile = DIRECT_ROUTE_PROVIDERS[profile] ? profile : 'driving';
  const coords = points.map((p) => `${Number(p.lon).toFixed(6)},${Number(p.lat).toFixed(6)}`).join(';');
  const useProxy = await detectLocalProxy();

  if (useProxy) {
    try {
      const params = new URLSearchParams({ profile: safeProfile, coords });
      const response = await fetch(`./api/route?${params.toString()}`, {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const data = await response.json();
        if (data?.code === 'Ok' && data.routes?.length) {
          return formatOsrmRoute(data.routes[0], safeProfile);
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') throw err;
    }
  }

  // Direct OSRM routing (used on GitHub Pages & static deployments, or if local proxy fails).
  const providers = DIRECT_ROUTE_PROVIDERS[safeProfile];
  for (const baseUrl of providers) {
    try {
      const response = await fetch(
        `${baseUrl}/${coords}?overview=full&geometries=geojson&steps=true`,
        {
          signal,
          headers: { Accept: 'application/json' },
        }
      );
      if (!response.ok) continue;
      const data = await response.json();
      if (data?.code === 'Ok' && data.routes?.length) {
        return formatOsrmRoute(data.routes[0], safeProfile);
      }
    } catch (err) {
      if (err.name === 'AbortError') throw err;
    }
  }

  return buildDirectFallbackRoute(points, safeProfile);
}
