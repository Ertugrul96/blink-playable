import { Container, Sprite, Text } from 'pixi.js';
import { PALETTE } from '../config';
import type { Tweens } from '../core/tween';
import { ease } from '../core/tween';
import type { Verdict } from '../logic/judge';
import { GOLD, sprite, texture } from './art';
import type { Layout } from './stage';

export const FONT = '"Bowlby One", "Arial Black", sans-serif';

/** Warm letters with a dark outline read on the lit wall and in the dark. */
export function label(size: number): Text {
  const text = new Text({ text: '', style: { fontFamily: FONT, fontSize: size, fill: GOLD, padding: 18, stroke: { color: 0x3a1420, width: size * 0.17, join: 'round' }, dropShadow: { color: 0x1c0810, alpha: 0.75, angle: Math.PI / 2, distance: size * 0.1, blur: size * 0.08 }, align: 'center', lineHeight: size * 1.12, wordWrap: true, wordWrapWidth: 620 } });
  text.anchor.set(0.5);
  return text;
}

/** Letters pressed into a sign or a tile. */
export function engraved(size: number, fill: number = PALETTE.cream): Text {
  const text = new Text({ text: '', style: { fontFamily: FONT, fontSize: size, fill, padding: 6, dropShadow: { color: 0x2a0c10, alpha: 0.6, angle: Math.PI / 2, distance: size * 0.06, blur: size * 0.05 } } });
  text.anchor.set(0.5);
  return text;
}

/** A round button that presses in. `onPress` never reaches the game below it. */
export class IconButton extends Container {
  readonly face: Sprite;

  constructor(name: 'icon_sound' | 'icon_map' | 'icon_close', onPress: () => void) {
    super();
    const shade = sprite('shadow', this);
    shade.tint = 0x1c0810;
    shade.y = 10;
    shade.scale.set(0.82);
    this.face = sprite(name, this);
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.hitArea = { contains: (x, y) => Math.hypot(x, y) < 50 };
    this.on('pointerdown', (event) => {
      event.stopPropagation();
      this.face.scale.set(0.88);
      onPress();
    });
    const release = () => this.face.scale.set(1);
    this.on('pointerup', release).on('pointerupoutside', release).on('pointerleave', release);
  }
}

export class Hud extends Container {
  private title = label(58);
  private digit = label(190);
  private digitShown = 0;
  private verdict = new Container();
  private word = label(96);
  private detail = label(38);
  private sign = new Container();
  private level = engraved(30);
  private pips = new Container();
  private sound: IconButton;
  private map: IconButton;
  private layout!: Layout;
  private titleSize = 1;
  private nudged = '';
  /** Where the pop-up belongs, as a fraction of the screen, so a resize can move it. */
  private spot = { x: 0.5, y: 0 };

  constructor(private readonly tweens: Tweens, on: { sound: () => void; map: () => void }) {
    super();
    this.detail.y = 76;
    this.verdict.addChild(this.word, this.detail);
    this.verdict.visible = false;
    this.sound = new IconButton('icon_sound', on.sound);
    this.map = new IconButton('icon_map', on.map);
    this.map.visible = false;
    const shade = sprite('shadow', this.sign);
    shade.tint = 0x1c0810;
    shade.scale.set(2.1, 0.8);
    shade.y = 12;
    sprite('sign', this.sign);
    this.sign.addChild(this.level, this.pips);
    this.digit.visible = false;
    this.addChild(this.title, this.digit, this.sign, this.map, this.sound, this.verdict);
  }

  place(layout: Layout): void {
    this.layout = layout;
    this.title.position.set(layout.w / 2, layout.titleY);
    // Near-square screens have little height to spare, so the title shrinks to stay on one line.
    this.titleSize = layout.tall ? 1 : Math.min(1, layout.w / 900);
    this.title.scale.set(this.titleSize);
    this.title.style.wordWrapWidth = Math.min((layout.w * 0.9) / this.titleSize, 900);
    this.sign.position.set(141, 60);
    this.sound.position.set(layout.w - 68, 60);
    this.map.position.set(layout.w - 168, 60);
    if (this.verdict.visible) this.placeVerdict();
  }

  /** The full game shows a level number on the sign. */
  showLevel(level: number): void {
    this.level.text = `Level ${level + 1}`;
    this.map.visible = true;
  }

  /** The ad cut shows one marker per round instead. */
  setProgress(results: Verdict[], total: number): void {
    this.pips.removeChildren().forEach((pip) => pip.destroy());
    for (let i = 0; i < total; i++) {
      const pip = sprite(results[i] ? ({ perfect: 'star', good: 'pip_good', miss: 'pip_miss' } as const)[results[i]] : 'pip_empty', this.pips);
      pip.x = (i - (total - 1) / 2) * 38;
      if (results[i] === 'perfect') pip.scale.set(0.5);
    }
  }

  setMuted(muted: boolean): void {
    this.sound.face.texture = texture(muted ? 'icon_mute' : 'icon_sound');
  }

  say(text: string): void {
    this.title.text = text;
    void this.tweens.run(320, (t) => {
      this.title.scale.set((0.7 + 0.3 * t) * this.titleSize);
      this.title.alpha = Math.min(1, t * 1.5);
    }, ease.back);
  }

  /** Shows a big number at a place on the screen. 0 takes it away. */
  count(digit: number, x = 0, y = 0): void {
    this.digit.visible = digit > 0;
    this.digit.position.set(x, y);
    if (digit === this.digitShown) return;
    this.digitShown = digit;
    if (!digit) return;
    this.digit.text = String(digit);
    void this.tweens.run(300, (t) => this.digit.scale.set(0.5 + 0.5 * t), ease.back);
  }

  /** Replaces the title for a moment and shakes it. */
  nudge(text: string): void {
    const before = this.title.text === text ? this.nudged : this.title.text;
    this.nudged = before;
    this.title.text = text;
    void this.tweens.run(420, (t) => {
      this.title.x = this.layout.w / 2 + Math.sin(t * 22) * 14 * (1 - t);
      if (t === 1 && this.title.text === text) this.title.text = before;
    }, ease.linear);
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
    await this.tweens.wait(850);
    this.verdict.visible = false;
  }

  clear(): void {
    this.count(0);
    this.verdict.visible = false;
    this.title.text = '';
  }

  /** Keeps the pop-up on screen, even when the ball stops near an edge. */
  private placeVerdict(): void {
    const { w, h } = this.layout;
    const half = Math.max(this.word.width, this.detail.width) / 2 + 16;
    this.verdict.position.set(Math.min(w - half, Math.max(half, this.spot.x * w)), this.spot.y * h);
  }
}
