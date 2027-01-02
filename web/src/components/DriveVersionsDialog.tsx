// «Recuperar versión anterior»: las versiones de Drive del guion de este proyecto; una se abre como proyecto aparte.
import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { loadCloudState } from '../lib/cloudFolder';
import { cloudPathOf, listVersions, openVersion } from '../lib/driveSync';
import { cloudDrive } from '../lib/googleSession';
import { GOOGLE_DICT, problemText } from '../lib/i18nGoogle';
import { ModalFrame, btnSecondary } from './Modals';

export function DriveVersionsDialog({ title, onOpen, onClose }: { title: string; onOpen: (raw: string, label: string) => void; onClose: () => void }) {
  const { lang } = useI18n();
  const g = GOOGLE_DICT[lang];
  const [list, setList] = useState<{ id: string; when: string }[] | null>(null);
  const [error, setError] = useState('');
  const state = loadCloudState();
  const path = cloudPathOf(title, state);
  const when = (iso: string) => new Date(iso).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' });

  useEffect(() => {
    const d = cloudDrive();
    if (!d || !path) return setList([]);
    listVersions(path, state, d).then(setList, (e) => { setError(problemText(g, e)); setList([]); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = async (id: string, at: string) => {
    const d = cloudDrive();
    if (!d || !path) return;
    try {
      onOpen(await openVersion(path, id, state, d), g.versionOf(title, when(at)));
    } catch (e) {
      setError(problemText(g, e));
    }
  };

  return (
    <ModalFrame title={g.versions} subtitle={g.versionsIntro} onClose={onClose}>
      <div className="flex flex-col gap-2 text-sm">
        {list?.length === 0 && !error && <p className="text-[var(--gs-muted)]">{g.noVersions}</p>}
        <ul className="flex flex-col gap-1.5 max-h-[50vh] overflow-y-auto">
          {list?.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--gs-border)] px-3 py-2">
              <span className="inline-flex items-center gap-2"><History className="w-3.5 h-3.5 text-[var(--gs-muted)]" /> {when(v.when)}</span>
              <button type="button" className={btnSecondary} onClick={() => void open(v.id, v.when)}>{g.open}</button>
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">{error}</p>}
      </div>
    </ModalFrame>
  );
}
