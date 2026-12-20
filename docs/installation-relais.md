# Installer le relais (Google Sheet + Apps Script)

À faire une seule fois, sur ordinateur, dans le compte Google du porteur du projet (MIG-D11).
Rien de ce que tu crées ici ne doit être écrit dans ce dépôt : ni l'adresse du tableau, ni celle du relais, ni la clé.

## 1. Le tableau

Crée un Google Sheet vide, nommé par exemple « Journal du soir ». Laisse le partage sur « Limité ».
**Pourquoi** : seul ton compte peut l'ouvrir. Le relais y écrit en ton nom, personne d'autre n'y accède.

L'onglet `Jours` et ses titres de colonnes sont créés automatiquement au premier envoi.

## 2. Coller le script

Dans le tableau : **Extensions → Apps Script**. Efface le contenu de `Code.gs`, colle tout le fichier `apps-script/Code.gs` de ce dépôt, puis clique sur l'icône disquette (Enregistrer).
**Pourquoi** : le script est attaché au tableau, il sait donc où écrire sans qu'on lui donne d'adresse.

## 3. Créer la clé, sur ton ordinateur

Dans un terminal (PowerShell), tape :

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Tu obtiens une suite de 43 caractères. Garde-la ouverte quelques minutes (ne la colle ni dans un chat, ni dans un fichier du dépôt).
**Pourquoi** : c'est le mot de passe entre le téléphone et le relais. Sans elle, personne ne peut écrire dans ton tableau, même avec l'adresse du relais.

## 4. Ranger la clé dans le script

Dans Apps Script : **roue dentée « Paramètres du projet »** (à gauche) → tout en bas, **Propriétés du script → Ajouter une propriété du script**.
- Propriété : `CLE`
- Valeur : la clé de l'étape 3

Enregistre.
**Pourquoi** : la clé reste dans ton compte Google, jamais dans le code public.

## 5. Déployer

En haut à droite : **Déployer → Nouveau déploiement**. Roue dentée à côté de « Sélectionner le type » → **Application Web**.
- Description : `relais`
- Exécuter en tant que : **Moi**
- Qui a accès : **Tout le monde**

Clique **Déployer**, puis **Autoriser l'accès**, choisis ton compte. Google affiche « Google n'a pas validé cette application » : clique **Paramètres avancés → Accéder à … (non sécurisé)**, puis **Autoriser**.
**Pourquoi** : « Tout le monde » permet au téléphone d'envoyer sans se connecter à Google ; c'est la clé qui protège. L'avertissement est normal : c'est ton propre script, pas une application publiée.

Copie l'**URL de l'application Web** (elle se termine par `/exec`).

## 6. Sur le téléphone

Ouvre la page dans Chrome → **Réglages → Connexion au tableau** : colle l'adresse `/exec` et la clé, puis touche **Tester**. « Connexion réussie » doit s'afficher.
**Pourquoi** : l'adresse et la clé ne sont gardées que sur le téléphone.

Ensuite tu peux effacer la clé de ton terminal. Si tu la perds, recommence aux étapes 3 et 4, puis recolle-la sur le téléphone.

## Si un jour le script change

**Déployer → Gérer les déploiements → crayon → Version : Nouvelle version → Déployer.**
**Pourquoi** : l'adresse `/exec` reste la même, inutile de la recoller sur le téléphone.
