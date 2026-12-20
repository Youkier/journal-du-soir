// Rapport du mois : calculs purs, à partir de la copie locale. Aucune IA, aucune interprétation.
import {
  JOURS, MOIS, TYPES_MEDICAMENT, estNote, indiceSemaine, jourCycle, joursDansMois,
} from './logique.mjs';

const deux = (n) => String(n).padStart(2, '0');

export function cleMois(annee, mois) { return `${annee}-${deux(mois)}`; }

export function moisPrecedent(annee, mois) {
  return mois === 1 ? { annee: annee - 1, mois: 12 } : { annee, mois: mois - 1 };
}

export function moisSuivant(annee, mois) {
  return mois === 12 ? { annee: annee + 1, mois: 1 } : { annee, mois: mois + 1 };
}

/** Dates du mois jusqu'à aujourd'hui inclus (le futur ne compte pas). */
export function datesDuMois(annee, mois, aujourdhui) {
  const res = [];
  const n = joursDansMois(annee, mois);
  for (let j = 1; j <= n; j++) {
    const d = `${annee}-${deux(mois)}-${deux(j)}`;
    if (d > aujourdhui) break;
    res.push(d);
  }
  return res;
}

/** Tranche du cycle : 0 = J1 à J7, 1 = J8 à J14, 2 = J15 à J21, 3 = J22 et plus. */
export function trancheCycle(n) {
  if (!n) return null;
  if (n <= 7) return 0;
  if (n <= 14) return 1;
  if (n <= 21) return 2;
  return 3;
}

export const TRANCHES = ['J1 à J7', 'J8 à J14', 'J15 à J21', 'J22 et +'];

const PLURIEL_JOUR = {
  lundi: 'lundis', mardi: 'mardis', mercredi: 'mercredis', jeudi: 'jeudis',
  vendredi: 'vendredis', samedi: 'samedis', dimanche: 'dimanches',
};

/** Résumé d'un mois : notés, migraines, complet ou non. */
export function resumeMois(parDate, annee, mois, aujourdhui, premiere) {
  const dates = datesDuMois(annee, mois, aujourdhui);
  const total = joursDansMois(annee, mois);
  let notes = 0; let migraines = 0;
  for (const d of dates) {
    const j = parDate.get(d);
    if (estNote(j)) { notes++; if (j.mal_de_tete === 'migraine') migraines++; }
  }
  const avantDebut = premiere && `${annee}-${deux(mois)}-${deux(total)}` < premiere;
  return { annee, mois, notes, total, migraines, complet: notes === total, sansDonnees: notes === 0 || avantDebut };
}

/** L'indice du maximum s'il est unique et vaut au moins 2, sinon -1. */
function maxUnique(valeurs) {
  const m = Math.max(...valeurs);
  if (m < 2) return -1;
  return valeurs.filter((v) => v === m).length === 1 ? valeurs.indexOf(m) : -1;
}

export function rapportMois(jours, annee, mois, { regles = [], aujourdhui, premiere = '', fondActif = false } = {}) {
  const parDate = new Map((jours || []).map((j) => [j.date, j]));
  const dates = datesDuMois(annee, mois, aujourdhui);
  const totalMois = joursDansMois(annee, mois);
  const r = {
    annee, mois, libelle: `${MOIS[mois - 1]} ${annee}`, totalMois, notes: 0,
    migraine: 0, autre: 0, avecMedicament: 0, intensiteMoyenne: null, arret: 0,
    calendrier: [], parSemaine: [0, 0, 0, 0, 0, 0, 0], parCycle: [0, 0, 0, 0], cycleInconnu: 0,
    medicaments: [], soulagement: { oui: 0, 'un peu': 0, non: 0 },
    fond: { pris: 0, pasPris: 0, nonNote: 0, premiere: '', derniere: '', noms: [] },
    gene: { normale: 0, ralentie: 0, "à l'arrêt": 0 }, troisMois: [], phrases: [],
  };
  const sommes = { intensite: 0, n: 0 };
  const meds = new Map();
  const nomsFond = new Set();

  for (let k = 1; k <= totalMois; k++) {
    const d = `${annee}-${deux(mois)}-${deux(k)}`;
    const j = parDate.get(d);
    const futur = d > aujourdhui;
    r.calendrier.push({
      date: d, futur, notee: !futur && estNote(j), mal: j ? j.mal_de_tete : '',
      intensite: j && j.intensite ? j.intensite : null,
      medicament: Boolean(j && j.prises && j.prises.length),
      cycle: jourCycle(d, regles),
    });
  }

  for (const d of dates) {
    const j = parDate.get(d);
    if (j && j.fond === 'pris') {
      r.fond.pris++;
      if (!r.fond.premiere) r.fond.premiere = d;
      r.fond.derniere = d;
    } else if (j && j.fond === 'pas pris') r.fond.pasPris++;
    else r.fond.nonNote++;
    if (j && j.fond && j.fond_nom) nomsFond.add(j.fond_nom);

    if (j && j.prises && j.prises.length) {
      r.avecMedicament++;
      const vus = new Set();
      for (const p of j.prises) {
        const cle = `${p.nom}|${p.dose}|${p.type}`;
        if (!meds.has(cle)) meds.set(cle, { nom: p.nom, dose: p.dose, type: TYPES_MEDICAMENT[p.type] || 'autre', jours: 0, prises: 0 });
        const m = meds.get(cle);
        m.prises++;
        if (!vus.has(cle)) { m.jours++; vus.add(cle); }
      }
    }
    if (!estNote(j)) continue;
    r.notes++;
    if (j.mal_de_tete === 'autre') r.autre++;
    if (j.mal_de_tete !== 'migraine') continue;
    r.migraine++;
    if (j.intensite) { sommes.intensite += j.intensite; sommes.n++; }
    if (j.gene in r.gene) r.gene[j.gene]++;
    if (j.gene === "à l'arrêt") r.arret++;
    if (j.soulagement_2h in r.soulagement) r.soulagement[j.soulagement_2h]++;
    r.parSemaine[indiceSemaine(d)]++;
    const t = trancheCycle(jourCycle(d, regles));
    if (t === null) r.cycleInconnu++; else r.parCycle[t]++;
  }
  if (sommes.n) r.intensiteMoyenne = Math.round((sommes.intensite / sommes.n) * 10) / 10;
  r.medicaments = [...meds.values()].sort((a, b) => b.jours - a.jours || a.nom.localeCompare(b.nom));
  r.fond.noms = [...nomsFond];
  r.fond.affiche = fondActif || r.fond.pris + r.fond.pasPris > 0;

  let m = { annee, mois };
  const trois = [];
  for (let i = 0; i < 3; i++) { trois.unshift(resumeMois(parDate, m.annee, m.mois, aujourdhui, premiere)); m = moisPrecedent(m.annee, m.mois); }
  r.troisMois = trois;

  if (r.migraine >= 2) {
    const s = maxUnique(r.parSemaine);
    if (s >= 0) r.phrases.push({ bloc: 'semaine', texte: `${r.parSemaine[s]} des ${r.migraine} migraines sont des ${PLURIEL_JOUR[JOURS[s]]}.` });
    const c = maxUnique(r.parCycle);
    if (c >= 0) r.phrases.push({ bloc: 'cycle', texte: `${r.parCycle[c]} des ${r.migraine} migraines de ${TRANCHES[c].replace(' et +', ' et plus')}.` });
  }
  return r;
}

