import type { Land } from '@indus-flood-twin/flow';

/** Above this height over the plain, hills are drawn much lower than they are, in metres. */
const PLAIN = 60;

/**
 * Turns metres above the sea into heights of the model. The plain falls only a few metres in a
 * hundred kilometres, so heights are stretched. One unit of the model is one cell of the land.
 */
export function shaper({ ground, width, height }: Land) {
  const sorted = ground.slice().sort();
  const low = sorted[Math.floor(sorted.length * 0.02)] as number;
  const high = sorted[Math.floor(sorted.length * 0.98)] as number;
  const stretch = (0.06 * Math.max(width, height)) / Math.min(Math.max(high - low, 20), PLAIN + 20);
  return (metres: number) => {
    const above = metres - low;
    return (above <= PLAIN ? above : PLAIN + (above - PLAIN) * 0.06) * stretch;
  };
}

/**
 * The height of the water's surface at each corner of its sheet. Dry corners next to water take
 * the height of their wet neighbours, so that the sheet ends inside the clay and not in the air.
 */
export function surface(land: Land, depth: Float32Array, wet: number): Float32Array {
  const { width, height, ground } = land;
  const out = new Float32Array(depth.length).fill(Number.NaN);
  for (let i = 0; i < depth.length; i++) {
    if ((depth[i] as number) >= wet) out[i] = (ground[i] as number) + (depth[i] as number);
  }
  for (let i = 0; i < depth.length; i++) {
    if ((depth[i] as number) >= wet) continue;
    const x = i % width;
    const y = (i - x) / width;
    let sum = 0;
    let count = 0;
    for (let ny = Math.max(y - 1, 0); ny <= Math.min(y + 1, height - 1); ny++) {
      for (let nx = Math.max(x - 1, 0); nx <= Math.min(x + 1, width - 1); nx++) {
        const next = ny * width + nx;
        if ((depth[next] as number) < wet) continue;
        sum += (ground[next] as number) + (depth[next] as number);
        count++;
      }
    }
    // A little below the land, or flat land would flicker.
    if (count > 0) out[i] = Math.min(sum / count, (ground[i] as number) - 0.05);
  }
  return out;
}
