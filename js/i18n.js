const DICTIONARY = {
  ru: {
    navPlanner: 'Маршрут',
    navSaved: 'Сохранённые',
    buildRoute: 'Построить маршрут',
    buildingRoute: 'Строим...',
    searchPlaceholder: 'Поиск адреса, места или координат...',
    searchAction: 'Найти',
    searching: 'Поиск мест...',
    searchEmpty: 'Ничего не найдено. Попробуйте уточнить запрос.',
    searchError: 'Не удалось выполнить поиск. Проверьте соединение.',
    setStart: 'Отсюда (A)',
    addStop: 'Добавить точку',
    setEnd: 'Сюда (B)',
    modeDriving: 'Авто',
    modeCycling: 'Вело',
    modeWalking: 'Пешком',
    waypointsTitle: 'Точки маршрута',
    waypointsEmptyTitle: 'Выберите начальную и конечную точку',
    waypointsEmptyDesc: 'Найдите место через поиск, нажмите «На карте» или кликните правой кнопкой по карте.',
    waypointsHintOne: 'Добавьте ещё одну точку, чтобы построить маршрут.',
    addOnMap: 'Клик по карте: выкл',
    addOnMapActive: 'Клик по карте: вкл',
    reversePoints: 'Поменять A ↔ B',
    clearAll: 'Очистить',
    drawBanner: 'Нажмите на карту в двух местах, чтобы поставить A и B и построить маршрут',
    drawBannerOnePoint: 'Точка A выбрана — нажмите ещё раз на карту, чтобы поставить B',
    drawDone: 'Пауза',
    routeSummaryTitle: 'Сводка маршрута',
    distanceLabel: 'Расстояние',
    durationLabel: 'В пути',
    etaLabel: 'Прибытие',
    stepsTitle: 'Пошаговый маршрут',
    stepsCount: (n) => `${n} шагов`,
    fallbackNotice: 'Прямой расчёт по прямой (сервер маршрутизации недоступен).',
    saveRoute: 'Сохранить',
    exportGpx: 'GPX',
    exportGeoJson: 'GeoJSON',
    savedTitle: 'Сохранённые маршруты',
    importGpx: 'Импорт GPX',
    savedEmptyTitle: 'Нет сохранённых маршрутов',
    savedEmptyDesc: 'Постройте маршрут и нажмите «Сохранить», чтобы быстро открывать его позже, даже офлайн.',
    loadRoute: 'Открыть',
    deleteRoute: 'Удалить',
    pointsCount: (n) => `${n} точ.`,
    pointFallback: 'Точка на карте',
    youAreHere: 'Вы здесь',
    locateTitle: 'Моё местоположение',
    fitRouteTitle: 'Показать весь маршрут',
    layersTitle: 'Слой карты и настройки',
    layerOsm: 'OpenStreetMap',
    layerVoyager: 'Светлая',
    layerTopo: 'Топографическая',
    layerDark: 'Тёмная',
    layerOffline: 'Офлайн-сетка',
    themeLabel: 'Оформление',
    themeLight: 'Светлое',
    themeDark: 'Тёмное',
    langLabel: 'Язык',
    mapLayerLabel: 'Стиль карты',
    ctxStart: 'Отсюда (Точка A)',
    ctxStop: 'Добавить промежуточную точку',
    ctxEnd: 'Сюда (Точка B)',
    diagTilesSwitchedOsm: 'Выбранный сервер карт недоступен — переключено на OpenStreetMap.',
    diagTilesOffline: 'Внешние тайлы карт заблокированы или недоступны — активна интерактивная офлайн-сетка.',
    diagRuntimeError: (detail) => `Ошибка инициализации: ${detail}`,
    diagRetry: 'Повторить OSM',
    diagUseOffline: 'Офлайн-сетка',
    diagDismiss: 'Скрыть',
    toastNeedTwoPoints: 'Выберите минимум две точки для построения маршрута.',
    toastGeoUnsupported: 'Геолокация не поддерживается браузером.',
    toastGeoDenied: 'Не удалось определить местоположение. Проверьте разрешения.',
    toastGeoFound: 'Местоположение определено.',
    toastRouteSaved: 'Маршрут сохранён локально.',
    toastRouteLoaded: 'Маршрут загружен.',
    toastGpxExported: 'Файл GPX сохранён.',
    toastGeoJsonExported: 'Файл GeoJSON сохранён.',
    toastGpxImported: (n) => `Импортировано точек: ${n}.`,
    toastGpxError: 'Не удалось прочитать файл GPX.',
    toastRouteError: 'Ошибка при построении маршрута.',
    km: 'км',
    m: 'м',
    h: 'ч',
    min: 'мин',
    moveUp: 'Выше',
    moveDown: 'Ниже',
    removePoint: 'Удалить точку',
    toggleSidebar: 'Панель маршрута',
    maneuverStart: 'Начало движения',
    maneuverArrive: 'Прибытие в точку назначения',
    maneuverTurnRight: 'Поверните направо',
    maneuverTurnLeft: 'Поверните налево',
    maneuverSlightRight: 'Держитесь правее',
    maneuverSlightLeft: 'Держитесь левее',
    maneuverSharpRight: 'Резкий поворот направо',
    maneuverSharpLeft: 'Резкий поворот налево',
    maneuverUturn: 'Развернитесь',
    maneuverStraight: 'Продолжайте движение прямо',
    maneuverRoundabout: 'Круговое движение',
    maneuverContinue: 'Продолжайте путь',
    ontoRoad: (name) => ` на ${name}`,
  },
  en: {
    navPlanner: 'Route',
    navSaved: 'Saved',
    buildRoute: 'Build Route',
    buildingRoute: 'Routing...',
    searchPlaceholder: 'Search address, place, or coordinates...',
    searchAction: 'Search',
    searching: 'Searching places...',
    searchEmpty: 'No places found. Try a more specific query.',
    searchError: 'Search failed. Please check your connection.',
    setStart: 'Start (A)',
    addStop: 'Add stop',
    setEnd: 'End (B)',
    modeDriving: 'Drive',
    modeCycling: 'Bike',
    modeWalking: 'Walk',
    waypointsTitle: 'Waypoints',
    waypointsEmptyTitle: 'Choose start and destination',
    waypointsEmptyDesc: 'Search for a place, toggle "Pick on map", or right-click anywhere on the map.',
    waypointsHintOne: 'Add one more point to calculate a route.',
    addOnMap: 'Map click: off',
    addOnMapActive: 'Map click: on',
    reversePoints: 'Swap A ↔ B',
    clearAll: 'Clear',
    drawBanner: 'Click any two spots on the map to place A & B and build a road',
    drawBannerOnePoint: 'Point A placed — click once more on the map to set Destination (B)',
    drawDone: 'Pause',
    routeSummaryTitle: 'Route Summary',
    distanceLabel: 'Distance',
    durationLabel: 'Duration',
    etaLabel: 'Arrival',
    stepsTitle: 'Turn-by-turn directions',
    stepsCount: (n) => `${n} steps`,
    fallbackNotice: 'Direct geodesic estimate (routing server unavailable).',
    saveRoute: 'Save',
    exportGpx: 'GPX',
    exportGeoJson: 'GeoJSON',
    savedTitle: 'Saved Routes',
    importGpx: 'Import GPX',
    savedEmptyTitle: 'No saved routes yet',
    savedEmptyDesc: 'Build a route and click Save to keep it available locally, even offline.',
    loadRoute: 'Load',
    deleteRoute: 'Delete',
    pointsCount: (n) => `${n} pts`,
    pointFallback: 'Map point',
    youAreHere: 'You are here',
    locateTitle: 'My location',
    fitRouteTitle: 'Fit route to screen',
    layersTitle: 'Map style and preferences',
    layerOsm: 'OpenStreetMap',
    layerVoyager: 'Light',
    layerTopo: 'Topographic',
    layerDark: 'Dark',
    layerOffline: 'Offline Grid',
    themeLabel: 'Appearance',
    themeLight: 'Light',
    themeDark: 'Dark',
    langLabel: 'Language',
    mapLayerLabel: 'Map style',
    ctxStart: 'Start here (Point A)',
    ctxStop: 'Add intermediate stop',
    ctxEnd: 'End here (Point B)',
    diagTilesSwitchedOsm: 'Selected tile provider unreachable — switched to OpenStreetMap.',
    diagTilesOffline: 'External map tiles are blocked or offline — using interactive offline coordinate grid.',
    diagRuntimeError: (detail) => `Initialization error: ${detail}`,
    diagRetry: 'Retry OSM',
    diagUseOffline: 'Offline Grid',
    diagDismiss: 'Dismiss',
    toastNeedTwoPoints: 'Select at least two points to build a route.',
    toastGeoUnsupported: 'Geolocation is not supported by your browser.',
    toastGeoDenied: 'Could not determine your location. Check browser permissions.',
    toastGeoFound: 'Location centered.',
    toastRouteSaved: 'Route saved locally.',
    toastRouteLoaded: 'Route loaded.',
    toastGpxExported: 'GPX file downloaded.',
    toastGeoJsonExported: 'GeoJSON file downloaded.',
    toastGpxImported: (n) => `Imported ${n} waypoints.`,
    toastGpxError: 'Unable to parse GPX file.',
    toastRouteError: 'Could not calculate route.',
    km: 'km',
    m: 'm',
    h: 'h',
    min: 'min',
    moveUp: 'Move up',
    moveDown: 'Move down',
    removePoint: 'Remove waypoint',
    toggleSidebar: 'Route panel',
    maneuverStart: 'Depart',
    maneuverArrive: 'Arrive at destination',
    maneuverTurnRight: 'Turn right',
    maneuverTurnLeft: 'Turn left',
    maneuverSlightRight: 'Keep right',
    maneuverSlightLeft: 'Keep left',
    maneuverSharpRight: 'Sharp right turn',
    maneuverSharpLeft: 'Sharp left turn',
    maneuverUturn: 'Make a U-turn',
    maneuverStraight: 'Continue straight',
    maneuverRoundabout: 'Enter roundabout',
    maneuverContinue: 'Continue',
    ontoRoad: (name) => ` onto ${name}`,
  },
};

export function t(lang, key, ...args) {
  const dict = DICTIONARY[lang] || DICTIONARY.ru;
  const value = dict[key] ?? DICTIONARY.ru[key] ?? key;
  return typeof value === 'function' ? value(...args) : value;
}

export function formatDistance(meters, lang) {
  if (meters == null || Number.isNaN(meters)) return '—';
  if (meters < 1000) {
    return `${Math.round(meters)} ${t(lang, 'm')}`;
  }
  const km = meters / 1000;
  return `${km >= 100 ? Math.round(km) : km.toFixed(1)} ${t(lang, 'km')}`;
}

export function formatDuration(seconds, lang) {
  if (seconds == null || Number.isNaN(seconds)) return '—';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) {
    return `${mins} ${t(lang, 'min')}`;
  }
  if (mins === 0) {
    return `${hours} ${t(lang, 'h')}`;
  }
  return `${hours} ${t(lang, 'h')} ${mins} ${t(lang, 'min')}`;
}

export function formatEta(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return '—';
  const arrival = new Date(Date.now() + seconds * 1000);
  return arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatManeuver(step, lang) {
  const m = step.maneuver || {};
  const type = m.type || 'continue';
  const mod = m.modifier || '';
  let base;

  if (type === 'depart') {
    base = t(lang, 'maneuverStart');
  } else if (type === 'arrive') {
    base = t(lang, 'maneuverArrive');
  } else if (type === 'roundabout' || type === 'rotary') {
    base = t(lang, 'maneuverRoundabout');
  } else if (mod === 'right') {
    base = t(lang, 'maneuverTurnRight');
  } else if (mod === 'left') {
    base = t(lang, 'maneuverTurnLeft');
  } else if (mod === 'slight right') {
    base = t(lang, 'maneuverSlightRight');
  } else if (mod === 'slight left') {
    base = t(lang, 'maneuverSlightLeft');
  } else if (mod === 'sharp right') {
    base = t(lang, 'maneuverSharpRight');
  } else if (mod === 'sharp left') {
    base = t(lang, 'maneuverSharpLeft');
  } else if (mod === 'uturn') {
    base = t(lang, 'maneuverUturn');
  } else if (mod === 'straight') {
    base = t(lang, 'maneuverStraight');
  } else {
    base = t(lang, 'maneuverContinue');
  }

  if (step.name && type !== 'arrive') {
    return `${base}${t(lang, 'ontoRoad', step.name)}`;
  }
  return base;
}
