# Gabarit vidéo « tutoriel IA sans visage »

Gabarit HyperFrames pour produire en série des tutoriels courts IA et productivité, sans visage :
format vertical 9:16 (1080 x 1920), 30 à 60 secondes, voix off, sous-titres animés mot à mot,
captures d'écran avec zooms et clics, musique de fond.

Tu écris un seul fichier, `tuto.json`. Le script `scripts/generer.mjs` fabrique tout le reste :
voix off, calage des sous-titres, zooms, compositions HyperFrames. L'exemple livré
(« Résumer un rapport de 40 pages avec un assistant IA ») est entièrement fictif et rendu dans
[`renders/video.mp4`](renders/video.mp4).

## Structure d'une vidéo

| Scène       | Durée typique | Ce qui s'affiche                                                                 |
| ----------- | ------------- | -------------------------------------------------------------------------------- |
| `accroche`  | 3 s maximum   | Grand titre + compteur avant / après (ex. « ~~2 h~~ → 2 min »)                  |
| `etape` x 3 | 4 à 7 s       | Badge « Étape 1/3 », titre court, capture d'écran qui zoome puis clic animé     |
| `resultat`  | 4 à 7 s       | Badge « Résultat », capture du résultat, tampon de gain (« ✓ 2 h gagnées »)      |
| `cta`       | 4 à 6 s       | « Commente MOT-CLÉ », promesse, bouton « + Abonne-toi », pseudo                 |

En permanence : le pseudo en haut à gauche, une barre de progression orange (le « chrono »),
et les sous-titres. La durée de chaque scène suit automatiquement la durée de sa voix off.

## Démarrage rapide

```bash
# 1. Copier le gabarit pour une nouvelle vidéo
cp -r videos/_gabarit-tuto-ia videos/mon-nouveau-tuto
cd videos/mon-nouveau-tuto
rm -rf renders assets/voix/* assets/captures/*

# 2. Déposer tes captures (PNG ou JPG) dans assets/captures/, puis éditer tuto.json

# 3. Vérifier la prononciation, puis générer
npm run phonemes      # affiche comment la voix va prononcer chaque phrase
npm run generer       # voix off + sous-titres + compositions

# 4. Contrôler et rendre
npm run check         # doit afficher « Check passed »
npm run render        # écrit renders/video.mp4
```

Outils nécessaires : Node 22, FFmpeg, Chrome headless et Kokoro TTS. Dans les sessions Claude Code
du dépôt, `.claude/hooks/session-start.sh` les installe. Vérification : `npx hyperframes doctor`.

Pour prévisualiser et retoucher dans HyperFrames Studio : `npm run dev`.

## Le fichier `tuto.json`

```jsonc
{
  "titre": "Nom interne de la vidéo",
  "marque": {
    "pseudo": "@ton.compte",
    "couleurs": { "fond": "#14123A", "fond_2": "#211E5C", "texte": "#FFF4E2", "accent": "#FF8A1F", "succes": "#3DDC97" }
  },
  "voix": {
    "moteur": "kokoro",        // "kokoro" (local, gratuit) ou "elevenlabs" (voix clonée)
    "id": "ff_siwis",          // voix française Kokoro (locale, gratuite)
    "vitesse": 1.0,            // 1.1 pour un rythme plus nerveux
    "remplacements": { "IA": "I A", "PDF": "P D F", "prompt": "prommpte" },
    "fournie": false,          // true = tu enregistres toi-même assets/voix/01.wav, 02.wav...
    "elevenlabs": {            // utilisé seulement si moteur = "elevenlabs"
      "modele": "eleven_multilingual_v2",
      "stabilite": 0.5, "similarite": 0.8, "style": 0.15, "vitesse": 1.0,
      "remplacements": {}
    }
  },
  "musique": { "fichier": "assets/musique/fond.mp3", "volume": 0.1 },
  "scenes": [ ... ]
}
```

### Champs des scènes

| Champ          | Scènes                       | Rôle                                                                                     |
| -------------- | ---------------------------- | ---------------------------------------------------------------------------------------- |
| `type`         | toutes                       | `accroche`, `etape`, `resultat` ou `cta`                                                 |
| `voix`         | toutes                       | Texte lu par la voix off **et** affiché en sous-titres                                   |
| `prononciation`| toutes (facultatif)          | Texte envoyé à la voix à la place de `voix`, si un mot est mal prononcé                  |
| `ecran`        | toutes                       | Texte affiché en grand. `*mot*` le met en orange. Accroche : liste de lignes             |
| `avant`, `apres` | accroche                   | Compteur barré puis remplacé (ex. `"2 h"` → `"2 min"`)                                   |
| `capture`      | etape, resultat              | Chemin de l'image, ex. `assets/captures/etape-1.png`                                     |
| `zoom`         | etape, resultat              | `{ "x": 0.3, "y": 0.84, "echelle": 1.7 }` : point visé et grossissement final            |
| `zoom.depart`  | etape, resultat (facultatif) | `{ "y": 0.38 }` : la vue démarre ailleurs puis glisse vers le point visé (panoramique)   |
| `clic`         | etape (facultatif)           | `{ "x": 0.2, "y": 0.865, "a": 2.2 }` : point cliqué et seconde du clic dans la scène     |
| `gain`         | resultat                     | Texte du tampon vert, ex. `"2 h gagnées"`                                                |
| `mot_cle`      | cta                          | Mot à commenter, ex. `"RÉSUMÉ"`                                                          |
| `abonnement`   | cta                          | Promesse sous le bouton, ex. `"Un tuto IA par jour"`                                     |

**Coordonnées `x` / `y`** : position dans la capture, de 0 à 1 (0,0 = coin haut gauche,
1,1 = coin bas droit). Pour un bouton situé à 240 px du bord gauche d'une capture de 1080 px de
large : `x = 240 / 1080 = 0.22`. Le générateur prévient si un clic sort du cadre après le zoom.

## Préparer les captures

- Capture du téléphone en portrait (1080 x 1920 idéal) ou de l'ordinateur. La carte affiche
  900 x 720 px : le zoom choisit la zone utile, inutile de recadrer à la main.
- **Uniquement des données fictives** : compte de démonstration, entreprise inventée, aucun nom,
  numéro, courriel ou document réel, rien qui relie la vidéo à ton employeur ou à ton identité.
- Mode sombre ou clair indifférent ; évite les notifications et l'heure réelle si elles trahissent
  quelque chose.
- L'exemple fabrique ses captures à partir d'une maquette HTML fictive :
  `exemple/maquettes/assistant-ia.html` (états `#etape-1`, `#etape-2`, `#etape-3`, `#resultat`).
  Commande utilisée pour chaque état :

  ```bash
  google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=1080,1920 \
    --screenshot=assets/captures/etape-1.png "file://$PWD/exemple/maquettes/assistant-ia.html#etape-1"
  ```

## Voix off

- Par défaut, voix française **Kokoro `ff_siwis`**, générée localement par `hyperframes tts`.
  Les fichiers vont dans `assets/voix/NN.wav` et ne sont régénérés que si le texte, la voix ou la
  vitesse changent (`npm run generer -- --force-voix` pour tout refaire).
- Mot mal prononcé : ajoute-le dans `voix.remplacements` (s'applique à toutes les scènes) ou mets
  un `prononciation` sur la scène. `npm run phonemes` montre la prononciation sans rien générer.
  Exemples testés : `IA` → `I A`, `PDF` → `P D F`, `prompt` → `prommpte`.
- L'accroche doit tenir en 3 s : le générateur avertit au-delà de 3,3 s.
- Ta propre voix : enregistre `assets/voix/01.wav`, `02.wav`... (une par scène, dans l'ordre) et
  mets `"fournie": true`.
- Voix de synthèse : active l'étiquette « contenu généré par IA » quand la plateforme l'exige.

## Voix clonée (ElevenLabs)

La voix off peut être lue par un clone de ta voix (clonage instantané ElevenLabs, plan Starter
minimum pour le clonage et la licence commerciale). Une vidéo de 45 s consomme environ 700 crédits.

1. **Enregistrements** : 1 min 30 à 2 min de parole propre (pièce calme, sans écho, téléphone à
   15-20 cm), dans le ton des vidéos. Range-les dans `prises/` : ce dossier n'est jamais versionné.
2. **Clé API** : copie `.env.exemple` en `.env.local` (ignoré par git) et colle ta clé dans
   `ELEVENLABS_API_KEY`. Dans un environnement cloud, mets-la plutôt en secret d'environnement.
   Ne commite jamais la clé.
3. **Créer le clone** :
   ```bash
   npm run cloner-voix -- prises/prise-1.m4a prises/prise-2.m4a
   ```
   Le script affiche le `voice_id` : ajoute-le dans `.env.local` (`ELEVENLABS_VOICE_ID=...`).
   La voix s'appelle « Voix studio » par défaut (`--nom` pour changer) : n'y mets jamais ton vrai
   nom. `--debruiter` active la suppression du bruit de fond d'ElevenLabs.
   Tu peux aussi créer le clone dans l'interface ElevenLabs (Voices, Add voice, Instant clone) et
   copier son ID.
4. **Utiliser la voix** : dans `tuto.json`, mets `"moteur": "elevenlabs"`, puis
   `npm run generer -- --force-voix`. Le `voice_id` peut aussi aller dans `voix.elevenlabs.voice_id`,
   mais la variable d'environnement garde le gabarit réutilisable.

Réglages (`voix.elevenlabs`) :
- `stabilite` (0-1) : plus haut = voix régulière, plus bas = plus expressive. 0,4 à 0,6 conseillé.
- `similarite` (0-1) : fidélité au timbre d'origine. Trop haut, elle reproduit aussi les défauts
  d'enregistrement.
- `style` (0-1) : exagère l'intonation. Reste sous 0,3.
- `vitesse` (0,7-1,2) : débit.
- `remplacements` : comme pour Kokoro, mais propres à ElevenLabs (les remplacements Kokoro du type
  `prommpte` ne sont pas appliqués). `npm run phonemes` affiche les textes envoyés.

Chaque scène est générée avec le texte des scènes voisines (`previous_text` / `next_text`) pour
garder une intonation continue, et une graine fixe pour des prises reproductibles. Les fichiers
ne sont régénérés que si le texte, la voix ou les réglages changent.

Derrière un proxy HTTP (environnement cloud), lance Node avec `NODE_USE_ENV_PROXY=1`.
Ta voix clonée reste reconnaissable par ceux qui te connaissent : c'est un choix d'anonymat à faire
en connaissance de cause. Signale le contenu généré par IA quand la plateforme l'exige.

## Sous-titres

Un groupe de 1 à 3 mots à la fois, le mot prononcé surligné en orange, entre 1240 et 1420 px de
haut (hors de l'interface TikTok / Reels / Shorts). Le texte vient du champ `voix`, donc
l'orthographe est toujours exacte.

Le calage est estimé : chaque mot reçoit une part de la parole proportionnelle à sa longueur, la
ponctuation ajoute une pause, et les silences de début et de fin sont détectés par FFmpeg. Le modèle
Whisper ne peut pas être téléchargé dans cet environnement (huggingface.co bloqué). Les temps
calculés sont écrits dans `timings.json` pour contrôle.

## Musique

- `npm run musique` synthétise une boucle douce à 96 BPM (`scripts/musique.py`, aucun droit tiers).
  Options : `--duree 45 --bpm 100`.
- Pour une vraie musique, remplace `assets/musique/fond.mp3` par une piste libre de droits pour un
  usage commercial (Pixabay Music, bibliothèque audio YouTube...). Le générateur la boucle, la coupe
  à la bonne durée avec fondu et la mixe à `musique.volume` (0,1 = discrète sous la voix).
- Sur TikTok et Instagram, tu peux aussi exporter sans musique (`"musique": null`) et ajouter un son
  de la bibliothèque de l'application au moment de publier.

## Charte visuelle

- Concept : **le chrono**. La barre orange avance pendant toute la vidéo, et l'accroche barre le
  temps « avant » pour le remplacer par le temps « avec l'IA ».
- Palette : indigo nuit `#14123A` (fond), crème `#FFF4E2` (texte), orange soleil `#FF8A1F`
  (accent unique : mot-clé, mot actif, clic), vert menthe `#3DDC97` (résultat). Contraste vérifié
  WCAG AA par `npm run check`.
- Polices : **Bricolage Grotesque** (titres) et **DM Sans** (texte, sous-titres), Google Fonts,
  licence SIL Open Font License, embarquées en local dans `assets/fonts/` (sous-ensemble latin).
- Bruitages : `assets/sfx/` (whoosh entre les scènes, clic, pop), licence Pixabay, voir
  `assets/sfx/CREDITS.md`.

## Fichiers

| Chemin                         | Rôle                                                        | À modifier ?     |
| ------------------------------ | ----------------------------------------------------------- | ---------------- |
| `tuto.json`                    | Contenu de la vidéo                                         | Oui, à chaque fois |
| `assets/captures/`             | Tes captures d'écran                                        | Oui              |
| `scripts/generer.mjs`          | Le gabarit (mise en page, animations, calage)               | Pour changer le style |
| `scripts/musique.py`           | Musique de secours                                          | Non              |
| `scripts/elevenlabs.mjs`, `scripts/cloner-voix.mjs` | Voix clonée ElevenLabs                 | Non              |
| `.env.local`, `prises/`        | Clé API et enregistrements bruts (jamais versionnés)        | Oui, en local    |
| `index.html`, `compositions/`  | Compositions HyperFrames                                    | Non : générées   |
| `assets/voix/`, `assets/musique/fond-mix.m4a`, `timings.json` | Fichiers produits | Non : générés   |
| `renders/video.mp4`            | Vidéo finale                                                | Non : rendue     |
| `exemple/maquettes/`           | Maquette fictive des captures de l'exemple                  | Facultatif       |

Ne modifie pas `index.html` ni `compositions/` à la main : la génération suivante les écrase.
Pour changer le style de toutes les vidéos, modifie `scripts/generer.mjs` (constantes `L` pour la
mise en page, `CSS_SCENES` pour l'apparence).

## Règles du format

- Une idée par vidéo, 3 étapes maximum, 30 à 60 s (le générateur avertit hors de ces bornes).
- Accroche en 3 s : un résultat chiffré ou une douleur.
- Change d'outil, de cas d'usage et de captures à chaque vidéo : des vidéos identiques à la chaîne
  risquent d'être classées « contenu répétitif » par les plateformes.
- Avant de présenter un outil réel, vérifie qu'il existe toujours, son prix et sa disponibilité.
