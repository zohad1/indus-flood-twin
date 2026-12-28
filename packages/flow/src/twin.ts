import type { Land } from './flow.ts';

export type Language = 'en' | 'ur';
export type Name = Record<Language, string>;

export interface Town {
  name: string;
  x: number;
  y: number;
  people: number;
}

/** What a file says about its district. */
export interface About {
  id: string;
  name: Name;
  river: Name;
  /** The year of the flood that satellites saw. */
  flood: number;
  width: number;
  height: number;
  cell: number;
  low: number;
  step: number;
  towns: Town[];
  /** The border of the district, in cells. */
  outline: [number, number][];
  centre: [number, number];
}

export const mark = { river: 1, inside: 2, wet: 4, seen: 8 } as const;

export interface Twin {
  about: About;
  land: Land;
  people: Float32Array;
  marks: Uint8Array;
}

/** Reads a file that the pipeline wrote. See `pipeline/src/twin/pack.py`. */
export function readTwin(buffer: ArrayBuffer): Twin {
  const length = new DataView(buffer).getUint32(0, true);
  const about: About = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  const { width, height, cell, low, step } = about;
  const size = width * height;
  const start = 4 + length;
  const part = (index: number) => new Uint16Array(buffer, start + index * size * 2, size);
  const marks = new Uint8Array(buffer, start + 3 * size * 2, size);
  const river = Float32Array.from(part(1), (steps, i) =>
    (marks[i] as number) & mark.river ? low + steps * step : Number.NaN,
  );
  return {
    about,
    land: { width, height, cell, river, ground: Float32Array.from(part(0), (n) => low + n * step) },
    people: Float32Array.from(part(2), (tenths) => tenths / 10),
    marks,
  };
}

/** Files are compressed with gzip. Some servers unpack them on the way, others do not. */
export async function unpack(data: ArrayBuffer): Promise<ArrayBuffer> {
  const [first, second] = new Uint8Array(data);
  if (first !== 0x1f || second !== 0x8b) return data;
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
