#!/usr/bin/env node
// Crée la voix clonée (ElevenLabs, clonage instantané) à partir de tes enregistrements.
//
// Usage (depuis le dossier de la vidéo) :
//   npm run cloner-voix -- prises/prise-1.m4a prises/prise-2.m4a
//   npm run cloner-voix -- --nom "Voix studio" --debruiter prises/*.mp3
//
// Affiche le voice_id à mettre dans ELEVENLABS_VOICE_ID (.env.local ou secret d'environnement).
// Les enregistrements ne doivent pas être versionnés : garde-les dans prises/ (ignoré par git).
// Ne donne jamais ton vrai nom à la voix : le nom est visible dans le compte ElevenLabs.

import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chargerEnvLocal, cloner } from "./elevenlabs.mjs";

const ICI = resolve(dirname(fileURLToPath(import.meta.url)), "..");
chargerEnvLocal(ICI);

const args = process.argv.slice(2);
let nom = "Voix studio";
let debruiter = false;
const fichiers = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--nom") nom = args[++i];
  else if (args[i] === "--debruiter") debruiter = true;
  else fichiers.push(resolve(process.cwd(), args[i]));
}
if (!fichiers.length) {
  console.error("Donne au moins un fichier audio : npm run cloner-voix -- prises/prise-1.m4a");
  process.exit(1);
}
for (const f of fichiers) if (!existsSync(f)) throw new Error(`Fichier introuvable : ${f}`);

console.log(`Clonage de « ${nom} » à partir de ${fichiers.length} fichier(s)...`);
const id = await cloner({ nom, fichiers, description: "Voix off des tutoriels IA", debruiter });
console.log(`\nVoix créée. voice_id : ${id}`);
console.log(`Ajoute dans .env.local : ELEVENLABS_VOICE_ID=${id}`);
console.log(`Puis dans tuto.json : "voix": { "moteur": "elevenlabs", ... } et npm run generer -- --force-voix`);
