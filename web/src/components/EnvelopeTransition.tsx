import { useEffect, useLayoutEffect, useRef } from 'react';

export interface EnvelopeOrigin {
  rect: { left: number; top: number; width: number; height: number };
  bg?: string;
  color?: string;
  borderColor?: string;
  borderRadius?: string;
  label?: string;
}

export interface EnvelopeLaunch {
  id: string;
  origin: EnvelopeOrigin;
  title: string;
  previewLines: string[];
  paperBg: string;
  paperText: string;
  paperBorder: string;
  ready: boolean;
}


/**
 * Capture geometry and discreet styling from the clicked button/row so the
 * minimalist back face of the envelope genuinely morphs from that button.
 */
export function captureEnvelopeOrigin(
  el: HTMLElement | null | undefined,
  fallbackLabel?: string
): EnvelopeOrigin {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  if (!el || typeof el.getBoundingClientRect !== 'function') {
    const w = 220;
    const h = 52;
    return {
      rect: { left: (vw - w) / 2, top: (vh - h) / 2, width: w, height: h },
      label: fallbackLabel,
    };
  }

  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) {
    const w = 220;
    const h = 52;
    return {
      rect: { left: (vw - w) / 2, top: (vh - h) / 2, width: w, height: h },
      label: fallbackLabel,
    };
  }

  const cs = window.getComputedStyle(el);
  const transparentBg =
    !cs.backgroundColor ||
    cs.backgroundColor === 'transparent' ||
    cs.backgroundColor === 'rgba(0, 0, 0, 0)';

  return {
    rect: { left: r.left, top: r.top, width: r.width, height: r.height },
    bg: transparentBg ? undefined : cs.backgroundColor,
    color: cs.color || undefined,
    borderColor: cs.borderColor || undefined,
    borderRadius: cs.borderRadius || undefined,
    label: fallbackLabel,
  };
}


/** Sin animación: el proyecto se muestra en cuanto está listo (Carlos quitó el sobre) */
export function EnvelopeTransition({
  launch,
  onRevealWorkspace,
  onComplete,
}: {
  launch: EnvelopeLaunch;
  onRevealWorkspace: () => void;
  onComplete: () => void;
}) {
  const done = useRef({ onRevealWorkspace, onComplete });
  done.current = { onRevealWorkspace, onComplete };

  useLayoutEffect(() => {
    document.documentElement.classList.add('gs-paper-pending');
    return () => document.documentElement.classList.remove('gs-paper-pending');
  }, [launch.id]);

  useEffect(() => {
    if (!launch.ready) return;
    done.current.onRevealWorkspace();
    done.current.onComplete();
  }, [launch.id, launch.ready]);

  return null;
}
