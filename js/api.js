let activeSearchController = null;
let activeRouteController = null;

const SPEED_MPS = {
  driving: 13.9, // ~50 km/h average fallback
  cycling: 4.4, // ~16 km/h
  walking: 1.35, // ~4.9 km/h
};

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

export async function searchPlaces(query, lang = 'ru') {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const direct = parseDirectCoordinates(trimmed);
  if (direct) return [direct];

  if (activeSearchController) {
    activeSearchController.abort();
  }
  activeSearchController = new AbortController();

  const params = new URLSearchParams({
    q: trimmed,
    lang: lang === 'en' ? 'en' : 'ru',
  });

  const response = await fetch(`./api/search?${params.toString()}`, {
    signal: activeSearchController.signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Search HTTP ${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) return [];

  return data.map((item) => {
    const parts = (item.display_name || '').split(',').map((s) => s.trim());
    const primary = item.name || parts[0] || trimmed;
    const secondary = parts.slice(item.name ? 1 : 0, 4).join(', ');
    return {
      lat: Number(item.lat),
      lon: Number(item.lon),
      name: primary,
      address: secondary || item.display_name || '',
    };
  });
}

export async function reverseGeocode(lat, lon, lang = 'ru') {
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      lang: lang === 'en' ? 'en' : 'ru',
    });
    const response = await fetch(`./api/reverse?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    const addr = data.address || {};
    const road = [addr.road, addr.house_number].filter(Boolean).join(', ');
    const locality = addr.city || addr.town || addr.village || addr.suburb || '';
    const name = data.name || road || locality || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    return {
      name,
      address: data.display_name || '',
    };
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

export async function fetchRoute(points, profile = 'driving') {
  if (!points || points.length < 2) {
    throw new Error('At least two waypoints are required');
  }

  if (activeRouteController) {
    activeRouteController.abort();
  }
  activeRouteController = new AbortController();
  const { signal } = activeRouteController;

  const coords = points.map((p) => `${p.lon},${p.lat}`).join(';');
  const params = new URLSearchParams({ profile, coords });

  let rawRoute = null;
  try {
    const response = await fetch(`./api/route?${params.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`Route HTTP ${response.status}`);
    }
    const data = await response.json();
    if (data?.code !== 'Ok' || !data.routes?.length) {
      throw new Error(data?.message || 'No route found');
    }
    rawRoute = data.routes[0];
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return buildDirectFallbackRoute(points, profile);
  }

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
