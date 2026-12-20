# MIG — Journal du soir        MAJ : 2026-12-20
<!-- Dépôt public : aucun nom, aucune donnée de santé, aucune adresse Notion, aucune clé. 45 lignes max. -->

**Objectif** : page web (PWA) pour noter chaque soir les maux de tête et leur contexte, en quelques gestes sur Android. Les saisies alimentent un Google Sheet privé, puis un rapport mensuel pour la consultation. Gratuit.

**Phase** : toutes les étapes construites le même jour (MIG-D13). Mise en service réelle dès ce soir, en essai.

## ✅ Acquis
- Cahier des charges `docs/brief.md`, écrans validés `docs/maquette/`
- Page complète dans `site/` : accueil, écrans 2 à 4, remarque dictée, fin, crise, Mes jours, réglages, rapport du mois, import CSV, hors ligne
- Relais `apps-script/Code.gs` (clé, validation, une ligne par jour, écriture seule), installé dans le compte du porteur du projet
- 38 tests `node --test` (dates, cycle, rapport, CSV, relais) ; parcours vérifiés en navigateur ; publication GitHub Actions après tests
- Connexion au tableau testée avec succès sur le Pixel 9 ; dictée : micro à autoriser dans Chrome (clavier en secours)
- Suppression d'un jour (MIG-D15) et rapport sur une période (MIG-D14)

## 🚧 En cours
- Premier essai réel sur le Pixel 9, puis sur le Pixel 10

## ➡️ 3 prochaines actions
1. Sur le téléphone : régler la connexion, « Tester », noter la soirée ; vérifier la ligne dans le tableau
2. Contrôler les 4 points de l'étape 0 : dictée, envoi, sélecteur d'heure, mode avion (page installée)
3. Une semaine d'essai réel, puis corrections

## 🙋 Ce qui attend le porteur du projet
- Mettre à jour le script (Déployer → Gérer les déploiements → Nouvelle version) pour les suppressions
- Sur son Pixel 10 : adresse `/exec` et clé, « Tester »
- Ajouter les médicaments et le traitement de fond dans les réglages
- Installer la page (Chrome → Ajouter à l'écran d'accueil)

## ⚖️ Décisions actives
- MIG-D01 — Page GitHub Pages + Google Sheet via Apps Script, tout gratuit
- MIG-D03 — Aucune donnée personnelle dans le dépôt : clé, adresse du relais et médicaments réglés sur le téléphone ; relais en écriture seule
- MIG-D04 — Jour de la semaine déduit de la date ; jour du cycle compté depuis les débuts de règles
- MIG-D05 — Saisie tactile, dictée réservée à la remarque, pas d'IA dans la page
- MIG-D06 — Une ligne par jour, modifiable ; copie gardée sur le téléphone
- MIG-D07 — Rapport : chiffres calculés par la page, « À vérifier » préparé à part, sans diagnostic
- MIG-D08 — Routine du soir = parcours principal ; crise = raccourci facultatif
- MIG-D09 — Données pour le neurologue (autre mal de tête, gêne, signes avant, fond) ; sommeil et stress 1 à 5
- MIG-D10 — Dose habituelle fixée dans les réglages ; un geste = une prise
- MIG-D11 — Tableau et script dans le compte du porteur du projet ; MIG-D12 — essais Pixel 9 puis Pixel 10
- MIG-D13 — Urgence : étapes 0 à 4 construites d'un coup, validation par l'usage réel
- MIG-D14 — Rapport sur une période au choix ; MIG-D15 — suppression d'un jour, nouvelle adresse de relais = tout renvoyer

## ❓ Questions ouvertes
- Dictée par le bouton de la page : à confirmer une fois le micro autorisé
