// Teste apps-script/Code.gs dans Node, avec de faux services Google (aucune donnée réelle).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { nouveauJour, versLigne } from '../site/js/logique.mjs';

const CLE = 'cle-de-test-0123456789-abcdefghijklmnop';

function relais() {
  const lignes = []; // feuille simulée : tableau de lignes, la première = en-têtes
  const feuille = {
    getLastRow: () => lignes.length,
    getRange: (r, c, nr = 1, nc = 1) => ({
      getDisplayValues: () => lignes.slice(r - 1, r - 1 + nr).map((l) => l.slice(c - 1, c - 1 + nc).map((v) => (v === undefined ? '' : String(v)))),
      getDisplayValue: () => String(lignes[r - 1][c - 1] ?? ''),
      setValues: (v) => { for (let i = 0; i < nr; i++) lignes[r - 1 + i] = [...v[i]]; return { setFontWeight: () => {} }; },
      setNumberFormats: () => {},
    }),
    setFrozenRows: () => {},
    deleteRow: (r) => { lignes.splice(r - 1, 1); },
  };
  let creee = false;
  const ctx = {
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t) => ({ texte: t, setMimeType() { return this; } }),
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === 'CLE' ? CLE : null) }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => (creee ? feuille : null), insertSheet: () => { creee = true; return feuille; } }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8'), ctx);
  const post = (corps) => JSON.parse(ctx.doPost({ postData: { contents: typeof corps === 'string' ? corps : JSON.stringify(corps) } }).texte);
  return { post, lignes };
}

const ligne = (champs = {}, modif = '2026-12-19T20:00:00.000Z') => versLigne({
  ...nouveauJour('2026-12-19'), mal_de_tete: 'non', cree_le: '2026-12-19T20:00:00.000Z', modifie_le: modif, ...champs,
}, []);

test('mauvaise clé : rien n’est écrit, message clair', () => {
  const r = relais();
  assert.deepEqual(r.post({ cle: 'mauvaise', action: 'jour', jour: ligne() }), { ok: false, erreur: 'cle' });
  assert.deepEqual(r.post({ action: 'test' }), { ok: false, erreur: 'cle' });
  assert.equal(r.lignes.length, 0);
});

test('test de connexion', () => {
  assert.deepEqual(relais().post({ cle: CLE, action: 'test' }), { ok: true });
});

test('le même jour envoyé deux fois donne une seule ligne ; corrigé, une seule ligne à jour', () => {
  const r = relais();
  assert.equal(r.post({ cle: CLE, action: 'jour', jour: ligne() }).resultat, 'ecrit');
  assert.equal(r.post({ cle: CLE, action: 'jour', jour: ligne() }).resultat, 'ecrit');
  assert.equal(r.lignes.length, 2); // en-têtes + 1 jour
  r.post({ cle: CLE, action: 'jour', jour: ligne({ sommeil: 4 }, '2026-12-19T21:00:00.000Z') });
  assert.equal(r.lignes.length, 2);
  assert.equal(r.lignes[1][17], 4);
  // Une version plus ancienne arrive après : la plus récente gagne
  const vieux = r.post({ cle: CLE, action: 'jour', jour: ligne({ sommeil: 1 }, '2026-12-19T20:30:00.000Z') });
  assert.deepEqual(vieux, { ok: true, date: '2026-12-19', resultat: 'deja_plus_recent' });
  assert.equal(r.lignes[1][17], 4);
});

test('une remarque qui commence par = est écrite comme du texte', () => {
  const r = relais();
  r.post({ cle: CLE, action: 'jour', jour: ligne({ remarque: '=IMPORTXML("x")' }) });
  assert.equal(r.lignes[1][21], "'=IMPORTXML(\"x\")");
});

test('chaque champ est validé ; la réponse ne contient aucune donnée', () => {
  const r = relais();
  const refus = { ok: false, erreur: 'donnees' };
  assert.deepEqual(r.post({ cle: CLE, action: 'jour', jour: ligne({ intensite: 11, mal_de_tete: 'migraine' }) }), refus);
  assert.deepEqual(r.post({ cle: CLE, action: 'jour', jour: { ...ligne(), date: '2026-02-30' } }), refus);
  assert.deepEqual(r.post({ cle: CLE, action: 'jour', jour: { ...ligne(), mal_de_tete: 'grave' } }), refus);
  assert.deepEqual(r.post({ cle: CLE, action: 'jour', jour: { ...ligne(), signes_avant: 'vue perturbée ; inventé' } }), refus);
  assert.deepEqual(r.post({ cle: CLE, action: 'jour', jour: { ...ligne(), inconnu: 'x' } }), refus);
  assert.deepEqual(r.post({ cle: CLE, action: 'jour', jour: { ...ligne(), remarque: 'x'.repeat(2001) } }), refus);
  assert.deepEqual(r.post({ cle: CLE, action: 'jour', jour: { ...ligne(), debut: '25:00' } }), refus);
  assert.deepEqual(r.post({ cle: CLE, action: 'lire' }), { ok: false, erreur: 'action' });
  assert.deepEqual(r.post('pas du json'), refus);
  assert.equal(r.lignes.length, 0);
});

test('une ligne complète, produite par la page, est acceptée', () => {
  const r = relais();
  const l = versLigne({
    ...nouveauJour('2028-02-29'), mal_de_tete: 'migraine', intensite: 7, gene: "à l'arrêt", soulagement_2h: 'un peu',
    prises: [{ nom: 'Médicament A', dose: '1 comprimé', type: 'paracetamol', heure: '14:30' }],
    debut: '13:10', moment: 'après-midi', duree: 'plus de 12 h', signes_avant: ['aucun'], douleur: ['ça pulse'], cote: 'les deux',
    signes_associes: ['nausées', 'bruit'], sommeil: 1, stress: 5, fond: 'pas pris', fond_nom: 'Traitement C, 1 comprimé',
    remarque: 'Texte libre', cree_le: '2028-02-29T20:00:00.000Z', modifie_le: '2028-02-29T20:00:00.000Z',
  }, ['2028-02-01']);
  assert.deepEqual(r.post({ cle: CLE, action: 'jour', jour: l }), { ok: true, date: '2028-02-29', resultat: 'ecrit' });
  assert.equal(r.lignes[1][2], 29);
});

test('suppression d’un jour saisi par erreur', () => {
  const r = relais();
  r.post({ cle: CLE, action: 'jour', jour: ligne() });
  r.post({ cle: CLE, action: 'jour', jour: { ...ligne(), date: '2026-12-18', jour_semaine: 'vendredi' } });
  assert.equal(r.lignes.length, 3);
  const mauvaiseCle = r.post({ cle: 'x', action: 'supprimer', date: '2026-12-19', modifie_le: '2026-12-19T22:00:00.000Z' });
  assert.deepEqual(mauvaiseCle, { ok: false, erreur: 'cle' });
  // Une suppression plus ancienne que la ligne ne l'efface pas
  assert.equal(r.post({ cle: CLE, action: 'supprimer', date: '2026-12-19', modifie_le: '2026-12-19T19:00:00.000Z' }).resultat, 'deja_plus_recent');
  assert.deepEqual(r.post({ cle: CLE, action: 'supprimer', date: '2026-12-19', modifie_le: '2026-12-19T22:00:00.000Z' }), { ok: true, date: '2026-12-19', resultat: 'supprime' });
  assert.equal(r.lignes.length, 2);
  assert.equal(r.lignes[1][0], '2026-12-18');
  assert.equal(r.post({ cle: CLE, action: 'supprimer', date: '2026-12-19', modifie_le: '2026-12-19T22:00:00.000Z' }).resultat, 'absent');
  assert.deepEqual(r.post({ cle: CLE, action: 'supprimer', date: '2026-13-01', modifie_le: '2026-12-19T22:00:00.000Z' }), { ok: false, erreur: 'donnees' });
});
