import { t, formatDistance, formatDuration, formatEta, formatManeuver } from './i18n.js';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'className') {
      node.className = value;
    } else if (key === 'text') {
      node.textContent = value;
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'dataset') {
      for (const [dk, dv] of Object.entries(value)) {
        node.dataset[dk] = dv;
      }
    } else {
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child == null || child === false) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function getBadgeLabel(index, total) {
  if (index === 0) return 'A';
  if (index === total - 1 && total > 1) return 'B';
  return String(index);
}

function getBadgeVariant(index, total) {
  if (index === 0) return 'start';
  if (index === total - 1 && total > 1) return 'end';
  return 'stop';
}

export class VerstaUI {
  constructor(handlers) {
    this.handlers = handlers;
    this.stepsExpanded = false;
    this.layersOpen = false;
    this.toastTimer = null;

    this.dom = {
      root: document.documentElement,
      brandHome: document.getElementById('brandHome'),
      navPlanner: document.getElementById('navPlanner'),
      navSaved: document.getElementById('navSaved'),
      navSavedLabel: document.getElementById('navSavedLabel'),
      savedBadgeCount: document.getElementById('savedCount'),
      buildRouteBtn: document.getElementById('buildRouteBtn'),
      mobileToggleBtn: document.getElementById('mobileToggleBtn'),
      sidebar: document.getElementById('sidebar'),
      plannerView: document.getElementById('plannerView'),
      savedView: document.getElementById('savedView'),

      searchForm: document.getElementById('searchForm'),
      searchInput: document.getElementById('searchInput'),
      searchClearBtn: document.getElementById('searchClearBtn'),
      searchSubmitBtn: document.getElementById('searchSubmitBtn'),
      searchResults: document.getElementById('searchResults'),

      modeButtons: Array.from(document.querySelectorAll('[data-travel-mode]')),
      waypointsHeading: document.getElementById('waypointsHeading'),
      waypointsList: document.getElementById('waypointsList'),
      pickOnMapBtn: document.getElementById('pickOnMapBtn'),
      reverseBtn: document.getElementById('reverseBtn'),
      clearBtn: document.getElementById('clearBtn'),

      routeSection: document.getElementById('routeSection'),
      routeSummaryTitle: document.getElementById('routeSummaryTitle'),
      metricDistanceLabel: document.getElementById('metricDistanceLabel'),
      metricDurationLabel: document.getElementById('metricDurationLabel'),
      metricEtaLabel: document.getElementById('metricEtaLabel'),
      metricDistance: document.getElementById('metricDistance'),
      metricDuration: document.getElementById('metricDuration'),
      metricEta: document.getElementById('metricEta'),
      fallbackNotice: document.getElementById('fallbackNotice'),
      saveRouteBtn: document.getElementById('saveRouteBtn'),
      exportGpxBtn: document.getElementById('exportGpxBtn'),
      exportGeoJsonBtn: document.getElementById('exportGeoJsonBtn'),
      stepsToggleBtn: document.getElementById('stepsToggleBtn'),
      stepsList: document.getElementById('stepsList'),

      savedHeading: document.getElementById('savedHeading'),
      importGpxBtn: document.getElementById('importGpxBtn'),
      gpxFileInput: document.getElementById('gpxFileInput'),
      savedList: document.getElementById('savedList'),

      diagnosticBanner: document.getElementById('diagnosticBanner'),
      diagnosticMessage: document.getElementById('diagnosticMessage'),
      diagnosticRetryBtn: document.getElementById('diagnosticRetryBtn'),
      diagnosticOfflineBtn: document.getElementById('diagnosticOfflineBtn'),
      diagnosticDismissBtn: document.getElementById('diagnosticDismissBtn'),

      drawBanner: document.getElementById('drawBanner'),
      drawBannerText: document.getElementById('drawBannerText'),
      drawDoneBtn: document.getElementById('drawDoneBtn'),

      zoomInBtn: document.getElementById('zoomInBtn'),
      zoomOutBtn: document.getElementById('zoomOutBtn'),
      locateBtn: document.getElementById('locateBtn'),
      fitRouteBtn: document.getElementById('fitRouteBtn'),
      layersToggleBtn: document.getElementById('layersToggleBtn'),
      layersPopover: document.getElementById('layersPopover'),
      layerButtons: Array.from(document.querySelectorAll('#layersPopover [data-map-layer]')),
      themeButtons: Array.from(document.querySelectorAll('#layersPopover [data-theme]')),
      langButtons: Array.from(document.querySelectorAll('#layersPopover [data-lang]')),
      labelMapLayer: document.getElementById('labelMapLayer'),
      labelTheme: document.getElementById('labelTheme'),
      labelLang: document.getElementById('labelLang'),

      contextMenu: document.getElementById('mapContextMenu'),
      toast: document.getElementById('toast'),
    };

    this.bindStaticEvents();
  }

  bindStaticEvents() {
    this.dom.brandHome?.addEventListener('click', (e) => {
      e.preventDefault();
      this.handlers.onSwitchView('planner');
    });
    this.dom.navPlanner.addEventListener('click', () => this.handlers.onSwitchView('planner'));
    this.dom.navSaved.addEventListener('click', () => this.handlers.onSwitchView('saved'));
    this.dom.buildRouteBtn.addEventListener('click', () => this.handlers.onBuildRoute());

    this.dom.mobileToggleBtn.addEventListener('click', () => {
      const open = this.dom.sidebar.classList.toggle('is-open');
      this.dom.mobileToggleBtn.setAttribute('aria-expanded', String(open));
    });

    this.dom.searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handlers.onSearch(this.dom.searchInput.value);
    });

    this.dom.searchInput.addEventListener('input', () => {
      const value = this.dom.searchInput.value;
      this.dom.searchClearBtn.hidden = value.length === 0;
      this.handlers.onSearchInput(value);
    });

    this.dom.searchClearBtn.addEventListener('click', () => {
      this.dom.searchInput.value = '';
      this.dom.searchClearBtn.hidden = true;
      this.handlers.onClearSearch();
      this.dom.searchInput.focus();
    });

    this.dom.modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handlers.onTravelModeChange(btn.dataset.travelMode);
      });
    });

    this.dom.pickOnMapBtn.addEventListener('click', () => this.handlers.onTogglePickMode());
    this.dom.drawDoneBtn.addEventListener('click', () => this.handlers.onTogglePickMode(false));
    this.dom.reverseBtn.addEventListener('click', () => this.handlers.onReverseWaypoints());
    this.dom.clearBtn.addEventListener('click', () => this.handlers.onClearAll());

    this.dom.saveRouteBtn.addEventListener('click', () => this.handlers.onSaveRoute());
    this.dom.exportGpxBtn.addEventListener('click', () => this.handlers.onExportGpx());
    this.dom.exportGeoJsonBtn.addEventListener('click', () => this.handlers.onExportGeoJson());

    this.dom.stepsToggleBtn.addEventListener('click', () => {
      this.stepsExpanded = !this.stepsExpanded;
      this.dom.stepsList.hidden = !this.stepsExpanded;
      this.dom.stepsToggleBtn.setAttribute('aria-expanded', String(this.stepsExpanded));
      this.dom.stepsToggleBtn.classList.toggle('is-open', this.stepsExpanded);
    });

    this.dom.importGpxBtn.addEventListener('click', () => this.dom.gpxFileInput.click());
    this.dom.gpxFileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        this.handlers.onImportGpx(file);
        e.target.value = '';
      }
    });

    this.dom.diagnosticRetryBtn.addEventListener('click', () => this.handlers.onDiagnosticRetry());
    this.dom.diagnosticOfflineBtn.addEventListener('click', () => this.handlers.onDiagnosticOffline());
    this.dom.diagnosticDismissBtn.addEventListener('click', () => this.handlers.onDiagnosticDismiss());

    this.dom.zoomInBtn.addEventListener('click', () => this.handlers.onZoomIn());
    this.dom.zoomOutBtn.addEventListener('click', () => this.handlers.onZoomOut());
    this.dom.locateBtn.addEventListener('click', () => this.handlers.onLocate());
    this.dom.fitRouteBtn.addEventListener('click', () => this.handlers.onFitRoute());

    this.dom.layersToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setLayersOpen(!this.layersOpen);
    });

    this.dom.layerButtons.forEach((btn) => {
      btn.addEventListener('click', () => this.handlers.onMapLayerChange(btn.dataset.mapLayer));
    });

    this.dom.themeButtons.forEach((btn) => {
      btn.addEventListener('click', () => this.handlers.onThemeChange(btn.dataset.theme));
    });

    this.dom.langButtons.forEach((btn) => {
      btn.addEventListener('click', () => this.handlers.onLangChange(btn.dataset.lang));
    });

    document.addEventListener('click', (e) => {
      if (this.layersOpen && !this.dom.layersPopover.contains(e.target) && e.target !== this.dom.layersToggleBtn) {
        this.setLayersOpen(false);
      }
      if (!this.dom.contextMenu.hidden && !this.dom.contextMenu.contains(e.target)) {
        this.hideContextMenu();
      }
    });
  }

  closeMobileSidebar() {
    this.dom.sidebar.classList.remove('is-open');
    this.dom.mobileToggleBtn.setAttribute('aria-expanded', 'false');
  }

  setLayersOpen(open) {
    this.layersOpen = open;
    this.dom.layersPopover.hidden = !open;
    this.dom.layersToggleBtn.setAttribute('aria-expanded', String(open));
  }

  showContextMenu({ lat, lon, x, y }, lang) {
    const menu = this.dom.contextMenu;
    menu.replaceChildren(
      el('button', {
        type: 'button',
        className: 'ctx-item',
        text: t(lang, 'ctxStart'),
        onClick: () => {
          this.hideContextMenu();
          this.handlers.onContextPick(lat, lon, 'start');
        },
      }),
      el('button', {
        type: 'button',
        className: 'ctx-item',
        text: t(lang, 'ctxStop'),
        onClick: () => {
          this.hideContextMenu();
          this.handlers.onContextPick(lat, lon, 'append');
        },
      }),
      el('button', {
        type: 'button',
        className: 'ctx-item',
        text: t(lang, 'ctxEnd'),
        onClick: () => {
          this.hideContextMenu();
          this.handlers.onContextPick(lat, lon, 'end');
        },
      })
    );

    menu.hidden = false;
    const parentRect = menu.parentElement.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const clampedX = Math.min(x, Math.max(8, parentRect.width - menuRect.width - 12));
    const clampedY = Math.min(y, Math.max(8, parentRect.height - menuRect.height - 12));
    menu.style.left = `${clampedX}px`;
    menu.style.top = `${clampedY}px`;
  }

  hideContextMenu() {
    this.dom.contextMenu.hidden = true;
  }

  showToast(message, tone = 'neutral') {
    const node = this.dom.toast;
    node.textContent = message;
    node.dataset.tone = tone;
    node.hidden = false;
    requestAnimationFrame(() => node.classList.add('is-visible'));

    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      node.classList.remove('is-visible');
      this.toastTimer = window.setTimeout(() => {
        node.hidden = true;
      }, 200);
    }, 3200);
  }

  clearSearchInput() {
    this.dom.searchInput.value = '';
    this.dom.searchClearBtn.hidden = true;
  }

  render(state) {
    const { lang } = state;

    this.dom.root.dataset.theme = state.theme;
    this.dom.root.lang = lang;

    this.dom.navPlanner.textContent = t(lang, 'navPlanner');
    this.dom.navPlanner.classList.toggle('is-active', state.activeView === 'planner');
    this.dom.navPlanner.setAttribute('aria-current', state.activeView === 'planner' ? 'page' : 'false');

    if (this.dom.navSavedLabel) {
      this.dom.navSavedLabel.textContent = t(lang, 'navSaved');
    }
    this.dom.savedBadgeCount.textContent = state.savedRoutes.length > 0 ? `(${state.savedRoutes.length})` : '';
    this.dom.navSaved.classList.toggle('is-active', state.activeView === 'saved');
    this.dom.navSaved.setAttribute('aria-current', state.activeView === 'saved' ? 'page' : 'false');

    this.dom.plannerView.hidden = state.activeView !== 'planner';
    this.dom.savedView.hidden = state.activeView !== 'saved';

    this.dom.buildRouteBtn.textContent = state.isRouting ? t(lang, 'buildingRoute') : t(lang, 'buildRoute');
    this.dom.buildRouteBtn.disabled = state.isRouting;

    this.dom.searchInput.placeholder = t(lang, 'searchPlaceholder');
    this.dom.searchSubmitBtn.textContent = t(lang, 'searchAction');

    this.dom.modeButtons.forEach((btn) => {
      const mode = btn.dataset.travelMode;
      const active = state.travelMode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
      const labelSpan = btn.querySelector('.mode-label');
      if (labelSpan) {
        const key = mode === 'driving' ? 'modeDriving' : mode === 'cycling' ? 'modeCycling' : 'modeWalking';
        labelSpan.textContent = t(lang, key);
      }
    });

    this.dom.waypointsHeading.textContent = t(lang, 'waypointsTitle');
    this.dom.pickOnMapBtn.textContent = state.customRouteMode ? t(lang, 'addOnMapActive') : t(lang, 'addOnMap');
    this.dom.pickOnMapBtn.classList.toggle('is-active', state.customRouteMode);
    this.dom.pickOnMapBtn.setAttribute('aria-pressed', String(state.customRouteMode));
    this.dom.reverseBtn.textContent = t(lang, 'reversePoints');
    this.dom.reverseBtn.disabled = state.waypoints.length < 2;
    this.dom.clearBtn.textContent = t(lang, 'clearAll');
    this.dom.clearBtn.disabled = state.waypoints.length === 0 && !state.route;

    const showHintBanner = state.customRouteMode && state.waypoints.length < 2 && !state.diagnostic;
    this.dom.drawBanner.hidden = !showHintBanner;
    this.dom.drawBannerText.textContent = state.waypoints.length === 1
      ? t(lang, 'drawBannerOnePoint')
      : t(lang, 'drawBanner');
    this.dom.drawDoneBtn.textContent = t(lang, 'drawDone');

    this.dom.locateBtn.title = t(lang, 'locateTitle');
    this.dom.locateBtn.setAttribute('aria-label', t(lang, 'locateTitle'));
    this.dom.fitRouteBtn.title = t(lang, 'fitRouteTitle');
    this.dom.fitRouteBtn.setAttribute('aria-label', t(lang, 'fitRouteTitle'));
    this.dom.fitRouteBtn.disabled = !state.route;
    this.dom.layersToggleBtn.title = t(lang, 'layersTitle');
    this.dom.layersToggleBtn.setAttribute('aria-label', t(lang, 'layersTitle'));

    this.dom.labelMapLayer.textContent = t(lang, 'mapLayerLabel');
    this.dom.labelTheme.textContent = t(lang, 'themeLabel');
    this.dom.labelLang.textContent = t(lang, 'langLabel');

    const mapKeys = {
      osm: 'layerOsm',
      voyager: 'layerVoyager',
      topo: 'layerTopo',
      dark: 'layerDark',
      offline: 'layerOffline',
    };

    this.dom.layerButtons.forEach((btn) => {
      const layer = btn.dataset.mapLayer;
      btn.textContent = t(lang, mapKeys[layer]);
      btn.classList.toggle('is-active', state.mapLayer === layer);
    });

    this.dom.themeButtons.forEach((btn) => {
      const th = btn.dataset.theme;
      btn.textContent = th === 'dark' ? t(lang, 'themeDark') : t(lang, 'themeLight');
      btn.classList.toggle('is-active', state.theme === th);
    });

    this.dom.langButtons.forEach((btn) => {
      btn.classList.toggle('is-active', state.lang === btn.dataset.lang);
    });

    this.renderDiagnostic(state);
    this.renderSearchResults(state);
    this.renderWaypoints(state);
    this.renderRouteSummary(state);
    this.renderSavedRoutes(state);
  }

  renderDiagnostic(state) {
    const { diagnostic, lang } = state;
    if (!diagnostic) {
      this.dom.diagnosticBanner.hidden = true;
      return;
    }

    this.dom.diagnosticBanner.hidden = false;
    this.dom.diagnosticBanner.dataset.tone = diagnostic.tone || 'warning';

    let message = diagnostic.message || '';
    if (diagnostic.code === 'tiles-osm') {
      message = t(lang, 'diagTilesSwitchedOsm');
    } else if (diagnostic.code === 'tiles-offline') {
      message = t(lang, 'diagTilesOffline');
    } else if (diagnostic.code === 'runtime') {
      message = t(lang, 'diagRuntimeError', diagnostic.detail || 'Unknown error');
    }
    this.dom.diagnosticMessage.textContent = message;

    this.dom.diagnosticRetryBtn.hidden = !diagnostic.canRetry;
    this.dom.diagnosticRetryBtn.textContent = t(lang, 'diagRetry');

    this.dom.diagnosticOfflineBtn.hidden = !diagnostic.canSwitchOffline;
    this.dom.diagnosticOfflineBtn.textContent = t(lang, 'diagUseOffline');

    this.dom.diagnosticDismissBtn.textContent = t(lang, 'diagDismiss');
  }

  renderSearchResults(state) {
    const container = this.dom.searchResults;
    const { lang } = state;

    if (state.isSearching) {
      container.hidden = false;
      container.replaceChildren(
        el('div', { className: 'search-state', text: t(lang, 'searching') })
      );
      return;
    }

    if (state.searchError) {
      container.hidden = false;
      container.replaceChildren(
        el('div', { className: 'search-state is-error', text: t(lang, 'searchError') })
      );
      return;
    }

    if (state.searchQuery.trim() && state.searchResults.length === 0) {
      container.hidden = false;
      container.replaceChildren(
        el('div', { className: 'search-state', text: t(lang, 'searchEmpty') })
      );
      return;
    }

    if (state.searchResults.length === 0) {
      container.hidden = true;
      container.replaceChildren();
      return;
    }

    container.hidden = false;
    const items = state.searchResults.map((place) =>
      el('div', { className: 'search-item' }, [
        el('div', { className: 'search-item-info' }, [
          el('div', { className: 'search-item-title', text: place.name, title: place.name }),
          place.address
            ? el('div', { className: 'search-item-address', text: place.address, title: place.address })
            : null,
        ]),
        el('div', { className: 'search-item-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn-inline btn-inline--primary',
            text: t(lang, 'setStart'),
            onClick: () => this.handlers.onSelectSearchResult(place, 'start'),
          }),
          el('button', {
            type: 'button',
            className: 'btn-inline',
            text: t(lang, 'addStop'),
            onClick: () => this.handlers.onSelectSearchResult(place, 'append'),
          }),
          el('button', {
            type: 'button',
            className: 'btn-inline',
            text: t(lang, 'setEnd'),
            onClick: () => this.handlers.onSelectSearchResult(place, 'end'),
          }),
        ]),
      ])
    );
    container.replaceChildren(...items);
  }

  renderWaypoints(state) {
    const container = this.dom.waypointsList;
    const { lang, waypoints } = state;

    if (waypoints.length === 0) {
      container.replaceChildren(
        el('div', { className: 'empty-state' }, [
          el('p', { className: 'empty-state-title', text: t(lang, 'waypointsEmptyTitle') }),
          el('p', { className: 'empty-state-desc', text: t(lang, 'waypointsEmptyDesc') }),
        ])
      );
      return;
    }

    const total = waypoints.length;
    const rows = waypoints.map((pt, idx) => {
      const label = getBadgeLabel(idx, total);
      const variant = getBadgeVariant(idx, total);

      return el('div', { className: 'waypoint-row' }, [
        el('span', { className: `waypoint-marker waypoint-marker--${variant}`, text: label }),
        el(
          'button',
          {
            type: 'button',
            className: 'waypoint-info',
            onClick: () => this.handlers.onFocusWaypoint(pt),
          },
          [
            el('span', { className: 'waypoint-name', text: pt.name, title: pt.address || pt.name }),
            el('span', {
              className: 'waypoint-coords',
              text: `${pt.lat.toFixed(5)}, ${pt.lon.toFixed(5)}`,
            }),
          ]
        ),
        el('div', { className: 'waypoint-actions' }, [
          el('button', {
            type: 'button',
            className: 'icon-btn-sm',
            title: t(lang, 'moveUp'),
            'aria-label': t(lang, 'moveUp'),
            disabled: idx === 0,
            text: '↑',
            onClick: () => this.handlers.onMoveWaypoint(idx, -1),
          }),
          el('button', {
            type: 'button',
            className: 'icon-btn-sm',
            title: t(lang, 'moveDown'),
            'aria-label': t(lang, 'moveDown'),
            disabled: idx === total - 1,
            text: '↓',
            onClick: () => this.handlers.onMoveWaypoint(idx, 1),
          }),
          el('button', {
            type: 'button',
            className: 'icon-btn-sm icon-btn-sm--danger',
            title: t(lang, 'removePoint'),
            'aria-label': t(lang, 'removePoint'),
            text: '×',
            onClick: () => this.handlers.onRemoveWaypoint(pt.id),
          }),
        ]),
      ]);
    });

    if (total === 1) {
      rows.push(el('p', { className: 'waypoint-hint', text: t(lang, 'waypointsHintOne') }));
    }

    container.replaceChildren(...rows);
  }

  renderRouteSummary(state) {
    const { lang, route } = state;
    if (!route) {
      this.dom.routeSection.hidden = true;
      return;
    }

    this.dom.routeSection.hidden = false;
    this.dom.routeSummaryTitle.textContent = t(lang, 'routeSummaryTitle');
    this.dom.metricDistanceLabel.textContent = t(lang, 'distanceLabel');
    this.dom.metricDurationLabel.textContent = t(lang, 'durationLabel');
    this.dom.metricEtaLabel.textContent = t(lang, 'etaLabel');

    this.dom.metricDistance.textContent = formatDistance(route.distance, lang);
    this.dom.metricDuration.textContent = formatDuration(route.duration, lang);
    this.dom.metricEta.textContent = formatEta(route.duration);

    this.dom.fallbackNotice.hidden = !route.isFallback;
    this.dom.fallbackNotice.textContent = t(lang, 'fallbackNotice');

    this.dom.saveRouteBtn.textContent = t(lang, 'saveRoute');
    this.dom.exportGpxBtn.textContent = t(lang, 'exportGpx');
    this.dom.exportGeoJsonBtn.textContent = t(lang, 'exportGeoJson');

    const steps = route.steps || [];
    if (steps.length === 0) {
      this.dom.stepsToggleBtn.hidden = true;
      this.dom.stepsList.hidden = true;
      return;
    }

    this.dom.stepsToggleBtn.hidden = false;
    this.dom.stepsToggleBtn.textContent = `${t(lang, 'stepsTitle')} · ${t(lang, 'stepsCount', steps.length)}`;
    this.dom.stepsList.hidden = !this.stepsExpanded;

    const stepNodes = steps.map((step, index) =>
      el('li', { className: 'step-item' }, [
        el('span', { className: 'step-index', text: String(index + 1) }),
        el('span', { className: 'step-text', text: formatManeuver(step, lang) }),
        el('span', {
          className: 'step-dist',
          text: step.distance > 0 ? formatDistance(step.distance, lang) : '',
        }),
      ])
    );
    this.dom.stepsList.replaceChildren(...stepNodes);
  }

  renderSavedRoutes(state) {
    const { lang, savedRoutes } = state;
    this.dom.savedHeading.textContent = t(lang, 'savedTitle');
    this.dom.importGpxBtn.textContent = t(lang, 'importGpx');

    if (savedRoutes.length === 0) {
      this.dom.savedList.replaceChildren(
        el('div', { className: 'empty-state' }, [
          el('p', { className: 'empty-state-title', text: t(lang, 'savedEmptyTitle') }),
          el('p', { className: 'empty-state-desc', text: t(lang, 'savedEmptyDesc') }),
        ])
      );
      return;
    }

    const cards = savedRoutes.map((entry) => {
      const metaParts = [
        t(lang, 'pointsCount', entry.waypoints.length),
        entry.distance != null ? formatDistance(entry.distance, lang) : null,
        entry.duration != null ? formatDuration(entry.duration, lang) : null,
        new Date(entry.createdAt).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', {
          day: 'numeric',
          month: 'short',
        }),
      ].filter(Boolean);

      return el('div', { className: 'saved-item' }, [
        el('div', { className: 'saved-item-main' }, [
          el('div', { className: 'saved-item-title', text: entry.name, title: entry.name }),
          el('div', { className: 'saved-item-meta', text: metaParts.join(' · ') }),
        ]),
        el('div', { className: 'saved-item-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn-inline btn-inline--primary',
            text: t(lang, 'loadRoute'),
            onClick: () => this.handlers.onLoadSavedRoute(entry),
          }),
          el('button', {
            type: 'button',
            className: 'btn-inline btn-inline--danger',
            text: t(lang, 'deleteRoute'),
            onClick: () => this.handlers.onDeleteSavedRoute(entry.id),
          }),
        ]),
      ]);
    });

    this.dom.savedList.replaceChildren(...cards);
  }
}
