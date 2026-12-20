import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COLONNES, ajouterJours, changerMal, commeDHabitude, dateValide, derniereMigraineDetaillee, ecartJours,
  jourCycle, jourPropose, jourSemaine, joursOublies, libelleDate, momentDepuisHeure, nettoyerNom,
  jourVide, nouveauJour, partiesParis, textePrise, versLigne,
} from '../site/js/logique.mjs';

const A = { med_id: 'a', nom: 'Médicament A', dose: '1 comprimé', type: 'triptan' };

test('heure de Paris : hiver et été, changement d’heure', () => {
  assert.deepEqual(partiesParis(new Date('2026-01-15T22:30:00Z')), { date: '2026-01-15', heure: 23, minute: 30 });
  assert.deepEqual(partiesParis(new Date('2026-07-15T22:30:00Z')), { date: '2026-07-16', heure: 0, minute: 30 });
  // Passage à l'heure d'été le 29 mars 2026 à 2 h (1 h UTC) : 1 h 59 puis 3 h 00
  assert.equal(partiesParis(new Date('2026-03-29T00:59:00Z')).heure, 1);
  assert.equal(partiesParis(new Date('2026-03-29T01:00:00Z')).heure, 3);
  // Retour à l'heure d'hiver le 25 octobre 2026 : 2 h 30 existe deux fois, même date
  assert.equal(partiesParis(new Date('2026-10-25T00:30:00Z')).date, '2026-10-25');
  assert.equal(partiesParis(new Date('2026-10-25T01:30:00Z')).date, '2026-10-25');
});

test('minuit : entre 0 h et 4 h, la veille est proposée', () => {
  const a = jourPropose(new Date('2026-12-19T23:30:00Z')); // 0 h 30 à Paris le 20
  assert.deepEqual(a, { date: '2026-12-19', aujourdhui: '2026-12-20', veille: true });
  const b = jourPropose(new Date('2026-12-20T03:00:00Z')); // 4 h à Paris
  assert.deepEqual(b, { date: '2026-12-20', aujourdhui: '2026-12-20', veille: false });
  const c = jourPropose(new Date('2026-12-19T22:59:00Z')); // 23 h 59
  assert.equal(c.date, '2026-12-19');
  assert.equal(c.veille, false);
});

test('passage d’année et 29 février', () => {
  assert.equal(ajouterJours('2026-12-31', 1), '2027-01-01');
  assert.equal(ajouterJours('2027-01-01', -1), '2026-12-31');
  assert.equal(ajouterJours('2028-02-28', 1), '2028-02-29');
  assert.equal(ajouterJours('2027-02-28', 1), '2027-03-01');
  assert.equal(dateValide('2028-02-29'), true);
  assert.equal(dateValide('2027-02-29'), false);
  assert.equal(jourSemaine('2028-02-29'), 'mardi');
  assert.equal(ecartJours('2028-02-27', '2028-03-01'), 3);
  // ajouterJours ne dépend pas du changement d'heure
  assert.equal(ajouterJours('2026-03-28', 1), '2026-03-29');
  assert.equal(ajouterJours('2026-03-29', 1), '2026-03-30');
  assert.equal(ajouterJours('2026-10-25', 1), '2026-10-26');
});

test('jour de la semaine et libellé', () => {
  assert.equal(jourSemaine('2026-12-19'), 'samedi');
  assert.equal(jourSemaine('2026-12-21'), 'lundi');
  assert.equal(jourSemaine('2026-12-20'), 'dimanche');
  assert.equal(libelleDate('2026-12-19'), 'samedi 19 décembre');
  assert.equal(libelleDate('2026-11-01', { semaine: false, annee: true }), '1er novembre 2026');
});

test('jour du cycle', () => {
  const regles = ['2026-11-10', '2026-12-06'];
  assert.equal(jourCycle('2026-12-06', regles), 1);
  assert.equal(jourCycle('2026-12-19', regles), 14);
  assert.equal(jourCycle('2026-12-05', regles), 26);
  assert.equal(jourCycle('2026-11-09', regles), null);
  assert.equal(jourCycle('2026-12-19', []), null);
  assert.equal(jourCycle(ajouterJours('2026-12-06', 59), regles), 60);
  assert.equal(jourCycle(ajouterJours('2026-12-06', 60), regles), null);
  assert.equal(jourCycle('2027-01-02', ['2026-12-31']), 3); // à cheval sur l'année
  assert.equal(jourCycle('2028-03-01', ['2028-02-28']), 3); // 29 février compté
});

test('moment depuis l’heure', () => {
  assert.equal(momentDepuisHeure('00:00'), 'nuit');
  assert.equal(momentDepuisHeure('05:59'), 'nuit');
  assert.equal(momentDepuisHeure('06:00'), 'matin');
  assert.equal(momentDepuisHeure('12:00'), 'après-midi');
  assert.equal(momentDepuisHeure('18:00'), 'soir');
  assert.equal(momentDepuisHeure('23:59'), 'soir');
  assert.equal(momentDepuisHeure(''), '');
});

test('jours oubliés : depuis la première utilisation, jamais aujourd’hui', () => {
  const jours = [{ ...nouveauJour('2026-12-15'), mal_de_tete: 'non' }, { ...nouveauJour('2026-12-16'), intensite: 5 }];
  assert.deepEqual(joursOublies(jours, '2026-12-15', '2026-12-18'), ['2026-12-16', '2026-12-17']);
  assert.deepEqual(joursOublies([], '2026-12-18', '2026-12-18'), []);
  assert.deepEqual(joursOublies([], '2026-12-31', '2027-01-02'), ['2026-12-31', '2027-01-01']);
});

test('ligne du tableau : 24 colonnes, une question sans réponse reste vide', () => {
  const j = { ...nouveauJour('2026-12-19'), mal_de_tete: 'non', cree_le: '2026-12-19T20:00:00.000Z', modifie_le: '2026-12-19T20:00:00.000Z' };
  const l = versLigne(j, []);
  assert.deepEqual(Object.keys(l), COLONNES);
  assert.equal(l.jour_semaine, 'samedi');
  for (const c of ['jour_cycle', 'debut_regles', 'intensite', 'medicament_pris', 'prises', 'sommeil', 'stress', 'fond', 'remarque', 'signes_avant']) {
    assert.equal(l[c], '', c);
  }
});

test('deux prises du même médicament, avec leurs heures', () => {
  const j = {
    ...nouveauJour('2026-12-19'), mal_de_tete: 'migraine', intensite: 7,
    prises: [{ ...A, heure: '14:30' }, { ...A, heure: '18:05' }], soulagement_2h: 'un peu',
  };
  const l = versLigne(j, ['2026-12-06']);
  assert.equal(l.medicament_pris, 'oui');
  assert.equal(l.prises, 'Médicament A, 1 comprimé (triptan) 14:30 ; Médicament A, 1 comprimé (triptan) 18:05');
  assert.equal(l.jour_cycle, 14);
  assert.equal(l.debut_regles, '');
  assert.equal(versLigne(j, ['2026-12-19']).debut_regles, 'oui');
});

test('« Aucun » est une réponse, l’absence de réponse non', () => {
  assert.equal(versLigne({ ...nouveauJour('2026-12-19'), aucun_medicament: true }, []).medicament_pris, 'non');
  assert.equal(versLigne(nouveauJour('2026-12-19'), []).medicament_pris, '');
  assert.equal(textePrise({ ...A, type: 'inconnu', heure: '' }), 'Médicament A, 1 comprimé (autre)');
});

test('la dose est recopiée dans le jour : changer les réglages ne change pas le passé', () => {
  const reglages = { medicaments: [{ id: 'a', nom: 'Médicament A', dose: '1 comprimé', type: 'triptan' }] };
  const m = reglages.medicaments[0];
  const j = { ...nouveauJour('2026-12-10'), prises: [{ med_id: m.id, nom: m.nom, dose: m.dose, type: m.type, heure: '10:00' }] };
  reglages.medicaments[0] = { ...m, dose: '2 comprimés' };
  assert.equal(versLigne(j, []).prises, 'Médicament A, 1 comprimé (triptan) 10:00');
});

test('« Comme d’habitude » : signes, type et côté, jamais le début ni la durée', () => {
  const ancien = {
    ...nouveauJour('2026-12-10'), mal_de_tete: 'migraine', signes_avant: ['vue perturbée'], douleur: ['ça pulse'],
    cote: 'gauche', signes_associes: ['lumière'], debut: '08:00', moment: 'matin', duree: '4 à 12 h',
  };
  const autre = { ...nouveauJour('2026-12-12'), mal_de_tete: 'autre', douleur: ['ça serre'] };
  const sansDetail = { ...nouveauJour('2026-12-14'), mal_de_tete: 'migraine' };
  const jours = [ancien, autre, sansDetail];
  assert.equal(derniereMigraineDetaillee(jours, '2026-12-19'), ancien);
  assert.equal(derniereMigraineDetaillee(jours, '2026-12-10'), null);
  const n = commeDHabitude({ ...nouveauJour('2026-12-19'), debut: '21:00', duree: '' }, ancien);
  assert.deepEqual([n.signes_avant, n.douleur, n.cote, n.signes_associes], [['vue perturbée'], ['ça pulse'], 'gauche', ['lumière']]);
  assert.equal(n.debut, '21:00');
  assert.equal(n.duree, '');
});

test('passer à « non » efface la migraine mais garde les prises', () => {
  const j = { ...nouveauJour('2026-12-19'), mal_de_tete: 'migraine', intensite: 8, gene: 'ralentie', douleur: ['ça pulse'], debut: '10:00', moment: 'matin', prises: [{ ...A, heure: '10:30' }] };
  const n = changerMal(j, 'non');
  assert.equal(n.intensite, null);
  assert.deepEqual(n.douleur, []);
  assert.equal(n.debut, '');
  assert.equal(n.prises.length, 1);
  const a = changerMal(j, 'autre');
  assert.equal(a.intensite, 8);
  assert.deepEqual(a.douleur, []);
  assert.equal(a.debut, '10:00');
});

test('noms nettoyés : pas de séparateur « ; »', () => {
  assert.equal(nettoyerNom('  Médicament ; B \n'), 'Médicament B');
});

test('jour vide : rien à supprimer', () => {
  assert.equal(jourVide(undefined), true);
  assert.equal(jourVide(nouveauJour('2026-12-19')), true);
  assert.equal(jourVide({ ...nouveauJour('2026-12-19'), supprime: true, mal_de_tete: 'non' }), true);
  assert.equal(jourVide({ ...nouveauJour('2026-12-19'), mal_de_tete: 'non' }), false);
  assert.equal(jourVide({ ...nouveauJour('2026-12-19'), intensite: 4 }), false, 'saisie de crise');
  assert.equal(jourVide({ ...nouveauJour('2026-12-19'), remarque: 'x' }), false);
  assert.equal(jourVide(nouveauJour('2026-12-19'), ['2026-12-19']), false, 'début de règles');
});
