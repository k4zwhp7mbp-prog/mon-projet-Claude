// Contrôle d'une prise de voix par transcription (ElevenLabs Scribe).
//
// 1. transcrire(fichier) : mots horodatés de la prise (cache NN.mots-*.json par empreinte du fichier,
//    une prise n'est transcrite qu'une fois).
// 2. coupesHesitations(mots, x, taux) : zones à rendre silencieuses avant le nettoyage
//    - les hésitations (« euh », « heu », « hum »…) et les bruits marqués par Scribe ;
//    - le « e » muet traîné en fin de phrase (« programme-euh ») : sur le dernier mot d'une phrase qui
//      finit par une consonne suivie d'un e muet, on cherche le creux d'énergie de la dernière
//      consonne ; si une voyelle tenue d'au moins 0,12 s suit ce creux, elle est coupée.
// 3. alignerMots(texte, mots) : temps réels de chaque mot du texte, pour caler les sous-titres.
//
// Sans clé ElevenLabs ou sans réseau, les fonctions renvoient null et le générateur garde
// l'ancien comportement (nettoyage seul, sous-titres estimés).

import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

export const HESITATIONS = /^(e+u+h+|h+e+u+h*|e+h+|h+u+m+|h+m+|m+h+|u+h+m*|b+a+h+|b+e+n+)$/i;
const MUET = /[bcdfgjklmnpqrstvz]{1,2}es?$/i; // programme, page, complète, posts non (pas de e)

const norm = (m) =>
  m.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9']/g, "");

export async function transcrire(fichier, cache) {
  const octets = readFileSync(fichier);
  const empreinte = createHash("md5").update(octets).digest("hex").slice(0, 12);
  if (cache && existsSync(cache)) {
    const c = JSON.parse(readFileSync(cache, "utf8"));
    if (c.empreinte === empreinte) return c.mots;
  }
  const cle = process.env.ELEVENLABS_API_KEY;
  if (!cle && process.env.ELEVENLABS_SECRET_RESEAU !== "1") return null;
  const form = new FormData();
  form.append("model_id", "scribe_v1");
  form.append("language_code", "fra");
  form.append("tag_audio_events", "true");
  form.append("timestamps_granularity", "word");
  form.append("file", new Blob([octets], { type: "audio/wav" }), "voix.wav");
  let rep;
  try {
    rep = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: cle ? { "xi-api-key": cle } : {}, body: form });
  } catch {
    return null;
  }
  if (!rep.ok) return null;
  const d = await rep.json();
  const mots = (d.words || [])
    .filter((w) => w.type !== "spacing")
    .map((w) => ({ texte: w.text, type: w.type, debut: w.start, fin: w.end }));
  if (cache) writeFileSync(cache, JSON.stringify({ empreinte, mots }));
  return mots;
}

function energies(x, taux, a, b, trame = 0.01) {
  const n = Math.round(trame * taux);
  const out = [];
  for (let i = Math.round(a * taux); i + n <= Math.min(x.length, Math.round(b * taux)); i += n) {
    let s = 0;
    for (let k = i; k < i + n; k++) s += x[k] * x[k];
    out.push(20 * Math.log10(Math.sqrt(s / n) + 1e-9));
  }
  return out;
}

// Renvoie { coupes: [[debut, fin]...], hesitations: [...], schwas: [...] } en secondes.
export function coupesHesitations(mots, x, taux) {
  const coupes = [];
  const hesitations = [];
  const schwas = [];
  const vrais = mots.filter((w) => w.type === "word" && norm(w.texte));
  for (const w of mots) {
    const t = norm(w.texte);
    if (w.type === "audio_event" || (w.type === "word" && HESITATIONS.test(t))) {
      coupes.push([w.debut - 0.02, w.fin + 0.02]);
      hesitations.push(`${w.texte} (${w.debut.toFixed(2)} s)`);
    }
  }
  vrais.forEach((w, i) => {
    const finPhrase = i === vrais.length - 1 || /[.!?…]$/.test(w.texte);
    const brut = w.texte.replace(/[.!?…,;:»"]+$/, "");
    if (!finPhrase || !MUET.test(brut) || HESITATIONS.test(norm(brut))) return;
    // Dernière syllabe : on cherche, après le premier quart du mot, un creux (consonne finale)
    // suivi d'une zone voisée tenue : c'est le « euh » ajouté par la synthèse.
    const fin = Math.min(w.fin + 0.15, x.length / taux);
    const debut = w.debut + (w.fin - w.debut) * 0.25;
    const e = energies(x, taux, debut, fin);
    if (e.length < 15) return;
    const max = Math.max(...e);
    let creux = -1;
    for (let k = 2; k < e.length - 12; k++) {
      const apres = e.slice(k + 1, k + 13);
      const tenue = apres.filter((v) => v > max - 14).length >= 12;
      if (e[k] < max - 6 && e[k] <= e[k - 1] && e[k] <= e[k + 1] && tenue) creux = k;
    }
    if (creux < 0) return;
    const coupe = debut + (creux + 2) * 0.01;
    coupes.push([coupe, fin]);
    schwas.push(`${brut} (${coupe.toFixed(2)} s)`);
  });
  return { coupes, hesitations, schwas };
}

// Aligne les mots du texte (découpés comme les sous-titres) sur les mots transcrits.
// Renvoie un tableau { debut, fin } de même longueur que motsTexte, ou null si l'écart est trop grand.
export function alignerMots(motsTexte, mots) {
  const t = mots.filter((w) => w.type === "word" && norm(w.texte) && !HESITATIONS.test(norm(w.texte)));
  if (!t.length) return null;
  const n = motsTexte.length;
  if (Math.abs(t.length - n) > Math.max(1, n * 0.2)) return null;
  // Programmation dynamique simple (Levenshtein sur les mots) pour suivre les écarts éventuels.
  const a = motsTexte.map(norm);
  const b = t.map((w) => norm(w.texte));
  const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= b.length; j++)
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 0.6));
  const lien = new Array(n).fill(-1);
  let i = n, j = b.length;
  while (i > 0 && j > 0) {
    if (D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 0.6)) { lien[i - 1] = j - 1; i--; j--; }
    else if (D[i][j] === D[i - 1][j] + 1) i--;
    else j--;
  }
  // Mots du texte sans correspondant : interpolés entre leurs voisins.
  const res = lien.map((k) => (k >= 0 ? { debut: t[k].debut, fin: t[k].fin } : null));
  for (let k = 0; k < n; k++) {
    if (res[k]) continue;
    const p = res.slice(0, k).reverse().find(Boolean);
    const s = res.slice(k + 1).find(Boolean);
    const d = p ? p.fin : s ? s.debut - 0.2 : 0;
    const f = s ? s.debut : d + 0.2;
    res[k] = { debut: d, fin: Math.max(d + 0.05, f) };
  }
  return res;
}

// Prononciation : mots du texte que la transcription n'a pas reconnus à l'identique.
// Un mot mal transcrit est un mot qu'un auditeur risque de mal entendre.
// Les nombres sont ignorés (« 30 » peut être transcrit « trente »).
export function ecartsPrononciation(motsTexte, mots) {
  const t = mots.filter((w) => w.type === "word" && norm(w.texte) && !HESITATIONS.test(norm(w.texte)));
  const a = motsTexte.map(norm).filter(Boolean);
  const b = t.map((w) => norm(w.texte));
  const n = a.length;
  const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= b.length; j++)
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 0.6));
  const ecarts = [];
  let i = n, j = b.length;
  while (i > 0 && j > 0) {
    if (D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 0.6)) {
      if (a[i - 1] !== b[j - 1]) ecarts.push({ attendu: a[i - 1], entendu: b[j - 1] });
      i--; j--;
    } else if (D[i][j] === D[i - 1][j] + 1) { ecarts.push({ attendu: a[i - 1], entendu: "" }); i--; }
    else j--;
  }
  while (i > 0) { ecarts.push({ attendu: a[i - 1], entendu: "" }); i--; }
  const nombre = (m) => /\d/.test(m) || /^(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|vingt|trente|quarante|cinquante|cent|mille)$/.test(m);
  // Homophones probables : même mot à une finale muette près (prêt / prêts, post / poste, Kol / cole).
  const racine = (m) => m.replace(/^c/, "k").replace(/[estx]+$/, "");
  return ecarts.reverse().filter((e) => !(nombre(e.attendu) || nombre(e.entendu)) && !(e.entendu && racine(e.attendu) === racine(e.entendu)));
}
