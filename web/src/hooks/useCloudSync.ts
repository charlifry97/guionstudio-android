import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { arrivedProjects, cloudStatus, oneAtATime, syncMotherFolder } from '../lib/cloudFolder';
import { coFolderOf, updateCoFolder } from '../lib/coDrive';
import { coWritersOf } from '../lib/coAuthor';
import { coStatusOf, syncProject, type CoStatus } from '../lib/coSync';
import { DriveError } from '../lib/drive';
import { foldersBridge } from '../lib/folderBridge';
import { cloudDrive, googleSession } from '../lib/googleSession';
import { isOnlineMode, setOnlineMode } from '../lib/online';
import { loadMyName } from '../lib/collaborators';
import type { ProjectDocument, RecentProjectEntry } from '../types/guion';

interface CloudSyncDeps {
  docsRef: RefObject<ProjectDocument[]>;
  recents: RecentProjectEntry[];
  activeDoc: ProjectDocument | null | undefined;
  updateDoc: (id: string, updater: (doc: ProjectDocument) => ProjectDocument) => void;
  notify: (message: string, opts: { duration: number }) => void;
  /** Nombre de quien firma si no hay uno guardado, y aviso de coescritura cerrada */
  someone: string;
  closedText: string;
  /** Online sin sesión de Google: abre la cuenta para entrar */
  askGoogle: () => void;
  /** Proyectos que llegan de Drive por primera vez a este dispositivo */
  onArrived: (entries: RecentProjectEntry[]) => void;
}

// La nube de Drive (Carpeta madre), el interruptor Online/Offline y la coescritura
export function useCloudSync({ docsRef, recents, activeDoc, updateDoc, notify, someone, closedText, askGoogle, onArrived }: CloudSyncDeps) {
  // La nube: al abrir, tras guardar y cada 5 minutos, con sesión de Google y Carpeta madre
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudError, setCloudError] = useState<unknown>(null);
  const cloudProjects = useCallback(() => [...(docsRef.current ?? []).map((d) => d.projectTitle), ...recents.map((e) => e.project.title || e.title)], [docsRef, recents]);
  // Offline: no se sincroniza solo, pero la sesión de Google sigue abierta
  const [online, setOnline] = useState(isOnlineMode);
  const onlineRef = useRef(online);
  onlineRef.current = online;
  const onArrivedRef = useRef(onArrived);
  onArrivedRef.current = onArrived;
  const cloudProjectsRef = useRef(cloudProjects);
  cloudProjectsRef.current = cloudProjects;
  // Una pasada cada vez. La de «Sincronizar» y «Subir ahora» avisa de los errores; la automática, no
  const cloudPass = useMemo(
    () =>
      oneAtATime(async () => {
        const drive = cloudDrive();
        if (!drive || !foldersBridge()) throw new DriveError('failed');
        setCloudBusy(true);
        try {
          const got = await syncMotherFolder(cloudProjectsRef.current(), drive);
          setCloudError(null);
          const arrived = arrivedProjects(got.download, cloudProjectsRef.current());
          if (arrived.length) onArrivedRef.current(arrived);
          // Solo si ha bajado algo: así «gs-refresh» no vuelve a lanzar la nube sin fin
          if (got.download.length || got.merged.length) {
            window.dispatchEvent(new Event('gs-refresh'));
            // Y lo que ha llegado entra al momento en lo que está abierto
            window.dispatchEvent(new Event('gs-synced'));
          }
        } catch (e) {
          setCloudError(e);
          throw e;
        } finally {
          setCloudBusy(false);
        }
      }),
    []
  );
  const runCloudSync = useCallback(async () => {
    if (!onlineRef.current || cloudPass.busy() || !cloudDrive() || !foldersBridge()) return;
    await cloudPass.now().catch(() => undefined);
  }, [cloudPass]);
  useEffect(() => {
    let timer = 0;
    // Tras guardar llega «gs-refresh»: se espera un poco para juntar varios guardados seguidos
    const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(() => void runCloudSync(), 8000); };
    const every = window.setInterval(() => void runCloudSync(), 5 * 60_000);
    void runCloudSync();
    window.addEventListener('gs-refresh', soon);
    return () => { window.clearTimeout(timer); window.clearInterval(every); window.removeEventListener('gs-refresh', soon); };
  }, [runCloudSync]);
  const askGoogleRef = useRef(askGoogle);
  askGoogleRef.current = askGoogle;
  // La página que contiene la app (web) puede pedir que se abra la cuenta
  useEffect(() => {
    const ask = () => askGoogleRef.current();
    window.addEventListener('gs-ask-google', ask);
    return () => window.removeEventListener('gs-ask-google', ask);
  }, []);
  const toggleOnline = useCallback((on: boolean) => {
    setOnlineMode(on);
    setOnline(on);
    onlineRef.current = on;
    if (!on) return;
    // Online pide entrar con Google: si no hay sesión, se abre la cuenta para entrar
    if (!googleSession().account()) {
      if (googleSession().available) askGoogleRef.current();
    } else void runCloudSync();
  }, [runCloudSync]);

  const [coStatus, setCoStatus] = useState<Record<string, CoStatus>>({});
  const [coBusy, setCoBusy] = useState('');
  const coSync = useCallback(async (doc: ProjectDocument) => {
    if (coStatusOf(doc).kind === 'none' || doc.extra.cowrite_closed) return;
    setCoBusy(doc.id);
    const got = await syncProject(doc, loadMyName() || someone);
    const latest = docsRef.current?.find((d) => d.id === doc.id);
    // Si se escribió mientras tanto, del autor se toma solo lo recogido; del coguionista, en la próxima
    if (latest === doc) updateDoc(doc.id, () => got.doc);
    else if (latest && coWritersOf(doc).length) {
      const { reviews, coPieces, cowriters, coSyncAt } = got.doc.extra;
      updateDoc(doc.id, (d) => ({ ...d, extra: { ...d.extra, reviews, coPieces, cowriters, coSyncAt } }));
    }
    const drive = coFolderOf(got.doc) ? cloudDrive() : null;
    // La copia de la carpeta de coescritura en Drive: si falla (sin conexión), se reintenta en la próxima
    if (drive) void updateCoFolder(got.doc, drive).then((n) => n && updateDoc(doc.id, (d) => ({ ...d, extra: { ...d.extra, coDrive: n.extra.coDrive } })), () => undefined);
    setCoStatus((prev) => ({ ...prev, [doc.id]: got.status }));
    if (got.status.kind === 'closed') notify(closedText, { duration: 9000 });
    setCoBusy('');
  }, [docsRef, updateDoc, notify, someone, closedText]);
  // Sola al abrir un proyecto con coescritura y cada vez que queda guardado
  const coKey = activeDoc && coStatusOf(activeDoc).kind !== 'none' && !activeDoc.modified ? activeDoc.id : '';
  const coSavedAt = activeDoc?.modified === false ? activeDoc.autosaveId + String(activeDoc.undoStack.length) : '';
  useEffect(() => {
    if (coKey && activeDoc) void coSync(activeDoc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coKey, coSavedAt]);

  return {
    online, toggleOnline, cloudProjects, syncNow: cloudPass.now,
    cloudState: cloudStatus(cloudBusy, cloudError),
    coStatus, coBusy, coSync,
  };
}
