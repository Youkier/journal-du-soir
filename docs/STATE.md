# MIG — Journal du soir        MAJ : 2026-12-20
<!-- Dépôt public : aucun nom, aucune donnée de santé, aucune adresse Notion, aucune clé. 45 lignes max. -->

**Objectif** : page web (PWA) pour noter chaque soir les maux de tête et leur contexte, en quelques gestes sur Android. Les saisies alimentent un Google Sheet privé, puis un rapport pour le neurologue. Gratuit.

**Phase** : application complète en service (MIG-D13). Essai réel à partir du 2026-12-20.

## ✅ Acquis
- Page complète `site/` : soirée, crise, Mes jours (remplir, corriger, supprimer), réglages, import CSV, hors ligne
- Rapport pour le neurologue sur une période au choix
- Relais `apps-script/Code.gs` installé et à jour (écriture, suppression), connexion testée sur le Pixel 9
- 38 tests `node --test` ; parcours vérifiés en navigateur ; publication GitHub Actions après tests

## 🚧 En cours
- Remise du téléphone configuré à l'utilisatrice (Pixel 10)

## ➡️ 3 prochaines actions
1. Nettoyer le tableau (lignes de test) et retirer la clé du Pixel 9
2. Installer et régler la page sur le Pixel 10 : connexion, médicaments, fond, règles, micro
3. Une semaine d'essai réel : vérifier que les lignes arrivent, noter les gênes, puis corrections

## 🙋 Ce qui attend le porteur du projet
- Étapes 1 et 2 ci-dessus
- Remonter les retours de la première semaine

## ⚖️ Décisions actives
- MIG-D01 — Page GitHub Pages + Google Sheet via Apps Script, tout gratuit
- MIG-D03 — Aucune donnée personnelle dans le dépôt : clé, adresse du relais et médicaments réglés sur le téléphone
- MIG-D04 — Jour de la semaine déduit de la date ; jour du cycle compté depuis les débuts de règles
- MIG-D05 — Saisie tactile, dictée réservée à la remarque, pas d'IA dans la page
- MIG-D06 — Une ligne par jour, modifiable ; le téléphone est la source, le tableau la copie
- MIG-D07 — Rapport : chiffres calculés par la page, « À vérifier » préparé à part, sans diagnostic
- MIG-D08 — Routine du soir = parcours principal ; crise = raccourci facultatif
- MIG-D09 — Données pour le neurologue (autre mal de tête, gêne, signes avant, fond) ; sommeil et stress 1 à 5
- MIG-D10 — Dose habituelle fixée dans les réglages ; un geste = une prise
- MIG-D11 — Tableau et script dans le compte du porteur du projet
- MIG-D12 — Essais sur un Pixel 9, puis vérification sur le Pixel 10
- MIG-D13 — Urgence : étapes 0 à 4 construites d'un coup, validation par l'usage réel
- MIG-D14 — Rapport sur une période au choix (1, 3, 6, 12 mois ou dates libres)
- MIG-D15 — Suppression d'un jour (relais compris) ; nouvelle adresse de relais = tout renvoyer

## ❓ Questions ouvertes
- Dictée par le bouton de la page : à confirmer une fois le micro autorisé sur le Pixel 10
- Heure de l'alarme du soir ; date du prochain rendez-vous et attentes du neurologue
