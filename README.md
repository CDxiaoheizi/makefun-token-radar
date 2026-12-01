# makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/CDxiaoheizi/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/CDxiaoheizi/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a sealed DefiLlama snapshot, finds every protocol that has no token yet, and ranks them by implied launch value. The model (radar-2) values each protocol at its own category's traded market-cap/TVL multiple — calibrated from the snapshot's token-bearing protocols — adjusted for 7-day momentum and maturity, and adds a 12-month launch probability and the expected airdrop value of each protocol's farm plan. Wrappers, bridges, exchange products and versioned pools are excluded at every size. The dashboard it writes shows the ranked board, an early-gems view below the $50M watchlist floor, a live-tokens view, and a per-protocol detail panel with the full arithmetic and farm plan.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

Node 22 or later, standard library only. The program writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to the output directory.

---

<sub>Entered on [make.fun](https://make.fun/?ref=75k23xv8&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
