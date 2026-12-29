import { Container, Sprite } from 'pixi.js';
import { backdrop, light, ROOM, sprite } from './art';
import type { Layout } from './stage';

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** The toy room behind the game. */
export class Room extends Container {
  /** Sits above the night, so moonlight is all that is left when the lamp blinks. */
  readonly moonlight = new Container();
  /** Stand in front of the light beam, so the game adds them to the scene on its own. */
  readonly toys = sprite('toys');
  private back = new Sprite(backdrop(0));
  private window = sprite('window');
  private nightWindow = sprite('window_night');
  private moonGlow = light('glow', 0x5f86ff, 0.5);
  private owl = sprite('owl');
  private motes: { g: Sprite; seed: number }[] = [];
  private layout!: Layout;
  private clock = 0;

  constructor() {
    super();
    this.back.anchor.set(0.5, ROOM.floor / ROOM.height);
    this.moonlight.addChild(this.nightWindow, this.moonGlow);
    this.addChild(this.back, this.window, this.owl);
    for (let i = 0; i < 18; i++) {
      const g = light('glow', 0xfff0c8, 1, this);
      this.motes.push({ g, seed: i * 2.399 });
    }
  }

  /** Every two chapters move to a room with new wallpaper. */
  decorate(index: number): void {
    this.back.texture = backdrop(index);
  }

  place(layout: Layout): void {
    this.layout = layout;
    const { w, h, tall, lampY, titleY, floorY } = layout;
    this.back.position.set(w / 2, floorY);
    this.back.scale.set(Math.max(1, (w + 60) / ROOM.width, (floorY + 30) / ROOM.floor, (h - floorY + 30) / (ROOM.height - ROOM.floor)));

    // Wall decoration flanks the lamp, clear of the title below it and of the buttons above it.
    const side = Math.min((w / 2 - 128) / 2, w * 0.2);
    const size = tall ? clamp(Math.min(side / 108, (titleY - 70 - lampY) / 194), 0.5, 1.12) : w < 1200 ? 0.42 : 0.56;
    const y = tall ? lampY + 44 * size : 112 + 150 * size;
    for (const item of [this.window, this.nightWindow]) {
      item.position.set(side, y);
      item.scale.set(size);
    }
    this.moonGlow.position.set(side + 22 * size, y - 40 * size);
    this.moonGlow.scale.set(size * 3.4);
    this.owl.position.set(w - side, y);
    this.owl.scale.set(size * 1.05);

    // Toys stand in front, but never tall enough to hide the rail.
    const spot = foreground(layout);
    this.toys.position.set(spot.margin, spot.y);
    this.toys.scale.set(spot.scale);
  }

  update(deltaMS: number, darkness: number): void {
    this.clock += deltaMS / 1000;
    this.moonlight.alpha = darkness;
    this.moonlight.visible = darkness > 0;
    const { w, lampY, floorY } = this.layout;
    const reach = floorY - lampY;
    for (const { g, seed } of this.motes) {
      const t = (this.clock * 0.035 + seed) % 1;
      const spread = 70 + t * 210;
      g.position.set(w / 2 + Math.sin(seed * 5 + this.clock * 0.3) * spread, lampY + 90 + t * (reach - 110));
      g.scale.set(0.05 + (seed % 0.07));
      g.alpha = Math.sin(t * Math.PI) * 0.9;
    }
  }
}

/** Where things on the floor stand: x margin from the edge, base line and scale. */
export function foreground({ w, h, railY, trackX }: Layout): { margin: number; y: number; scale: number } {
  const roomy = trackX > 270;
  const y = h - (roomy ? 26 : Math.max(18, (h - railY) * 0.1));
  const scale = roomy ? 1.2 : clamp((y - railY - 46) / 176, 0.42, 1.4);
  return { margin: roomy ? Math.max(trackX * 0.42, 116) : Math.min(w * 0.17, 95 * scale + 22), y, scale };
}
