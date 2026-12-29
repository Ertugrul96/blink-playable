import { Container } from 'pixi.js';
import { Button } from './endcard';
import { label } from './hud';
import type { Layout } from './stage';

/** The first screen: the name, one line that explains the game, and a button. */
export class StartCard extends Container {
  private logo = label(150);
  private hint = label(36);
  private play = new Button('Play', true, 340, 108, 50);
  private clock = 0;
  private size = 1;

  constructor() {
    super();
    this.logo.text = 'Blink';
    this.hint.text = 'Tap when the ball\nreaches the green gate';
    this.addChild(this.logo, this.hint, this.play);
    this.visible = false;
  }

  set caption(text: string) {
    this.play.text = text;
  }

  place({ w, h, tall, titleY }: Layout): void {
    this.size = tall ? Math.min(1, h / 1150) : 0.86;
    const top = tall ? titleY + 40 * this.size : titleY + 34;
    this.logo.scale.set(this.size);
    this.hint.scale.set(this.size);
    this.logo.position.set(w / 2, top);
    this.hint.position.set(w / 2, top + 138 * this.size);
    this.play.position.set(w / 2, top + 280 * this.size);
    this.play.scale.set(this.size);
  }

  /** The button breathes, so it is clear where to tap. */
  update(deltaMS: number): void {
    if (!this.visible) return;
    this.clock += deltaMS;
    this.play.scale.set(this.size * (1 + 0.035 * Math.sin(this.clock / 260)));
  }
}
