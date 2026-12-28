import { mark, type Twin } from './twin.ts';

export interface Score {
  /** Cells that are wet in both, divided by cells that are wet in either. 1 is perfect. */
  match: number;
  /** The part of the real flood that the model found. */
  found: number;
  /** The part of the model's flood that was real. */
  right: number;
}

/**
 * The satellite also saw rain water in fields far from the river. A rising river cannot explain
 * it, so only water that hangs together with the river counts.
 */
export function riverFlood({ land: { width, height }, marks }: Twin, gap = 1): Uint8Array {
  const out = new Uint8Array(marks.length);
  const queue: number[] = [];
  for (let i = 0; i < marks.length; i++) {
    if ((marks[i] as number) & mark.river) {
      out[i] = 1;
      queue.push(i);
    }
  }
  for (let at = 0; at < queue.length; at++) {
    const i = queue[at] as number;
    const x = i % width;
    const y = (i - x) / width;
    for (let ny = Math.max(y - gap, 0); ny <= Math.min(y + gap, height - 1); ny++) {
      for (let nx = Math.max(x - gap, 0); nx <= Math.min(x + gap, width - 1); nx++) {
        const next = ny * width + nx;
        if (!out[next] && (marks[next] as number) & mark.wet) {
          out[next] = 1;
          queue.push(next);
        }
      }
    }
  }
  return out;
}

/** Compares a flood with the one that satellites saw, on land that they looked at. */
export function score(
  twin: Twin,
  isWet: (cell: number) => boolean,
  real = riverFlood(twin),
): Score {
  let both = 0;
  let model = 0;
  let truth = 0;
  for (let i = 0; i < twin.marks.length; i++) {
    const marks = twin.marks[i] as number;
    if (marks & mark.river || !(marks & mark.seen)) continue;
    const wet = isWet(i);
    if (wet) model++;
    if (real[i]) truth++;
    if (wet && real[i]) both++;
  }
  return {
    match: both / Math.max(model + truth - both, 1),
    found: both / Math.max(truth, 1),
    right: both / Math.max(model, 1),
  };
}

export interface Harm {
  /** Square kilometres under water, without the river itself. */
  area: number;
  /** People who live there, by WorldPop's estimate. */
  people: number;
}

export function harm({ land, people, marks }: Twin, isWet: (cell: number) => boolean): Harm {
  let cells = 0;
  let count = 0;
  for (let i = 0; i < marks.length; i++) {
    if ((marks[i] as number) & mark.river || !isWet(i)) continue;
    cells++;
    count += people[i] as number;
  }
  return { area: (cells * land.cell ** 2) / 1e6, people: count };
}
