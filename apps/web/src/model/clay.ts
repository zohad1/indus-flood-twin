import { mark, type Twin } from '@indus-flood-twin/flow';

/** Paints the model: unglazed clay in light from the north-west, and what lies on it. */
type Colour = readonly [number, number, number];
const CLAY: Colour = [203, 107, 67];
const PALE: Colour = [226, 172, 142];
const RIVER: Colour = [32, 160, 178];
/** Slopes are drawn steeper, or the plain would look like a table. */
const STEEPER = 70;

function canvas(width: number, height: number) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const context = element.getContext('2d');
  if (!context) throw new Error('This browser cannot draw');
  return { element, context };
}

export function paintClay({ about, land, marks }: Twin): HTMLCanvasElement {
  const { width, height, ground, cell } = land;
  const { element, context } = canvas(width, height);
  const image = context.createImageData(width, height);
  const at = (x: number, y: number) =>
    ground[
      Math.min(Math.max(y, 0), height - 1) * width + Math.min(Math.max(x, 0), width - 1)
    ] as number;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const marks_ = marks[i] as number;
      const east = Math.tanh(((at(x + 1, y) - at(x - 1, y)) / (2 * cell)) * STEEPER);
      const south = Math.tanh(((at(x, y + 1) - at(x, y - 1)) / (2 * cell)) * STEEPER);
      const light = (0.8 + 0.55 * east + 0.55 * south) / Math.hypot(1, east, south);
      const isRiver = marks_ & mark.river;
      const base = isRiver ? RIVER : marks_ & mark.inside ? CLAY : PALE;
      const shade = isRiver ? 1 : 0.42 + 0.72 * Math.max(light, 0);
      for (let c = 0; c < 3; c++) image.data[i * 4 + c] = (base[c] as number) * shade;
      image.data[i * 4 + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  // The border of the district, cut into the clay.
  context.beginPath();
  for (const [x, y] of about.outline) context.lineTo(x + 0.5, y + 0.5);
  context.closePath();
  context.lineWidth = 2;
  context.strokeStyle = '#fbe9dd';
  context.stroke();
  return element;
}

/** Yellow stripes where satellites saw water. */
export function paintReal({ land: { width, height }, marks }: Twin): HTMLCanvasElement {
  const scale = 3;
  const { element, context } = canvas(width * scale, height * scale);
  const image = context.createImageData(width * scale, height * scale);
  for (let y = 0; y < height * scale; y++) {
    for (let x = 0; x < width * scale; x++) {
      const cell = Math.floor(y / scale) * width + Math.floor(x / scale);
      if (!((marks[cell] as number) & mark.wet) || (x + y) % 9 > 3) continue;
      image.data.set([255, 214, 51, 255], (y * width * scale + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return element;
}
