import { Container, Graphics, Sprite } from 'pixi.js';
import type { SlideRoundConfig } from '../config';
import { Spring } from '../core/spring';
import { light, rolling, sliced, sprite, texture, type ArtName } from './art';

export const BALL_RADIUS = 37;

function shadow(parent?: Container): Sprite {
  const s = sprite('shadow', parent);
  s.tint = 0x2a0c14;
  return s;
}

/**
 * A glass marble that behaves like rubber. It rolls through 36 rendered angles while the light on it
 * stands still, and one spring does all the squashing.
 */
export class Ball extends Container {
  readonly shadow = new Container();
  /** Copies left behind at speed. They live below the ball. */
  readonly trail = new Container();
  private frames;
  private body;
  private spring = new Spring(520, 13);
  private ghosts: { g: Sprite; life: number }[] = [];
  private next = 0;
  private last = { x: 0, y: 0 };
  private colour;
  /** 1 is a normal marble. */
  size = 1;
  ghostly = false;

  constructor(kind: 'marble' | 'blue' = 'marble') {
    super();
    this.colour = kind === 'marble' ? 0xff5a30 : 0x4f8bff;
    this.frames = rolling(kind);
    this.body = new Sprite(this.frames[0]);
    this.addChild(this.body);
    const soft = shadow(this.shadow);
    soft.width = 104;
    soft.height = 26;
    soft.alpha = 0.95;
    // Glass throws a little of its own colour on the wood.
    const caustic = light('glow', this.colour, 0.55, this.shadow);
    caustic.width = 84;
    caustic.height = 18;
    caustic.y = 3;
    for (let i = 0; i < 12; i++) {
      const g = light('glow', this.colour, 0, this.trail);
      g.visible = false;
      this.ghosts.push({ g, life: 0 });
    }
  }

  /** Rolls without slipping: the angle comes straight from the distance covered. */
  roll(distance: number): void {
    const turn = distance / (2 * Math.PI * BALL_RADIUS * this.size);
    this.body.texture = this.frames[Math.floor((((turn % 1) + 1) % 1) * this.frames.length)];
  }

  /** Positive is flat like a pancake, negative is tall like an egg. */
  squash(power: number): void {
    this.spring.kick(power);
  }

  calm(): void {
    this.spring.reset();
    this.ghosts.forEach((ghost) => { ghost.life = 0; ghost.g.visible = false; });
    this.last = { x: this.x, y: this.y };
  }

  update(seconds: number): void {
    const flat = Math.max(-0.38, Math.min(0.42, this.spring.update(seconds)));
    const dx = this.x - this.last.x;
    const dy = this.y - this.last.y;
    this.last = { x: this.x, y: this.y };
    const speed = seconds > 0 ? Math.hypot(dx, dy) / seconds : 0;
    // Fast balls stretch a little along the way they go.
    const lean = Math.min(0.13, speed / 6500) * (Math.abs(dx) > Math.abs(dy) ? 1 : -1);
    const { size } = this;
    this.body.scale.set((1 + flat + lean) * size, (1 - flat * 0.9 - lean) * size);
    this.body.y = BALL_RADIUS * (1 - this.body.scale.y);
    this.body.visible = !this.ghostly;
    this.shadow.scale.set((1 + flat * 0.6) * size, size);
    if (this.visible && speed > 160 && speed < 6000) {
      const ghost = this.ghosts[this.next++ % this.ghosts.length];
      ghost.life = 1;
      ghost.g.position.set(this.x, this.y + this.body.y);
    }
    for (const ghost of this.ghosts) {
      ghost.life = Math.max(0, ghost.life - seconds * 4.5);
      ghost.g.visible = ghost.life > 0 && !this.ghostly;
      ghost.g.alpha = ghost.life * 0.3;
      ghost.g.scale.set((0.35 + ghost.life * 0.45) * size);
    }
  }
}

/** A pane of glass between two brass posts. It wobbles like jelly when something happens to it. */
class Gate extends Container {
  readonly spring = new Spring(300, 9);
  private pane;
  private posts = [sprite('post'), sprite('post')];
  private halo;
  private width_ = 100;

  constructor(name: 'pane' | 'pane_red', tint: number) {
    super();
    this.halo = light('glow', tint, 0, this);
    this.halo.y = -70;
    this.pane = sprite(name);
    this.pane.alpha = 0.88;
    const floor = light('glow', tint, 0.6);
    floor.scale.set(1.5, 0.35);
    const line = new Graphics().roundRect(-3, -120, 6, 118, 3).fill({ color: 0xfffbe8, alpha: 0.95 });
    this.addChild(floor, this.pane, line, ...this.posts);
  }

  set gap(width: number) {
    this.width_ = width;
  }

  update(seconds: number): void {
    const v = Math.max(-0.5, Math.min(0.5, this.spring.update(seconds)));
    const w = this.width_ * (1 + v * 0.7);
    this.pane.scale.set(w / 114, 1 - v * 0.45);
    this.posts.forEach((post, i) => {
      post.x = ((i ? 1 : -1) * w) / 2;
      post.rotation = (i ? 1 : -1) * v * 0.35;
    });
    this.halo.alpha = Math.min(1, Math.abs(v) * 3);
    this.halo.width = this.width_ * 3.4;
    this.halo.height = 330;
  }
}

/** An upside-down toy cup. */
export class Cup extends Container {
  readonly spring = new Spring(380, 12);
  private shade = shadow(this);
  private body = sprite('cup', this);
  /** How far it is lifted. */
  lift = 0;

  constructor() {
    super();
    this.shade.width = 190;
    this.shade.height = 40;
  }

  update(seconds: number): void {
    const v = Math.max(-0.4, Math.min(0.4, this.spring.update(seconds)));
    this.body.scale.set(1 + v, 1 - v);
    this.body.y = -this.lift;
    this.body.rotation = this.lift / 900;
    this.shade.alpha = 0.9 - this.lift / 260;
  }
}

/** Rail, gates, toy-house tunnel, pads and bumper of a slide round. */
export class Track extends Container {
  readonly cover = new Container();
  /** The cushion squeezes and swings back. */
  readonly bumperSpring = new Spring(340, 9);
  /** The plank gives a little under a landing ball. */
  readonly sag = new Spring(420, 11);
  readonly greens = [new Gate('pane', 0x2dffb4), new Gate('pane', 0x2dffb4)];
  readonly red = new Gate('pane_red', 0xff5a40);
  private bumper = sprite('bumper');
  private top = new Container();
  private ground = shadow();
  private legs = [sprite('leg'), sprite('leg')];
  private plank = sliced('plank', 60, 20);
  private pad = sprite('boost');
  private portals = [sprite('portal_in'), sprite('portal_out')];
  private house = sprite('houseL');
  private ribbon = sprite('ribbon');
  private flag = sprite('flag');
  private houseAt = 0;
  private clock = 0;

  constructor() {
    super();
    this.top.addChild(this.plank, ...this.greens, this.red, ...this.portals, this.bumper, this.pad);
    this.addChild(this.ground, ...this.legs, this.top);
    this.cover.addChild(this.house, this.ribbon, this.flag);
    this.portals.forEach((p) => { p.y = -58; });
  }

  /** `widths` are the real hit windows at the ball's speed, so what you see is what is judged. */
  draw(round: SlideRoundConfig, width: number, widths: number[], legs: number): void {
    const over = 48;
    this.plank.position.set(-over - 16, -32);
    this.plank.width = width + over * 2 + 32;
    this.ground.position.set(width / 2, legs + 2);
    this.ground.width = width * 1.35;
    this.ground.height = 70;
    this.ground.alpha = 0.75;
    this.legs.forEach((leg, i) => {
      leg.position.set(width * (i ? 0.93 : 0.07), 8);
      leg.scale.set(1.25, legs / 134);
    });
    this.bumper.visible = !!round.bumper;
    this.bumper.position.set(width + BALL_RADIUS + 10, 0);
    this.pad.visible = !!round.pad;
    if (round.pad) {
      this.pad.texture = texture(round.pad.kind);
      this.pad.position.set(round.pad.at * width, 0);
    }
    this.portals.forEach((portal, i) => {
      portal.visible = !!round.portals;
      if (round.portals) portal.x = (i ? round.portals.out : round.portals.in) * width;
    });
    this.greens.forEach((gate, i) => {
      gate.visible = i < round.gates.length;
      gate.gap = widths[i] ?? 0;
      gate.x = (round.gates[i]?.at ?? 0) * width;
    });
    this.red.visible = round.decoy !== undefined;
    this.red.gap = widths[0];
    this.red.x = (round.decoy ?? 0) * width;

    this.cover.visible = !!round.tunnel;
    if (round.tunnel) {
      const span = (round.tunnel.to - round.tunnel.from) * width;
      const [name, size] = ([['houseXS', 200], ['houseS', 295], ['houseL', 430]] as [ArtName, number][]).reduce((a, b) => (Math.abs(Math.log(span / b[1])) < Math.abs(Math.log(span / a[1])) ? b : a));
      this.house.texture = texture(name);
      this.houseAt = round.tunnel.from * width + span / 2;
      this.house.position.set(this.houseAt, 9);
      this.house.scale.x = span / size;
      this.ribbon.y = 9;
      this.ribbon.scale.x = widths[0] / 100;
      this.showGate(round.gates[0].at * width);
    }
  }

  /** The gate shows through the roof as a green ribbon and a flag. `shift` moves the whole house. */
  showGate(x: number, shift = 0): void {
    this.ribbon.x = x;
    this.flag.position.set(x, -190);
    this.house.x = this.houseAt + shift;
  }

  /** A lower house in landscape keeps its flag clear of the title. */
  set low(value: boolean) {
    this.cover.scale.y = value ? 0.8 : 1;
    this.flag.scale.set(value ? 0.62 : 1, value ? 0.7 : 1);
  }

  reset(): void {
    for (const spring of [this.bumperSpring, this.sag, this.red.spring, ...this.greens.map((g) => g.spring)]) spring.reset();
  }

  update(seconds: number): void {
    this.clock += seconds;
    const squeeze = Math.max(-0.35, Math.min(0.5, this.bumperSpring.update(seconds)));
    this.bumper.scale.set(1 - squeeze, 1 + squeeze * 0.45);
    this.bumper.rotation = squeeze * 0.12;
    this.top.y = this.sag.update(seconds) * 14;
    this.portals.forEach((p, i) => p.scale.set(1 + 0.04 * Math.sin(this.clock * 5 + i * 2), 1 - 0.04 * Math.sin(this.clock * 5 + i * 2)));
    for (const gate of [...this.greens, this.red]) gate.update(seconds);
  }
}

/** The felt box the ball bounces around in during the "where was it" round. */
export class Arena extends Container {
  private ground = shadow();
  private box = sliced('arena', 80);

  constructor() {
    super();
    this.addChild(this.ground, this.box);
  }

  draw(w: number, h: number): void {
    // Ball radius, wooden rim, then the empty margin of the render.
    const edge = BALL_RADIUS + 2 + 28 + 20;
    this.box.position.set(-edge, -edge);
    this.box.width = w + edge * 2;
    this.box.height = h + edge * 2;
    this.ground.position.set(w / 2 + 6, h / 2 + 26);
    this.ground.width = (w + edge * 2) * 1.32;
    this.ground.height = (h + edge * 2) * 1.36;
    this.ground.alpha = 0.8;
  }
}
