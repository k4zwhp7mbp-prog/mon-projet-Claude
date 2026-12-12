# Vidéo 03 - « Bof, bien ou top ? 5 outils IA »

Première publication de la Page Facebook. Script, légende, automatisation et vérifications : [SCRIPT-PUBLICATION.md](SCRIPT-PUBLICATION.md). Captures fabriquées par `maquettes/tiers.html`, vignettes par `vignettes/vignette.html`. Le reste de ce README décrit le gabarit.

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
| `intro`     | 4 à 6 s (facultative) | Présentation de la chaîne juste après l'accroche : logo, nom, promesse, rythme |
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
    "moteur": "elevenlabs",    // défaut : la voix clonée du studio ; "kokoro" = voix locale gratuite
    "id": "ff_siwis",          // voix française Kokoro
    "vitesse": 1.0,            // 1.1 pour un rythme plus nerveux
    "remplacements": { "IA": "I A", "PDF": "P D F", "prompt": "prommpte" },   // Kokoro uniquement
    "elevenlabs": { "voice_id": "", "modele": "eleven_multilingual_v2", "stabilite": 0.45, "similarite": 0.85, "style": 0.15, "remplacements": {} },
    "fournie": false           // true = tu enregistres toi-même assets/voix/01.wav, 02.wav...
  },
  "musique": { "fichier": "assets/musique/fond.mp3", "volume": 0.1 },
  "animations": { "style": "viral", "transition": "glisse", "sous_titres": "surligne" },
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
| `zoom.a`, `zoom.duree` | etape, resultat (facultatif) | Seconde où le zoom ou le panoramique démarre (0,55 par défaut) et sa durée (1,1 s) : caler le mouvement sur un mot de la voix |
| `badge`        | etape, resultat (facultatif) | Texte de la pastille à la place de « Étape 1/3 », ex. `"1/5 · Chercher"` (format classement) |
| `clic`         | etape (facultatif)           | `{ "x": 0.2, "y": 0.865, "a": 2.2 }` : point cliqué et seconde du clic dans la scène     |
| `gain`         | resultat                     | Texte du tampon vert, ex. `"2 h gagnées"`                                                |
| `mot_cle`      | cta                          | Mot à commenter, ex. `"RÉSUMÉ"`                                                          |
| `abonnement`   | cta                          | Promesse sous le bouton, ex. `"Un tuto IA par jour"`                                     |
| `sur`, `promesse`, `etiquette` | intro | Petite ligne au-dessus du nom (« Bienvenue sur »), promesse sous le nom, pastille verte (« 1 astuce IA chaque semaine ») |
| `logo`, `initiale` | intro (facultatif) | Image ronde du logo (chemin), ou lettre affichée à sa place                     |
| `bouton`       | cta (facultatif)             | Texte du bouton, `"+ Abonne-toi"` par défaut (ex. `"+ Suis la page"` sur Facebook)       |
| `frappe`       | etape (facultatif)           | Prompt qui s'écrit lettre à lettre dans une bulle, puis s'efface avant le clic           |
| `frappe_debut` | etape (facultatif)           | Seconde où la frappe commence (1,0 par défaut)                                           |
| `emoji`        | toutes (facultatif)          | Autocollant qui apparaît en « pop », ex. `"⏱️"`, `"✅"`                                    |
| `animations`   | toutes (facultatif)          | Réglages d'animation propres à la scène, ex. `{ "projecteur": false }`                   |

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

## Animations « virales »

Les procédés relevés chez les créateurs IA / productivité qui font le plus de vues (veille du
11/12/2026 : [`docs/veille-animations/`](../../docs/veille-animations/)) sont rassemblés dans
`scripts/animations.mjs`. On reprend leur méthode, jamais leurs fichiers.

`"animations": { "style": "viral" }` les active tous ; `"style": "sobre"` revient au rendu calme
d'origine. Chaque clé ci-dessous peut ensuite être forcée, pour toute la vidéo (bloc `animations`
global) ou pour une scène (`"animations"` dans la scène).

| Clé                | Valeurs                                   | Effet                                                                        |
| ------------------ | ----------------------------------------- | ---------------------------------------------------------------------------- |
| `transition`       | `glisse`, `zoom`, `flash`, `fondu`        | Entrée de chaque scène (glissé avec flou de vitesse, alterné gauche / droite) |
| `sous_titres`      | `surligne`, `pop`, `karaoke`, `boite`     | Style des sous-titres mot à mot (réglage global uniquement)                  |
| `majuscules`       | `true` / `false`                          | Sous-titres en majuscules                                                    |
| `accroche_image_1` | `true` / `false`                          | Texte de l'accroche lisible dès la 1re image (miniature, lecture sans le son) |
| `secousse`         | `true` / `false`                          | Secousse quand le temps « avant » est barré                                  |
| `coup_zoom`        | `true` / `false`                          | Punch-in sur le compteur, le clic, le mot-clé du CTA                        |
| `relances`         | `true` / `false`                          | La caméra bouge toutes les ~2 s quand la capture est immobile               |
| `curseur`          | `true` / `false`                          | Curseur qui voyage jusqu'au point de `clic` puis clique                      |
| `projecteur`       | `true` / `false`                          | Tout s'assombrit sauf la zone cliquée (`projecteur_taille: { "l": 280, "h": 150 }`) |
| `compteur`         | `true` / `false`                          | Les nombres de `apres` et `gain` défilent (à partir de 5 : `"120 min gagnées"`) |

Change au moins 2 réglages d'une vidéo à l'autre (transition, style de sous-titres, emoji...) :
des vidéos identiques à la chaîne risquent le classement « contenu répétitif ». Avant chaque vidéo,
refais la veille : procédure dans [`docs/veille-animations/README.md`](../../docs/veille-animations/README.md)
(Claude la suit avec le skill `veille-animations`).

## Voix off

- Par défaut, voix française **Kokoro `ff_siwis`**, générée localement par `hyperframes tts`.
  Les fichiers vont dans `assets/voix/NN.wav` et ne sont régénérés que si le texte, la voix ou la
  vitesse changent (`npm run generer -- --force-voix` pour tout refaire).
- Mot mal prononcé : ajoute-le dans `voix.remplacements` (s'applique à toutes les scènes) ou mets
  un `prononciation` sur la scène. `npm run phonemes` montre la prononciation sans rien générer.
  Exemples testés : `IA` → `I A`, `PDF` → `P D F`, `prompt` → `prommpte`.
- L'accroche doit tenir en 3 s : le générateur avertit au-delà de 3,3 s.
- Ta propre voix, enregistrée : `assets/voix/01.wav`, `02.wav`... (une par scène, dans l'ordre) et
  `"fournie": true`.

### Voix clonée (ElevenLabs)

**C'est la voix par défaut de toutes les vidéos.** Le texte de chaque scène est lu par la voix
clonée du studio, sans réenregistrement. Il suffit que l'environnement fournisse :
- `ELEVENLABS_API_KEY` : la clé (ou `ELEVENLABS_SECRET_RESEAU=1` si un secret réseau l'ajoute) ;
- `ELEVENLABS_VOICE_ID` : l'identifiant de la voix (non secret, mais gardé hors du dépôt) ;
Derrière un proxy HTTP (sessions cloud), les scripts se relancent seuls avec `NODE_USE_ENV_PROXY=1`.

Si la clé ou l'identifiant manque, le générateur bascule sur Kokoro `ff_siwis` et l'affiche en
avertissement : vérifie la voix avant de publier. Pour forcer Kokoro, mets `"moteur": "kokoro"`.

Mise en place (une seule fois) :

Ta voix, générée à partir du texte de chaque scène : plus naturelle que Kokoro, et tu n'as plus à
enregistrer chaque vidéo.

1. **Abonnement** : le clonage instantané demande le plan **Starter** (6 $/mois, 1er mois à 1 $,
   30 000 crédits ≈ 30 min de voix, licence commerciale). Le plan gratuit ne clone pas.
2. **Enregistrer 1 à 3 minutes** de ta voix : pièce calme, téléphone à 20 cm, ton naturel de
   tutoriel, sans musique ni bruit. Lis par exemple un de tes scripts. Plusieurs fichiers possibles
   (m4a, mp3, wav). Range-les dans `echantillons/` (ignoré par git, jamais dans le dépôt).
3. **Clé API** : ElevenLabs > Developers > API Keys. Copie `.env.exemple` en `.env.local`
   (ignoré par git) et colle la clé dans `ELEVENLABS_API_KEY`, ou fais
   `export ELEVENLABS_API_KEY=...` dans le terminal. Ne la mets jamais dans un fichier versionné.
   Dans les sessions Claude, mets-la plutôt en secret réseau de l'environnement cloud (hôte
   `api.elevenlabs.io`, en-tête `xi-api-key`) ou en variable `ELEVENLABS_API_KEY`. Derrière le proxy
   de ces sessions, lance Node avec `NODE_USE_ENV_PROXY=1`.
4. **Cloner** : `npm run cloner-voix -- --nom "Voix studio" echantillons/*.m4a`. Le script crée la
   voix et écrit son `voice_id` dans `tuto.json` (`voix.moteur` passe à `elevenlabs`).
   Le clonage se fait aussi sur elevenlabs.io (Voices > Add a new voice > Instant Voice Clone) :
   copie alors l'ID de la voix dans `voix.elevenlabs.voice_id`.
5. **Générer** : `npm run generer -- --force-voix`, puis `npm run check` et `npm run render`.
   Une phrase coûte ~1 crédit par caractère : une vidéo de 40 s ≈ 600 crédits.

Le `voice_id` peut aussi rester hors du dépôt : laisse `voix.elevenlabs.voice_id` vide et mets
`ELEVENLABS_VOICE_ID=...` dans `.env.local`.

Chaque scène est générée avec le texte des scènes voisines (`previous_text` / `next_text`) pour que
l'intonation s'enchaîne d'une scène à l'autre, et avec une graine fixe (`voix.elevenlabs.graine`,
42 par défaut) pour qu'une même phrase donne la même prise.

**Nettoyage automatique** (`voix.nettoyage`, activé par défaut avec ElevenLabs) : chaque prise
brute est gardée dans `assets/voix/NN.brut.wav` (non versionné), puis `scripts/nettoyage-voix.mjs`
produit `NN.wav` :
- souffles et inspirations retirés (zones courtes, faibles et bruitées entre les mots) ;
- pauses régularisées d'après la ponctuation du texte : 0,32 s après `. ? ! :`, 0,18 s après une
  virgule, 0,1 s ailleurs ; début et fin coupés net, fondus de 8 ms sans clic ;
- volume normalisé à -16 LUFS (crête -1,5 dB), identique d'une scène à l'autre.

**Contrôle par transcription** (`voix.verification`, activé par défaut, `false` pour le couper) :
`scripts/verifier-voix.mjs` transcrit chaque prise avec ElevenLabs Scribe (une seule fois par prise,
cache `assets/voix/NN.mots*.json`) et :
- coupe les hésitations (« euh », « heu », « hum »…) et les bruits repérés ;
- coupe le « e » muet traîné en fin de phrase (« programme-euh ») : creux de la dernière consonne suivi
  d'une voyelle tenue ;
- retire les bouts de son isolés de moins de 80 ms en début ou fin de prise (attaque coupée) ;
- avertit si une hésitation reste audible ou si la transcription ne correspond pas au texte (mot mal
  prononcé : « Commente » entendu « Commande », par exemple) ;
- cale les sous-titres sur les temps réels de chaque mot.
Évite de finir une phrase sur un mot à « e » muet ou sur un nom de bouton anglais (« Programmer ») :
la voix clonée a tendance à y ajouter un « euh ».

Changer le nettoyage ne recoûte aucun crédit : `npm run generer` repart des prises brutes. Pour
ajuster, mets un objet à la place de `true`, par exemple
`"nettoyage": { "pauseLongue": 0.4, "pauseVirgule": 0.2 }`, ou `false` pour le couper.
Le script s'utilise aussi seul, par exemple pour nettoyer des enregistrements avant un clonage :
`node scripts/nettoyage-voix.mjs prise.ogg prise-propre.wav`. Clone toujours à partir de prises
nettoyées : le clone reproduit les souffles de ses échantillons.

**Cadence** (`voix.cadence`) : un seul mot règle débit, intonation et pauses.
- `posee` : 1,0, stabilité 0,6, style 0, pauses 0,32 / 0,18 / 0,1 s.
- `dynamique` : 1,1, stabilité 0,5, style 0,25, pauses 0,22 / 0,12 / 0,05 s.
- `tres-dynamique` (défaut du gabarit, choisi le 12/12) : vitesse ElevenLabs 1,2 (son maximum), puis
  accélération 1,04 sans changer la hauteur (`tempo`, filtre atempo), stabilité 0,42, style 0,4,
  pauses 0,16 / 0,08 / 0,03 s, pauses entre scènes réduites de moitié.
Une valeur écrite dans `tuto.json` (`vitesse`, `elevenlabs.stabilite`, `nettoyage.tempo`...) passe
avant la cadence.

Réglages : `stabilite` plus basse = voix plus expressive ; `similarite` haute = plus proche de toi ;
`vitesse` (0,7 à 1,2) agit aussi sur ElevenLabs. Les `remplacements` Kokoro ne s'appliquent pas :
ElevenLabs prononce « IA » et « prompt » correctement ; ajoute des corrections dans
`voix.elevenlabs.remplacements` si besoin.

Réseau : la génération appelle `api.elevenlabs.io`. Dans les sessions Claude du dépôt, ce domaine
doit être autorisé dans les réglages réseau de l'environnement ; sinon lance `npm run generer` sur
ton ordinateur, ou dépose les fichiers produits dans `assets/voix/` avec `"fournie": true`.

Une voix clonée reste une voix générée par IA : active l'étiquette « contenu généré par IA »
quand la plateforme l'exige (TikTok la demande pour les contenus réalistes générés par IA).
- Voix de synthèse : active l'étiquette « contenu généré par IA » quand la plateforme l'exige.

## Sous-titres

Un groupe de 1 à 3 mots à la fois, le mot prononcé surligné en orange, entre 1240 et 1420 px de
haut (hors de l'interface TikTok / Reels / Shorts). Le texte vient du champ `voix`, donc
l'orthographe est toujours exacte.

Avec la voix ElevenLabs, chaque mot prend ses temps réels, donnés par la transcription Scribe
(voir Contrôle par transcription). Sans transcription (Kokoro, réseau coupé), le calage est estimé :
chaque mot reçoit une part de la parole proportionnelle à sa longueur, la ponctuation ajoute une
pause. Les temps sont écrits dans `timings.json` pour contrôle.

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
| `scripts/animations.mjs`       | Bibliothèque d'animations (procédés de la veille)           | Pour ajouter un procédé |
| `scripts/cloner-voix.mjs`      | Clonage de ta voix sur ElevenLabs                           | Non              |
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
