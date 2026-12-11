// Bibliothèque d'animations « virales » du gabarit tutoriel IA.
//
// Chaque procédé reprend une MÉTHODE observée chez les créateurs IA / productivité qui font le
// plus de vues (voir docs/veille-animations/), jamais leurs fichiers : tout est redessiné ici,
// aux couleurs de la marque.
//
// Activation dans tuto.json :
//   "animations": { "style": "viral", "transition": "glisse", ... }   → réglage global
//   "scenes": [ { ..., "animations": { "relances": false } } ]        → réglage d'une scène
//
// Toutes les fonctions renvoient des lignes GSAP (chaînes) à ajouter à la timeline de la
// scène, avec des temps RELATIFS au début de la scène. Règles HyperFrames respectées :
// fromTo explicites (seek dans les deux sens), aucun hasard, aucune répétition infinie,
// uniquement transformations, opacité et filtre.

const r3 = (n) => Math.round(n * 1000) / 1000;

// ── Préréglages ───────────────────────────────────────────────────────────
export const PROCEDES = {
  transition: "Entrée de chaque scène : fondu | glisse | zoom | flash",
  sous_titres: "Style des sous-titres : surligne | pop | karaoke | boite",
  majuscules: "Sous-titres en MAJUSCULES (true / false)",
  accroche_image_1: "Texte de l'accroche visible dès la 1re image (miniature, lecture sans le son)",
  secousse: "Secousse quand le temps « avant » est barré",
  coup_zoom: "Coup de zoom (punch-in) sur le moment clé : compteur, clic, mot-clé",
  relances: "Relance visuelle toutes les ~2 s : léger zoom avant / arrière de la scène",
  curseur: "Curseur qui voyage jusqu'au point cliqué puis clique",
  projecteur: "Projecteur : tout s'assombrit sauf la zone cliquée, cadrée en couleur d'accent",
  compteur: "Les chiffres (après, gain) défilent de 0 à leur valeur",
};

export const PRESETS = {
  // Le rendu d'origine du gabarit (PR 6) : calme, aucun effet ajouté.
  sobre: {
    transition: "fondu", sous_titres: "surligne", majuscules: false, accroche_image_1: false,
    secousse: false, coup_zoom: false, relances: false, curseur: false, projecteur: false, compteur: false,
  },
  // Tous les procédés de la veille du 11/12/2026.
  viral: {
    transition: "glisse", sous_titres: "surligne", majuscules: false, accroche_image_1: true,
    secousse: true, coup_zoom: true, relances: true, curseur: true, projecteur: true, compteur: true,
  },
};

const VALEURS = {
  transition: ["fondu", "glisse", "zoom", "flash"],
  sous_titres: ["surligne", "pop", "karaoke", "boite"],
};

export function reglages(globale = {}, scene = {}, avertir = () => {}) {
  const style = globale.style ?? "viral";
  if (!PRESETS[style]) avertir(`animations.style « ${style} » inconnu : « viral » utilisé (choix : ${Object.keys(PRESETS).join(", ")}).`);
  const { style: _s, ...g } = globale;
  const r = { ...(PRESETS[style] || PRESETS.viral), ...g, ...(scene || {}) };
  for (const cle of Object.keys({ ...g, ...(scene || {}) })) {
    if (!(cle in PROCEDES) && cle !== "projecteur_taille") avertir(`animations.${cle} : procédé inconnu (voir scripts/animations.mjs).`);
  }
  for (const [cle, choix] of Object.entries(VALEURS)) {
    if (!choix.includes(r[cle])) {
      avertir(`animations.${cle} = « ${r[cle]} » : valeurs possibles ${choix.join(", ")}. « ${PRESETS.sobre[cle]} » utilisé.`);
      r[cle] = PRESETS.sobre[cle];
    }
  }
  return r;
}

// ── Transitions (entrée de scène) ─────────────────────────────────────────
// La glissade alterne gauche / droite d'une scène à l'autre, avec un flou de vitesse.
export function entreeScene(sel, type, index) {
  if (type === "glisse") {
    const dx = index % 2 === 0 ? 240 : -240;
    return [`tl.fromTo("${sel}", { opacity: 0, x: ${dx}, filter: "blur(14px)" }, { opacity: 1, x: 0, filter: "blur(0px)", duration: 0.3, ease: "power3.out" }, 0);`];
  }
  if (type === "zoom") {
    return [`tl.fromTo("${sel}", { opacity: 0, scale: 1.3, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.34, ease: "expo.out" }, 0);`];
  }
  if (type === "flash") {
    return [
      `tl.fromTo("${sel}", { opacity: 1, scale: 1.07 }, { opacity: 1, scale: 1, duration: 0.3, ease: "power2.out" }, 0);`,
      `tl.fromTo("${sel}-flash", { opacity: 0.9 }, { opacity: 0, duration: 0.26, ease: "power1.out" }, 0);`,
    ];
  }
  return [`tl.fromTo("${sel}", { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.25, ease: "power2.out" }, 0);`];
}
export const flashHTML = (id) => `<div class="flash" id="${id}-flash"></div>`;

// ── Coup de zoom (punch-in) ───────────────────────────────────────────────
// Saut brusque à 107 % puis retour doux : l'œil est forcé de regarder le moment clé.
export function coupZoom(sel, t, force = 1.07) {
  return [
    `tl.fromTo("${sel}", { scale: 1 }, { scale: ${force}, duration: 0.1, ease: "power2.out", immediateRender: false }, ${r3(t)});`,
    `tl.fromTo("${sel}", { scale: ${force} }, { scale: 1, duration: 0.5, ease: "power2.inOut", immediateRender: false }, ${r3(t + 0.1)});`,
  ];
}

// ── Relances (pattern interrupts) ─────────────────────────────────────────
// Sur les Shorts, le visuel doit changer toutes les 2 s ou moins. Quand la capture est
// immobile, la « caméra » alterne entre 100 % et 103,5 % par petits coups de 0,22 s, centrés
// sous le titre pour que le badge et le titre ne remontent pas vers l'en-tête.
export function relances(sel, debut, fin, pas = 2.1) {
  const out = [];
  let t = debut;
  let k = 0;
  while (t + 0.5 < fin) {
    const de = k % 2 === 0 ? 1 : 1.035;
    const a = k % 2 === 0 ? 1.035 : 1;
    out.push(`tl.fromTo("${sel}", { scale: ${de} }, { scale: ${a}, duration: 0.22, ease: "power2.out", immediateRender: false }, ${r3(t)});`);
    t += pas;
    k++;
  }
  return out;
}

// ── Secousse ──────────────────────────────────────────────────────────────
export function secousse(sel, t) {
  const pas = [-16, 14, -10, 7, -3, 0];
  let prec = 0;
  return pas.map((x, i) => {
    const l = `tl.fromTo("${sel}", { x: ${prec} }, { x: ${x}, duration: 0.045, ease: "none", immediateRender: false }, ${r3(t + i * 0.045)});`;
    prec = x;
    return l;
  });
}

// ── Curseur qui voyage jusqu'au clic ──────────────────────────────────────
// Le curseur part du bas à droite de la carte, arrive 0,1 s avant le clic, s'enfonce, repart.
const FLECHE = `<svg viewBox="0 0 40 52" width="64" height="83"><path d="M3 3 L3 43 L13 33 L20 49 L28 45 L21 30 L35 30 Z" fill="#FFFFFF" stroke="#0B0A1F" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
export const curseurHTML = (id, x, y) => `<div class="curseur" id="${id}-curseur" style="left:${x}px;top:${y}px">${FLECHE}</div>`;
export function curseur(id, clic, carte) {
  const dx = r3(carte.l * 0.84 - clic.x);
  const dy = r3(carte.h * 0.94 - clic.y);
  const a = clic.a;
  const dep = Math.max(0.15, a - 0.85);
  return [
    `tl.fromTo("#${id}-curseur", { opacity: 0, x: ${dx}, y: ${dy} }, { opacity: 1, duration: 0.15 }, ${r3(dep)});`,
    `tl.fromTo("#${id}-curseur", { x: ${dx}, y: ${dy} }, { x: 0, y: 0, duration: ${r3(Math.max(0.3, a - 0.1 - dep))}, ease: "power2.inOut", immediateRender: false }, ${r3(dep)});`,
    `tl.fromTo("#${id}-curseur", { scale: 1 }, { scale: 0.8, duration: 0.08, ease: "power1.in", immediateRender: false }, ${r3(a)});`,
    `tl.fromTo("#${id}-curseur", { scale: 0.8 }, { scale: 1, duration: 0.16, ease: "back.out(3)", immediateRender: false }, ${r3(a + 0.08)});`,
  ];
}
export const finCurseur = (id, t) => `tl.fromTo("#${id}-curseur", { opacity: 1 }, { opacity: 0, duration: 0.25, immediateRender: false }, ${r3(t)});`;

// ── Projecteur ────────────────────────────────────────────────────────────
export const projecteurHTML = (id, x, y, l = 280, h = 150) =>
  `<div class="projecteur" id="${id}-projecteur" style="left:${r3(x - l / 2)}px;top:${r3(y - h / 2)}px;width:${l}px;height:${h}px"></div>`;
export function projecteur(id, a, fin) {
  const debut = Math.max(0.2, a - 0.4);
  return [
    `tl.fromTo("#${id}-projecteur", { opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, duration: 0.3, ease: "power3.out" }, ${r3(debut)});`,
    `tl.fromTo("#${id}-projecteur", { opacity: 1 }, { opacity: 0, duration: 0.3, immediateRender: false }, ${r3(Math.min(a + 1.2, fin - 0.35))});`,
  ];
}

// ── Compteur ──────────────────────────────────────────────────────────────
// « 40 min » → le nombre défile de 0 à 40. Sous 5, le défilement n'a pas d'intérêt : rien.
export function decouperNombre(texte) {
  const m = String(texte).match(/^(\D*?)(\d+)(.*)$/s);
  if (!m || Number(m[2]) < 5) return null;
  return { avant: m[1], n: Number(m[2]), apres: m[3] };
}
export function compteur(sel, n, t, duree = 0.6) {
  return [`tl.fromTo("${sel}", { innerText: 0 }, { innerText: ${n}, snap: { innerText: 1 }, duration: ${duree}, ease: "power2.out" }, ${r3(t)});`];
}

// ── Texte tapé (prompt qui s'écrit) ───────────────────────────────────────
// Chaque caractère est déjà à sa place (opacité 0) : la mise en page ne bouge pas pendant la frappe.
export function frappeHTML(id, texte, esc) {
  const car = [...texte].map((c, i) => `<span class="fr-c" id="${id}-fr-${i}">${c === " " ? " " : esc(c)}</span>`).join("");
  return `<div class="frappe" id="${id}-frappe"><div class="frappe-label">Prompt</div><div class="frappe-texte">${car}<span class="fr-curseur" id="${id}-fr-cur"></span></div></div>`;
}
export function frappe(id, texte, debut, fin, clic) {
  const n = [...texte].length;
  const vitesse = Math.min(0.04, Math.max(0.012, (Math.min(2.6, fin - debut - 0.8)) / n));
  const out = [`tl.fromTo("#${id}-frappe", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, ${r3(debut - 0.3)});`];
  for (let i = 0; i < n; i++) out.push(`tl.fromTo("#${id}-fr-${i}", { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: true }, ${r3(debut + i * vitesse)});`);
  // Curseur de frappe : clignote après la frappe (3 cycles, fini).
  const finFrappe = debut + n * vitesse;
  out.push(`tl.fromTo("#${id}-fr-cur", { opacity: 1 }, { opacity: 0, duration: 0.3, yoyo: true, repeat: 5, ease: "steps(1)", immediateRender: false }, ${r3(finFrappe)});`);
  // La bulle s'efface juste avant le clic pour laisser voir le bouton cliqué.
  if (clic !== undefined) out.push(`tl.fromTo("#${id}-frappe", { opacity: 1 }, { opacity: 0, y: 0, duration: 0.25, immediateRender: false }, ${r3(Math.max(finFrappe + 0.4, clic - 0.55))});`);
  return out;
}

// ── Autocollant emoji ─────────────────────────────────────────────────────
export const emojiHTML = (id, emoji, esc) => `<div class="emoji" id="${id}-emoji">${esc(emoji)}</div>`;
export function emoji(id, t) {
  return [
    `tl.fromTo("#${id}-emoji", { opacity: 0, scale: 0.2, rotation: -40 }, { opacity: 1, scale: 1, rotation: 10, duration: 0.45, ease: "back.out(2.6)" }, ${r3(t)});`,
    `tl.fromTo("#${id}-emoji", { rotation: 10 }, { rotation: -6, duration: 0.5, yoyo: true, repeat: 3, ease: "sine.inOut", immediateRender: false }, ${r3(t + 0.45)});`,
  ];
}

// ── CSS de la bibliothèque ────────────────────────────────────────────────
// Emoji : police couleur du système (Noto sur Linux, Apple sur Mac, Segoe sur Windows), sans fichier embarqué.
export const CSS_ANIMATIONS = (L) => `
  @font-face { font-family: "Emoji Systeme"; src: local("Noto Color Emoji"), local("Apple Color Emoji"), local("Segoe UI Emoji"); }
  .cam, .coup { position: absolute; inset: 0; transform-origin: 50% 62%; }
  .flash { position: absolute; inset: -40px; background: #fff; opacity: 0; pointer-events: none; }
  .curseur { position: absolute; width: 0; height: 0; opacity: 0; transform-origin: 0 0; z-index: 4; }
  .curseur svg { position: absolute; left: -6px; top: -4px; filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.45)); }
  .projecteur { position: absolute; border-radius: 30px; border: 7px solid var(--accent); box-shadow: 0 0 0 3000px rgba(8, 7, 26, 0.58); opacity: 0; z-index: 3; }
  .frappe { position: absolute; left: ${L.marge + 28}px; right: ${L.marge + 28}px; top: ${L.carteY + L.carteH - 250}px; padding: 26px 32px 30px; border-radius: 30px; background: var(--fond-2); border: 4px solid var(--accent); box-shadow: 0 30px 70px rgba(0, 0, 0, 0.55); opacity: 0; }
  .frappe-label { font-family: var(--titre); font-weight: 800; font-size: 28px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent); margin-bottom: 8px; }
  .frappe-texte { font-size: 40px; font-weight: 600; line-height: 1.25; color: var(--texte); }
  .fr-c { opacity: 0; }
  .fr-curseur { display: inline-block; width: 4px; height: 42px; margin-left: 4px; vertical-align: -6px; background: var(--accent); opacity: 0; }
  .emoji { position: absolute; right: ${L.marge - 34}px; top: ${L.carteY - 66}px; font-size: 116px; z-index: 5; line-height: 1; font-family: "Emoji Systeme", sans-serif; opacity: 0; }
  .accroche-emoji { font-size: 130px; line-height: 1.1; margin-bottom: 10px; font-family: "Emoji Systeme", sans-serif; opacity: 0; }`;

// ── Sous-titres : variantes ───────────────────────────────────────────────
export const CSS_SOUS_TITRES = {
  surligne: `.st-mot.actif { color: var(--fond); background: var(--accent); box-shadow: 0 0 0 10px var(--accent); text-shadow: none; }`,
  pop: `.st-mot.actif { color: var(--accent); }`,
  karaoke: `.st-mot { color: color-mix(in srgb, var(--texte) 45%, var(--fond)); } .st-mot.actif { color: var(--accent); } .st-mot.dit { color: var(--texte); }`,
  boite: `.st-ligne { background: color-mix(in srgb, var(--fond) 88%, transparent); padding: 14px 30px 20px; border-radius: 26px; } .st-mot { text-shadow: none; } .st-mot.actif { color: var(--accent); }`,
};
// Style « pop » : le mot prononcé grossit à 118 % puis revient.
export function popMot(sel, debut, fin) {
  return [
    `tl.fromTo("${sel}", { scale: 1 }, { scale: 1.18, duration: 0.1, ease: "back.out(3)", immediateRender: false }, ${r3(debut)});`,
    `tl.fromTo("${sel}", { scale: 1.18 }, { scale: 1, duration: 0.12, ease: "power2.out", immediateRender: false }, ${r3(Math.max(debut + 0.1, fin))});`,
  ];
}
