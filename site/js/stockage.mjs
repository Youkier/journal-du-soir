// Stockage du téléphone (IndexedDB) : jours notés et réglages. Le téléphone d'abord, l'envoi ensuite.

const NOM = 'journal-du-soir';
let base = null;

function ouvrir() {
  if (base) return Promise.resolve(base);
  return new Promise((ok, ko) => {
    const req = indexedDB.open(NOM, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('jours')) db.createObjectStore('jours', { keyPath: 'date' });
      if (!db.objectStoreNames.contains('reglages')) db.createObjectStore('reglages');
    };
    req.onsuccess = () => { base = req.result; ok(base); };
    req.onerror = () => ko(req.error);
  });
}

function requete(magasin, mode, action) {
  return ouvrir().then((db) => new Promise((ok, ko) => {
    const tx = db.transaction(magasin, mode);
    const r = action(tx.objectStore(magasin));
    tx.oncomplete = () => ok(r && 'result' in r ? r.result : undefined);
    tx.onerror = () => ko(tx.error);
    tx.onabort = () => ko(tx.error);
  }));
}

export const lireJour = (date) => requete('jours', 'readonly', (s) => s.get(date));
export const tousLesJours = () => requete('jours', 'readonly', (s) => s.getAll());
export const ecrireJour = (jour) => requete('jours', 'readwrite', (s) => s.put(jour));
export const effacerJour = (date) => requete('jours', 'readwrite', (s) => s.delete(date));

export function ecrireJours(jours) {
  return requete('jours', 'readwrite', (s) => { for (const j of jours) s.put(j); });
}

export const REGLAGES_DEFAUT = {
  medicaments: [],
  fond: { nom: '', dose: '', demander: true },
  regles: [],
  relais: { url: '', cle: '' },
  premiere: '',
  notesRapport: {},
};

export async function lireReglages() {
  const r = await requete('reglages', 'readonly', (s) => s.get('r'));
  return { ...structuredClone(REGLAGES_DEFAUT), ...(r || {}) };
}

export const ecrireReglages = (r) => requete('reglages', 'readwrite', (s) => s.put(r, 'r'));
