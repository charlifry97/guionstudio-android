// Indicador de seguridad del proyecto (arreglo B) con el interruptor Online/Offline (arreglo 10):
// dice si los archivos están al día en Drive, en la Carpeta madre y por LAN.
import { useEffect, useRef, useState } from 'react';
import { Cloud, CloudOff, FolderOpen, Network, ShieldCheck } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import type { CloudStatus } from '../lib/cloudFolder';
import { GOOGLE_DICT } from '../lib/i18nGoogle';

type Tone = 'ok' | 'busy' | 'idle' | 'bad';
const TONE: Record<Tone, string> = { ok: 'bg-emerald-500', busy: 'bg-amber-400', idle: 'bg-neutral-400', bad: 'bg-red-500' };

export function SafetyIndicator({ google, online, onToggle, status, account, mother, onManage }: {
  /** Google disponible en este sistema; si no, el interruptor y Drive se ven desactivados, con dónde sí funcionan */
  google: boolean;
  online: boolean;
  onToggle: (on: boolean) => void;
  status: CloudStatus;
  account: boolean;
  mother: 'saved' | 'unsaved' | 'none';
  onManage: () => void;
}) {
  const { lang } = useI18n();
  const g = GOOGLE_DICT[lang];
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const driveTone: Tone = !google || !online || !account ? 'idle' : status === 'ok' ? 'ok' : status === 'syncing' ? 'busy' : 'bad';
  const driveText = !online ? g.driveOff : !account ? g.driveNoAccount : g.status[status];
  const motherTone: Tone = mother === 'saved' ? 'ok' : mother === 'unsaved' ? 'busy' : 'idle';
  const motherText = mother === 'saved' ? g.motherSaved : mother === 'unsaved' ? g.motherUnsaved : g.motherNone;
  // El punto del botón: lo peor de lo que está en uso
  const order: Tone[] = ['bad', 'busy', 'ok', 'idle'];
  const summary = order.find((t) => t === driveTone || t === motherTone) ?? 'idle';

  const row = (Icon: typeof Cloud, label: string, text: string, tone: Tone) => (
    <div className="flex items-start gap-2.5 py-1.5">
      <Icon className="w-4 h-4 mt-0.5 shrink-0 text-[var(--gs-muted)]" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[var(--gs-text)]">{label}</p>
        <p className="text-xs text-[var(--gs-muted)]">{text}</p>
      </div>
      <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 transition-colors duration-300 ${TONE[tone]}`} />
    </div>
  );

  return (
    <div ref={box} data-guide="safety" className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={g.safety}
        aria-label={g.safety}
        aria-expanded={open}
        className="gs-press group relative w-8 h-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer text-[var(--gs-text)] hover:bg-black/8 dark:hover:bg-white/10"
      >
        {online ? <ShieldCheck className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
        <span className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full transition-colors duration-300 ${TONE[summary]}`} />
      </button>
      {open && (
        <div className="gs-glass-popover gs-pop-in absolute right-0 top-10 z-50 w-72 rounded-xl p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[var(--gs-text)]">{g.safety}</p>
            <button
              type="button"
              role="switch"
              aria-checked={online}
              aria-label={online ? g.online : g.offline}
              disabled={!google}
              title={google ? undefined : g.onlyApp}
              onClick={() => google && onToggle(!online)}
              className={`gs-online-switch relative h-7 w-[92px] rounded-full shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 text-[11px] font-semibold ${online ? 'bg-emerald-600 text-white' : 'bg-black/10 dark:bg-white/14 text-[var(--gs-text)]'}`}
            >
              <span className={`absolute inset-y-0 flex items-center ${online ? 'left-3' : 'right-3'}`}>{online ? g.online : g.offline}</span>
              <span className="gs-online-thumb absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center text-neutral-700" style={{ transform: `translateX(${online ? 64 : 0}px)` }}>
                {online ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
              </span>
            </button>
          </div>
          <p className="text-xs text-[var(--gs-muted)]">{!google ? g.onlyApp : online ? g.onlineHint : g.offlineHint}</p>
          <div className="border-t border-[var(--gs-border)] pt-1">
            {row(Cloud, g.drive, google ? driveText : g.onlyAppShort, driveTone)}
            {row(FolderOpen, g.mother, motherText, motherTone)}
            {row(Network, g.lan, g.lanManual, 'idle')}
          </div>
          {google && (
            <button type="button" onClick={() => { setOpen(false); onManage(); }} className="self-start text-xs font-medium text-[var(--gs-text)] underline underline-offset-2 cursor-pointer">
              {g.manage}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
