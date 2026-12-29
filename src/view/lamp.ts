import { Container, Graphics } from 'pixi.js';
import { PALETTE } from '../config';
import { PAINT } from './paint';

const R = 54;
const EYE_Y = 34;

/** The host of the game: a hanging lamp whose bulb is an eye. When it blinks, the light goes out. */
export class Lamp extends Container {
  /** 1 is wide open, 0 is shut. */
  openness = 1;
  /** Lives behind the props, so it lights the wall without washing out the game. */
  readonly beam = new Graphics();
  /** The shut lid. It glows above the night. */
  readonly lid = new Graphics();

  private eye = new Graphics();
  private look = { x: 0, y: 0 };
  private clock = 0;

  constructor() {
    super();
    const shade = new Graphics()
      .rect(-4, -1200, 8, 1112).fill(0x3a1c26).rect(-1.5, -1200, 2, 1112).fill({ color: 0xffffff, alpha: 0.25 })
      .roundRect(-17, -112, 34, 40, 9).fill(PAINT.brass).rect(-17, -98, 34, 4).rect(-17, -88, 34, 4).fill({ color: 0x7a4312, alpha: 0.5 })
      .moveTo(-44, -76).lineTo(44, -76).quadraticCurveTo(60, -28, 124, 14).quadraticCurveTo(0, 34, -124, 14).quadraticCurveTo(-60, -28, -44, -76).fill(PAINT.enamel)
      .moveTo(-124, 14).quadraticCurveTo(0, 34, 124, 14).lineTo(122, 25).quadraticCurveTo(0, 46, -122, 25).fill(PAINT.brass)
      .roundRect(-46, -84, 92, 12, 6).fill(PAINT.brass);
    this.addChild(this.eye, shade);
    this.lid.moveTo(-42, 34).quadraticCurveTo(0, 66, 42, 34);
    for (const [x, y] of [[-27, 45], [0, 50], [27, 45]]) this.lid.moveTo(x, y).lineTo(x * 1.35, y + 18);
    this.lid.stroke({ width: 8, color: PALETTE.room, cap: 'round' });
  }

  /** The beam falls on the floor, `reach` units below the lamp. */
  setReach(reach: number, width: number): void {
    this.beam.clear().poly([-112, 24, 112, 24, width, reach, -width, reach]).fill(PAINT.beam);
  }

  update(deltaMS: number, target: { x: number; y: number }, darkness: number): void {
    this.clock += deltaMS;
    this.rotation = Math.sin(this.clock / 900) * 0.026;
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const far = Math.hypot(dx, dy) || 1;
    const follow = 1 - Math.exp(-deltaMS / 60);
    this.look.x += ((dx / far) * 21 - this.look.x) * follow;
    this.look.y += ((dy / far) * 14 + 10 - this.look.y) * follow;

    for (const part of [this.beam, this.lid]) {
      part.position.copyFrom(this.position);
      part.rotation = this.rotation;
    }
    this.beam.alpha = this.openness;
    this.lid.alpha = darkness;

    const { x, y } = this.look;
    this.eye.clear()
      .circle(0, EYE_Y, R + 22).fill({ color: 0xfff3c4, alpha: 0.35 * this.openness })
      .circle(0, EYE_Y, R).fill(PAINT.bulb)
      .circle(x, EYE_Y + y, 27).fill(PAINT.iris).circle(x, EYE_Y + y, 14).fill(PALETTE.ink)
      .circle(x + 9, EYE_Y + y - 10, 7).circle(x - 9, EYE_Y + y + 9, 3.5).fill(0xffffff);
    this.closeLid(this.openness);
    this.eye.circle(0, EYE_Y, R - 2).stroke({ width: 5, color: 0x9a5a1b });
  }

  /** Two eyelids that meet in the middle, cut from the bulb's own circle. */
  private closeLid(open: number): void {
    const top = -R + 6 + (1 - open) * (R + 6);
    const low = R - 5 - (1 - open) * (R - 16);
    const half = (c: number) => Math.sqrt(Math.max(0, R * R - c * c));
    const a = half(top);
    this.eye.moveTo(-a, EYE_Y + top).arc(0, EYE_Y, R, Math.atan2(top, -a), Math.atan2(top, a)).quadraticCurveTo(0, EYE_Y + top + 16, -a, EYE_Y + top).fill(0xe9853a);
    const b = half(low);
    this.eye.moveTo(b, EYE_Y + low).arc(0, EYE_Y, R, Math.atan2(low, b), Math.atan2(low, -b)).quadraticCurveTo(0, EYE_Y + low + 8, b, EYE_Y + low).fill(0xd86f2c);
  }
}
