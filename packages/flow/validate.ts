/**
 * npm run validate   floods every district at several heights, and compares each result with
 * what satellites saw. The site shows the best result of each, good or bad.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  coarsen,
  createFlow,
  harm,
  parents,
  readTwin,
  riverFlood,
  score,
  unpack,
} from './src/index.ts';

const DATA = new URL('../../apps/web/public/data/', import.meta.url);
const HEIGHTS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6];
const HOURS = 48;
const round = (value: number) => Math.round(value * 100) / 100;

const index = [];
for (const file of readdirSync(DATA).filter((name) => name.endsWith('.twin'))) {
  const data = new Uint8Array(readFileSync(new URL(file, DATA)));
  const twin = readTwin(await unpack(data.buffer));
  const real = riverFlood(twin);
  const land = coarsen(twin.land);
  const parent = parents(twin.land);
  const started = performance.now();
  const results = HEIGHTS.map((rise) => {
    const flow = createFlow(land);
    flow.raise(rise);
    flow.run(HOURS);
    const isWet = (cell: number) => (flow.deepest[parent[cell] as number] as number) >= 0.15;
    return { rise, ...score(twin, isWet, real), ...harm(twin, isWet) };
  });
  const best = results.reduce((a, b) => (b.match > a.match ? b : a));
  const { id, name, river, flood, centre } = twin.about;
  index.push({
    id,
    name,
    river,
    flood,
    centre,
    check: {
      rise: best.rise,
      match: round(best.match),
      found: round(best.found),
      right: round(best.right),
    },
  });
  const seconds = (performance.now() - started) / 1000 / HEIGHTS.length;
  console.log(
    id.padEnd(10),
    `${twin.land.width}x${twin.land.height}`.padEnd(8),
    `${seconds.toFixed(1)} s`,
    results.map(({ rise, match }) => `${rise}:${match.toFixed(2)}`).join(' '),
    `| best ${best.rise} m: found ${best.found.toFixed(2)} right ${best.right.toFixed(2)}`,
  );
}
index.sort((a, b) => b.centre[1] - a.centre[1]);
writeFileSync(new URL('index.json', DATA), `${JSON.stringify(index, null, 2)}\n`);
