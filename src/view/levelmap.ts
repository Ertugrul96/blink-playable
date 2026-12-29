import { Container, Graphics, Sprite } from 'pixi.js';
import type { Progress } from '../core/progress';
import { LEVELS } from '../logic/levels';
import { sliced, sprite, texture } from './art';
import { engraved, IconButton, label } from './hud';
import type { Layout } from './stage';


interface Tile { box: Container; face: Sprite; number: ReturnType<typeof engraved>; stars: Sprite[] }

/** The level map, on a felt board. */
export class LevelMap extends Container {
  private dim = new Graphics();
  private board = sliced('arena', 80);
  private heading = label(44);
  private close = new IconButton('icon_close', () => this.onClose());
  private tiles: Tile[] = [];
  private layout!: Layout;

  constructor(private readonly progress: Progress, private readonly onPick: (level: number) => void, private readonly onClose: () => void) {
    super();
    this.visible = false;
    this.heading.style.wordWrap = false;
    this.dim.eventMode = 'static';
    this.dim.on('pointerdown', (event) => event.stopPropagation());
    this.addChild(this.dim, this.board, this.heading);
    for (let i = 0; i < LEVELS.length; i++) this.tiles.push(this.createTile(i));
    this.heading.text = 'Thirty tricks';
    this.addChild(this.close);
  }

  open(): void {
    this.visible = true;
    this.refresh();
  }

  place(layout: Layout): void {
    this.layout = layout;
    const { w, h, tall } = layout;
    this.dim.clear().rect(-60, -60, w + 120, h + 120).fill({ color: 0x0d0a1a, alpha: 0.78 });
    const columns = tall ? 5 : 10;
    const rows = LEVELS.length / columns;
    const cell = Math.min((w - 150) / columns, tall ? (h - 420) / rows : 112);
    const boardW = cell * columns + 130;
    const boardH = cell * rows + 130;
    const top = tall ? (h - boardH) / 2 + 40 : 160;
    this.board.position.set((w - boardW) / 2, top);
    this.board.width = boardW;
    this.board.height = boardH;
    this.heading.position.set(w / 2, top - 46);
    this.fitHeading();
    this.tiles.forEach(({ box }, i) => {
      box.position.set(w / 2 + ((i % columns) - (columns - 1) / 2) * cell, top + 65 + (Math.floor(i / columns) + 0.5) * cell);
      box.scale.set((cell * 0.94) / 88);
    });
    this.close.position.set(w - 68, 60);
  }

  private createTile(index: number): Tile {
    const box = new Container();
    const face = sprite('tile_locked', box);
    const number = engraved(30);
    number.y = -7;
    box.addChild(number);
    const stars = [-1, 0, 1].map((side) => {
      const star = sprite('star', box);
      star.position.set(side * 21, side ? 25 : 28);
      star.scale.set(0.26);
      return star;
    });
    box.eventMode = 'static';
    box.on('pointertap', () => {
      if (index <= this.progress.next) this.onPick(index);
    });
    this.addChild(box);
    return { box, face, number, stars };
  }

  private fitHeading(): void {
    this.heading.scale.set(1);
    this.heading.scale.set(Math.min(1, (this.layout.w * 0.86) / this.heading.width));
  }

  private refresh(): void {
    const { progress } = this;
    this.tiles.forEach(({ box, face, number, stars }, level) => {
      const open = level <= progress.next;
      const won = progress.of(level);
      face.texture = texture(won ? 'tile_done' : open ? 'tile_open' : 'tile_locked');
      number.text = open ? String(level + 1) : '';
      number.y = won ? -9 : -2;
      box.cursor = open ? 'pointer' : 'default';
      stars.forEach((star, s) => { star.visible = s < won; });
    });
  }
}
