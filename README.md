# Dustline Survey

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/tuyullsxx3-prog/space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/tuyullsxx3-prog/space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A surface-rover survey game on the far side of planet Keita-3b. You are
the rover **Mote**: drive across dusty ridges, scan 12 anomaly sites,
bank ice, ore and biosign samples, and bring the atlas home to the
lander before the 12-sol window closes.

- **Drive** with ← → or A / D (on-screen pads work too). Hills cost
  battery; night costs more.
- **Scan** a site by stopping close and holding E (or SCAN). A scan
  takes 2 seconds and logs the discovery.
- **Battery** recharges at solar beacons — and banking samples there
  keeps them safe if you need a rescue.
- **Regions** chart one after another: finish a region to reveal the
  next. Outer sites pay more, but the dark route costs more battery.
- **Win** by logging all 12 sites and returning to the lander. Three
  rescues, or the end of sol 12, ends the run.

## Play

Serve `game/` with any static server and open `index.html`, for
example:

```sh
cd game && python3 -m http.server 8080
```

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the kit's `buildDossier`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entry for the make.fun competition
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
