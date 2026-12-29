# Blink

A one-tap HTML5 playable ad about not losing sight of the ball.

**[Play it in the browser](https://ertugrul96.github.io/blink-playable/)**

![Blink gameplay](docs/preview.gif)

A lamp with an eye lights up a toy room. A marble rolls towards a green gate, and you tap when it gets there. Then the marble goes through a tunnel. Then the lamp blinks and the room goes dark.

There are five rounds and a full run takes about 30 seconds. A tap is judged in milliseconds, and every round tells you how early or late you were.

> Hint: the cat can see in the dark.

## Built with

PixiJS 8, TypeScript and Vite. All art is drawn in code and all sound is synthesised, so there are no image or audio files. The build is **one HTML file of about 650 kB** (205 kB gzipped), which fits the usual 2 to 5 MB limit of ad networks.

## Things worth a look

- **Fair timing.** A tap usually lands between two frames. The game adds the gap between the last frame and the input event, so judgement is finer than the frame rate. See `race()` in [`game.ts`](src/game/game.ts).
- **What you see is what is judged.** The width of the green gate is worked out from the real hit window and the speed of the ball.
- **Rules are pure functions.** Movement and scoring live in [`src/logic`](src/logic) without any rendering code. The tests also check that each round in the config is fair, for example that the player sees the speed pad before the light goes out.
- **Any screen, any moment.** Animations change offsets, never positions, so the game can be resized or rotated in the middle of a round. The layout follows its container with a `ResizeObserver`.
- **No dead ends.** Each miss widens the hit window, and after two misses the game moves on.
- **Ready for ad networks.** [`sdk.ts`](src/ad/sdk.ts) waits for MRAID `viewable` and uses the exit call of MRAID, Meta or Google. It pauses when hidden, starts sound only after a tap, and runs without `eval`.

## Run it

```bash
npm install
npm run dev      # local server
npm test         # logic and round checks
npm run build    # dist/index.html, a single file
```

Open the page with `#autoplay` to watch it play itself. Rounds, speeds and hit windows are in [`config.ts`](src/config.ts).
