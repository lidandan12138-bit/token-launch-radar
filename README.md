[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/lidandan12138-bit/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/lidandan12138-bit/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
# Token Launch Radar

A make.fun bounty entry (`token-radar-01`): protocols that record no token
yet, ranked by implied launch value, each with a concrete farm plan.

## Model

Implied value = TVL × peer multiple × growth × maturity × chain breadth.

- **Peer multiple**: median market-cap/TVL of same-category protocols in the
  sealed DefiLlama snapshot whose token already trades (global median when a
  category has fewer than three traded peers). No hardcoded names.
- **Growth**: 7-day TVL change, clamped.
- **Maturity**: years tracked with no token recorded.
- **Breadth**: number of chains deployed on.

The board covers all 40 watchlist protocols plus the strongest pre-token
protocols below the $50M floor (196 rows). Wrapped/staked/bridged products
and version-marked names are excluded. Already-trading protocols appear in
a separate peer reference section — they calibrate the multiples and are
not farm targets.

## Run

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Writes `board.json`, `dashboard/` (index.html + app.css + app.js + data.js),
`screenshots/` and `dossier.json` to the output directory. The dashboard is
fully offline: search, category/chain/tier filters, watchlist toggle,
sortable columns and a per-protocol detail view with its farm plan
(`?detail=<slug>`, `?q=`, `?cat=`, `?watch=1` deep links).

Implied values are this radar's own estimates from the snapshot's figures,
not predictions that any token will launch. A protocol "records no token"
in DefiLlama data; that is not proof none exists.

MIT licensed.
