import {
  getState,
  subscribe,
  setLanguage,
  setTheme,
  setMapLayer,
  setActiveView,
  setTravelMode,
  setCustomRouteMode,
  setDiagnostic,
  clearDiagnostic,
  setSearchState,
  setWaypoint,
  updateWaypoint,
  removeWaypoint,
  moveWaypoint,
  reverseWaypoints,
  replaceWaypoints,
  clearRouteAll,
  setRoutingStatus,
  setRouteResult,
  saveCurrentRoute,
  deleteSavedRoute,
} from './state.js';
import { searchPlaces, reverseGeocode, fetchRoute, detectLocalProxy, isStaticHostHint } from './api.js';
import { VerstaMap } from './map.js';
import { VerstaUI } from './ui.js';
import { exportRouteToGpx, exportRouteToGeoJson, parseGpxText } from './gpx.js';
import { t } from './i18n.js';

let searchDebounceTimer = null;
let map = null;
let ui = null;

function isIgnoredNoise(message) {
  const text = String(message || '').toLowerCase();
  return text.includes('websocket') || text.includes('vite') || text.includes('hmr');
}

function showFallbackBanner(detail) {
  const banner = document.getElementById('diagnosticBanner');
  const msg = document.getElementById('diagnosticMessage');
  if (banner && msg) {
    banner.hidden = false;
    banner.dataset.tone = 'error';
    msg.textContent = `VERSTA error: ${detail}`;
  }
}

// Register global error handlers immediately before UI/map initialization.
window.addEventListener('error', (event) => {
  const detail = event?.error?.message || event?.message || 'Unexpected runtime error';
  if (isIgnoredNoise(detail)) return;
  if (ui) {
    setDiagnostic({
      code: 'runtime',
      detail,
      tone: 'error',
      canRetry: true,
      canSwitchOffline: true,
    });
  } else {
    showFallbackBanner(detail);
  }
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event?.reason;
  if (reason?.name === 'AbortError') return;
  const detail = reason?.message || String(reason || 'Unhandled async error');
  if (isIgnoredNoise(detail)) return;
  if (ui) {
    setDiagnostic({
      code: 'runtime',
      detail,
      tone: 'error',
      canRetry: true,
      canSwitchOffline: true,
    });
  } else {
    showFallbackBanner(detail);
  }
});

async function enrichPointAddress(pointId, lat, lon) {
  const { lang } = getState();
  const geo = await reverseGeocode(lat, lon, lang);
  if (geo) {
    updateWaypoint(pointId, { name: geo.name, address: geo.address });
  }
}

async function runSearch(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    setSearchState({ query: '', results: [], isSearching: false, error: null });
    return;
  }

  setSearchState({ query: trimmed, isSearching: true, error: null });

  try {
    const results = await searchPlaces(trimmed, getState().lang);
    setSearchState({ query: trimmed, results, isSearching: false, error: null });
  } catch (err) {
    if (err.name === 'AbortError') return;
    setSearchState({ isSearching: false, results: [], error: err.message });
  }
}

async function calculateRoute({ fit = true, notifyErrors = true } = {}) {
  const state = getState();
  if (state.waypoints.length < 2) {
    if (notifyErrors) {
      ui?.closeMobileSidebar();
      setCustomRouteMode(true);
      map?.setCustomMode(true);
      ui?.showToast(t(state.lang, 'toastNeedTwoPoints'), 'warning');
    }
    return;
  }

  setRoutingStatus(true);
  try {
    const result = await fetchRoute(state.waypoints, state.travelMode);
    setRouteResult(result);
    map?.renderRoute(result, { fit });
  } catch (err) {
    if (err.name === 'AbortError') return;
    setRoutingStatus(false);
    if (notifyErrors) {
      ui?.showToast(t(getState().lang, 'toastRouteError'), 'error');
    }
  }
}

function maybeAutoCalculate({ fit = true } = {}) {
  if (getState().waypoints.length >= 2) {
    calculateRoute({ fit, notifyErrors: false });
  } else {
    map?.renderRoute(null);
  }
}

function addPointFromCoordinates(lat, lon, role = 'append') {
  const { lang } = getState();
  const created = setWaypoint(
    {
      lat,
      lon,
      name: `${t(lang, 'pointFallback')} (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
    },
    role
  );
  enrichPointAddress(created.id, lat, lon);
  maybeAutoCalculate({ fit: false });
}

function initApp() {
  try {
    ui = new VerstaUI({
      onSwitchView(view) {
        setActiveView(view);
      },

      onBuildRoute() {
        calculateRoute({ fit: true, notifyErrors: true });
      },

      onSearch(query) {
        window.clearTimeout(searchDebounceTimer);
        runSearch(query);
      },

      onSearchInput(value) {
        window.clearTimeout(searchDebounceTimer);
        if (!value.trim()) {
          setSearchState({ query: '', results: [], isSearching: false, error: null });
          return;
        }
        searchDebounceTimer = window.setTimeout(() => runSearch(value), 420);
      },

      onClearSearch() {
        window.clearTimeout(searchDebounceTimer);
        setSearchState({ query: '', results: [], isSearching: false, error: null });
      },

      onSelectSearchResult(place, role) {
        const created = setWaypoint(place, role);
        setSearchState({ query: '', results: [], isSearching: false, error: null });
        ui.clearSearchInput();
        map?.flyTo(created.lat, created.lon, 15);
        maybeAutoCalculate({ fit: true });
      },

      onTravelModeChange(mode) {
        setTravelMode(mode);
        maybeAutoCalculate({ fit: false });
      },

      onTogglePickMode(explicitValue) {
        const next = typeof explicitValue === 'boolean' ? explicitValue : !getState().customRouteMode;
        setCustomRouteMode(next);
        map?.setCustomMode(next);
        if (next) {
          ui.closeMobileSidebar();
        }
      },

      onContextPick(lat, lon, role) {
        addPointFromCoordinates(lat, lon, role);
      },

      onFocusWaypoint(pt) {
        ui.closeMobileSidebar();
        map?.flyTo(pt.lat, pt.lon, 16);
      },

      onMoveWaypoint(index, direction) {
        moveWaypoint(index, direction);
        maybeAutoCalculate({ fit: false });
      },

      onRemoveWaypoint(id) {
        removeWaypoint(id);
        maybeAutoCalculate({ fit: false });
      },

      onReverseWaypoints() {
        reverseWaypoints();
        maybeAutoCalculate({ fit: false });
      },

      onClearAll() {
        clearRouteAll();
        ui.clearSearchInput();
        map?.renderRoute(null);
      },

      onSaveRoute() {
        const state = getState();
        const saved = saveCurrentRoute();
        if (saved) {
          ui.showToast(t(state.lang, 'toastRouteSaved'), 'success');
        }
      },

      onExportGpx() {
        const state = getState();
        if (state.waypoints.length < 2) return;
        exportRouteToGpx(state.waypoints, state.route);
        ui.showToast(t(state.lang, 'toastGpxExported'), 'success');
      },

      onExportGeoJson() {
        const state = getState();
        if (state.waypoints.length < 2) return;
        exportRouteToGeoJson(state.waypoints, state.route);
        ui.showToast(t(state.lang, 'toastGeoJsonExported'), 'success');
      },

      onLoadSavedRoute(entry) {
        setTravelMode(entry.travelMode || 'driving');
        replaceWaypoints(entry.waypoints);
        setActiveView('planner');
        ui.showToast(t(getState().lang, 'toastRouteLoaded'), 'success');
        calculateRoute({ fit: true, notifyErrors: false });
      },

      onDeleteSavedRoute(id) {
        deleteSavedRoute(id);
      },

      async onImportGpx(file) {
        const { lang } = getState();
        try {
          const text = await file.text();
          const points = parseGpxText(text);
          replaceWaypoints(points);
          setActiveView('planner');
          ui.showToast(t(lang, 'toastGpxImported', points.length), 'success');
          calculateRoute({ fit: true, notifyErrors: false });
        } catch {
          ui.showToast(t(lang, 'toastGpxError'), 'error');
        }
      },

      onDiagnosticRetry() {
        clearDiagnostic();
        setMapLayer('osm');
        map?.setBaseLayer('osm', { force: true });
      },

      onDiagnosticOffline() {
        clearDiagnostic();
        setMapLayer('offline');
        map?.setBaseLayer('offline', { force: true });
      },

      onDiagnosticDismiss() {
        clearDiagnostic();
      },

      onZoomIn() {
        map?.zoomIn();
      },

      onZoomOut() {
        map?.zoomOut();
      },

      onLocate() {
        const { lang } = getState();
        if (!navigator.geolocation) {
          ui.showToast(t(lang, 'toastGeoUnsupported'), 'error');
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude, accuracy } = pos.coords;
            map?.showUserLocation(latitude, longitude, accuracy, t(lang, 'youAreHere'));
            ui.showToast(t(lang, 'toastGeoFound'), 'success');
          },
          () => {
            ui.showToast(t(lang, 'toastGeoDenied'), 'error');
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      },

      onFitRoute() {
        map?.fitRoute();
      },

      onMapLayerChange(layer) {
        clearDiagnostic();
        setMapLayer(layer);
        map?.setBaseLayer(layer, { force: true });
      },

      onThemeChange(theme) {
        setTheme(theme);
        map?.setTheme(theme);
        const currentLayer = getState().mapLayer;
        if (theme === 'dark' && currentLayer === 'voyager') {
          setMapLayer('dark');
          map?.setBaseLayer('dark');
        } else if (theme === 'light' && currentLayer === 'dark') {
          setMapLayer('osm');
          map?.setBaseLayer('osm');
        }
      },

      onLangChange(lang) {
        setLanguage(lang);
      },
    });
  } catch (err) {
    showFallbackBanner(err?.message || 'Failed to initialize UI');
    return;
  }

  // Sync state changes to map and UI.
  subscribe((state, changeType) => {
    if (changeType === 'waypoints' || changeType === 'clear') {
      map?.syncWaypoints(state.waypoints);
      if (state.waypoints.length < 2) {
        map?.renderRoute(null);
      }
    }
    if (changeType === 'mapLayer') {
      map?.setBaseLayer(state.mapLayer);
    }
    ui.render(state);
  });

  const initial = getState();
  ui.render(initial);

  // Guarded Leaflet map bootstrap.
  try {
    const initialUseProxy = !isStaticHostHint();
    map = new VerstaMap(
      'map',
      {
        onMapClick(lat, lon) {
          ui.hideContextMenu();
          if (!getState().customRouteMode) return;
          addPointFromCoordinates(lat, lon, 'append');
        },
        onMapContextMenu(info) {
          ui.showContextMenu(info, getState().lang);
        },
        onMapInteract() {
          ui.hideContextMenu();
        },
        onMarkerDrag(id, lat, lon) {
          updateWaypoint(id, {
            lat,
            lon,
            name: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
          });
          enrichPointAddress(id, lat, lon);
          maybeAutoCalculate({ fit: false });
        },
        onTileHealthy() {
          const diag = getState().diagnostic;
          if (diag && (diag.code === 'tiles-osm' || diag.code === 'tiles-offline')) {
            clearDiagnostic();
          }
        },
        onTileFallback({ to }) {
          setMapLayer(to);
          if (to === 'offline') {
            setDiagnostic({
              code: 'tiles-offline',
              tone: 'warning',
              canRetry: true,
              canSwitchOffline: false,
            });
          } else {
            setDiagnostic({
              code: 'tiles-osm',
              tone: 'warning',
              canRetry: false,
              canSwitchOffline: true,
            });
          }
        },
      },
      { useProxy: initialUseProxy }
    );

    map.setTheme(initial.theme);
    map.setBaseLayer(initial.mapLayer);
    map.setCustomMode(initial.customRouteMode);
    map.syncWaypoints(initial.waypoints);

    // Confirm whether local proxy exists (for custom static domains outside *.github.io).
    detectLocalProxy().then((hasProxy) => {
      map?.setUseProxy(hasProxy);
    });
  } catch (err) {
    setDiagnostic({
      code: 'runtime',
      detail: err?.message || 'Failed to initialize map engine',
      tone: 'error',
      canRetry: false,
      canSwitchOffline: false,
    });
  }

  // Keyboard shortcuts: "/" focuses search, "Escape" exits pick mode and closes overlays.
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement?.tagName !== 'INPUT') {
      event.preventDefault();
      setActiveView('planner');
      document.getElementById('searchInput')?.focus();
    } else if (event.key === 'Escape') {
      ui.hideContextMenu();
      ui.setLayersOpen(false);
      if (getState().customRouteMode) {
        setCustomRouteMode(false);
        map?.setCustomMode(false);
      }
    }
  });

  window.addEventListener('resize', () => map?.invalidateSize());
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
