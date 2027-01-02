// Guía de uso: un foco sobre cada parte del programa y Rec, Stop o Play, que la explican con sus ruiditos desde una pompa.
// Solo sale una criatura a la vez. El movimiento lo lleva src/lib/guideStage.ts.
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { GUIDE_DICT, GUIDE_NAMES, GUIDE_WHO, guidePages, guideSound, setGuideSound, type GuidePart } from '../lib/guide';
import { createStage, type Stage } from '../lib/guideStage';
import { GuideCharacter } from './GuideCharacter';

type Box = { top: number; left: number; width: number; height: number } | null;
const PAD = 8;
const boxOf = (target?: string): Box => {
  const r = target ? document.querySelector<HTMLElement>(target)?.getBoundingClientRect() : null;
  return r && r.width > 0 && r.height > 0 ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null;
};

export function Guide({ part, onClose }: { part: GuidePart; onClose: (done: boolean) => void }) {
  const { lang } = useI18n();
  const d = GUIDE_DICT[lang];
  const pages = useMemo(() => guidePages(part, lang), [part, lang]);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box>(null);
  const [sound, setSound] = useState(guideSound);
  const soundNow = useRef(sound);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const page = pages[i];
  const last = i === pages.length - 1;

  useLayoutEffect(() => {
    const s = (stage.current = createStage(root.current!));
    return () => {
      s.stop();
      stage.current = null;
    };
  }, []);

  const show = useCallback(() => {
    // Dónde está lo que se señala (si no se ve, el paso va en el centro)
    const b = boxOf(page.target);
    setBox(b);
    // Al saludar o despedirse se pasan el turno solos
    stage.current?.show({ who: page.who, text: page.text, box: b, sound: soundNow.current, onSpoken: () => page.passes && setI((n) => Math.min(pages.length - 1, n + 1)) });
  }, [page, pages]);
  useLayoutEffect(show, [show]);
  useEffect(() => {
    let wait = 0;
    const again = () => {
      window.clearTimeout(wait);
      wait = window.setTimeout(show, 150);
    };
    window.addEventListener('resize', again);
    return () => {
      window.clearTimeout(wait);
      window.removeEventListener('resize', again);
    };
  }, [show]);

  const next = useCallback(() => (last ? onClose(true) : setI((n) => n + 1)), [last, onClose]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(false);
      // Intro ya lo recoge el botón con el foco
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [next, onClose]);

  const toggleSound = () => {
    soundNow.current = !sound;
    setGuideSound(!sound);
    setSound(!sound);
    if (sound) stage.current?.hush();
    else show();
  };

  return (
    <div ref={root} className="gs-guide fixed inset-0 z-[200] overflow-clip" role="dialog" aria-modal="true" aria-label={d.menu}>
      {/* Foco: todo oscuro menos lo que se explica */}
      {box ? <div className="gs-guide-spot fixed rounded-xl pointer-events-none" style={box} /> : <div className="fixed inset-0 bg-[rgba(12,14,20,0.62)]" />}
      <div data-piece="card" className="gs-guide-card" onClick={() => stage.current?.finish()}>
        <canvas data-piece="film" aria-hidden="true" />
        <p className="sr-only" aria-live="polite">{`${GUIDE_NAMES[page.who]}: ${page.text}`}</p>
        <p data-piece="words" className="gs-guide-words" aria-hidden="true">
          {page.text.split(/\s+/).map((w, n) => (
            <Fragment key={`${i}-${n}`}>
              <span>{w}</span>{' '}
            </Fragment>
          ))}
        </p>
        <div data-piece="foot" className="gs-guide-foot">
          <div className="flex items-center gap-1.5">
            <b>{GUIDE_NAMES[page.who]}</b>
            <button type="button" className="gs-guide-icon" aria-pressed={sound} aria-label={sound ? d.soundOff : d.soundOn} title={sound ? d.soundOff : d.soundOn} onClick={toggleSound}>
              {sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            {pages.length > 1 && (
              <span className="ml-auto flex gap-1" aria-hidden="true">
                {pages.map((_, n) => <i key={n} className={`w-1.5 h-1.5 rounded-full ${n === i ? 'bg-white' : 'bg-white/30'}`} />)}
              </span>
            )}
          </div>
          <div className="flex items-center justify-end gap-2">
            {!last && <button type="button" className="gs-guide-skip mr-auto" onClick={() => onClose(false)}>{d.skip}</button>}
            {i > 0 && <button type="button" className="gs-guide-btn" onClick={() => setI(i - 1)}>{d.back}</button>}
            <button type="button" autoFocus className="gs-guide-btn gs-guide-go" onClick={next}>{last ? (part === 'editor' ? d.done : d.gotIt) : d.next}</button>
          </div>
        </div>
      </div>
      <div data-piece="drops" className="absolute inset-0 pointer-events-none" aria-hidden="true" />
      {GUIDE_WHO.map((who) => <GuideCharacter key={who} who={who} />)}
    </div>
  );
}
