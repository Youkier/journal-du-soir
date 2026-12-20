# Journal du soir : cahier des charges

Version du 2026-12-20, après validation des écrans. Ce document fait foi sur le périmètre. L'état d'avancement est dans `docs/STATE.md`.

## 1. Objectif

Une page web installable sur Android (PWA) pour noter chaque soir les maux de tête, leur contexte et les médicaments pris. Les données servent à préparer une consultation de neurologie.

- Une seule utilisatrice, non technicienne, parfois fatiguée par une crise.
- Téléphone de référence : Pixel 10, Chrome. Prévoir 360 à 430 px de large.
- Interface en français, tutoiement.
- **La routine du soir est le parcours principal.** La saisie pendant une crise est un raccourci facultatif.
- Entièrement gratuit. Aucun appel à une IA depuis la page.

## 2. Architecture

| Brique | Rôle |
| --- | --- |
| `site/` sur GitHub Pages (via GitHub Actions) | La page. HTML, CSS, JavaScript sans framework, modules ES |
| Stockage du téléphone (IndexedDB) | Copie de tous les jours notés, file d'attente d'envoi, réglages |
| `apps-script/Code.gs` (Google Apps Script) | Relais : vérifie la clé, écrit dans le tableau |
| Google Sheet, dans le compte du porteur du projet | Sauvegarde et source pour l'analyse |

Le relais **écrit et ne lit jamais** : aucune réponse ne contient de donnée du tableau. Il peut aussi supprimer la ligne d'un jour effacé sur le téléphone (MIG-D15). Le téléphone est la source ; le tableau en est la copie. Si l'adresse du relais change, tous les jours sont renvoyés.

## 3. Écrans

Référence visuelle : `docs/maquette/ecrans.html` (tous les écrans), captures dans `docs/maquette/captures/`, logique et styles dans `docs/maquette/sources/`. Reprendre l'apparence et les textes. Les sources sont dans un format de maquette (`x-dc`, `sc-for`, `{{…}}`) : s'en inspirer, ne pas les copier. Les heures et dates des captures sont au format anglais à cause du navigateur utilisé. En cas d'écart, ce brief l'emporte.

### Parcours du soir

- **Non** : Accueil → Ta journée → Fin
- **Autre mal de tête** : Accueil → écran 2 → Ta journée → Fin
- **Migraine** : Accueil → écran 2 → Les détails → Ta journée → Fin

### 1. Accueil (`F1Accueil`)

Jour, date, jour du cycle (information seule, masquée si inconnue). Question « As-tu eu mal à la tête aujourd'hui ? » : Non, Oui une migraine, Oui un autre mal de tête. Lien discret « En pleine crise ? Noter juste l'heure ». Accès à « Mes jours » avec le nombre de jours oubliés, et aux réglages. **Ni règles ni traitement de fond ici** : ils sont dans « Ta journée ».

Si le jour est déjà noté, l'accueil l'affiche et propose de le compléter ou de le corriger.

### 2. Ta migraine (`F2Essentiel`)

Intensité au plus fort (1 à 10). Médicaments pris contre la douleur : Aucun, ou un ou plusieurs boutons à leur nom. Pour chaque prise : dose habituelle affichée, heure, et « + » pour une autre prise du même médicament. « Soulagée après 2 heures ? » seulement s'il y a une prise. « Ta journée a été » : normale, ralentie, à l'arrêt.

« Continuer » ou « C'est tout pour ce soir » (enregistre et ferme). Pour un autre mal de tête : même écran, titre « Ton mal de tête », puis directement « Ta journée ».

### 3. Les détails (`F3Details`), migraine seulement

Début (heure précise ou moment), durée, signes **avant** la douleur (vue perturbée, fourmillements, mal à parler, aucun), type et côté de la douleur, signes en même temps (nausées, lumière, bruit).

« Comme d'habitude » recopie les signes avant, le type, le côté et les signes associés de la dernière migraine détaillée. Jamais le début ni la durée. Masqué s'il n'y a pas de migraine précédente. Tout reste modifiable.

### 4. Ta journée (`F4Journee`, `F4bJournee`)

Sommeil (1 = très mauvais, 5 = très bon), stress (1 = calme, 5 = très stressée), traitement de fond (pris, pas pris), règles arrivées aujourd'hui, remarque. **Les jours sans mal de tête, demander aussi les médicaments pris**, avec l'heure. Les jours de douleur, ne pas reposer la question.

La ligne du traitement de fond n'apparaît que s'il est renseigné et actif dans les réglages.

### 5. Mes jours (`F5Jours`)

Calendrier du mois : migraine, autre mal de tête, pas de douleur, jour oublié, aujourd'hui, jours futurs. Toucher un jour passé pour le remplir ou le corriger, ou le **supprimer** s'il a été saisi par erreur (avec confirmation ; la ligne est aussi retirée du tableau, MIG-D15). Accès au rapport.

### 6. Réglages (`F6Reglages`)

- **Médicaments contre la douleur** : nom et dosage, quantité prise en une fois, type (triptan, paracétamol ou aspirine, anti-inflammatoire, autre ou je ne sais pas).
- **Traitement de fond** : nom et dosage, quantité en une fois, « Demander chaque jour » oui ou non. Changer le nom ou la dose crée une nouvelle période, sans modifier les jours passés.
- **Cycle** : date des dernières règles, corrigeable.
- **Connexion au tableau** : adresse du relais et clé, à coller une fois, avec un bouton « Tester ».

### 7. Rapport du mois (`F7Rapport`)

Voir le point 7.

### Petits écrans

Remarque dictée ou tapée (`FRemarque`), raccourci de crise (`FCrise`, `FNotee`) et fin (`FFini`).

### Règles de la dose

**Un geste = une prise à la dose habituelle.** Aucune question de dose le soir. Deux comprimés au même moment : deux prises à la même heure. Un autre dosage du même médicament : un deuxième médicament dans les réglages. La dose est copiée dans la ligne du jour au moment de la saisie : la modifier plus tard ne change pas le passé.

### Comportements à respecter

- Chaque réponse s'enregistre aussitôt sur le téléphone. Quitter en route ne perd rien.
- « Non » est enregistré dès le premier geste, avant « Ta journée ».
- Remplacer une migraine par « Non » demande confirmation.
- Ce qui a été noté pendant la crise est déjà rempli le soir.
- Le jour concerné est toujours affiché, très visible s'il s'agit d'un jour passé.
- Entre minuit et 4 h, l'accueil propose la veille, avec un moyen simple de choisir aujourd'hui.
- Une information non donnée reste **vide**. « Aucun » et « Pas pris » sont des réponses ; l'absence de réponse n'en est pas une.
- Toucher à nouveau un choix le retire.
- Heures : `<input type="time">`, pour le sélecteur d'Android. Un moment (nuit, matin, après-midi, soir) ne devient jamais une heure inventée. Saisir une heure met à jour le moment.
- Jour oublié : jour passé sans saisie, depuis la première utilisation. Aujourd'hui n'est jamais « oublié ».

### Confort

Fond sombre, pas de blanc pur (sauf le rapport), aucun son, aucune vibration, aucune animation ni flash. Zones tactiles d'au moins 48 px. Contraste du texte d'au moins 4,5:1. L'information ne passe jamais par la couleur seule. Compatible avec le texte agrandi d'Android : les écrans défilent alors sans rien couper.

Couleurs : fond `#151A18`, surfaces `#1E2522` et `#28312D`, texte `#DDE3DC`, texte discret `#A3AFA7`, action `#A8C9B0` (texte `#14201A`), migraine `#E0B08A` (texte `#2A1B10`), autre mal de tête `#5C4331`, cycle `#C3ABCF`. Police Atkinson Hyperlegible, déjà dans `site/fonts/` : ne pas appeler Google Fonts.

## 4. Données

**Une ligne par jour. La date est la clé.** Corriger un jour remplace sa ligne, sans en créer une deuxième.

Onglet `Jours`, colonnes dans cet ordre :

| Colonne | Contenu |
| --- | --- |
| `date` | `AAAA-MM-JJ`, heure de Paris |
| `jour_semaine` | lundi à dimanche, calculé |
| `jour_cycle` | nombre, calculé, vide si inconnu |
| `debut_regles` | oui ou vide |
| `mal_de_tete` | non, migraine, autre |
| `intensite` | 1 à 10, au plus fort |
| `medicament_pris` | oui, non, ou vide |
| `prises` | `Nom, dose (type) HH:MM`, séparées par ` ; ` |
| `soulagement_2h` | oui, un peu, non |
| `gene` | normale, ralentie, à l'arrêt |
| `debut` | `HH:MM`, ou vide |
| `moment` | nuit, matin, après-midi, soir |
| `duree` | moins de 4 h, 4 à 12 h, plus de 12 h |
| `signes_avant`, `douleur`, `cote`, `signes_associes` | choix, séparés par ` ; ` |
| `sommeil`, `stress` | 1 à 5 |
| `fond` | pris, pas pris, ou vide |
| `fond_nom` | nom et dose du traitement ce jour-là |
| `remarque` | texte, jamais reformulé |
| `cree_le`, `modifie_le` | horodatages |

- Moments : nuit de 0 h à 6 h, matin de 6 h à 12 h, après-midi de 12 h à 18 h, soir de 18 h à 24 h.
- Cycle : garder **toutes** les dates de début de règles. Le jour du cycle se compte depuis le dernier début connu à cette date (premier jour = 1). Vide s'il n'y en a pas, ou au-delà de 60 jours (constante).
- Corriger une date de règles recalcule les jours concernés et les renvoie au tableau.
- Supprimer un médicament des réglages ne modifie pas les jours déjà notés.

## 5. Fiabilité

- Écrire d'abord sur le téléphone, puis envoyer.
- File d'attente : un jour reste « en attente » jusqu'à la confirmation du relais. Renvoi au retour du réseau, à l'ouverture de la page et après chaque saisie.
- Envoyer deux fois le même jour donne une seule ligne. En cas d'envois croisés, la version au `modifie_le` le plus récent gagne.
- La copie locale est **conservée** après l'envoi : elle alimente le calendrier et le rapport.
- Demander `navigator.storage.persist()`.
- Afficher sobrement « Enregistré » ou « En attente de réseau », et un message clair si la clé est refusée.
- Nouveau téléphone : réimporter un CSV exporté du tableau, depuis les réglages. Le relais ne lit pas, donc c'est le seul chemin de restauration.
- La page s'ouvre et enregistre hors ligne (service worker). La dictée, elle, demande du réseau.

## 6. Sécurité et vie privée

- **Le dépôt est public.** Ni nom, ni donnée de santé réelle, ni clé, ni adresse du relais ou du tableau, ni vrai médicament de l'utilisatrice. Tests et exemples : « Médicament A », « Médicament B ».
- Clé secrète aléatoire d'au moins 32 caractères, collée une fois dans les réglages du téléphone, envoyée dans le corps de la requête, jamais dans une URL ni un journal. Côté relais : Script Properties, avec l'identifiant du tableau.
- Relais : vérifier la clé avant tout, valider chaque champ (type, bornes, longueur), refuser le reste, neutraliser les textes qui commencent par `=`, `+`, `-` ou `@`, protéger l'écriture avec `LockService`, enregistrer les dates et heures en texte.
- Page : Content-Security-Policy stricte (seules les adresses Google du relais en connexion), aucun script tiers, aucune mesure d'audience, `noindex`. Afficher les textes saisis avec `textContent`.
- Nom affiché et icône neutres : « Journal du soir ».
- Aucun conseil médical, aucune alerte de seuil, aucun diagnostic.

## 7. Rapport pour le neurologue

Sur une **période au choix** (MIG-D14) : mois dernier, 3, 6 ou 12 mois, ou dates libres « du … au … ». Calculé **par la page**, à partir de la copie locale. Aucune IA. Une page A4 claire, conforme à la maquette, à imprimer ou enregistrer en PDF depuis Android.

- **En-tête** : période, jours notés sur le total de la période (le futur ne compte pas).
- **Chiffres** : jours de migraine, jours d'autre mal de tête, jours avec médicament contre la douleur (y compris sans douleur), intensité moyenne des migraines, jours à l'arrêt.
- **Calendrier** : un bloc par mois, jours hors période grisés ; intensité, prise, jour du cycle. Les jours non notés se distinguent des jours sans douleur.
- **Trois graphiques, tous en nombre de jours de migraine** : par mois (au moins 3 mois), par jour de la semaine, par moment du cycle (J1 à J7, J8 à J14, J15 à J21, J22 et plus). Un mois sans données ou incomplet est signalé, jamais affiché comme zéro.
- **Contre la douleur** : par médicament, nombre de jours et de prises ; soulagement à 2 h.
- **Traitement de fond** : jours pris, pas pris, non notés ; première et dernière prise notées. « Non noté » n'est jamais compté comme « pas pris ».
- **Jours de migraine** : journées normales, ralenties, à l'arrêt.
- **À vérifier avec le neurologue** : texte modifiable, vide par défaut. Préparé à part avec Claude, à partir du tableau et des remarques, puis collé ici.

Phrases automatiques **factuelles** seulement, avec les nombres (« 4 des 8 migraines sont des samedis »). Jamais « cause », « déclencheur » ni « à cause de ». Chaque chiffre vient d'une fonction pure, couverte par un test. Si le contenu est long, une deuxième page plutôt qu'un texte plus petit.

## 8. Étapes de construction

Une étape à la fois. À la fin de chacune : tests au vert, démonstration, **arrêt pour validation**, puis `/journal`.

**Étape 0 : test technique, avant tout développement.** Une page minimale et un relais minimal, essayés sur un Pixel 9 (téléphone du porteur du projet, même marque et taille voisine), dans Chrome puis une fois la page installée, puis vérifiés sur le Pixel 10 :

1. dicter une phrase en français avec `SpeechRecognition` (`fr-FR`) ;
2. envoyer une ligne fictive au relais en POST `text/plain`, et **lire la réponse** ;
3. ouvrir le sélecteur d'heure d'Android ;
4. rouvrir la page en mode avion.

Des développeurs signalent des blocages CORS entre Chrome mobile et Apps Script. Si l'envoi échoue : essayer un relais par Cloudflare Worker, puis en parler avant d'aller plus loin. Si seule la dictée échoue : continuer, le micro du clavier suffit.

Cette étape demande des actions au porteur du projet (créer le tableau, déployer le script, coller la clé). Les guider pas à pas, une par une, dans `docs/installation-relais.md`.

**Étape 1 : saisie locale.** Accueil, écrans 2 à 4, remarque, réglages, raccourci de crise. Tout sur le téléphone, sans envoi.

**Étape 2 : envoi au tableau.** Relais complet, file d'attente, remplacement de la ligne du jour, états affichés. Mise en service réelle et une semaine d'essai.

**Étape 3 : Mes jours.** Calendrier, jours oubliés, correction d'un jour passé, import CSV.

**Étape 4 : rapport du mois.**

## 9. Critères d'acceptation

1. Jour sans mal de tête : enregistré en 1 geste, puis sommeil, stress, médicaments et traitement de fond notés sur un seul écran.
2. Migraine : intensité, un médicament avec son heure, soulagement et gêne notés sur un seul écran.
3. « C'est tout pour ce soir » enregistre et ferme, sans passer par les écrans suivants.
4. Un autre mal de tête n'affiche pas « Les détails » et n'est pas compté comme une migraine.
5. Une saisie faite en mode avion se retrouve dans le tableau au retour du réseau.
6. Le même jour envoyé deux fois donne une seule ligne. Corrigé, il donne une seule ligne à jour.
7. Mauvaise clé : rien n'est écrit, un message clair s'affiche, la saisie reste en attente.
8. Fermer la page en cours de route ne perd rien.
9. Un jour oublié il y a 3 jours se remplit depuis « Mes jours », avec le bon jour de la semaine et le bon jour du cycle.
10. Deux prises du même médicament apparaissent avec leurs deux heures : 1 jour, 2 prises dans le rapport.
11. Un médicament pris un jour sans douleur compte dans les jours avec médicament.
12. Changer la dose dans les réglages ne modifie aucun jour passé.
13. Une question sans réponse laisse la case vide dans le tableau.
14. Changement d'heure, 29 février, passage d'année et minuit : couverts par des tests.
15. Une remarque qui commence par `=` s'affiche comme du texte dans le tableau.
16. Aucun secret ni donnée réelle dans les fichiers et l'historique Git.

## 10. Hors périmètre

Comptes utilisateurs, notifications (une alarme quotidienne du téléphone suffit), dictée d'une traite interprétée par une IA, analyse automatique des causes, questionnaires médicaux, publication sur le Play Store.
