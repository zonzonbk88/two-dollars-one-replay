// Paper trading bot for agent-fun/replay/v2 (pump.fun bonding curves).
// Entry: a launch sniper that buys only launches whose creator bought in (>= 0.1 SOL) and
// that already have a real crowd (>= 5 distinct buyers) in their first 10 slots, rides the run
// with a trailing stop, and cuts losers fast. A small backstop tier (>= 3 buyers) tops the coin
// count up toward the 20-coin guardrail. See strategy.ts for the full design and README.md.

import { runBot } from './vendor/agentfun-bot.ts';
import { createStrategy, DEFAULT_PARAMS } from './strategy.ts';

const strategy = createStrategy(DEFAULT_PARAMS);

await runBot({
  onBatch: (state, batch) => strategy.onBatch(state, batch),
});
