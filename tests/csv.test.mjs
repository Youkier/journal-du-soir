import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLONNES, nouveauJour, versLigne } from '../site/js/logique.mjs';
import { joursDepuisCSV, lireCSV, lirePrise } from '../site/js/csv.mjs';

function enCSV(lignes) {
  const champ = (v) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [COLONNES.join(','), ...lignes.map((l) => COLONNES.map((c) => champ(l[c])).join(','))].join('\r\n');
}

test('lecture CSV : guillemets, virgules et retours à la ligne', () => {
  assert.deepEqual(lireCSV('a,b\r\n"x, y","il a dit ""non""\nensuite"\n'), [['a', 'b'], ['x, y', 'il a dit "non"\nensuite']]);
});

test('aller-retour : ligne envoyée puis réimportée', () => {
  const j = {
    ...nouveauJour('2026-12-19'), mal_de_tete: 'migraine', intensite: 7, soulagement_2h: 'un peu', gene: 'ralentie',
    prises: [{ med_id: 'a', nom: 'Médicament A', dose: '1 comprimé', type: 'triptan', heure: '14:30' }, { med_id: 'b', nom: 'Médicament B', dose: '2 comprimés', type: 'ains', heure: '' }],
    debut: '13:10', moment: 'après-midi', duree: '4 à 12 h', signes_avant: ['vue perturbée'], douleur: ['ça pulse', 'ça serre'],
    cote: 'gauche', signes_associes: ['nausées', 'lumière'], sommeil: 2, stress: 4, fond: 'pris', fond_nom: 'Traitement C, 1 comprimé',
    remarque: 'Repas sauté, puis "grosse" fatigue', cree_le: '2026-12-19T20:00:00.000Z', modifie_le: '2026-12-19T20:05:00.000Z',
  };
  const ligne = versLigne(j, ['2026-12-19']);
  const { jours, regles, ignorees } = joursDepuisCSV(enCSV([ligne]));
  assert.equal(ignorees, 0);
  assert.deepEqual(regles, ['2026-12-19']);
  const r = jours[0];
  assert.equal(r.envoi, 'envoye');
  for (const c of ['date', 'mal_de_tete', 'intensite', 'soulagement_2h', 'gene', 'debut', 'moment', 'duree', 'cote', 'sommeil', 'stress', 'fond', 'fond_nom', 'remarque', 'modifie_le']) {
    assert.deepEqual(r[c], j[c], c);
  }
  assert.deepEqual(r.douleur, j.douleur);
  assert.deepEqual(r.prises.map((p) => [p.nom, p.dose, p.type, p.heure]), [['Médicament A', '1 comprimé', 'triptan', '14:30'], ['Médicament B', '2 comprimés', 'ains', '']]);
  assert.deepEqual(versLigne(r, regles), ligne, 'la ligne réimportée est identique');
});

test('remarque neutralisée par le relais : l’apostrophe est retirée', () => {
  const l = versLigne({ ...nouveauJour('2026-12-18'), mal_de_tete: 'non', cree_le: '2026-12-18T20:00:00.000Z', modifie_le: '2026-12-18T20:00:00.000Z' }, []);
  const { jours } = joursDepuisCSV(enCSV([{ ...l, remarque: "'=1+1" }]));
  assert.equal(jours[0].remarque, '=1+1');
  assert.equal(jours[0].aucun_medicament, false);
});

test('lignes invalides ignorées, mauvais fichier refusé', () => {
  const l = versLigne({ ...nouveauJour('2026-12-18'), mal_de_tete: 'non', cree_le: 'x', modifie_le: 'x' }, []);
  const { jours, ignorees } = joursDepuisCSV(enCSV([l, { ...l, date: '2026-02-30' }]));
  assert.equal(jours.length, 1);
  assert.equal(ignorees, 1);
  assert.throws(() => joursDepuisCSV('nom,valeur\na,1'));
});

test('prise illisible gardée telle quelle', () => {
  assert.deepEqual(lirePrise('quelque chose'), { nom: 'quelque chose', dose: '', type: 'autre', heure: '' });
});
