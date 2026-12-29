import { Container, Sprite } from 'pixi.js';
import type { Tweens } from '../core/tween';
import { ease } from '../core/tween';
import { light, texture } from './art';

interface Bit { g: Sprite; vx: number; vy: number; spin: number; life: number; size: number }

/** Particles come from a fixed pool, so nothing is allocated while the game runs. */
export class Fx extends Container {
  private pool: Bit[] = [];
  private flash = light('glow', 0xffffff, 0, this);
  private ring = light('ring', 0xffffff, 0, this);
  private next = 0;

  constructor(private readonly tweens: Tweens, size = 54) {
    super();
    for (let i = 0; i < size; i++) {
      const star = i % 3 === 0;
      const g = new Sprite(texture(star ? 'star' : 'glow'));
      if (!star) g.blendMode = 'add';
      g.visible = false;
      this.addChild(g);
      this.pool.push({ g, vx: 0, vy: 0, spin: 0, life: 0, size: star ? 0.42 : 0.34 });
    }
  }

  burst(x: number, y: number, colors: number[], count: number, power: number): void {
    for (let i = 0; i < count; i++) {
      const bit = this.pool[this.next++ % this.pool.length];
      const angle = -Math.PI * (0.08 + 0.84 * Math.random());
      const speed = power * (0.45 + Math.random() * 0.75);
      Object.assign(bit, { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: (Math.random() - 0.5) * 0.012, life: 1 });
      bit.g.position.set(x, y);
      // Stars keep their gold. Sparks take the colour of the moment.
      if (bit.g.blendMode === 'add') bit.g.tint = colors[i % colors.length];
      bit.g.visible = true;
    }
  }

  pulse(x: number, y: number, color: number, radius: number): void {
    for (const part of [this.ring, this.flash]) {
      part.position.set(x, y);
      part.tint = color;
    }
    void this.tweens.run(460, (t) => {
      this.ring.scale.set((24 + radius * t) / 68);
      this.ring.alpha = 1 - t;
      this.flash.scale.set((radius * 2.2) / 128);
      this.flash.alpha = (1 - t) * 0.8;
    }, ease.out);
  }

  update(deltaMS: number): void {
    for (const bit of this.pool) {
      if (!bit.g.visible) continue;
      bit.life -= deltaMS / 900;
      bit.vy += deltaMS * 0.0022;
      bit.g.x += bit.vx * deltaMS;
      bit.g.y += bit.vy * deltaMS;
      bit.g.rotation += bit.spin * deltaMS;
      bit.g.scale.set(Math.max(0, Math.min(1, bit.life * 1.6)) * bit.size);
      bit.g.visible = bit.life > 0;
    }
  }
}
