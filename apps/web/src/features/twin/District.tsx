import { useEffect } from 'react';
import { words } from '../../lib/words.ts';
import { HOURS, useSession, useText } from '../store.ts';
import styles from './District.module.css';
import Gauge from './Gauge.tsx';
import Report from './Report.tsx';
import Stage from './Stage.tsx';

/** Milliseconds that one hour takes on the screen. */
const PACE = 130;

export default function District() {
  const { loaded, hasFailed, isPlaying, load, setPlaying } = useSession();
  const text = useText();

  // Time goes on by itself, but never faster than the water is computed.
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      const { flood, hour } = useSession.getState();
      if (hour >= HOURS) setPlaying(false);
      else if (flood && hour < flood.frames.length - 1) useSession.setState({ hour: hour + 1 });
    }, PACE);
    return () => clearInterval(timer);
  }, [isPlaying, setPlaying]);

  if (hasFailed) {
    return (
      <main className={styles.wait} role="alert">
        <p>{text(words.failed)}</p>
        <button type="button" onClick={load}>
          {text(words.retry)}
        </button>
      </main>
    );
  }
  if (!loaded) return <main className={styles.wait}>{text(words.loading)}</main>;
  return (
    <main className={styles.district}>
      <Gauge />
      <Stage loaded={loaded} />
      <Report loaded={loaded} />
    </main>
  );
}
