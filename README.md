# Blink

A one-tap HTML5 game about not losing sight of the ball. 100 levels, one HTML file, PixiJS and TypeScript.

**[Play it in the browser](https://ertugrul96.github.io/blink-playable/)** or watch the [30-second ad version](https://ertugrul96.github.io/blink-playable/#ad)

![Blink gameplay](docs/preview.gif)

A lamp with an eye lights up a toy room. A marble rolls towards a green gate, and you tap when it gets there. Then the lamp blinks and the room goes dark.

Every ten levels add a new trick: speed pads, a bumper that sends the ball back, red trap gates, a second marble, gates that move. A tap is judged in milliseconds, and the game tells you how early or late you were.

> Hint: the cat can see in the dark.

![Rooms from later chapters](docs/rooms.webp)

## Things worth a look

- **100 levels that are all checked.** Levels come from a seeded generator, so level 37 is the same for everybody. The tests build every one of them and check that it is fair: the ball really meets the gate, the hit window fits on the track, the red gate keeps its distance, and a speed pad is visible before the light goes out. See [`levels.ts`](src/logic/levels.ts) and [`logic.test.ts`](tests/logic.test.ts).
- **Fair timing.** A tap usually lands between two frames. The game adds the gap between the last frame and the input event, so judgement is finer than the frame rate. See `race()` in [`game.ts`](src/game/game.ts).
- **What you see is what is judged.** The width of the green gate is worked out from the real hit window and the speed at which ball and gate meet, even when the gate moves.
- **Art from Blender scripts.** Every model is built and lit in Python, rendered with Cycles and packed into one atlas. The marble rolls through 36 rendered angles while the light on it stands still. See [`art`](art).
- **Any screen, any moment.** Animations change offsets, never positions, so the game can be resized or rotated in the middle of a round.
- **No dead ends.** Each miss widens the hit window a little.
- **Ready for ad networks.** [`sdk.ts`](src/ad/sdk.ts) waits for MRAID `viewable` and uses the exit call of MRAID, Meta or Google. The build is a single file of about 1.7 MB. It pauses when hidden, starts sound only after a tap, and runs without `eval`.

## Run it

```bash
npm install
npm run dev        # local server
npm test           # logic, and a fairness check for every level
npm run build      # the full game: dist/index.html
npm run build:ad   # the five-round ad: dist-ad/index.html
```

| Link ending | What it does |
| --- | --- |
| `#level=41` | Starts at that level |
| `#ad` | Plays the short ad version |
| `#autoplay` | The game plays itself. Combine it: `#level=41&autoplay` |

Hit windows and the ad rounds are in [`config.ts`](src/config.ts).

To render the art again you need the `bpy`, `numpy` and `pillow` Python packages:

```bash
python art/render.py              # every sprite, or name the ones you want
python art/pack.py src/assets     # atlas and room backdrops
```
