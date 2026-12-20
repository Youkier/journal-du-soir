/**
 * Journal du soir : relais entre la page et le Google Sheet.
 *
 * - Vérifie la clé (propriété du script CLE) avant toute chose.
 * - Valide chaque champ ; refuse tout le reste.
 * - Écrit une ligne par jour (la date est la clé) dans l'onglet « Jours », ou la supprime.
 * - N'envoie JAMAIS de donnée du tableau dans ses réponses.
 *
 * Aucune donnée personnelle ici : la clé est dans les propriétés du script.
 */

var ONGLET = 'Jours';
var TAILLE_MAX = 20000;

var COLONNES = [
  'date', 'jour_semaine', 'jour_cycle', 'debut_regles', 'mal_de_tete', 'intensite',
  'medicament_pris', 'prises', 'soulagement_2h', 'gene', 'debut', 'moment', 'duree',
  'signes_avant', 'douleur', 'cote', 'signes_associes', 'sommeil', 'stress',
  'fond', 'fond_nom', 'remarque', 'cree_le', 'modifie_le'
];

var COLONNES_NOMBRES = ['jour_cycle', 'intensite', 'sommeil', 'stress'];

var CHOIX = {
  jour_semaine: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
  debut_regles: ['oui'],
  mal_de_tete: ['non', 'migraine', 'autre'],
  medicament_pris: ['oui', 'non'],
  soulagement_2h: ['oui', 'un peu', 'non'],
  gene: ['normale', 'ralentie', "à l'arrêt"],
  moment: ['nuit', 'matin', 'après-midi', 'soir'],
  duree: ['moins de 4 h', '4 à 12 h', 'plus de 12 h'],
  fond: ['pris', 'pas pris']
};

var LISTES = {
  signes_avant: ['vue perturbée', 'fourmillements', 'mal à parler', 'aucun'],
  douleur: ['ça pulse', 'ça serre', 'autre'],
  cote: ['gauche', 'droite', 'les deux'],
  signes_associes: ['nausées', 'lumière', 'bruit']
};

var BORNES = { jour_cycle: [1, 60], intensite: [1, 10], sommeil: [1, 5], stress: [1, 5] };

var TEXTES = { prises: 600, fond_nom: 120, remarque: 2000 };

function doGet() {
  return ContentService.createTextOutput('Journal du soir : relais actif.');
}

function doPost(e) {
  try {
    var brut = e && e.postData && e.postData.contents;
    if (!brut || brut.length > TAILLE_MAX) return repondre_({ ok: false, erreur: 'requete' });
    var corps = JSON.parse(brut);
    var attendue = PropertiesService.getScriptProperties().getProperty('CLE');
    if (!cleValide_(corps && corps.cle, attendue)) return repondre_({ ok: false, erreur: 'cle' });
    if (corps.action === 'test') return repondre_({ ok: true });
    if (corps.action === 'supprimer') {
      if (!dateValide_(corps.date) || !horodatageValide_(corps.modifie_le)) throw new Error('supprimer');
      return repondre_({ ok: true, date: corps.date, resultat: supprimer_(corps.date, corps.modifie_le) });
    }
    if (corps.action !== 'jour') return repondre_({ ok: false, erreur: 'action' });
    var ligne = validerJour_(corps.jour);
    var resultat = ecrire_(ligne);
    return repondre_({ ok: true, date: ligne[0], resultat: resultat });
  } catch (err) {
    return repondre_({ ok: false, erreur: 'donnees' });
  }
}

function repondre_(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Comparaison en temps constant ; clé de 32 caractères au moins. */
function cleValide_(recue, attendue) {
  if (typeof recue !== 'string' || typeof attendue !== 'string') return false;
  if (attendue.length < 32 || recue.length !== attendue.length) return false;
  var diff = 0;
  for (var i = 0; i < attendue.length; i++) diff |= recue.charCodeAt(i) ^ attendue.charCodeAt(i);
  return diff === 0;
}

/** Neutralise un texte qui serait pris pour une formule. */
function neutraliser_(texte) {
  return /^[=+\-@\t\r]/.test(texte) ? "'" + texte : texte;
}

function dateValide_(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var p = s.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}

function horodatageValide_(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(s);
}

/** Valide un jour reçu et renvoie la ligne, dans l'ordre des colonnes. Lève une erreur sinon. */
function validerJour_(jour) {
  if (!jour || typeof jour !== 'object' || Array.isArray(jour)) throw new Error('jour');
  Object.keys(jour).forEach(function (k) { if (COLONNES.indexOf(k) < 0) throw new Error('champ inconnu'); });
  return COLONNES.map(function (col) {
    var v = jour[col];
    if (v === undefined || v === null) v = '';
    if (col === 'date') {
      if (!dateValide_(v)) throw new Error(col);
      return v;
    }
    if (col === 'cree_le' || col === 'modifie_le') {
      if (!horodatageValide_(v)) throw new Error(col);
      return v;
    }
    if (v === '') {
      if (col === 'jour_semaine') throw new Error(col);
      return '';
    }
    if (BORNES[col]) {
      if (typeof v !== 'number' || Math.floor(v) !== v || v < BORNES[col][0] || v > BORNES[col][1]) throw new Error(col);
      return v;
    }
    if (typeof v !== 'string') throw new Error(col);
    if (CHOIX[col]) {
      if (CHOIX[col].indexOf(v) < 0) throw new Error(col);
      return v;
    }
    if (LISTES[col]) {
      var vus = {};
      v.split(' ; ').forEach(function (x) {
        if (LISTES[col].indexOf(x) < 0 || vus[x]) throw new Error(col);
        vus[x] = true;
      });
      return v;
    }
    if (col === 'debut') {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Error(col);
      return v;
    }
    if (TEXTES[col]) {
      if (v.length > TEXTES[col]) throw new Error(col);
      return neutraliser_(v);
    }
    throw new Error(col);
  });
}

function feuille_() {
  var id = PropertiesService.getScriptProperties().getProperty('ID_TABLEAU');
  var classeur = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  var f = classeur.getSheetByName(ONGLET);
  if (!f) {
    f = classeur.insertSheet(ONGLET);
    f.getRange(1, 1, 1, COLONNES.length).setValues([COLONNES]).setFontWeight('bold');
    f.setFrozenRows(1);
  }
  return f;
}

/** Rang de la ligne d'une date, ou -1. */
function trouverRang_(f, date) {
  var derniere = f.getLastRow();
  if (derniere < 2) return -1;
  var dates = f.getRange(2, 1, derniere - 1, 1).getDisplayValues();
  for (var i = 0; i < dates.length; i++) if (dates[i][0] === date) return i + 2;
  return -1;
}

/** Remplace la ligne du jour, ou l'ajoute. La version au modifie_le le plus récent gagne. */
function ecrire_(ligne) {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(15000);
  try {
    var f = feuille_();
    var rang = trouverRang_(f, ligne[0]);
    var iModif = COLONNES.indexOf('modifie_le');
    if (rang > 0) {
      var actuel = f.getRange(rang, iModif + 1).getDisplayValue();
      if (actuel && actuel > ligne[iModif]) return 'deja_plus_recent';
    } else {
      rang = f.getLastRow() + 1;
    }
    var plage = f.getRange(rang, 1, 1, COLONNES.length);
    plage.setNumberFormats([COLONNES.map(function (c) { return COLONNES_NOMBRES.indexOf(c) >= 0 ? '0' : '@'; })]);
    plage.setValues([ligne]);
    return 'ecrit';
  } finally {
    verrou.releaseLock();
  }
}

/** Supprime la ligne d'un jour saisi par erreur, sauf si une version plus récente existe. */
function supprimer_(date, modifie_le) {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(15000);
  try {
    var f = feuille_();
    var rang = trouverRang_(f, date);
    if (rang < 0) return 'absent';
    var actuel = f.getRange(rang, COLONNES.indexOf('modifie_le') + 1).getDisplayValue();
    if (actuel && actuel > modifie_le) return 'deja_plus_recent';
    f.deleteRow(rang);
    return 'supprime';
  } finally {
    verrou.releaseLock();
  }
}
