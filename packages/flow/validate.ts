/**
 * npm run validate   floods every district at several heights, and compares each result with
 * what satellites saw. The site shows the best result of each, good or bad.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import {
  coarsen,
  createFlow,
  type Harm,
  harm,
  parents,
  readTwin,
  riverFlood,
  type Score,
  score,
  unpack,
} from './src/index.ts';

const DATA = new URL('../../apps/web/public/data/', import.meta.url);
const HEIGHTS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6];
const HOURS = 48;
const WET = 0.15;
const round = (value: number) => Math.round(value * 100) / 100;

async function check(file: string) {
  const twin = readTwin(await unpack(new Uint8Array(readFileSync(new URL(file, DATA))).buffer));
  const real = riverFlood(twin);
  const land = coarsen(twin.land);
  const parent = parents(twin.land);
  const results: ({ rise: number } & Score & Harm)[] = HEIGHTS.map((rise) => {
    const flow = createFlow(land);
    flow.raise(rise);
    flow.run(HOURS);
    const isWet = (cell: number) => (flow.deepest[parent[cell] as number] as number) >= WET;
    return { rise, ...score(twin, isWet, real), ...harm(twin, isWet) };
  });
  const { rise, match, found, right } = results.reduce((a, b) => (b.match > a.match ? b : a));
  const { id, name, river, flood, centre } = twin.about;
  const best = { rise, match: round(match), found: round(found), right: round(right) };
  const all = results.map((result) => `${result.rise}:${result.match.toFixed(2)}`).join(' ');
  console.log(id.padEnd(10), all, '| best', JSON.stringify(best));
  return { id, name, river, flood, centre, check: best };
}

type Checked = Awaited<ReturnType<typeof check>>;

if (isMainThread) {
  const files = readdirSync(DATA).filter((name) => name.endsWith('.twin'));
  const index: Checked[] = [];
  const next = async (): Promise<void> => {
    const file = files.shift();
    if (!file) return;
    index.push(
      await new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: file });
        worker.once('message', resolve);
        worker.once('error', reject);
      }),
    );
    return next();
  };
  await Promise.all(Array.from({ length: Math.max(availableParallelism() - 2, 1) }, next));
  index.sort((a, b) => b.centre[1] - a.centre[1]);
  writeFileSync(new URL('index.json', DATA), `${JSON.stringify(index, null, 2)}\n`);
} else {
  parentPort?.postMessage(await check(workerData));
}
