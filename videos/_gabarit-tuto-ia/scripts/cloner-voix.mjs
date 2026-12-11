#!/usr/bin/env node
// Crée ton clone de voix ElevenLabs (clonage instantané) à partir de tes enregistrements,
// puis écrit le voice_id obtenu dans tuto.json.
//
// Prérequis : abonnement ElevenLabs Starter ou plus (le plan gratuit ne clone pas),
// clé API dans la variable d'environnement ELEVENLABS_API_KEY.
//
// Usage (depuis le dossier de la vidéo) :
//   node scripts/cloner-voix.mjs --nom "Voix studio" echantillons/voix-1.m4a echantillons/voix-2.m4a
//   node scripts/cloner-voix.mjs --nom "Voix studio" --sans-ecrire echantillons/*.m4a   # n'écrit pas tuto.json
//
// Le clone est privé à ton compte ElevenLabs. Ne mets jamais la clé API ni tes échantillons dans le dépôt.

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
const args = process.argv.slice(2);
const iNom = args.indexOf("--nom");
const nom = iNom >= 0 ? args[iNom + 1] : "Voix studio";
const sansEcrire = args.includes("--sans-ecrire");
const fichiers = args.filter((a, i) => !a.startsWith("--") && i !== iNom + 1);

// Clé lue dans l'environnement ou dans .env.local (non versionné).
const envLocal = join(ICI, ".env.local");
if (existsSync(envLocal)) {
  for (const ligne of readFileSync(envLocal, "utf8").split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const cle = process.env.ELEVENLABS_API_KEY;
if (!cle) console.log("ELEVENLABS_API_KEY absente : la requête part sans clé (un secret réseau de l'environnement peut l'ajouter).");
if (!fichiers.length) {
  console.error('Donne au moins un enregistrement : node scripts/cloner-voix.mjs --nom "Voix studio" voix-1.m4a');
  process.exit(1);
}

const MIME = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", webm: "audio/webm", flac: "audio/flac" };
const form = new FormData();
form.append("name", nom);
form.append("description", "Voix off des tutoriels IA (français)");
form.append("remove_background_noise", "true");
form.append("labels", JSON.stringify({ language: "fr" }));
for (const f of fichiers) {
  if (!existsSync(f)) {
    console.error(`Fichier introuvable : ${f}`);
    process.exit(1);
  }
  const ext = f.split(".").pop().toLowerCase();
  form.append("files", new Blob([readFileSync(f)], { type: MIME[ext] || "application/octet-stream" }), basename(f));
}

console.log(`Envoi de ${fichiers.length} enregistrement(s) à ElevenLabs...`);
const rep = await fetch("https://api.elevenlabs.io/v1/voices/add", { method: "POST", headers: cle ? { "xi-api-key": cle } : {}, body: form });
const corps = await rep.text();
if (!rep.ok) {
  console.error(`Refus d'ElevenLabs (HTTP ${rep.status}) : ${corps.slice(0, 400)}`);
  if (rep.status === 401 || /subscription|plan|can_not_use_instant_voice_cloning/i.test(corps)) console.error("Le clonage demande au minimum le plan Starter.");
  process.exit(1);
}
const { voice_id, requires_verification } = JSON.parse(corps);
console.log(`✓ Voix clonée : voice_id = ${voice_id}`);
if (requires_verification) console.log("  ElevenLabs demande une vérification de la voix : suis les instructions dans l'application.");

if (!sansEcrire) {
  const chemin = join(ICI, "tuto.json");
  const cfg = JSON.parse(readFileSync(chemin, "utf8"));
  cfg.voix = cfg.voix || {};
  cfg.voix.moteur = "elevenlabs";
  cfg.voix.elevenlabs = Object.assign({ modele: "eleven_multilingual_v2", stabilite: 0.45, similarite: 0.85, style: 0.15, remplacements: {} }, cfg.voix.elevenlabs || {}, { voice_id });
  writeFileSync(chemin, JSON.stringify(cfg, null, 2) + "\n");
  console.log("  tuto.json mis à jour (voix.moteur = elevenlabs). Lance maintenant : npm run generer -- --force-voix");
}
