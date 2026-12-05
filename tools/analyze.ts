// Dataset analysis: for each coin, track price path from CreateEvent.
// Prints: coin count, trades per coin, peak run-up distribution, fraction reaching +X%.
import { gunzipSync } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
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
console.log('total events', events.length, 'window slots', manifest.window.start_slot, manifest.window.end_slot);

interface Coin {
  vq0: bigint; vt0: bigint; createSlot: number;
  peak: number; // max price / create price
  trades: number; buys: number; devBuy: bigint; devSold: boolean;
  rqAtCreate: bigint; complete: boolean; lastPrice: number;
  peakSlot: number; endPrice: number;
}
const coins = new Map<string, Coin>();
const inUniverse = (mint: string) => {
  const h = BigInt(`0x${createHash('sha256').update(mint, 'utf8').digest('hex')}`);
  return h % BigInt(sample.modulus) === BigInt(sample.residue);
};
for (const e of events) {
  if (e.event === 'CreateEvent') {
    if (e.quote_mint !== '11111111111111111111111111111111' || e.is_mayhem_mode || e.is_cashback_enabled) continue;
    if (!inUniverse(e.mint)) continue;
    coins.set(e.mint, {
      vq0: BigInt(e.virtual_quote_reserves), vt0: BigInt(e.virtual_token_reserves),
      createSlot: e.slot, peak: 1, trades: 0, buys: 0, devBuy: 0n, devSold: false,
      rqAtCreate: BigInt(e.real_quote_reserves ?? 0), complete: false, lastPrice: 1, peakSlot: e.slot, endPrice: 1,
    });
  } else if (e.event === 'TradeEvent') {
    const c = coins.get(e.mint);
    if (!c) continue;
    c.trades++;
    const price = Number(e.virtual_quote_reserves) / Number(e.virtual_token_reserves);
    const p0 = Number(c.vq0) / Number(c.vt0);
    const r = price / p0;
    if (r > c.peak) { c.peak = r; c.peakSlot = e.slot; }
    c.lastPrice = r; c.endPrice = r;
    if (e.is_buy) { c.buys++; if (e.user === (e as any).creator) {} }
  } else if (e.event === 'CompleteEvent') {
    const c = coins.get(e.mint);
    if (c) c.complete = true;
  }
}
console.log('coins in universe:', coins.size);
const arr = [...coins.values()];
const traded = arr.filter((c) => c.trades > 0);
console.log('coins with >=1 trade:', traded.length, ' completed:', arr.filter((c) => c.complete).length);
const thresholds = [1.1, 1.2, 1.5, 2, 3, 5, 10];
for (const t of thresholds) {
  console.log(`peak >= ${t}x:`, traded.filter((c) => c.peak >= t).length, `(${(100 * traded.filter((c) => c.peak >= t).length / traded.length).toFixed(1)}%)`);
}
// peak run-up by trades bucket
for (const [lo, hi] of [[0, 2], [3, 10], [11, 50], [51, 500], [501, 1e9]] as const) {
  const b = traded.filter((c) => c.trades >= lo && c.trades <= hi);
  if (!b.length) continue;
  const med = [...b].map((c) => c.peak).sort((a, b2) => a - b2)[Math.floor(b.length / 2)];
  console.log(`trades ${lo}-${hi}: n=${b.length} median peak ${med.toFixed(2)}x  end>=1.2x: ${b.filter((c) => c.endPrice >= 1.2).length}  peak>=2x: ${b.filter((c) => c.peak >= 2).length}`);
}
// How fast do peaks arrive? slots from create to peak
const peaks = traded.filter((c) => c.peak >= 2).map((c) => c.peakSlot - c.createSlot).sort((a, b) => a - b);
if (peaks.length) console.log('peak>=2x: n=', peaks.length, 'median slots to peak', peaks[Math.floor(peaks.length / 2)], 'p90', peaks[Math.floor(peaks.length * 0.9)]);
// end price distribution
console.log('end price >= 1.0x:', traded.filter((c) => c.endPrice >= 1).length, ' end < 0.5x:', traded.filter((c) => c.endPrice < 0.5).length);
