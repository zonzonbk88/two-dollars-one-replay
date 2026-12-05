// Feature study: for each coin, features at age 10 slots vs peak return over the next 300 slots.
// Which early signals predict a run?
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const kit = '/home/hatch/workspace/makefun/kits/u-quick-wren-74-4139-two-dollars-one-replay-4c63010b-kit';
const manifest = JSON.parse(readFileSync(`${kit}/dataset/manifest.json`, 'utf8'));
const sample = manifest.universe.sample;
const events: any[] = [];
for (const p of manifest.files.map((f: any) => String(f.path))) {
  for (const l of gunzipSync(readFileSync(`${kit}/dataset/${p}`)).toString('utf8').split('\n')) {
    if (l.length > 0) events.push(JSON.parse(l));
  }
}
const inUniverse = (mint: string) => {
  const h = BigInt(`0x${createHash('sha256').update(mint, 'utf8').digest('hex')}`);
  return h % BigInt(sample.modulus) === BigInt(sample.residue);
};

interface Coin {
  createSlot: number; creator: string; vq0: number; vt0: number;
  priceAt: (age: number) => number; // price ratio at given age (last trade <= age, else create)
  tradesBy: Map<number, any[]>; // slot -> trades
  allTrades: any[];
  complete: boolean;
}
const coins = new Map<string, Coin>();
const byMint = new Map<string, any[]>();
for (const e of events) {
  if (e.event === 'CreateEvent') {
    if (e.quote_mint !== '11111111111111111111111111111111' || e.is_mayhem_mode || e.is_cashback_enabled) continue;
    if (!inUniverse(e.mint)) continue;
    coins.set(e.mint, { createSlot: e.slot, creator: e.creator, vq0: Number(e.virtual_quote_reserves), vt0: Number(e.virtual_token_reserves), priceAt: () => 1, tradesBy: new Map(), allTrades: [], complete: false });
  }
}
for (const e of events) {
  const c = coins.get(e.mint);
  if (!c) continue;
  if (e.event === 'TradeEvent') c.allTrades.push(e);
  else if (e.event === 'CompleteEvent') c.complete = true;
}

function priceAt(c: Coin, age: number): number {
  const slot = c.createSlot + age;
  let p = 1;
  for (const t of c.allTrades) {
    if (t.slot > slot) break;
    p = (Number(t.virtual_quote_reserves) / Number(t.virtual_token_reserves)) / (c.vq0 / c.vt0);
  }
  return p;
}
function peakAfter(c: Coin, fromAge: number, toAge: number): number {
  const s0 = c.createSlot + fromAge, s1 = c.createSlot + toAge;
  let peak = priceAt(c, fromAge);
  for (const t of c.allTrades) {
    if (t.slot < s0) continue;
    if (t.slot > s1) break;
    const r = (Number(t.virtual_quote_reserves) / Number(t.virtual_token_reserves)) / (c.vq0 / c.vt0);
    if (r > peak) peak = r;
  }
  return peak;
}
function feats(c: Coin, age: number) {
  const slot = c.createSlot + age;
  let trades = 0, buys = 0, net = 0, devBuy = 0, devSold = false;
  const buyers = new Set<string>();
  let bigSell = 0;
  for (const t of c.allTrades) {
    if (t.slot > slot) break;
    trades++;
    const sol = Number(t.sol_amount) / 1e9;
    if (t.is_buy) { buys++; net += sol; if (t.user === c.creator) devBuy += sol; else buyers.add(t.user); }
    else { net -= sol; if (t.user === c.creator) devSold = true; else if (sol > bigSell) bigSell = sol; }
  }
  return { trades, buys, net, devBuy, devSold, buyers: buyers.size, bigSell, runup: priceAt(c, age) };
}

const rows: any[] = [];
for (const c of coins.values()) {
  const f = feats(c, 10);
  const peak = peakAfter(c, 10, 310);
  const p10 = priceAt(c, 10);
  rows.push({ ...f, p10, peak, gain: peak / p10, complete: c.complete });
}
console.log('coins:', rows.length);
// Buckets by run-up at age 10
for (const [lo, hi] of [[0, 0.97], [0.97, 1.03], [1.03, 1.1], [1.1, 1.3], [1.3, 2], [2, 99]] as const) {
  const b = rows.filter((r) => r.p10 >= lo && r.p10 < hi);
  if (!b.length) continue;
  const win = b.filter((r) => r.gain >= 1.3).length;
  const medGain = [...b].map((r) => r.gain).sort((a, b2) => a - b2)[Math.floor(b.length / 2)];
  console.log(`p10 ${lo}-${hi}: n=${b.length} gain>=1.3x: ${win} (${(100 * win / b.length).toFixed(0)}%) median gain ${medGain.toFixed(2)}x complete ${b.filter((r) => r.complete).length}`);
}
// Buckets by buyers at age 10
for (const [lo, hi] of [[0, 0], [1, 2], [3, 5], [6, 20], [21, 999]] as const) {
  const b = rows.filter((r) => r.buyers >= lo && r.buyers <= hi);
  if (!b.length) continue;
  const win = b.filter((r) => r.gain >= 1.3).length;
  console.log(`buyers ${lo}-${hi}: n=${b.length} gain>=1.3x: ${win} (${(100 * win / b.length).toFixed(0)}%)`);
}
// Buckets by net flow at age 10
for (const [lo, hi] of [[-99, 0], [0, 0.05], [0.05, 0.2], [0.2, 1], [1, 99]] as const) {
  const b = rows.filter((r) => r.net >= lo && r.net < hi);
  if (!b.length) continue;
  const win = b.filter((r) => r.gain >= 1.3).length;
  console.log(`net ${lo}-${hi}: n=${b.length} gain>=1.3x: ${win} (${(100 * win / b.length).toFixed(0)}%)`);
}
// devBuy
for (const [lo, hi] of [[0, 0], [0.0001, 0.05], [0.05, 0.5], [0.5, 99]] as const) {
  const b = rows.filter((r) => r.devBuy >= lo && r.devBuy < hi);
  if (!b.length) continue;
  const win = b.filter((r) => r.gain >= 1.3).length;
  console.log(`devBuy ${lo}-${hi}: n=${b.length} gain>=1.3x: ${win} (${(100 * win / b.length).toFixed(0)}%) devSold ${b.filter((r) => r.devSold).length}`);
}
// Combined: runup 1.03-1.3 AND buyers>=3 AND net>0.05
const combo = rows.filter((r) => r.p10 >= 1.03 && r.p10 < 1.3 && r.buyers >= 3 && r.net >= 0.05 && !r.devSold);
console.log('COMBO n=', combo.length, 'gain>=1.3x:', combo.filter((r) => r.gain >= 1.3).length, 'median gain', [...combo].map((r) => r.gain).sort((a, b) => a - b)[Math.floor(combo.length / 2)]?.toFixed(2));
// What about buying at age 10 unconditionally? expected gain if sold at peak vs sold at +300 slots price
const p300 = rows.map((r) => {
  const c = [...coins.values()].find((cc) => cc.createSlot === 0); return r;
});
