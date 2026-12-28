# 🛺 Rickshaw Rush — Karachi Traffic Game

**▶ Play now: https://faryal-anum.github.io/rickshaw-rush-karachi/**

Weave a truck-art rickshaw through Karachi traffic. Dodge cars, buses, rival
rickshaws and decorated trucks, collect coins and chai, chain near-miss combos
up to ×8, and grab a shield before the road gets busy. One crash ends the ride —
how far can you get?

![Rickshaw Rush preview art](assets/hero.png)

## How to play

| Input | Action |
|---|---|
| `←` `→` or `A` `D` | Steer |
| `Shift` | Boost (faster distance, faster trouble) |
| `Space` | Pause / resume |
| Touch drag or on-screen buttons | Steer and boost on mobile |

- **Coins** score 10, **chai** 25, a clean **near miss** 40 — all multiplied by
  your combo, which grows with every chai and near miss up to ×8.
- A **shield** pickup saves you from one crash (and resets your combo).
- Traffic density and speed rise with distance; the spawn logic always leaves
  at least one escape lane open, so every crash is your fault. 🙂
- Toggle **sunset mode** for headlights and lit windows, and optional engine
  sound. Your best score is kept in your browser only.

## Why this exists

A small, complete, playable game that shows the other half of my work:
software engineering *and* graphic design. Every vehicle, palm, billboard and
the clock-tower skyline is drawn in code on an HTML canvas — there are no image
sprites in the game itself. The decorated truck backs and the rickshaw's rear
panel are a nod to Pakistani truck art.

## Tech

- Vanilla **HTML + CSS + JavaScript**, zero dependencies, no build step —
  GitHub Pages serves it as-is.
- `src/logic.js` — pure, DOM-free game rules: seeded RNG, lane geometry,
  fair-shrink collisions, near-miss detection, escape-lane spawn selection,
  difficulty curve and combo scoring.
- `src/game.js` — canvas renderer (day/sunset palettes, particles, floating
  score popups, screen shake), input (keyboard, touch, drag) and WebAudio
  sound effects.
- `tests/` — 13 Node tests: rule coverage plus a headless render smoke test that runs real menu/playing/sunset frames.

## Run locally

```bash
git clone https://github.com/faryal-anum/rickshaw-rush-karachi.git
cd rickshaw-rush-karachi
# any static server works, e.g.
python3 -m http.server 8000
# then open http://localhost:8000
```

Run the tests (Node 18+):

```bash
node --test tests/logic.test.js tests/render-smoke.test.js
```

## Project layout

```
index.html          page shell, HUD card, touch controls
styles.css          page design system
src/logic.js        pure tested game rules
src/game.js         canvas rendering, input, audio
tests/              Node unit tests for the rules
assets/             preview artwork (README hero + social card)
docs/               design notes
```

## Design notes

See [docs/design-notes.md](docs/design-notes.md) for the palette, the
truck-art motifs, and how fairness (escape lanes, collision shrink, combo
risk/reward) was tuned.

## License

MIT — see [LICENSE](LICENSE).

---

Built by [Faryal Anum](https://github.com/faryal-anum) — Software Engineer &
Graphic Designer. If the ride made you smile, a ⭐ helps other people find it.
