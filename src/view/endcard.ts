import { Container, Graphics, Text } from 'pixi.js';
import { PALETTE } from '../config';
import { FONT, label } from './hud';
import { PAINT } from './paint';
import type { Layout } from './stage';

export class Button extends Container {
  constructor(text: string, solid: boolean, readonly boxWidth: number, readonly boxHeight = 104) {
    super();
    const x = -boxWidth / 2;
    const y = -boxHeight / 2;
    const r = boxHeight / 2;
    const box = new Graphics()
      .roundRect(x - 7, y - 7, boxWidth + 14, boxHeight + 24, r + 9).fill(PALETTE.ink)
      .roundRect(x, y, boxWidth, boxHeight + 9, r).fill(solid ? 0x8d1f35 : 0xb98f4a)
      .roundRect(x, y, boxWidth, boxHeight, r).fill(solid ? PAINT.roof : PALETTE.cream)
      .roundRect(x + 26, y + 10, boxWidth - 52, 12, 6).fill({ color: 0xffffff, alpha: 0.4 });
    const caption = new Text({ text, style: { fontFamily: FONT, fontSize: 36, fill: solid ? PALETTE.cream : PALETTE.ink } });
    caption.anchor.set(0.5);
    this.addChild(box, caption);
    this.eventMode = 'static';
    this.cursor = 'pointer';
  }
}

export class EndCard extends Container {
  readonly again = new Button('Play again', false, 330);
  readonly cta = new Button('See the code', true, 380);
  private rank = label(84);
  private detail = label(38);

  constructor() {
    super();
    this.addChild(this.rank, this.detail, this.again, this.cta);
    this.visible = false;
  }

  fill(rank: string, detail: string): void {
    this.rank.text = rank;
    this.detail.text = detail;
  }

  place({ w, h, tall }: Layout): void {
    // One size factor for the whole card, so it never outgrows short or square screens.
    const size = tall ? Math.min(1, h / 1240) : Math.min(1, w / 940);
    for (const part of [this.rank, this.detail, this.cta, this.again]) part.scale.set(size);
    this.rank.style.wordWrapWidth = Math.min((w * 0.9) / size, 1100);
    const y = tall ? h * 0.42 : 318;
    this.rank.position.set(w / 2, y);
    this.detail.position.set(w / 2, y + (tall ? 172 : 112) * size);
    if (tall) {
      this.cta.position.set(w / 2, y + 330 * size);
      this.again.position.set(w / 2, y + 476 * size);
    } else {
      this.cta.position.set(w / 2 + 180 * size, y + 254 * size);
      this.again.position.set(w / 2 - 200 * size, y + 254 * size);
    }
  }
}
