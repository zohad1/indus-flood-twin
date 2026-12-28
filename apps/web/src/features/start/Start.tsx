import { useEffect, useState } from 'react';
import { words } from '../../lib/words.ts';
import { useSession, useText } from '../store.ts';
import styles from './Start.module.css';
import Vine, { type Rivers } from './Vine.tsx';

export default function Start() {
  const { index, hasFailed, language, load } = useSession();
  const text = useText();
  const [rivers, setRivers] = useState<Rivers | null>(null);

  useEffect(() => {
    fetch('/data/rivers.json')
      .then((response) => response.json())
      .then(setRivers, () => setRivers(null));
  }, []);

  return (
    <main className={styles.start}>
      <div className={styles.intro}>
        <h1>{text(words.title)}</h1>
        <p>{text(words.intro)}</p>
        {hasFailed && (
          <p role="alert">
            {text(words.failed)}{' '}
            <button type="button" onClick={load}>
              {text(words.retry)}
            </button>
          </p>
        )}
        <nav aria-label={text(words.districts)}>
          <ul>
            {index.map(({ id, name, river }) => (
              <li key={id}>
                <a href={`#${language}/${id}`}>
                  {text(name)} <small>{text(river)}</small>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {rivers && <Vine rivers={rivers} index={index} />}
    </main>
  );
}
