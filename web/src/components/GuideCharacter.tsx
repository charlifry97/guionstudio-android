// Las piezas de Rec, Stop o Play: el cuerpo de gominola, los ojos con sus párpados y la boca. Las mueve src/lib/guideStage.ts.
import type { GuideWho } from '../lib/guide';
import { BODY, BODY_PX } from '../lib/guideBody';

const INK = '#1c1b18';

export function GuideCharacter({ who }: { who: GuideWho }) {
  const clip = `gs-guide-clip-${who}`;
  const lid = { fill: BODY[who].lid, stroke: BODY[who].deep, strokeWidth: 1.6 };
  const eye = (
    <g className="gs-eye">
      <circle r="11" fill="#fff" />
      <g clipPath={`url(#${clip})`}>
        <circle className="gs-pupil" r="5.5" fill={INK} />
        <path className="gs-lid-low" {...lid} />
        <path className="gs-lid-up" {...lid} />
      </g>
    </g>
  );
  return (
    <div className="gs-guide-actor" data-actor={who} aria-hidden="true">
      <div className="gs-guide-edge">
        <div className="gs-guide-mass">
          <canvas width={BODY_PX} height={BODY_PX} className={`gs-guide-body gs-guide-body-${who}`} />
          <svg viewBox="-2 -2 104 104">
            <clipPath id={clip}>
              <circle r="11.4" />
            </clipPath>
            {eye}
            {eye}
            <path className="gs-mouth" fill={INK} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
