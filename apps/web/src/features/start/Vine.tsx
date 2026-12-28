import type { Name } from '@indus-flood-twin/flow';
import { type Entry, useSession, useText } from '../store.ts';
import styles from './Vine.module.css';

type Point = [number, number];

export interface Rivers {
  width: number;
  height: number;
  rivers: { name: Name; lines: Point[][] }[];
  places: Record<string, Point>;
}

/** Leaves on both sides of a line, always the same distance apart. */
function leaves(line: Point[], every = 27) {
  const out: { x: number; y: number; turn: number }[] = [];
  let rest = every / 2;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1] as Point;
    const [bx, by] = line[i] as Point;
    const length = Math.hypot(bx - ax, by - ay);
    for (; rest < length; rest += every) {
      const share = rest / length;
      const side = out.length % 2 === 0 ? 1 : -1;
      const turn = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI + side * 52;
      out.push({ x: ax + (bx - ax) * share, y: ay + (by - ay) * share, turn });
    }
    rest -= length;
  }
  return out;
}

/** A soft curve through the middle of each pair of points. */
function curve(line: Point[]): string {
  const [first, ...others] = line as [Point, ...Point[]];
  let path = `M${first.join(' ')}`;
  others.forEach(([x, y], i) => {
    const next = others[i + 1];
    path += next ? `Q${x} ${y} ${(x + next[0]) / 2} ${(y + next[1]) / 2}` : `L${x} ${y}`;
  });
  return path;
}

type Label = [number, number, 'start' | 'middle' | 'end'];
const RIGHT: Label = [36, 9, 'start'];
const LEFT: Label = [-36, 9, 'end'];
/** Neighbours need their names on different sides. */
const LABELS: Record<string, Label> = {
  larkana: LEFT,
  multan: LEFT,
  chiniot: LEFT,
  sialkot: [-8, -40, 'middle'],
  hafizabad: [-20, 55, 'start'],
};

const PETALS = [0, 45, 90, 135, 180, 225, 270, 315];

/** The rivers as a painted vine, and the districts as its flowers. The list beside it is for all. */
export default function Vine({ rivers, index }: { rivers: Rivers; index: Entry[] }) {
  const language = useSession((session) => session.language);
  const text = useText();
  return (
    <svg
      className={styles.vine}
      viewBox={`-20 -10 ${rivers.width + 130} ${rivers.height + 10}`}
      aria-hidden="true"
    >
      {rivers.rivers.flatMap(({ name, lines }) =>
        lines.map((line, i) => (
          <g key={`${name.en}-${i}`} className={styles.river}>
            <path className={styles.stem} d={curve(line)} data-main={name.en === 'Indus'} />
            {leaves(line).map(({ x, y, turn }) => (
              <path
                key={`${x}-${y}`}
                className={styles.leaf}
                d="M4 0C9-7 18-7 24 0C18 6 9 6 4 0Z"
                transform={`translate(${x} ${y}) rotate(${turn})`}
              />
            ))}
          </g>
        )),
      )}
      {index.map(({ id, name }) => {
        const place = rivers.places[id];
        if (!place) return null;
        const [x, y, anchor] = LABELS[id] ?? RIGHT;
        return (
          <a key={id} href={`#${language}/${id}`} tabIndex={-1} className={styles.place}>
            <g transform={`translate(${place.join(' ')})`}>
              <circle className={styles.ground} r="27" />
              {PETALS.map((turn) => (
                <path
                  key={turn}
                  className={styles.petal}
                  d="M0-5C-9-12-7-22 0-26C7-22 9-12 0-5Z"
                  transform={`rotate(${turn})`}
                />
              ))}
              <circle className={styles.heart} r="6" />
              <text x={x} y={y} textAnchor={anchor} direction="ltr">
                {text(name)}
              </text>
            </g>
          </a>
        );
      })}
    </svg>
  );
}
