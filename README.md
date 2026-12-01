# Emberfall — a survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/chenlinxi890-spec/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/chenlinxi890-spec/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberfall is an original, complete survival game that plays offline in a
desktop browser from its own files. You wake in a valley at dawn with
nothing but a cloak. Gather wood and stone, craft an axe, a spear and a
campfire, eat what you find — and when night falls, keep the fire alive,
because the wolves hunt in the dark.

## How it plays

- **Gather → craft → survive.** Chop pines, mine boulders, pick berries and
  mushrooms, gather fiber. Craft a campfire, torch, stone axe, wooden spear,
  log walls and a shelter; roast raw meat at a lit fire.
- **Four needs.** Health, hunger, stamina and warmth. Warmth drains after
  dark and in the rain; a lit campfire (or a shelter) brings it back. Starve
  or freeze and your health drains with it.
- **Day and night.** A 4-minute day cycle with dawn, dusk and deep night.
  Rabbits graze by day; wolves stalk the treeline at dusk and hunt after
  dark. They keep their distance from firelight — unless you wander from it.
- **Weather.** Clear skies, overcast, rain (which hurries your fire down)
  and fog, drifting on their own schedule.
- **Everything is original.** All art is drawn in code and all sound is
  synthesized with WebAudio — no image, audio or font files ship with the
  game, so it runs with zero network requests.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move (Shift to sprint) |
| Mouse | Click to chop, mine, pick, or strike with your spear |
| C | Crafting menu |
| F | Feed the campfire (5 wood) or relight it (1 wood) |
| Q / 4 / 5 | Eat berries / cooked meat |
| 1–5 | Hotbar slots |
| M | Mute |
| Esc | Pause |

## Run it

```sh
open game/index.html
```

Or serve the folder and open it in a desktop browser:

```sh
python3 -m http.server --directory game 8123
# open http://127.0.0.1:8123/
```

No build step, no dependencies, no network. `?shot=start|gather|dusk|night`
opens one of the four staged scenes used for the screenshots, and `?seed=N`
rebuilds the valley from a fixed seed. `?test=1` runs a scripted play-through
(move, chop, craft, place, eat, fight, survive a night) and reports the
result in the page title.

## Layout

```
main.ts            the make.fun hand-in program (copies game/ + screenshots/,
                   writes dossier.json)
vendor/            makefun-game.ts, copied from the kit unchanged
game/
  index.html       the page; a single 1280x720 canvas
  src/
    config.js      every tunable number (balance, recipes, costs)
    random.js      seeded RNG and terrain noise
    world.js       terrain, weather, the clock, fires, survival needs
    entities.js    the survivor, wolves, rabbits — movement, AI, combat
    input.js       keyboard and mouse
    audio.js       synthesized sound effects and fire ambience
    render.js      all drawing: valley, creatures, firelight, HUD
    shots.js       the four staged screenshot scenes
    selftest.js    scripted play-through (?test=1)
    main.js        the loop, screens, crafting, placement, camera
screenshots/      four real renders of the game's own code
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=chenlinxi890-spec&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
