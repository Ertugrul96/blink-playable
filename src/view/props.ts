import { Container, Graphics } from 'pixi.js';
import { PALETTE, type SlideRoundConfig } from '../config';
import { PAINT } from './paint';

export const BALL_RADIUS = 37;

/** A glass marble. The light stays on top while the swirl inside it rolls. */
export class Ball extends Container {
  private swirl = new Graphics();
  readonly shadow = new Graphics().ellipse(0, 0, 40, 9).fill(PAINT.shadow);

  constructor() {
    super();
    const r = BALL_RADIUS;
    const glass = new Graphics().circle(0, 0, r).fill(PAINT.ball);
    this.swirl
      .moveTo(-r * 0.72, -r * 0.1).quadraticCurveTo(-r * 0.1, -r * 0.75, r * 0.6, -r * 0.3).quadraticCurveTo(0, -r * 0.4, -r * 0.72, -r * 0.1).fill({ color: 0xffd166, alpha: 0.95 })
      .moveTo(r * 0.72, r * 0.1).quadraticCurveTo(r * 0.1, r * 0.75, -r * 0.6, r * 0.3).quadraticCurveTo(0, r * 0.4, r * 0.72, r * 0.1).fill({ color: 0xfff1d0, alpha: 0.9 });
    const gloss = new Graphics()
      .circle(0, 0, r - 2).stroke({ width: 4, color: 0x5a0c22, alpha: 0.85 })
      .arc(0, 0, r - 8, 0.5, 2.1).stroke({ width: 4, color: 0xffb38f, alpha: 0.55, cap: 'round' })
      .ellipse(-11, -19, 12, 7).fill({ color: 0xffffff, alpha: 0.9 }).circle(6, -25, 3).fill({ color: 0xffffff, alpha: 0.8 });
    this.addChild(glass, this.swirl, gloss);
  }

  /** Rolls without slipping: the angle comes straight from the distance covered. */
  roll(distance: number): void {
    this.swirl.rotation = distance / BALL_RADIUS;
  }
}

/** Rail, target gate, toy-house tunnel and speed pad of a slide round. */
export class Track extends Container {
  private g = new Graphics();
  readonly cover = new Graphics();

  constructor() {
    super();
    this.addChild(this.g);
  }

  /** `gate` is the real hit window at the ball's speed, so what you see is what is judged. */
  draw(round: SlideRoundConfig, width: number, gate: number, legs: number): void {
    const { g, cover } = this;
    const x = round.target * width;
    const left = x - gate / 2;
    g.clear().ellipse(width / 2, legs + 4, width * 0.56, 20).fill(PAINT.shadow);
    for (const at of [0.07, 0.93]) {
      const px = at * width;
      g.moveTo(px - 15, 20).lineTo(px + 15, 20).lineTo(px + 9, legs).lineTo(px - 9, legs).fill(PAINT.leg).roundRect(px - 13, legs - 12, 26, 14, 5).fill(PAINT.brass);
    }
    g.roundRect(0.07 * width, legs * 0.62, width * 0.86, 10, 5).fill(PAINT.woodDark);
    // Plank: lit edge, face, underside and a few grain lines.
    g.roundRect(-34, 0, width + 68, 34, 12).fill(PAINT.woodDark).roundRect(-34, 0, width + 68, 25, 11).fill(PAINT.wood);
    for (let i = 0; i < 7; i++) g.moveTo((i / 7) * width + 14, 11 + (i % 3) * 4).lineTo((i / 7) * width + 40 + (i % 4) * 14, 11 + (i % 3) * 4);
    g.stroke({ width: 2, color: 0x8a4a28, alpha: 0.5, cap: 'round' });
    for (const px of [-20, width + 20]) g.circle(px, 13, 6).fill(PAINT.brass);

    if (round.boostAt !== undefined) {
      const pad = round.boostAt * width;
      g.roundRect(pad - 68, -9, 136, 38, 12).fill(0x7d1a30).roundRect(pad - 65, -9, 130, 32, 11).fill(PAINT.roof);
      for (const dx of [-36, 0, 36]) g.moveTo(pad + dx - 9, -2).lineTo(pad + dx + 7, 7).lineTo(pad + dx - 9, 16);
      g.stroke({ width: 8, color: PALETTE.cream, cap: 'round', join: 'round' });
    }

    // The gate: a pane of green glass between two brass posts.
    g.roundRect(left, -128, gate, 128, 8).fill({ fill: PAINT.strip, alpha: 0.86 });
    g.poly([left + gate * 0.16, 0, left + gate * 0.5, -124, left + gate * 0.72, -124, left + gate * 0.38, 0]).fill({ color: 0xffffff, alpha: 0.2 });
    g.rect(x - 3, -124, 6, 124).fill({ color: PALETTE.cream, alpha: 0.95 });
    for (const px of [left, left + gate]) g.roundRect(px - 5, -138, 10, 142, 5).fill(PAINT.brass).circle(px, -140, 8).fill(PAINT.brass);

    cover.clear();
    if (!round.tunnel) return;
    const from = round.tunnel.from * width;
    const span = (round.tunnel.to - round.tunnel.from) * width;
    const to = from + span;
    cover.roundRect(from, -128, span, 146, 8).fill(PAINT.house);
    for (let row = 0; row < 4; row++) for (let bx = from + 10 + (row % 2) * 24; bx < to - 34; bx += 62) cover.roundRect(bx, -50 + row * 17, 30, 9, 3).fill({ color: 0xffffff, alpha: 0.07 });
    for (const [px, dir] of [[from, 1], [to, -1]]) cover.moveTo(px, 18).lineTo(px, -92).quadraticCurveTo(px + dir * 34, -84, px + dir * 34, -30).lineTo(px + dir * 34, 18).fill(0x160b22);
    const windows = Math.max(1, Math.floor((span - 120) / 78));
    for (let i = 0; i < windows; i++) {
      const wx = from + 60 + ((span - 120) * (i + 0.5)) / windows;
      cover.roundRect(wx - 16, -106, 32, 40, 14).fill(0x2a1440).roundRect(wx - 11, -101, 22, 31, 10).fill(0xffd25a).rect(wx - 1.5, -101, 3, 31).fill(0x2a1440);
    }
    cover.poly([from - 24, -124, from + 26, -184, to - 26, -184, to + 24, -124]).fill(PAINT.roof);
    for (let row = 0; row < 3; row++) {
      const y = -170 + row * 18;
      const inset = 20 - row * 15;
      for (let tx = from + inset + 8; tx < to - inset - 20; tx += 26) cover.moveTo(tx, y).quadraticCurveTo(tx + 13, y + 13, tx + 26, y);
    }
    cover.stroke({ width: 3, color: 0x7d1a30, alpha: 0.6 }).roundRect(from - 28, -130, span + 56, 12, 6).fill(PAINT.brass);
    // The gate shows through the roof as a green ribbon and a flag.
    cover.poly([left, -118, left, -184, left + gate, -184, left + gate, -118]).fill(PAINT.strip).rect(x - 3, -184, 6, 66).fill(PALETTE.cream);
    cover.roundRect(x - 3.5, -262, 7, 80, 3).fill(PAINT.brass).moveTo(x + 3, -258).quadraticCurveTo(x + 26, -268, x + 52, -250).lineTo(x + 40, -236).lineTo(x + 52, -222).quadraticCurveTo(x + 26, -238, x + 3, -224).fill(PAINT.strip);
  }
}

/** The felt box the ball bounces around in during the "where was it" round. */
export class Arena extends Container {
  private g = new Graphics();
  constructor() {
    super();
    this.addChild(this.g);
  }
  draw(w: number, h: number): void {
    const pad = BALL_RADIUS + 2;
    const rim = 26;
    const x = -pad;
    const y = -pad;
    const bw = w + pad * 2;
    const bh = h + pad * 2;
    const { g } = this;
    g.clear().roundRect(x - rim - 6, y - rim + 12, bw + rim * 2 + 12, bh + rim * 2 + 6, 34).fill({ color: 0x2b0f16, alpha: 0.35 });
    g.roundRect(x - rim, y - rim, bw + rim * 2, bh + rim * 2 + 10, 30).fill(PAINT.woodDark).roundRect(x - rim, y - rim, bw + rim * 2, bh + rim * 2, 30).fill(PAINT.wood);
    g.roundRect(x - 5, y - 5, bw + 10, bh + 10, 16).fill(0x5d2c20).roundRect(x, y, bw, bh, 12).fill(PAINT.felt).rect(x, y, bw, 12).fill({ color: 0x03211f, alpha: 0.35 });
    for (let i = 1; i < 4; i++) g.circle(x + (bw * i) / 4, y - rim / 2 - 2, 4).circle(x + (bw * i) / 4, y + bh + rim / 2 + 2, 4).fill(PALETTE.cream);
    for (const cx of [x - rim / 2, x + bw + rim / 2]) for (const cy of [y - rim / 2, y + bh + rim / 2]) g.circle(cx, cy, 10).fill(PAINT.brass).rect(cx - 6, cy - 1.5, 12, 3).fill({ color: 0x6d3f10, alpha: 0.7 });
  }
}
