import type { Language } from '@indus-flood-twin/flow';

/** The address says what is shown: `#ur/multan` is Multan in Urdu, `#en` is the start page. */
export function readHash(hash: string): { language: Language; id: string | null } {
  const [first, second] = hash.replace(/^#/, '').split('/');
  const language = first === 'ur' ? 'ur' : 'en';
  return { language, id: second && /^[a-z]+$/.test(second) ? second : null };
}

export const toHash = (language: Language, id: string | null) =>
  id ? `#${language}/${id}` : `#${language}`;
