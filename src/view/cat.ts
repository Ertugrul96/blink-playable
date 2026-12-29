import { Container, Graphics } from 'pixi.js';
import { Spring } from '../core/spring';
import { light, sprite } from './art';
import { foreground } from './room';
import type { Layout } from './stage';

const EYE = { x: 19, y: -109 };

/**
 * A cat sees in the dark. Its eyes stay visible after the lamp blinks and they keep
 * following the ball, which is a hint for anyone who notices.
 */
export class Cat extends Container {
  readonly eyes = new Container();
  private tail = sprite('tail', this);
  private pairs: { open: Container; pupil: Graphics }[] = [];
  private glow = light('glow', 0xc8ff4a, 0, this.eyes);
  /** Hops for joy, ducks at a miss. */
  readonly mood = new Spring(260, 9);
  private base = 1;
  private clock = 0;
  private look = { x: 0, y: 0 };

  constructor() {
    super();
    this.tail.position.set(-22, 0);
    sprite('cat', this);
    this.glow.position.set(0, EYE.y);
    this.glow.scale.set(1.5, 0.8);
    for (const side of [-1, 1]) {
      const open = new Container();
      open.position.set(side * EYE.x, EYE.y);
      sprite('cateye', open).scale.set(0.92);
      const pupil = new Graphics().ellipse(0, 0, 4.4, 9).fill(0x120b18).circle(2.6, -4, 2.2).fill(0xffffff);
      open.addChild(pupil);
      this.eyes.addChild(open);
      this.pairs.push({ open, pupil });
    }
  }

  place(layout: Layout): void {
    const { margin, y, scale } = foreground(layout);
    for (const part of [this, this.eyes]) {
      part.position.set(layout.w - margin, y);
      part.scale.set(scale);
    }
    this.base = scale;
  }

  update(deltaMS: number, target: { x: number; y: number }, darkness: number): void {
    this.clock += deltaMS;
    const mood = Math.max(-0.3, Math.min(0.3, this.mood.update(deltaMS / 1000)));
    for (const part of [this, this.eyes]) part.scale.set(this.base * (1 - mood * 0.6), this.base * (1 + mood));
    this.tail.rotation = Math.sin(this.clock / 620) * 0.1;
    const dx = target.x - this.x;
    const dy = target.y - (this.y + EYE.y * this.scale.y);
    const follow = 1 - Math.exp(-deltaMS / 70);
    this.look.x += (Math.max(-1, Math.min(1, dx / 520)) * 6 + 2 - this.look.x) * follow;
    this.look.y += (Math.max(-1, Math.min(1, dy / 420)) * 4 - this.look.y) * follow;
    const shut = this.clock % 4300 < 130;
    this.glow.alpha = darkness * 0.35;
    for (const { open, pupil } of this.pairs) {
      open.scale.y = shut ? 0.12 : 1;
      pupil.position.set(this.look.x, this.look.y);
    }
  }
}
