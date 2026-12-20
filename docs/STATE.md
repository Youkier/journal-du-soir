# MIG — Journal du soir        MAJ : 2026-12-20
<!-- Dépôt public : aucun nom, aucune donnée de santé, aucune adresse Notion, aucune clé. 45 lignes max. -->

**Objectif** : page web (PWA) pour noter chaque soir les maux de tête et leur contexte, en quelques gestes sur Android. Les saisies alimentent un Google Sheet privé, puis un rapport mensuel pour la consultation. Gratuit.

**Phase** : tous les écrans validés, prêt à construire. Téléphone de référence : Pixel 10.

## ✅ Acquis
- Cahier des charges complet : `docs/brief.md`
- Écrans validés un par un : 7 écrans principaux, 4 petits écrans et un exemple de rapport fictif, dans `docs/maquette/`

## 🚧 En cours
- Étape 0 à démarrer

## ➡️ 3 prochaines actions
1. Étape 0 : dictée, envoi d'une ligne fictive, sélecteur d'heure et mode avion, testés sur un Pixel 9, puis vérifiés sur le Pixel 10
2. Étape 1 : saisie locale (accueil, écrans 2 à 4, remarque, réglages, raccourci de crise)
3. Étape 2 : envoi au tableau, puis une semaine d'essai réel

## 🙋 Ce qui attend le porteur du projet
- Créer le Google Sheet (accès « Limité ») et déployer le script, guidé pendant l'étape 0
- Essayer l'étape 0 sur le téléphone et valider

## ⏭️ Ensuite
- Étape 3 : Mes jours (calendrier, jours oubliés, correction) ; étape 4 : rapport du mois

## ⚖️ Décisions actives
- MIG-D01 — Page GitHub Pages + Google Sheet via Apps Script, tout gratuit
- MIG-D03 — Aucune donnée personnelle dans le dépôt : clé, adresse du relais et médicaments réglés sur le téléphone ; relais en écriture seule
- MIG-D04 — Jour de la semaine déduit de la date ; jour du cycle compté depuis les débuts de règles
- MIG-D05 — Saisie tactile, dictée réservée à la remarque, pas d'IA dans la page (remplace MIG-D02)
- MIG-D06 — Une ligne par jour, modifiable ; copie gardée sur le téléphone pour le calendrier et les jours oubliés
- MIG-D07 — Rapport mensuel : chiffres calculés par la page, partie « À vérifier » préparée à part avec Claude, sans diagnostic
- MIG-D08 — La routine du soir est le parcours principal ; la saisie en crise est un raccourci facultatif
- MIG-D09 — Données ajoutées pour le neurologue : autre mal de tête, gêne, signes avant la douleur, traitement de fond jour par jour ; fatigue retirée ; sommeil et stress de 1 à 5
- MIG-D10 — Dose habituelle fixée dans les réglages ; un geste = une prise
- MIG-D11 — Google Sheet et Apps Script dans le compte du porteur du projet
- MIG-D12 — Étape 0 testée sur un Pixel 9, puis vérifiée sur le Pixel 10

## ❓ Questions ouvertes
- Envoi vers Apps Script depuis Chrome mobile : possible directement, ou relais Cloudflare nécessaire ? (étape 0)
