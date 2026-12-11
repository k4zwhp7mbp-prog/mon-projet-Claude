# Veille des animations avant chaque vidéo

À faire avant chaque nouvelle vidéo (20 minutes). Le skill `.claude/skills/veille-animations`
fait faire cette procédure à Claude ; elle se suit aussi à la main.

Règle de base : on reprend la **structure, le rythme et le type d'effet**. On ne télécharge pas,
ne copie pas et ne réutilise jamais le script, les images, la musique ou la vidéo d'un autre créateur.

## Étapes

1. **Lire le registre** ci-dessous : procédés déjà utilisés et leurs résultats.
2. **Trouver 5 vidéos de référence** sur le sujet de la vidéo à produire (ex. « résumer un PDF avec
   l'IA »), publiées il y a moins de 90 jours :
   - recherche web en français et en anglais : `<sujet> tiktok`, `<outil> tutorial shorts`, `<sujet> astuce IA` ;
   - sur les profils des comptes suivis (tableau plus bas), onglet « Populaires » de TikTok,
     tri « Populaires » des Shorts YouTube, Reels Instagram ;
   - garder les 5 vidéos qui ont le plus de vues, et noter leurs vues.
3. **Remplir la grille** (une ligne par vidéo) :

   | Vidéo (lien) | Vues | Durée | Accroche 3 s (résultat / douleur / question) | Changements visuels dans les 10 premières s | Sous-titres (style, position) | Zooms | Curseur / clic | Transitions | Bruitages | Appel à l'action |
   | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

4. **Croiser avec la bibliothèque** `videos/_gabarit-tuto-ia/scripts/animations.mjs` :
   - procédé présent dans au moins 2 des 5 vidéos et déjà dans la bibliothèque → l'activer dans `tuto.json` ;
   - procédé présent dans au moins 2 des 5 vidéos et absent → l'ajouter à `animations.mjs`
     (seek-safe, sans hasard), aux couleurs de la marque, puis le documenter dans le README du gabarit ;
   - procédé vu une seule fois → le noter dans « À tester » de la veille.
5. **Écrire le bloc `animations`** de la nouvelle vidéo et changer au moins 2 réglages par rapport à
   la vidéo précédente (transition, style de sous-titres, emoji, frappe...) : des vidéos identiques à
   la chaîne risquent le classement « contenu répétitif ».
6. **Consigner** la veille dans `docs/veille-animations/AAAA-MM-JJ-veille.md` et ajouter une ligne au registre.
7. **Après publication (J+7)** : reporter vues, rétention moyenne et taux de swipe dans le journal de
   performance, puis noter dans le registre si le procédé est à garder, ajuster ou arrêter.

## Comptes suivis

| Compte | Plateformes | Pourquoi |
| ------ | ----------- | -------- |
| Sabrina Ramonov | TikTok, Instagram, YouTube | Modèle du projet : une idée par vidéo, CTA mot-clé |
| Comptes francophones de tutoriels IA / no-code en capture d'écran (type @lesnocodeurs) | Instagram, TikTok | Format capture + voix off + sous-titres, en français |
| À compléter à chaque veille | | Garder les comptes dont 2 vidéos ou plus dépassent 100 K vues sur 90 jours |

## Registre

| Date | Vidéo | Procédés activés | Résultat J+7 | Décision |
| ---- | ----- | ---------------- | ------------ | -------- |
| 11/12/2026 | Gabarit, exemple fictif | style `viral` complet | Pas publié | Base de départ |
