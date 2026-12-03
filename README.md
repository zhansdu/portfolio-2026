# Zhan Zhaksylyk — portfolio

Vue 3 + TypeScript + Vite. No UI kit; every effect is canvas or CSS.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
```

## Page flow
Built from the 2024 design (`../portfolio`), finished.

The idea: the site is a wall with energy wires behind it. `src/hex/HexWires.ts` draws the tall-hexagon
wires (same geometry as the old `hexagons.svg`) with pulses of lightning running through them; each pulse
has a colour and the wires keep it after it passes.

1. `PulseHero` - light runs around the center box, then the pulses build the wires. Forever.
2. `StorySection` - "THIS website" stays pinned, the black "WHAT DA HAIL" screen drops over it and stays,
   then the letters screen comes on top: letters pop up at random spots, fly into
   "AM I A FRONTEND DEVELOPER ?", only N + O stay -> "NO." -> software engineer. At the end everything drops.
3. `ProjectsGame` - retro pixel world (rendered small, snapped to a palette in `src/game/pixel.ts`, scaled up).
   Projects are clouds. Scroll = samurai runs. Any letter starts the game: the world becomes endless,
   blocks show up, spiders attack, one bite = dead. Holding Ctrl / Space / X swings forever through 5 moves.
   Scrolling (or Esc) leaves the game.
4. `SiteFooter` (#contact).

`CrackField` / `HexCrack` put a random number of cracks at random places (about, hail screen, footer, reviews)
where you can see the wires through the wall.

Always on screen: `NavBar`, `ScrollBar` (custom vertical scrollbar), `RateDrawer` (white "Hi! Rate me please" tab
with the green button). `/reviews` lists the reviews.

## Backend later
All review I/O goes through `ReviewService` in `src/services/reviews.ts`.
It currently uses localStorage. Write an `HttpReviewService` with the same two methods
(`list`, `submit`) and swap the `reviewService` export — nothing else changes.

## Text / i18n
All copy is in `src/locales/en.ts` (vue-i18n). Add `ru.ts` / `kz.ts` and register them in `src/i18n.ts`.
