// Guía de uso: la primera vez que se abre el programa la imparten Círculo, Cuadrado y Triángulo.
// No vuelve sola; se repite desde el menú → «Guía de uso».
import type { UILanguage } from '../types/guion';

export type GuideWho = 'circle' | 'square' | 'triangle';
export interface GuideStep {
  who: GuideWho;
  /** Lo que señala (data-guide). Si no está a la vista, el paso sale en el centro */
  target?: string;
}
export const GUIDE_STEPS: GuideStep[] = [
  { who: 'circle' },
  { who: 'square', target: '.gs-hero' },
  { who: 'triangle', target: '[data-guide="recents"]' },
  { who: 'circle', target: '.gs-views' },
  { who: 'square', target: '[data-guide="format"]' },
  { who: 'triangle', target: '[data-guide="structure"]' },
  { who: 'circle', target: '[data-guide="appearance"]' },
  { who: 'square', target: '[data-guide="menu"]' },
  { who: 'triangle' },
];

const KEY = 'guionstudio.guide.v1';
export const guideSeen = (): boolean => {
  try {
    return localStorage.getItem(KEY) === 'seen';
  } catch {
    return true;
  }
};
export const markGuideSeen = (): void => {
  try {
    localStorage.setItem(KEY, 'seen');
  } catch {
    // Sin almacenamiento: no se vuelve a ofrecer en esta sesión
  }
};

interface GuideText {
  menu: string;
  names: Record<GuideWho, string>;
  next: string;
  back: string;
  skip: string;
  done: string;
  steps: string[];
}
export const GUIDE_DICT: Record<UILanguage, GuideText> = {
  es: {
    menu: 'Guía de uso',
    names: { circle: 'Círculo', square: 'Cuadrado', triangle: 'Triángulo' },
    next: 'Siguiente',
    back: 'Atrás',
    skip: 'Saltar la guía',
    done: '¡A escribir!',
    steps: [
      '¡Hola! Somos Círculo, Cuadrado y Triángulo. En un minuto te enseñamos a moverte por GuionStudio.',
      'Aquí empieza todo: crea un guion nuevo, abre uno que ya tengas o recibe el que te manda otra persona.',
      'Tus proyectos recientes quedan aquí. Un clic y sigues donde lo dejaste.',
      'Con un guion abierto, arriba cambias de vista: Guion, Historia, Tablero, Medias y Colaboración.',
      'Escribe tranquilo: GuionStudio coloca cada línea con el formato de la industria. Si quieres, elige aquí Escena, Personaje o Diálogo.',
      'La estructura del guion: actos, secuencias y escenas. Pulsa una y saltas a ella.',
      'Cambia a claro u oscuro, el papel, y el estilo: Clásico, Cartel o Vidrio.',
      'En el menú guardas, exportas y sincronizas. Aquí también está esta guía, por si quieres repetirla.',
      '¡Eso es todo! Nos vemos en el guion.',
    ],
  },
  en: {
    menu: 'User guide',
    names: { circle: 'Circle', square: 'Square', triangle: 'Triangle' },
    next: 'Next',
    back: 'Back',
    skip: 'Skip the guide',
    done: 'Start writing!',
    steps: [
      'Hi! We are Circle, Square and Triangle. In one minute we will show you around GuionStudio.',
      'Everything starts here: create a new script, open one you have or receive one someone sends you.',
      'Your recent projects stay here. One click and you carry on where you left off.',
      'With a script open, switch views up here: Script, Story, Board, Media and Collaboration.',
      'Just write: GuionStudio places every line in industry format. If you like, pick Scene, Character or Dialogue here.',
      'The script structure: acts, sequences and scenes. Click one to jump to it.',
      'Switch light or dark, the paper, and the style: Classic, Poster or Glass.',
      'In the menu you save, export and sync. This guide is here too, in case you want it again.',
      'That is all! See you in the script.',
    ],
  },
  fr: {
    menu: 'Guide d’utilisation',
    names: { circle: 'Cercle', square: 'Carré', triangle: 'Triangle' },
    next: 'Suivant',
    back: 'Retour',
    skip: 'Passer le guide',
    done: 'À vous d’écrire !',
    steps: [
      'Bonjour ! Nous sommes Cercle, Carré et Triangle. En une minute, on vous fait visiter GuionStudio.',
      'Tout commence ici : créez un scénario, ouvrez-en un ou recevez celui qu’on vous envoie.',
      'Vos projets récents restent ici. Un clic et vous reprenez où vous en étiez.',
      'Avec un scénario ouvert, changez de vue ici : Scénario, Histoire, Tableau, Médias et Collaboration.',
      'Écrivez : GuionStudio place chaque ligne au format professionnel. Si vous voulez, choisissez ici Scène, Personnage ou Dialogue.',
      'La structure du scénario : actes, séquences et scènes. Cliquez pour y aller.',
      'Passez en clair ou sombre, changez le papier et le style : Classique, Affiche ou Verre.',
      'Dans le menu, vous enregistrez, exportez et synchronisez. Ce guide y est aussi, pour le revoir.',
      'C’est tout ! On se retrouve dans le scénario.',
    ],
  },
  pt: {
    menu: 'Guia de uso',
    names: { circle: 'Círculo', square: 'Quadrado', triangle: 'Triângulo' },
    next: 'Seguinte',
    back: 'Voltar',
    skip: 'Pular o guia',
    done: 'Hora de escrever!',
    steps: [
      'Olá! Somos Círculo, Quadrado e Triângulo. Em um minuto mostramos como usar o GuionStudio.',
      'Tudo começa aqui: crie um roteiro, abra um que já tem ou receba o que alguém lhe mandar.',
      'Seus projetos recentes ficam aqui. Um clique e você continua de onde parou.',
      'Com um roteiro aberto, troque de vista aqui em cima: Roteiro, História, Quadro, Mídias e Colaboração.',
      'Escreva à vontade: o GuionStudio coloca cada linha no formato profissional. Se quiser, escolha aqui Cena, Personagem ou Diálogo.',
      'A estrutura do roteiro: atos, sequências e cenas. Clique para ir até ela.',
      'Mude para claro ou escuro, o papel e o estilo: Clássico, Cartaz ou Vidro.',
      'No menu você salva, exporta e sincroniza. Este guia também está lá, para repetir quando quiser.',
      'É isso! Nos vemos no roteiro.',
    ],
  },
};
