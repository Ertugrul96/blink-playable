import type { FederatedPointerEvent } from 'pixi.js';
import { networkExit } from '../ad/sdk';
import { AD_ROUNDS, CHAPTER, CTA_URL, JUDGE, LEVELS, PALETTE, type RoundConfig, type SlideRoundConfig, type SpotRoundConfig } from '../config';
import { Progress } from '../core/progress';
import { Sfx } from '../core/sfx';
import { ease, Tweens } from '../core/tween';
import { assistFor, judge, rank, scoreRound, starsFor, type Verdict } from '../logic/judge';
import { chapterName, chapterOf, createLevel } from '../logic/levels';
import { bounce, crossing, distanceAt, fold, gateAt, timeAt } from '../logic/motion';
import { Cat } from '../view/cat';
import { EndCard } from '../view/endcard';
import { Fx } from '../view/fx';
import { Hud } from '../view/hud';
import { Lamp } from '../view/lamp';
import { LevelMap } from '../view/levelmap';
import { StartCard } from '../view/startcard';
import { Arena, Ball, BALL_RADIUS, Track } from '../view/props';
import { foreground, Room } from '../view/room';
import type { Stage } from '../view/stage';

interface Tap { x: number; y: number; stamp: number }
interface Attempt { verdict: Verdict; detail: string }
interface Result { verdict: Verdict; misses: number }

export interface GameOptions {
  /** `ad` is the 30 second cut with an end card, `full` is the game with 100 levels. */
  mode: 'ad' | 'full';
  /** Opens the full game at this level instead of the first unsolved one. */
  startLevel?: number;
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
  /** The blue marble that only wants attention. */
  private rival = new Ball('blue');
  private track = new Track();
  private arena = new Arena();
  private hud: Hud;
  private fx: Fx;
  private end = new EndCard();
  private start = new StartCard();
  private progress = new Progress();
  private map: LevelMap;

  private onTap?: (tap: Tap) => void;
  /** Takes the running round off the ticker, so a new level can start in the middle of it. */
  private stopRace: () => void = () => {};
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
    this.hud = new Hud(this.tweens, { sound: () => this.toggleSound(), map: () => this.openMap() });
    this.map = new LevelMap(this.progress, (level) => this.jumpTo(level), () => this.closeMap());
    this.fx = new Fx(this.tweens);

    world.addChild(this.room, this.lamp.beam, this.track, this.arena, this.rival.shadow, this.ball.shadow, this.rival, this.ball, this.track.cover, this.lamp, this.room.toys, this.cat);
    overlay.addChild(this.room.moonlight, this.lamp.lid, this.cat.eyes, this.fx, this.hud, this.start, this.end, this.map);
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
      this.cat.update(deltaMS, target, stage.darkness);
      this.fx.update(deltaMS);
      this.start.update(deltaMS);
    });
    this.place();
  }

  async run(): Promise<void> {
    const { mode, startLevel } = this.options;
    if (mode === 'ad') return this.playAd();
    const level = startLevel ?? this.progress.next;
    this.enter(level);
    if (startLevel === undefined) await this.intro(level ? `Level ${level + 1}` : 'Play');
    return this.playFrom(level);
  }

  // ---------------------------------------------------------------- flow

  private async playAd(): Promise<void> {
    this.hud.setProgress([], AD_ROUNDS.length);
    await this.intro('Play');
    for (;;) {
      const results: Result[] = [];
      for (const round of AD_ROUNDS) {
        results.push(await this.playRound(round, JUDGE.maxAdMisses));
        this.hud.setProgress(results.map((r) => r.verdict), AD_ROUNDS.length);
      }
      const average = results.reduce((sum, r) => sum + scoreRound(r.verdict, r.misses), 0) / results.length;
      const perfects = results.filter((r) => r.verdict === 'perfect').length;
      await this.finish(rank(average), `${Math.round(average)} out of 100\n${perfects} perfect ${perfects === 1 ? 'tap' : 'taps'}`, 'Play again');
      this.hud.setProgress([], AD_ROUNDS.length);
    }
  }

  private async playFrom(first: number): Promise<void> {
    for (let level = first; ; level++) {
      this.enter(level);
      const { verdict, misses } = await this.playRound(createLevel(level), Infinity);
      this.progress.record(level, starsFor(verdict, misses));
      if ((level + 1) % CHAPTER) continue;

      const chapter = chapterOf(level);
      const stars = Array.from({ length: CHAPTER }, (_, i) => this.progress.of(chapter * CHAPTER + i)).reduce((a, b) => a + b, 0);
      const last = level === LEVELS - 1;
      await this.finish(last ? 'Eyes like an owl' : `${chapterName(chapter)}: done`, last ? `All ${LEVELS} levels\n${this.progress.total} of ${LEVELS * 3} stars` : `${stars} of ${CHAPTER * 3} stars`, last ? 'From the top' : 'Next chapter');
      if (last) level = -1;
    }
  }

  private enter(level: number): void {
    this.hud.showLevel(level);
    this.room.decorate(Math.floor(chapterOf(level) / 2));
  }

  /** Leaves whatever is happening right now and starts `level`. */
  private jumpTo(level: number): void {
    this.closeMap();
    this.tweens.clear();
    this.stopRace();
    this.onTap = undefined;
    this.start.visible = this.end.visible = false;
    this.start.alpha = 1;
    this.options.link.style.display = 'none';
    this.ball.scale.set(1);
    this.track.bumper.scale.set(1);
    this.setDarkness(0);
    this.hud.clear();
    this.hide();
    void this.playFrom(level);
  }

  private openMap(): void {
    this.sfx.unlock();
    this.tweens.paused = true;
    this.options.link.style.visibility = 'hidden';
    this.map.open(this.progress.next);
  }

  private closeMap(): void {
    this.map.visible = false;
    this.options.link.style.visibility = 'visible';
    this.tweens.paused = false;
  }

  private toggleSound(): void {
    this.sfx.unlock();
    this.sfx.muted = !this.sfx.muted;
    this.hud.setMuted(this.sfx.muted);
  }

  private async intro(caption: string): Promise<void> {
    this.start.caption = caption;
    this.start.visible = true;
    if (this.options.autoplay) await this.tweens.wait(1600);
    else await this.nextTap();
    await this.tweens.run(160, (t) => { this.start.alpha = 1 - t; });
    this.start.visible = false;
    this.start.alpha = 1;
    // The lamp winks once: this is what the game is about.
    await this.blink(140);
  }

  private async playRound(round: RoundConfig, maxMisses: number): Promise<Result> {
    for (let misses = 0; ; misses++) {
      this.hud.say(misses ? 'Again. You can do this' : round.title);
      const { verdict, detail } = round.kind === 'slide' ? await this.slide(round, misses) : await this.spot(round, misses);
      await this.celebrate(verdict, detail);
      this.hide();
      if (verdict !== 'miss' || misses === maxMisses - 1) return { verdict, misses };
    }
  }

  private async finish(headline: string, detail: string, next: string): Promise<void> {
    this.end.fill(headline, detail, next);
    this.hud.say('');
    this.end.visible = true;
    this.place();
    this.sfx.perfect();
    this.fx.burst(this.stage.layout.w / 2, this.stage.layout.h * 0.4, [PALETTE.ball, PALETTE.strip, PALETTE.cream], 40, 1.1);
    await this.tweens.run(380, (t) => { this.end.alpha = t; });
    this.options.link.style.display = 'block';
    if (this.options.autoplay) await this.tweens.wait(3500);
    else await new Promise<void>((resolve) => this.end.again.removeAllListeners('pointertap').once('pointertap', () => resolve()));
    this.options.link.style.display = 'none';
    this.end.visible = false;
  }

  // ---------------------------------------------------------------- rounds

  private async slide(round: SlideRoundConfig, misses: number): Promise<Attempt> {
    const { seconds: hit, speed } = crossing(round);
    const hitAt = hit * 1000;
    const turnAt = round.bumper ? timeAt(round.segments, 1) * 1000 : Infinity;
    const pathEnd = round.bumper ? 2 : 1;
    let clock = 0;
    let distance = 0;

    this.redraw = () => {
      const { trackX, trackW, railY, floorY, titleY } = this.stage.layout;
      this.track.position.set(trackX, railY);
      this.track.draw(round, trackW, (2 * JUDGE.slideMs.good * assistFor(misses) * speed * trackW) / 1000, floorY - railY + 14);
      this.track.low = railY - titleY < 360;
      this.seat();
    };
    this.seat = () => {
      this.moveOnRail(fold(distance));
      if (round.sway) this.track.moveGate(gateAt(round, clock) * this.stage.layout.trackW);
    };
    this.track.visible = this.track.cover.visible = this.ball.visible = this.ball.shadow.visible = true;
    this.redraw();
    await this.dropIn();
    await this.tweens.wait(350);
    this.sfx.launch();

    let padded = false;
    let turned = false;
    const stoppedAt = await this.race((ms) => {
      clock = ms / 1000;
      distance = distanceAt(round.segments, clock);
      this.seat();
      if (round.pad && !padded && distance >= round.pad.at) {
        padded = true;
        this.sfx.boost();
        this.fx.burst(this.ball.x, this.ball.y + 20, round.pad.kind === 'boost' ? [PALETTE.ball, PALETTE.room] : [0x9a6bff, PALETTE.cream], 8, 0.5);
      }
      if (!turned && ms >= turnAt) {
        turned = true;
        this.sfx.wall();
        void this.tweens.run(260, (t) => this.track.bumper.scale.set(0.72 + 0.28 * t, 1.1 - 0.1 * t), ease.back);
      }
      return distance >= pathEnd;
    }, round.blinkAt, hitAt);

    if (stoppedAt === null) {
      await this.fallOff(round.bumper ? -1 : 1);
      await this.lights(true);
      return { verdict: 'miss', detail: 'You have to tap' };
    }
    clock = stoppedAt / 1000;
    distance = distanceAt(round.segments, clock);
    this.seat();
    await this.reveal(round.tunnel !== undefined);
    const error = stoppedAt - hitAt;
    const verdict = judge(error, JUDGE.slideMs, misses);
    if (verdict === 'miss') {
      if (stoppedAt < turnAt && round.bumper) return { verdict, detail: 'Wait for the way back' };
      if (round.decoy !== undefined && Math.abs(fold(distance) - round.decoy) < 0.1) return { verdict, detail: 'That one was red' };
    }
    return { verdict, detail: `${Math.abs(Math.round(error))} ms ${error < 0 ? 'early' : 'late'}` };
  }

  private async spot(round: SpotRoundConfig, misses: number): Promise<Attempt> {
    let seconds = 0;
    const path = ({ start, velocity }: Pick<SpotRoundConfig, 'start' | 'velocity'>, s: number) => ({ x: bounce(start.x, velocity.x, s), y: bounce(start.y, velocity.y, s) });
    const at = (s: number) => path(round, s);
    const { decoy } = round;

    this.redraw = () => {
      const { w, h, tall, titleY } = this.stage.layout;
      // Below the title, above the toys, whatever the screen.
      const top = titleY + (tall ? 150 : 128);
      const box = { w: Math.min(w - 220, 640), h: 0, x: 0, y: top };
      const front = foreground(this.stage.layout);
      const floor = tall ? front.y - 172 * front.scale - 72 : h - 100;
      box.h = Math.min(tall ? h * 0.27 : 250, floor - top);
      box.x = (w - box.w) / 2;
      this.arenaBox = box;
      this.arena.position.set(box.x, box.y);
      this.arena.draw(box.w, box.h);
      this.seat();
    };
    this.seat = () => {
      this.moveInArena(this.ball, at(seconds));
      if (decoy) this.moveInArena(this.rival, path(decoy, seconds));
    };
    this.arena.visible = this.ball.visible = this.ball.shadow.visible = true;
    this.rival.visible = this.rival.shadow.visible = !!decoy;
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

    this.hud.say(decoy ? 'Where is the red one?' : 'Where is it?');
    const guess = this.options.autoplay
      ? await this.tweens.wait(800).then(() => ({ x: this.ball.x + 18, y: this.ball.y - 14 }))
      : await this.nextTap();
    this.fx.pulse(guess.x, guess.y, PALETTE.room, 60);
    await this.reveal(true);
    const off = Math.hypot(guess.x - this.ball.x, guess.y - this.ball.y);
    const verdict = judge(off, JUDGE.spotPx, misses);
    if (verdict === 'miss' && decoy && Math.hypot(guess.x - this.rival.x, guess.y - this.rival.y) < off / 2) return { verdict, detail: 'That was the blue one' };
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
      this.stopRace = () => ticker.remove(update);
      const stop = (result: number | null) => {
        ticker.remove(update);
        this.onTap = undefined;
        resolve(result);
      };
      const update = () => {
        if (this.tweens.paused) return;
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
      this.setDarkness(from + (to - from) * t);
    }, ease.inOut);
  }

  private setDarkness(value: number): void {
    this.stage.darkness = value;
    this.lamp.openness = 1 - value;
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
      for (const part of [this.ball, this.ball.shadow, this.rival, this.rival.shadow]) part.alpha = Math.min(1, t * 3);
      this.seat();
    }, ease.back);
    this.drift.y = 0;
  }

  private async fallOff(direction: 1 | -1): Promise<void> {
    this.ball.shadow.visible = false;
    await this.tweens.run(460, (t) => {
      const { floorY, railY } = this.stage.layout;
      this.drift.x = 92 * t * direction;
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

  private moveInArena(ball: Ball, { x, y }: { x: number; y: number }): void {
    const box = this.arenaBox;
    ball.position.set(box.x + x * box.w, box.y + y * box.h + this.drift.y);
    ball.shadow.position.set(ball.x + 6, box.y + y * box.h + BALL_RADIUS - 6);
    ball.roll(x * box.w);
  }

  private hide(): void {
    this.track.visible = this.track.cover.visible = this.arena.visible = this.ball.visible = this.ball.shadow.visible = this.rival.visible = this.rival.shadow.visible = false;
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
    this.cat.update(0, this.ball, this.stage.darkness);
    this.hud.place(layout);
    this.start.place(layout);
    this.end.place(layout);
    this.map.place(layout);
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
