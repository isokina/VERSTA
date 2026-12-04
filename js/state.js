const STORAGE_KEYS = {
  SAVED_ROUTES: 'versta_saved_routes_v2',
  PREFS: 'versta_prefs_v2',
};

const VALID_LAYERS = new Set(['osm', 'voyager', 'topo', 'dark', 'offline']);

function loadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or sandboxed iframe restrictions.
  }
}

const savedPrefs = loadJson(STORAGE_KEYS.PREFS, {});

const state = {
  lang: savedPrefs.lang === 'en' ? 'en' : 'ru',
  theme: savedPrefs.theme === 'dark' ? 'dark' : 'light',
  mapLayer: VALID_LAYERS.has(savedPrefs.mapLayer) ? savedPrefs.mapLayer : 'osm',
  activeView: 'planner', // 'planner' | 'saved'
  travelMode: ['driving', 'cycling', 'walking'].includes(savedPrefs.travelMode)
    ? savedPrefs.travelMode
    : 'driving',
  customRouteMode: false,
  waypoints: [], // Array<{ id, lat, lon, name, address }>
  route: null, // { distance, duration, geometry, steps, isFallback, profile }
  isRouting: false,
  isSearching: false,
  searchQuery: '',
  searchResults: [],
  searchError: null,
  diagnostic: null, // null | { code, message, tone, canRetry, canSwitchOffline }
  savedRoutes: loadJson(STORAGE_KEYS.SAVED_ROUTES, []),
};

const listeners = new Set();

export function getState() {
  return state;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(changeType = 'all') {
  for (const listener of listeners) {
    listener(state, changeType);
  }
}

function persistPrefs() {
  saveJson(STORAGE_KEYS.PREFS, {
    lang: state.lang,
    theme: state.theme,
    mapLayer: state.mapLayer,
    travelMode: state.travelMode,
  });
}

function persistSavedRoutes() {
  saveJson(STORAGE_KEYS.SAVED_ROUTES, state.savedRoutes);
}

export function createPointId() {
  return `pt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function setLanguage(lang) {
  if (lang !== 'ru' && lang !== 'en') return;
  state.lang = lang;
  persistPrefs();
  notify('prefs');
}

export function setTheme(theme) {
  if (theme !== 'light' && theme !== 'dark') return;
  state.theme = theme;
  persistPrefs();
  notify('prefs');
}

export function setMapLayer(layer) {
  if (!VALID_LAYERS.has(layer)) return;
  state.mapLayer = layer;
  persistPrefs();
  notify('mapLayer');
}

export function setActiveView(view) {
  state.activeView = view;
  notify('view');
}

export function setTravelMode(mode) {
  if (!['driving', 'cycling', 'walking'].includes(mode)) return;
  state.travelMode = mode;
  persistPrefs();
  notify('travelMode');
}

export function setCustomRouteMode(enabled) {
  state.customRouteMode = Boolean(enabled);
  notify('mode');
}

export function setDiagnostic(diagnostic) {
  state.diagnostic = diagnostic;
  notify('diagnostic');
}

export function clearDiagnostic() {
  if (!state.diagnostic) return;
  state.diagnostic = null;
  notify('diagnostic');
}

export function setSearchState({ query, results, isSearching, error }) {
  if (query !== undefined) state.searchQuery = query;
  if (results !== undefined) state.searchResults = results;
  if (isSearching !== undefined) state.isSearching = isSearching;
  if (error !== undefined) state.searchError = error;
  notify('search');
}

export function setWaypoint(point, role = 'append') {
  const normalized = {
    id: point.id || createPointId(),
    lat: Number(point.lat),
    lon: Number(point.lon),
    name: point.name || `${Number(point.lat).toFixed(4)}, ${Number(point.lon).toFixed(4)}`,
    address: point.address || '',
  };

  if (role === 'start') {
    if (state.waypoints.length === 0) {
      state.waypoints = [normalized];
    } else {
      state.waypoints = [normalized, ...state.waypoints.slice(1)];
    }
  } else if (role === 'end') {
    if (state.waypoints.length === 0) {
      state.waypoints = [normalized];
    } else if (state.waypoints.length === 1) {
      state.waypoints = [...state.waypoints, normalized];
    } else {
      state.waypoints = [...state.waypoints.slice(0, -1), normalized];
    }
  } else {
    state.waypoints = [...state.waypoints, normalized];
  }

  state.route = null;
  notify('waypoints');
  return normalized;
}

export function updateWaypoint(id, updates) {
  let changed = false;
  state.waypoints = state.waypoints.map((pt) => {
    if (pt.id !== id) return pt;
    changed = true;
    return { ...pt, ...updates };
  });
  if (changed) {
    if (updates.lat !== undefined || updates.lon !== undefined) {
      state.route = null;
    }
    notify('waypoints');
  }
}

export function removeWaypoint(id) {
  const next = state.waypoints.filter((pt) => pt.id !== id);
  if (next.length === state.waypoints.length) return;
  state.waypoints = next;
  state.route = null;
  notify('waypoints');
}

export function moveWaypoint(index, direction) {
  const target = index + direction;
  if (target < 0 || target >= state.waypoints.length) return;
  const copy = [...state.waypoints];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  state.waypoints = copy;
  state.route = null;
  notify('waypoints');
}

export function reverseWaypoints() {
  if (state.waypoints.length < 2) return;
  state.waypoints = [...state.waypoints].reverse();
  state.route = null;
  notify('waypoints');
}

export function replaceWaypoints(points) {
  state.waypoints = points.map((pt) => ({
    id: pt.id || createPointId(),
    lat: Number(pt.lat),
    lon: Number(pt.lon),
    name: pt.name || `${Number(pt.lat).toFixed(4)}, ${Number(pt.lon).toFixed(4)}`,
    address: pt.address || '',
  }));
  state.route = null;
  notify('waypoints');
}

export function clearRouteAll() {
  state.waypoints = [];
  state.route = null;
  state.customRouteMode = false;
  state.searchResults = [];
  state.searchError = null;
  notify('clear');
}

export function setRoutingStatus(isRouting) {
  state.isRouting = isRouting;
  notify('routing');
}

export function setRouteResult(route) {
  state.route = route;
  state.isRouting = false;
  notify('route');
}

export function saveCurrentRoute(customName) {
  if (state.waypoints.length < 2) return null;

  const first = state.waypoints[0].name;
  const last = state.waypoints[state.waypoints.length - 1].name;
  const entry = {
    id: `rt_${Date.now().toString(36)}`,
    name: customName?.trim() || `${first} — ${last}`,
    createdAt: new Date().toISOString(),
    travelMode: state.travelMode,
    distance: state.route?.distance ?? null,
    duration: state.route?.duration ?? null,
    waypoints: state.waypoints.map(({ lat, lon, name, address }) => ({
      lat,
      lon,
      name,
      address,
    })),
  };

  state.savedRoutes = [entry, ...state.savedRoutes].slice(0, 50);
  persistSavedRoutes();
  notify('savedRoutes');
  return entry;
}

export function deleteSavedRoute(id) {
  state.savedRoutes = state.savedRoutes.filter((r) => r.id !== id);
  persistSavedRoutes();
  notify('savedRoutes');
}
