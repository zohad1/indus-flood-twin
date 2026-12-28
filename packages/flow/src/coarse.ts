import type { Land } from './flow.ts';

/** The flow works on cells of 360 m: twice the size of the cells in the files. See ADR 1. */
export const COARSE = 2;

/** Joins squares of cells into one. Ground and river take the average. */
export function coarsen(land: Land, by = COARSE): Land {
  const width = Math.floor(land.width / by);
  const height = Math.floor(land.height / by);
  const ground = new Float32Array(width * height);
  const river = new Float32Array(width * height);
  for (let i = 0; i < ground.length; i++) {
    const left = (i % width) * by;
    const top = Math.floor(i / width) * by;
    let sum = 0;
    let level = 0;
    let rivers = 0;
    for (let y = top; y < top + by; y++) {
      for (let x = left; x < left + by; x++) {
        const cell = y * land.width + x;
        sum += land.ground[cell] as number;
        const normal = land.river[cell] as number;
        if (Number.isNaN(normal)) continue;
        level += normal;
        rivers++;
      }
    }
    ground[i] = sum / by ** 2;
    river[i] = rivers > 0 ? level / rivers : Number.NaN;
  }
  return { width, height, cell: land.cell * by, ground, river };
}

/** For each fine cell, the coarse cell that holds it. */
export function parents(land: Land, by = COARSE): Uint32Array {
  const width = Math.floor(land.width / by);
  const height = Math.floor(land.height / by);
  return Uint32Array.from({ length: land.width * land.height }, (_, i) => {
    const x = Math.min(Math.floor((i % land.width) / by), width - 1);
    const y = Math.min(Math.floor(Math.floor(i / land.width) / by), height - 1);
    return y * width + x;
  });
}
