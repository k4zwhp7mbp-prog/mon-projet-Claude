// Appels à l'API ElevenLabs : synthèse vocale avec une voix clonée, et création du clone.
//
// La clé n'est jamais écrite dans le dépôt. Elle est lue dans la variable d'environnement
// ELEVENLABS_API_KEY (fichier .env.local non versionné, ou secret de l'environnement).
// Si la variable est absente, la requête part sans clé : utile quand un proxy ajoute la clé
// lui-même (secret réseau). Sinon l'API répond 401 et le message ci-dessous l'explique.

import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

// Lu à chaque appel, après chargement de .env.local (ELEVENLABS_API_BASE sert aux tests).
const api = () => process.env.ELEVENLABS_API_BASE || "https://api.elevenlabs.io/v1";

// Charge un fichier .env.local (CLE=valeur) s'il existe, sans écraser l'environnement.
export function chargerEnvLocal(dossier) {
  const f = join(dossier, ".env.local");
  if (!existsSync(f)) return;
  for (const ligne of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

function entetes(extra = {}) {
  const h = { ...extra };
  if (process.env.ELEVENLABS_API_KEY) h["xi-api-key"] = process.env.ELEVENLABS_API_KEY;
  return h;
}

async function verifier(rep, action) {
  if (rep.ok) return;
  const corps = await rep.text().catch(() => "");
  let aide = "";
  if (rep.status === 401) aide = "\n  Clé absente ou invalide : renseigne ELEVENLABS_API_KEY (voir README, section Voix clonée).";
  if (rep.status === 402 || /quota|credits/i.test(corps)) aide = "\n  Crédits ElevenLabs épuisés ou plan insuffisant (le clonage demande au moins le plan Starter).";
  if (rep.status === 404) aide = "\n  voice_id inconnu : vérifie ELEVENLABS_VOICE_ID ou voix.elevenlabs.voice_id.";
  throw new Error(`ElevenLabs, ${action} : HTTP ${rep.status} ${corps.slice(0, 300)}${aide}`);
}

// Synthèse d'une phrase. Renvoie un Buffer MP3.
// precedent / suivant : texte des scènes voisines, pour garder une intonation continue.
export async function synthetiser({ texte, voiceId, modele, reglages, precedent, suivant, graine }) {
  const corps = {
    text: texte,
    model_id: modele,
    voice_settings: reglages,
  };
  if (precedent) corps.previous_text = precedent;
  if (suivant) corps.next_text = suivant;
  if (Number.isInteger(graine)) corps.seed = graine;
  const rep = await fetch(`${api()}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_192`, {
    method: "POST",
    headers: entetes({ "Content-Type": "application/json", Accept: "audio/mpeg" }),
    body: JSON.stringify(corps),
  });
  await verifier(rep, "synthèse vocale");
  return Buffer.from(await rep.arrayBuffer());
}

// Clonage instantané (Instant Voice Cloning) à partir de fichiers audio. Renvoie le voice_id.
export async function cloner({ nom, fichiers, description, debruiter }) {
  const form = new FormData();
  form.append("name", nom);
  if (description) form.append("description", description);
  form.append("remove_background_noise", debruiter ? "true" : "false");
  for (const f of fichiers) form.append("files", new Blob([readFileSync(f)]), basename(f));
  const rep = await fetch(`${api()}/voices/add`, { method: "POST", headers: entetes(), body: form });
  await verifier(rep, "clonage de la voix");
  const json = await rep.json();
  return json.voice_id;
}
