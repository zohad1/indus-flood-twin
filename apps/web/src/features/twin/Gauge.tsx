import { words } from '../../lib/words.ts';
import { useSession, useText } from '../store.ts';
import styles from './Gauge.module.css';

const MOST = 6;
const STEP = 0.5;
const MARKS = Array.from({ length: MOST * 10 + 1 }, (_, i) => i / 10);

/** A staff gauge, like the painted boards on bridges. It is a real slider. */
export default function Gauge() {
  const { rise, setRise } = useSession();
  const text = useText();
  const top = (metres: number) => `${(1 - metres / MOST) * 100}%`;
  return (
    <div className={styles.gauge} dir="ltr">
      <div className={styles.board} aria-hidden="true">
        <span className={styles.water} style={{ top: top(rise) }} />
        {MARKS.map((metres) => (
          <i
            key={metres}
            data-size={metres % 1 === 0 ? 'metre' : metres % 0.5 === 0 ? 'half' : 'tenth'}
            style={{ top: top(metres) }}
          />
        ))}
        {MARKS.filter((metres) => metres % 1 === 0).map((metres) => (
          <b key={metres} style={{ top: top(metres) }}>
            {metres}
          </b>
        ))}
        <span className={styles.handle} style={{ top: top(rise) }}>
          {rise.toFixed(1)}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={MOST}
        step={STEP}
        value={rise}
        aria-label={text(words.rise)}
        aria-valuetext={`${rise} m`}
        aria-orientation="vertical"
        onChange={(event) => setRise(Number(event.target.value))}
      />
    </div>
  );
}
