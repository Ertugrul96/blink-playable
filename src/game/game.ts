import type { FederatedPointerEvent } from 'pixi.js';
import { networkExit } from '../ad/sdk';
import { CTA_URL, JUDGE, PALETTE, ROUNDS, type SlideRoundConfig, type SpotRoundConfig } from '../config';
import { Sfx } from '../core/sfx';
import { ease, Tweens } from '../core/tween';
import { judge, rank, scoreRound, type Verdict } from '../logic/judge';
import { bounce, positionAt, timeAt } from '../logic/motion';
import { Cat } from '../view/cat';
import { EndCard } from '../view/endcard';
import { Fx } from '../view/fx';
import { Hud } from '../view/hud';
import { Lamp } from '../view/lamp';
import { Arena, Ball, BALL_RADIUS, Track } from '../view/props';
import { foreground, Room } from '../view/room';
import type { Stage } from '../view/stage';

interface Tap { x: number; y: number; stamp: number }
interface Attempt { verdict: Verdict; detail: string }

export interface GameOptions {
  /** Plays itself. Used to record the preview and as an attract mode. */
  autoplay: boolean;
  /** Set for people who prefer reduced motion: no shake and no flicker. */
  calm: boolean;
  link: HTMLAnchorElement;
}

export class Game {
  private tweens: Tweens;
  private sfx = new Sfx();
  private room = new Room();
  private cat = new Cat();
  private lamp = new Lamp();
  private ball = new Ball();
  private track = new Track();
  private arena = new Arena();
  private hud: Hud;
  private fx: Fx;
  private end = new EndCard();

  private onTap?: (tap: Tap) => void;
  /** Draws the current round. Kept as a function so a resize can redraw it at any moment. */
  private redraw: () => void = () => {};
  /** Puts the ball at its place on the track, in the units of the current layout. */
  private seat: () => void = () => {};
  /** Animated distances from that place. Tweens change these, never the position itself. */
  private drift = { x: 0, y: 0, cover: 0 };
  private arenaBox = { x: 0, y: 0, w: 0, h: 0 };

  constructor(private readonly stage: Stage, private readonly options: GameOptions) {
    const { app, world, overlay } = stage;
    this.tweens = new Tweens(app.ticker);
    this.hud = new Hud(this.tweens);
    this.fx = new Fx(this.tweens);

    world.addChild(this.room, this.lamp.beam, this.track, this.arena, this.ball.shadow, this.ball, this.track.cover, this.lamp, this.room.toys, this.cat);
    overlay.addChild(this.room.moonlight, this.lamp.lid, this.cat.eyes, this.fx, this.hud, this.end);
    this.hide();

    app.stage.eventMode = 'static';
    app.stage.hitArea = { contains: () => true };
    app.stage.on('pointerdown', (event: FederatedPointerEvent) => this.tap(event));
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Space' || event.repeat || event.target instanceof HTMLAnchorElement) return;
      event.preventDefault();
      this.sfx.unlock();
      this.onTap?.({ x: this.ball.x, y: this.ball.y, stamp: event.timeStamp });
    });

    this.hud.sound.on('pointerdown', (event: FederatedPointerEvent) => {
      event.stopPropagation();
      this.sfx.unlock();
      this.sfx.muted = !this.sfx.muted;
      this.hud.setMuted(this.sfx.muted);
    });

    options.link.href = CTA_URL;
    options.link.addEventListener('click', (event) => { if (networkExit(CTA_URL)) event.preventDefault(); });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) app.ticker.stop();
      else app.ticker.start();
      this.sfx.suspend(document.hidden);
    });

    stage.onResize(() => this.place());
    app.ticker.add(({ deltaMS }) => {
      const target = this.ball.visible ? this.ball : { x: this.lamp.x, y: this.lamp.y + 400 };
      this.room.update(deltaMS, stage.darkness);
      this.lamp.update(deltaMS, target, stage.darkness);
      this.cat.update(deltaMS, target);
      this.fx.update(deltaMS);
    });
    this.place();
  }

  async run(): Promise<never> {
    await this.intro();
    for (;;) {
      const results: { verdict: Verdict; score: number }[] = [];
      for (const round of ROUNDS) {
        this.hud.setProgress(results.map((r) => r.verdict), ROUNDS.length);
        results.push(await this.playRound(round));
      }
      this.hud.setProgress(results.map((r) => r.verdict), ROUNDS.length);
      await this.finish(results);
    }
  }

  // ---------------------------------------------------------------- flow

  private async intro(): Promise<void> {
    this.hud.setProgress([], ROUNDS.length);
    this.hud.say('Keep your eye on the ball');
    await this.tweens.wait(500);
    await this.blink(180);
    let waiting = true;
    void (async () => {
      while (waiting) {
        this.fx.pulse(this.stage.layout.w / 2, this.stage.layout.railY - 60, PALETTE.cream, 90);
        await this.tweens.wait(900);
      }
    })();
    this.hud.say('Tap to start');
    if (this.options.autoplay) await this.tweens.wait(900);
    else await this.nextTap();
    waiting = false;
  }

  private async playRound(round: SlideRoundConfig | SpotRoundConfig): Promise<{ verdict: Verdict; score: number }> {
    for (let misses = 0; ; misses++) {
      this.hud.say(misses ? 'Again. You can do this' : round.title);
      const { verdict, detail } = round.kind === 'slide' ? await this.slide(round, misses) : await this.spot(round, misses);
      await this.celebrate(verdict, detail);
      this.hide();
      if (verdict !== 'miss' || misses === JUDGE.maxMisses - 1) return { verdict, score: scoreRound(verdict, misses) };
    }
  }

  private async finish(results: { verdict: Verdict; score: number }[]): Promise<void> {
    const average = results.reduce((sum, r) => sum + r.score, 0) / results.length;
    const perfects = results.filter((r) => r.verdict === 'perfect').length;
    this.end.fill(rank(average), `${Math.round(average)} out of 100\n${perfects} perfect ${perfects === 1 ? 'tap' : 'taps'}`);
    this.hud.say('');
    this.end.visible = true;
    this.place();
    this.sfx.perfect();
    this.fx.burst(this.stage.layout.w / 2, this.stage.layout.h * 0.4, [PALETTE.ball, PALETTE.strip, PALETTE.cream], 40, 1.1);
    await this.tweens.run(380, (t) => { this.end.alpha = t; });
    this.options.link.style.display = 'block';
    if (this.options.autoplay) await this.tweens.wait(3500);
    else await new Promise<void>((resolve) => this.end.again.once('pointertap', () => resolve()));
    this.options.link.style.display = 'none';
    this.end.visible = false;
  }

  // ---------------------------------------------------------------- rounds

  private async slide(round: SlideRoundConfig, misses: number): Promise<Attempt> {
    const hitAt = timeAt(round.segments, round.target) * 1000;
    const speed = round.segments.find((s) => s.to >= round.target)!.speed;
    const assist = 1 + misses * JUDGE.assistPerMiss;
    let position = 0;

    this.redraw = () => {
      const { trackX, trackW, railY, floorY, tall } = this.stage.layout;
      this.track.position.set(trackX, railY);
      this.track.draw(round, trackW, (2 * JUDGE.slideMs.good * assist * speed * trackW) / 1000, floorY - railY + 14);
      // A flatter house in landscape keeps its flag clear of the title.
      this.track.cover.scale.y = tall ? 1 : 0.86;
      this.seat();
    };
    this.seat = () => this.moveOnRail(position);
    this.track.visible = this.track.cover.visible = this.ball.visible = this.ball.shadow.visible = true;
    this.redraw();
    await this.dropIn();
    await this.tweens.wait(350);
    this.sfx.launch();

    let boosted = false;
    const stoppedAt = await this.race((ms) => {
      position = positionAt(round.segments, ms / 1000);
      this.seat();
      if (round.boostAt !== undefined && !boosted && position >= round.boostAt) {
        boosted = true;
        this.sfx.boost();
        this.fx.burst(this.ball.x, this.ball.y + 20, [PALETTE.ball, PALETTE.cream], 8, 0.5);
      }
      return position >= 1;
    }, round.blinkAt, hitAt);

    if (stoppedAt === null) {
      await this.fallOff();
      await this.lights(true);
      return { verdict: 'miss', detail: 'You have to tap' };
    }
    position = positionAt(round.segments, stoppedAt / 1000);
    this.seat();
    await this.reveal(round.tunnel !== undefined);
    const error = stoppedAt - hitAt;
    const verdict = judge(error, JUDGE.slideMs, misses);
    return { verdict, detail: `${Math.abs(Math.round(error))} ms ${error < 0 ? 'early' : 'late'}` };
  }

  private async spot(round: SpotRoundConfig, misses: number): Promise<Attempt> {
    let seconds = 0;
    const at = (s: number) => ({ x: bounce(round.start.x, round.velocity.x, s), y: bounce(round.start.y, round.velocity.y, s) });

    this.redraw = () => {
      const { w, h, tall, titleY } = this.stage.layout;
      // Below the title, above the toys, whatever the screen.
      const top = titleY + (tall ? 150 : 128);
      const box = { w: Math.min(w - 210, 640), h: 0, x: 0, y: top };
      const front = foreground(this.stage.layout);
      const floor = tall ? front.y - 172 * front.scale - 72 : h - 100;
      box.h = Math.min(tall ? h * 0.27 : 250, floor - top);
      box.x = (w - box.w) / 2;
      this.arenaBox = box;
      this.arena.position.set(box.x, box.y);
      this.arena.draw(box.w, box.h);
      this.seat();
    };
    this.seat = () => this.moveInArena(at(seconds));
    this.arena.visible = this.ball.visible = this.ball.shadow.visible = true;
    this.redraw();
    await this.dropIn();
    await this.tweens.wait(300);
    this.sfx.launch();

    const last = { ...round.velocity };
    await this.race((ms) => {
      seconds = Math.min(ms, round.stopAt) / 1000;
      const now = at(seconds);
      const next = at(seconds + 0.016);
      const vx = Math.sign(next.x - now.x);
      const vy = Math.sign(next.y - now.y);
      if (vx !== Math.sign(last.x) || vy !== Math.sign(last.y)) this.sfx.wall();
      last.x = vx;
      last.y = vy;
      this.seat();
      return ms >= round.stopAt;
    }, round.blinkAt);

    this.hud.say('Where is it?');
    const guess = this.options.autoplay
      ? await this.tweens.wait(800).then(() => ({ x: this.ball.x + 18, y: this.ball.y - 14 }))
      : await this.nextTap();
    this.fx.pulse(guess.x, guess.y, PALETTE.room, 60);
    await this.reveal(true);
    const off = Math.hypot(guess.x - this.ball.x, guess.y - this.ball.y);
    const verdict = judge(off, JUDGE.spotPx, misses);
    const balls = off / (BALL_RADIUS * 2);
    return { verdict, detail: verdict === 'perfect' ? 'Right on it' : `${balls.toFixed(1)} balls away` };
  }

  /**
   * Runs a round clock until the player taps or `step` says it is over (which gives null).
   * Without `autoTapAt` taps are ignored, so the round always plays to its end.
   */
  private race(step: (ms: number) => boolean, blinkAt?: number, autoTapAt?: number): Promise<number | null> {
    const { ticker } = this.stage.app;
    return new Promise((resolve) => {
      let ms = 0;
      let dark = false;
      const stop = (result: number | null) => {
        ticker.remove(update);
        this.onTap = undefined;
        resolve(result);
      };
      const update = () => {
        ms += ticker.deltaMS;
        if (blinkAt !== undefined && !dark && ms >= blinkAt) {
          dark = true;
          void this.lights(false);
        }
        if (this.options.autoplay && autoTapAt !== undefined && ms >= autoTapAt) return stop(autoTapAt + 9);
        if (step(ms)) stop(null);
      };
      if (autoTapAt !== undefined) {
        // A tap lands between two frames. Adding that gap makes the judgement finer than the frame rate.
        this.onTap = ({ stamp }) => stop(ms + Math.min(34, Math.max(0, stamp - ticker.lastTime)));
      }
      ticker.add(update);
    });
  }

  // ---------------------------------------------------------------- light

  private async lights(on: boolean): Promise<void> {
    const from = this.stage.darkness;
    const to = on ? 0 : 1;
    if (from === to) return;
    if (on) this.sfx.switchOn();
    else this.sfx.switchOff();
    await this.tweens.run(on ? 170 : 130, (t) => {
      this.stage.darkness = from + (to - from) * t;
      this.lamp.openness = 1 - this.stage.darkness;
    }, ease.inOut);
  }

  private async blink(ms: number): Promise<void> {
    await this.lights(false);
    await this.tweens.wait(ms);
    await this.lights(true);
  }

  /** A short breath before the truth comes out. */
  private async reveal(suspense: boolean): Promise<void> {
    this.stage.shake(4);
    await this.tweens.wait(suspense || this.stage.darkness ? 380 : 90);
    const { cover } = this.track;
    await Promise.all([
      this.lights(true),
      cover.visible ? this.tweens.run(300, (t) => { this.drift.cover = -240 * t; cover.alpha = 1 - t; this.seat(); }) : undefined,
    ]);
  }

  // ---------------------------------------------------------------- pieces

  private async celebrate(verdict: Verdict, detail: string): Promise<void> {
    const { x, y } = this.ball;
    const word = { perfect: 'Perfect!', good: 'Nice', miss: 'Missed' }[verdict];
    if (verdict === 'miss') {
      this.sfx.miss();
      this.stage.shake(12);
    } else {
      this.sfx[verdict]();
      const perfect = verdict === 'perfect';
      this.fx.pulse(x, y, perfect ? PALETTE.ball : PALETTE.strip, perfect ? 190 : 120);
      this.fx.burst(x, y, [PALETTE.ball, PALETTE.strip, PALETTE.cream], perfect ? 30 : 12, perfect ? 1 : 0.7);
      void this.tweens.run(320, (t) => this.ball.scale.set(1.35 - 0.35 * t, 0.7 + 0.3 * t), ease.back);
    }
    await this.hud.showVerdict(word, detail, x, this.stage.layout.titleY + (this.stage.layout.tall ? 10 : -10));
    this.ball.scale.set(1);
  }

  private async dropIn(): Promise<void> {
    await this.tweens.run(380, (t) => {
      this.drift.y = -260 * (1 - t);
      this.ball.alpha = this.ball.shadow.alpha = Math.min(1, t * 3);
      this.seat();
    }, ease.back);
    this.drift.y = 0;
  }

  private async fallOff(): Promise<void> {
    this.ball.shadow.visible = false;
    await this.tweens.run(460, (t) => {
      const { floorY, railY } = this.stage.layout;
      this.drift.x = 82 * t;
      this.drift.y = (floorY - railY + 12) * t * t;
      this.seat();
    }, ease.linear);
  }

  private moveOnRail(position: number): void {
    const { trackX, trackW, railY } = this.stage.layout;
    const { x, y, cover } = this.drift;
    this.ball.position.set(trackX + position * trackW + x, railY - BALL_RADIUS + y);
    this.ball.shadow.position.set(trackX + position * trackW, railY + 3);
    this.ball.roll(position * trackW + x);
    this.track.cover.position.set(trackX, railY + cover);
  }

  private moveInArena({ x, y }: { x: number; y: number }): void {
    const box = this.arenaBox;
    this.ball.position.set(box.x + x * box.w, box.y + y * box.h + this.drift.y);
    this.ball.shadow.position.set(this.ball.x + 5, box.y + y * box.h + BALL_RADIUS - 4);
    this.ball.roll(x * box.w);
  }

  private hide(): void {
    this.track.visible = this.track.cover.visible = this.arena.visible = this.ball.visible = this.ball.shadow.visible = false;
    this.track.cover.alpha = 1;
    this.drift = { x: 0, y: 0, cover: 0 };
    this.redraw = this.seat = () => {};
  }

  private nextTap(): Promise<Tap> {
    return new Promise((resolve) => {
      this.onTap = (tap) => {
        this.onTap = undefined;
        resolve(tap);
      };
    });
  }

  private tap(event: FederatedPointerEvent): void {
    this.sfx.unlock();
    const { x, y } = event.getLocalPosition(this.stage.overlay);
    this.onTap?.({ x, y, stamp: event.timeStamp });
  }

  private place(): void {
    const { layout } = this.stage;
    this.room.place(layout);
    this.cat.place(layout);
    this.lamp.position.set(layout.w / 2, layout.lampY);
    this.lamp.setReach(layout.floorY + 30 - layout.lampY, Math.min(layout.w * 0.44, 420));
    // Settles everything that normally follows on the next tick, so a paused game resizes cleanly too.
    this.lamp.update(0, this.ball, this.stage.darkness);
    this.cat.update(0, this.ball);
    this.hud.place(layout);
    this.end.place(layout);
    this.redraw();

    // The drawn button gets a real link on top of it, so it opens anywhere, even in a sandboxed frame.
    const scale = this.stage.app.screen.width / layout.w;
    const { x, y, scale: button } = this.end.cta;
    const boxWidth = this.end.cta.boxWidth * button.x;
    const boxHeight = this.end.cta.boxHeight * button.x;
    Object.assign(this.options.link.style, {
      left: `${(x - boxWidth / 2) * scale}px`,
      top: `${(y - boxHeight / 2) * scale}px`,
      width: `${boxWidth * scale}px`,
      height: `${boxHeight * scale}px`,
    });
  }
}
