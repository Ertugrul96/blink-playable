import { Container, Graphics, Text } from 'pixi.js';
import { PALETTE } from '../config';
import type { Tweens } from '../core/tween';
import { ease } from '../core/tween';
import type { Verdict } from '../logic/judge';
import type { Layout } from './stage';

export const FONT = '"Bowlby One", "Arial Black", sans-serif';

/** Cream letters with an ink outline read on the lit wall and in the dark. */
export function label(size: number, fill: number = PALETTE.cream): Text {
  const text = new Text({ text: '', style: { fontFamily: FONT, fontSize: size, fill, padding: 14, stroke: { color: PALETTE.ink, width: size * 0.2, join: 'round' }, dropShadow: { color: PALETTE.ink, alpha: 1, angle: Math.PI / 2, distance: size * 0.07, blur: 0 }, align: 'center', lineHeight: size * 1.12, wordWrap: true, wordWrapWidth: 620 } });
  text.anchor.set(0.5);
  return text;
}

export class Hud extends Container {
  readonly sound = new Container();
  private title = label(58);
  private verdict = new Container();
  private word = label(92);
  private detail = label(38);
  private pips = new Graphics();
  private icon = new Graphics();
  private layout!: Layout;
  private titleSize = 1;
  /** Where the pop-up belongs, as a fraction of the width, so a resize can move it. */
  private spot = { x: 0.5, y: 0 };

  constructor(private readonly tweens: Tweens) {
    super();
    this.detail.y = 74;
    this.verdict.addChild(this.word, this.detail);
    this.verdict.visible = false;
    this.sound.addChild(new Graphics().rect(-44, -44, 88, 88).fill({ color: 0xffffff, alpha: 0.001 }), this.icon);
    this.sound.eventMode = 'static';
    this.sound.cursor = 'pointer';
    this.addChild(this.title, this.pips, this.sound, this.verdict);
    this.setMuted(false);
  }

  place(layout: Layout): void {
    this.layout = layout;
    this.title.position.set(layout.w / 2, layout.titleY);
    // Near-square screens have little height to spare, so the title shrinks to stay on one line.
    this.titleSize = layout.tall ? 1 : Math.min(1, layout.w / 900);
    this.title.scale.set(this.titleSize);
    this.title.style.wordWrapWidth = Math.min((layout.w * 0.9) / this.titleSize, 900);
    this.pips.position.set(44, 52);
    this.sound.position.set(layout.w - 54, 52);
    if (this.verdict.visible) this.placeVerdict();
  }

  setProgress(results: Verdict[], total: number): void {
    this.pips.clear().roundRect(-24, -25, total * 40 + 8, 50, 25).fill({ color: PALETTE.ink, alpha: 0.88 });
    for (let i = 0; i < total; i++) {
      const x = i * 40;
      const verdict = results[i];
      if (!verdict) this.pips.circle(x, 0, 9).fill({ color: PALETTE.cream, alpha: 0.28 });
      else if (verdict === 'miss') this.pips.moveTo(x - 7, -7).lineTo(x + 7, 7).moveTo(x + 7, -7).lineTo(x - 7, 7).stroke({ width: 5, color: PALETTE.ball, cap: 'round' });
      else if (verdict === 'perfect') this.pips.star(x, 0, 5, 16, 8).fill(PALETTE.room);
      else this.pips.circle(x, 0, 11).fill(0x2fd3a5);
    }
  }

  setMuted(muted: boolean): void {
    this.icon.clear().circle(0, 0, 32).fill({ color: PALETTE.ink, alpha: 0.88 }).poly([-17, -6, -8, -6, 3, -15, 3, 15, -8, 6, -17, 6]).fill(PALETTE.cream);
    if (muted) this.icon.moveTo(9, -6).lineTo(20, 6).moveTo(20, -6).lineTo(9, 6);
    else this.icon.moveTo(10, -9).quadraticCurveTo(20, 0, 10, 9);
    this.icon.stroke({ width: 5, color: PALETTE.cream, cap: 'round' });
  }

  say(text: string): void {
    this.title.text = text;
    void this.tweens.run(320, (t) => {
      this.title.scale.set((0.7 + 0.3 * t) * this.titleSize);
      this.title.alpha = Math.min(1, t * 1.5);
    }, ease.back);
  }

  async showVerdict(word: string, detail: string, x: number, y: number): Promise<void> {
    this.word.text = word;
    this.detail.text = detail;
    this.spot = { x: x / this.layout.w, y: y / this.layout.h };
    this.placeVerdict();
    this.verdict.rotation = -0.05;
    this.verdict.visible = true;
    this.title.alpha = 0;
    await this.tweens.run(260, (t) => this.verdict.scale.set(0.4 + 0.6 * t), ease.back);
    await this.tweens.wait(900);
    this.verdict.visible = false;
  }

  /** Keeps the pop-up on screen, even when the ball stops near an edge. */
  private placeVerdict(): void {
    const { w, h } = this.layout;
    const half = Math.max(this.word.width, this.detail.width) / this.word.scale.x / 2 + 16;
    this.verdict.position.set(Math.min(w - half, Math.max(half, this.spot.x * w)), this.spot.y * h);
  }
}
