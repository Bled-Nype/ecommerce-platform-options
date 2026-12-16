'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SQ, SQ_PATTERNS } from '@/lib/sq';

export type Lang = 'en' | 'sq';
const KEY = 'qelq-lang';

/** Translate an English sentence. {n}-style placeholders are filled from vars. Unknown text stays English. */
export function translate(lang: Lang, en: string, vars?: Record<string, string | number>): string {
  let s = en;
  if (lang === 'sq') {
    s = SQ[en] ?? en;
    if (s === en) for (const [re, out] of SQ_PATTERNS) { const m = en.match(re); if (m) { s = out.replace(/\$(\d)/g, (_, i) => m[Number(i)]); break; } }
  }
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (en: string, vars?: Record<string, string | number>) => string };
const LangCtx = createContext<Ctx>({ lang: 'en', setLang: () => {}, t: (en, vars) => translate('en', en, vars) });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>('en');
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'sq' || saved === 'en') set(saved);
    } catch {}
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => {
    set(l);
    try { localStorage.setItem(KEY, l); } catch {}
  }, []);
  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (en, vars) => translate(lang, en, vars) }), [lang, setLang]);
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);

/** <T>Some English text</T>, shown in the visitor's language. */
export function T({ children, vars }: { children: string; vars?: Record<string, string | number> }) {
  const { t } = useLang();
  return <>{t(children, vars)}</>;
}

/** Text that comes from the database: English plus an optional Albanian version. */
export function L({ en, sq }: { en: string; sq?: string | null }) {
  const { lang } = useLang();
  return <>{lang === 'sq' && sq ? sq : en}</>;
}

export function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div className="langsw" role="group" aria-label="Language">
      <button type="button" className={lang === 'sq' ? 'on' : ''} onClick={() => setLang('sq')} aria-pressed={lang === 'sq'}>SQ</button>
      <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} aria-pressed={lang === 'en'}>EN</button>
    </div>
  );
}

/** Product description: paragraphs, with the last one styled as the story of the name. */
export function Desc({ en, sq }: { en: string; sq?: string | null }) {
  const { lang } = useLang();
  const paras = (lang === 'sq' && sq ? sq : en).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const origin = paras.length > 1 ? paras.pop()! : null;
  return (
    <div className="desc">
      {paras.map((t, i) => <p key={i}>{t}</p>)}
      {origin && <p className="origin">{origin}</p>}
    </div>
  );
}
