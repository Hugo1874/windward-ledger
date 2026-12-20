# Windward Ledger

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Hugo1874/windward-ledger/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Hugo1874/windward-ledger/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

An original static-browser flight game about reading weather, spending fuel carefully and bringing a small
twin-pusher courier home across a broken island chain.

## Play

```sh
node serve.ts
```

Open `http://localhost:8080` in a desktop browser. Fly with `W/S` pitch, `A/D` bank, `Shift/Ctrl` throttle,
`Space` boost, mouse drag or wheel, `C` camera and `P` pause. Choose one of three sorties with `1`, `2`, `3`.

The game is plain static files under `game/`, with no network requests, build step, or external assets.
`main.ts` writes the playable files, screenshots and `dossier.json` to `MAKEFUN_OUTPUT_DIR` (or `/output`).
