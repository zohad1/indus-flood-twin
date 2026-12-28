import { useMemo } from 'react';
import {
  checkText,
  depthText,
  hoursText,
  onRiver,
  riverIs,
  setTo,
  underWater,
  wallEffect,
  words,
} from '../../lib/words.ts';
import { frameAt, HOURS, harmAt, type Loaded, useSession, useText, wallHarm } from '../store.ts';
import styles from './Report.module.css';
import Towns from './Towns.tsx';

/** What the flood means, in words. */
export default function Report({ loaded }: { loaded: Loaded }) {
  const session = useSession();
  const { id, index, language, rise, flood, open, hour, isPlaying, spot, showsReal, news } =
    session;
  const text = useText();
  const { name, river } = loaded.twin.about;
  const check = index.find((entry) => entry.id === id)?.check;
  const year = loaded.twin.about.flood;
  const frame = frameAt(flood, hour);
  const harm = useMemo(() => frame && harmAt(loaded, frame), [loaded, frame]);

  // Both floods must have reached this hour before they can be compared.
  const before = open?.frames[hour];
  const after = flood?.frames[hour];
  const effect = useMemo(
    () => (flood !== open && before && after ? wallHarm(loaded, before, after) : null),
    [loaded, flood, open, before, after],
  );
  const computed = (flood?.frames.length ?? 1) - 1;
  const isWetSpot = spot !== null && frame && (frame[spot] as number) >= 0.15;

  return (
    <section className={styles.report} data-news={news}>
      <a className={styles.back} href={`#${language}`}>
        {text(words.back)}
      </a>
      <h1>{text(name)}</h1>
      <p className={styles.river}>{text(onRiver(river))}</p>

      {harm ? (
        <>
          <div className={styles.time}>
            <button type="button" onClick={() => session.setPlaying(!isPlaying)}>
              {text(isPlaying ? words.pause : words.play)}
            </button>
            <input
              type="range"
              min={0}
              max={HOURS}
              value={hour}
              aria-label={text(words.time)}
              aria-valuetext={text(hoursText(hour))}
              onChange={(event) => session.setHour(Math.min(Number(event.target.value), computed))}
            />
            <output>{text(hoursText(hour))}</output>
          </div>
          <p className={styles.harm}>
            {text(riverIs(rise))} {text(underWater(hour, harm.area, harm.people))}
          </p>
          {effect && (
            <p className={styles.effect}>{text(wallEffect(effect.saved, effect.harmed))}</p>
          )}
        </>
      ) : (
        <p className={styles.harm}>{text(words.pull)}</p>
      )}
      {spot !== null && (
        <p className={styles.spot}>
          <strong>{text(words.here)}:</strong>{' '}
          {isWetSpot
            ? text(depthText(frame[spot] as number, flood?.arrival?.[spot] ?? Number.NaN))
            : text(words.dry)}
        </p>
      )}

      <Towns loaded={loaded} frame={frame} />

      <h2>{text(words.realFlood)}</h2>
      {check && (
        <>
          <label className={styles.real}>
            <input
              type="checkbox"
              checked={showsReal}
              onChange={(event) => session.showReal(event.target.checked)}
            />
            <span>
              {text(words.showReal)} ({year})
            </span>
          </label>
          <p>{text(checkText(year, check.rise, check.found, check.right))}</p>
          {year === 2022 && <p>{text(words.rain)}</p>}
          {rise !== check.rise && (
            <button type="button" onClick={() => session.setRise(check.rise)}>
              {text(setTo(check.rise))}
            </button>
          )}
        </>
      )}

      <h2>{text(words.limits)}</h2>
      <p>{text(words.limitsText)}</p>
    </section>
  );
}
