---
name: veille-animations
description: Avant chaque nouvelle vidéo du studio, rechercher les vidéos IA / productivité les plus vues sur le sujet, relever leurs procédés d'animation et les appliquer au gabarit tuto-ia via le bloc animations de tuto.json.
---

# Veille des animations avant une vidéo

À lancer avant de remplir le `tuto.json` d'une nouvelle vidéo (copie de `videos/_gabarit-tuto-ia`).
La procédure complète et la grille sont dans `docs/veille-animations/README.md` : lis-la d'abord,
avec la dernière veille datée du même dossier.

## Déroulé

1. Lis `docs/veille-animations/README.md` (registre, comptes suivis) et la veille la plus récente.
2. Recherche web, en français ET en anglais, les vidéos courtes les plus vues sur le sujet de la
   vidéo (moins de 90 jours). Si le navigateur intégré de l'application Claude est disponible,
   ouvre les profils des comptes suivis (onglet « Populaires ») pour lire les vues et regarder les
   vidéos ; sinon, travaille à partir des résultats de recherche et dis-le.
3. Retiens les 5 vidéos les plus vues et remplis la grille (vues, durée, accroche, changements
   visuels sur 10 s, sous-titres, zooms, curseur, transitions, bruitages, CTA). Chiffres exacts,
   avec le lien de chaque vidéo. N'invente aucun chiffre : « non visible » si absent.
4. Croise avec `videos/_gabarit-tuto-ia/scripts/animations.mjs` (constante `PROCEDES`) :
   - procédé vu dans 2 vidéos ou plus et déjà présent → active-le dans `tuto.json` ;
   - procédé vu 2 fois ou plus et absent → implémente-le dans `animations.mjs` en suivant les règles
     du fichier (fromTo explicites, pas de hasard, pas de répétition infinie, transformations et
     opacité seulement), branche-le dans `generer.mjs`, documente-le dans le README du gabarit ;
   - vu une seule fois → section « À tester » de la veille.
5. Écris le bloc `animations` de la vidéo. Change au moins 2 réglages par rapport à la vidéo
   précédente (risque « contenu répétitif »).
6. Enregistre la veille dans `docs/veille-animations/AAAA-MM-JJ-veille.md` (format de
   `2026-12-11-veille.md`) et ajoute une ligne au registre.
7. `npm run generer`, `npm run check` (doit passer), `npm run render`, puis extrais 6 à 8 images
   avec ffmpeg et regarde-les avant de livrer.

## Interdits

- Copier ou télécharger dans le dépôt le script, les images, la musique ou la vidéo d'un créateur.
- Imiter l'avatar, le visage ou la voix d'une personne réelle autre que l'utilisateur.
- Des données réelles à l'écran : uniquement des exemples fictifs.
- Le tiret cadratin dans les textes livrés (règle du projet).
