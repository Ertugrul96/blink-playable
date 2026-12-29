import { Container, Graphics } from 'pixi.js';
import { Spring } from '../core/spring';
import { light, sprite, texture, type ArtName } from './art';

const EYE_Y = 44;
const LIDS = 6;

/** The host of the game: a hanging lamp whose bulb is an eye. When it blinks, the light goes out. */
export class Lamp extends Container {
  /** 1 is wide open, 0 is shut. */
  openness = 1;
  /** Lives behind the props, so it lights the wall without washing out the game. */
  readonly beam = new Container();
  /** The shut lid. It glows above the night. */
  readonly lid = new Graphics();

  /** The lamp hangs on a cable, so hits make it swing. */
  readonly swing = new Spring(38, 2.2);
  private cone = light('beam', 0xffc878, 0.34, this.beam);
  private halo = light('glow', 0xffb860, 0.55, this.beam);
  private bulb = new Container();
  private iris = sprite('iris');
  private lids = sprite('lid0');
  private bloom = light('glow', 0xffe0a0, 0.22);
  private look = { x: 0, y: 0 };
  private clock = 0;

  constructor() {
    super();
    const cable = new Graphics().rect(-3.5, -1300, 7, 1160).fill(0x1c1016).rect(-1.5, -1300, 1.5, 1160).fill({ color: 0xffd9a0, alpha: 0.35 });
    const shade = sprite('lamp');
    shade.y = -6;
    this.halo.y = EYE_Y;
    this.halo.scale.set(5.2);
    this.bulb.position.set(0, EYE_Y);
    this.bulb.scale.set(0.98);
    sprite('eyeball', this.bulb);
    this.bulb.addChild(this.iris, this.lids);
    this.bloom.y = EYE_Y + 14;
    this.bloom.scale.set(1.5);
    this.addChild(cable, this.bulb, shade, this.bloom);

    const y = EYE_Y + 6;
    for (const [width, alpha] of [[20, 0.16], [12, 0.25], [6, 1]]) {
      this.lid.moveTo(-42, y).quadraticCurveTo(0, y + 30, 42, y);
      for (const [x, dy] of [[-27, 11], [0, 16], [27, 11]]) this.lid.moveTo(x, y + dy).lineTo(x * 1.35, y + dy + 17);
      this.lid.stroke({ width, color: 0xffc65a, alpha, cap: 'round' });
    }
  }

  /** The beam falls on the floor, `reach` units below the lamp. */
  setReach(reach: number, width: number): void {
    this.cone.position.set(0, 6);
    this.cone.width = width * 2;
    this.cone.height = reach;
  }

  update(deltaMS: number, target: { x: number; y: number }, darkness: number): void {
    this.clock += deltaMS;
    this.rotation = Math.sin(this.clock / 900) * 0.026 + this.swing.update(deltaMS / 1000);
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const far = Math.hypot(dx, dy) || 1;
    const follow = 1 - Math.exp(-deltaMS / 60);
    this.look.x += ((dx / far) * 22 - this.look.x) * follow;
    this.look.y += ((dy / far) * 12 + 5 - this.look.y) * follow;

    for (const part of [this.beam, this.lid]) {
      part.position.copyFrom(this.position);
      part.rotation = this.rotation;
    }
    this.beam.alpha = this.openness;
    this.bloom.alpha = 0.22 * this.openness;
    this.lid.alpha = darkness;

    // The iris flattens towards the rim, which sells the round eyeball.
    this.iris.position.set(this.look.x, this.look.y);
    this.iris.scale.set(1 - (this.look.x / 60) ** 2, 1 - (this.look.y / 60) ** 2);
    const now = this.clock % 5200 < 150 ? 0.35 : this.openness;
    this.lids.texture = texture(`lid${Math.round((1 - now) * (LIDS - 1))}` as ArtName);
  }
}
