#!/usr/bin/env node
// Générateur du gabarit « tutoriel IA sans visage » (9:16, 1080x1920).
//
// Lit tuto.json, fabrique la voix off (Kokoro, voix française locale), mesure
// chaque piste, cale les sous-titres mot à mot, prépare la musique de fond,
// puis écrit index.html (composition HyperFrames) et timings.json.
//
// Usage (depuis le dossier de la vidéo) :
//   node scripts/generer.mjs                 # tout générer
//   node scripts/generer.mjs --phonemes      # afficher la prononciation de chaque phrase, sans rien générer
//   node scripts/generer.mjs --config autre.json
//   node scripts/generer.mjs --force-voix    # régénérer toutes les voix même si le texte n'a pas changé
//
// Ensuite : npm run check, puis npm run render.

import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as A from "./animations.mjs";
import { lire, nettoyerVoix } from "./nettoyage-voix.mjs";
import { alignerMots, coupesHesitations, ecartsPrononciation, transcrire } from "./verifier-voix.mjs";

const ICI = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Derrière un proxy HTTP (sessions cloud), fetch de Node ne l'utilise qu'avec NODE_USE_ENV_PROXY=1 :
// on relance le script avec cette variable pour joindre api.elevenlabs.io.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(r.status ?? 1);
}
const HF_VERSION = "0.8.74";
const W = 1080;
const H = 1920;

// ── Mise en page (pixels, canevas 1080x1920) ──────────────────────────────
// Zones de sécurité TikTok / Reels / Shorts : ~150 px en haut, ~380 px en bas,
// ~130 px à droite sont couverts par l'interface des applications. Le contenu reste
// entre 140 et 1200 px, les sous-titres entre 1240 et 1420 px.
const L = {
  marge: 90,
  enteteY: 140,
  badgeY: 250,
  titreY: 330,
  carteY: 470,
  carteL: 900,
  carteH: 720,
  sousTitresY: 1240,
  sousTitresH: 180,
};

// ── Arguments ─────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const opt = (nom) => args.includes(nom);
const iConfig = args.indexOf("--config");
const configChemin = resolve(ICI, iConfig >= 0 && args[iConfig + 1] ? args[iConfig + 1] : "tuto.json");

const cfg = JSON.parse(readFileSync(configChemin, "utf8"));
const C = Object.assign(
  { fond: "#14123A", fond_2: "#211E5C", texte: "#FFF4E2", accent: "#FF8A1F", succes: "#3DDC97" },
  cfg.marque?.couleurs || {},
);
const PSEUDO = cfg.marque?.pseudo || "@ton.compte";
// Cadence de la voix : un mot dans tuto.json (voix.cadence) règle débit, intonation et pauses.
// Les valeurs écrites explicitement dans tuto.json gardent la priorité.
const CADENCES = {
  posee: { vitesse: 1.0, stabilite: 0.6, style: 0, nettoyage: {}, pauseScene: 1 },
  dynamique: {
    vitesse: 1.1, stabilite: 0.5, style: 0.25, pauseScene: 0.65,
    nettoyage: { pauseLongue: 0.22, pauseVirgule: 0.12, pauseCourte: 0.05, marge: 0.035 },
  },
  // Choisie par Joel le 12/12 : option C des essais, encore accélérée (tempo 1,04 après ElevenLabs).
  "tres-dynamique": {
    vitesse: 1.2, stabilite: 0.42, style: 0.4, pauseScene: 0.45,
    nettoyage: { pauseLongue: 0.16, pauseVirgule: 0.08, pauseCourte: 0.04, marge: 0.035, tempo: 1.04 },
  },
};
const CADENCE = CADENCES[cfg.voix?.cadence || "posee"];
if (!CADENCE) throw new Error(`voix.cadence inconnue : ${cfg.voix.cadence} (posee, dynamique ou tres-dynamique)`);
// Voix par défaut : la voix clonée du studio (ElevenLabs). Kokoro sert de secours.
const VOIX = Object.assign({ moteur: "elevenlabs", id: "ff_siwis", vitesse: CADENCE.vitesse, remplacements: {} }, cfg.voix || {});
// Moteur ElevenLabs (ta voix clonée) : réglages par défaut, surchargés par voix.elevenlabs dans tuto.json.
const ELEVEN = Object.assign(
  { voice_id: "", modele: "eleven_multilingual_v2", stabilite: CADENCE.stabilite, similarite: 0.8, style: CADENCE.style, remplacements: {} },
  VOIX.elevenlabs || {},
);

const avertissements = [];
const avertir = (m) => {
  avertissements.push(m);
  console.warn("⚠ " + m);
};

// ── Outils ────────────────────────────────────────────────────────────────
function texteTTS(s) {
  let t = s.voix;
  if (s.prononciation) return s.prononciation;
  const remplacements = VOIX.moteur === "elevenlabs" ? ELEVEN.remplacements : VOIX.remplacements;
  for (const [mot, dit] of Object.entries(remplacements || {})) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${mot.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}\\p{N}])`, "gu");
    t = t.replace(re, `$1${dit}`);
  }
  return t;
}

function duree(fichier) {
  const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", fichier]);
  return parseFloat(String(out).trim());
}

function dimensions(fichier) {
  const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", fichier]);
  const [w, h] = String(out).trim().split("x").map(Number);
  return { w, h };
}

// Début et fin de la parole dans un fichier (silences retirés).
function zoneParole(fichier, total) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-i", fichier, "-af", "silencedetect=noise=-40dB:d=0.08", "-f", "null", "-"], { encoding: "utf8" });
  const log = r.stderr || "";
  const debuts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
  const fins = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  let debut = 0;
  let fin = total;
  if (debuts.length && debuts[0] <= 0.02 && fins.length) debut = fins[0];
  const dernier = debuts[debuts.length - 1];
  if (dernier !== undefined && dernier > debut && (fins.length < debuts.length || fins[fins.length - 1] >= total - 0.02)) fin = dernier;
  return { debut, fin };
}

const echapper = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// *mot* → mot en couleur d'accent
const marquer = (s) => echapper(s).replace(/\*(.+?)\*/g, '<span class="accent">$1</span>');
const r3 = (n) => Math.round(n * 1000) / 1000;
const borne = (v, min, max) => Math.min(max, Math.max(min, v));

// ── Mode --phonemes : vérifier la prononciation sans rien générer ─────────
if (opt("--phonemes")) {
  const phrases = cfg.scenes.map((s) => texteTTS(s));
  const py = `
import json, sys
from kokoro_onnx.tokenizer import Tokenizer
t = Tokenizer()
for p in json.loads(sys.argv[1]):
    print("•", p); print("  ", t.phonemize(p, "fr-fr"))
`;
  const r = spawnSync("python3", ["-c", py, JSON.stringify(phrases)], { stdio: "inherit" });
  process.exit(r.status ?? 0);
}

// ── 1. Voix off ───────────────────────────────────────────────────────────
// ElevenLabs : clé dans la variable d'environnement ELEVENLABS_API_KEY (jamais dans tuto.json ni
// dans le dépôt). Le MP3 reçu est converti en WAV pour le calage des sous-titres.
// .env.local (non versionné) : ELEVENLABS_API_KEY et ELEVENLABS_VOICE_ID, sans écraser l'environnement.
function chargerEnvLocal() {
  const f = join(ICI, ".env.local");
  if (!existsSync(f)) return;
  for (const ligne of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
if (VOIX.moteur === "elevenlabs") {
  chargerEnvLocal();
  // Le voice_id peut rester hors du dépôt : variable ELEVENLABS_VOICE_ID si tuto.json n'en a pas.
  ELEVEN.voice_id = ELEVEN.voice_id || process.env.ELEVENLABS_VOICE_ID || "";
  // Secours : sans voice_id ou sans clé, on bascule sur Kokoro plutôt que d'échouer.
  // ELEVENLABS_SECRET_RESEAU=1 indique que la clé est ajoutée par le proxy (secret réseau).
  const cleDispo = process.env.ELEVENLABS_API_KEY || process.env.ELEVENLABS_SECRET_RESEAU === "1";
  if (!ELEVEN.voice_id || !cleDispo) {
    avertir(
      `Voix clonée indisponible (${!ELEVEN.voice_id ? "ELEVENLABS_VOICE_ID absent" : "ELEVENLABS_API_KEY absente"}) : voix de secours Kokoro ${VOIX.id}. Ne publie pas sans vérifier.`,
    );
    VOIX.moteur = "kokoro";
  }
}

// precedent / suivant : texte des scènes voisines, pour une intonation continue d'une scène à l'autre.
async function voixElevenLabs(texte, wav, precedent, suivant) {
  const cle = process.env.ELEVENLABS_API_KEY;
  // Sans variable, la requête part sans clé : un secret réseau de l'environnement peut l'ajouter.
  if (!ELEVEN.voice_id) throw new Error("voix.moteur = elevenlabs : renseigne voix.elevenlabs.voice_id ou ELEVENLABS_VOICE_ID (donné par npm run cloner-voix).");
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(ELEVEN.voice_id)}?output_format=mp3_44100_128`;
  let rep;
  try {
    rep = await fetch(url, {
      method: "POST",
      headers: { ...(cle ? { "xi-api-key": cle } : {}), "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text: texte,
        model_id: ELEVEN.modele,
        previous_text: precedent || undefined,
        next_text: suivant || undefined,
        seed: Number.isInteger(ELEVEN.graine) ? ELEVEN.graine : 42, // prises reproductibles
        language_code: ELEVEN.modele.startsWith("eleven_multilingual") ? undefined : "fr",
        voice_settings: {
          stability: ELEVEN.stabilite,
          similarity_boost: ELEVEN.similarite,
          style: ELEVEN.style,
          use_speaker_boost: true,
          speed: Math.min(1.2, Math.max(0.7, VOIX.vitesse)),
        },
      }),
    });
  } catch (e) {
    throw new Error(`ElevenLabs injoignable (${e.cause?.code || e.message}). Réseau bloqué ? Lance la génération sur ton ordinateur ou autorise api.elevenlabs.io.`);
  }
  if (!rep.ok) {
    const aide = rep.status === 401 ? " Clé absente ou invalide : ELEVENLABS_API_KEY ou secret réseau (voir README, section Voix clonée)." : "";
    throw new Error(`ElevenLabs a refusé la synthèse (HTTP ${rep.status}) : ${(await rep.text()).slice(0, 300)}${aide}`);
  }
  const mp3 = wav.replace(/\.wav$/, ".mp3");
  writeFileSync(mp3, Buffer.from(await rep.arrayBuffer()));
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", mp3, "-ar", "44100", "-ac", "1", wav]);
  unlinkSync(mp3);
}

mkdirSync(join(ICI, "assets/voix"), { recursive: true });
const scenes = cfg.scenes.map((s, i) => ({ ...s, n: String(i + 1).padStart(2, "0") }));
if (!scenes.length) throw new Error("tuto.json ne contient aucune scène");

for (const s of scenes) {
  const wav = join(ICI, `assets/voix/${s.n}.wav`);
  // ElevenLabs : la prise brute est gardée à part (NN.brut.wav) pour pouvoir renettoyer sans repayer.
  const brut = VOIX.moteur === "elevenlabs" ? join(ICI, `assets/voix/${s.n}.brut.wav`) : wav;
  const meta = join(ICI, `assets/voix/${s.n}.json`);
  const signature = VOIX.moteur === "elevenlabs"
    ? { texte: texteTTS(s), moteur: "elevenlabs", voix: ELEVEN.voice_id, modele: ELEVEN.modele, vitesse: VOIX.vitesse, reglages: [ELEVEN.stabilite, ELEVEN.similarite, ELEVEN.style] }
    : { texte: texteTTS(s), voix: VOIX.id, vitesse: VOIX.vitesse };
  const deja = existsSync(brut) && existsSync(meta) && readFileSync(meta, "utf8") === JSON.stringify(signature);
  if (VOIX.fournie) {
    // Voix enregistrée par toi : assets/voix/NN.wav doit exister, rien n'est synthétisé.
    if (!existsSync(wav)) throw new Error(`voix.fournie = true mais assets/voix/${s.n}.wav est absent`);
  } else if ((!deja || opt("--force-voix")) && VOIX.moteur === "elevenlabs") {
    console.log(`🎙  Voix ${s.n} (ElevenLabs, ${ELEVEN.voice_id}) : ${signature.texte}`);
    const i = scenes.indexOf(s);
    await voixElevenLabs(signature.texte, brut, i > 0 ? texteTTS(scenes[i - 1]) : "", i < scenes.length - 1 ? texteTTS(scenes[i + 1]) : "");
    writeFileSync(meta, JSON.stringify(signature));
  } else if (!deja || opt("--force-voix")) {
    console.log(`🎙  Voix ${s.n} : ${signature.texte}`);
    execFileSync(
      "npx",
      ["--yes", `hyperframes@${HF_VERSION}`, "tts", signature.texte, "-v", VOIX.id, "-s", String(VOIX.vitesse), "-o", wav],
      { stdio: ["ignore", "ignore", "inherit"] },
    );
    writeFileSync(meta, JSON.stringify(signature));
  }
  if (VOIX.moteur === "elevenlabs" && !VOIX.fournie) {
    // Nettoyage automatique : souffles retirés, pauses régulières, volume normalisé.
    if (VOIX.nettoyage === false) copyFileSync(brut, wav);
    else {
      // Hésitations (« euh ») et « e » muet traîné en fin de phrase : repérés par transcription de la prise brute.
      let coupes = [];
      const motsBruts = VOIX.verification === false ? null : await transcrire(brut, join(ICI, `assets/voix/${s.n}.mots-brut.json`));
      if (motsBruts) {
        const h = coupesHesitations(motsBruts, lire(brut, 24000), 24000);
        coupes = h.coupes;
        if (h.hesitations.length) console.log(`✂️  Voix ${s.n} : hésitation(s) retirée(s) : ${h.hesitations.join(", ")}`);
        if (h.schwas.length) console.log(`✂️  Voix ${s.n} : « e » final traîné coupé : ${h.schwas.join(", ")}`);
      }
      const r = nettoyerVoix(brut, wav, { ...CADENCE.nettoyage, ...(typeof VOIX.nettoyage === "object" ? VOIX.nettoyage : {}), texte: s.voix, coupes });
      console.log(`🧹 Voix ${s.n} : ${r.souffles_retires} souffle(s), ${r.parasites_retires} bruit(s) de bord retiré(s), ${r.pauses} pause(s) régularisée(s), ${r.duree_avant_s} → ${r.duree_apres_s} s`);
    }
  }
  // Transcription de la prise finale : contrôle du texte et temps réels des mots pour les sous-titres.
  if (VOIX.moteur === "elevenlabs" && VOIX.verification !== false) {
    s.mots = await transcrire(wav, join(ICI, `assets/voix/${s.n}.mots.json`));
    if (s.mots) {
      const reste = s.mots.filter((w) => w.type === "audio_event" || (w.type === "word" && /^(euh+|heu+|hum+|hmm+)[.,!?]*$/i.test(w.texte)));
      // Mots peu distincts : la transcription les a entendus autrement. À corriger avec voix.elevenlabs.remplacements.
      const ecarts = ecartsPrononciation(s.voix.split(/\s+/), s.mots);
      s.ecartsPrononciation = ecarts;
      if (ecarts.length) avertir(`Voix ${s.n} : mot(s) peu distinct(s) : ${ecarts.map((e) => `« ${e.attendu} » entendu « ${e.entendu || "rien"} »`).join(", ")}`);
      if (reste.length) avertir(`Voix ${s.n} : hésitation encore audible (${reste.map((w) => w.texte).join(", ")}). Reformule la phrase ou change voix.elevenlabs.graine.`);
    } else avertir(`Voix ${s.n} : transcription indisponible, sous-titres calés par estimation et hésitations non contrôlées.`);
  }
  s.voixDuree = duree(wav);
  s.parole = zoneParole(wav, s.voixDuree);
}

// ── 2. Durées et positions des scènes ─────────────────────────────────────
const DECALAGE_VOIX = 0.1; // la voix démarre 0,1 s après le début de la scène
const PAUSE = { accroche: 0.15, intro: 0.25, etape: 0.6, resultat: 0.8, cta: 1.2 };
let t = 0;
const nbEtapes = scenes.filter((s) => s.type === "etape").length;
let numEtape = 0;
for (const s of scenes) {
  if (!["accroche", "intro", "etape", "resultat", "cta"].includes(s.type)) throw new Error(`Scène ${s.n} : type inconnu « ${s.type} »`);
  if (s.type === "etape") s.numero = ++numEtape;
  s.debut = r3(t);
  s.duree = r3(DECALAGE_VOIX + s.voixDuree + (PAUSE[s.type] ?? 0.3) * CADENCE.pauseScene);
  t += s.duree;
}
const TOTAL = r3(t);
const accroche = scenes.find((s) => s.type === "accroche");
if (accroche && accroche.duree > 3.3) avertir(`L'accroche dure ${accroche.duree.toFixed(1)} s : vise 3 s maximum (raccourcis la phrase ou augmente voix.vitesse).`);
if (nbEtapes > 3 && !scenes.some((x) => x.badge)) avertir(`${nbEtapes} étapes : le format en prévoit 3 au maximum.`);
if (TOTAL < 30 || TOTAL > 60) avertir(`Durée totale ${TOTAL.toFixed(1)} s : le format vise 30 à 60 s.`);

// ── 3. Sous-titres mot à mot ──────────────────────────────────────────────
// Avec la transcription ElevenLabs (verifier-voix.mjs), chaque mot prend ses temps réels.
// Sans transcription, chaque mot reçoit une part de la zone de parole
// proportionnelle à sa longueur ; la ponctuation ajoute une pause.
function decouperMots(texte) {
  const bruts = texte.split(/\s+/).filter(Boolean);
  const mots = [];
  for (const b of bruts) {
    if (/^[?!:;»]+$/.test(b) && mots.length) mots[mots.length - 1] += " " + b; // « pages ? » reste groupé
    else mots.push(b);
  }
  return mots;
}
function poidsMot(m) {
  const lettres = (m.match(/\p{L}/gu) || []).length;
  const chiffres = (m.match(/\p{N}/gu) || []).length;
  return Math.max(2, lettres + chiffres * 4);
}
function pauseApres(m) {
  if (/[.?!…]$/.test(m)) return 6;
  if (/[,:;]$/.test(m)) return 3.5;
  return 0;
}
const groupes = [];
for (const s of scenes) {
  const mots = decouperMots(s.voix);
  const unites = mots.map((m, i) => ({ m, p: poidsMot(m), g: i < mots.length - 1 ? pauseApres(m) : 0 }));
  const total = unites.reduce((a, u) => a + u.p + u.g, 0);
  const debutParole = s.debut + DECALAGE_VOIX + s.parole.debut;
  const finParole = s.debut + DECALAGE_VOIX + s.parole.fin;
  const k = (finParole - debutParole) / total;
  let c = debutParole;
  const reels = s.mots ? alignerMots(mots, s.mots) : null;
  if (s.mots && !reels) avertir(`Voix ${s.n} : la transcription ne correspond pas au texte, sous-titres calés par estimation. Réécoute la scène.`);
  const base = s.debut + DECALAGE_VOIX;
  const timed = reels
    ? unites.map((u, i) => ({ texte: u.m, debut: r3(base + reels[i].debut), fin: r3(base + reels[i].fin) }))
    : unites.map((u) => {
        const w = { texte: u.m, debut: r3(c), fin: r3(c + u.p * k) };
        c += (u.p + u.g) * k;
        return w;
      });
  // Groupes de 3 mots / 18 caractères maximum, coupés après la ponctuation.
  let g = [];
  const pousser = () => {
    if (g.length) groupes.push({ scene: s.n, mots: g });
    g = [];
  };
  for (const w of timed) {
    const longueur = g.map((x) => x.texte).join(" ").length + w.texte.length;
    if (g.length >= 3 || (g.length && longueur > 18)) pousser();
    g.push(w);
    if (/[.?!…,:;]$/.test(w.texte)) pousser();
  }
  pousser();
}
for (const g of groupes) g.debut = g.mots[0].debut;
groupes.forEach((g, i) => {
  const suivant = groupes[i + 1];
  const scene = scenes.find((s) => s.n === g.scene);
  const finScene = scene.debut + scene.duree;
  g.fin = r3(Math.min(suivant ? suivant.debut : TOTAL, g.mots[g.mots.length - 1].fin + 0.35, finScene));
});

// ── 4. Musique de fond (facultative) ──────────────────────────────────────
let musique = null;
if (cfg.musique?.fichier) {
  const src = join(ICI, cfg.musique.fichier);
  if (existsSync(src)) {
    const sortie = join(ICI, "assets/musique/fond-mix.m4a");
    mkdirSync(dirname(sortie), { recursive: true });
    const srcDuree = duree(src);
    const boucles = Math.max(0, Math.ceil(TOTAL / srcDuree) - 1);
    execFileSync("ffmpeg", [
      "-loglevel", "error", "-y", "-stream_loop", String(boucles), "-i", src,
      "-af", `atrim=0:${TOTAL},afade=t=in:d=0.4,afade=t=out:st=${Math.max(0, TOTAL - 1.5)}:d=1.5`,
      "-ar", "44100", "-c:a", "aac", "-b:a", "160k", sortie,
    ]);
    musique = { src: "assets/musique/fond-mix.m4a", volume: cfg.musique.volume ?? 0.1 };
  } else {
    avertir(`Musique introuvable (${cfg.musique.fichier}) : vidéo rendue sans musique. Voir README, section Musique.`);
  }
}

// ── 5. Géométrie des captures (zoom + clic) ───────────────────────────────
function preparerCapture(s) {
  const fichier = join(ICI, s.capture);
  if (!existsSync(fichier)) throw new Error(`Scène ${s.n} : capture introuvable (${s.capture})`);
  const { w, h } = dimensions(fichier);
  const CW = L.carteL;
  const CH = L.carteH;
  const BH = (CW * h) / w; // hauteur de l'image affichée à l'échelle 1
  const z = Object.assign({ x: 0.5, y: 0.5, echelle: 1.5 }, s.zoom || {});
  const cadreDe = (sc, cible) => {
    const larg = CW * sc;
    const haut = BH * sc;
    const x = borne(CW / 2 - (cible.x ?? z.x) * larg, CW - larg, 0);
    const y = haut <= CH ? (CH - haut) / 2 : borne(CH / 2 - (cible.y ?? z.y) * haut, CH - haut, 0);
    return { s: sc, x: r3(x), y: r3(y) };
  };
  const cadre = (sc) => {
    const larg = CW * sc;
    const haut = BH * sc;
    const x = borne(CW / 2 - z.x * larg, CW - larg, 0);
    const y = haut <= CH ? (CH - haut) / 2 : borne(CH / 2 - z.y * haut, CH - haut, 0);
    return { s: sc, x: r3(x), y: r3(y) };
  };
  // Vue de départ : la même zone que la cible, ou zoom.depart = { x, y } pour un panoramique.
  const depart = s.zoom?.depart ? cadreDe(1, s.zoom.depart) : cadre(1);
  const arrivee = cadre(Math.max(1, z.echelle));
  let clic = null;
  if (s.clic) {
    const cx = arrivee.x + s.clic.x * CW * arrivee.s;
    const cy = arrivee.y + s.clic.y * BH * arrivee.s;
    if (cx < 0 || cx > CW || cy < 0 || cy > CH) avertir(`Scène ${s.n} : le clic (${s.clic.x}, ${s.clic.y}) sort du cadre après le zoom. Rapproche zoom.x / zoom.y du clic.`);
    const a = borne(s.clic.a ?? 2.0, 0.8, s.duree - 0.3);
    clic = { x: r3(borne(cx, 30, CW - 30)), y: r3(borne(cy, 30, CH - 30)), a: r3(a) };
  }
  return { src: s.capture, BH: r3(BH), depart, arrivee, clic };
}
for (const s of scenes) if (s.capture) s.geo = preparerCapture(s);

// ── 6. Écriture des compositions ──────────────────────────────────────────
// index.html monte : habillage (fond, pseudo, barre de progression), une
// sous-composition par scène, la piste de sous-titres, puis les pistes audio.
mkdirSync(join(ICI, "compositions"), { recursive: true });

const POLICES = `@font-face { font-family: "Bricolage Grotesque"; src: url("assets/fonts/bricolage-grotesque-latin.woff2") format("woff2"); font-weight: 200 800; font-style: normal; font-display: block; }
  @font-face { font-family: "DM Sans"; src: url("assets/fonts/dm-sans-latin.woff2") format("woff2"); font-weight: 100 1000; font-style: normal; font-display: block; }`;
const VARIABLES = `--fond: ${C.fond}; --fond-2: ${C.fond_2}; --texte: ${C.texte}; --accent: ${C.accent}; --succes: ${C.succes}; --titre: "Bricolage Grotesque", "DM Sans", sans-serif; --corps: "DM Sans", sans-serif;`;
const ROOT_CSS = `#root { ${VARIABLES} position: absolute; inset: 0; overflow: hidden; font-family: var(--corps); color: var(--texte); }`;

const CSS_SCENES = `
  .scene-int { position: absolute; inset: 0; }
  .accent { color: var(--accent); }
  .accroche { position: absolute; left: ${L.marge}px; right: ${L.marge}px; top: 280px; height: 920px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 10px; }
  .accroche-ligne { font-family: var(--titre); font-weight: 800; font-size: 90px; line-height: 1.02; letter-spacing: -0.03em; }
  .chrono { margin-top: 56px; display: flex; align-items: center; gap: 34px; }
  .chrono-avant { position: relative; font-family: var(--titre); font-weight: 700; font-size: 110px; color: color-mix(in srgb, var(--texte) 62%, var(--fond)); }
  .barre { position: absolute; left: -8px; right: -8px; top: 52%; height: 12px; border-radius: 6px; background: var(--accent); transform-origin: 0 50%; }
  .chrono-fleche { font-size: 96px; font-weight: 700; color: var(--texte); }
  .chrono-apres { font-family: var(--titre); font-weight: 800; font-size: 136px; color: var(--fond); background: var(--accent); padding: 4px 36px 12px; border-radius: 28px; }
  .badge { position: absolute; left: ${L.marge}px; top: ${L.badgeY}px; padding: 10px 28px; border-radius: 999px; background: var(--accent); color: var(--fond); font-family: var(--titre); font-weight: 800; font-size: 40px; letter-spacing: 0.04em; text-transform: uppercase; }
  .badge-succes { background: var(--succes); }
  .titre { position: absolute; left: ${L.marge}px; right: ${L.marge}px; top: ${L.titreY}px; font-family: var(--titre); font-weight: 800; font-size: 92px; line-height: 1.0; letter-spacing: -0.03em; }
  .carte { position: absolute; left: ${L.marge}px; top: ${L.carteY}px; width: ${L.carteL}px; height: ${L.carteH}px; border-radius: 44px; overflow: hidden; background: #fff; box-shadow: 0 0 0 6px color-mix(in srgb, var(--texte) 16%, transparent), 0 40px 90px rgba(0, 0, 0, 0.45); }
  .carte-img { position: absolute; left: 0; top: 0; width: ${L.carteL}px; transform-origin: 0 0; }
  .carte-img img { display: block; width: 100%; height: 100%; }
  .clic { position: absolute; width: 0; height: 0; opacity: 0; }
  .clic-onde { position: absolute; left: -70px; top: -70px; width: 140px; height: 140px; border-radius: 50%; border: 8px solid var(--accent); }
  .clic-point { position: absolute; left: -30px; top: -30px; width: 60px; height: 60px; border-radius: 50%; background: color-mix(in srgb, var(--accent) 80%, transparent); border: 5px solid #fff; }
  .gain { position: absolute; right: ${L.marge - 20}px; top: ${L.carteY + L.carteH - 70}px; padding: 18px 34px; border-radius: 26px; background: var(--succes); color: var(--fond); font-family: var(--titre); font-weight: 800; font-size: 58px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.4); }
  .intro { position: absolute; left: ${L.marge}px; right: ${L.marge}px; top: 240px; height: 960px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .intro-logo { width: 300px; height: 300px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; background: var(--accent); color: var(--fond); font-family: var(--titre); font-weight: 800; font-size: 170px; box-shadow: 0 0 0 12px color-mix(in srgb, var(--accent) 28%, transparent), 0 30px 80px rgba(0, 0, 0, 0.45); }
  .intro-logo img { width: 100%; height: 100%; object-fit: cover; }
  .intro-sur { margin-top: 64px; font-size: 46px; font-weight: 600; color: color-mix(in srgb, var(--texte) 80%, var(--fond)); }
  .intro-nom { margin-top: 10px; font-family: var(--titre); font-weight: 800; font-size: 112px; line-height: 1.0; letter-spacing: -0.03em; }
  .intro-promesse { margin-top: 40px; font-size: 54px; font-weight: 700; line-height: 1.2; max-width: 860px; }
  .intro-etiquette { margin-top: 48px; padding: 14px 40px; border-radius: 999px; background: var(--succes); color: var(--fond); font-family: var(--titre); font-weight: 800; font-size: 40px; }
  .cta { position: absolute; left: ${L.marge}px; right: ${L.marge}px; top: 260px; height: 940px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .cta-commente { font-family: var(--titre); font-weight: 800; font-size: 120px; letter-spacing: -0.03em; }
  .cta-mot { margin-top: 18px; font-family: var(--titre); font-weight: 800; font-size: 150px; letter-spacing: 0.02em; color: var(--fond); background: var(--accent); padding: 6px 54px 18px; border-radius: 36px; }
  .cta-texte { margin-top: 44px; font-size: 54px; font-weight: 600; line-height: 1.2; max-width: 860px; }
  .cta-abonne { margin-top: 70px; display: flex; flex-direction: column; align-items: center; gap: 16px; }
  .cta-bouton { padding: 18px 52px; border-radius: 999px; border: 5px solid var(--texte); font-family: var(--titre); font-weight: 800; font-size: 56px; }
  .cta-sous { font-size: 42px; font-weight: 600; color: color-mix(in srgb, var(--texte) 85%, var(--fond)); }
  .cta-pseudo { font-size: 38px; font-weight: 700; color: var(--accent); }
  ${A.CSS_ANIMATIONS(L)}`;

function sousComposition(id, duree, css, corps, anims) {
  return `<!doctype html>
<!-- FICHIER GÉNÉRÉ par scripts/generer.mjs : modifie tuto.json ou le générateur, pas ce fichier. -->
<html lang="fr">
<head><meta charset="UTF-8" /></head>
<body>
<template id="${id}-template">
<style>
  ${POLICES}
  ${ROOT_CSS}
  ${css}
</style>
<div id="root" data-composition-id="${id}" data-start="0" data-duration="${duree}" data-width="${W}" data-height="${H}">
${corps}
</div>
<script>
(function () {
  var tl = gsap.timeline({ paused: true });
  ${anims.join("\n  ")}
  tl.to({}, { duration: ${duree} }, 0);
  window.__timelines["${id}"] = tl;
})();
</script>
</template>
</body>
</html>
`;
}

const audios = [];
let piste = 20;
const audio = (id, src, debut, dureeA, volume) =>
  audios.push(`      <audio id="${id}" src="${src}" data-start="${r3(debut)}" data-duration="${r3(dureeA)}" data-track-index="${piste++}" data-volume="${volume}"></audio>`);

function carteHTML(s, R) {
  const g = s.geo;
  const id = `s${s.n}`;
  const clic = g.clic
    ? `<div class="clic" id="${id}-clic" style="left:${g.clic.x}px;top:${g.clic.y}px"><div class="clic-onde" id="${id}-onde"></div>${R.curseur ? "" : `<div class="clic-point" id="${id}-point"></div>`}</div>`
    : "";
  const taille = R.projecteur_taille || {};
  const proj = g.clic && R.projecteur ? A.projecteurHTML(id, g.clic.x, g.clic.y, taille.l, taille.h) : "";
  const cur = g.clic && R.curseur ? A.curseurHTML(id, g.clic.x, g.clic.y) : "";
  return `<div class="carte" id="${id}-carte"><div class="carte-img" id="${id}-img" data-layout-allow-overflow style="height:${g.BH}px"><img src="${echapper(g.src)}" alt="" /></div>${proj}${clic}${cur}</div>`;
}
// Temps relatifs au début de la scène (chaque scène a sa propre timeline).
function animCarte(s, anims, R) {
  const g = s.geo;
  anims.push(`tl.fromTo("#s${s.n}-img", { x: ${g.depart.x}, y: ${g.depart.y}, scale: 1 }, { x: ${g.arrivee.x}, y: ${g.arrivee.y}, scale: ${g.arrivee.s}, duration: ${s.zoom?.duree ?? 1.1}, ease: "power2.inOut" }, ${s.zoom?.a ?? 0.55});`);
  if (g.clic) {
    const a = g.clic.a;
    anims.push(`tl.fromTo("#s${s.n}-clic", { opacity: 0 }, { opacity: 1, duration: 0.12 }, ${r3(a - 0.12)});`);
    if (!R.curseur) anims.push(`tl.fromTo("#s${s.n}-point", { scale: 1 }, { scale: 0.7, duration: 0.12, yoyo: true, repeat: 1, ease: "power1.inOut" }, ${r3(a)});`);
    anims.push(`tl.fromTo("#s${s.n}-onde", { scale: 0.3, opacity: 0.9 }, { scale: 2.4, opacity: 0, duration: 0.6, ease: "power2.out" }, ${r3(a)});`);
    anims.push(`tl.to("#s${s.n}-clic", { opacity: 0, duration: 0.25 }, ${r3(Math.min(a + 0.9, s.duree - 0.3))});`);
    const id = `s${s.n}`;
    if (R.curseur) {
      anims.push(...A.curseur(id, g.clic, { l: L.carteL, h: L.carteH }));
      anims.push(A.finCurseur(id, Math.min(a + 1.0, s.duree - 0.3)));
    }
    if (R.projecteur) anims.push(...A.projecteur(id, a, s.duree));
    if (R.coup_zoom) anims.push(...A.coupZoom(`#${id}-coup`, a, 1.04));
    audio(`sfx-clic-${s.n}`, "assets/sfx/click-soft.mp3", s.debut + a, 0.4, 0.6);
  }
}

const hotes = [];
const R_GLOBAL = A.reglages(cfg.animations || {}, {}, avertir);
for (const [index, s] of scenes.entries()) {
  const T = s.debut;
  const id = `scene-${s.n}`;
  const anims = [];
  let contenu = "";
  const R = A.reglages(cfg.animations || {}, s.animations || {}, avertir);
  const premiereImage = index === 0 && s.type === "accroche" && R.accroche_image_1;
  const emojiHTML = s.emoji ? A.emojiHTML(`s${s.n}`, s.emoji, echapper) : "";
  if (s.emoji) anims.push(...A.emoji(`s${s.n}`, 0.35));
  if (s.type === "accroche") {
    const lignesTxt = Array.isArray(s.ecran) ? s.ecran : [s.ecran || ""];
    const lignes = lignesTxt.map((l, i) => `<div class="accroche-ligne" id="s${s.n}-l${i}">${marquer(l)}</div>`).join("");
    const nbApres = R.compteur && s.apres ? A.decouperNombre(s.apres) : null;
    const apresHTML = nbApres ? `${echapper(nbApres.avant)}<span id="s${s.n}-apres-n">${nbApres.n}</span>${echapper(nbApres.apres)}` : echapper(s.apres || "");
    const chrono = s.avant || s.apres
      ? `<div class="chrono" id="s${s.n}-chrono">${s.avant ? `<div class="chrono-avant" id="s${s.n}-avant">${echapper(s.avant)}<div class="barre" id="s${s.n}-barre"></div></div>` : ""}${s.avant && s.apres ? `<div class="chrono-fleche" id="s${s.n}-fleche">→</div>` : ""}${s.apres ? `<div class="chrono-apres" id="s${s.n}-apres">${apresHTML}</div>` : ""}</div>`
      : "";
    contenu = `<div class="accroche">${s.emoji ? `<div class="accroche-emoji" id="s${s.n}-emoji">${echapper(s.emoji)}</div>` : ""}${lignes}${chrono}</div>`;
    lignesTxt.forEach((_, i) =>
      anims.push(premiereImage
        // Accroche lisible dès la 1re image (miniature, lecture sans le son) : pas de fondu, un léger recul.
        ? `tl.fromTo("#s${s.n}-l${i}", { opacity: 1, scale: 1.14 }, { opacity: 1, scale: 1, duration: 0.35, ease: "power3.out" }, 0);`
        : `tl.fromTo("#s${s.n}-l${i}", { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, ${r3(0.02 + i * 0.12)});`));
    if (s.avant) {
      anims.push(`tl.fromTo("#s${s.n}-avant", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, 0.35);`);
      const tb = Math.min(1.1, s.duree * 0.4);
      anims.push(`tl.fromTo("#s${s.n}-barre", { scaleX: 0 }, { scaleX: 1, duration: 0.3, ease: "power2.out" }, ${r3(tb)});`);
      if (R.secousse) anims.push(...A.secousse(`#s${s.n}-chrono`, tb + 0.25));
    }
    if (s.avant && s.apres) anims.push(`tl.fromTo("#s${s.n}-fleche", { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.25 }, ${r3(Math.min(1.3, s.duree * 0.45))});`);
    if (s.apres) {
      const a = Math.min(1.45, s.duree * 0.5);
      anims.push(`tl.fromTo("#s${s.n}-apres", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2.2)" }, ${r3(a)});`);
      if (nbApres) anims.push(...A.compteur(`#s${s.n}-apres-n`, nbApres.n, a, 0.45));
      if (R.coup_zoom) anims.push(...A.coupZoom(`#s${s.n}-coup`, a + 0.05));
      audio(`sfx-pop-${s.n}`, "assets/sfx/pop.mp3", T + a, 0.5, 0.5);
    }
  } else if (s.type === "etape" || s.type === "resultat") {
    const badge = s.badge ? echapper(s.badge) : s.type === "etape" ? `Étape ${s.numero}/${nbEtapes}` : "Résultat";
    const nbGain = R.compteur && s.gain ? A.decouperNombre(s.gain) : null;
    const gainTexte = nbGain ? `${echapper(nbGain.avant)}<span id="s${s.n}-gain-n">${nbGain.n}</span>${echapper(nbGain.apres)}` : echapper(s.gain || "");
    const gain = s.type === "resultat" && s.gain ? `<div class="gain" id="s${s.n}-gain">✓ ${gainTexte}</div>` : "";
    const frappe = s.frappe ? A.frappeHTML(`s${s.n}`, s.frappe, echapper) : "";
    contenu = `<div class="badge ${s.type === "resultat" ? "badge-succes" : ""}" id="s${s.n}-badge">${badge}</div><div class="titre" id="s${s.n}-titre">${marquer(s.ecran || "")}</div>${carteHTML(s, R)}${frappe}${gain}${emojiHTML}`;
    anims.push(`tl.fromTo("#s${s.n}-badge", { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.3, ease: "power3.out" }, 0.05);`);
    anims.push(`tl.fromTo("#s${s.n}-titre", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.12);`);
    anims.push(`tl.fromTo("#s${s.n}-carte", { opacity: 0, y: 120, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out" }, 0.15);`);
    animCarte(s, anims, R);
    if (s.frappe) anims.push(...A.frappe(`s${s.n}`, s.frappe, s.frappe_debut ?? 1.0, s.clic?.a ?? s.duree, s.geo?.clic?.a));
    // Relances : la caméra bouge dès que la capture a fini de zoomer (1,7 s), jusqu'à la fin.
    if (R.relances) anims.push(...A.relances(`#s${s.n}-cam`, 1.9, s.duree - 0.3));
    if (gain) {
      const a = Math.min(2.0, s.duree * 0.55);
      anims.push(`tl.fromTo("#s${s.n}-gain", { opacity: 0, scale: 0.4, rotation: -12 }, { opacity: 1, scale: 1, rotation: -4, duration: 0.45, ease: "back.out(2.2)" }, ${r3(a)});`);
      if (nbGain) anims.push(...A.compteur(`#s${s.n}-gain-n`, nbGain.n, a, 0.6));
      if (R.coup_zoom) anims.push(...A.coupZoom(`#s${s.n}-coup`, a + 0.1));
      audio(`sfx-pop-${s.n}`, "assets/sfx/pop.mp3", T + a, 0.5, 0.5);
    }
  } else if (s.type === "intro") {
    // Présentation de la chaîne juste après l'accroche : logo, nom, promesse, rythme de publication.
    const initiale = echapper((s.initiale || PSEUDO.replace(/^@/, "").trim()[0] || "?").toUpperCase());
    const logo = s.logo ? `<img src="${echapper(s.logo)}" alt="" />` : initiale;
    contenu = `<div class="intro">
    <div class="intro-logo" id="s${s.n}-logo">${logo}</div>
    ${s.sur ? `<div class="intro-sur" id="s${s.n}-sur">${echapper(s.sur)}</div>` : ""}
    <div class="intro-nom" id="s${s.n}-nom">${marquer(s.ecran || PSEUDO)}</div>
    ${s.promesse ? `<div class="intro-promesse" id="s${s.n}-promesse">${marquer(s.promesse)}</div>` : ""}
    ${s.etiquette ? `<div class="intro-etiquette" id="s${s.n}-etiquette">${echapper(s.etiquette)}</div>` : ""}
  </div>${emojiHTML}`;
    anims.push(`tl.fromTo("#s${s.n}-logo", { opacity: 0, scale: 0.3, rotation: -25 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.5, ease: "back.out(2)" }, 0.05);`);
    if (s.sur) anims.push(`tl.fromTo("#s${s.n}-sur", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, 0.3);`);
    anims.push(`tl.fromTo("#s${s.n}-nom", { opacity: 0, y: 60, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out" }, 0.42);`);
    if (s.promesse) anims.push(`tl.fromTo("#s${s.n}-promesse", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }, ${r3(Math.min(1.2, s.duree * 0.35))});`);
    if (s.etiquette) {
      const e = Math.min(2.0, s.duree * 0.55);
      anims.push(`tl.fromTo("#s${s.n}-etiquette", { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2.2)" }, ${r3(e)});`);
      audio(`sfx-pop-${s.n}`, "assets/sfx/pop.mp3", T + e, 0.5, 0.45);
    }
    anims.push(`tl.to("#s${s.n}-logo", { y: -12, duration: 0.6, yoyo: true, repeat: 3, ease: "sine.inOut" }, 0.6);`);
    if (R.coup_zoom) anims.push(...A.coupZoom(`#s${s.n}-coup`, 0.45, 1.04));
  } else if (s.type === "cta") {
    contenu = `<div class="cta">
    <div class="cta-commente" id="s${s.n}-commente">Commente</div>
    <div class="cta-mot" id="s${s.n}-mot">${echapper(s.mot_cle || "IA")}</div>
    <div class="cta-texte" id="s${s.n}-texte">${marquer(s.ecran || "")}</div>
    <div class="cta-abonne" id="s${s.n}-abonne"><div class="cta-bouton">${echapper(s.bouton || "+ Abonne-toi")}</div><div class="cta-sous">${echapper(s.abonnement || "")}</div><div class="cta-pseudo">${echapper(PSEUDO)}</div></div>
  </div>${emojiHTML}`;
    anims.push(`tl.fromTo("#s${s.n}-commente", { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.05);`);
    anims.push(`tl.fromTo("#s${s.n}-mot", { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2.4)" }, 0.3);`);
    anims.push(`tl.to("#s${s.n}-mot", { scale: 1.06, duration: 0.35, yoyo: true, repeat: 3, ease: "sine.inOut" }, 1.2);`);
    anims.push(`tl.fromTo("#s${s.n}-texte", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }, 0.7);`);
    const ab = Math.min(s.duree * 0.55, s.duree - 1.2);
    anims.push(`tl.fromTo("#s${s.n}-abonne", { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.4, ease: "back.out(1.6)" }, ${r3(ab)});`);
    audio(`sfx-pop-${s.n}`, "assets/sfx/pop.mp3", T + 0.3, 0.5, 0.5);
    if (R.coup_zoom) anims.push(...A.coupZoom(`#s${s.n}-coup`, 0.35, 1.06));
  }
  if (!premiereImage) anims.unshift(...A.entreeScene(`#s${s.n}-int`, R.transition, index));
  if (T > 0) audio(`sfx-whoosh-${s.n}`, "assets/sfx/whoosh-short.mp3", Math.max(0, T - 0.12), 0.6, 0.3);
  audio(`voix-${s.n}`, `assets/voix/${s.n}.wav`, T + DECALAGE_VOIX, s.voixDuree, 1);

  const corps = `  <div id="s${s.n}-scene" class="clip" data-start="0" data-duration="${s.duree}" data-track-index="0">
    <div class="scene-int" id="s${s.n}-int"><div class="cam" id="s${s.n}-cam"><div class="coup" id="s${s.n}-coup">
    ${contenu}
    </div></div>${R.transition === "flash" && !premiereImage ? A.flashHTML(`#s${s.n}-int`.slice(1)) : ""}</div>
  </div>`;
  writeFileSync(join(ICI, `compositions/${id}.html`), sousComposition(id, s.duree, CSS_SCENES, corps, anims));
  hotes.push(`      <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-track-kind="graphics" data-start="${T}" data-duration="${s.duree}" data-track-index="${Number(s.n) % 2 === 0 ? 2 : 1}" data-width="${W}" data-height="${H}"></div>`);
}
if (musique) audio("musique", musique.src, 0, TOTAL, musique.volume);

// Habillage : fond, pseudo, barre de progression (toute la durée)
writeFileSync(
  join(ICI, "compositions/habillage.html"),
  sousComposition(
    "habillage",
    TOTAL,
    `#root { background: var(--fond); }
  .decor { position: absolute; inset: 0; background: radial-gradient(circle at 85% 8%, color-mix(in srgb, var(--accent) 22%, transparent) 0, transparent 38%), radial-gradient(circle at 10% 75%, var(--fond-2) 0, transparent 55%); }
  .entete { position: absolute; left: ${L.marge}px; right: ${L.marge}px; top: ${L.enteteY}px; display: flex; justify-content: space-between; align-items: center; font-weight: 600; font-size: 32px; color: color-mix(in srgb, var(--texte) 82%, var(--fond)); }
  .entete b { font-family: var(--titre); font-weight: 800; color: var(--accent); letter-spacing: 0.06em; font-size: 28px; }
  .progression { position: absolute; left: ${L.marge}px; right: ${L.marge}px; top: ${L.enteteY + 56}px; height: 8px; border-radius: 8px; background: color-mix(in srgb, var(--texte) 14%, transparent); overflow: hidden; }
  .progression-fill { position: absolute; inset: 0; background: var(--accent); border-radius: 8px; transform-origin: 0 50%; }`,
    `  <div id="habillage-fond" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="0">
    <div class="decor"></div>
    <div class="entete"><span>${echapper(PSEUDO)}</span><b>TUTO IA</b></div>
    <div class="progression"><div class="progression-fill" id="progression-fill"></div></div>
  </div>`,
    [`tl.fromTo("#progression-fill", { scaleX: 0 }, { scaleX: 1, duration: ${TOTAL}, ease: "none" }, 0);`],
  ),
);

// Sous-titres : une seule piste, un groupe visible à la fois, mot actif surligné
const stHTML = groupes
  .map((g, i) => `    <div class="st-groupe" id="st-${i}"><div class="st-ligne" id="st-${i}-l">${g.mots.map((w, j) => `<span class="st-mot" id="st-${i}-${j}">${echapper(w.texte)}</span>`).join("")}</div></div>`)
  .join("\n");
const stAnims = [];
groupes.forEach((g, i) => {
  stAnims.push(`tl.set("#st-${i}", { opacity: 1, visibility: "visible" }, ${g.debut});`);
  stAnims.push(`tl.fromTo("#st-${i}-l", { scale: 0.9 }, { scale: 1, duration: 0.14, ease: "back.out(2)" }, ${g.debut});`);
  stAnims.push(`tl.set("#st-${i}", { opacity: 0, visibility: "hidden" }, ${g.fin});`);
  g.mots.forEach((w, j) => {
    stAnims.push(`tl.set("#st-${i}-${j}", { className: "st-mot" }, ${g.debut});`);
    stAnims.push(`tl.set("#st-${i}-${j}", { className: "st-mot actif" }, ${w.debut});`);
    const fin = j + 1 < g.mots.length ? g.mots[j + 1].debut : Math.min(g.fin, w.fin + 0.1);
    stAnims.push(`tl.set("#st-${i}-${j}", { className: "st-mot dit" }, ${r3(fin)});`);
    if (R_GLOBAL.sous_titres === "pop") stAnims.push(...A.popMot(`#st-${i}-${j}`, w.debut, fin));
  });
});
writeFileSync(
  join(ICI, "compositions/sous-titres.html"),
  sousComposition(
    "sous-titres",
    TOTAL,
    `.st-zone { position: absolute; left: 60px; right: 60px; top: ${L.sousTitresY}px; height: ${L.sousTitresH}px; }
  .st-groupe { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; opacity: 0; visibility: hidden; }
  .st-ligne { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 22px; max-width: 940px; font-family: var(--corps); font-weight: 900; font-size: 70px; line-height: 1.15; text-align: center; }
  .st-mot { display: inline-block; color: var(--texte); text-shadow: 0 5px 0 rgba(0, 0, 0, 0.45), 0 0 18px rgba(0, 0, 0, 0.35); border-radius: 16px; }
  .st-mot.dit { color: var(--texte); }
  ${A.CSS_SOUS_TITRES[R_GLOBAL.sous_titres]}
  ${R_GLOBAL.majuscules ? ".st-ligne { text-transform: uppercase; }" : ""}`,
    `  <div id="st-piste" class="clip st-zone" data-start="0" data-duration="${TOTAL}" data-track-index="0">
${stHTML}
  </div>`,
    stAnims,
  ),
);

const html = `<!doctype html>
<!-- FICHIER GÉNÉRÉ par scripts/generer.mjs à partir de tuto.json : ne pas modifier à la main,
     modifie tuto.json (contenu) ou scripts/generer.mjs (gabarit) puis relance la génération. -->
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.fond}; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; background: ${C.fond}; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="${W}" data-height="${H}">
      <div id="habillage" data-composition-id="habillage" data-composition-src="compositions/habillage.html" data-track-kind="graphics" data-start="0" data-duration="${TOTAL}" data-track-index="0" data-width="${W}" data-height="${H}"></div>
${hotes.join("\n")}
      <div id="sous-titres" data-composition-id="sous-titres" data-composition-src="compositions/sous-titres.html" data-track-kind="captions" data-start="0" data-duration="${TOTAL}" data-track-index="3" data-width="${W}" data-height="${H}"></div>
${audios.join("\n")}
    </div>
    <script>
      var tl = gsap.timeline({ paused: true });
      tl.to({}, { duration: ${TOTAL} }, 0);
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
writeFileSync(join(ICI, "index.html"), html);
writeFileSync(
  join(ICI, "timings.json"),
  JSON.stringify(
    {
      duree_totale_s: TOTAL,
      scenes: scenes.map((s) => ({ n: s.n, type: s.type, debut: s.debut, duree: s.duree, voix_s: r3(s.voixDuree), clic: s.geo?.clic ?? null })),
      sous_titres: groupes.map((g) => ({ debut: g.debut, fin: g.fin, texte: g.mots.map((w) => w.texte).join(" ") })),
      avertissements,
    },
    null,
    2,
  ) + "\n",
);
console.log(`✓ index.html + compositions/ écrits : ${scenes.length} scènes, ${TOTAL.toFixed(1)} s, ${groupes.length} groupes de sous-titres${musique ? ", musique incluse" : ""}.`);
if (avertissements.length) console.log(`  ${avertissements.length} avertissement(s), voir ci-dessus et timings.json.`);
