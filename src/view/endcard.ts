import { Container, Text } from 'pixi.js';
import { PALETTE } from '../config';
import { sliced, sprite } from './art';
import { FONT, label } from './hud';
import type { Layout } from './stage';

export class Button extends Container {
  private caption: Text;

  constructor(text: string, solid: boolean, readonly boxWidth: number, readonly boxHeight = 108, fontSize = 36) {
    super();
    const shade = sprite('shadow', this);
    shade.tint = 0x1c0810;
    shade.width = boxWidth * 1.25;
    shade.height = boxHeight * 1.5;
    shade.y = 16;
    // The render has 10 units of air on each side and 16 above and below.
    const box = sliced(solid ? 'btn_red' : 'btn_cream', 60, 60);
    box.width = boxWidth + 20;
    box.position.set(-boxWidth / 2 - 10, -70);
    this.caption = new Text({ text, style: { fontFamily: FONT, fontSize, fill: solid ? PALETTE.cream : 0x5a2418, padding: 6, dropShadow: { color: solid ? 0x6d0f14 : 0xffffff, alpha: 0.7, angle: Math.PI / 2, distance: 2.5, blur: 1 } } });
    this.caption.anchor.set(0.5);
    this.caption.y = -3;
    this.addChild(box, this.caption);
    this.eventMode = 'static';
    this.cursor = 'pointer';
  }

  set text(value: string) {
    this.caption.text = value;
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

  fill(headline: string, detail: string, next: string): void {
    this.rank.text = headline;
    this.detail.text = detail;
    this.again.text = next;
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
      this.again.position.set(w / 2, y + 470 * size);
    } else {
      this.cta.position.set(w / 2 + 180 * size, y + 254 * size);
      this.again.position.set(w / 2 - 200 * size, y + 254 * size);
    }
  }
}
