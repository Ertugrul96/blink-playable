import { Container, FillGradient, ImageSource, NineSliceSprite, Rectangle, Sprite, Texture } from 'pixi.js';
import atlas from '../assets/atlas.json';
import atlasUrl from '../assets/atlas.webp?inline';
import room0 from '../assets/room0.webp?inline';
import room1 from '../assets/room1.webp?inline';
import room2 from '../assets/room2.webp?inline';
import room3 from '../assets/room3.webp?inline';
import room4 from '../assets/room4.webp?inline';

export type ArtName = keyof typeof atlas.frames;

/** The backdrop is 2304 units wide, and its skirting board meets the floor at this line. */
export const ROOM = { width: 2304, height: 1760, floor: 1310 };

const textures = new Map<string, Texture>();
const rooms: Texture[] = [];

async function load(url: string, resolution: number): Promise<ImageSource> {
  const image = new Image();
  image.src = url;
  await image.decode();
  // Mipmaps keep small screens from shimmering when the art is scaled down.
  return new ImageSource({ resource: image, resolution, autoGenerateMipmaps: true, scaleMode: 'linear' });
}

/** All art is rendered in Blender (see /art) and packed so that one texture unit is one game unit. */
export async function loadArt(): Promise<void> {
  const [sheet, ...backdrops] = await Promise.all([load(atlasUrl, atlas.ppu), ...[room0, room1, room2, room3, room4].map((url) => load(url, 0.8))]);
  for (const [name, [x, y, w, h, ax, ay]] of Object.entries(atlas.frames)) {
    const frame = new Rectangle(x / atlas.ppu, y / atlas.ppu, w / atlas.ppu, h / atlas.ppu);
    textures.set(name, new Texture({ source: sheet, frame, defaultAnchor: { x: ax, y: ay } }));
  }
  rooms.push(...backdrops.map((source) => new Texture({ source })));
}

export const texture = (name: ArtName): Texture => textures.get(name)!;
export const backdrop = (index: number): Texture => rooms[index % rooms.length];

/** The 36 frames of a rolling marble, 10 degrees apart. */
export const rolling = (kind: 'marble' | 'blue'): Texture[] =>
  Array.from({ length: 36 }, (_, i) => texture(`${kind}${String(i).padStart(2, '0')}` as ArtName));

export function sprite(name: ArtName, parent?: Container): Sprite {
  const s = new Sprite(texture(name));
  parent?.addChild(s);
  return s;
}

/** A sprite that adds light instead of covering what is behind it. */
export function light(name: ArtName, tint: number, alpha: number, parent?: Container): Sprite {
  const s = sprite(name, parent);
  Object.assign(s, { tint, alpha, blendMode: 'add' });
  return s;
}

/** Stretches the middle and keeps the ends, so planks and frames fit any width. */
export function sliced(name: ArtName, side: number, cap = side): NineSliceSprite {
  const s = new NineSliceSprite({ texture: texture(name), leftWidth: side, rightWidth: side, topHeight: cap, bottomHeight: cap });
  s.anchor.set(0);
  return s;
}

export const GOLD = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: 'local', colorStops: [
    // The gradient starts over on every line. The tails of the line above reach into this first bit, so it stays gold.
    { offset: 0, color: '#ffc766' }, { offset: 0.28, color: '#ffc766' }, { offset: 0.29, color: '#fffbea' },
    { offset: 0.64, color: '#ffeec2' }, { offset: 1, color: '#ffc766' },
  ] });
