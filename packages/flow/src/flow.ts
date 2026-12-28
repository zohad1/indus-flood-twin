/**
 * Moves water over land. This is the "local inertial" form of the shallow water equations
 * (Bates, Horritt and Fewtrell, 2010), which is the usual choice for large, flat flood plains.
 *
 * The land is a grid of square cells. Water moves through the edges between them.
 */
const GRAVITY = 9.81;
/** Water thinner than this does not flow, in metres. */
const THIN = 0.01;
/** The grid is worked on in blocks, so that dry land costs nothing. */
const BLOCK = 16;

export interface Land {
  width: number;
  height: number;
  /** The length of a cell in metres. */
  cell: number;
  /** Metres above the sea, row by row from the north-west. */
  ground: Float32Array;
  /** The normal height of the river. Cells with NaN are not river. */
  river: Float32Array;
}

export interface Flow {
  readonly land: Land;
  /** Metres of water now, and the most there has been. */
  readonly depth: Float32Array;
  readonly deepest: Float32Array;
  /** When water first came, in hours. NaN while a cell is dry. */
  readonly arrival: Float32Array;
  /** Hours since the start. */
  readonly hours: number;
  /** Changes how far the river stands above its normal height, in metres. */
  raise(metres: number): void;
  /** Goes on for some hours. */
  run(hours: number): void;
}

export interface Options {
  /** Manning's number: how much fields and bushes slow the water. */
  roughness?: number;
  /** From this depth on, a cell counts as flooded, in metres. */
  wet?: number;
}

export function createFlow(land: Land, { roughness = 0.05, wet = 0.15 }: Options = {}): Flow {
  const { width, height, cell, ground, river } = land;
  const size = width * height;
  const depth = new Float32Array(size);
  const deepest = new Float32Array(size);
  const arrival = new Float32Array(size).fill(Number.NaN);
  const isRiver = Uint8Array.from(river, (metres) => (Number.isNaN(metres) ? 0 : 1));
  /** Flow through the west and the north edge of each cell, in m² per second. */
  const west = new Float32Array(size);
  const north = new Float32Array(size);

  const across = Math.ceil(width / BLOCK);
  const down = Math.ceil(height / BLOCK);
  const isWet = new Uint8Array(across * down);
  let active: number[] = [];
  let hours = 0;
  let highest = 0;

  /** Blocks with water, and their neighbours. */
  function findActive() {
    const near = new Set<number>();
    for (let row = 0; row < down; row++) {
      for (let column = 0; column < across; column++) {
        if (!isWet[row * across + column]) continue;
        for (let y = Math.max(row - 1, 0); y <= Math.min(row + 1, down - 1); y++) {
          for (let x = Math.max(column - 1, 0); x <= Math.min(column + 1, across - 1); x++) {
            near.add(y * across + x);
          }
        }
      }
    }
    active = [...near].sort((a, b) => a - b);
  }

  function raise(metres: number) {
    // Water on land next to the river can soon be as deep as the river has risen.
    highest = Math.max(metres, 0);
    for (let i = 0; i < size; i++) {
      const normal = river[i] as number;
      if (!isRiver[i]) {
        highest = Math.max(highest, depth[i] as number);
        continue;
      }
      const water = Math.max(normal + metres - (ground[i] as number), 0);
      depth[i] = water;
      deepest[i] = Math.max(deepest[i] as number, water);
      if (water > 0) {
        const row = Math.floor(Math.floor(i / width) / BLOCK);
        isWet[row * across + Math.floor((i % width) / BLOCK)] = 1;
      }
    }
    findActive();
  }

  /** Friction for each centimetre of water: g n² / h^(7/3). Powers are slow, so they are kept. */
  const friction = Float32Array.from({ length: 3000 }, (_, centimetres) => {
    const metres = Math.max(centimetres, 1) / 100;
    return (GRAVITY * roughness * roughness) / metres ** (7 / 3);
  });

  /** The new flow from cell `a` to cell `b`. */
  function through(old: number, a: number, b: number, dt: number): number {
    const depthA = depth[a] as number;
    const depthB = depth[b] as number;
    if (depthA <= THIN && depthB <= THIN) return 0;
    if (isRiver[a] && isRiver[b]) return 0;
    const groundA = ground[a] as number;
    const groundB = ground[b] as number;
    const surfaceA = groundA + depthA;
    const surfaceB = groundB + depthB;
    const open = Math.max(surfaceA, surfaceB) - Math.max(groundA, groundB);
    if (open <= THIN) return 0;
    const pushed = old - (GRAVITY * open * dt * (surfaceB - surfaceA)) / cell;
    const slowing = friction[Math.min(Math.round(open * 100), 2999)] as number;
    const flow = pushed / (1 + dt * Math.abs(old) * slowing);
    // Never faster than a wave, and never more than a quarter of the water that is there.
    const giver = flow > 0 ? depthA : depthB;
    const most = Math.min(open * Math.sqrt(GRAVITY * open), (giver * cell) / (4 * dt));
    return Math.max(-most, Math.min(most, flow));
  }

  function step(dt: number) {
    for (const block of active) {
      const top = Math.floor(block / across) * BLOCK;
      const left = (block % across) * BLOCK;
      const bottom = Math.min(top + BLOCK, height);
      const right = Math.min(left + BLOCK, width);
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = y * width + x;
          if (x > 0) west[i] = through(west[i] as number, i - 1, i, dt);
          if (y > 0) north[i] = through(north[i] as number, i - width, i, dt);
        }
      }
    }
    const now = hours + dt / 3600;
    let changed = false;
    highest = 0;
    for (const block of active) {
      const top = Math.floor(block / across) * BLOCK;
      const left = (block % across) * BLOCK;
      const bottom = Math.min(top + BLOCK, height);
      const right = Math.min(left + BLOCK, width);
      let any = false;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = y * width + x;
          let water = depth[i] as number;
          if (!isRiver[i]) {
            const inward = (west[i] as number) + (north[i] as number);
            const east = x + 1 < width ? (west[i + 1] as number) : 0;
            const south = y + 1 < height ? (north[i + width] as number) : 0;
            const net = inward - east - south;
            if (net === 0 && water === 0) continue;
            water = Math.max(water + (dt * net) / cell, 0);
            depth[i] = water;
            if (water > (deepest[i] as number)) deepest[i] = water;
            if (water >= wet && Number.isNaN(arrival[i] as number)) arrival[i] = now;
            if (water > highest) highest = water;
          }
          if (water > THIN) any = true;
        }
      }
      if (any && !isWet[block]) {
        isWet[block] = 1;
        changed = true;
      }
    }
    hours = now;
    if (changed) findActive();
  }

  return {
    land,
    depth,
    deepest,
    arrival,
    get hours() {
      return hours;
    },
    raise,
    run(more) {
      const end = hours + more;
      while (end - hours > 1e-6) {
        // A wave must not cross a whole cell in one step.
        const safe = (0.7 * cell) / Math.sqrt(GRAVITY * Math.max(highest, 0.5));
        step(Math.min(safe, 60, (end - hours) * 3600));
      }
    },
  };
}
