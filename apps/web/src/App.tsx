import { lazy, Suspense, useEffect } from 'react';
import styles from './App.module.css';
import Start from './features/start/Start.tsx';
import { useSession, useText } from './features/store.ts';
import { readHash } from './lib/hash.ts';
import { words } from './lib/words.ts';

// The 3D model is large, and the start page does not need it.
const District = lazy(() => import('./features/twin/District.tsx'));

export default function App() {
  const { language, id, go, load } = useSession();
  const text = useText();
  const other = language === 'en' ? 'ur' : 'en';

  useEffect(() => {
    void load();
    const onHash = () => {
      const { language, id } = readHash(location.hash);
      go(language, id);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, [load, go]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
  }, [language]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <a className={styles.name} href={`#${language}`}>
          {text(words.name)}
        </a>
        <button type="button" lang={other} onClick={() => go(other, id)}>
          {words.other[other]}
        </button>
      </header>
      {id ? (
        <Suspense fallback={<main className={styles.wait}>{text(words.loading)}</main>}>
          <District key={id} />
        </Suspense>
      ) : (
        <Start />
      )}
      <footer className={styles.footer}>
        <p>
          {text(words.notWarning)} <a href="https://ffd.pmd.gov.pk">{text(words.forecasting)}</a>,{' '}
          <a href="https://www.ndma.gov.pk">NDMA</a>
        </p>
        <a href="https://github.com/zohad1/indus-flood-twin">{text(words.source)}</a>
      </footer>
    </div>
  );
}
