import { Container, Graphics } from 'pixi.js';
import { PAINT } from './paint';
import { foreground } from './room';
import type { Layout } from './stage';

/**
 * A cat sees in the dark. Its eyes stay visible after the lamp blinks and they keep
 * following the ball, which is a hint for anyone who notices.
 */
export class Cat extends Container {
  readonly eyes = new Graphics();
  private tail = new Graphics();
  private clock = 0;
  private look = { x: 0, y: 0 };

  constructor() {
    super();
    const body = new Graphics()
      .ellipse(0, 0, 84, 14).fill(PAINT.shadow)
      .moveTo(-50, 0).quadraticCurveTo(-64, -66, -30, -98).lineTo(30, -98).quadraticCurveTo(64, -66, 50, 0).fill(PAINT.cat)
      .ellipse(0, -36, 22, 32).fill({ color: 0xffffff, alpha: 0.08 })
      .ellipse(-22, -6, 21, 11).ellipse(22, -6, 21, 11).fill(0x2a1e36);
    const head = new Graphics()
      .poly([-46, -118, -42, -172, -10, -146]).poly([46, -118, 42, -172, 10, -146]).fill(0x352743)
      .poly([-38, -130, -36, -158, -19, -144]).poly([38, -130, 36, -158, 19, -144]).fill(0xd96f78)
      .ellipse(0, -112, 49, 41).fill(PAINT.cat)
      .poly([-6, -102, 6, -102, 0, -95]).fill(0xef8a8a)
      .moveTo(0, -95).quadraticCurveTo(-7, -86, -14, -92).moveTo(0, -95).quadraticCurveTo(7, -86, 14, -92).stroke({ width: 3, color: 0x120b18, cap: 'round' });
    for (const s of [-1, 1]) for (const y of [-101, -94]) head.moveTo(s * 24, y).lineTo(s * 62, y - 5 + (y + 101)).stroke({ width: 2, color: 0xffffff, alpha: 0.4 });
    head.roundRect(-27, -80, 54, 10, 5).fill(PAINT.roof).circle(0, -69, 8).fill(PAINT.brass);
    this.addChild(this.tail, body, head);
  }

  place(layout: Layout): void {
    const { margin, y, scale } = foreground(layout);
    for (const part of [this, this.eyes]) {
      part.position.set(layout.w - margin, y);
      part.scale.set(scale);
    }
  }

  update(deltaMS: number, target: { x: number; y: number }): void {
    this.clock += deltaMS;
    const swing = Math.sin(this.clock / 520) * 15;
    this.tail.clear().moveTo(-38, -10).quadraticCurveTo(-88, -4, -80 + swing * 0.3, -46).quadraticCurveTo(-74 + swing, -76, -92 + swing, -88).stroke({ width: 17, color: 0x2a1e36, cap: 'round' });

    const dx = target.x - this.x;
    const dy = target.y - (this.y - 118 * this.scale.y);
    const follow = 1 - Math.exp(-deltaMS / 70);
    this.look.x += (Math.max(-1, Math.min(1, dx / 520)) * 8 + 3 - this.look.x) * follow;
    this.look.y += (Math.max(-1, Math.min(1, dy / 420)) * 5 - this.look.y) * follow;
    const shut = this.clock % 4300 < 130 ? 0.1 : 1;
    this.eyes.clear();
    for (const x of [-19, 19]) {
      this.eyes.ellipse(x, -118, 14, 13 * shut).fill(0xd8f24b);
      if (shut === 1) this.eyes.ellipse(x + this.look.x, -118 + this.look.y, 4.5, 9).fill(0x120b18).circle(x + this.look.x + 3, -122 + this.look.y, 2).fill(0xffffff);
    }
  }
}
