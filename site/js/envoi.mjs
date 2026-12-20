// File d'attente : un jour reste « en attente » jusqu'à la confirmation du relais.
import { versLigne } from './logique.mjs';
import { ecrireJour, effacerJour, lireJour, lireReglages, tousLesJours } from './stockage.mjs';

export const RE_RELAIS = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

let enCours = null;
let etat = { code: 'inconnu', attente: 0 };
const abonnes = new Set();

let quandEfface = () => {};
/** Prévenu quand une suppression a été confirmée par le relais. */
export function surEffacement(f) { quandEfface = f; }

export function surEtat(f) { abonnes.add(f); f(etat); return () => abonnes.delete(f); }
function publier(e) { etat = e; for (const f of abonnes) f(e); }

export function relaisRegle(relais) {
  return Boolean(relais && RE_RELAIS.test(relais.url || '') && (relais.cle || '').length >= 32);
}

async function poster(relais, corps) {
  const rep = await fetch(relais.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ cle: relais.cle, ...corps }),
    redirect: 'follow',
    cache: 'no-store',
    credentials: 'omit',
  });
  if (!rep.ok) throw new Error('http');
  return rep.json();
}

/** Essai de connexion depuis les réglages. Renvoie 'ok', 'cle', 'reseau' ou 'adresse'. */
export async function tester(relais) {
  if (!RE_RELAIS.test(relais.url || '')) return 'adresse';
  if ((relais.cle || '').length < 32) return 'cle';
  try {
    const r = await poster(relais, { action: 'test' });
    if (r && r.ok) return 'ok';
    return r && r.erreur === 'cle' ? 'cle' : 'reseau';
  } catch {
    return 'reseau';
  }
}

async function envoyerTout() {
  const reglages = await lireReglages();
  const attente = (await tousLesJours()).filter((j) => j.envoi !== 'envoye').sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!attente.length) return publier({ code: 'ok', attente: 0 });
  if (!relaisRegle(reglages.relais)) return publier({ code: 'non_regle', attente: attente.length });
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return publier({ code: 'reseau', attente: attente.length });
  let reste = attente.length;
  let probleme = null;
  for (const j of attente) {
    let r;
    const corps = j.supprime
      ? { action: 'supprimer', date: j.date, modifie_le: j.modifie_le }
      : { action: 'jour', jour: versLigne(j, reglages.regles) };
    try {
      r = await poster(reglages.relais, corps);
    } catch {
      return publier({ code: 'reseau', attente: reste });
    }
    if (!r || !r.ok) {
      if (r && r.erreur === 'cle') return publier({ code: 'cle', attente: reste });
      // Un jour refusé ne bloque pas les autres ; il reste en attente.
      probleme = j.supprime && r && r.erreur === 'action' ? 'relais_ancien' : 'refuse';
      continue;
    }
    // Marquer envoyé seulement si le jour n'a pas changé pendant l'envoi.
    const actuel = await lireJour(j.date);
    if (actuel && actuel.modifie_le === j.modifie_le) {
      if (j.supprime) { await effacerJour(j.date); quandEfface(j.date); }
      else { actuel.envoi = 'envoye'; await ecrireJour(actuel); }
    }
    reste--;
  }
  const encore = (await tousLesJours()).filter((j) => j.envoi !== 'envoye').length;
  publier({ code: probleme || 'ok', attente: encore });
  return encore && !probleme ? envoyerTout() : undefined;
}

/** Lance l'envoi de tout ce qui attend. Un seul envoi à la fois. */
export function envoyer() {
  if (enCours) { enCours.relancer = true; return enCours.promesse; }
  const job = { relancer: false };
  job.promesse = (async () => {
    try {
      do { job.relancer = false; await envoyerTout(); } while (job.relancer);
    } catch {
      publier({ code: 'reseau', attente: etat.attente });
    } finally {
      enCours = null;
    }
  })();
  enCours = job;
  return job.promesse;
}
