const DEFAULT_CENTER = [47.0945, 51.9236];
const DEFAULT_ZOOM = 13;

// Same-origin proxied tile templates (when local Express server is running).
const PROXY_TILE_LAYERS = {
  osm: {
    url: './api/tiles/osm/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  voyager: {
    url: './api/tiles/voyager/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    maxZoom: 19,
  },
  topo: {
    url: './api/tiles/topo/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors, SRTM | OpenTopoMap',
    maxZoom: 17,
  },
  dark: {
    url: './api/tiles/dark/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    maxZoom: 19,
  },
};

// Direct public tile templates (for GitHub Pages & any static deployment without Node backend).
const DIRECT_TILE_LAYERS = {
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  voyager: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19,
  },
  topo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors, SRTM | OpenTopoMap',
    subdomains: 'abc',
    maxZoom: 17,
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19,
  },
};

function getLeaflet() {
  const leaflet = window.L;
  if (!leaflet || typeof leaflet.map !== 'function') {
    throw new Error('Leaflet library failed to load');
  }
  return leaflet;
}

function tileToLatLon(x, y, z) {
  const n = Math.pow(2, z);
  const lon = (x / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const lat = (latRad * 180) / Math.PI;
  return { lat, lon };
}

function createOfflineGridLayer(L, theme = 'light') {
  const OfflineGrid = L.GridLayer.extend({
    createTile(coords) {
      const tile = document.createElement('canvas');
      const size = this.getTileSize();
      tile.width = size.x;
      tile.height = size.y;
      const ctx = tile.getContext('2d');
      if (!ctx) return tile;

      const isDark = theme === 'dark';
      ctx.fillStyle = isDark ? '#0f172a' : '#eef2f6';
      ctx.fillRect(0, 0, size.x, size.y);

      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.06)';
      ctx.lineWidth = 1;
      for (let i = 64; i < size.x; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i + 0.5, 0);
        ctx.lineTo(i + 0.5, size.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, i + 0.5);
        ctx.lineTo(size.x, i + 0.5);
        ctx.stroke();
      }

      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.14)';
      ctx.strokeRect(0.5, 0.5, size.x - 1, size.y - 1);

      const mid = size.x / 2;
      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.32)' : 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.moveTo(mid - 6, mid + 0.5);
      ctx.lineTo(mid + 6, mid + 0.5);
      ctx.moveTo(mid + 0.5, mid - 6);
      ctx.lineTo(mid + 0.5, mid + 6);
      ctx.stroke();

      const { lat, lon } = tileToLatLon(coords.x + 0.5, coords.y + 0.5, coords.z);
      const latLabel = `${Math.abs(lat).toFixed(3)}°${lat >= 0 ? 'N' : 'S'}`;
      const lonLabel = `${Math.abs(lon).toFixed(3)}°${lon >= 0 ? 'E' : 'W'}`;

      ctx.fillStyle = isDark ? 'rgba(203, 213, 225, 0.55)' : 'rgba(71, 85, 105, 0.65)';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`${latLabel}  ${lonLabel}`, 10, 20);
      ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.45)';
      ctx.fillText(`Z${coords.z}`, 10, size.y - 10);

      return tile;
    },
  });

  return new OfflineGrid({
    attribution: 'VERSTA Offline Grid',
    maxZoom: 19,
  });
}

function getWaypointLabel(index, total) {
  if (index === 0) return 'A';
  if (index === total - 1 && total > 1) return 'B';
  return String(index);
}

function getWaypointVariant(index, total) {
  if (index === 0) return 'start';
  if (index === total - 1 && total > 1) return 'end';
  return 'stop';
}

function createPinIcon(L, label, variant) {
  return L.divIcon({
    className: 'versta-pin-wrapper',
    html: `<div class="versta-pin versta-pin--${variant}"><span>${label}</span></div>`,
    iconSize: [30, 38],
    iconAnchor: [15, 38],
    popupAnchor: [0, -34],
  });
}

export class VerstaMap {
  constructor(containerId, callbacks = {}, options = {}) {
    this.L = getLeaflet();
    this.container = document.getElementById(containerId);
    if (!this.container) {
      throw new Error(`Map container #${containerId} not found`);
    }

    this.callbacks = callbacks;
    this.useProxy = Boolean(options.useProxy);
    this.theme = 'light';
    this.map = this.L.map(containerId, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    this.activeTileLayer = null;
    this.activeLayerKey = null;
    this.tileErrors = 0;
    this.tileSuccesses = 0;
    this.fallbackTriggered = false;

    this.waypointLayer = this.L.layerGroup().addTo(this.map);
    this.routeLayer = this.L.layerGroup().addTo(this.map);
    this.userLayer = this.L.layerGroup().addTo(this.map);
    this.routeBounds = null;
    this.customMode = true;

    this.map.on('click', (event) => {
      this.callbacks.onMapClick?.(event.latlng.lat, event.latlng.lng);
    });

    this.map.on('contextmenu', (event) => {
      event.originalEvent.preventDefault();
      this.callbacks.onMapContextMenu?.({
        lat: event.latlng.lat,
        lon: event.latlng.lng,
        x: event.containerPoint.x,
        y: event.containerPoint.y,
      });
    });

    this.map.on('movestart zoomstart', () => {
      this.callbacks.onMapInteract?.();
    });

    // Keep Leaflet viewport dimensions synced across iframe layout & sidebar toggles.
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.map.invalidateSize({ animate: false });
      });
      this.resizeObserver.observe(this.container);
    }

    window.requestAnimationFrame(() => this.map.invalidateSize({ animate: false }));
    window.setTimeout(() => this.map.invalidateSize({ animate: false }), 250);
  }

  setUseProxy(enabled) {
    const next = Boolean(enabled);
    if (this.useProxy === next) return;
    this.useProxy = next;
    if (this.activeLayerKey && this.activeLayerKey !== 'offline') {
      this.setBaseLayer(this.activeLayerKey, { force: true });
    }
  }

  setTheme(theme) {
    this.theme = theme === 'dark' ? 'dark' : 'light';
    if (this.activeLayerKey === 'offline') {
      this.setBaseLayer('offline', { force: true });
    }
  }

  setBaseLayer(layerKey, { force = false } = {}) {
    const key = layerKey === 'offline' || DIRECT_TILE_LAYERS[layerKey] ? layerKey : 'osm';
    if (!force && this.activeLayerKey === key && this.activeTileLayer) return;

    if (this.activeTileLayer) {
      this.activeTileLayer.off();
      this.map.removeLayer(this.activeTileLayer);
    }

    this.tileErrors = 0;
    this.tileSuccesses = 0;
    this.fallbackTriggered = false;
    this.activeLayerKey = key;

    if (key === 'offline') {
      this.activeTileLayer = createOfflineGridLayer(this.L, this.theme).addTo(this.map);
      return;
    }

    const catalog = this.useProxy ? PROXY_TILE_LAYERS : DIRECT_TILE_LAYERS;
    const cfg = catalog[key];
    const layerOpts = {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    };
    if (cfg.subdomains) {
      layerOpts.subdomains = cfg.subdomains;
    }

    const layer = this.L.tileLayer(cfg.url, layerOpts);

    layer.on('tileload', () => {
      this.tileSuccesses += 1;
      this.tileErrors = 0;
      if (this.tileSuccesses === 1) {
        this.callbacks.onTileHealthy?.(key);
      }
    });

    layer.on('tileerror', () => {
      if (this.activeLayerKey !== key || this.fallbackTriggered) return;
      this.tileErrors += 1;
      if (this.tileErrors >= 4 && this.tileSuccesses === 0) {
        this.fallbackTriggered = true;
        // If proxied tiles failed (e.g. static host), retry direct public tiles first before offline grid.
        if (this.useProxy) {
          this.useProxy = false;
          this.setBaseLayer(key, { force: true });
          return;
        }
        const nextLayer = key === 'osm' ? 'offline' : 'osm';
        this.setBaseLayer(nextLayer, { force: true });
        this.callbacks.onTileFallback?.({ from: key, to: nextLayer });
      }
    });

    this.activeTileLayer = layer.addTo(this.map);
  }

  setCustomMode(enabled) {
    this.customMode = Boolean(enabled);
    this.container.classList.toggle('is-picking', this.customMode);
  }

  syncWaypoints(waypoints) {
    this.waypointLayer.clearLayers();
    const total = waypoints.length;

    waypoints.forEach((pt, idx) => {
      const label = getWaypointLabel(idx, total);
      const variant = getWaypointVariant(idx, total);
      const marker = this.L.marker([pt.lat, pt.lon], {
        icon: createPinIcon(this.L, label, variant),
        draggable: true,
        keyboard: true,
      });

      const popupEl = document.createElement('div');
      popupEl.className = 'versta-popup';
      const titleEl = document.createElement('strong');
      titleEl.textContent = `${label} · ${pt.name}`;
      const coordsEl = document.createElement('div');
      coordsEl.className = 'versta-popup-coords';
      coordsEl.textContent = `${pt.lat.toFixed(5)}, ${pt.lon.toFixed(5)}`;
      popupEl.appendChild(titleEl);
      popupEl.appendChild(coordsEl);
      marker.bindPopup(popupEl);

      marker.on('dragend', (event) => {
        const { lat, lng } = event.target.getLatLng();
        this.callbacks.onMarkerDrag?.(pt.id, lat, lng);
      });

      marker.addTo(this.waypointLayer);
    });
  }

  renderRoute(route, { fit = true } = {}) {
    this.routeLayer.clearLayers();
    this.routeBounds = null;

    if (!route?.geometry) return;

    const isFallback = Boolean(route.isFallback);
    const primaryColor = route.profile === 'walking'
      ? '#0F766E'
      : route.profile === 'cycling'
        ? '#1D4ED8'
        : '#0F172A';

    const casing = this.L.geoJSON(route.geometry, {
      style: {
        color: '#FFFFFF',
        weight: 9,
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round',
      },
      interactive: false,
    }).addTo(this.routeLayer);

    this.L.geoJSON(route.geometry, {
      style: {
        color: primaryColor,
        weight: 5,
        opacity: 0.95,
        dashArray: isFallback ? '8 8' : null,
        lineCap: 'round',
        lineJoin: 'round',
      },
      interactive: false,
    }).addTo(this.routeLayer);

    this.routeBounds = casing.getBounds();
    if (fit && this.routeBounds.isValid()) {
      this.fitRoute();
    }
  }

  fitRoute() {
    if (this.routeBounds && this.routeBounds.isValid()) {
      this.map.fitBounds(this.routeBounds, {
        padding: [48, 48],
        maxZoom: 16,
      });
    }
  }

  flyTo(lat, lon, zoom = 15) {
    this.map.flyTo([lat, lon], zoom, {
      duration: 0.65,
    });
  }

  zoomIn() {
    this.map.zoomIn();
  }

  zoomOut() {
    this.map.zoomOut();
  }

  showUserLocation(lat, lon, accuracy, popupText) {
    this.userLayer.clearLayers();

    if (accuracy && accuracy < 5000) {
      this.L.circle([lat, lon], {
        radius: accuracy,
        color: '#2563EB',
        weight: 1,
        fillColor: '#3B82F6',
        fillOpacity: 0.14,
      }).addTo(this.userLayer);
    }

    const dotIcon = this.L.divIcon({
      className: 'versta-user-wrapper',
      html: '<div class="versta-user-dot"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    const marker = this.L.marker([lat, lon], { icon: dotIcon }).addTo(this.userLayer);
    marker.bindPopup(popupText).openPopup();
    this.flyTo(lat, lon, 15);
  }

  invalidateSize() {
    this.map.invalidateSize({ animate: false });
  }
}
