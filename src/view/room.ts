import { Container, Graphics } from 'pixi.js';
import { PALETTE } from '../config';
import { PAINT } from './paint';
import type { Layout } from './stage';

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** The toy room behind the game. It is redrawn only when the layout changes. */
export class Room extends Container {
  /** Sits above the night, so moonlight is all that is left when the lamp blinks. */
  readonly moonlight = new Container();
  private back = new Graphics();
  private windowLit = new Graphics();
  private windowNight = new Graphics();
  private frames = new Graphics();
  /** Stands in front of the light beam, so the game adds it to the scene on its own. */
  readonly toys = new Graphics();
  private motes: { g: Graphics; seed: number }[] = [];
  private layout!: Layout;
  private clock = 0;

  constructor() {
    super();
    drawWindow(this.windowLit, true);
    drawWindow(this.windowNight, false);
    drawFrames(this.frames);
    drawToys(this.toys);
    this.moonlight.addChild(this.windowNight);
    this.addChild(this.back, this.windowLit, this.frames);
    for (let i = 0; i < 16; i++) {
      const g = new Graphics().circle(0, 0, 2 + (i % 3) * 1.4).fill({ color: 0xffffff, alpha: 0.75 });
      this.motes.push({ g, seed: i * 2.399 });
      this.addChild(g);
    }
  }

  place(layout: Layout): void {
    this.layout = layout;
    const { w, h, lampY, floorY } = layout;
    const { back } = this;
    back.clear().rect(-40, -40, w + 80, floorY + 40).fill(PAINT.wall);

    // Wallpaper: soft stripes with a small diamond between them.
    const step = 90;
    const first = (w / 2) % step - step;
    for (let x = first; x < w + step; x += step) {
      back.rect(x, -40, 34, floorY + 40).fill({ color: 0xffffff, alpha: 0.11 });
      for (let y = 40; y < floorY - 150; y += 104) back.poly([x + 62, y - 9, x + 69, y, x + 62, y + 9, x + 55, y]).fill({ color: 0xc9561f, alpha: 0.24 });
    }

    // Wood panelling with a rail on top and a skirting board below.
    const top = floorY - 118;
    back.rect(-40, top, w + 80, 118).fill(PAINT.panel);
    for (let x = first; x < w + step; x += step * 2) back.roundRect(x + 14, top + 26, step * 2 - 28, 66, 8).stroke({ width: 4, color: 0x8f3f18, alpha: 0.5 }).roundRect(x + 17, top + 29, step * 2 - 34, 60, 6).stroke({ width: 2, color: 0xffd08a, alpha: 0.35 });
    back.rect(-40, top - 10, w + 80, 16).fill(PAINT.wood).rect(-40, floorY - 18, w + 80, 18).fill(PAINT.woodDark);

    // Floorboards run towards the viewer.
    back.rect(-40, floorY, w + 80, h - floorY + 40).fill(PAINT.floor);
    const depth = h - floorY + 40;
    for (let i = -14; i <= 14; i++) back.moveTo(w / 2 + i * 62, floorY).lineTo(w / 2 + i * (62 + depth * 0.32), h + 40);
    back.stroke({ width: 3, color: 0x3a1717, alpha: 0.45 });
    back.rect(-40, floorY, w + 80, 26).fill({ color: 0x2b0f16, alpha: 0.28 });

    const rug = { x: w / 2, y: floorY + Math.min(depth * 0.36, 150), rx: Math.min(w * 0.46, 520), ry: Math.min(depth * 0.27, 110) };
    back.ellipse(rug.x, rug.y + 7, rug.rx, rug.ry).fill({ color: 0x1f0a14, alpha: 0.4 });
    back.ellipse(rug.x, rug.y, rug.rx, rug.ry).fill(PAINT.rug).ellipse(rug.x, rug.y, rug.rx * 0.93, rug.ry * 0.86).stroke({ width: 5, color: 0xffd98a, alpha: 0.85 });
    back.ellipse(rug.x, rug.y, rug.rx * 0.6, rug.ry * 0.52).stroke({ width: 4, color: 0xff8a5c, alpha: 0.8 });
    back.ellipse(rug.x, rug.y - rug.ry * 0.1, rug.rx * 1.05, rug.ry * 1.15).fill(PAINT.pool);

    // Wall decoration flanks the lamp and shrinks before it can touch it.
    const side = Math.min((w / 2 - 128) / 2, w * 0.2);
    const size = clamp(Math.min(side / 100, lampY / 215), 0.5, 1.15);
    for (const item of [this.windowLit, this.windowNight]) {
      item.position.set(side, lampY + 34 * size);
      item.scale.set(size);
    }
    this.frames.position.set(w - side, lampY + 34 * size);
    this.frames.scale.set(size);

    // Toys stand in front, but never tall enough to hide the rail.
    const spot = foreground(layout);
    this.toys.position.set(spot.margin, spot.y);
    this.toys.scale.set(spot.scale);
  }

  update(deltaMS: number, darkness: number): void {
    this.clock += deltaMS / 1000;
    this.moonlight.alpha = darkness;
    const { w, lampY, floorY } = this.layout;
    const reach = floorY - lampY;
    for (const { g, seed } of this.motes) {
      const t = (this.clock * 0.035 + seed) % 1;
      const spread = 70 + t * 210;
      g.position.set(w / 2 + Math.sin(seed * 5 + this.clock * 0.3) * spread, lampY + 60 + t * (reach - 80));
      g.alpha = Math.sin(t * Math.PI) * 0.8;
    }
  }
}

/** Where things on the floor stand: x margin from the edge, base line and scale. */
export function foreground({ w, h, railY, trackX }: Layout): { margin: number; y: number; scale: number } {
  const roomy = trackX > 200;
  const y = h - (roomy ? 22 : Math.max(14, (h - railY) * 0.1));
  const scale = roomy ? 1.15 : clamp((y - railY - 44) / 190, 0.42, 1.3);
  return { margin: roomy ? Math.max(trackX * 0.42, 116) : Math.min(w * 0.17, 95 * scale + 22), y, scale };
}

function drawWindow(g: Graphics, lit: boolean): void {
  if (lit) g.roundRect(-92, -118, 184, 236, 18).fill(PAINT.shadow).roundRect(-86, -116, 172, 224, 14).fill(PAINT.wood);
  g.roundRect(-70, -100, 140, 192, 8).fill(PAINT.sky);
  for (const [x, y, r] of [[-48, -78, 2.6], [-20, -58, 2], [-52, -22, 2.2], [50, 4, 2.4], [-14, 30, 2], [44, -84, 2]]) g.circle(x, y, r).fill(0xffffff);
  g.circle(22, -38, 33).fill({ color: 0xffe9b0, alpha: 0.2 }).circle(22, -38, 24).fill(PAINT.moon).circle(15, -44, 4).circle(29, -31, 5.5).fill({ color: 0xe2b766, alpha: 0.6 });
  // Rooftops across the street.
  g.poly([-70, 92, -70, 54, -50, 34, -28, 54, -28, 62, -6, 44, 18, 62, 18, 50, 44, 50, 44, 66, 70, 66, 70, 92]).fill(0x0e1236).rect(-56, 58, 8, 10).rect(28, 60, 8, 10).fill(0xffd057);
  if (lit) {
    g.rect(-5, -100, 10, 192).rect(-70, -12, 140, 10).fill(PAINT.wood).roundRect(-96, 98, 192, 22, 8).fill(PAINT.wood);
    g.moveTo(-60, -92).lineTo(-24, -92).lineTo(-62, -26).fill({ color: 0xffffff, alpha: 0.12 });
  } else g.rect(-5, -100, 10, 192).rect(-70, -12, 140, 10).fill(PALETTE.ink);
}

function drawFrames(g: Graphics): void {
  // An owl, because the best players have its eyes.
  g.roundRect(-76, -112, 152, 178, 12).fill(PAINT.shadow).roundRect(-70, -110, 140, 168, 10).fill(PAINT.brass).roundRect(-56, -96, 112, 140, 4).fill(0x1c5f63);
  g.moveTo(-38, 44).lineTo(-40, -30).quadraticCurveTo(-44, -66, -30, -62).quadraticCurveTo(0, -46, 30, -62).quadraticCurveTo(44, -66, 40, -30).lineTo(38, 44).fill(0x8c4a2f);
  g.ellipse(0, 24, 24, 24).fill(0xe9b277);
  for (const y of [12, 24, 36]) for (const x of [-12, 0, 12]) g.moveTo(x - 5, y - 4).quadraticCurveTo(x, y + 4, x + 5, y - 4);
  g.stroke({ width: 2.5, color: 0x8c4a2f });
  for (const x of [-17, 17]) g.circle(x, -22, 18).fill(0xfff3d0).circle(x, -22, 11).fill(0xffb52e).circle(x, -22, 6).fill(PALETTE.ink).circle(x + 3, -25, 2.4).fill(0xffffff);
  g.poly([-6, -12, 6, -12, 0, 2]).fill(0xf28a2c);
}

function drawToys(g: Graphics): void {
  g.ellipse(4, 0, 110, 15).fill(PAINT.shadow);
  // Alphabet blocks.
  const block = (x: number, y: number, s: number, face: number, edge: number) => g.roundRect(x, y, s, s, 7).fill(edge).roundRect(x + 5, y + 5, s - 10, s - 10, 5).fill(face);
  block(-78, -58, 58, 0xffc93f, 0xc77a17);
  block(-14, -58, 58, 0x35b7a4, 0x12675f);
  block(-48, -114, 58, 0xff6f51, 0xb32f36);
  g.star(-49, -29, 5, 16, 7).fill(0xfff6dc).circle(15, -29, 13).fill(0xfff6dc).poly([-19, -101, -5, -73, -33, -73]).fill(0xfff6dc);
  // A spinning top leaning on the blocks.
  g.moveTo(72, -4).lineTo(46, -40).quadraticCurveTo(72, -58, 98, -40).fill(PAINT.roof).moveTo(48, -42).quadraticCurveTo(72, -58, 96, -42).quadraticCurveTo(72, -34, 48, -42).fill(0xffd86b);
  g.roundRect(68, -74, 8, 24, 4).fill(PAINT.brass);
}
