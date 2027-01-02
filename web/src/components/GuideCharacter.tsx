// Círculo, Cuadrado y Triángulo, los de la web, mejorados: miran al puntero, parpadean, hablan y flotan.
// En el estilo Vidrio llevan brillo cromado (ver skins.css).
import { useEffect, useRef, useState } from 'react';
import type { GuideWho } from '../lib/guide';

const BODY: Record<GuideWho, { color: string; shape: React.ReactNode; eyeY: number; mouthY: number }> = {
  circle: { color: '#cb0f10', shape: <circle cx="50" cy="50" r="48" />, eyeY: 40, mouthY: 68 },
  square: { color: '#015cab', shape: <rect x="4" y="4" width="92" height="92" rx="10" />, eyeY: 38, mouthY: 70 },
  triangle: { color: '#f5d409', shape: <path d="M50 4 L97 94 Q98 97 94 97 H6 Q2 97 3 94 Z" />, eyeY: 58, mouthY: 80 },
};

export function GuideCharacter({ who, talking, size = 72, label }: { who: GuideWho; talking: boolean; size?: number; label: string }) {
  const b = BODY[who];
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
      setLook({ x: Math.cos(a) * 4, y: Math.sin(a) * 4 });
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, []);
  const eye = (cx: number) => (
    <g className="gs-guide-eye">
      <circle cx={cx} cy={b.eyeY} r="11" fill="#fff" />
      <circle cx={cx + look.x} cy={b.eyeY + look.y} r="5.5" fill="#1c1b18" />
    </g>
  );
  return (
    <svg ref={ref} role="img" aria-label={label} viewBox="0 0 100 100" width={size} height={size} className={`gs-guide-char gs-guide-${who} ${talking ? 'gs-guide-talking' : ''}`}>
      <defs>
        <linearGradient id={`gs-shine-${who}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g fill={b.color} stroke="#1c1b18" strokeWidth="3" strokeLinejoin="round">{b.shape}</g>
      {/* Brillo: en Clásico y Cartel apenas se ve; en Vidrio da el acabado cromado */}
      <g className="gs-guide-shine" fill={`url(#gs-shine-${who})`}>{b.shape}</g>
      {eye(35)}
      {eye(65)}
      <ellipse className="gs-guide-mouth" cx="50" cy={b.mouthY} rx="9" ry="7" fill="#1c1b18" />
    </svg>
  );
}
