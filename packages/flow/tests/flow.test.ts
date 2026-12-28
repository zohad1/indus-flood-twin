import { describe, expect, test } from 'vitest';
import { cellsUnder, createFlow, type Land, withWalls } from '../src/index.ts';

const NaNs = (size: number) => new Float32Array(size).fill(Number.NaN);

/** Land where the first column is the river. */
function land(width: number, height: number, cell: number, at: (x: number, y: number) => number) {
  const ground = Float32Array.from({ length: width * height }, (_, i) =>
    at(i % width, Math.floor(i / width)),
  );
  const river = NaNs(width * height);
  for (let y = 0; y < height; y++) river[y * width] = ground[y * width] as number;
  return { width, height, cell, ground, river } satisfies Land;
}

describe('the flow', () => {
  test('follows the exact solution for a wave over flat land', () => {
    // Hunter et al. (2005): a front that moves at a constant speed. The usual test for such models.
    const speed = 0.6;
    const roughness = 0.05;
    const cell = 100;
    const exact = (x: number, t: number) =>
      ((7 / 3) * roughness ** 2 * speed ** 2 * Math.max(speed * t - x, 0)) ** (3 / 7);
    const flat = land(80, 3, cell, () => 0);
    const flow = createFlow(flat, { roughness });
    const end = 7200;
    for (let t = 0; t < end; t += 10) {
      flow.raise(exact(0, t + 5));
      flow.run(10 / 3600);
    }
    for (let x = 1; x < 38; x++) {
      expect(Math.abs((flow.depth[80 + x] as number) - exact(x * cell, end))).toBeLessThan(0.06);
    }
    expect(flow.depth[80 + 50]).toBe(0);
  });

  test('comes to rest at the height of the river in a closed bowl', () => {
    const bowl = land(20, 20, 50, (x) => (x === 0 ? 0 : 0.5));
    const flow = createFlow(bowl);
    flow.raise(2);
    flow.run(48);
    for (let i = 0; i < 400; i++) {
      expect((flow.depth[i] as number) + (bowl.ground[i] as number)).toBeCloseTo(2, 1);
    }
  });

  test('spreads the same way in every direction', () => {
    const size = 41;
    const middle = 20 * size + 20;
    const ground = new Float32Array(size * size);
    const river = NaNs(size * size);
    river[middle] = 0;
    const flow = createFlow({ width: size, height: size, cell: 100, ground, river });
    flow.raise(2);
    flow.run(6);
    for (let d = 1; d < 20; d++) {
      const east = flow.depth[middle + d] as number;
      expect(flow.depth[middle - d]).toBeCloseTo(east, 4);
      expect(flow.depth[middle - d * size]).toBeCloseTo(east, 4);
      expect(flow.depth[middle + d * size]).toBeCloseTo(east, 4);
    }
    expect(flow.depth[middle + 3]).toBeGreaterThan(0.1);
  });

  test('stays in the river when it does not rise, and never goes below the ground', () => {
    const hilly = land(40, 40, 100, (x, y) => Math.sin(x / 3) + Math.cos(y / 4) + (x > 0 ? 3 : 0));
    const flow = createFlow(hilly);
    flow.raise(0);
    flow.run(5);
    expect(Math.max(...flow.depth)).toBe(0);
    flow.raise(6);
    flow.run(20);
    expect(Math.min(...flow.depth)).toBeGreaterThanOrEqual(0);
    expect(flow.depth.every(Number.isFinite)).toBe(true);
  });

  test('remembers the deepest water and when it came', () => {
    const flow = createFlow(land(40, 3, 100, () => 0));
    flow.raise(2);
    flow.run(3);
    const near = flow.arrival[42] as number;
    const far = flow.arrival[52] as number;
    expect(near).toBeGreaterThan(0);
    expect(far).toBeGreaterThan(near);
    const before = flow.deepest[42] as number;
    flow.raise(0);
    flow.run(24);
    expect(flow.depth[42]).toBeLessThan(before);
    expect(flow.deepest[42]).toBeGreaterThanOrEqual(before);
    expect(flow.arrival[42]).toBe(near);
  });

  test('goes on the same way, however often it pauses', () => {
    const make = () => {
      const flow = createFlow(land(60, 20, 100, (x) => x * 0.01));
      flow.raise(2);
      return flow;
    };
    const once = make();
    once.run(10);
    const often = make();
    for (let i = 0; i < 40; i++) often.run(0.25);
    expect(often.hours).toBeCloseTo(once.hours, 5);
    for (let i = 0; i < 1200; i++) {
      expect(Math.abs((often.depth[i] as number) - (once.depth[i] as number))).toBeLessThan(0.02);
    }
  });
});

describe('an embankment', () => {
  test('has no gaps, in any direction', () => {
    for (const [x, y] of [
      [17, 5],
      [5, 17],
      [-17, 9],
      [12, -12],
      [0, 14],
      [-13, -4],
    ] as const) {
      const cells = [
        ...cellsUnder(
          {
            points: [
              [20.5, 20.5],
              [20.5 + x, 20.5 + y],
            ],
          },
          41,
          41,
        ),
      ];
      expect(cells).toHaveLength(Math.abs(x) + Math.abs(y) + 1);
      for (let i = 1; i < cells.length; i++) {
        const step = Math.abs((cells[i] as number) - (cells[i - 1] as number));
        expect([1, 41]).toContain(step);
      }
    }
  });

  test('keeps water out, and pushes it to the other side', () => {
    const open = land(60, 60, 100, () => 0);
    const wall = {
      points: [
        [10.5, 0.5],
        [10.5, 29.5],
        [59.5, 29.5],
      ] as [number, number][],
    };
    const ground = withWalls(open.ground, open.river, [wall], 60, 60);
    const run = (terrain: Float32Array) => {
      const flow = createFlow({ ...open, ground: terrain });
      flow.raise(2);
      flow.run(5);
      return flow.depth;
    };
    const before = run(open.ground);
    const after = run(ground);
    const inside = 15 * 60 + 20;
    const beside = 15 * 60 + 9;
    expect(before[inside]).toBeGreaterThan(0.3);
    expect(after[inside]).toBe(0);
    expect(after[beside]).toBeGreaterThan(before[beside] as number);
  });

  test('leaves the river open and ignores points outside the map', () => {
    const open = land(10, 10, 100, () => 0);
    const wall = {
      points: [
        [-5, 5.5],
        [15, 5.5],
      ] as [number, number][],
    };
    const ground = withWalls(open.ground, open.river, [wall], 10, 10);
    expect(ground[50]).toBe(0);
    expect(ground[51]).toBe(4);
    expect(ground.filter((metres) => metres > 0)).toHaveLength(9);
  });
});
