import { Container, type FederatedPointerEvent } from 'pixi.js';
import { networkExit } from '../ad/sdk';
import { CHAPTER, CTA_URL, JUDGE, PALETTE, type CupsRoundConfig, type RoundConfig, type SlideRoundConfig, type SpotRoundConfig } from '../config';
import { Progress } from '../core/progress';
import { Sfx } from '../core/sfx';
import { ease, Tweens } from '../core/tween';
import { assistFor, judge, rank, scoreRound, starsFor, type Verdict } from '../logic/judge';
import { AD_ROUNDS, CHAPTERS, chapterOf, LEVELS } from '../logic/levels';
import { bounce, decoyAt, gateAt, hitsOf, positionAt, shuffle, smoothAt, swapped, timeline, turns } from '../logic/motion';
import { Cat } from '../view/cat';
import { EndCard } from '../view/endcard';
import { Fx } from '../view/fx';
import { Hud } from '../view/hud';
import { Lamp } from '../view/lamp';
import { LevelMap } from '../view/levelmap';
import { StartCard } from '../view/startcard';
import { Arena, Ball, BALL_RADIUS, Cup, Track } from '../view/props';
import { foreground, Room } from '../view/room';
import type { Stage } from '../view/stage';

interface Tap { x: number; y: number; stamp: number }
interface Attempt { verdict: Verdict; detail: string }
interface Hit { ms: number; error: number; verdict: Verdict }
interface Result { verdict: Verdict; misses: number }

export interface GameOptions {
  /** `ad` is the 30 second cut with an end card, `full` is the game with thirty levels. */
  mode: 'ad' | 'full';
  /** Opens the full game at this level instead of the first unsolved one. */
  startLevel?: number;
  /** Plays itself. Used to record the preview and as an attract mode. */
  autoplay: boolean;
  /** Set for people who prefer reduced motion: no shake and no flicker. */
  calm: boolean;
  link: HTMLAnchorElement;
}

/** The countdown before a guess: three beats. */
const COUNT = { from: 3, ms: 420 };

export class Game {
  private tweens: Tweens;
  private sfx = new Sfx();
  private room = new Room();
  private cat = new Cat();
  private lamp = new Lamp();
  private ball = new Ball();
  /** Blue marbles that only want attention. */
  private rivals = [new Ball('blue'), new Ball('blue')];
  private balls = [this.ball, ...this.rivals];
  private cups = [new Cup(), new Cup(), new Cup()];
  /** Rail and marbles. Mirrored and tilted levels turn it as one piece. */
  private rail = new Container();
  private railTop = new Container();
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

    world.addChild(this.room, this.lamp.beam, this.rail, this.lamp, this.room.toys, this.cat);
    this.rail.addChild(this.track, this.arena, ...this.balls.map((b) => b.shadow), ...this.balls.map((b) => b.trail), ...this.rivals, this.ball, ...this.cups, this.track.cover, this.railTop);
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
      const seconds = deltaMS / 1000;
      const target = this.ball.visible ? this.rail.toGlobal(this.ball.position) : { x: this.lamp.x, y: this.lamp.y + 400 };
      if (this.ball.visible) Object.assign(target, stage.world.toLocal(target));
      this.room.update(deltaMS, stage.darkness);
      this.lamp.update(deltaMS, target, stage.darkness);
      this.cat.update(deltaMS, target, stage.darkness);
      for (const part of [...this.balls, ...this.cups, this.track]) part.update(seconds);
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
      const { verdict, misses } = await this.playRound(LEVELS[level], Infinity);
      this.progress.record(level, starsFor(verdict, misses));
      if ((level + 1) % CHAPTER) continue;

      const chapter = chapterOf(level);
      const stars = Array.from({ length: CHAPTER }, (_, i) => this.progress.of(chapter * CHAPTER + i)).reduce((a, b) => a + b, 0);
      const last = level === LEVELS.length - 1;
      await this.finish(last ? 'Eyes like an owl' : `${CHAPTERS[chapter]}: done`, last ? `All ${LEVELS.length} levels\n${this.progress.total} of ${LEVELS.length * 3} stars` : `${stars} of ${CHAPTER * 3} stars`, last ? 'From the top' : 'Next chapter');
      if (last) level = -1;
    }
  }

  private enter(level: number): void {
    this.hud.showLevel(level);
    // New wallpaper every level: it has to feel like somewhere else.
    this.room.decorate(level);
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
    this.stage.speed = 1;
    this.setDarkness(0);
    this.hud.clear();
    this.hide();
    void this.playFrom(level);
  }

  private openMap(): void {
    this.sfx.unlock();
    this.tweens.paused = true;
    this.options.link.style.visibility = 'hidden';
    this.map.open();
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
      const { verdict, detail } = round.kind === 'slide' ? await this.slide(round, misses) : round.kind === 'spot' ? await this.spot(round, misses) : await this.shell(round, misses);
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
    const { legs, size = 1, hop } = round;
    const hits = hitsOf(round);
    const { starts, end } = timeline(legs);
    const corners = turns(legs);
    // Moments the view reacts to, each of them once.
    const cues: { at: number; run: () => void }[] = corners.map((at) => ({ at: at - 0.03, run: () => this.boing(round) }));
    legs.forEach((leg, i) => {
      if ('jump' in leg) cues.push({ at: starts[i] - 0.05, run: () => this.warp(false) }, { at: starts[i], run: () => this.warp(true) });
      if ('wait' in leg) cues.push({ at: starts[i], run: () => { this.ball.squash(-5); this.sfx.clunk(); } }, { at: starts[i] + leg.wait, run: () => { this.ball.squash(5); this.sfx.launch(); } });
    });
    if (round.pad) cues.push({ at: starts[1], run: () => this.padHit(round.pad!.kind) });
    if (round.swap) cues.push({ at: round.swap.at / 1000, run: () => this.sfx.warp() }, { at: (round.swap.at + round.swap.ms) / 1000, run: () => { this.track.greens[0].spring.kick(6); this.track.red.spring.kick(6); this.sfx.clunk(); } });
    if (hop) for (let d = hop.length, s = 0; s < end; s += 1 / 120) if (this.travelled(legs, s) >= d) { cues.push({ at: s, run: () => this.touch() }); d += hop.length; }
    cues.sort((x, y) => x.at - y.at);

    let clock = 0;
    let next = 0;
    this.redraw = () => {
      const { w, trackX, trackW, railY, floorY, titleY } = this.stage.layout;
      this.track.position.set(trackX, railY);
      this.track.draw(round, trackW, hits.map(({ speed }) => (2 * JUDGE.slideMs.good * assistFor(misses) * speed * size * trackW) / 1000), floorY - railY + 14);
      this.track.low = railY - titleY < 360;
      // Mirrored and tilted tracks turn around the middle of the plank.
      this.rail.pivot.set(w / 2, railY);
      this.rail.position.set(w / 2, railY);
      this.rail.scale.x = round.mirror ? -1 : 1;
      this.rail.angle = round.tilt ?? 0;
      this.seat();
    };
    this.seat = () => {
      const { trackW } = this.stage.layout;
      const height = hop ? hop.height * Math.abs(Math.sin((this.travelled(legs, clock) / hop.length) * Math.PI)) : 0;
      const at = smoothAt(legs, clock);
      this.moveOnRail(this.ball, at, height);
      this.ball.presence = round.portals ? this.nearPortal(round.portals, legs, clock) : 1;
      if (round.rival) this.moveOnRail(this.rivals[0], smoothAt(round.rival, clock));
      if (!round.sway && !round.swap) return;
      const gate = gateAt(round, 0, clock);
      this.track.greens[0].x = gate * trackW;
      this.track.red.x = decoyAt(round, clock) * trackW;
      // They trade places like dancers: one passes in front, one behind.
      const cross = Math.sin(swapped(round, clock) * Math.PI);
      this.track.greens[0].y = -cross * 46;
      this.track.red.y = cross * 26;
      if (round.tunnel) this.track.showGate(gate * trackW, round.tunnel.runs ? (gate - round.gates[0].at) * trackW : 0);
    };
    this.ball.size = size;
    this.ball.ghostly = !!round.ghost;
    this.track.visible = this.track.cover.visible = this.ball.visible = this.ball.shadow.visible = true;
    this.rivals[0].visible = this.rivals[0].shadow.visible = !!round.rival;
    this.redraw();
    await this.dropIn();
    await this.tweens.wait(300);
    this.sfx.launch();
    this.ball.squash(-4);

    const taps = await this.race((ms) => {
      clock = ms / 1000;
      while (next < cues.length && clock >= cues[next].at) cues[next++].run();
      this.seat();
      return clock >= end;
    }, round, hits.map((h) => h.seconds * 1000), misses);

    const last = taps[taps.length - 1];
    if (!last || (taps.length < hits.length && last.verdict !== 'miss')) {
      await this.fallOff(positionAt(legs, end) < 0.5 ? -1 : 1);
      await this.lights(true);
      return { verdict: 'miss', detail: taps.length ? 'There was a second one' : 'You have to tap' };
    }
    clock = last.ms / 1000;
    this.seat();
    await this.reveal(round.tunnel !== undefined);
    const verdict = taps.some((t) => t.verdict === 'miss') ? 'miss' : taps.every((t) => t.verdict === 'perfect') ? 'perfect' : 'good';
    const at = positionAt(legs, clock);
    if (verdict === 'miss') {
      if (corners.length && clock < corners[corners.length - 1]) return { verdict, detail: 'Wait for the way back' };
      if (round.decoy !== undefined && Math.abs(at - decoyAt(round, clock)) < 0.1) return { verdict, detail: 'That one was red' };
    }
    return { verdict, detail: `${Math.abs(Math.round(last.error))} ms ${last.error < 0 ? 'early' : 'late'}` };
  }

  /** The ball shrinks into one portal and grows out of the other. */
  private nearPortal(portals: { in: number; out: number }, legs: SlideRoundConfig['legs'], seconds: number): number {
    const at = positionAt(legs, seconds);
    const jumped = this.travelled(legs, seconds) >= portals.in - 1e-6;
    const far = Math.abs(at - (jumped ? portals.out : portals.in)) / 0.075;
    return 0.12 + 0.88 * Math.min(1, far) ** 0.7;
  }

  /** Track lengths covered so far, whichever way the ball went. */
  private travelled(legs: SlideRoundConfig['legs'], seconds: number): number {
    let at = 0;
    let left = seconds;
    let sum = 0;
    for (const leg of legs) {
      if ('wait' in leg) left -= leg.wait;
      else if ('jump' in leg) at = leg.jump;
      else {
        const { starts, end } = timeline([{ jump: at }, leg]);
        const duration = end - starts[1];
        sum += Math.abs(positionAt([{ jump: at }, leg], Math.min(Math.max(0, left), duration)) - at);
        left -= duration;
        at = leg.to;
      }
      if (left <= 0) break;
    }
    return sum;
  }

  /** The shell game: one marble, three cups, quick hands. */
  private async shell(round: CupsRoundConfig, misses: number): Promise<Attempt> {
    const { cups, ball, tweens } = this;
    // Each miss slows the hands down a little.
    const pace = round.pace * assistFor(misses) ** 0.6;
    /** Place of each cup, 0 to 2. Between two whole numbers while it moves. */
    const places = [0, 1, 2];
    const lifts = [150, 150, 150];
    const depth = [0, 0, 0];
    let inside = true;
    const holder = () => places.reduce((best, p, i) => (Math.abs(p - at) < Math.abs(places[best] - at) ? i : best), 0);
    let at = round.start;

    this.redraw = () => {
      const { w, trackX, trackW, railY, floorY } = this.stage.layout;
      this.track.position.set(trackX, railY);
      this.track.draw({ kind: 'slide', title: '', legs: [], gates: [] }, trackW, [0], floorY - railY + 14);
      this.rail.pivot.set(w / 2, railY);
      this.rail.position.set(w / 2, railY);
      this.seat();
    };
    this.seat = () => {
      const { w, trackW, railY } = this.stage.layout;
      const gap = Math.min(trackW * 0.38, 250);
      cups.forEach((cup, i) => {
        cup.position.set(w / 2 + (places[i] - 1) * gap, railY + 12 + depth[i] * 26);
        cup.scale.set((1 + depth[i] * 0.13) * 1.12);
        // Always in front of the plank and the marble, also while passing behind another cup.
        cup.zIndex = 10 + depth[i];
        cup.lift = lifts[i];
      });
      if (inside) ball.position.set(w / 2 + (at - 1) * gap, railY - BALL_RADIUS + this.drift.y);
      ball.shadow.position.set(ball.x, railY + 3);
    };
    this.rail.sortableChildren = true;
    this.track.visible = ball.visible = ball.shadow.visible = true;
    this.track.cover.visible = false;
    cups.forEach((cup) => { cup.visible = true; });
    this.redraw();
    await this.dropIn();
    await tweens.wait(420);
    await tweens.run(260, (t) => { lifts.fill(150 * (1 - t)); this.seat(); }, ease.linear);
    this.sfx.clunk();
    this.stage.shake(6);
    cups.forEach((cup) => cup.spring.kick(6));
    ball.visible = ball.shadow.visible = false;
    await tweens.wait(260);

    this.onTap = () => this.tooSoon();
    for (const [a, b] of round.swaps) {
      const first = places.indexOf(a);
      const second = places.indexOf(b);
      const carries = at === a ? first : at === b ? second : -1;
      this.sfx.slide();
      await tweens.run(pace, (t) => {
        places[first] = a + (b - a) * t;
        places[second] = b + (a - b) * t;
        depth[first] = Math.sin(t * Math.PI);
        depth[second] = -Math.sin(t * Math.PI);
        if (carries >= 0) at = places[carries];
        this.seat();
      }, ease.inOut);
      places[first] = b;
      places[second] = a;
      at = carries < 0 ? at : at === a || carries === second ? a : b;
      at = Math.round(at);
      cups[first].spring.kick(2.5);
      cups[second].spring.kick(2.5);
      await tweens.wait(pace * 0.12);
    }
    at = shuffle(round.start, round.swaps);
    this.hud.say('Now pick a cup');
    this.sfx.go();
    const right = holder();
    const tap = this.options.autoplay ? await tweens.wait(600).then(() => ({ ...this.global(cups[right]) })) : await this.nextTap();
    const picked = cups.reduce((best, cup, i) => (Math.abs(this.global(cup).x - tap.x) < Math.abs(this.global(cups[best]).x - tap.x) ? i : best), 0);
    const correct = picked === right;
    this.sfx.hop();
    cups[picked].spring.kick(-5);
    await tweens.wait(160);
    ball.visible = ball.shadow.visible = true;
    const open = correct ? [picked] : [picked, right];
    for (const i of open) {
      await tweens.run(240, (t) => { lifts[i] = 150 * t; this.seat(); }, ease.back);
      await tweens.wait(correct ? 0 : 260);
    }
    ball.squash(6);
    inside = true;
    return { verdict: correct ? 'perfect' : 'miss', detail: correct ? 'Sharp eyes' : 'It was over there' };
  }

  /** A tap before its time gets an answer, not silence. */
  private tooSoon(): void {
    this.sfx.clunk();
    this.hud.nudge('Not yet');
  }

  /** Where something on the rail is, in the units of the overlay. */
  private global(part: Container): { x: number; y: number } {
    return this.stage.overlay.toLocal(this.rail.toGlobal(part.position));
  }

  private async spot(round: SpotRoundConfig, misses: number): Promise<Attempt> {
    let seconds = 0;
    const path = ({ start, velocity }: Pick<SpotRoundConfig, 'start' | 'velocity'>, s: number) => ({ x: bounce(start.x, velocity.x, s), y: bounce(start.y, velocity.y, s) });
    const at = (s: number) => path(round, s);
    const { decoys = [] } = round;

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
      decoys.forEach((decoy, i) => this.moveInArena(this.rivals[i], path(decoy, seconds)));
    };
    this.arena.visible = this.ball.visible = this.ball.shadow.visible = true;
    this.rivals.forEach((rival, i) => { rival.visible = rival.shadow.visible = i < decoys.length; });
    this.redraw();
    await this.dropIn();
    await this.tweens.wait(300);
    this.sfx.launch();

    const last = { ...round.velocity };
    const opensAt = Math.max(round.stopAt, round.blinkAt + COUNT.from * COUNT.ms);
    let shown = 0;
    this.onTap = () => this.tooSoon();
    await this.race((ms) => {
      seconds = Math.min(ms, round.stopAt) / 1000;
      const now = at(seconds);
      const next = at(seconds + 0.016);
      const vx = Math.sign(next.x - now.x);
      const vy = Math.sign(next.y - now.y);
      if (vx !== Math.sign(last.x) || vy !== Math.sign(last.y)) {
        this.sfx.wall();
        // Flat against the wall it hits.
        this.ball.squash(vx !== Math.sign(last.x) ? -7 : 7);
        if (!this.stage.darkness) this.fx.burst(this.ball.x, this.ball.y, [PALETTE.cream, PALETTE.ball], 4, 0.35);
      }
      last.x = vx;
      last.y = vy;
      this.seat();
      // Counts down in the dark, so it is clear when a tap starts to count.
      const digit = ms < round.blinkAt ? 0 : Math.max(1, Math.ceil((opensAt - ms) / COUNT.ms));
      if (digit !== shown) {
        shown = digit;
        this.sfx.tick();
      }
      this.hud.count(digit, this.arenaBox.x + this.arenaBox.w / 2, this.arenaBox.y + this.arenaBox.h / 2);
      return ms >= opensAt;
    }, round, [], misses);
    this.hud.count(0);
    this.sfx.go();

    this.hud.say(decoys.length ? 'Tap on the red one' : 'Tap where it is');
    const guess = this.options.autoplay
      ? await this.tweens.wait(800).then(() => ({ x: this.ball.x + 18, y: this.ball.y - 14 }))
      : await this.nextTap();
    this.fx.pulse(guess.x, guess.y, PALETTE.room, 60);
    await this.reveal(true);
    const off = Math.hypot(guess.x - this.ball.x, guess.y - this.ball.y);
    const verdict = judge(off, JUDGE.spotPx, misses);
    if (verdict === 'miss' && this.rivals.some((r) => r.visible && Math.hypot(guess.x - r.x, guess.y - r.y) < off / 2)) return { verdict, detail: 'That was the blue one' };
    const balls = off / (BALL_RADIUS * 2);
    return { verdict, detail: verdict === 'perfect' ? 'Right on it' : `${balls.toFixed(1)} balls away` };
  }

  /**
   * Runs a round clock until every hit is tapped, a tap misses, or `step` says it is over.
   * Without hits taps are ignored, so the round always plays to its end.
   */
  private race(step: (ms: number) => boolean, { blinkAt, flicker }: { blinkAt?: number; flicker?: { on: number; off: number } }, hits: number[], misses: number): Promise<Hit[]> {
    const { ticker } = this.stage.app;
    return new Promise((resolve) => {
      const taps: Hit[] = [];
      let ms = 0;
      let lit = true;
      this.stopRace = () => ticker.remove(update);
      const stop = () => {
        ticker.remove(update);
        this.onTap = undefined;
        resolve(taps);
      };
      const hit = (at: number) => {
        const error = at - hits[taps.length];
        const verdict = judge(error, JUDGE.slideMs, misses);
        taps.push({ ms: at, error, verdict });
        if (verdict === 'miss' || taps.length === hits.length) return stop();
        // One down, more to come: a small cheer that does not stop the ball.
        const { x, y } = this.global(this.ball);
        this.sfx.good();
        this.ball.squash(6);
        this.track.greens[taps.length - 1].spring.kick(7);
        this.fx.pulse(x, y, PALETTE.strip, 90);
      };
      const update = () => {
        if (this.tweens.paused) return;
        ms += ticker.deltaMS * this.stage.speed;
        const dark = flicker ? ms % (flicker.on + flicker.off) > flicker.on : blinkAt !== undefined && ms >= blinkAt;
        if (dark === lit) {
          lit = !dark;
          void this.lights(lit, flicker ? 40 : undefined);
        }
        if (this.options.autoplay && taps.length < hits.length && ms >= hits[taps.length]) return hit(hits[taps.length] + 9);
        if (step(ms)) stop();
      };
      // A tap lands between two frames. Adding that gap makes the judgement finer than the frame rate.
      if (hits.length) this.onTap = ({ stamp }) => hit(ms + Math.min(34, Math.max(0, stamp - ticker.lastTime)));
      ticker.add(update);
    });
  }

  // ---------------------------------------------------------------- squash and stretch

  /** The cushion eats the ball and spits it out again. */
  private boing(round: SlideRoundConfig): void {
    this.ball.squash(-13);
    this.sfx.boing();
    this.stage.shake(5);
    if (!round.bumper) return;
    this.track.bumperSpring.kick(11);
    if (this.stage.darkness > 0.5) return;
    this.stage.zoom(0.018);
    const { x, y } = this.global(this.ball);
    this.fx.pulse(x + BALL_RADIUS, y, PALETTE.room, 80);
    this.fx.burst(x + BALL_RADIUS, y, [PALETTE.cream, PALETTE.room], 9, 0.55);
  }

  /** A bouncing ball touches down. */
  private touch(): void {
    this.ball.squash(9);
    this.track.sag.kick(9);
    this.sfx.hop();
    if (!this.stage.darkness) this.fx.burst(this.global(this.ball).x, this.stage.layout.railY, [PALETTE.cream], 4, 0.3);
  }

  private warp(out: boolean): void {
    this.ball.squash(out ? 9 : -9);
    this.track.gulp(out);
    if (out) this.ball.calm();
    else this.sfx.warp();
    if (this.stage.darkness > 0.5) return;
    const { x, y } = this.global(this.ball);
    this.fx.pulse(x, y - 20, out ? 0xffb02e : 0x9b6bff, 90);
    this.fx.burst(x, y - 20, [out ? 0xffb02e : 0x9b6bff, 0xffffff], 9, 0.5);
  }

  private padHit(kind: 'boost' | 'slow'): void {
    this.sfx.boost();
    this.ball.squash(kind === 'boost' ? 8 : -8);
    const { x, y } = this.global(this.ball);
    this.fx.burst(x, y + 20, kind === 'boost' ? [PALETTE.ball, PALETTE.room] : [0x9a6bff, PALETTE.cream], 12, 0.6);
  }

  // ---------------------------------------------------------------- light

  private async lights(on: boolean, ms = on ? 170 : 130): Promise<void> {
    const from = this.stage.darkness;
    const to = on ? 0 : 1;
    if (from === to) return;
    this.lamp.swing.kick(on ? 0.35 : -0.35);
    if (on) this.sfx.switchOn();
    else this.sfx.switchOff();
    await this.tweens.run(ms, (t) => {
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
    const { x, y } = this.global(this.ball);
    const word = { perfect: 'Perfect!', good: 'Nice', miss: 'Missed' }[verdict];
    this.ball.ghostly = false;
    if (verdict === 'miss') {
      this.sfx.miss();
      this.stage.shake(12);
      this.cat.mood.kick(-5);
      this.track.red.spring.kick(5);
      this.ball.squash(7);
    } else {
      this.sfx[verdict]();
      const perfect = verdict === 'perfect';
      this.fx.pulse(x, y, perfect ? PALETTE.ball : PALETTE.strip, perfect ? 200 : 120);
      this.fx.burst(x, y, [PALETTE.ball, PALETTE.strip, PALETTE.cream], perfect ? 34 : 12, perfect ? 1.05 : 0.7);
      this.stage.zoom(perfect ? 0.05 : 0.02);
      this.cat.mood.kick(perfect ? 8 : 4);
      this.track.greens.forEach((gate) => gate.spring.kick(perfect ? 9 : 5));
      // The ball is happy too: up, over, and a soft landing.
      this.ball.squash(-9);
      const rise = perfect ? 120 : 60;
      void this.tweens.run(perfect ? 520 : 400, (t) => {
        this.drift.y = -Math.sin(t * Math.PI) * rise;
        this.seat();
        if (t === 1) {
          this.drift.y = 0;
          this.ball.squash(11);
          this.track.sag.kick(10);
          this.sfx.hop();
        }
      }, ease.linear);
    }
    await this.hud.showVerdict(word, detail, x, this.stage.layout.titleY + (this.stage.layout.tall ? 10 : -10));
  }

  /** Falls, lands like a water balloon, and bounces twice. */
  private async dropIn(): Promise<void> {
    this.balls.forEach((ball) => ball.calm());
    for (const [height, ms] of [[300, 260], [70, 250], [18, 140]]) {
      const first = height === 300;
      await this.tweens.run(ms, (t) => {
        this.drift.y = first ? -height * (1 - t * t) : -height * 4 * t * (1 - t);
        for (const ball of this.balls) ball.alpha = ball.shadow.alpha = first ? Math.min(1, t * 3) : 1;
        this.seat();
      }, ease.linear);
      const power = height / 28;
      this.balls.forEach((ball) => ball.squash(power));
      this.track.sag.kick(power);
      if (height > 20) this.sfx.hop();
    }
    this.drift.y = 0;
    this.seat();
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

  private moveOnRail(ball: Ball, position: number, height = 0): void {
    const { trackX, trackW, railY } = this.stage.layout;
    const { x, y, cover } = this.drift;
    ball.position.set(trackX + position * trackW + x, railY - BALL_RADIUS + y - height);
    ball.shadow.position.set(trackX + position * trackW, railY + 3);
    ball.shadow.alpha = 1 - Math.min(0.7, height / 260);
    ball.roll(position * trackW + x);
    this.track.cover.position.set(trackX, railY + cover);
  }

  private moveInArena(ball: Ball, { x, y }: { x: number; y: number }): void {
    const box = this.arenaBox;
    ball.position.set(box.x + x * box.w, box.y + y * box.h + this.drift.y);
    ball.shadow.position.set(ball.x + 6, box.y + y * box.h + BALL_RADIUS - 6);
    ball.roll(x * box.w);
  }

  private hide(): void {
    for (const part of [this.track, this.track.cover, this.arena, ...this.cups, ...this.balls, ...this.balls.map((b) => b.shadow)]) part.visible = false;
    for (const ball of this.balls) {
      ball.calm();
      Object.assign(ball, { size: 1, ghostly: false, presence: 1 });
    }
    this.track.reset();
    this.track.red.y = this.track.greens[0].y = 0;
    this.track.cover.alpha = 1;
    this.rail.scale.set(1);
    this.rail.angle = 0;
    this.rail.sortableChildren = false;
    this.rail.pivot.set(0, 0);
    this.rail.position.set(0, 0);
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
