// Calculs purs : dates (heure de Paris), cycle, moments, jours oubliés, ligne du tableau.
// Aucune dépendance au navigateur : testés avec node --test.

export const FUSEAU = 'Europe/Paris';
export const CYCLE_MAX = 60;
export const HEURE_BASCULE = 4; // entre minuit et 4 h, on propose la veille

export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre'];

export const COLONNES = [
  'date', 'jour_semaine', 'jour_cycle', 'debut_regles', 'mal_de_tete', 'intensite',
  'medicament_pris', 'prises', 'soulagement_2h', 'gene', 'debut', 'moment', 'duree',
  'signes_avant', 'douleur', 'cote', 'signes_associes', 'sommeil', 'stress',
  'fond', 'fond_nom', 'remarque', 'cree_le', 'modifie_le',
];

export const TYPES_MEDICAMENT = {
  triptan: 'triptan',
  paracetamol: 'paracétamol ou aspirine',
  ains: 'anti-inflammatoire',
  autre: 'autre',
};

const re_date = /^(\d{4})-(\d{2})-(\d{2})$/;

export function majuscule(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function deux(n) { return String(n).padStart(2, '0'); }

/** Date (AAAA-MM-JJ), heure et minute à Paris pour un instant donné. */
export function partiesParis(instant = new Date()) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: FUSEAU, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const p = Object.fromEntries(f.formatToParts(instant).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, heure: Number(p.hour), minute: Number(p.minute) };
}

/** Heure de Paris au format HH:MM. */
export function heureParis(instant = new Date()) {
  const p = partiesParis(instant);
  return `${deux(p.heure)}:${deux(p.minute)}`;
}

/** Jour proposé à l'accueil : la veille entre minuit et 4 h. */
export function jourPropose(instant = new Date()) {
  const p = partiesParis(instant);
  if (p.heure < HEURE_BASCULE) return { date: ajouterJours(p.date, -1), aujourdhui: p.date, veille: true };
  return { date: p.date, aujourdhui: p.date, veille: false };
}

export function dateValide(s) {
  const m = typeof s === 'string' && s.match(re_date);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function versUTC(s) {
  const m = s.match(re_date);
  return Date.UTC(+m[1], +m[2] - 1, +m[3]);
}

function depuisUTC(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${deux(d.getUTCMonth() + 1)}-${deux(d.getUTCDate())}`;
}

export function ajouterJours(date, n) {
  return depuisUTC(versUTC(date) + n * 86400000);
}

/** Nombre de jours de a à b (b - a). */
export function ecartJours(a, b) {
  return Math.round((versUTC(b) - versUTC(a)) / 86400000);
}

export function jourSemaine(date) {
  const j = new Date(versUTC(date)).getUTCDay(); // 0 = dimanche
  return JOURS[(j + 6) % 7];
}

/** Indice 0 (lundi) à 6 (dimanche). */
export function indiceSemaine(date) {
  return (new Date(versUTC(date)).getUTCDay() + 6) % 7;
}

export function joursDansMois(annee, mois) {
  return new Date(Date.UTC(annee, mois, 0)).getUTCDate();
}

/** « samedi 19 décembre » (avec l'année si demandé). */
export function libelleDate(date, { annee = false, semaine = true } = {}) {
  const [a, m, j] = date.split('-').map(Number);
  const base = `${j === 1 ? '1er' : j} ${MOIS[m - 1]}${annee ? ' ' + a : ''}`;
  return semaine ? `${jourSemaine(date)} ${base}` : base;
}

/**
 * Jour du cycle : compté depuis le dernier début de règles connu à cette date (premier jour = 1).
 * null s'il n'y en a pas, ou au-delà de CYCLE_MAX jours.
 */
export function jourCycle(date, regles, max = CYCLE_MAX) {
  let dernier = null;
  for (const r of regles || []) {
    if (dateValide(r) && r <= date && (!dernier || r > dernier)) dernier = r;
  }
  if (!dernier) return null;
  const n = ecartJours(dernier, date) + 1;
  return n > max ? null : n;
}

/** Moment de la journée pour une heure HH:MM. */
export function momentDepuisHeure(heure) {
  const m = typeof heure === 'string' && heure.match(/^(\d{2}):(\d{2})$/);
  if (!m) return '';
  const h = Number(m[1]);
  if (h < 6) return 'nuit';
  if (h < 12) return 'matin';
  if (h < 18) return 'après-midi';
  return 'soir';
}

/** Un jour est noté dès que la question du mal de tête a une réponse. */
export function estNote(jour) {
  return Boolean(jour && jour.mal_de_tete);
}

/** Jours passés sans saisie, depuis la première utilisation. Aujourd'hui n'est jamais oublié. */
export function joursOublies(jours, premiere, aujourdhui) {
  if (!dateValide(premiere) || !dateValide(aujourdhui)) return [];
  const notes = new Set((jours || []).filter(estNote).map((j) => j.date));
  const res = [];
  for (let d = premiere; d < aujourdhui; d = ajouterJours(d, 1)) if (!notes.has(d)) res.push(d);
  return res;
}

export function nouveauJour(date) {
  return {
    date, mal_de_tete: '', intensite: null, aucun_medicament: false, prises: [],
    soulagement_2h: '', gene: '', debut: '', moment: '', duree: '',
    signes_avant: [], douleur: [], cote: '', signes_associes: [],
    sommeil: null, stress: null, fond: '', fond_nom: '', remarque: '',
    cree_le: '', modifie_le: '', envoi: 'attente',
  };
}

/** Vrai si rien n'est noté pour ce jour (ni réponse, ni crise, ni remarque). */
export function jourVide(jour, regles = []) {
  if (!jour || jour.supprime) return true;
  if ((regles || []).includes(jour.date)) return false;
  const l = versLigne(jour, regles);
  return COLONNES.every((c) => ['date', 'jour_semaine', 'jour_cycle', 'cree_le', 'modifie_le'].includes(c) || l[c] === '');
}

/** Texte d'une prise : « Nom, dose (type) HH:MM ». */
export function textePrise(p) {
  const type = TYPES_MEDICAMENT[p.type] || TYPES_MEDICAMENT.autre;
  return `${p.nom}, ${p.dose} (${type})${p.heure ? ' ' + p.heure : ''}`;
}

export function medicamentPris(jour) {
  if (jour.prises && jour.prises.length) return 'oui';
  return jour.aucun_medicament ? 'non' : '';
}

/** Ligne du tableau (objet aux 24 colonnes). Une information non donnée reste vide. */
export function versLigne(jour, regles) {
  const vide = (v) => (v === null || v === undefined ? '' : v);
  const liste = (a) => (a && a.length ? a.join(' ; ') : '');
  const cycle = jourCycle(jour.date, regles);
  return {
    date: jour.date,
    jour_semaine: jourSemaine(jour.date),
    jour_cycle: cycle === null ? '' : cycle,
    debut_regles: (regles || []).includes(jour.date) ? 'oui' : '',
    mal_de_tete: vide(jour.mal_de_tete),
    intensite: vide(jour.intensite),
    medicament_pris: medicamentPris(jour),
    prises: (jour.prises || []).map(textePrise).join(' ; '),
    soulagement_2h: vide(jour.soulagement_2h),
    gene: vide(jour.gene),
    debut: vide(jour.debut),
    moment: vide(jour.moment),
    duree: vide(jour.duree),
    signes_avant: liste(jour.signes_avant),
    douleur: liste(jour.douleur),
    cote: vide(jour.cote),
    signes_associes: liste(jour.signes_associes),
    sommeil: vide(jour.sommeil),
    stress: vide(jour.stress),
    fond: vide(jour.fond),
    fond_nom: vide(jour.fond_nom),
    remarque: vide(jour.remarque),
    cree_le: jour.cree_le,
    modifie_le: jour.modifie_le,
  };
}

/** Nettoie un nom saisi (le « ; » sert de séparateur dans le tableau). */
export function nettoyerNom(s) {
  return String(s || '').replace(/[;\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

/** Dernière migraine détaillée avant une date (pour « Comme d'habitude »). */
export function derniereMigraineDetaillee(jours, avant) {
  let res = null;
  for (const j of jours || []) {
    if (j.date >= avant || j.mal_de_tete !== 'migraine') continue;
    const detaillee = (j.signes_avant && j.signes_avant.length) || (j.douleur && j.douleur.length)
      || j.cote || (j.signes_associes && j.signes_associes.length);
    if (detaillee && (!res || j.date > res.date)) res = j;
  }
  return res;
}

/** Recopie les signes avant, le type, le côté et les signes associés. Jamais le début ni la durée. */
export function commeDHabitude(jour, modele) {
  return {
    ...jour,
    signes_avant: [...(modele.signes_avant || [])],
    douleur: [...(modele.douleur || [])],
    cote: modele.cote || '',
    signes_associes: [...(modele.signes_associes || [])],
  };
}

/** Passage à « non » ou « autre » : retire ce qui n'a plus de sens. Les prises restent. */
export function changerMal(jour, valeur) {
  const j = { ...jour, mal_de_tete: valeur };
  if (valeur === 'non') {
    Object.assign(j, { intensite: null, soulagement_2h: '', gene: '' });
  }
  if (valeur !== 'migraine') {
    Object.assign(j, { duree: '', signes_avant: [], douleur: [], cote: '', signes_associes: [] });
    if (valeur === 'non') Object.assign(j, { debut: '', moment: '' });
  }
  return j;
}
