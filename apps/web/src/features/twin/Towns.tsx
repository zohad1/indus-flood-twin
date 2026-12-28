import type { Town, Wall } from '@indus-flood-twin/flow';
import { depthText, words } from '../../lib/words.ts';
import { type Loaded, useSession, useText, WET } from '../store.ts';
import styles from './Report.module.css';

/** Half the size of a ring around a town, in cells. */
const RING = 7;

function ring(x: number, y: number): Wall {
  const [left, right, top, bottom] = [x - RING, x + RING, y - RING, y + RING];
  return {
    points: [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
      [left, top],
    ],
  };
}

/** Every town as text. It says the same as the model, for people who cannot see or use it. */
export default function Towns({ loaded, frame }: { loaded: Loaded; frame?: Float32Array }) {
  const { flood, addWall } = useSession();
  const text = useText();
  const { land, twin } = loaded;
  const by = land.cell / twin.land.cell;
  const place = ({ x, y }: Town) => ({ x: Math.floor(x / by) + 0.5, y: Math.floor(y / by) + 0.5 });
  return (
    <>
      <h2>{text(words.towns)}</h2>
      <ul className={styles.towns}>
        {twin.about.towns.map((town) => {
          const { x, y } = place(town);
          const cell = Math.floor(y) * land.width + Math.floor(x);
          const depth = frame?.[cell] ?? 0;
          return (
            <li key={town.name}>
              <span>
                <strong lang="en">{town.name}</strong>{' '}
                {depth >= WET
                  ? text(depthText(depth, flood?.arrival?.[cell] ?? Number.NaN))
                  : text(words.dry)}
              </span>
              <button
                type="button"
                aria-label={`${text(words.ring)}: ${town.name}`}
                onClick={() => addWall(ring(x, y))}
              >
                {text(words.ring)}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
