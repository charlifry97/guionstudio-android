// Textos de la cuenta de Google y la nube en Drive, en los cuatro idiomas de la app.
import type { UILanguage } from '../types/guion';

type Problem = 'offline' | 'auth' | 'cancelled' | 'quota' | 'not-found' | 'bad-email' | 'failed';
export interface GoogleText {
  account: string;
  intro: string;
  optional: string;
  signIn: string;
  signingIn: string;
  status: Record<'ok' | 'syncing' | 'offline' | 'quota' | 'expired', string>;
  media: string;
  syncNow: string;
  signOut: string;
  pending: string;
  uploadNow: string;
  leaveAnyway: string;
  revoke: string;
  problems: Record<Problem, string>;
  safety: string;
  online: string;
  offline: string;
  onlineHint: string;
  offlineHint: string;
  drive: string;
  driveOff: string;
  driveNoAccount: string;
  mother: string;
  motherSaved: string;
  motherUnsaved: string;
  motherNone: string;
  lan: string;
  lanManual: string;
  /** Sin Google en este sistema (el navegador): el interruptor se ve, pero explica dónde funciona */
  /** En el navegador, guardar sin título */
  needTitle: string;
  onlyApp: string;
  onlyAppShort: string;
  manage: string;
  cutDrive: string;
  send: string;
  email: string;
  sent: (who: string) => string;
  versions: string;
  versionsIntro: string;
  noVersions: string;
  open: string;
  versionOf: (title: string, date: string) => string;
}

export const GOOGLE_DICT: Record<UILanguage, GoogleText> = {
  es: {
    account: 'Cuenta de Google',
    intro: 'Tu Carpeta madre se guarda también en tu Google Drive, en la carpeta «GuionStudio». Solo suben los guiones (.guion).',
    optional: 'Es opcional: sin cuenta, GuionStudio funciona igual.',
    signIn: 'Entrar con Google',
    signingIn: 'Termina en el navegador que se ha abierto…',
    needTitle: 'Ponle título al proyecto (F2) y se guardará en tu Google Drive.',
    onlyApp: 'Entrar con Google funciona en la app instalada: escritorio y móvil.', onlyAppShort: 'Solo en la app instalada',
    safety: 'Seguridad del proyecto', online: 'Online', offline: 'Offline', onlineHint: 'Se sincroniza solo con tu Drive.', offlineHint: 'Sincronización automática parada. Tu sesión de Google sigue abierta.', drive: 'Drive', driveOff: 'En pausa (Offline)', driveNoAccount: 'Sin entrar con Google', mother: 'Carpeta madre', motherSaved: 'Guardado', motherUnsaved: 'Cambios sin guardar', motherNone: 'No conectada', lan: 'LAN', lanManual: 'A mano: menú ☰ → Sincronización LAN', manage: 'Cuenta de Google…', cutDrive: 'Aviso: seguirá viendo la carpeta «Coescritura» de tu Drive hasta que le quites el acceso desde Drive.',
    status: { ok: 'Nube: al día', syncing: 'Nube: subiendo…', offline: 'Nube: sin conexión; se sube al volver', quota: 'Tu Drive está lleno', expired: 'Sesión caducada: vuelve a entrar' },
    media: 'Subir también los medios de Referencias (vídeos, imágenes, audio)',
    syncNow: 'Sincronizar ahora',
    signOut: 'Cerrar sesión en este dispositivo',
    pending: 'Quedan cambios sin subir a tu Drive.',
    uploadNow: 'Subir ahora',
    leaveAnyway: 'Salir igualmente',
    revoke: 'Si pierdes un dispositivo, quítale el acceso desde tu cuenta de Google: myaccount.google.com → Seguridad → Aplicaciones de terceros → GuionStudio.',
    problems: {
      offline: 'Sin conexión. Se intentará de nuevo al volver.',
      auth: 'La sesión de Google ha caducado. Vuelve a entrar.',
      cancelled: 'No se ha completado la entrada con Google. Puedes probar otra vez.',
      quota: 'Tu Drive está lleno. Todo sigue guardado en este dispositivo.',
      'not-found': 'Ese archivo ya no está en tu Drive.',
      'bad-email': 'Revisa el correo: no parece válido.',
      failed: 'Google no ha respondido bien. Prueba otra vez.',
    },
    send: 'Enviar por Drive',
    email: 'Correo de quien lo recibe',
    sent: (who) => `Listo. ${who} lo tiene en su Drive («Compartidos conmigo») y le llega un correo con el enlace.`,
    versions: 'Recuperar versión anterior',
    versionsIntro: 'Versiones guardadas en tu Drive. Se abre como un proyecto aparte: el actual no se toca.',
    noVersions: 'Este proyecto aún no tiene versiones en tu Drive.',
    open: 'Abrir',
    versionOf: (title, date) => `${title} (versión del ${date})`,
  },
  en: {
    account: 'Google account',
    intro: 'Your mother folder is also kept in your Google Drive, in the “GuionStudio” folder. Only scripts (.guion) are uploaded.',
    optional: 'It is optional: without an account, GuionStudio works the same.',
    signIn: 'Sign in with Google',
    signingIn: 'Finish in the browser that just opened…',
    needTitle: 'Give the project a title (F2) and it will be saved to your Google Drive.',
    onlyApp: 'Signing in with Google works in the installed app: desktop and mobile.', onlyAppShort: 'Only in the installed app',
    safety: 'Project safety', online: 'Online', offline: 'Offline', onlineHint: 'Syncs with your Drive by itself.', offlineHint: 'Automatic sync paused. Your Google session stays open.', drive: 'Drive', driveOff: 'Paused (Offline)', driveNoAccount: 'Not signed in with Google', mother: 'Mother folder', motherSaved: 'Saved', motherUnsaved: 'Unsaved changes', motherNone: 'Not connected', lan: 'LAN', lanManual: 'By hand: menu ☰ → LAN sync', manage: 'Google account…', cutDrive: 'Note: they can still see the «Coescritura» folder in your Drive until you remove their access in Drive.',
    status: { ok: 'Cloud: up to date', syncing: 'Cloud: uploading…', offline: 'Cloud: offline; it uploads when you are back', quota: 'Your Drive is full', expired: 'Session expired: sign in again' },
    media: 'Also upload References media (video, images, audio)',
    syncNow: 'Sync now',
    signOut: 'Sign out on this device',
    pending: 'Some changes are not in your Drive yet.',
    uploadNow: 'Upload now',
    leaveAnyway: 'Sign out anyway',
    revoke: 'If you lose a device, remove its access from your Google account: myaccount.google.com → Security → Third-party apps → GuionStudio.',
    problems: {
      offline: 'Offline. It will try again when you are back.',
      auth: 'Your Google session expired. Sign in again.',
      cancelled: 'Google sign-in was not completed. You can try again.',
      quota: 'Your Drive is full. Everything is still saved on this device.',
      'not-found': 'That file is no longer in your Drive.',
      'bad-email': 'Check the email address: it does not look valid.',
      failed: 'Google did not answer properly. Try again.',
    },
    send: 'Send via Drive',
    email: 'Recipient’s email',
    sent: (who) => `Done. ${who} has it in their Drive (“Shared with me”) and gets an email with the link.`,
    versions: 'Recover an earlier version',
    versionsIntro: 'Versions kept in your Drive. It opens as a separate project: the current one is untouched.',
    noVersions: 'This project has no versions in your Drive yet.',
    open: 'Open',
    versionOf: (title, date) => `${title} (version of ${date})`,
  },
  fr: {
    account: 'Compte Google',
    intro: 'Votre dossier mère est aussi gardé dans votre Google Drive, dans le dossier « GuionStudio ». Seuls les scénarios (.guion) sont envoyés.',
    optional: 'C’est facultatif : sans compte, GuionStudio fonctionne pareil.',
    signIn: 'Se connecter avec Google',
    signingIn: 'Terminez dans le navigateur qui vient de s’ouvrir…',
    needTitle: 'Donnez un titre au projet (F2) et il sera enregistré dans votre Google Drive.',
    onlyApp: 'La connexion avec Google fonctionne dans l’application installée : ordinateur et mobile.', onlyAppShort: 'Seulement dans l’application installée',
    safety: 'Sécurité du projet', online: 'En ligne', offline: 'Hors ligne', onlineHint: 'Se synchronise tout seul avec votre Drive.', offlineHint: 'Synchronisation automatique en pause. Votre session Google reste ouverte.', drive: 'Drive', driveOff: 'En pause (hors ligne)', driveNoAccount: 'Non connecté à Google', mother: 'Dossier mère', motherSaved: 'Enregistré', motherUnsaved: 'Modifications non enregistrées', motherNone: 'Non connecté', lan: 'LAN', lanManual: 'À la main : menu ☰ → Synchronisation LAN', manage: 'Compte Google…', cutDrive: "Attention : cette personne voit encore le dossier « Coescritura » de votre Drive tant que vous ne lui retirez pas l'accès dans Drive.",
    status: { ok: 'Nuage : à jour', syncing: 'Nuage : envoi…', offline: 'Nuage : hors ligne ; envoi au retour', quota: 'Votre Drive est plein', expired: 'Session expirée : reconnectez-vous' },
    media: 'Envoyer aussi les médias des Références (vidéos, images, audio)',
    syncNow: 'Synchroniser',
    signOut: 'Se déconnecter sur cet appareil',
    pending: 'Des modifications ne sont pas encore dans votre Drive.',
    uploadNow: 'Envoyer maintenant',
    leaveAnyway: 'Se déconnecter quand même',
    revoke: 'Si vous perdez un appareil, retirez son accès depuis votre compte Google : myaccount.google.com → Sécurité → Applications tierces → GuionStudio.',
    problems: {
      offline: 'Hors ligne. Nouvel essai au retour.',
      auth: 'Votre session Google a expiré. Reconnectez-vous.',
      cancelled: 'La connexion à Google n’est pas terminée. Vous pouvez réessayer.',
      quota: 'Votre Drive est plein. Tout reste enregistré sur cet appareil.',
      'not-found': 'Ce fichier n’est plus dans votre Drive.',
      'bad-email': 'Vérifiez l’adresse : elle ne semble pas valide.',
      failed: 'Google n’a pas bien répondu. Réessayez.',
    },
    send: 'Envoyer par Drive',
    email: 'E-mail du destinataire',
    sent: (who) => `C’est fait. ${who} l’a dans son Drive (« Partagés avec moi ») et reçoit un e-mail avec le lien.`,
    versions: 'Récupérer une version antérieure',
    versionsIntro: 'Versions gardées dans votre Drive. Elle s’ouvre comme un projet à part : l’actuel n’est pas touché.',
    noVersions: 'Ce projet n’a pas encore de versions dans votre Drive.',
    open: 'Ouvrir',
    versionOf: (title, date) => `${title} (version du ${date})`,
  },
  pt: {
    account: 'Conta Google',
    intro: 'A sua pasta-mãe também fica no seu Google Drive, na pasta «GuionStudio». Só os roteiros (.guion) são enviados.',
    optional: 'É opcional: sem conta, o GuionStudio funciona igual.',
    signIn: 'Entrar com o Google',
    signingIn: 'Termine no navegador que se abriu…',
    needTitle: 'Dê um título ao projeto (F2) e ele será salvo no seu Google Drive.',
    onlyApp: 'Entrar com o Google funciona no app instalado: computador e celular.', onlyAppShort: 'Só no app instalado',
    safety: 'Segurança do projeto', online: 'Online', offline: 'Offline', onlineHint: 'Sincroniza sozinho com o seu Drive.', offlineHint: 'Sincronização automática em pausa. A sessão do Google continua aberta.', drive: 'Drive', driveOff: 'Em pausa (Offline)', driveNoAccount: 'Sem entrar com o Google', mother: 'Pasta-mãe', motherSaved: 'Salvo', motherUnsaved: 'Alterações não salvas', motherNone: 'Não conectada', lan: 'LAN', lanManual: 'À mão: menu ☰ → Sincronização LAN', manage: 'Conta Google…', cutDrive: 'Aviso: continuará vendo a pasta «Coescritura» do seu Drive até você retirar o acesso no Drive.',
    status: { ok: 'Nuvem: em dia', syncing: 'Nuvem: enviando…', offline: 'Nuvem: sem conexão; envia ao voltar', quota: 'O seu Drive está cheio', expired: 'Sessão expirada: entre de novo' },
    media: 'Enviar também os arquivos das Referências (vídeos, imagens, áudio)',
    syncNow: 'Sincronizar agora',
    signOut: 'Encerrar sessão neste dispositivo',
    pending: 'Há alterações que ainda não estão no seu Drive.',
    uploadNow: 'Enviar agora',
    leaveAnyway: 'Sair mesmo assim',
    revoke: 'Se perder um dispositivo, retire o acesso dele na sua conta Google: myaccount.google.com → Segurança → Apps de terceiros → GuionStudio.',
    problems: {
      offline: 'Sem conexão. Uma nova tentativa será feita ao voltar.',
      auth: 'A sessão Google expirou. Entre de novo.',
      cancelled: 'A entrada com o Google não foi concluída. Você pode tentar de novo.',
      quota: 'O seu Drive está cheio. Tudo continua salvo neste dispositivo.',
      'not-found': 'Esse arquivo já não está no seu Drive.',
      'bad-email': 'Verifique o e-mail: não parece válido.',
      failed: 'O Google não respondeu bem. Tente outra vez.',
    },
    send: 'Enviar pelo Drive',
    email: 'E-mail de quem recebe',
    sent: (who) => `Pronto. ${who} já tem o roteiro no Drive («Compartilhados comigo») e recebe um e-mail com o link.`,
    versions: 'Recuperar versão anterior',
    versionsIntro: 'Versões salvas no seu Drive. Abre-se como um projeto à parte: o atual não é alterado.',
    noVersions: 'Este projeto ainda não tem versões no seu Drive.',
    open: 'Abrir',
    versionOf: (title, date) => `${title} (versão de ${date})`,
  },
};
/** El mensaje para un error de Drive (o el genérico) */
export const problemText = (g: GoogleText, e: unknown): string => g.problems[(e as { code?: Problem })?.code ?? 'failed'] ?? g.problems.failed;
