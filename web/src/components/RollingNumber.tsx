import React from 'react';

// Cifras de cuentakilómetros: cada una es una tira 0–9 que rueda hasta su valor con
// inercia y un pequeño rebote al llegar. Las columnas se cuentan desde la derecha,
// así las unidades siguen siendo la misma tira aunque el número gane cifras.
function Digit({ d, place }: { d: number; place: number }) {
  return (
    <span className="gs-roll-col" aria-hidden="true">
      <span className="gs-roll-strip" style={{ transform: `translateY(${-d * 10}%)`, transitionDuration: `${420 + place * 90}ms` }}>
        {'0123456789'.split('').map((n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </span>
  );
}

export function RollingNumber({ value }: { value: string }) {
  const chars = value.split('');
  return (
    <span className="gs-roll" aria-label={value}>
      {chars.map((c, i) => {
        const place = chars.length - 1 - i;
        return /\d/.test(c) ? <Digit key={`d${place}`} d={Number(c)} place={place} /> : <span key={`c${place}`} aria-hidden="true">{c}</span>;
      })}
    </span>
  );
}

/** Texto con números: los números ruedan y el resto queda igual (vale para cualquier idioma) */
export function RollingText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\d+(?:[.,]\d+)*)/).map((part, i) => (i % 2 ? <RollingNumber key={i} value={part} /> : <React.Fragment key={i}>{part}</React.Fragment>))}
    </>
  );
}
