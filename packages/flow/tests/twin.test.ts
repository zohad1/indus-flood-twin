import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { harm, mark, readTwin, riverFlood, score, type Twin, unpack } from '../src/index.ts';

/** A strip of six cells: river, flood, gap, flood, dry, not looked at. */
const strip: Twin = {
  about: {} as Twin['about'],
  land: {
    width: 7,
    height: 1,
    cell: 1000,
    ground: new Float32Array(7),
    river: new Float32Array(7),
  },
  people: Float32Array.from([5, 10, 20, 30, 40, 50, 60]),
  marks: Uint8Array.from([
    mark.river | mark.seen,
    mark.wet | mark.seen,
    mark.seen,
    mark.wet | mark.seen,
    mark.seen,
    mark.seen,
    0,
  ]),
};

test('only water that hangs together with the river counts as its flood', () => {
  expect([...riverFlood(strip)]).toEqual([1, 1, 0, 0, 0, 0, 0]);
  expect([...riverFlood(strip, 2)]).toEqual([1, 1, 0, 1, 0, 0, 0]);
});

test('the score compares only land that the satellite looked at', () => {
  const result = score(strip, (i) => i <= 2 || i === 6);
  expect(result).toEqual({ match: 0.5, found: 1, right: 0.5 });
  expect(score(strip, () => false)).toEqual({ match: 0, found: 0, right: 0 });
});

test('harm leaves out the river itself', () => {
  expect(harm(strip, (i) => i < 3)).toEqual({ area: 2, people: 30 });
});

describe('the files of the pipeline', () => {
  const ids = JSON.parse(
    readFileSync(new URL('../../../apps/web/public/data/index.json', import.meta.url), 'utf8'),
  ).map(({ id }: { id: string }) => id) as string[];

  test.each(ids)('%s can be read and makes sense', async (id) => {
    const file = readFileSync(new URL(`../../../apps/web/public/data/${id}.twin`, import.meta.url));
    const raw = await unpack(new Uint8Array(file).buffer);
    const { about, land, marks, people } = readTwin(raw);
    expect(about.id).toBe(id);
    expect(land.ground).toHaveLength(land.width * land.height);
    expect(marks).toHaveLength(land.width * land.height);
    expect(marks.filter((marks) => marks & mark.river).length).toBeGreaterThan(300);
    expect(people.reduce((sum, count) => sum + count, 0)).toBeGreaterThan(500_000);
    expect(about.towns.length).toBeGreaterThan(3);
    // The river must fall, and stand near its bed.
    const bed = land.ground.filter((_, i) => (marks[i] as number) & mark.river);
    const level = land.river.filter((metres) => !Number.isNaN(metres));
    const off = bed.map((metres, i) => Math.abs(metres - (level[i] as number)));
    expect(off.sort()[Math.floor(off.length / 2)]).toBeLessThan(3);
    expect(Math.max(...level) - Math.min(...level)).toBeGreaterThan(3);
  });
});

test('unpacks files, also when the server already did', async () => {
  const data = new Uint8Array([1, 2, 3, 4]);
  const packed = new Uint8Array(gzipSync(data));
  expect(new Uint8Array(await unpack(packed.buffer))).toEqual(data);
  expect(new Uint8Array(await unpack(data.buffer))).toEqual(data);
});
