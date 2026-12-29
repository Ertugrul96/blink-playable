import { Application, Container, Graphics } from 'pixi.js';
import { PALETTE } from '../config';
import { PAINT } from './paint';

/** The scene is designed on a 720-unit short side. The long side follows the screen. */
const SHORT_SIDE = 720;

export interface Layout {
  w: number;
  h: number;
  tall: boolean;
  lampY: number;
  titleY: number;
  railY: number;
  floorY: number;
  trackX: number;
  trackW: number;
}

export function computeLayout(width: number, height: number): Layout {
  const scale = Math.min(width, height) / SHORT_SIDE;
  const w = width / scale;
  const h = height / scale;
  const tall = h > w * 1.12;
  const trackW = Math.min(w - 130, 860);
  const railY = tall ? h * 0.69 : h * 0.745;
  return {
    w, h, tall, trackW, railY,
    trackX: (w - trackW) / 2,
    lampY: tall ? Math.max(170, h * 0.18) : 118,
    titleY: tall ? Math.max(322, h * 0.365) : 254,
    floorY: railY + (tall ? 118 : 86),
  };
}

/** Owns the renderer, the layers, the layout and the light. */
export class Stage {
  readonly app = new Application();
  readonly world = new Container();
  readonly overlay = new Container();
  layout!: Layout;
  /** 0 is a lit room, 1 is pitch black. */
  darkness = 0;

  private root = new Container();
  private vignette = new Graphics();
  private night = new Graphics();
  private shakePower = 0;
  private listeners: (() => void)[] = [];

  constructor(private readonly calm: boolean) {}

  async init(host: HTMLElement): Promise<void> {
    await this.app.init({
      width: host.clientWidth || 360,
      height: host.clientHeight || 640,
      background: PALETTE.ink,
      antialias: true,
      autoDensity: true,
      // Above 2x nobody sees the difference, but the GPU pays for it.
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      preference: 'webgl',
    });
    host.appendChild(this.app.canvas);
    this.root.addChild(this.world, this.vignette, this.night, this.overlay);
    this.app.stage.addChild(this.root);
    this.app.ticker.add(({ deltaMS }) => this.update(deltaMS));
    this.resize();
    // Watches the container, not the window: ad frames and split screens resize without a window event.
    new ResizeObserver(() => {
      const { clientWidth, clientHeight } = host;
      // Some ad containers report 0 while they animate in. Keep the last good size.
      if (clientWidth < 2 || clientHeight < 2) return;
      this.app.renderer.resize(clientWidth, clientHeight);
      this.resize();
      this.app.render();
    }).observe(host);
  }

  onResize(listener: () => void): void {
    this.listeners.push(listener);
  }

  shake(power: number): void {
    if (!this.calm) this.shakePower = power;
  }

  private resize(): void {
    const { width, height } = this.app.screen;
    this.layout = computeLayout(width, height);
    const { w, h } = this.layout;
    this.root.scale.set(width / w);
    const edge = Math.min(w * 0.22, 260);
    this.vignette.clear().rect(-40, -20, w + 80, 260).fill(PAINT.edgeTop).rect(-20, -40, edge, h + 80).fill(PAINT.edgeLeft).rect(w + 20 - edge, -40, edge, h + 80).fill(PAINT.edgeRight);
    this.night.clear().rect(-60, -60, w + 120, h + 120).fill(PALETTE.ink);
    this.listeners.forEach((listener) => listener());
  }

  private update(deltaMS: number): void {
    this.night.alpha = this.darkness;
    this.night.visible = this.darkness > 0.001;
    this.shakePower *= Math.exp(-deltaMS / 90);
    const power = this.shakePower > 0.3 ? this.shakePower : 0;
    const now = performance.now();
    this.root.position.set(Math.sin(now / 17) * power, Math.cos(now / 13) * power);
  }
}
