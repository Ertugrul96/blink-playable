// Lets Pixi run under a strict content policy, which some ad networks enforce.
import 'pixi.js/unsafe-eval';
import fontUrl from '@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2?inline';
import { whenViewable } from './ad/sdk';
import { LEVELS } from './logic/levels';
import { Game } from './game/game';
import { loadArt } from './view/art';
import { Stage } from './view/stage';

async function loadFont(): Promise<void> {
  try {
    document.fonts.add(await new FontFace('Bowlby One', `url(${fontUrl})`).load());
  } catch { /* The fallback font is fine. */ }
}

async function boot(): Promise<void> {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = new Stage(calm);
  await Promise.all([stage.init(document.getElementById('game')!), loadArt(), loadFont(), whenViewable()]);
  const link = document.getElementById('cta') as HTMLAnchorElement;
  // #ad plays the short cut, #level=37 jumps to a level and #autoplay lets it play itself.
  const hash = new URLSearchParams(location.hash.slice(1));
  const level = Number(hash.get('level'));
  await new Game(stage, {
    mode: import.meta.env.VITE_AD || hash.has('ad') ? 'ad' : 'full',
    startLevel: level >= 1 && level <= LEVELS.length ? Math.floor(level) - 1 : undefined,
    autoplay: hash.has('autoplay'),
    calm,
    link,
  }).run();
}

void boot();
