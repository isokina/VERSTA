function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRouteToGpx(waypoints, route) {
  const timestamp = new Date().toISOString();
  const title = waypoints.length >= 2
    ? `${waypoints[0].name} - ${waypoints[waypoints.length - 1].name}`
    : 'VERSTA Route';

  const wptXml = waypoints
    .map(
      (pt) =>
        `  <wpt lat="${pt.lat.toFixed(6)}" lon="${pt.lon.toFixed(6)}"><name>${escapeXml(pt.name)}</name></wpt>`
    )
    .join('\n');

  const trackCoords = route?.geometry?.coordinates?.length
    ? route.geometry.coordinates
    : waypoints.map((pt) => [pt.lon, pt.lat]);

  const trkptXml = trackCoords
    .map(([lon, lat]) => `      <trkpt lat="${Number(lat).toFixed(6)}" lon="${Number(lon).toFixed(6)}"></trkpt>`)
    .join('\n');

  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="VERSTA" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(title)}</name>
    <time>${timestamp}</time>
  </metadata>
${wptXml}
  <trk>
    <name>${escapeXml(title)}</name>
    <trkseg>
${trkptXml}
    </trkseg>
  </trk>
</gpx>`;

  const slug = `versta-route-${timestamp.slice(0, 10)}.gpx`;
  triggerDownload(gpx, slug, 'application/gpx+xml');
}

export function exportRouteToGeoJson(waypoints, route) {
  const features = waypoints.map((pt, idx) => ({
    type: 'Feature',
    properties: {
      role: idx === 0 ? 'start' : idx === waypoints.length - 1 ? 'end' : `stop_${idx}`,
      name: pt.name,
    },
    geometry: {
      type: 'Point',
      coordinates: [pt.lon, pt.lat],
    },
  }));

  if (route?.geometry) {
    features.push({
      type: 'Feature',
      properties: {
        distance_m: Math.round(route.distance || 0),
        duration_s: Math.round(route.duration || 0),
        profile: route.profile || 'driving',
      },
      geometry: route.geometry,
    });
  }

  const collection = {
    type: 'FeatureCollection',
    features,
  };

  const slug = `versta-route-${new Date().toISOString().slice(0, 10)}.geojson`;
  triggerDownload(JSON.stringify(collection, null, 2), slug, 'application/geo+json');
}

export function parseGpxText(xmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Invalid GPX XML');
  }

  const wpts = Array.from(doc.querySelectorAll('wpt'));
  if (wpts.length >= 2) {
    return wpts.map((el, idx) => ({
      lat: Number(el.getAttribute('lat')),
      lon: Number(el.getAttribute('lon')),
      name: el.querySelector('name')?.textContent?.trim() || `Point ${idx + 1}`,
      address: '',
    })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  }

  const trkpts = Array.from(doc.querySelectorAll('trkpt, rtept'));
  if (trkpts.length >= 2) {
    // Sample down very dense GPS tracks to at most 12 manageable route waypoints.
    const maxPts = 12;
    const step = Math.max(1, Math.floor((trkpts.length - 1) / (maxPts - 1)));
    const sampled = [];
    for (let i = 0; i < trkpts.length; i += step) {
      sampled.push(trkpts[i]);
    }
    if (sampled[sampled.length - 1] !== trkpts[trkpts.length - 1]) {
      sampled.push(trkpts[trkpts.length - 1]);
    }
    return sampled.map((el, idx) => ({
      lat: Number(el.getAttribute('lat')),
      lon: Number(el.getAttribute('lon')),
      name: el.querySelector('name')?.textContent?.trim() || `GPX #${idx + 1}`,
      address: '',
    })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  }

  throw new Error('No waypoints found in GPX');
}
