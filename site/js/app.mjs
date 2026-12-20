// Journal du soir : interface. Tout s'enregistre aussitôt sur le téléphone, l'envoi suit.
import {
  TYPES_MEDICAMENT, ajouterJours, changerMal, commeDHabitude, derniereMigraineDetaillee, estNote,
  heureParis, jourCycle, jourPropose, jourSemaine, joursOublies, libelleDate, majuscule, MOIS,
  jourVide, momentDepuisHeure, nettoyerNom, nouveauJour, partiesParis,
} from './logique.mjs';
import { TRANCHES, moisPrecedent, moisSuivant, periodePreparee, rapportPeriode } from './rapport.mjs';
import { joursDepuisCSV } from './csv.mjs';
import * as db from './stockage.mjs';
import { envoyer, relaisRegle, surEffacement, surEtat, tester } from './envoi.mjs';

const app = document.getElementById('app');
const S = {
  reglages: null, jours: new Map(), ecran: { nom: 'accueil', date: null }, origine: 'accueil',
  etat: { code: 'inconnu', attente: 0 }, vueMois: null, choisi: null, periode: null,
  formMedoc: null, connexionOuverte: false, messageConnexion: null, messageImport: null,
  crise: { ajouts: [], rien: false }, erreurStockage: false,
};
let fileEcriture = Promise.resolve();
let minuterieEnvoi = null;

// ---------- Outils d'affichage (aucun innerHTML pour les données saisies) ----------

function h(tag, attrs, ...enfants) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const e of enfants.flat(Infinity)) {
    if (e === null || e === undefined || e === false) continue;
    el.append(e instanceof Node ? e : String(e));
  }
  return el;
}

const SVG = {
  reglages: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>',
  fermer: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  calendrier: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
  micro: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>',
  microGrand: '<svg aria-hidden="true" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>',
  coche: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  cocheGrande: '<svg aria-hidden="true" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  gauche: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  droite: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
};

function icone(nom) {
  const s = document.createElement('span');
  s.className = 'ico';
  s.style.display = 'inline-flex';
  s.innerHTML = SVG[nom]; // contenu fixe, jamais une saisie
  return s;
}

function boutonIcone(nom, etiquette, auClic) {
  return h('button', { type: 'button', class: 'icone', 'aria-label': etiquette, onclick: auClic }, icone(nom));
}

function boutonChoix(libelle, actif, auClic, classe = '', etiquette = null) {
  return h('button', {
    type: 'button', class: `choix ${classe}`, 'aria-pressed': String(Boolean(actif)), 'aria-label': etiquette, onclick: auClic,
  }, libelle);
}

// ---------- Données ----------

const aujourdhui = () => partiesParis().date;
const jour = (date) => { const j = S.jours.get(date); return j && !j.supprime ? j : nouveauJour(date); };
const medicamentsActifs = () => S.reglages.medicaments.filter((m) => !m.supprime);
const fondActif = () => Boolean(S.reglages.fond.nom && S.reglages.fond.demander);

function enregistrerDansFile(action) {
  fileEcriture = fileEcriture.then(action).catch(() => { S.erreurStockage = true; rendu(); });
  return fileEcriture;
}

function sauverJour(j, { rendre = true } = {}) {
  const maintenant = new Date().toISOString();
  const n = { ...j, modifie_le: maintenant, cree_le: j.cree_le || maintenant, envoi: 'attente' };
  delete n.supprime;
  S.jours.set(n.date, n);
  enregistrerDansFile(() => db.ecrireJour(n));
  planifierEnvoi();
  if (rendre) rendu();
  return n;
}

function modifier(date, f) {
  return sauverJour(f({ ...jour(date) }));
}

function sauverReglages() {
  const copie = structuredClone(S.reglages);
  return enregistrerDansFile(() => db.ecrireReglages(copie));
}

/** Les règles ont changé à partir d'une date : les jours suivants sont recalculés et renvoyés. */
function reglesChangees(depuis) {
  for (const j of [...S.jours.values()]) if (j.date >= depuis && !j.supprime) sauverJour(j, { rendre: false });
}

/** Nouvelle adresse de relais : tous les jours repartent vers le nouveau tableau. */
function renvoyerTout() {
  for (const j of [...S.jours.values()]) {
    if (j.supprime) continue;
    const n = { ...j, envoi: 'attente' };
    S.jours.set(n.date, n);
    enregistrerDansFile(() => db.ecrireJour(n));
  }
}

function planifierEnvoi(delai = 1500) {
  clearTimeout(minuterieEnvoi);
  minuterieEnvoi = setTimeout(() => { fileEcriture.then(() => envoyer()); }, delai);
}

// ---------- Navigation ----------

function aller(nom, date = null, { remplacer = false } = {}) {
  S.ecran = { nom, date };
  const etat = { nom, date };
  if (remplacer) history.replaceState(etat, ''); else history.pushState(etat, '');
  rendu();
  window.scrollTo(0, 0);
}

window.addEventListener('popstate', (e) => {
  S.ecran = e.state && e.state.nom ? e.state : { nom: 'accueil', date: null };
  rendu();
  window.scrollTo(0, 0);
});

function fermerParcours() {
  aller(S.origine === 'jours' ? 'jours' : 'accueil', null);
}

function rendu() {
  const y = window.scrollY;
  const ecrans = {
    accueil: ecranAccueil, essentiel: ecranEssentiel, details: ecranDetails, journee: ecranJournee,
    remarque: ecranRemarque, fini: ecranFini, crise: ecranCrise, notee: ecranNotee,
    jours: ecranJours, reglages: ecranReglages, rapport: ecranRapport,
  };
  const f = ecrans[S.ecran.nom] || ecranAccueil;
  document.body.classList.toggle('mode-rapport', S.ecran.nom === 'rapport');
  app.replaceChildren(f(S.ecran.date));
  window.scrollTo(0, y);
}

// ---------- Fenêtre de confirmation ----------

function confirmer(texte, oui, non) {
  return new Promise((ok) => {
    const fin = (v) => { voile.remove(); ok(v); };
    const voile = h('div', { class: 'voile', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'boite' },
        h('p', null, texte),
        h('button', { type: 'button', class: 'principal', onclick: () => fin(true) }, oui),
        h('button', { type: 'button', class: 'lien', onclick: () => fin(false) }, non)));
    document.body.append(voile);
    voile.querySelector('button').focus();
  });
}

// ---------- Morceaux communs ----------

function enTete(titre, date, { sousTitre = null } = {}) {
  return h('div', { class: 'entete' },
    h('div', null, h('h1', null, titre), sousTitre || ligneDate(date)),
    boutonIcone('fermer', 'Fermer', fermerParcours));
}

/** Le jour concerné, très visible s'il est passé. */
function ligneDate(date) {
  if (!date) return null;
  const libelle = majuscule(libelleDate(date, { annee: date.slice(0, 4) !== aujourdhui().slice(0, 4) }));
  if (date < aujourdhui()) return h('div', { class: 'passe' }, `Jour passé : ${libelle}`);
  return h('div', { class: 'sous-titre' }, libelle);
}

function texteEtat() {
  const e = S.etat;
  if (S.erreurStockage) return { texte: 'Le téléphone n’a pas pu enregistrer. Ne ferme pas la page et réessaie.', alerte: true };
  if (e.code === 'cle') return { texte: 'Clé refusée par le tableau : vérifie la connexion dans les réglages. Tes saisies restent sur le téléphone.', alerte: true };
  if (e.code === 'relais_ancien') return { texte: 'Une suppression attend : mets à jour le script du tableau (Déployer → Gérer les déploiements → Nouvelle version).', alerte: true };
  if (e.code === 'refuse') return { texte: 'Le tableau a refusé un envoi. Tes saisies restent sur le téléphone.', alerte: true };
  if (!e.attente) return { texte: e.code === 'ok' && S.ecran.nom === 'fini' ? 'Enregistré et envoyé au tableau.' : '', alerte: false };
  if (e.code === 'non_regle') return { texte: 'Enregistré sur le téléphone. Connexion au tableau à régler.', alerte: false };
  return { texte: 'Enregistré sur le téléphone. En attente de réseau.', alerte: false };
}

function ligneEtat() {
  const t = texteEtat();
  return h('div', { class: `etat-envoi${t.alerte ? ' alerte' : ''}`, role: 'status' }, t.texte);
}

function titreQuestion(texte, legende = null) {
  if (!legende) return h('div', { class: 'question' }, texte);
  return h('div', { class: 'entete' }, h('div', { class: 'question' }, texte), h('div', { class: 'petit discret' }, legende));
}

function choixUnique(date, champ, options, { classe = '', grille = 'g3', etiquette = null } = {}) {
  const j = jour(date);
  return h('div', { class: `grille ${grille}` }, options.map(([v, l]) => boutonChoix(l, j[champ] === v,
    () => modifier(date, (x) => ({ ...x, [champ]: x[champ] === v ? (typeof v === 'number' ? null : '') : v })),
    classe, etiquette ? etiquette(v) : null)));
}

function choixMultiple(date, champ, options, { grille = 'g3', exclusif = null } = {}) {
  const j = jour(date);
  const cur = j[champ] || [];
  return h('div', { class: `grille ${grille}` }, options.map(([v, l]) => boutonChoix(l, cur.includes(v), () => modifier(date, (x) => {
    const a = x[champ] || [];
    let n;
    if (a.includes(v)) n = a.filter((y) => y !== v);
    else if (v === exclusif) n = [v];
    else n = [...a.filter((y) => y !== exclusif), v];
    return { ...x, [champ]: n };
  }))));
}

const chiffres = (n) => Array.from({ length: n }, (_, i) => [i + 1, String(i + 1)]);

function blocMedicaments(date, question) {
  const j = jour(date);
  const meds = medicamentsActifs();
  const aucun = j.aucun_medicament && !j.prises.length;
  const boutons = [
    boutonChoix('Aucun', aucun, () => modifier(date, (x) => ({ ...x, aucun_medicament: !aucun, prises: aucun ? x.prises : [] }))),
    ...meds.map((m) => {
      const pris = j.prises.some((p) => p.med_id === m.id);
      return boutonChoix(m.nom, pris, () => modifier(date, (x) => ({
        ...x,
        aucun_medicament: false,
        prises: pris ? x.prises.filter((p) => p.med_id !== m.id)
          : [...x.prises, { med_id: m.id, nom: m.nom, dose: m.dose, type: m.type, heure: '' }],
      })));
    }),
  ];
  const lignes = j.prises.map((p, i) => h('div', { class: 'prise' },
    h('div', { class: 'nom' }, p.nom, h('span', null, `${p.dose}, à`)),
    h('input', {
      type: 'time', 'aria-label': `Heure de la prise de ${p.nom}`, value: p.heure,
      onchange: (e) => modifier(date, (x) => ({ ...x, prises: x.prises.map((q, k) => (k === i ? { ...q, heure: e.target.value } : q)) })),
    }),
    h('button', {
      type: 'button', class: 'plus', 'aria-label': `Ajouter une autre prise de ${p.nom}`,
      onclick: () => modifier(date, (x) => ({ ...x, prises: [...x.prises.slice(0, i + 1), { ...p, heure: '' }, ...x.prises.slice(i + 1)] })),
    }, '+')));
  return h('div', { class: 'pile-serree' },
    h('div', { class: 'question' }, question),
    h('div', { class: 'grille g3' }, boutons),
    meds.length ? null : h('button', { type: 'button', class: 'lien', onclick: () => aller('reglages') }, 'Ajouter tes médicaments dans les réglages'),
    lignes);
}

// ---------- 1. Accueil ----------

function ecranAccueil() {
  const prop = jourPropose();
  const auj = prop.aujourdhui;
  const date = S.ecran.date || prop.date;
  const j = S.jours.has(date) && !S.jours.get(date).supprime ? S.jours.get(date) : null;
  const cycle = jourCycle(date, S.reglages.regles);
  const oublies = joursOublies([...S.jours.values()], S.reglages.premiere, auj).length;
  S.origine = 'accueil';

  let bandeau = null;
  if (date !== auj) {
    bandeau = h('div', { class: 'passe' },
      !S.ecran.date && prop.veille ? 'Il est tard : tu notes la journée d’hier.' : 'Tu notes un jour passé.',
      h('button', { type: 'button', class: 'lien chaud', onclick: () => aller('accueil', auj, { remplacer: true }) }, 'Noter plutôt aujourd’hui'));
  }

  let info = null;
  if (estNote(j)) info = h('div', { class: 'discret' }, 'Déjà noté. Touche ta réponse pour compléter, ou une autre pour corriger.');
  else if (j && (j.intensite || j.prises.length || j.debut)) {
    const morceaux = [j.debut && `début ${j.debut}`, j.intensite && `douleur ${j.intensite}/10`, j.prises.length && `${j.prises.length} prise${j.prises.length > 1 ? 's' : ''}`].filter(Boolean);
    info = h('div', { class: 'discret' }, `Noté pendant la crise : ${morceaux.join(', ')}. Choisis une réponse pour compléter.`);
  }

  const mal = j ? j.mal_de_tete : '';
  const bouton = (v, libelle, classe) => h('button', {
    type: 'button', class: `gros ${classe}`, 'aria-pressed': String(mal === v), onclick: () => choisirMal(date, v),
  }, libelle, mal === v ? h('span', { class: 'coche' }, '(noté)') : null);

  return h('main', { class: 'ecran' },
    h('div', { class: 'pile' },
      h('div', { class: 'entete' }, h('div', { class: 'marque' }, 'Journal du soir'), boutonIcone('reglages', 'Réglages', () => aller('reglages'))),
      h('div', null,
        h('h1', { class: 'grand' }, majuscule(jourSemaine(date))),
        h('div', { class: 'date-grande' }, libelleDate(date, { semaine: false, annee: date.slice(0, 4) !== auj.slice(0, 4) })),
        cycle ? h('div', { class: 'cycle' }, `Jour ${cycle} du cycle`) : null,
        bandeau)),
    h('div', { class: 'pile-12' },
      h('h2', null, date === auj ? 'As-tu eu mal à la tête aujourd’hui ?' : 'As-tu eu mal à la tête ce jour-là ?'),
      info,
      bouton('non', 'Non', 'non'),
      bouton('migraine', 'Oui, une migraine', 'migraine'),
      bouton('autre', 'Oui, un autre mal de tête', 'autre'),
      h('button', { type: 'button', class: 'lien chaud', onclick: () => { S.crise = { ajouts: [], rien: false }; aller('crise'); } }, 'En pleine crise ? Noter juste l’heure')),
    h('div', { class: 'pile-serree' },
      ligneEtat(),
      h('button', { type: 'button', class: 'mes-jours', onclick: () => { S.vueMois = null; S.choisi = null; aller('jours'); } },
        h('span', null, icone('calendrier'), 'Mes jours'),
        oublies ? h('span', { class: 'oublies' }, `${oublies} jour${oublies > 1 ? 's' : ''} oublié${oublies > 1 ? 's' : ''}`) : null)));
}

async function choisirMal(date, valeur) {
  const j = jour(date);
  if (j.mal_de_tete === 'migraine' && valeur === 'non') {
    const ok = await confirmer('Remplacer la migraine notée par « Non » ? L’intensité et les détails seront effacés.', 'Oui, remplacer', 'Garder la migraine');
    if (!ok) return;
  }
  sauverJour(changerMal(j, valeur), { rendre: false });
  aller(valeur === 'non' ? 'journee' : 'essentiel', date);
}

// ---------- 2. Ta migraine / Ton mal de tête ----------

function ecranEssentiel(date) {
  const j = jour(date);
  const migraine = j.mal_de_tete === 'migraine';
  return h('main', { class: 'ecran' },
    h('div', { class: 'pile' },
      enTete(migraine ? 'Ta migraine' : 'Ton mal de tête', date),
      h('div', { class: 'pile-serree' },
        h('div', { class: 'question' }, 'Au plus fort, la douleur était à'),
        h('div', null,
          choixUnique(date, 'intensite', chiffres(10), { classe: 'chiffre chaud', grille: 'g5', etiquette: (v) => `Intensité ${v} sur 10` }),
          h('div', { class: 'legende' }, h('span', null, '1 = légère'), h('span', null, '10 = insupportable')))),
      blocMedicaments(date, date === aujourdhui() ? 'Médicament pris contre la douleur ?' : 'Médicament pris contre la douleur ?'),
      j.prises.length ? h('div', { class: 'pile-serree' },
        h('div', { class: 'question' }, 'Soulagée après 2 heures ?'),
        choixUnique(date, 'soulagement_2h', [['oui', 'Oui'], ['un peu', 'Un peu'], ['non', 'Non']])) : null,
      h('div', { class: 'pile-serree' },
        h('div', { class: 'question' }, 'Ta journée a été'),
        choixUnique(date, 'gene', [['normale', 'Normale'], ['ralentie', 'Ralentie'], ["à l'arrêt", 'À l’arrêt']]))),
    h('div', { class: 'pile-serree' },
      h('button', { type: 'button', class: 'principal', onclick: () => aller(migraine ? 'details' : 'journee', date) }, 'Continuer'),
      h('button', { type: 'button', class: 'lien', onclick: () => aller('fini', date) }, 'C’est tout pour ce soir')));
}

// ---------- 3. Les détails ----------

function ecranDetails(date) {
  const j = jour(date);
  const modele = derniereMigraineDetaillee([...S.jours.values()], date);
  const moments = [['nuit', 'Nuit'], ['matin', 'Matin'], ['après-midi', 'Après-midi'], ['soir', 'Soir']];
  return h('main', { class: 'ecran' },
    h('div', { class: 'pile' },
      enTete('Les détails', date),
      modele ? h('button', {
        type: 'button', class: 'secondaire', onclick: () => modifier(date, (x) => commeDHabitude(x, modele)),
      }, h('span', { class: 'question', style: null }, 'Comme d’habitude'), h('span', { class: 'apercu' }, 'Reprend la douleur et les signes de la dernière fois')) : null,
      h('div', { class: 'pile-serree' },
        h('div', { class: 'entete' },
          h('div', { class: 'question' }, 'Début vers'),
          h('input', {
            type: 'time', 'aria-label': 'Heure du début', value: j.debut,
            onchange: (e) => modifier(date, (x) => ({ ...x, debut: e.target.value, moment: e.target.value ? momentDepuisHeure(e.target.value) : x.moment })),
          })),
        h('div', { class: 'grille g4' }, moments.map(([v, l]) => boutonChoix(l, j.moment === v, () => modifier(date, (x) => {
          if (x.moment === v) return { ...x, moment: '', debut: '' };
          return { ...x, moment: v, debut: x.debut && momentDepuisHeure(x.debut) === v ? x.debut : '' };
        }))))),
      h('div', { class: 'pile-serree' },
        h('div', { class: 'question' }, 'Durée'),
        choixUnique(date, 'duree', [['moins de 4 h', 'Moins de 4 h'], ['4 à 12 h', '4 à 12 h'], ['plus de 12 h', 'Plus de 12 h']])),
      h('div', { class: 'pile-serree' },
        h('div', { class: 'question' }, 'Signes avant la douleur'),
        choixMultiple(date, 'signes_avant', [['vue perturbée', 'Vue perturbée'], ['fourmillements', 'Fourmillements'], ['mal à parler', 'Mal à parler'], ['aucun', 'Aucun']], { grille: 'g2', exclusif: 'aucun' })),
      h('div', { class: 'pile-serree' },
        h('div', { class: 'question' }, 'La douleur'),
        choixMultiple(date, 'douleur', [['ça pulse', 'Ça pulse'], ['ça serre', 'Ça serre'], ['autre', 'Autre']]),
        choixUnique(date, 'cote', [['gauche', 'Gauche'], ['droite', 'Droite'], ['les deux', 'Les deux']])),
      h('div', { class: 'pile-serree' },
        h('div', { class: 'question' }, 'En même temps'),
        choixMultiple(date, 'signes_associes', [['nausées', 'Nausées'], ['lumière', 'Lumière'], ['bruit', 'Bruit']]))),
    h('div', { class: 'pile-serree' },
      h('button', { type: 'button', class: 'principal', onclick: () => aller('journee', date) }, 'Continuer'),
      h('button', { type: 'button', class: 'lien', onclick: () => aller('fini', date) }, 'C’est tout pour ce soir')));
}

// ---------- 4. Ta journée ----------

function ecranJournee(date) {
  const j = jour(date);
  const passe = date < aujourdhui();
  const confirmation = {
    non: 'Pas de mal de tête, c’est enregistré', migraine: 'Ta migraine est enregistrée', autre: 'Ton mal de tête est enregistré',
  }[j.mal_de_tete];
  const regles = S.reglages.regles.includes(date);
  const f = S.reglages.fond;
  const nomFond = [f.nom, f.dose].filter(Boolean).join(', ');
  const fondJour = j.fond_nom || nomFond;

  return h('main', { class: 'ecran' },
    h('div', { class: 'pile' },
      enTete('Ta journée', date, {
        sousTitre: h('div', null,
          confirmation ? h('div', { class: 'confirme' }, icone('coche'), confirmation) : null,
          passe ? ligneDate(date) : null),
      }),
      h('div', { class: 'pile-serree' },
        titreQuestion('Sommeil', '1 = très mauvais, 5 = très bon'),
        choixUnique(date, 'sommeil', chiffres(5), { classe: 'chiffre', grille: 'g5', etiquette: (v) => `Sommeil ${v} sur 5` })),
      h('div', { class: 'pile-serree' },
        titreQuestion('Stress', '1 = calme, 5 = très stressée'),
        choixUnique(date, 'stress', chiffres(5), { classe: 'chiffre', grille: 'g5', etiquette: (v) => `Stress ${v} sur 5` })),
      j.mal_de_tete === 'non' || !j.mal_de_tete ? blocMedicaments(date, passe ? 'Médicament pris ce jour-là ?' : 'Médicament pris aujourd’hui ?') : null,
      h('div', { class: 'pile-serree' },
        fondActif() || j.fond ? h('div', { class: 'ligne' },
          h('div', { class: 'titre' }, 'Traitement de fond', h('span', null, fondJour)),
          h('div', { class: 'boutons' },
            ...[['pris', 'Pris'], ['pas pris', 'Pas pris']].map(([v, l]) => boutonChoix(l, j.fond === v, () => modifier(date, (x) => (
              x.fond === v ? { ...x, fond: '', fond_nom: '' } : { ...x, fond: v, fond_nom: x.fond_nom || nomFond })))))) : null,
        h('div', { class: 'ligne' },
          h('div', { class: 'titre' }, 'Règles'),
          h('div', { class: 'boutons' }, boutonChoix(passe ? 'Arrivées ce jour-là' : 'Arrivées aujourd’hui', regles, () => basculerRegles(date)))),
        h('button', { type: 'button', class: 'ligne', onclick: () => aller('remarque', date) },
          h('div', { class: 'titre' }, j.remarque ? 'Ta remarque' : 'Ajouter une remarque',
            j.remarque ? h('span', null, j.remarque.length > 70 ? j.remarque.slice(0, 70) + '…' : j.remarque) : null),
          icone('micro')))),
    h('div', { class: 'pile-serree' },
      h('button', { type: 'button', class: 'principal', onclick: () => aller('fini', date) }, 'Terminer')));
}

function basculerRegles(date) {
  const r = S.reglages.regles;
  S.reglages.regles = r.includes(date) ? r.filter((x) => x !== date) : [...r, date].sort();
  sauverReglages();
  reglesChangees(date);
  if (!S.jours.has(date)) sauverJour(jour(date), { rendre: false });
  rendu();
}

// ---------- Remarque ----------

let reconnaissance = null;
let minuterieRemarque = null;

function ecranRemarque(date) {
  const j = jour(date);
  const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
  const message = h('div', { class: 'centre discret', role: 'status' });
  const zone = h('textarea', {
    'aria-label': 'Ta remarque', placeholder: 'Tu peux aussi écrire ici.', maxlength: '2000', value: j.remarque,
    oninput: () => { clearTimeout(minuterieRemarque); minuterieRemarque = setTimeout(() => garderRemarque(date, zone.value), 400); },
    onblur: () => garderRemarque(date, zone.value),
  });
  zone.value = j.remarque;

  let micro = null;
  if (Reco) {
    const libelle = h('div', { class: 'question centre' }, 'Toucher pour dicter');
    const bouton = h('button', { type: 'button', class: 'micro', 'aria-pressed': 'false', 'aria-label': 'Dicter une remarque' }, icone('microGrand'));
    bouton.addEventListener('click', () => {
      if (reconnaissance) { reconnaissance.stop(); return; }
      const r = new Reco();
      r.lang = 'fr-FR';
      r.interimResults = false;
      r.continuous = false;
      r.maxAlternatives = 1;
      r.onresult = (e) => {
        const texte = Array.from(e.results).map((x) => x[0].transcript).join(' ').trim();
        if (!texte) return;
        zone.value = (zone.value.trim() ? zone.value.trim() + ' ' : '') + texte;
        garderRemarque(date, zone.value);
      };
      r.onerror = (e) => {
        message.textContent = {
          network: 'La dictée demande du réseau. Tu peux utiliser le micro du clavier.',
          'not-allowed': 'Le micro n’est pas autorisé pour cette page. Tu peux utiliser le micro du clavier.',
          'service-not-allowed': 'La dictée n’est pas disponible. Tu peux utiliser le micro du clavier.',
          'no-speech': 'Je n’ai rien entendu. Touche à nouveau pour dicter.',
        }[e.error] || 'La dictée n’a pas marché. Tu peux utiliser le micro du clavier.';
      };
      r.onend = () => { reconnaissance = null; bouton.setAttribute('aria-pressed', 'false'); libelle.textContent = 'Toucher pour dicter'; };
      reconnaissance = r;
      message.textContent = '';
      bouton.setAttribute('aria-pressed', 'true');
      libelle.textContent = 'J’écoute… touche pour arrêter';
      try { r.start(); } catch { r.onend(); }
    });
    micro = h('div', { class: 'pile-12' }, bouton, libelle, message);
  } else {
    micro = h('div', { class: 'centre discret' }, 'Pour dicter, utilise le micro du clavier.');
  }

  const terminer = () => {
    if (reconnaissance) reconnaissance.stop();
    clearTimeout(minuterieRemarque);
    garderRemarque(date, zone.value);
    aller('journee', date, { remplacer: true });
  };

  return h('main', { class: 'ecran' },
    h('div', { class: 'pile' },
      h('div', { class: 'entete' }, ligneDate(date), boutonIcone('fermer', 'Fermer', terminer)),
      h('div', null,
        h('h1', null, 'Une remarque ?'),
        h('div', { class: 'discret' }, 'Un repas sauté, une contrariété, un symptôme inhabituel… Dis-le avec tes mots.')),
      zone),
    micro,
    h('button', { type: 'button', class: 'principal', onclick: terminer }, 'Terminer'));
}

/** Le texte est gardé tel quel, jamais reformulé. */
function garderRemarque(date, texte) {
  const t = texte.slice(0, 2000);
  if (jour(date).remarque === t) return;
  sauverJour({ ...jour(date), remarque: t }, { rendre: false });
}

// ---------- Fin ----------

function ecranFini() {
  return h('main', { class: 'ecran' },
    h('div', { class: 'marque' }, 'Journal du soir'),
    h('div', { class: 'fin' },
      h('div', { class: 'coche-ronde' }, icone('cocheGrande')),
      h('h1', null, 'C’est noté.'),
      h('div', { class: 'date-grande' }, 'Bonne nuit, à demain.')),
    h('div', { class: 'pile-serree' },
      ligneEtat(),
      h('button', { type: 'button', class: 'lien', onclick: () => aller('accueil') }, 'Revenir à l’accueil')));
}

// ---------- Raccourci de crise ----------

function ecranCrise() {
  const date = aujourdhui();
  const j = jour(date);
  const heure = j.debut || heureParis();
  const champHeure = h('input', {
    type: 'time', 'aria-label': 'Heure du début de la crise', value: heure,
    onchange: (e) => modifier(date, (x) => ({ ...x, debut: e.target.value, moment: e.target.value ? momentDepuisHeure(e.target.value) : '' })),
  });
  const avecDebut = (x) => (x.debut ? x : { ...x, debut: champHeure.value, moment: momentDepuisHeure(champHeure.value) });
  const meds = medicamentsActifs();

  return h('main', { class: 'ecran' },
    h('div', { class: 'pile' },
      h('div', { class: 'entete' },
        h('div', { class: 'prise' }, h('span', { class: 'discret' }, 'Commencée à'), champHeure),
        boutonIcone('fermer', 'Fermer', () => aller('accueil'))),
      h('div', { class: 'pile-serree' },
        h('h1', null, 'Tu as mal à combien ?'),
        h('div', { class: 'grille g5' }, chiffres(10).map(([v, l]) => boutonChoix(l, j.intensite === v,
          () => modifier(date, (x) => avecDebut({ ...x, intensite: x.intensite === v ? null : v })), 'chiffre chaud', `Intensité ${v} sur 10`))),
        h('div', { class: 'legende' }, h('span', null, '1 = légère'), h('span', null, '10 = insupportable'))),
      h('div', { class: 'pile-serree' },
        h('div', { class: 'question' }, 'Tu as pris quelque chose ?'),
        ...meds.map((m) => {
          const ajout = S.crise.ajouts.find((a) => a.med_id === m.id);
          return boutonChoix(m.nom, Boolean(ajout), () => {
            if (ajout) {
              S.crise.ajouts = S.crise.ajouts.filter((a) => a !== ajout);
              modifier(date, (x) => ({ ...x, prises: x.prises.filter((p) => p.cle_crise !== ajout.cle) }));
            } else {
              const cle = `${m.id}-${Date.now()}`;
              S.crise.ajouts.push({ med_id: m.id, cle });
              S.crise.rien = false;
              modifier(date, (x) => avecDebut({ ...x, aucun_medicament: false, prises: [...x.prises, { med_id: m.id, nom: m.nom, dose: m.dose, type: m.type, heure: heureParis(), cle_crise: cle }] }));
            }
          }, 'large');
        }),
        boutonChoix('Rien pour l’instant', S.crise.rien, () => { S.crise.rien = !S.crise.rien; rendu(); }, 'large'))),
    h('div', { class: 'pile-serree' },
      h('div', { class: 'centre discret' }, 'Le reste peut attendre ce soir.'),
      h('button', {
        type: 'button', class: 'principal',
        onclick: () => { sauverJour(avecDebut(jour(date)), { rendre: false }); aller('notee', date, { remplacer: true }); },
      }, 'C’est noté')));
}

function ecranNotee(date) {
  return h('main', { class: 'ecran' },
    h('div', { class: 'marque' }, 'Journal du soir'),
    h('div', { class: 'fin' },
      h('div', { class: 'coche-ronde' }, icone('cocheGrande')),
      h('h1', null, 'C’est enregistré.'),
      h('div', { class: 'date-grande' }, 'Pose ton téléphone et repose-toi.')),
    h('div', { class: 'pile-serree' },
      h('button', { type: 'button', class: 'secondaire', onclick: () => aller('accueil', date || null) }, 'Compléter maintenant'),
      h('button', { type: 'button', class: 'lien', onclick: () => aller('accueil') }, 'Revenir à l’accueil')));
}

// ---------- 5. Mes jours ----------

function ecranJours() {
  const auj = aujourdhui();
  const [ya, ma] = auj.split('-').map(Number);
  if (!S.vueMois) S.vueMois = { annee: ya, mois: ma };
  const { annee, mois } = S.vueMois;
  const premier = `${annee}-${String(mois).padStart(2, '0')}-01`;
  const decalage = (new Date(Date.UTC(annee, mois - 1, 1)).getUTCDay() + 6) % 7;
  const nb = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  const oublies = new Set(joursOublies([...S.jours.values()], S.reglages.premiere, auj));
  S.origine = 'jours';

  const cases = [];
  for (const t of ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']) cases.push(h('div', { class: 'tete', 'aria-hidden': 'true' }, t));
  for (let i = 0; i < decalage; i++) cases.push(h('div', { class: 'case vide', 'aria-hidden': 'true' }));
  for (let k = 1; k <= nb; k++) {
    const d = ajouterJours(premier, k - 1);
    const j = S.jours.get(d);
    const futur = d > auj;
    const classes = ['case'];
    let petit = null; let desc = '';
    if (futur) { classes.push('futur'); desc = 'à venir'; }
    else if (estNote(j)) {
      classes.push(j.mal_de_tete);
      desc = { non: 'pas de douleur', migraine: 'migraine', autre: 'autre mal de tête' }[j.mal_de_tete];
      if (j.mal_de_tete !== 'non' && j.intensite) { petit = `${j.intensite}/10`; desc += `, ${j.intensite} sur 10`; }
    } else if (oublies.has(d)) { classes.push('oublie'); petit = '?'; desc = 'oublié'; }
    else if (d !== auj) { classes.push('vierge'); desc = 'pas noté, avant la première utilisation'; }
    else desc = 'pas encore noté';
    if (d === auj) classes.push('aujourdhui');
    if (d === S.choisi) classes.push('choisi');
    cases.push(h('button', {
      type: 'button', class: classes.join(' '), disabled: futur,
      'aria-label': `${libelleDate(d)} : ${desc}`,
      onclick: () => { S.choisi = d; rendu(); },
    }, String(k), petit ? h('small', null, petit) : null));
  }

  let panneau = null;
  if (S.choisi && S.choisi.startsWith(premier.slice(0, 7))) {
    const d = S.choisi;
    const j = S.jours.get(d);
    const note = estNote(j);
    const resume = note
      ? ({ non: 'Pas de douleur', migraine: 'Migraine', autre: 'Autre mal de tête' }[j.mal_de_tete] + (j.intensite && j.mal_de_tete !== 'non' ? `, ${j.intensite}/10` : '') + '. Touche ta réponse pour compléter, ou une autre pour corriger.')
      : 'Pas encore noté. As-tu eu mal à la tête ?';
    const b = (v, l, c) => h('button', { type: 'button', class: `choix ${c}`, 'aria-pressed': String(Boolean(note && j.mal_de_tete === v)), onclick: () => choisirMal(d, v) }, l);
    const effacable = !jourVide(S.jours.get(d), S.reglages.regles);
    panneau = h('div', { class: 'panneau' },
      h('div', { class: 'entete' },
        h('div', { class: 'titre' }, majuscule(libelleDate(d))),
        effacable ? h('button', { type: 'button', class: 'supprimer', onclick: () => supprimerJourSaisi(d) }, 'Supprimer') : null),
      h('div', { class: 'discret' }, resume),
      h('div', { class: 'grille g3' }, b('non', 'Non', 'non'), b('migraine', 'Migraine', 'migraine'), b('autre', 'Autre mal de tête', '')));
  }

  const suivant = moisSuivant(annee, mois);
  const peutSuivant = suivant.annee < ya || (suivant.annee === ya && suivant.mois <= ma);

  return h('main', { class: 'ecran' },
    h('div', { class: 'pile' },
      h('div', { class: 'entete' }, h('h1', null, 'Mes jours'), boutonIcone('fermer', 'Fermer', () => aller('accueil'))),
      h('div', { class: 'nav-mois' },
        boutonIcone('gauche', 'Mois précédent', () => { S.vueMois = moisPrecedent(annee, mois); S.choisi = null; rendu(); }),
        h('div', { class: 'mois' }, `${majuscule(MOIS[mois - 1])} ${annee}`),
        peutSuivant ? boutonIcone('droite', 'Mois suivant', () => { S.vueMois = suivant; S.choisi = null; rendu(); }) : h('span', { class: 'icone' })),
      h('div', { class: 'calendrier' }, cases),
      h('div', { class: 'petit discret' }, 'Orange : migraine. Brun : autre mal de tête. Pointillés : jour oublié. Touche un jour pour le remplir ou le corriger.'),
      panneau),
    h('button', {
      type: 'button', class: 'carte-lien', onclick: () => aller('rapport'),
    }, h('span', null, h('strong', null, 'Rapport pour le neurologue'), h('span', { class: 'discret' }, 'Choisis la période')), icone('droite')));
}

async function supprimerJourSaisi(date) {
  const ok = await confirmer(`Supprimer tout ce qui est noté pour ${libelleDate(date)} ? La ligne sera aussi retirée du tableau.`, 'Supprimer ce jour', 'Garder');
  if (!ok) return;
  if (S.reglages.regles.includes(date)) {
    S.reglages.regles = S.reglages.regles.filter((x) => x !== date);
    sauverReglages();
    reglesChangees(date);
  }
  // Le jour devient une « suppression en attente », envoyée au relais comme une saisie.
  const maintenant = new Date().toISOString();
  const t = { ...nouveauJour(date), supprime: true, cree_le: maintenant, modifie_le: maintenant, envoi: 'attente' };
  S.jours.set(date, t);
  enregistrerDansFile(() => db.ecrireJour(t));
  planifierEnvoi(300);
  rendu();
}

// ---------- 6. Réglages ----------

const TYPES_CHOIX = [['triptan', 'Triptan'], ['paracetamol', 'Paracétamol ou aspirine'], ['ains', 'Anti-inflammatoire'], ['autre', 'Autre ou je ne sais pas']];

function formulaireMedoc() {
  const f = S.formMedoc;
  const erreur = h('div', { class: 'message alerte', role: 'status' }, f.erreur || '');
  return h('div', { class: 'formulaire' },
    h('label', { class: 'champ' }, 'Nom et dosage',
      h('input', { type: 'text', value: f.nom, maxlength: '60', autocomplete: 'off', oninput: (e) => { f.nom = e.target.value; } })),
    h('label', { class: 'champ' }, 'Quantité prise en une fois',
      h('input', { type: 'text', value: f.dose, maxlength: '40', placeholder: '1 comprimé', autocomplete: 'off', oninput: (e) => { f.dose = e.target.value; } })),
    h('div', { class: 'champ discret' }, 'Type'),
    h('div', { class: 'grille g2' }, TYPES_CHOIX.map(([v, l]) => boutonChoix(l, f.type === v, () => { f.type = v; rendu(); }))),
    erreur,
    h('button', {
      type: 'button', class: 'principal', onclick: () => {
        const nom = nettoyerNom(f.nom); const dose = nettoyerNom(f.dose);
        if (!nom) { f.erreur = 'Indique le nom et le dosage.'; return rendu(); }
        if (!dose) { f.erreur = 'Indique la quantité prise en une fois.'; return rendu(); }
        if (!f.type) { f.erreur = 'Choisis un type.'; return rendu(); }
        const meds = S.reglages.medicaments;
        if (f.id) {
          // Changer le nom ou la dose ne modifie pas les jours passés : la dose y a été recopiée.
          S.reglages.medicaments = meds.map((m) => (m.id === f.id ? { ...m, nom, dose, type: f.type } : m));
        } else {
          meds.push({ id: `m${Date.now().toString(36)}`, nom, dose, type: f.type, supprime: false });
        }
        S.formMedoc = null;
        sauverReglages();
        rendu();
      },
    }, 'Enregistrer'),
    h('button', { type: 'button', class: 'lien', onclick: () => { S.formMedoc = null; rendu(); } }, 'Annuler'));
}

function ecranReglages() {
  const r = S.reglages;
  const meds = medicamentsActifs();
  const derniere = [...r.regles].sort().pop() || '';
  const connexionOk = relaisRegle(r.relais);

  const listeMeds = meds.map((m) => h('div', { class: 'medoc' },
    h('button', { type: 'button', class: 'texte', 'aria-label': `Modifier ${m.nom}`, onclick: () => { S.formMedoc = { id: m.id, nom: m.nom, dose: m.dose, type: m.type }; rendu(); } },
      h('strong', null, m.nom), h('span', null, `${m.dose}, ${TYPES_MEDICAMENT[m.type] || 'autre'}`)),
    boutonIcone('fermer', `Retirer ${m.nom}`, async () => {
      if (!(await confirmer(`Retirer ${m.nom} ? Les jours déjà notés ne changent pas.`, 'Retirer', 'Garder'))) return;
      S.reglages.medicaments = S.reglages.medicaments.map((x) => (x.id === m.id ? { ...x, supprime: true } : x));
      sauverReglages();
      rendu();
    })));

  const champFond = (cle, libelle, placeholder) => h('label', { class: 'champ' }, libelle,
    h('input', {
      type: 'text', value: r.fond[cle], maxlength: '60', placeholder, autocomplete: 'off',
      onchange: (e) => { r.fond[cle] = nettoyerNom(e.target.value); sauverReglages(); rendu(); },
    }));

  const connexion = S.connexionOuverte ? h('div', { class: 'formulaire' },
    h('label', { class: 'champ' }, 'Adresse du relais (se termine par /exec)',
      h('input', {
        type: 'url', value: r.relais.url, autocomplete: 'off', spellcheck: 'false', placeholder: 'https://script.google.com/macros/s/…/exec',
        onchange: (e) => {
          const avant = r.relais.url;
          r.relais.url = e.target.value.trim();
          if (avant && avant !== r.relais.url) renvoyerTout();
          S.messageConnexion = null; sauverReglages(); planifierEnvoi(200); rendu(); },
      })),
    h('label', { class: 'champ' }, 'Clé',
      h('input', {
        type: 'password', value: r.relais.cle, autocomplete: 'off', spellcheck: 'false',
        onchange: (e) => { r.relais.cle = e.target.value.trim(); S.messageConnexion = null; sauverReglages(); planifierEnvoi(200); rendu(); },
      })),
    S.messageConnexion ? h('div', { class: `message ${S.messageConnexion.ok ? 'ok' : 'alerte'}`, role: 'status' }, S.messageConnexion.texte) : null,
    h('button', {
      type: 'button', class: 'secondaire', onclick: async (e) => {
        e.currentTarget.disabled = true;
        e.currentTarget.textContent = 'Test en cours…';
        const res = await tester(r.relais);
        S.messageConnexion = {
          ok: { ok: true, texte: 'Connexion réussie.' },
          cle: { ok: false, texte: 'Clé refusée. Vérifie qu’elle est identique à celle du script (32 caractères au moins).' },
          adresse: { ok: false, texte: 'Adresse incorrecte : elle commence par https://script.google.com/macros/s/ et se termine par /exec.' },
          reseau: { ok: false, texte: 'Pas de réponse du relais. Vérifie le réseau, puis le déploiement (accès : Tout le monde).' },
        }[res];
        if (res === 'ok') planifierEnvoi(100);
        rendu();
      },
    }, 'Tester'),
    h('button', { type: 'button', class: 'lien', onclick: () => { S.connexionOuverte = false; rendu(); } }, 'Fermer')) : null;

  const fichier = h('input', {
    type: 'file', accept: '.csv,text/csv', class: 'sr', id: 'import-csv',
    onchange: async (e) => { const f = e.target.files && e.target.files[0]; if (f) await importer(f); e.target.value = ''; },
  });

  return h('main', { class: 'ecran' },
    h('div', { class: 'pile' },
      h('div', { class: 'entete' }, h('h1', null, 'Réglages'), boutonIcone('fermer', 'Fermer', () => aller('accueil'))),

      h('section', { class: 'pile-serree' },
        h('div', null, h('div', { class: 'section-titre' }, 'Médicaments contre la douleur'), h('div', { class: 'section-aide' }, 'Ceux que tu prends quand tu as mal')),
        listeMeds,
        S.formMedoc ? formulaireMedoc()
          : h('button', { type: 'button', class: 'secondaire', onclick: () => { S.formMedoc = { nom: '', dose: '', type: '' }; rendu(); } }, 'Ajouter un médicament')),

      h('section', { class: 'pile-serree' },
        h('div', null, h('div', { class: 'section-titre' }, 'Traitement de fond'), h('div', { class: 'section-aide' }, 'Celui que tu prends pour éviter les migraines')),
        h('div', { class: 'grille g2' }, champFond('nom', 'Nom et dosage', ''), champFond('dose', 'En une fois', '1 comprimé')),
        h('div', { class: 'ligne' }, h('div', { class: 'titre' }, 'Demander chaque jour'),
          h('div', { class: 'boutons' },
            boutonChoix('Oui', r.fond.demander, () => { r.fond.demander = true; sauverReglages(); rendu(); }),
            boutonChoix('Non', !r.fond.demander, () => { r.fond.demander = false; sauverReglages(); rendu(); }))),
        h('div', { class: 'petit discret' }, 'Changer le nom ou la dose ne modifie pas les jours déjà notés.')),

      h('section', { class: 'pile-serree' },
        h('div', null, h('div', { class: 'section-titre' }, 'Cycle'), h('div', { class: 'section-aide' }, 'Corrige la date si besoin')),
        h('div', { class: 'ligne' }, h('label', { class: 'titre', for: 'dernieres-regles' }, 'Dernières règles'),
          h('input', {
            type: 'date', id: 'dernieres-regles', value: derniere, max: aujourdhui(),
            onchange: (e) => corrigerRegles(derniere, e.target.value),
          }))),

      h('section', { class: 'pile-serree' },
        h('div', { class: 'section-titre' }, 'Sauvegarde'),
        h('div', { class: 'section-aide' }, 'Nouveau téléphone : dans le Google Sheet, onglet Jours, Fichier → Télécharger → CSV, puis choisis ce fichier ici.'),
        fichier,
        h('label', { for: 'import-csv', class: 'secondaire', style: null, role: 'button', tabindex: '0' }, 'Importer le fichier CSV du tableau'),
        S.messageImport ? h('div', { class: `message ${S.messageImport.ok ? 'ok' : 'alerte'}`, role: 'status' }, S.messageImport.texte) : null)),

    h('div', { class: 'pile-serree' },
      ligneEtat(),
      h('button', { type: 'button', class: 'ligne', onclick: () => { S.connexionOuverte = !S.connexionOuverte; rendu(); } },
        h('div', { class: 'titre' }, 'Connexion au tableau', h('span', null, 'À régler une seule fois')),
        h('span', { class: connexionOk ? 'confirme' : 'discret' }, connexionOk ? icone('coche') : null, connexionOk ? 'Réglée' : 'À régler')),
      connexion));
}

function corrigerRegles(ancienne, nouvelle) {
  let r = S.reglages.regles.filter((x) => x !== ancienne);
  if (nouvelle) r = [...new Set([...r, nouvelle])].sort();
  S.reglages.regles = r;
  sauverReglages();
  const depuis = [ancienne, nouvelle].filter(Boolean).sort()[0];
  if (depuis) reglesChangees(depuis);
  rendu();
}

async function importer(fichier) {
  try {
    for (const j of await db.tousLesJours()) S.jours.set(j.date, j);
    const { jours, regles, ignorees } = joursDepuisCSV(await fichier.text());
    let n = 0;
    const aEcrire = [];
    for (const j of jours) {
      const local = S.jours.get(j.date);
      if (local && local.modifie_le && local.modifie_le >= j.modifie_le) continue;
      if (local && local.envoi !== 'envoye') continue; // une saisie locale non envoyée est gardée
      S.jours.set(j.date, j);
      aEcrire.push(j);
      n++;
    }
    S.reglages.regles = [...new Set([...S.reglages.regles, ...regles])].sort();
    if (jours.length && (!S.reglages.premiere || jours[0].date < S.reglages.premiere)) {
      S.reglages.premiere = jours.map((j) => j.date).sort()[0];
    }
    await enregistrerDansFile(() => db.ecrireJours(aEcrire));
    await sauverReglages();
    S.messageImport = { ok: true, texte: `${n} jour${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}${ignorees ? `, ${ignorees} ligne${ignorees > 1 ? 's' : ''} ignorée${ignorees > 1 ? 's' : ''}` : ''}.` };
  } catch {
    S.messageImport = { ok: false, texte: 'Ce fichier n’est pas un export de l’onglet Jours.' };
  }
  rendu();
}

// ---------- 7. Rapport du mois ----------

const MOIS_COURTS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
const jours = (n) => `${n} jour${n > 1 ? 's' : ''}`;

function barres(valeurs, { titre, phrase, etiquettes, marques = [] }) {
  const max = Math.max(1, ...valeurs.map((v) => (v === null ? 0 : v)));
  return h('div', { class: 'graphe' },
    h('h3', null, titre),
    h('div', { class: 'barres' }, valeurs.map((v, i) => h('div', { class: 'colonne' },
      h('div', { class: 'valeur' }, v === null ? '–' : String(v)),
      h('div', { class: `barre${v === null ? ' absente' : ''}`, 'data-h': v === null ? 0 : Math.round((v / max) * 100) }),
      h('div', { class: 'etiquette' }, etiquettes[i], marques[i] ? h('span', { class: 'marque-incomplet' }, marques[i]) : null)))),
    phrase ? h('p', null, phrase) : null);
}

function ecranRapport() {
  const auj = aujourdhui();
  if (!S.periode) S.periode = periodePreparee('3-mois', auj);
  const { debut, fin } = S.periode;
  const r = rapportPeriode([...S.jours.values()], debut, fin, {
    regles: S.reglages.regles, aujourdhui: auj, fondActif: fondActif(),
  });
  const note = S.reglages.notesRapport.courant || '';
  const phrase = (bloc) => (r.phrases.find((p) => p.bloc === bloc) || {}).texte;
  const plusieursAnnees = new Set(r.parMois.map((m) => m.annee)).size > 1;

  const blocsMois = r.mois.map((m) => {
    const cases = [];
    for (const t of ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']) cases.push(h('div', { class: 'tete' }, t));
    const decalage = (new Date(Date.UTC(m.annee, m.mois - 1, 1)).getUTCDay() + 6) % 7;
    for (let i = 0; i < decalage; i++) cases.push(h('div', { class: 'jour vide' }));
    for (const c of m.cases) {
      const classes = ['jour'];
      if (c.horsPeriode) classes.push('hors');
      else if (c.futur) classes.push('futur');
      else if (!c.notee) classes.push('non-note');
      else if (c.mal === 'migraine') classes.push('migraine');
      else if (c.mal === 'autre') classes.push('autre');
      const visible = !c.horsPeriode && !c.futur;
      cases.push(h('div', { class: classes.join(' ') },
        h('div', { class: 'haut' }, h('span', null, String(Number(c.date.slice(8)))), visible && c.cycle ? h('span', null, `J${c.cycle}`) : null),
        visible ? h('div', { class: 'bas' },
          c.notee && c.mal !== 'non' && c.intensite ? h('strong', null, String(c.intensite)) : h('span', null, c.notee ? '' : 'non noté'),
          c.medicament ? h('span', { class: 'med' }, 'Méd.') : null) : null));
    }
    return h('div', { class: 'r-bloc-mois' },
      r.mois.length > 1 ? h('h3', null, majuscule(m.libelle)) : null,
      h('div', { class: 'r-calendrier' }, cases));
  });

  const fond = r.fond;
  const zone = h('textarea', {
    class: 'pas-imprime', 'aria-label': 'À vérifier avec le neurologue', maxlength: '3000',
    placeholder: 'Vide par défaut. Colle ici le texte préparé à part.',
    oninput: (e) => { S.reglages.notesRapport.courant = e.target.value; imprime.textContent = e.target.value; sauverReglages(); },
  });
  zone.value = note;
  const imprime = h('p', { class: 'seulement-imprime' }, note);

  const page = h('article', { class: 'rapport' },
    h('header', { class: 'r-entete' },
      h('div', null, h('h1', null, 'Suivi des migraines'),
        h('div', { class: 'r-sous' }, `${majuscule(r.libelle)}, ${r.notes} jours notés sur ${r.total}${r.total < r.totalPeriode ? ` (période en cours, ${r.totalPeriode} jours en tout)` : ''}`))),
    h('div', { class: 'r-chiffres' },
      ...[[r.migraine, 'jours de migraine'], [r.autre, 'jours d’autre mal de tête'], [r.avecMedicament, 'jours avec médicament contre la douleur'],
        [r.intensiteMoyenne === null ? '–' : String(r.intensiteMoyenne).replace('.', ','), 'intensité moyenne des migraines'], [r.arret, 'jours à l’arrêt']]
        .map(([v, l]) => h('div', null, h('strong', null, String(v)), h('span', null, v === 1 || v === 0 ? l.replace(/^jours /, 'jour ') : l)))),
    h('section', null,
      h('h2', null, 'Jour par jour'),
      blocsMois,
      h('p', { class: 'r-legende' }, 'Case foncée : migraine. Case claire : autre mal de tête. Case blanche : pas de douleur. Pointillés : jour non noté. Le chiffre est l’intensité sur 10. « Méd. » : médicament contre la douleur. J1 : premier jour des règles.')),
    h('section', { class: 'r-graphes' },
      barres(r.parMois.map((m) => (m.sansDonnees ? null : m.migraines)), {
        titre: 'Par mois', phrase: 'Jours de migraine par mois.',
        etiquettes: r.parMois.map((m) => `${MOIS_COURTS[m.mois - 1]}${plusieursAnnees ? ` ${String(m.annee).slice(2)}` : ''}`),
        marques: r.parMois.map((m) => (m.sansDonnees ? 'pas de données' : (m.complet ? '' : `${m.notes}/${m.total} notés`))),
      }),
      barres(r.parSemaine, { titre: 'Jour de la semaine', phrase: phrase('semaine'), etiquettes: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] }),
      barres(r.parCycle, {
        titre: 'Moment du cycle', phrase: [phrase('cycle'), r.cycleInconnu ? `${r.cycleInconnu} sans jour du cycle connu.` : ''].filter(Boolean).join(' '),
        etiquettes: TRANCHES,
      })),
    h('section', { class: 'r-trois' },
      h('div', null, h('h3', null, 'Contre la douleur'),
        r.medicaments.length ? r.medicaments.map((m) => h('p', null, `${m.nom} (${m.type}) : ${jours(m.jours)}, ${m.prises} prise${m.prises > 1 ? 's' : ''}`)) : h('p', null, 'Aucune prise notée.'),
        h('p', null, `Soulagée à 2 h : oui ${r.soulagement.oui}, un peu ${r.soulagement['un peu']}, non ${r.soulagement.non}`)),
      fond.affiche ? h('div', null, h('h3', null, 'Traitement de fond'),
        fond.noms.length ? h('p', null, fond.noms.join(' ; ')) : null,
        h('p', null, `Pris ${jours(fond.pris)}, pas pris ${fond.pasPris}, non noté ${fond.nonNote}`),
        fond.premiere ? h('p', null, `Première prise notée : ${libelleDate(fond.premiere, { semaine: false })} ; dernière : ${libelleDate(fond.derniere, { semaine: false })}`) : null) : h('div'),
      h('div', null, h('h3', null, 'Jours de migraine'),
        h('p', null, `Journée normale : ${r.gene.normale}`), h('p', null, `Ralentie : ${r.gene.ralentie}`), h('p', null, `À l’arrêt : ${r.gene["à l'arrêt"]}`))),
    h('section', { class: 'r-verifier' }, h('h2', null, 'À vérifier avec le neurologue'), zone, imprime));

  const choisir = (p) => { S.periode = p; rendu(); };
  const prepare = (nom, libelle) => {
    const p = periodePreparee(nom, auj);
    const actif = p.debut === debut && p.fin === fin;
    return h('button', { type: 'button', class: `r-bouton${actif ? ' actif' : ''}`, 'aria-pressed': String(actif), onclick: () => choisir(p) }, libelle);
  };
  const champDate = (libelle, valeur, auChangement) => h('label', { class: 'r-date' }, libelle,
    h('input', { type: 'date', value: valeur, max: auj, onchange: (e) => { if (e.target.value) auChangement(e.target.value); } }));

  const outils = h('div', { class: 'r-outils pas-imprime' },
    h('div', { class: 'r-ligne' },
      h('button', { type: 'button', class: 'r-bouton', onclick: () => aller('jours') }, 'Fermer'),
      h('button', { type: 'button', class: 'r-bouton fort', onclick: () => window.print() }, 'Imprimer ou PDF')),
    h('div', { class: 'r-titre-outils' }, 'Période du rapport'),
    h('div', { class: 'r-ligne' }, prepare('mois-dernier', 'Mois dernier'), prepare('3-mois', '3 mois'), prepare('6-mois', '6 mois'), prepare('12-mois', '12 mois')),
    h('div', { class: 'r-ligne' },
      champDate('Du', debut, (v) => choisir({ debut: v, fin: v > fin ? v : fin })),
      champDate('Au', fin, (v) => choisir({ debut: v < debut ? v : debut, fin: v }))));

  const conteneur = h('div', { class: 'r-page' }, outils, page);
  requestAnimationFrame(() => {
    for (const b of conteneur.querySelectorAll('.barre')) b.style.height = `${Math.max(Number(b.dataset.h) * 0.8, b.classList.contains('absente') ? 0 : 2)}px`;
  });
  return conteneur;
}

// ---------- Démarrage ----------

async function demarrer() {
  try {
    S.reglages = await db.lireReglages();
    for (const j of await db.tousLesJours()) S.jours.set(j.date, j);
  } catch {
    S.reglages = structuredClone(db.REGLAGES_DEFAUT);
    S.erreurStockage = true;
  }
  if (!S.reglages.premiere) {
    S.reglages.premiere = aujourdhui();
    sauverReglages();
  }
  surEffacement((d) => { const j = S.jours.get(d); if (j && j.supprime) S.jours.delete(d); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  // L'état d'envoi est mis à jour sur place : on ne redessine pas l'écran pendant une saisie.
  surEtat((e) => {
    S.etat = e;
    const t = texteEtat();
    for (const z of document.querySelectorAll('.etat-envoi')) {
      z.textContent = t.texte;
      z.classList.toggle('alerte', t.alerte);
    }
  });
  history.replaceState({ nom: 'accueil', date: null }, '');
  rendu();
  envoyer();
  window.addEventListener('online', () => envoyer());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      envoyer();
      if (S.ecran.nom === 'accueil') rendu(); // la date a pu changer
    }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

demarrer();
