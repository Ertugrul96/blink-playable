import { FillGradient } from 'pixi.js';

/** Gradients are small canvas textures. They are made once here and shared by every redraw. */
const vertical = (...stops: [number, string][]) =>
  new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: stops.map(([offset, color]) => ({ offset, color })), textureSpace: 'local' });

const horizontal = (...stops: [number, string][]) =>
  new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, colorStops: stops.map(([offset, color]) => ({ offset, color })), textureSpace: 'local' });

const radial = (x: number, y: number, ...stops: [number, string][]) =>
  new FillGradient({ type: 'radial', center: { x, y }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.5 }, outerRadius: 0.5, colorStops: stops.map(([offset, color]) => ({ offset, color })), textureSpace: 'local' });

export const PAINT = {
  wall: vertical([0, '#f59a23'], [0.35, '#ffc23a'], [1, '#ffd766']),
  panel: vertical([0, '#e8862a'], [1, '#c9661f']),
  floor: vertical([0, '#9c4f2c'], [1, '#55261f']),
  beam: vertical([0, 'rgba(255,250,220,0.78)'], [1, 'rgba(255,246,205,0.12)']),
  pool: radial(0.5, 0.5, [0, 'rgba(255,240,190,0.62)'], [1, 'rgba(255,240,190,0)']),
  shadow: radial(0.5, 0.5, [0, 'rgba(38,12,20,0.55)'], [0.55, 'rgba(38,12,20,0.3)'], [1, 'rgba(38,12,20,0)']),
  // Pixi floods radial gradients with their last stop, so the vignette is built from straight edges.
  edgeTop: vertical([0, 'rgba(70,16,30,0.42)'], [1, 'rgba(70,16,30,0)']),
  edgeLeft: horizontal([0, 'rgba(70,16,30,0.3)'], [1, 'rgba(70,16,30,0)']),
  edgeRight: horizontal([0, 'rgba(70,16,30,0)'], [1, 'rgba(70,16,30,0.3)']),
  sky: vertical([0, '#141b4a'], [1, '#3f58a8']),
  moon: radial(0.38, 0.35, [0, '#fffbe6'], [1, '#ffe39a']),
  wood: vertical([0, '#ffd59a'], [0.18, '#eda75f'], [1, '#a55a30']),
  woodDark: vertical([0, '#b5683a'], [1, '#6b3425']),
  leg: horizontal([0, '#8a4a2c'], [0.35, '#e09a5a'], [1, '#6d3626']),
  brass: vertical([0, '#fff0ae'], [0.45, '#f0b533'], [1, '#a3661a']),
  enamel: horizontal([0, '#0a4f55'], [0.3, '#2db3a6'], [0.42, '#8ff0dc'], [0.55, '#1f978f'], [1, '#063a44']),
  bulb: radial(0.42, 0.36, [0, '#ffffff'], [0.62, '#fff6d8'], [1, '#f3c877']),
  iris: radial(0.5, 0.6, [0, '#ffb23d'], [0.55, '#e2552b'], [1, '#7c1f2c']),
  ball: radial(0.34, 0.28, [0, '#ffb08a'], [0.3, '#f8492f'], [0.78, '#c11f2f'], [1, '#6f0f27']),
  strip: vertical([0, '#6ff2c6'], [0.5, '#1fb98f'], [1, '#0a7466']),
  house: horizontal([0, '#4b2a6b'], [0.25, '#7a4aa3'], [1, '#371c52']),
  roof: vertical([0, '#ff7a55'], [1, '#c23341']),
  felt: radial(0.5, 0.42, [0, '#2fa58f'], [1, '#0b5a57']),
  rug: radial(0.5, 0.5, [0, '#2a9d92'], [0.7, '#17776f'], [1, '#0d5654']),
  cat: vertical([0, '#40304f'], [1, '#17101f']),
};
