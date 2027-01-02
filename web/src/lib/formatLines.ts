import { ELEMENT_PREFIXES } from './constants';
import { FORCED_MARK, classify, stripStructuralPrefix } from './parser';
import type { EditableElementType } from '../types/guion';

/** Da a las líneas de la selección el formato del botón pulsado. Devuelve el texto nuevo, la zona a seleccionar y si algo no pudo tomar el formato. */
export function formatLines(text: string, selStart: number, selEnd: number, element: EditableElementType): { text: string; from: number; to: number; failed: boolean } {
  // El botón manda: se aplica a todas las líneas seleccionadas y, si la detección automática
  // no da ese formato, se fuerza con su marca (Fountain), que no sale al imprimir ni exportar.
  const lines = text.split('\n');
  const lineOf = (pos: number) => text.slice(0, pos).split('\n').length - 1;
  let first = lineOf(selStart);
  let last = selEnd > selStart && text[selEnd - 1] === '\n' ? lineOf(selEnd - 1) : lineOf(selEnd);
  const clsAt = (i: number) => classify(lines.join('\n'))[i]?.cls;
  const inDialogue = (c?: string) => c === 'CHARACTER' || c === 'DIALOGUE' || c === 'PARENTHETICAL';
  let failed = false;
  for (let i = first; i <= last; i++) {
    const current = lines[i].trim();
    if (!current && first !== last) continue;
    let body = stripStructuralPrefix(current).replace(/^[!@]/, '').replace(/^\.(?![.\s])/, '').trim();
    if (['ACT', 'SEQ', 'SCENE', 'CHARACTER', 'TRANSITION'].includes(element)) body = body.toUpperCase();
    let natural = body;
    if (element === 'SCENE') natural = /^(INT\.|EXT\.|INT\/EXT\.|I\/E\.|EST\.)\s/i.test(current) ? current.toUpperCase() : (ELEMENT_PREFIXES.SCENE ?? '') + body;
    if (element === 'PARENTHETICAL') natural = `(${body.replace(/^\(|\)$/g, '')})`;
    lines[i] = natural;
    if (clsAt(i) === element || (!body && element === 'ACTION')) continue;
    const mark = FORCED_MARK[element];
    if (mark) {
      lines[i] = mark + body;
      continue;
    }
    // Diálogo y acotación: se pegan al bloque del personaje de arriba
    let prev = i - 1;
    while (prev >= 0 && !lines[prev].trim()) prev--;
    if (prev >= 0 && prev < i - 1 && inDialogue(clsAt(prev))) {
      const gone = i - 1 - prev;
      lines.splice(prev + 1, gone);
      i -= gone;
      last -= gone;
      if (first > prev) first = prev + 1;
    }
    if (body && clsAt(i) !== element) failed = true;
  }
  const from = lines.slice(0, first).reduce((n, l) => n + l.length + 1, 0);
  const to = lines.slice(0, last + 1).reduce((n, l) => n + l.length + 1, 0) - 1;
  return { text: lines.join('\n'), from, to, failed };
}
