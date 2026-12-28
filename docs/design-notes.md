# Design notes — Rickshaw Rush

## Idea

A one-more-ride arcade dodger with a distinctly Pakistani street feel:
a green truck-art rickshaw, decorated trucks with floral medallions and
"HORN OK" panels, chai and biryani billboards, palms, and a clock-tower
skyline. Everything is drawn with canvas paths at runtime — the game ships
no sprite images, which keeps it instant to load and easy to restyle.

## Palette

| Role | Day | Sunset |
|---|---|---|
| Sky | `#6ec1e8 → #d8f2fb` | `#3b2a63 → #c94f6d → #ffb35c` |
| Rickshaw green | `#0e9a6c` / `#0a6e4e` | same, headlight cone added |
| Accent amber | `#f2a81d` | `#ffd94d` |
| Road | `#565d66 → #3d434b` | `#3a3f52 → #262a3a` |

The page around the game uses a warm paper background with the same green
and amber, so the site and the game read as one brand.

## Fairness tuning

- **Escape lane guarantee** — the spawner refuses to place a vehicle if it
  would block the last free lane near the spawn row (`chooseSpawnLane`).
- **Collision shrink (0.72)** — hitboxes are smaller than the artwork, so
  visual grazes feel generous instead of cheap.
- **Near-miss window** — passing with a lateral gap under 0.045 of the road
  width scores, rewarding brave lines without requiring pixel perfection.
- **Combo risk/reward** — chai and near misses raise the multiplier to ×8;
  a shield save resets it to ×1, so safety costs score.
- **Difficulty curve** — spawn interval tightens from 1.15s to 0.42s and
  cruise speed rises with distance, both capped so late game stays playable.

All of the above lives in `src/logic.js` and is covered by `tests/`, so
tuning changes are verified rather than guessed.

## Accessibility

- Full keyboard play, visible focus ring on the canvas, pause on tab hide.
- Touch drag steering plus large on-screen buttons on coarse pointers.
- Sound is off by default and never required; score events are shown as
  floating text, not only played as audio.
