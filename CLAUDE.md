# Journal du soir

Page web (PWA) de suivi quotidien des migraines, en français, pour une seule utilisatrice sur Android (Pixel 10, Chrome).

## Où trouver quoi
- `docs/brief.md` : cahier des charges, données, étapes, critères d'acceptation. Il fait foi sur le périmètre.
- `docs/STATE.md` : où en est le projet et décisions actives.
- `docs/maquette/ecrans.html` et `captures/` : apparence et textes validés.
- `site/` : la page publiée. `apps-script/` : le relais vers le Google Sheet.

## Règles du projet
- **Dépôt public** : aucun nom, aucune donnée de santé réelle, aucune clé, aucune adresse de relais ou de tableau. Tests et exemples avec « Médicament A » et « Médicament B ».
- **Une étape à la fois** (point 8 du brief). S'arrêter à la fin de chaque étape et attendre la validation du porteur du projet.
- Simplicité d'abord : la routine du soir doit rester courte, même après une crise. Ne pas ajouter de champ, d'écran ou d'animation sans le demander.
- Ne jamais perdre une saisie : le téléphone d'abord, l'envoi ensuite.
- Ne jamais deviner : une information non donnée reste vide.
- Ni IA, ni service payant, ni script tiers dans la page. Aucun conseil médical.
- Calculs (dates, cycle, jours oubliés, rapport) dans des fonctions pures, testées avec `node --test`.
- Expliquer au porteur du projet ses actions manuelles (Google Sheet, Apps Script, GitHub) une par une, avec la raison de chacune.

## Suivi du projet
- **ID projet : MIG**. Décisions numérotées MIG-Dnn. Prochain numéro libre : MIG-D14. Journal des décisions : `docs/decisions.md`.
- **ÉTAT courant : `docs/STATE.md`** (45 lignes au plus). C'est la première source à croire.
- Adresses Notion (page projet, bases 📓 Journal et 📦 Livrables) : dans le fichier personnel `~/.claude/CLAUDE.md`, hors dépôt. **Ne jamais écrire d'adresse Notion dans ce dépôt (il est public).**
- Début de séance : `/reprise`. Fin de séance : `/journal`, toujours, même pour une séance courte.
- Si /reprise signale des commits non journalisés, proposer /journal avant d'attaquer autre chose.
