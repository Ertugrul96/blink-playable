// Lets Pixi run under a strict content policy, which some ad networks enforce.
import 'pixi.js/unsafe-eval';
import fontUrl from '@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2?inline';
import { whenViewable } from './ad/sdk';
import { Game } from './game/game';
import { Stage } from './view/stage';

async function loadFont(): Promise<void> {
  try {
    document.fonts.add(await new FontFace('Bowlby One', `url(${fontUrl})`).load());
  } catch { /* The fallback font is fine. */ }
}

async function boot(): Promise<void> {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = new Stage(calm);
  await Promise.all([stage.init(document.getElementById('game')!), loadFont(), whenViewable()]);
  const link = document.getElementById('cta') as HTMLAnchorElement;
  await new Game(stage, { autoplay: location.hash === '#autoplay', calm, link }).run();
}

void boot();
