import { Container, Graphics, Sprite } from 'pixi.js';
import type { SlideRoundConfig } from '../config';
import { light, rolling, sliced, sprite, texture, type ArtName } from './art';

export const BALL_RADIUS = 37;

function shadow(parent?: Container): Sprite {
  const s = sprite('shadow', parent);
  s.tint = 0x2a0c14;
  return s;
}

/** A glass marble. It rolls through 36 rendered angles while the light on it stands still. */
export class Ball extends Container {
  readonly shadow = new Container();
  private frames;
  private body;

  constructor(kind: 'marble' | 'blue' = 'marble') {
    super();
    this.frames = rolling(kind);
    this.body = new Sprite(this.frames[0]);
    this.addChild(this.body);
    const soft = shadow(this.shadow);
    soft.width = 104;
    soft.height = 26;
    soft.alpha = 0.95;
    // Glass throws a little of its own colour on the wood.
    const caustic = light('glow', kind === 'marble' ? 0xff4a20 : 0x3f7bff, 0.55, this.shadow);
    caustic.width = 84;
    caustic.height = 18;
    caustic.y = 3;
  }

  /** Rolls without slipping: the angle comes straight from the distance covered. */
  roll(distance: number): void {
    const turn = distance / (2 * Math.PI * BALL_RADIUS);
    this.body.texture = this.frames[Math.floor((((turn % 1) + 1) % 1) * this.frames.length)];
  }
}

/** A pane of glass between two brass posts. */
class Gate extends Container {
  private pane;
  private posts = [sprite('post'), sprite('post')];

  constructor(name: 'pane' | 'pane_red', tint: number) {
    super();
    this.pane = sprite(name);
    this.pane.alpha = 0.88;
    const floor = light('glow', tint, 0.6);
    floor.scale.set(1.5, 0.35);
    const line = new Graphics().roundRect(-3, -120, 6, 118, 3).fill({ color: 0xfffbe8, alpha: 0.95 });
    this.addChild(floor, this.pane, line, ...this.posts);
  }

  set gap(width: number) {
    this.pane.scale.x = width / 114;
    this.posts[0].x = -width / 2;
    this.posts[1].x = width / 2;
  }
}

/** Rail, gates, toy-house tunnel, pads and bumper of a slide round. */
export class Track extends Container {
  readonly cover = new Container();
  readonly bumper = sprite('bumper');
  private ground = shadow();
  private legs = [sprite('leg'), sprite('leg')];
  private plank = sliced('plank', 60, 20);
  private pad = sprite('boost');
  private green = new Gate('pane', 0x2dffb4);
  private red = new Gate('pane_red', 0xff5a40);
  private house = sprite('houseL');
  private ribbon = sprite('ribbon');
  private flag = sprite('flag');

  constructor() {
    super();
    this.addChild(this.ground, ...this.legs, this.plank, this.green, this.red, this.bumper, this.pad);
    this.cover.addChild(this.house, this.ribbon, this.flag);
  }

  /** `gate` is the real hit window at the ball's speed, so what you see is what is judged. */
  draw(round: SlideRoundConfig, width: number, gate: number, legs: number): void {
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
    this.green.gap = gate;
    this.red.gap = gate;
    this.red.visible = round.decoy !== undefined;
    this.red.x = (round.decoy ?? 0) * width;

    this.cover.visible = !!round.tunnel;
    if (round.tunnel) {
      const span = (round.tunnel.to - round.tunnel.from) * width;
      const [name, size] = ([['houseXS', 200], ['houseS', 295], ['houseL', 430]] as [ArtName, number][]).reduce((a, b) => (Math.abs(Math.log(span / b[1])) < Math.abs(Math.log(span / a[1])) ? b : a));
      this.house.texture = texture(name);
      this.house.position.set(round.tunnel.from * width + span / 2, 9);
      this.house.scale.x = span / size;
      this.ribbon.y = 9;
      this.ribbon.scale.x = gate / 100;
    }
    this.moveGate(round.target * width);
  }

  /** The gate shows through the roof as a green ribbon and a flag. */
  moveGate(x: number): void {
    this.green.x = this.ribbon.x = x;
    this.flag.position.set(x, -190);
  }

  /** A lower house in landscape keeps its flag clear of the title. */
  set low(value: boolean) {
    this.cover.scale.y = value ? 0.8 : 1;
    this.flag.scale.set(value ? 0.62 : 1, value ? 0.7 : 1);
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
