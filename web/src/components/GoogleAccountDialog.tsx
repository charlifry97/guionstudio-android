// «Cuenta de Google»: entrar, ver cómo está la nube, subir o no los medios y cerrar sesión en este dispositivo.
import { useState } from 'react';
import { Cloud, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { cloudMedia, forgetCloudState, loadCloudState, localFiles, pendingUpload, setCloudMedia, type CloudStatus } from '../lib/cloudFolder';
import { googleSession } from '../lib/googleSession';
import { GOOGLE_DICT, problemText } from '../lib/i18nGoogle';
import { ModalFrame, btnPrimary, btnSecondary } from './Modals';

export function GoogleAccountDialog({ status, projects, onSync, onClose }: {
  status: CloudStatus;
  /** Proyectos de este dispositivo, para saber si queda algo sin subir */
  projects: string[];
  onSync: () => Promise<void>;
  onClose: () => void;
}) {
  const { lang } = useI18n();
  const g = GOOGLE_DICT[lang];
  const session = googleSession();
  const [account, setAccount] = useState(session.account());
  const [media, setMedia] = useState(cloudMedia());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [askLeave, setAskLeave] = useState(false);

  const act = async (job: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await job();
    } catch (e) {
      setError(problemText(g, e));
    }
    setBusy(false);
  };
  const signIn = () => act(async () => {
    setAccount(await session.signIn());
    await onSync();
  });
  const leave = () => act(async () => {
    await session.signOut();
    forgetCloudState();
    setAccount(null);
    setAskLeave(false);
  });
  const trySignOut = () => act(async () => {
    const left = pendingUpload(await localFiles(projects, false), loadCloudState());
    if (left) setAskLeave(true);
    else await leave();
  });

  return (
    <ModalFrame title={g.account} subtitle={account ? undefined : g.intro} onClose={onClose}>
      <div className="flex flex-col gap-4 text-sm">
        {!account ? (
          <>
            <p className="text-[var(--gs-muted)]">{g.optional}</p>
            <button type="button" className={`${btnPrimary} self-start`} disabled={busy} onClick={() => void signIn()}>
              <LogIn className="w-3.5 h-3.5" /> {busy ? g.signingIn : g.signIn}
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              {account.picture && <img src={account.picture} alt="" referrerPolicy="no-referrer" className="w-10 h-10 rounded-full" />}
              <div className="min-w-0">
                <p className="font-semibold truncate">{account.name}</p>
                <p className="text-xs text-[var(--gs-muted)] truncate">{account.email}</p>
              </div>
            </div>
            <p role="status" className="inline-flex items-center gap-2"><Cloud className="w-4 h-4" /> {g.status[status]}</p>
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" className="mt-0.5" checked={media} onChange={(e) => { setMedia(e.target.checked); setCloudMedia(e.target.checked); }} /> {g.media}
            </label>
            {askLeave ? (
              <div className="rounded-xl border border-[var(--gs-border)] p-3 flex flex-col gap-2">
                <p>{g.pending}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btnPrimary} disabled={busy} onClick={() => void act(async () => { await onSync(); await leave(); })}>{g.uploadNow}</button>
                  <button type="button" className={btnSecondary} disabled={busy} onClick={() => void leave()}>{g.leaveAnyway}</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btnSecondary} disabled={busy || status === 'syncing'} onClick={() => void act(onSync)}>
                  <RefreshCw className="w-3.5 h-3.5" /> {g.syncNow}
                </button>
                <button type="button" className={btnSecondary} disabled={busy} onClick={() => void trySignOut()}>
                  <LogOut className="w-3.5 h-3.5" /> {g.signOut}
                </button>
              </div>
            )}
            <p className="text-xs text-[var(--gs-muted)]">{g.revoke}</p>
          </>
        )}
        {error && <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">{error}</p>}
      </div>
    </ModalFrame>
  );
}
