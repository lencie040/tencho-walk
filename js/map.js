// 3Dの地図。プレイヤーを中心に、1本指で回す・2本指で拡大する
import { Map as GLMap, setWorkerUrl } from '../lib/maplibre-gl.mjs';
import { installTiles } from './tiles.js';

const PALETTES = {
  day: { ground: '#cdeeb4', urban: '#e4f0cc', park: '#8fdc8c', wood: '#79cf86', water: '#6cc7f5', road: '#fff8e6', main: '#ffe9a6', casing: '#c4b48c', path: '#f3e3c0', rail: '#9a92b8', wall: '#fff6e4', wall2: '#d3dcff', text: '#3b3566', halo: '#fffdf4', sky: '#69b9f7', horizon: '#e3f6ff', fog: '#d8f0ff' },
  dusk: { ground: '#e3d29c', urban: '#ecd9b4', park: '#b9c47c', wood: '#a3b372', water: '#7f9fe0', road: '#fff0d9', main: '#ffd193', casing: '#b48f77', path: '#f5d9b4', rail: '#8f7a9c', wall: '#ffe3cc', wall2: '#d9b3cf', text: '#4a2f5c', halo: '#fff3e2', sky: '#8f7fd8', horizon: '#ffc48f', fog: '#ffd9b0' },
  night: { ground: '#33467c', urban: '#3a4c86', park: '#2e6a78', wood: '#296272', water: '#1f2f6b', road: '#7f8fce', main: '#c9a96a', casing: '#28356a', path: '#5f6fb0', rail: '#a394d6', wall: '#5a66ad', wall2: '#46529a', text: '#f3f0ff', halo: '#1f2958', sky: '#141b48', horizon: '#4a4f9c', fog: '#3a4488' },
};
export const phase = (t = Date.now()) => { const h = new Date(t).getHours() + new Date(t).getMinutes() / 60; return h >= 18 || h < 5 ? 'night' : h >= 16 || h < 6 ? 'dusk' : 'day'; };

const cls = (...c) => ['match', ['get', 'class'], c, true, false];
const width = (base, a, b) => ['interpolate', ['exponential', 2], ['zoom'], 13, a, 19, b];
const MAIN = ['motorway', 'trunk', 'primary', 'secondary'], SUB = ['tertiary', 'minor', 'busway'], SMALL = ['service', 'track'];
const empty = { type: 'FeatureCollection', features: [] };

function layers(p) {
  const v = (id, type, layer, rest) => ({ id, type, source: 'map', 'source-layer': layer, ...rest });
  const road = (id, list, a, b, casing) => v(id, 'line', 'transportation', { filter: ['all', cls(...list), ['!=', ['get', 'brunnel'], 'tunnel']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': casing ? p.casing : list === MAIN ? p.main : p.road, 'line-width': width(2, a, b) } });
  const color = (list, a, b) => ['match', ['get', 'class'], list, a, b];
  return [
    { id: 'bg', type: 'background', paint: { 'background-color': p.ground } },
    v('landuse', 'fill', 'landuse', { filter: cls('residential', 'commercial', 'industrial', 'retail', 'railway', 'school', 'hospital', 'university'), paint: { 'fill-color': color(['residential', 'commercial', 'industrial', 'retail', 'railway'], p.urban, p.ground) } }),
    v('cover', 'fill', 'landcover', { paint: { 'fill-color': color(['wood', 'forest'], p.wood, color(['sand', 'rock', 'ice'], p.path, p.park)), 'fill-opacity': 0.75 } }),
    v('parks', 'fill', 'landcover', { filter: ['==', ['get', 'subclass'], 'park'], paint: { 'fill-color': p.park } }),
    v('pitch', 'fill', 'landuse', { filter: cls('pitch', 'playground', 'stadium', 'cemetery', 'zoo', 'theme_park', 'garden'), paint: { 'fill-color': p.park } }),
    v('water', 'fill', 'water', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': p.water } }),
    v('river', 'line', 'waterway', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'line-color': p.water, 'line-width': width(2, 1, 9) } }),
    { id: 'cells', type: 'fill', source: 'cells', paint: { 'fill-color': '#ffd45e', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.4, 15.6, 0.14] } },
    v('path', 'line', 'transportation', { minzoom: 14.5, filter: cls('path'), layout: { 'line-cap': 'round' }, paint: { 'line-color': p.path, 'line-width': width(2, 0.6, 9) } }),
    road('small-c', SMALL, 0.7, 25, true), road('sub-c', SUB, 1.7, 46, true), road('main-c', MAIN, 3.6, 82, true),
    road('small', SMALL, 0.4, 20), road('sub', SUB, 1.1, 39), road('main', MAIN, 2.6, 72),
    v('rail', 'line', 'transportation', { filter: ['all', cls('rail', 'transit'), ['!=', ['get', 'brunnel'], 'tunnel']], paint: { 'line-color': p.rail, 'line-width': width(2, 1, 13) } }),
    v('ties', 'line', 'transportation', { minzoom: 14, filter: ['all', cls('rail', 'transit'), ['!=', ['get', 'brunnel'], 'tunnel']], paint: { 'line-color': p.halo, 'line-width': width(2, 0.5, 8), 'line-dasharray': [1.2, 1.2] } }),
    { id: 'range', type: 'fill', source: 'range', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.16 } },
    { id: 'range-l', type: 'line', source: 'range', paint: { 'line-color': '#ffffff', 'line-width': 4, 'line-opacity': 0.9 } },
    v('build', 'fill-extrusion', 'building', { minzoom: 14, filter: ['!', ['has', 'hide_3d']], paint: {
      // 箱庭らしく低めにそろえ、奥の駅やキャラを見失わないようにする
      'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 4, p.wall, 60, p.wall2],
      'fill-extrusion-height': ['min', 46, ['*', 0.55, ['coalesce', ['get', 'render_height'], 5]]],
      'fill-extrusion-base': ['min', 40, ['*', 0.55, ['coalesce', ['get', 'render_min_height'], 0]]],
      'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0.55, 17, 0.82, 18.6, 0.62], 'fill-extrusion-vertical-gradient': true } }),
    { id: 'far', type: 'circle', source: 'far', maxzoom: 15.4, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, ['match', ['get', 'kind'], 'p', 0, 1.6], 12, ['match', ['get', 'kind'], 'p', 1.6, 5], 15, ['match', ['get', 'kind'], 'p', 5, 11]], 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fffdf4', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 0, 13, ['match', ['get', 'kind'], 'p', 0.8, 2]] } },
    { id: 'me', type: 'circle', source: 'range', maxzoom: 15.4, filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 9, 'circle-color': '#ff5c8d', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3.5 } },
    v('road-name', 'symbol', 'transportation_name', { minzoom: 15.6, filter: cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'), layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['coalesce', ['get', 'name:ja'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 11 }, paint: { 'text-color': p.text, 'text-halo-color': p.halo, 'text-halo-width': 1.4, 'text-opacity': 0.75 } }),
    v('town', 'symbol', 'place', { maxzoom: 14.5, layout: { 'text-field': ['coalesce', ['get', 'name:ja'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 8, 12, 14, 15] }, paint: { 'text-color': p.text, 'text-halo-color': p.halo, 'text-halo-width': 1.6 } }),
    { id: 'names', type: 'symbol', source: 'far', minzoom: 12.2, filter: ['!=', ['get', 'kind'], 'p'], layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 15], 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-max-width': 9 }, paint: { 'text-color': p.text, 'text-halo-color': p.halo, 'text-halo-width': 2.2 } },
  ];
}
const skyOf = (p) => ({ 'sky-color': p.sky, 'horizon-color': p.horizon, 'fog-color': p.fog, 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.55, 'atmosphere-blend': 0 });

export class Field {
  constructor(el, start) {
    installTiles();
    setWorkerUrl(new URL('../lib/maplibre-gl-worker.mjs', import.meta.url).href);
    this.phase = phase(); this.zoom = 17.1; this.bearing = 0; this.free = false; this.center = start;
    const p = PALETTES[this.phase], geo = () => ({ type: 'geojson', data: empty });
    this.map = new GLMap({
      container: el, center: [start.lon, start.lat], zoom: this.zoom, pitch: 58, maxPitch: 72, minZoom: 5, maxZoom: 19.5, attributionControl: false, fadeDuration: 150,
      localIdeographFontFamily: "'Zen Maru Gothic','Hiragino Maru Gothic ProN','Hiragino Sans','Noto Sans JP',sans-serif", dragRotate: false, keyboard: false, doubleClickZoom: false, pixelRatio: Math.min(2, devicePixelRatio || 1),
      style: { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sky: skyOf(p), light: { anchor: 'viewport', color: '#fff', intensity: 0.2, position: [1.2, 200, 35] },
        sources: { map: { type: 'vector', tiles: ['tw://{z}/{x}/{y}'], minzoom: 0, maxzoom: 14 }, far: geo(), range: geo(), cells: geo() }, layers: layers(p) },
    });
    this.handlers(false);
    this.ready = new Promise((ok) => this.map.once('style.load', ok));
    this.gestures(el);
    addEventListener('resize', () => this.look());
  }
  handlers(on) { for (const h of ['dragPan', 'scrollZoom', 'touchZoomRotate']) this.map[h][on ? 'enable' : 'disable'](); if (on) this.map.touchZoomRotate.disableRotation(); }
  // 1本指の横なぞり=回転 / 2本指・ホイール=拡大
  gestures(el) {
    const pts = new Map(); let dist = 0, moved = 0;
    const angle = (e) => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height * 0.6), e.clientX - (r.left + r.width / 2)); };
    el.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); if (pts.size === 1) moved = 0; });
    addEventListener('pointermove', (e) => {
      const old = pts.get(e.pointerId); if (!old || this.free) return;
      if (pts.size === 1) {
        moved += Math.hypot(e.clientX - old.clientX, e.clientY - old.clientY);
        let d = (angle(e) - angle(old)) * 57.3; if (d > 180) d -= 360; if (d < -180) d += 360;
        const r = el.getBoundingClientRect(), near = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height * 0.6) < 70;
        this.bearing -= near ? (e.clientX - old.clientX) * 0.35 : d;
      }
      pts.set(e.pointerId, e);
      if (pts.size === 2) { const [a, b] = [...pts.values()], n = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (dist) this.setZoom(this.zoom + Math.log2(n / dist)); dist = n; moved = 99; }
      this.look();
    });
    const up = (e) => { if (!pts.delete(e.pointerId)) return; dist = 0; if (e.type === 'pointerup' && moved < 9 && !pts.size) { const r = el.getBoundingClientRect(); this.onTap?.({ x: e.clientX - r.left, y: e.clientY - r.top }); } };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { if (this.free) return; e.preventDefault(); this.setZoom(this.zoom - e.deltaY * 0.002); this.look(); }, { passive: false });
  }
  setZoom(z) { this.zoom = Math.min(18.7, Math.max(15.7, z)); }
  look(center) {
    if (center) this.center = center;
    if (this.free) return;
    const h = this.map.getContainer().clientHeight, k = (this.zoom - 15.7) / 3;
    this.map.jumpTo({ center: [this.center.lon, this.center.lat], zoom: this.zoom, bearing: this.bearing, pitch: 44 + 22 * k, padding: { top: h * (0.16 + 0.14 * k), bottom: 0, left: 0, right: 0 } });
  }
  setFree(on) {
    this.free = on; this.handlers(on);
    if (on) this.map.easeTo({ zoom: 13.2, pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 700 });
    else { this.map.stop(); this.look(); }
  }
  data(id, features) { this.map.getSource(id)?.setData({ type: 'FeatureCollection', features }); }
  repaintTheme() {
    const now = phase(); if (now === this.phase) return false;
    this.phase = now; const p = PALETTES[now];
    for (const l of layers(p)) if (this.map.getLayer(l.id)) for (const k in l.paint) this.map.setPaintProperty(l.id, k, l.paint[k]);
    this.map.setSky(skyOf(p)); return true;
  }
}
