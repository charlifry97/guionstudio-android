// Guía de uso. La imparten Rec (círculo, cubana), Stop (cuadrado, británico, no binarie) y Play (triángulo, brasileña).
// Cada uno saluda y se despide por escrito en su idioma natal; al hablar no dicen palabras: hacen sus ruiditos (guideSounds.ts).
// La parte de Inicio sale la primera vez que se abre el programa; la del editor, la primera vez que se abre un guion; y en cada
// una de las demás vistas, una criatura explica para qué sirve la primera vez que se entra. Se repite desde el menú → «Guía de uso».
import type { UILanguage } from '../types/guion';

export type GuideWho = 'circle' | 'square' | 'triangle';
/** Las vistas que se explican al entrar por primera vez */
export type GuideView = 'story' | 'board' | 'refs' | 'review';
export type GuidePart = 'home' | 'editor' | GuideView;
type TourId = 'start' | 'recents' | 'appearance' | 'menu' | 'views' | 'format' | 'structure' | 'safety' | GuideView;

export const GUIDE_WHO: GuideWho[] = ['circle', 'square', 'triangle'];
/** Se llaman igual en todos los idiomas */
export const GUIDE_NAMES: Record<GuideWho, string> = { circle: 'Rec', square: 'Stop', triangle: 'Play' };
const NATIVE: Record<'hello' | 'bye', Record<GuideWho, string>> = {
  hello: { circle: '¿Qué bolá?', square: 'Hello there!', triangle: 'Oi, tudo bem?' },
  bye: { circle: '¡Dale, a escribir!', square: 'Cheerio!', triangle: 'Tchau, até logo!' },
};

export type GuideStep =
  /** Salen los tres, uno detrás de otro, en el centro */
  | { id: 'hello' }
  | { id: 'bye' }
  /** Lo explica uno y se señala lo que explica; si no está a la vista, el paso sale en el centro */
  | { id: TourId; who: GuideWho; target: string };

export const GUIDE_STEPS: Record<GuidePart, GuideStep[]> = {
  home: [
    { id: 'hello' },
    { id: 'start', who: 'circle', target: '.gs-hero' },
    { id: 'recents', who: 'square', target: '[data-guide="recents"]' },
    { id: 'appearance', who: 'triangle', target: '[data-guide="appearance"]' },
    { id: 'menu', who: 'square', target: '[data-guide="menu"]' },
  ],
  editor: [
    { id: 'views', who: 'triangle', target: '.gs-views' },
    { id: 'format', who: 'circle', target: '[data-guide="format"]' },
    { id: 'structure', who: 'square', target: '[data-guide="structure"]' },
    { id: 'safety', who: 'square', target: '[data-guide="safety"]' },
    { id: 'bye' },
  ],
  story: [{ id: 'story', who: 'circle', target: '[data-guide="story"]' }],
  board: [{ id: 'board', who: 'triangle', target: '[data-guide="board"]' }],
  refs: [{ id: 'refs', who: 'square', target: '[data-guide="refs"]' }],
  review: [{ id: 'review', who: 'triangle', target: '[data-guide="review"]' }],
};

export interface GuideLine {
  who: GuideWho;
  text: string;
}

/** Quién dice qué en un paso, en orden */
export function guideLines(step: GuideStep, lang: UILanguage): GuideLine[] {
  const d = GUIDE_DICT[lang];
  if (step.id === 'hello') return GUIDE_WHO.map((who) => ({ who, text: `${NATIVE.hello[who]} ${d.intro[who]}` }));
  if (step.id === 'bye') return GUIDE_WHO.map((who) => ({ who, text: NATIVE.bye[who] }));
  return [{ who: step.who, text: d.steps[step.id] }];
}

export interface GuidePage extends GuideLine {
  target?: string;
  /** Al acabar de hablar le pasa el turno al siguiente */
  passes: boolean;
}
/** La parte entera, página a página: en cada una habla una sola criatura */
export const guidePages = (part: GuidePart, lang: UILanguage): GuidePage[] =>
  GUIDE_STEPS[part].flatMap((step) => {
    const lines = guideLines(step, lang);
    return lines.map((l, n) => ({ ...l, target: 'target' in step ? step.target : undefined, passes: n < lines.length - 1 }));
  });

const KEY = 'guionstudio.guide.v2';
const VIEWS = 'guionstudio.guide.views';
const ALL_VIEWS: GuideView[] = ['story', 'board', 'refs', 'review'];
const isView = (part: GuidePart): part is GuideView => (ALL_VIEWS as GuidePart[]).includes(part);
const SOUND = 'guionstudio.guide.sound';
const viewsSeen = () => (localStorage.getItem(VIEWS) ?? '').split(',');
/** ¿Toca explicar esta vista? Solo cuando ya no queda guía general por delante */
export const viewPending = (view: GuideView): boolean => {
  try {
    return guidePending() === null && !viewsSeen().includes(view);
  } catch {
    return false;
  }
};
/** La parte que toca enseñar sola: la de Inicio, la del editor o ninguna */
export const guidePending = (): GuidePart | null => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'all' ? null : v === 'home' ? 'editor' : 'home';
  } catch {
    return null;
  }
};
/** Acabar la de Inicio deja pendiente la del editor. Saltar cualquiera quita todas, también las de las vistas */
export const markGuideSeen = (part: GuidePart, done: boolean): void => {
  try {
    if (!done) localStorage.setItem(VIEWS, ALL_VIEWS.join(','));
    if (isView(part)) {
      if (done) localStorage.setItem(VIEWS, [...new Set([...viewsSeen(), part])].filter(Boolean).join(','));
      return;
    }
    localStorage.setItem(KEY, done && part === 'home' && guidePending() !== null ? 'home' : 'all');
  } catch {
    // Sin almacenamiento: no se vuelve a ofrecer en esta sesión
  }
};
export const guideSound = (): boolean => {
  try {
    return localStorage.getItem(SOUND) !== 'off';
  } catch {
    return true;
  }
};
export const setGuideSound = (on: boolean): void => {
  try {
    localStorage.setItem(SOUND, on ? 'on' : 'off');
  } catch {
    // Sin almacenamiento: vale para esta sesión
  }
};

interface GuideText {
  menu: string;
  next: string;
  back: string;
  skip: string;
  /** Botón final de la parte de Inicio y de cada vista */
  gotIt: string;
  /** Botón final de la parte del editor */
  done: string;
  soundOn: string;
  soundOff: string;
  /** Lo que dice cada uno al presentarse, tras saludar en su idioma */
  intro: Record<GuideWho, string>;
  steps: Record<TourId, string>;
}
// Stop es no binarie: sus frases, sin género
export const GUIDE_DICT: Record<UILanguage, GuideText> = {
  es: {
    menu: 'Guía de uso',
    next: 'Siguiente',
    back: 'Atrás',
    skip: 'Saltar la guía',
    gotIt: 'Entendido',
    done: '¡A escribir!',
    soundOn: 'Activar los sonidos',
    soundOff: 'Silenciar los sonidos',
    intro: {
      circle: 'Soy Rec. Conmigo empiezas a escribir.',
      square: 'Soy Stop. Cuido de que nada se pierda.',
      triangle: 'Y yo, Play. Te enseño a ver y compartir tu historia.',
    },
    steps: {
      start: 'Aquí empieza todo: crea un guion nuevo, abre uno tuyo o recibe el que te mande otra persona.',
      recents: 'Tus proyectos recientes te esperan aquí. Un clic y sigues donde lo dejaste.',
      appearance: 'Aquí eliges claro u oscuro, el papel y el estilo: Clásico, Cartel o Vidrio.',
      menu: 'En el menú guardas, exportas y sincronizas. Aquí vuelve esta guía cuando quieras. Abre un guion y seguimos.',
      views: 'Arriba cambias de vista: Guion, Historia, Tablero, Medias y Colaboración.',
      format: 'Tú escribe: cada línea toma el formato de la industria. ¿Quieres otro? Elígelo aquí y el botón manda.',
      structure: 'La estructura del guion: actos, secuencias y escenas. Pulsa una y saltas a ella.',
      safety: 'Aquí ves si tu guion está a salvo: en la Carpeta madre, en Drive o por LAN.',
      story: 'Antes del guion, la historia: logline, storyline, sinopsis y argumento, y las fichas de tus personajes.',
      board: 'Tus escenas, en tarjetas. Arrástralas para ordenarlas, o prueba otro orden sin tocar el guion.',
      refs: 'Fotos, vídeos y documentos de tu proyecto, a mano mientras escribes. Están en la Carpeta madre: no se pierden.',
      review: 'Aquí lees lo que te comentan y los cambios que te proponen. Tú decides cuáles entran en el guion.',
    },
  },
  en: {
    menu: 'User guide',
    next: 'Next',
    back: 'Back',
    skip: 'Skip the guide',
    gotIt: 'Got it',
    done: 'Start writing!',
    soundOn: 'Turn the sounds on',
    soundOff: 'Mute the sounds',
    intro: {
      circle: 'I’m Rec. With me, you start writing.',
      square: 'I’m Stop. I make sure nothing gets lost.',
      triangle: 'And I’m Play. I show you how to see and share your story.',
    },
    steps: {
      start: 'Everything starts here: create a new script, open one of yours or receive one someone sends you.',
      recents: 'Your recent projects wait for you here. One click and you carry on where you left off.',
      appearance: 'Pick light or dark, the paper, and the style: Classic, Poster or Glass.',
      menu: 'In the menu you save, export and sync. This guide lives here too. Open a script and we’ll carry on.',
      views: 'Up here you switch views: Script, Story, Board, Media and Collaboration.',
      format: 'Just write: every line takes industry format. Want another one? Pick it here and the button wins.',
      structure: 'The script structure: acts, sequences and scenes. Click one to jump to it.',
      safety: 'Here you see whether your script is safe: in your Main folder, on Drive or over LAN.',
      story: 'Before the script, the story: logline, storyline, synopsis and plot, plus your character sheets.',
      board: 'Your scenes, as cards. Drag them around, or try another order without touching the script.',
      refs: 'Photos, videos and documents for your project, close by while you write. They live in your Main folder: nothing gets lost.',
      review: 'Here you read the comments and the changes people suggest. You decide which ones go into the script.',
    },
  },
  fr: {
    menu: 'Guide d’utilisation',
    next: 'Suivant',
    back: 'Retour',
    skip: 'Passer le guide',
    gotIt: 'Compris',
    done: 'À vous d’écrire !',
    soundOn: 'Activer les sons',
    soundOff: 'Couper les sons',
    intro: {
      circle: 'Moi, c’est Rec. Avec moi, vous commencez à écrire.',
      square: 'Moi, c’est Stop. Je veille à ce que rien ne se perde.',
      triangle: 'Et moi, c’est Play. Je vous montre comment voir et partager votre histoire.',
    },
    steps: {
      start: 'Tout commence ici : créez un scénario, ouvrez l’un des vôtres ou recevez celui qu’on vous envoie.',
      recents: 'Vos projets récents vous attendent ici. Un clic et vous reprenez où vous en étiez.',
      appearance: 'Choisissez clair ou sombre, le papier et le style : Classique, Affiche ou Verre.',
      menu: 'Dans le menu, vous enregistrez, exportez et synchronisez. Ce guide y est aussi. Ouvrez un scénario et on continue.',
      views: 'Ici, vous changez de vue : Scénario, Histoire, Tableau, Médias et Collaboration.',
      format: 'Écrivez : chaque ligne prend le format professionnel. Un autre ? Choisissez-le ici, le bouton a le dernier mot.',
      structure: 'La structure du scénario : actes, séquences et scènes. Cliquez sur l’une pour y aller.',
      safety: 'Ici, vous voyez si votre scénario est en sécurité : dans le Dossier principal, sur Drive ou en réseau local.',
      story: 'Avant le scénario, l’histoire : logline, storyline, synopsis et argument, et les fiches de vos personnages.',
      board: 'Vos scènes, en fiches. Faites-les glisser, ou essayez un autre ordre sans toucher au scénario.',
      refs: 'Photos, vidéos et documents de votre projet, à portée de main. Ils sont dans le Dossier principal : rien ne se perd.',
      review: 'Ici, vous lisez les commentaires et les changements proposés. C’est vous qui décidez ce qui entre dans le scénario.',
    },
  },
  pt: {
    menu: 'Guia de uso',
    next: 'Seguinte',
    back: 'Voltar',
    skip: 'Pular o guia',
    gotIt: 'Entendi',
    done: 'Hora de escrever!',
    soundOn: 'Ativar os sons',
    soundOff: 'Silenciar os sons',
    intro: {
      circle: 'Eu sou a Rec. Comigo você começa a escrever.',
      square: 'Eu sou Stop. Cuido para que nada se perca.',
      triangle: 'E eu sou a Play. Mostro como ver e compartilhar sua história.',
    },
    steps: {
      start: 'Tudo começa aqui: crie um roteiro, abra um seu ou receba o que alguém lhe mandar.',
      recents: 'Seus projetos recentes esperam por você aqui. Um clique e você continua de onde parou.',
      appearance: 'Escolha claro ou escuro, o papel e o estilo: Clássico, Cartaz ou Vidro.',
      menu: 'No menu você salva, exporta e sincroniza. Este guia também fica lá. Abra um roteiro e a gente continua.',
      views: 'Aqui em cima você troca de vista: Roteiro, História, Quadro, Mídias e Colaboração.',
      format: 'Escreva à vontade: cada linha ganha o formato profissional. Quer outro? Escolha aqui e o botão manda.',
      structure: 'A estrutura do roteiro: atos, sequências e cenas. Clique em uma para ir até ela.',
      safety: 'Aqui você vê se seu roteiro está seguro: na Pasta principal, no Drive ou pela rede local.',
      story: 'Antes do roteiro, a história: logline, storyline, sinopse e argumento, e as fichas dos seus personagens.',
      board: 'Suas cenas, em cartões. Arraste para ordenar, ou teste outra ordem sem mexer no roteiro.',
      refs: 'Fotos, vídeos e documentos do seu projeto, à mão enquanto você escreve. Ficam na Pasta principal: nada se perde.',
      review: 'Aqui você lê os comentários e as mudanças que propõem. Você decide quais entram no roteiro.',
    },
  },
};
