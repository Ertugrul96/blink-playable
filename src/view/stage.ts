import { Application, Container, Graphics } from 'pixi.js';
import { PALETTE } from '../config';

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
  const trackW = Math.min(w - 170, 860);
  const railY = tall ? h * 0.69 : h * 0.745;
  return {
    w, h, tall, trackW, railY,
    trackX: (w - trackW) / 2,
    lampY: tall ? Math.max(186, h * 0.18) : 118,
    titleY: tall ? Math.max(346, h * 0.365) : 258,
    floorY: railY + (tall ? 112 : 84),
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
  private night = new Graphics();
  /** 1 is real time. A hit slows it for a moment. */
  speed = 1;
  private shakePower = 0;
  private punch = 0;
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
    this.root.addChild(this.world, this.night, this.overlay);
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

  /** A short push towards the action. */
  zoom(power: number): void {
    if (!this.calm) this.punch = power;
  }

  private resize(): void {
    const { width, height } = this.app.screen;
    this.layout = computeLayout(width, height);
    const { w, h } = this.layout;
    this.root.scale.set(width / w);
    this.night.clear().rect(-60, -60, w + 120, h + 120).fill(0x0d0a1a);
    this.listeners.forEach((listener) => listener());
  }

  private update(deltaMS: number): void {
    this.night.alpha = this.darkness;
    this.night.visible = this.darkness > 0.001;
    this.shakePower *= Math.exp(-deltaMS / 90);
    const power = this.shakePower > 0.3 ? this.shakePower : 0;
    const now = performance.now();
    this.punch *= Math.exp(-deltaMS / 140);
    const { width, height } = this.app.screen;
    const scale = (width / this.layout.w) * (1 + this.punch);
    this.root.scale.set(scale);
    this.root.position.set((width - this.layout.w * scale) / 2 + Math.sin(now / 17) * power, (height - this.layout.h * scale) / 2 + Math.cos(now / 13) * power);
  }
}
