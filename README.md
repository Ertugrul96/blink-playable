# Blink

A one-tap HTML5 game about not losing sight of the ball. 30 levels, 30 different tricks, one HTML file, PixiJS and TypeScript.

**[Play it in the browser](https://ertugrul96.github.io/blink-playable/)** or watch the [30-second ad version](https://ertugrul96.github.io/blink-playable/#ad)

![Blink gameplay](docs/preview.gif)

A lamp with an eye lights up a toy room. A marble rolls towards a green gate, and you tap when it gets there. Then the lamp blinks and the room goes dark.

That is level three. After that every level has its own idea: a shell game with toy cups, a ball that bounces, portals, a gate that trades places with a red one, a house that runs away, a ball that changes its mind. A tap is judged in milliseconds, and the game tells you how early or late you were.

> Hint: the cat can see in the dark.

![Rooms from later chapters](docs/rooms.webp)

## Things worth a look

- **Levels are data, and every one is checked.** A level describes what the ball does as a list of legs: roll to, wait, jump. Turning round, portals and pauses need no special code. The tests play each level and check that it is fair: the hit window fits on the track, red keeps its distance, trades are done before they matter, and no trick is used twice. See [`levels.ts`](src/logic/levels.ts) and [`logic.test.ts`](tests/logic.test.ts).
- **Everything is on springs.** Ball, gates, cushion, plank, lamp and cat share one small [`Spring`](src/core/spring.ts). Hits add up instead of restarting an animation, and it stays stable when a phone drops frames.
- **Fair timing.** A tap usually lands between two frames. The game adds the gap between the last frame and the input event, so judgement is finer than the frame rate. See `race()` in [`game.ts`](src/game/game.ts).
- **What you see is what is judged.** Turns are rounded off for the eye, but the picture is exact wherever a tap counts. The width of the green gate is worked out from the real hit window and the speed at which ball and gate meet, even when the gate moves.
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
| `#level=12` | Starts at that level |
| `#ad` | Plays the short ad version |
| `#autoplay` | The game plays itself. Combine it: `#level=12&autoplay` |

Hit windows and tuning values are in [`config.ts`](src/config.ts).

To render the art again you need the `bpy`, `numpy` and `pillow` Python packages:

```bash
python art/render.py              # every sprite, or name the ones you want
python art/pack.py src/assets     # atlas and room backdrops
```
