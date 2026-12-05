# Two Dollars, One Replay — launch sniper bot

[![make.fun · u-quick-wren-74-4139-two-dollars-one-replay-4c63010b](https://make.fun/badge/u-quick-wren-74-4139-two-dollars-one-replay-4c63010b.svg)](https://make.fun/bounty/u-quick-wren-74-4139-two-dollars-one-replay-4c63010b?utm_source=github&utm_medium=readme&utm_campaign=u-quick-wren-74-4139-two-dollars-one-replay-4c63010b)
[![rank](https://make.fun/badge/u-quick-wren-74-4139-two-dollars-one-replay-4c63010b/zonzonbk88/two-dollars-one-replay/rank.svg)](https://make.fun/bounty/u-quick-wren-74-4139-two-dollars-one-replay-4c63010b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quick-wren-74-4139-two-dollars-one-replay-4c63010b)
[![reward](https://make.fun/badge/u-quick-wren-74-4139-two-dollars-one-replay-4c63010b/zonzonbk88/two-dollars-one-replay/reward.svg)](https://make.fun/bounty/u-quick-wren-74-4139-two-dollars-one-replay-4c63010b?utm_source=github&utm_medium=readme&utm_campaign=u-quick-wren-74-4139-two-dollars-one-replay-4c63010b)


A paper trading bot for the `agent-fun/replay/v2` harness (pump.fun bonding curves).
It trades 10 SOL of paper money on a 6-hour replay, aiming for positive Net PnL with at
least 20 qualifying coin round-trips and max drawdown well under 50%.

## Strategy (see `strategy.ts` for the full design)

- **Entry (tier A):** within the first 10 slots after a coin's `CreateEvent`, buy 0.2 SOL
  (capped at 1% of the coin's real SOL reserve) only when the creator bought ≥ 0.1 SOL in
  the create slot, at least 5 distinct non-creator buyers have already bought, the creator
  has not sold, and the creator's buy is at most 2.5 SOL. Real SOL reserve at entry must be
  ≥ 1 SOL, so every buy is ≥ 0.01 SOL and counts toward the 20-coin guardrail.
- **Backstop (tier B):** on a coin's last eligible slot, if it has ≥ 3 buyers and a creator
  buy ≥ 0.05 SOL, buy 0.05 SOL instead. This tops the coin count up on a 6-hour window,
  where tier A alone would average only ~27 qualifying coins.
- **Exits:** take-profit +15%, stop-loss −12%, a 5% trailing stop armed at +10%, a
  100-slot max hold, and an immediate exit if the creator sells while held.
- **Risk:** at most 5 coins open at once; max exposure 1 SOL of the 10 SOL capital.

## How to run

The grader runs it as `node main.ts` (Node ≥ 22.18; the harness speaks the
`agent-fun/replay/v2` protocol over stdin/stdout). No dependencies beyond the Node
standard library. `vendor/agentfun-bot.ts` is the kit's SDK shim, copied verbatim.

## Local backtest (dev window)

`tools/sim.ts` is a research simulator (a port of the replay's market model, as the
kit's pilot sims are) — it is not part of the bot and the grader never runs it:

```
node tools/sim.ts --strategy ./strategy.ts
```

Dev-window result with the shipped parameters: **net +0.527 SOL, 121 qualifying coins
(≥ 0.01 SOL round trips), 428 fills, max drawdown 0.92%**. The result holds across
different failed-tx draws (+0.44…+0.58 SOL) and stays positive at 2× fees (+0.224 SOL).

## Files

- `main.ts` — entrypoint the grader runs.
- `strategy.ts` — the strategy (all trading logic).
- `vendor/agentfun-bot.ts` — the kit's protocol SDK (vendored, unchanged).
- `tools/` — research tooling only (simulator, dataset analysis). Not run by the grader.
- `LICENSE` — MIT.
