'use client';
import { T } from './I18n';
import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'qelq-intro-seen';

/**
 * Full-screen logo transition shown once per visit.
 * Muted (browsers block sound on autoplay), skippable, and it never traps anyone:
 * if the video can't play within a few seconds the site simply appears.
 */
export default function Intro() {
  const [phase, setPhase] = useState<'show' | 'out' | 'gone'>('show');
  const videoRef = useRef<HTMLVideoElement>(null);
  const started = useRef(false);

  const finish = useCallback(() => {
    setPhase((p) => (p === 'show' ? 'out' : p));
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {}
    setTimeout(() => setPhase('gone'), 950);
  }, []);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(KEY) === '1';
    } catch {}
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (seen || reduce) {
      setPhase('gone');
      return;
    }
    document.documentElement.style.overflow = 'hidden';
    const noStart = setTimeout(() => {
      if (!started.current) finish(); // autoplay blocked or very slow connection
    }, 4500);
    const hardStop = setTimeout(finish, 12000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    };
    window.addEventListener('keydown', onKey);
    videoRef.current?.play().catch(() => {});
    return () => {
      clearTimeout(noStart);
      clearTimeout(hardStop);
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [finish]);

  useEffect(() => {
    if (phase === 'gone') document.documentElement.style.overflow = '';
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div className={`intro ${phase === 'out' ? 'out' : ''}`} role="dialog" aria-label="QELQ FORM intro">
      <video
        ref={videoRef}
        src="/video/intro.mp4"
        muted
        playsInline
        autoPlay
        preload="auto"
        onPlaying={() => (started.current = true)}
        onEnded={finish}
        onError={finish}
      />
      <button className="skip" onClick={finish}><T>Skip</T></button>
    </div>
  );
}
