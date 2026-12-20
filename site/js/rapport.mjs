// Rapport pour le neurologue, sur une période au choix : calculs purs, à partir de la copie locale.
// Aucune IA, aucune interprétation.
import {
  JOURS, MOIS, TYPES_MEDICAMENT, ajouterJours, estNote, indiceSemaine, jourCycle, joursDansMois, libelleDate,
} from './logique.mjs';

const deux = (n) => String(n).padStart(2, '0');

export function moisPrecedent(annee, mois) {
  return mois === 1 ? { annee: annee - 1, mois: 12 } : { annee, mois: mois - 1 };
}

export function moisSuivant(annee, mois) {
  return mois === 12 ? { annee: annee + 1, mois: 1 } : { annee, mois: mois + 1 };
}

export const premierDuMois = (annee, mois) => `${annee}-${deux(mois)}-01`;
export const dernierDuMois = (annee, mois) => `${annee}-${deux(mois)}-${deux(joursDansMois(annee, mois))}`;

/** Dates de debut à fin incluses. */
export function datesEntre(debut, fin) {
  const res = [];
  for (let d = debut; d <= fin; d = ajouterJours(d, 1)) res.push(d);
  return res;
}

/** Dates du mois jusqu'à aujourd'hui inclus (le futur ne compte pas). */
export function datesDuMois(annee, mois, aujourdhui) {
  const fin = dernierDuMois(annee, mois);
  return datesEntre(premierDuMois(annee, mois), fin < aujourdhui ? fin : aujourdhui);
}

/** Mois touchés par la période, dans l'ordre. */
export function moisCouverts(debut, fin) {
  const res = [];
  let m = { annee: Number(debut.slice(0, 4)), mois: Number(debut.slice(5, 7)) };
  const cle = (x) => x.annee * 12 + x.mois;
  const dernier = { annee: Number(fin.slice(0, 4)), mois: Number(fin.slice(5, 7)) };
  while (cle(m) <= cle(dernier)) { res.push(m); m = moisSuivant(m.annee, m.mois); }
  return res;
}

/** Périodes toutes faites, à partir d'aujourd'hui. */
export function periodePreparee(nom, aujourdhui) {
  const a = Number(aujourdhui.slice(0, 4)); const m = Number(aujourdhui.slice(5, 7));
  if (nom === 'ce-mois') return { debut: premierDuMois(a, m), fin: aujourdhui };
  if (nom === 'mois-dernier') { const p = moisPrecedent(a, m); return { debut: premierDuMois(p.annee, p.mois), fin: dernierDuMois(p.annee, p.mois) }; }
  const n = { '3-mois': 3, '6-mois': 6, '12-mois': 12 }[nom];
  if (!n) throw new Error('période inconnue');
  let p = { annee: a, mois: m };
  for (let i = 1; i < n; i++) p = moisPrecedent(p.annee, p.mois);
  return { debut: premierDuMois(p.annee, p.mois), fin: aujourdhui };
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

/** L'indice du maximum s'il est unique et vaut au moins 2, sinon -1. */
function maxUnique(valeurs) {
  const m = Math.max(...valeurs);
  if (m < 2) return -1;
  return valeurs.filter((v) => v === m).length === 1 ? valeurs.indexOf(m) : -1;
}

/** Libellé de la période : « novembre 2026 » ou « du 1er novembre au 20 décembre 2026 ». */
export function libellePeriode(debut, fin) {
  const [ad, md] = [Number(debut.slice(0, 4)), Number(debut.slice(5, 7))];
  const [af, mf] = [Number(fin.slice(0, 4)), Number(fin.slice(5, 7))];
  if (debut === premierDuMois(ad, md) && fin === dernierDuMois(af, mf) && ad === af && md === mf) return `${MOIS[md - 1]} ${ad}`;
  const opt = { semaine: false };
  return `du ${libelleDate(debut, { ...opt, annee: ad !== af })} au ${libelleDate(fin, { ...opt, annee: true })}`;
}

/**
 * Rapport sur une période [debut, fin]. Le futur ne compte pas.
 * Options : regles (débuts de règles), aujourdhui, fondActif.
 */
export function rapportPeriode(jours, debut, fin, { regles = [], aujourdhui, fondActif = false } = {}) {
  if (fin < debut) [debut, fin] = [fin, debut];
  const parDate = new Map((jours || []).map((j) => [j.date, j]));
  const finEffective = fin < aujourdhui ? fin : aujourdhui;
  const dates = debut <= finEffective ? datesEntre(debut, finEffective) : [];
  const r = {
    debut, fin, libelle: libellePeriode(debut, fin), total: dates.length, totalPeriode: datesEntre(debut, fin).length,
    notes: 0, migraine: 0, autre: 0, avecMedicament: 0, intensiteMoyenne: null, arret: 0,
    mois: [], parMois: [], parSemaine: [0, 0, 0, 0, 0, 0, 0], parCycle: [0, 0, 0, 0], cycleInconnu: 0,
    medicaments: [], soulagement: { oui: 0, 'un peu': 0, non: 0 },
    fond: { pris: 0, pasPris: 0, nonNote: 0, premiere: '', derniere: '', noms: [] },
    gene: { normale: 0, ralentie: 0, "à l'arrêt": 0 }, phrases: [],
  };
  const sommes = { intensite: 0, n: 0 };
  const meds = new Map();
  const nomsFond = new Set();

  // Calendrier : un bloc par mois touché, avec les jours hors période grisés.
  for (const { annee, mois } of moisCouverts(debut, fin)) {
    const cases = datesEntre(premierDuMois(annee, mois), dernierDuMois(annee, mois)).map((d) => {
      const j = parDate.get(d);
      const futur = d > aujourdhui;
      const hors = d < debut || d > fin;
      return {
        date: d, futur, horsPeriode: hors, notee: !futur && !hors && estNote(j), mal: j ? j.mal_de_tete : '',
        intensite: j && j.intensite ? j.intensite : null,
        medicament: Boolean(j && j.prises && j.prises.length),
        cycle: jourCycle(d, regles),
      };
    });
    r.mois.push({ annee, mois, libelle: `${MOIS[mois - 1]} ${annee}`, cases });
  }
  r.calendrier = r.mois.flatMap((m) => m.cases);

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

  // Par mois : les mois de la période, complétés par les mois précédents pour en montrer au moins 3.
  const liste = moisCouverts(debut, fin);
  let ajoutes = 0;
  while (liste.length < 3 && ajoutes < 2) { liste.unshift(moisPrecedent(liste[0].annee, liste[0].mois)); ajoutes++; }
  r.parMois = liste.map(({ annee, mois }, i) => {
    const dansPeriode = i >= ajoutes;
    let a = premierDuMois(annee, mois); let b = dernierDuMois(annee, mois);
    if (dansPeriode) { if (a < debut) a = debut; if (b > fin) b = fin; }
    if (b > aujourdhui) b = aujourdhui;
    const ds = a <= b ? datesEntre(a, b) : [];
    let notes = 0; let migraines = 0;
    for (const d of ds) { const j = parDate.get(d); if (estNote(j)) { notes++; if (j.mal_de_tete === 'migraine') migraines++; } }
    return { annee, mois, notes, total: ds.length, migraines, complet: ds.length > 0 && notes === ds.length, sansDonnees: notes === 0 };
  });

  if (r.migraine >= 2) {
    const s = maxUnique(r.parSemaine);
    if (s >= 0) r.phrases.push({ bloc: 'semaine', texte: `${r.parSemaine[s]} des ${r.migraine} migraines sont des ${PLURIEL_JOUR[JOURS[s]]}.` });
    const c = maxUnique(r.parCycle);
    if (c >= 0) r.phrases.push({ bloc: 'cycle', texte: `${r.parCycle[c]} des ${r.migraine} migraines de ${TRANCHES[c].replace(' et +', ' et plus')}.` });
  }
  return r;
}

/** Rapport d'un mois entier. */
export function rapportMois(jours, annee, mois, options = {}) {
  return rapportPeriode(jours, premierDuMois(annee, mois), dernierDuMois(annee, mois), options);
}
