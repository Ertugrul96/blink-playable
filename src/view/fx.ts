import { Container, Graphics } from 'pixi.js';
import type { Tweens } from '../core/tween';
import { ease } from '../core/tween';

interface Bit { g: Graphics; vx: number; vy: number; spin: number; life: number }

/** Particles come from a fixed pool, so nothing is allocated while the game runs. */
export class Fx extends Container {
  private pool: Bit[] = [];
  private ring = new Graphics();
  private next = 0;

  constructor(private readonly tweens: Tweens, size = 48) {
    super();
    for (let i = 0; i < size; i++) {
      const g = new Graphics().roundRect(-8, -8, 16, 16, i % 2 ? 8 : 3).fill(0xffffff);
      g.visible = false;
      this.addChild(g);
      this.pool.push({ g, vx: 0, vy: 0, spin: 0, life: 0 });
    }
    this.addChild(this.ring);
  }

  burst(x: number, y: number, colors: number[], count: number, power: number): void {
    for (let i = 0; i < count; i++) {
      const bit = this.pool[this.next++ % this.pool.length];
      const angle = -Math.PI * (0.08 + 0.84 * Math.random());
      const speed = power * (0.45 + Math.random() * 0.75);
      Object.assign(bit, { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: (Math.random() - 0.5) * 0.02, life: 1 });
      bit.g.position.set(x, y);
      bit.g.tint = colors[i % colors.length];
      bit.g.visible = true;
    }
  }

  pulse(x: number, y: number, color: number, radius: number): void {
    this.ring.position.set(x, y);
    void this.tweens.run(420, (t) => {
      this.ring.clear();
      if (t < 1) this.ring.circle(0, 0, 24 + radius * t).stroke({ width: 16 * (1 - t) + 1, color });
    }, ease.out);
  }

  update(deltaMS: number): void {
    for (const bit of this.pool) {
      if (!bit.g.visible) continue;
      bit.life -= deltaMS / 850;
      bit.vy += deltaMS * 0.0022;
      bit.g.x += bit.vx * deltaMS;
      bit.g.y += bit.vy * deltaMS;
      bit.g.rotation += bit.spin * deltaMS;
      bit.g.scale.set(Math.max(0, bit.life));
      bit.g.visible = bit.life > 0;
    }
  }
}
