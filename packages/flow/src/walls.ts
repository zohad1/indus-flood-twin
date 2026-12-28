export interface Wall {
  /** Points in cells. */
  points: [number, number][];
}

/** How high a new embankment stands above the land, in metres. */
export const WALL = 4;

/** The cells under a line. Neighbours always share an edge, so no water slips through. */
export function cellsUnder({ points }: Wall, width: number, height: number): Set<number> {
  const cells = new Set<number>();
  const add = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < width && y < height) cells.add(y * width + x);
  };
  for (let p = 1; p < points.length; p++) {
    const [ax, ay] = points[p - 1] as [number, number];
    const [bx, by] = points[p] as [number, number];
    let x = Math.floor(ax);
    let y = Math.floor(ay);
    const endX = Math.floor(bx);
    const endY = Math.floor(by);
    const dx = Math.abs(endX - x);
    const dy = Math.abs(endY - y);
    const stepX = Math.sign(endX - x);
    const stepY = Math.sign(endY - y);
    add(x, y);
    for (let i = 0, j = 0; i < dx || j < dy; ) {
      if ((0.5 + i) * dy < (0.5 + j) * dx) {
        x += stepX;
        i++;
      } else {
        y += stepY;
        j++;
      }
      add(x, y);
    }
  }
  return cells;
}

/** The land with embankments. River cells stay open. */
export function withWalls(
  ground: Float32Array,
  river: Float32Array,
  walls: Wall[],
  width: number,
  height: number,
): Float32Array {
  const out = ground.slice();
  for (const wall of walls) {
    for (const cell of cellsUnder(wall, width, height)) {
      if (Number.isNaN(river[cell] as number)) out[cell] = (ground[cell] as number) + WALL;
    }
  }
  return out;
}
