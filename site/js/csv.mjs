// Import d'un CSV exporté du Google Sheet (onglet Jours) : seul chemin de restauration.
import { COLONNES, TYPES_MEDICAMENT, dateValide, nouveauJour } from './logique.mjs';

/** Découpe un CSV (virgules, guillemets doublés, retours à la ligne dans les champs). */
export function lireCSV(texte) {
  const lignes = [];
  let ligne = []; let champ = ''; let guillemets = false;
  const s = String(texte).replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (guillemets) {
      if (c === '"') {
        if (s[i + 1] === '"') { champ += '"'; i++; } else guillemets = false;
      } else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === ',') { ligne.push(champ); champ = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
    } else champ += c;
  }
  if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes.filter((l) => l.some((x) => x !== ''));
}

const TYPES_INVERSES = Object.fromEntries(Object.entries(TYPES_MEDICAMENT).map(([k, v]) => [v, k]));

/** « Nom, dose (type) HH:MM » vers une prise. */
export function lirePrise(texte) {
  const m = texte.match(/^(.*), (.*) \(([^()]*)\)(?: (\d{2}:\d{2}))?$/);
  if (!m) return { nom: texte, dose: '', type: 'autre', heure: '' };
  return { nom: m[1], dose: m[2], type: TYPES_INVERSES[m[3]] || 'autre', heure: m[4] || '' };
}

/** Retire l'apostrophe ajoutée par le relais devant un texte qui commence par = + - @. */
function texte(v) {
  return /^'[=+\-@]/.test(v) ? v.slice(1) : v;
}

function nombre(v, min, max) {
  if (v === '' || v === undefined) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

const liste = (v) => (v ? v.split(' ; ').map((x) => x.trim()).filter(Boolean) : []);

/**
 * Convertit le CSV en jours. Renvoie { jours, regles, ignorees }.
 * Les jours importés sont marqués « envoyés » : ils viennent du tableau.
 */
export function joursDepuisCSV(texteCSV) {
  const lignes = lireCSV(texteCSV);
  if (!lignes.length) return { jours: [], regles: [], ignorees: 0 };
  const entete = lignes[0].map((x) => x.trim());
  const idx = Object.fromEntries(COLONNES.map((c) => [c, entete.indexOf(c)]));
  if (idx.date < 0 || idx.mal_de_tete < 0) throw new Error('entete');
  const jours = []; const regles = []; let ignorees = 0;
  for (const l of lignes.slice(1)) {
    const v = (c) => (idx[c] >= 0 ? (l[idx[c]] ?? '').trim() : '');
    const date = v('date');
    if (!dateValide(date)) { ignorees++; continue; }
    const j = nouveauJour(date);
    j.mal_de_tete = ['non', 'migraine', 'autre'].includes(v('mal_de_tete')) ? v('mal_de_tete') : '';
    j.intensite = nombre(v('intensite'), 1, 10);
    j.prises = liste(texte(v('prises'))).map(lirePrise);
    j.aucun_medicament = v('medicament_pris') === 'non';
    for (const c of ['soulagement_2h', 'gene', 'debut', 'moment', 'duree', 'cote', 'fond']) j[c] = v(c);
    for (const c of ['signes_avant', 'douleur', 'signes_associes']) j[c] = liste(v(c));
    j.sommeil = nombre(v('sommeil'), 1, 5);
    j.stress = nombre(v('stress'), 1, 5);
    j.fond_nom = texte(v('fond_nom'));
    j.remarque = texte(v('remarque'));
    j.cree_le = v('cree_le');
    j.modifie_le = v('modifie_le');
    j.envoi = 'envoye';
    if (v('debut_regles') === 'oui') regles.push(date);
    jours.push(j);
  }
  return { jours, regles, ignorees };
}
