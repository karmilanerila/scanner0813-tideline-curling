# Tideline Curling — read the melt, call the shot

[![make.fun bounty](https://make.fun/badges/bounty/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![make.fun rank](https://make.fun/badges/rank/best-curling-game-20261228-2125/karmilanerila/scanner0813-tideline-curling.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![make.fun reward](https://make.fun/badges/reward/best-curling-game-20261228-2125/karmilanerila/scanner0813-tideline-curling.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete, original curling game for the desktop browser, built for the
[make.fun curling bounty](https://make.fun/bounty/best-curling-game-20261228-2125).
Four ends, six stones a side, against an AI skip that reads the house and calls
draws, guards, takeouts and freezes. The ice is alive: three melt lanes change
every end, sweeping polishes a fast lane behind your brush, and every shot you
call before throwing (draw / guard / takeout / freeze) earns its own point.
Closest stone scores the end; the hammer throws last and passes to the team
that did not score.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
the printed address). No network, no assets, no build step.

- Mouse aims (the dotted line shows the curl), hold + release throws
- Q/E sets in/out spin, 1–4 calls the shot
- While your stone slides, hold mouse or SPACE and brush ahead of it to sweep
  it farther and straighter — watch the polished brush trail
- P pause, R restart, M mute

## Structure

- `game/index.html` + `game/src/{main,physics,ai,audio}.js` — the game
- `main.ts` — Node 22 entry that hands in `game/`, `screenshots/` and the dossier
- `vendor/makefun-game.ts` — make.fun kit library, unchanged
- `screenshots/` — real renders of the game (1280×720)

SPDX-License-Identifier: MIT

Built with an AI coding agent for make.fun — https://make.fun/?ref=h379tqrk
