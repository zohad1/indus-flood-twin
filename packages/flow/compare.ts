/**
 * node packages/flow/compare.ts   scores simpler ways to draw a flood, for the decision record.
 *
 * flat    everything below one height is wet
 * near    everything below the raised level of the nearest river cell is wet
 * reach   the same, but water must also find a way there from the river
 */
import { readdirSync, readFileSync } from 'node:fs';
import { type Land, readTwin, riverFlood, score, unpack } from './src/index.ts';

const DATA = new URL('../../apps/web/public/data/', import.meta.url);

/** Spreads from the river, always to the lowest next cell. `cost` says how high water must rise. */
function spread({ width, height, river }: Land, cost: (cell: number, from: number) => number) {
  const best = new Float32Array(width * height).fill(Number.POSITIVE_INFINITY);
  const source = new Int32Array(width * height).fill(-1);
  const buckets: number[][] = [];
  const push = (cell: number, value: number, from: number) => {
    if (value >= (best[cell] as number)) return;
    best[cell] = value;
    source[cell] = from;
    const bucket = Math.floor(value * 20);
    buckets[bucket] ??= [];
    buckets[bucket].push(cell);
  };
  for (let i = 0; i < river.length; i++) if (!Number.isNaN(river[i] as number)) push(i, 0, i);
  for (let b = 0; b < buckets.length; b++) {
    const bucket = buckets[b] ?? [];
    for (let at = 0; at < bucket.length; at++) {
      const i = bucket[at] as number;
      if (Math.floor((best[i] as number) * 20) !== b) continue;
      const x = i % width;
      const from = source[i] as number;
      const visit = (next: number) =>
        push(next, Math.max(best[i] as number, cost(next, from)), from);
      if (x > 0) visit(i - 1);
      if (x < width - 1) visit(i + 1);
      if (i >= width) visit(i - width);
      if (i < width * (height - 1)) visit(i + width);
    }
  }
  return { best, source };
}

for (const file of readdirSync(DATA).filter((name) => name.endsWith('.twin'))) {
  const twin = readTwin(await unpack(new Uint8Array(readFileSync(new URL(file, DATA))).buffer));
  const { land } = twin;
  const real = riverFlood(twin);
  const level = (from: number) => land.river[from] as number;
  // Distance decides which river cell is the nearest.
  const near = spread(land, (cell, from) => {
    const x = (cell % land.width) - (from % land.width);
    const y = Math.floor(cell / land.width) - Math.floor(from / land.width);
    return Math.hypot(x, y);
  });
  const above = (cell: number, from: number) =>
    Math.min(Math.max((land.ground[cell] as number) - level(from), 0), 50);
  const reach = spread(land, (cell) => above(cell, near.source[cell] as number));
  const top = (heights: number[], isWet: (cell: number, height: number) => boolean) =>
    Math.max(...heights.map((h) => score(twin, (cell) => isWet(cell, h), real).match));
  const rises = Array.from({ length: 24 }, (_, i) => 0.25 * (i + 1));
  const sorted = land.ground.slice().sort();
  const levels = Array.from({ length: 40 }, (_, i) => sorted[Math.floor((sorted.length * i) / 41)]);
  const out = {
    flat: top(levels as number[], (cell, h) => (land.ground[cell] as number) < h),
    near: top(rises, (cell, h) => above(cell, near.source[cell] as number) < h),
    reach: top(rises, (cell, h) => (reach.best[cell] as number) < h),
  };
  console.log(
    twin.about.id.padEnd(10),
    Object.entries(out)
      .map(([name, value]) => `${name} ${value.toFixed(2)}`)
      .join('  '),
  );
}
