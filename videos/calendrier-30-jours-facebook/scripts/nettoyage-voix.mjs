// Nettoyage automatique d'une voix off : souffles, pauses irrégulières, volume.
//
// 1. Découpe le signal en trames de 10 ms et mesure leur énergie (dB) et leur
//    taux de passage par zéro (un souffle est un bruit large bande : faible
//    énergie, beaucoup de passages par zéro).
// 2. Repère les zones de parole. Une zone courte, faible et bruitée est un
//    souffle : elle est traitée comme un silence.
// 3. Remplace chaque silence intérieur par une pause de durée fixe : courte
//    entre deux groupes de mots, longue après une vraie pause de phrase.
//    Si le texte est fourni, ses signes de ponctuation donnent le nombre de pauses
//    longues (. ? ! : ;) et moyennes (,) : elles vont aux plus grands silences.
//    Début et fin coupés net. Fondus de 8 ms à chaque coupe (aucun clic).
//    Les bouts de son isolés de moins de 80 ms en début ou en fin (attaque coupée) sont retirés.
//    Option coupes : zones rendues silencieuses avant tout (hésitations repérées par verifier-voix.mjs).
// 4. Accélère si demandé (tempo, hauteur conservée) et normalise le volume (loudnorm, -16 LUFS, crête -1,5 dB).
//
// Utilisable seul : node scripts/nettoyage-voix.mjs entree.(wav|mp3|ogg) sortie.wav [--rapport]

import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REGLAGES_NETTOYAGE = {
  taux: 24000, // Hz, format de sortie (mono)
  trame: 0.01, // s
  seuilRelatif: 16, // dB sous l'énergie médiane de la parole = silence
  fusion: 0.09, // s : un trou plus court est intérieur à un mot, on le garde
  souffleMax: 0.7, // s : durée max d'un souffle
  souffleSousMediane: 2, // dB : zone courte qui ne dépasse pas médiane + 2 dB = souffle ou bruit
  souffleBruiteSousMediane: 6, // dB : idem jusqu'à +6 dB si la zone est bruitée (souffle)
  souffleZcr: 0.15, // passages par zéro par échantillon au-delà desquels c'est du bruit
  pauseCourte: 0.1, // s : respiration de la voix au milieu d'un groupe de mots
  pauseVirgule: 0.18, // s : virgule
  pauseLongue: 0.32, // s : point, deux-points, point d'interrogation
  seuilPauseLongue: 0.38, // s : silence d'origine au-delà duquel la pause est « longue »
  parasiteMax: 0.08, // s : un bout de son isolé en début ou fin de prise (attaque coupée, clic) est retiré
  marge: 0.03, // s gardées autour de la parole pour ne pas couper les attaques et finales
  fondu: 0.008, // s
  lufs: -16,
  tempo: 1, // accélération finale sans changement de hauteur (au-delà de la limite 1,2 d'ElevenLabs)
};

export function lire(fichier, taux) {
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", fichier, "-ac", "1", "-ar", String(taux), "-f", "f32le", "-"], {
    maxBuffer: 1 << 30,
  });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}

function ecrire(echantillons, fichier, taux, lufs, tempo = 1) {
  // atempo accélère sans changer la hauteur : le timbre est conservé.
  const acc = tempo && tempo !== 1 ? `atempo=${tempo},` : "";
  const buf = Buffer.from(echantillons.buffer, echantillons.byteOffset, echantillons.byteLength);
  execFileSync(
    "ffmpeg",
    ["-v", "error", "-y", "-f", "f32le", "-ar", String(taux), "-ac", "1", "-i", "-",
      "-af", `${acc}loudnorm=I=${lufs}:TP=-1.5:LRA=9,aresample=${taux}`, "-ar", String(taux), "-ac", "1", fichier],
    { input: buf, maxBuffer: 1 << 30 },
  );
}

const db = (x) => 20 * Math.log10(x + 1e-9);

// Renvoie les segments de parole [debut, fin] en secondes, souffles exclus.
export function segmentsParole(x, taux, R = REGLAGES_NETTOYAGE) {
  const n = Math.round(R.trame * taux);
  const nb = Math.floor(x.length / n);
  const energie = new Float64Array(nb);
  const zcr = new Float64Array(nb);
  for (let t = 0; t < nb; t++) {
    let s = 0;
    let z = 0;
    for (let i = t * n; i < (t + 1) * n; i++) {
      s += x[i] * x[i];
      if (i > t * n && (x[i] >= 0) !== (x[i - 1] >= 0)) z++;
    }
    energie[t] = db(Math.sqrt(s / n));
    zcr[t] = z / n;
  }
  // Niveau de parole de référence : médiane des trames au-dessus du plancher de bruit.
  const tri = [...energie].sort((a, b) => a - b);
  const plancher = tri[Math.floor(tri.length * 0.1)];
  const actives = tri.filter((e) => e > plancher + 12);
  const mediane = actives.length ? actives[Math.floor(actives.length / 2)] : tri[Math.floor(tri.length / 2)];
  const seuil = mediane - R.seuilRelatif;

  // Zones au-dessus du seuil.
  let zones = [];
  let debut = -1;
  for (let t = 0; t <= nb; t++) {
    const actif = t < nb && energie[t] > seuil;
    if (actif && debut < 0) debut = t;
    if (!actif && debut >= 0) {
      zones.push([debut, t]);
      debut = -1;
    }
  }
  // Fusion des trous intérieurs aux mots.
  const fusion = Math.round(R.fusion / R.trame);
  const fusionnees = [];
  for (const z of zones) {
    const der = fusionnees[fusionnees.length - 1];
    if (der && z[0] - der[1] < fusion) der[1] = z[1];
    else fusionnees.push([...z]);
  }
  // Souffles : zone courte, nettement plus faible que la parole et bruitée.
  let souffles = 0;
  zones = fusionnees.filter(([a, b]) => {
    const duree = (b - a) * R.trame;
    if (duree > R.souffleMax) return true;
    let max = -Infinity;
    let z = 0;
    for (let t = a; t < b; t++) {
      max = Math.max(max, energie[t]);
      z += zcr[t];
    }
    // Mesures sur les prises de Joel : la parole voisée culmine 6 à 15 dB au-dessus de la médiane,
    // les souffles restent sous +2 dB, ou sous +6 dB avec beaucoup de passages par zéro.
    const faible = max < mediane + R.souffleSousMediane;
    const bruite = z / (b - a) > R.souffleZcr && max < mediane + R.souffleBruiteSousMediane;
    const estSouffle = faible || bruite;
    if (estSouffle) {
      souffles++;
      return false;
    }
    return true;
  });
  if (process.env.NETTOYAGE_DEBUG) {
    for (const [a, b] of fusionnees) {
      let max = -Infinity, z = 0;
      for (let t = a; t < b; t++) { max = Math.max(max, energie[t]); z += zcr[t]; }
      console.error(`${(a * R.trame).toFixed(2)}-${(b * R.trame).toFixed(2)} dur ${((b - a) * R.trame).toFixed(2)} max ${(max - mediane).toFixed(1)} zcr ${(z / (b - a)).toFixed(3)}`);
    }
  }
  return { segments: zones.map(([a, b]) => [a * R.trame, b * R.trame]), souffles, mediane, seuil };
}

// Nettoie un fichier. Renvoie un petit rapport chiffré.
export function nettoyerVoix(entree, sortie, reglages = {}) {
  const R = { ...REGLAGES_NETTOYAGE, ...reglages };
  const x = lire(entree, R.taux);
  const dureeAvant = x.length / R.taux;
  // Zones à taire avant tout (hésitations, « e » muet traîné : voir verifier-voix.mjs).
  for (const [a, b] of R.coupes || []) x.fill(0, Math.max(0, Math.round(a * R.taux)), Math.min(x.length, Math.round(b * R.taux)));
  const { segments: bruts, souffles } = segmentsParole(x, R.taux, R);
  // Bouts isolés très courts en début ou en fin de prise : attaque coupée par la synthèse, clic.
  const segments = [...bruts];
  let parasites = 0;
  while (segments.length > 1 && segments[segments.length - 1][1] - segments[segments.length - 1][0] < R.parasiteMax) { segments.pop(); parasites++; }
  while (segments.length > 1 && segments[0][1] - segments[0][0] < R.parasiteMax) { segments.shift(); parasites++; }
  if (!segments.length) throw new Error(`Aucune parole détectée dans ${entree}`);

  // Durée cible de chaque silence intérieur.
  const trous = segments.slice(1).map((s, k) => s[0] - segments[k][1]);
  let cibles;
  if (R.texte) {
    const corps = R.texte.trim().replace(/[.!?…]+$/, "");
    const fortes = (corps.match(/[.!?:;…]/g) || []).length;
    const virgules = (corps.match(/,/g) || []).length;
    const ordre = trous.map((t, k) => [t, k]).sort((a, b) => b[0] - a[0]);
    cibles = new Array(trous.length).fill(R.pauseCourte);
    ordre.forEach(([, k], rang) => {
      if (rang < fortes) cibles[k] = R.pauseLongue;
      else if (rang < fortes + virgules) cibles[k] = R.pauseVirgule;
    });
  } else cibles = trous.map((t) => (t >= R.seuilPauseLongue ? R.pauseLongue : R.pauseVirgule));

  const morceaux = [];
  const pauses = [];
  const silence = (s) => new Float32Array(Math.round(s * R.taux));
  const f = Math.round(R.fondu * R.taux);
  for (let k = 0; k < segments.length; k++) {
    const [a, b] = segments[k];
    const i0 = Math.max(0, Math.round((a - R.marge) * R.taux));
    const i1 = Math.min(x.length, Math.round((b + R.marge) * R.taux));
    const m = x.slice(i0, i1);
    for (let i = 0; i < f && i < m.length; i++) {
      m[i] *= i / f;
      m[m.length - 1 - i] *= i / f;
    }
    morceaux.push(m);
    if (k < segments.length - 1) {
      const trou = trous[k];
      const p = cibles[k];
      pauses.push([trou, p]);
      morceaux.push(silence(p));
    }
  }
  const total = morceaux.reduce((s, m) => s + m.length, 0);
  const y = new Float32Array(total);
  let o = 0;
  for (const m of morceaux) {
    y.set(m, o);
    o += m.length;
  }
  ecrire(y, sortie, R.taux, R.lufs, R.tempo);
  const ecarts = pauses.map(([t]) => t);
  return {
    duree_avant_s: +dureeAvant.toFixed(2),
    duree_apres_s: +(total / R.taux / (R.tempo || 1)).toFixed(2),
    souffles_retires: souffles,
    parasites_retires: parasites,
    pauses: pauses.length,
    pause_min_avant_s: ecarts.length ? +Math.min(...ecarts).toFixed(2) : 0,
    pause_max_avant_s: ecarts.length ? +Math.max(...ecarts).toFixed(2) : 0,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [entree, sortie] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!entree || !sortie) {
    console.error("Usage : node scripts/nettoyage-voix.mjs entree.ogg sortie.wav");
    process.exit(1);
  }
  console.log(JSON.stringify(nettoyerVoix(entree, sortie), null, 2));
}
