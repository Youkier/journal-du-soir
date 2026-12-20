import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nouveauJour } from '../site/js/logique.mjs';
import { datesDuMois, libellePeriode, moisCouverts, periodePreparee, rapportMois, rapportPeriode, trancheCycle } from '../site/js/rapport.mjs';

const A = { med_id: 'a', nom: 'Médicament A', dose: '1 comprimé', type: 'triptan' };
const B = { med_id: 'b', nom: 'Médicament B', dose: '1 comprimé', type: 'ains' };
const jour = (date, champs) => ({ ...nouveauJour(date), ...champs });

// Novembre 2026, données fictives
const regles = ['2026-11-10'];
const jours = [
  jour('2026-11-07', { mal_de_tete: 'migraine', intensite: 6, gene: 'ralentie', prises: [{ ...A, heure: '09:00' }, { ...A, heure: '15:00' }], soulagement_2h: 'oui', fond: 'pris', fond_nom: 'Traitement C, 1 comprimé' }),
  jour('2026-11-14', { mal_de_tete: 'migraine', intensite: 8, gene: "à l'arrêt", prises: [{ ...B, heure: '10:00' }], soulagement_2h: 'non', fond: 'pas pris' }),
  jour('2026-11-21', { mal_de_tete: 'migraine', intensite: 7, gene: 'ralentie', fond: 'pris', fond_nom: 'Traitement C, 1 comprimé' }),
  jour('2026-11-11', { mal_de_tete: 'migraine', intensite: 5, gene: 'normale' }),
  jour('2026-11-04', { mal_de_tete: 'autre', intensite: 3 }),
  jour('2026-11-05', { mal_de_tete: 'non', prises: [{ ...A, heure: '20:00' }] }),
  jour('2026-11-06', { mal_de_tete: 'non', aucun_medicament: true }),
  jour('2026-11-20', { intensite: 4 }), // noté pendant une crise, jamais complété
];

test('chiffres du mois', () => {
  const r = rapportMois(jours, 2026, 11, { regles, aujourdhui: '2026-12-20', premiere: '2026-11-01' });
  assert.equal(r.total, 30);
  assert.equal(r.notes, 7);
  assert.equal(r.migraine, 4);
  assert.equal(r.autre, 1, 'un autre mal de tête n’est pas une migraine');
  assert.equal(r.avecMedicament, 3, 'y compris un jour sans douleur');
  assert.equal(r.intensiteMoyenne, 6.5);
  assert.equal(r.arret, 1);
  assert.deepEqual(r.gene, { normale: 1, ralentie: 2, "à l'arrêt": 1 });
  assert.deepEqual(r.soulagement, { oui: 1, 'un peu': 0, non: 1 });
});

test('médicaments : 1 jour, 2 prises', () => {
  const r = rapportMois(jours, 2026, 11, { regles, aujourdhui: '2026-12-20' });
  const a = r.medicaments.find((m) => m.nom === 'Médicament A');
  assert.equal(a.jours, 2);
  assert.equal(a.prises, 3);
  assert.equal(a.type, 'triptan');
  const seul = rapportMois([jours[0]], 2026, 11, { regles, aujourdhui: '2026-12-20' }).medicaments[0];
  assert.deepEqual([seul.jours, seul.prises], [1, 2]);
});

test('traitement de fond : « non noté » n’est jamais « pas pris »', () => {
  const r = rapportMois(jours, 2026, 11, { regles, aujourdhui: '2026-12-20' });
  assert.equal(r.fond.pris, 2);
  assert.equal(r.fond.pasPris, 1);
  assert.equal(r.fond.nonNote, 27);
  assert.equal(r.fond.premiere, '2026-11-07');
  assert.equal(r.fond.derniere, '2026-11-21');
});

test('par jour de la semaine et par moment du cycle, avec phrases factuelles', () => {
  const r = rapportMois(jours, 2026, 11, { regles, aujourdhui: '2026-12-20' });
  assert.deepEqual(r.parSemaine, [0, 0, 1, 0, 0, 3, 0]);
  // 7 nov : pas de règles connues avant ; 11 : J2 ; 14 : J5 ; 21 : J12
  assert.deepEqual(r.parCycle, [2, 1, 0, 0]);
  assert.equal(r.cycleInconnu, 1);
  assert.deepEqual(r.phrases.map((p) => p.texte), ['3 des 4 migraines sont des samedis.', '2 des 4 migraines de J1 à J7.']);
  for (const p of r.phrases) assert.doesNotMatch(p.texte, /cause|déclench/i);
});

test('pas de phrase quand le maximum est partagé', () => {
  const r = rapportMois([jours[0], jours[3]], 2026, 11, { regles, aujourdhui: '2026-12-20' });
  assert.equal(r.phrases.length, 0);
});

test('par mois : un mois sans données ou incomplet est signalé, jamais affiché comme zéro', () => {
  const r = rapportMois(jours, 2026, 11, { regles, aujourdhui: '2026-12-20', premiere: '2026-11-01' });
  const [sept, oct, nov] = r.parMois;
  assert.equal(r.parMois.length, 3);
  assert.equal(sept.sansDonnees, true);
  assert.equal(oct.sansDonnees, true);
  assert.equal(nov.complet, false);
  assert.equal(nov.migraines, 4);
});

test('calendrier : jours non notés distincts des jours sans douleur, futur exclu', () => {
  const r = rapportMois(jours, 2026, 12, { regles, aujourdhui: '2026-12-20' });
  assert.equal(datesDuMois(2026, 12, '2026-12-20').length, 20);
  assert.equal(r.calendrier.length, 31);
  assert.equal(r.calendrier.filter((c) => c.futur).length, 11);
  const nov = rapportMois(jours, 2026, 11, { regles, aujourdhui: '2026-12-20' });
  const c5 = nov.calendrier.find((c) => c.date === '2026-11-05');
  const c20 = nov.calendrier.find((c) => c.date === '2026-11-20');
  assert.deepEqual([c5.notee, c5.mal, c5.medicament], [true, 'non', true]);
  assert.equal(c20.notee, false);
  assert.equal(nov.calendrier.find((c) => c.date === '2026-11-10').cycle, 1);
});

test('tranches du cycle', () => {
  assert.deepEqual([1, 7, 8, 14, 15, 21, 22, 60].map(trancheCycle), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(trancheCycle(null), null);
});

test('période sur deux mois : totaux, calendrier par mois, jours hors période', () => {
  const r = rapportPeriode(jours, '2026-11-10', '2026-12-31', { regles, aujourdhui: '2026-12-20' });
  assert.equal(r.total, 41); // 10 nov au 20 déc
  assert.equal(r.totalPeriode, 52);
  assert.equal(r.migraine, 3); // le 7 novembre est hors période
  assert.deepEqual(r.mois.map((m) => m.libelle), ['novembre 2026', 'décembre 2026']);
  assert.equal(r.mois[0].cases.filter((c) => c.horsPeriode).length, 9);
  assert.equal(r.mois[0].cases.find((c) => c.date === '2026-11-07').notee, false);
  assert.deepEqual(r.parMois.map((m) => [m.mois, m.total, m.migraines, m.sansDonnees]), [[10, 31, 0, true], [11, 21, 3, false], [12, 20, 0, true]]);
  assert.equal(r.libelle, 'du 10 novembre au 31 décembre 2026');
});

test('dates inversées remises dans l’ordre ; période entièrement future vide', () => {
  assert.equal(rapportPeriode(jours, '2026-11-30', '2026-11-01', { aujourdhui: '2026-12-20' }).total, 30);
  assert.equal(rapportPeriode(jours, '2027-01-01', '2027-01-31', { aujourdhui: '2026-12-20' }).total, 0);
});

test('périodes toutes faites et libellés', () => {
  assert.deepEqual(periodePreparee('mois-dernier', '2027-01-15'), { debut: '2026-12-01', fin: '2026-12-31' });
  assert.deepEqual(periodePreparee('3-mois', '2027-01-15'), { debut: '2026-11-01', fin: '2027-01-15' });
  assert.deepEqual(periodePreparee('ce-mois', '2028-02-29'), { debut: '2028-02-01', fin: '2028-02-29' });
  assert.deepEqual(moisCouverts('2026-11-15', '2027-01-02').map((m) => m.mois), [11, 12, 1]);
  assert.equal(libellePeriode('2026-11-01', '2026-11-30'), 'novembre 2026');
  assert.equal(libellePeriode('2026-11-01', '2027-01-15'), 'du 1er novembre 2026 au 15 janvier 2027');
});
