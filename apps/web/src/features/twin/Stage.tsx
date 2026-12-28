import { useEffect, useRef, useState } from 'react';
import { words } from '../../lib/words.ts';
import { Model } from '../../model/Model.ts';
import { frameAt, type Loaded, useSession, useText, WET } from '../store.ts';
import styles from './Stage.module.css';

/** Holds the 3D model, and tells it what has changed. */
export default function Stage({ loaded }: { loaded: Loaded }) {
  const session = useSession();
  const { flood, hour, walls, tool, spot, showsReal, addWall, ask, setTool, undoWall } = session;
  const text = useText();
  const holder = useRef<HTMLDivElement>(null);
  const model = useRef<Model | null>(null);
  const [canDraw, setCanDraw] = useState(true);
  const frame = frameAt(flood, hour);

  useEffect(() => {
    if (!holder.current) return;
    try {
      model.current = new Model(holder.current, loaded.twin, loaded.land, {
        onAsk: ask,
        onWall: addWall,
      });
    } catch {
      setCanDraw(false);
    }
    return () => {
      model.current?.dispose();
      model.current = null;
    };
  }, [loaded, ask, addWall]);

  useEffect(() => model.current?.setWater(frame, WET), [frame]);
  useEffect(() => model.current?.setWalls(walls), [walls]);
  useEffect(() => model.current?.setBuilding(tool === 'build'), [tool]);
  useEffect(() => model.current?.setReal(showsReal), [showsReal]);
  const depth = spot === null ? 0 : (frame?.[spot] ?? 0);
  useEffect(() => model.current?.setSpot(spot, `${depth.toFixed(1)} m`), [spot, depth]);

  if (!canDraw) return <p className={styles.none}>{text(words.noModel)}</p>;
  return (
    <section className={styles.stage} aria-label={text(words.view)}>
      <div className={styles.model} ref={holder} dir="ltr" />
      <div className={styles.tools}>
        <button type="button" aria-pressed={tool === 'look'} onClick={() => setTool('look')}>
          {text(words.look)}
        </button>
        <button type="button" aria-pressed={tool === 'build'} onClick={() => setTool('build')}>
          {text(words.build)}
        </button>
        {walls.length > 0 && (
          <button type="button" onClick={undoWall}>
            {text(words.undo)}
          </button>
        )}
      </div>
      <div className={styles.zoom}>
        <button
          type="button"
          aria-label={text(words.zoomIn)}
          onClick={() => model.current?.zoom(1.5)}
        >
          +
        </button>
        <button
          type="button"
          aria-label={text(words.zoomOut)}
          onClick={() => model.current?.zoom(1 / 1.5)}
        >
          −
        </button>
      </div>
      <p className={styles.hint}>{text(tool === 'build' ? words.drawHint : words.lookHint)}</p>
    </section>
  );
}
