// Moteur de règles du jeu V8, à jour des règles V9. Aucun affichage ici : jouer(etat, joueur, action) rend un nouvel état ou lève une erreur.
if (typeof require !== "undefined" && typeof ARTISTES === "undefined") Object.assign(globalThis, require("./donnees.js"));

const REGLAGES = {
  // [lignes, colonnes, artistes fiables, artistes à fort tempérament]
  clairiere: { 2: [3, 3, 6, 3], 3: [3, 4, 9, 3], 4: [4, 4, 12, 4], 5: [4, 5, 15, 5] },
  journees: 3,
  tours: 3,
  equilibre: [0, 0, 1, 2], // points selon le nombre de peuples
  prixDuPublic: 1,
  disponibilite: 2, // artistes distincts visés par joueur qui recherche un même talent principal
};

const LETTRES = ["G", "C", "P"];
const copie = (x) => JSON.parse(JSON.stringify(x));

// Le tirage vit dans l'état : tous les écrans obtiennent le même (mulberry32)
function hasard(e) {
  e.graine = (e.graine + 0x6d2b79f5) | 0;
  let t = Math.imul(e.graine ^ (e.graine >>> 15), 1 | e.graine);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function melanger(e, liste) {
  const l = liste.slice();
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(hasard(e) * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/* ---------- Mise en place ---------- */
function missions(e, n) {
  const l = n === 3 ? CYCLES[Math.floor(hasard(e) * CYCLES.length)]
    : n === 5 ? melanger(e, NAINS.map((_, i) => i)).slice(0, 5)
      : melanger(e, COUPLES).slice(0, n / 2).flat();
  return melanger(e, l);
}
function nouvellePartie(joueurs, graine) {
  const n = joueurs.length;
  if (n < 2 || n > 5) throw new Error("Il faut 2 à 5 joueurs.");
  const e = { n, graine: graine | 0, phase: "jeu", jour: 0, journal: [], bilans: [], reveles: [] };
  const nains = missions(e, n);
  e.joueurs = joueurs.map((j, i) => ({ id: j.id, nom: j.nom, nain: nains[i], perf: 0, equi: 0, pop: 0 }));
  const ids = ARTISTES.map((_, i) => i);
  e.fiables = melanger(e, ids.filter((i) => !ARTISTES[i].vedette));
  e.vedettes = melanger(e, ids.filter((i) => ARTISTES[i].vedette));
  e.pioche = melanger(e, Object.entries(TEMPERAMENTS).flatMap(([k, t]) => Array(t.nb).fill(k)));
  installerJournee(e);
  return e;
}

function installerJournee(e) {
  const [lignes, colonnes, nf, nv] = REGLAGES.clairiere[e.n];
  e.jour++;
  Object.assign(e, { lignes, colonnes, tour: 1, rang: 0, attente: null, reveles: [] });
  const tirer = () => { e.grille = melanger(e, [...e.fiables.splice(0, nf), ...e.vedettes.splice(0, nv)]); };
  tirer();
  // Disponibilité : un seul nouveau tirage si un talent recherché est trop rare et s'il reste des cartes en pioche
  const rares = talentsRares(e);
  if (rares.length && e.fiables.length + e.vedettes.length) {
    e.fiables = melanger(e, [...e.fiables, ...e.grille.filter((i) => !ARTISTES[i].vedette)]);
    e.vedettes = melanger(e, [...e.vedettes, ...e.grille.filter((i) => ARTISTES[i].vedette)]);
    tirer();
    noter(e, null, `Trop peu d'artistes en ${rares.map((t) => TALENTS[t].nom).join(" et ")} : la clairière a été tirée une seconde fois.`);
  }
  e.gemmes = Array(e.grille.length).fill(null); // numéro de gemme : joueur × 3 + tour
  e.modifs = e.grille.map(() => ({ G: 0, C: 0, P: 0 }));
  e.peuples = e.grille.map(() => null); // jetons Peuple (Métamorphe), jusqu'au décompte
  e.astres = e.grille.map(() => 0); // étoiles gagnées (Étoile montante)
  // tempéraments[c] = { carte, joue } ; le jour 3 ils sont attribués d'avance, dans l'ordre de la grille
  e.temperaments = e.grille.map((id) => (e.jour === 3 && ARTISTES[id].vedette ? { carte: e.pioche.shift(), joue: false } : null));
  const totaux = e.joueurs.map(scoreDe), mini = Math.min(...totaux);
  const candidats = totaux.map((_, i) => i).filter((i) => e.jour === 1 || totaux[i] === mini);
  e.premier = candidats[Math.floor(hasard(e) * candidats.length)];
  e.actif = e.premier;
  noter(e, null, `Journée ${e.jour} : ${JOURNEES[e.jour - 1].nom.toLowerCase()}. ${e.joueurs[e.premier].nom} commence.`);
}

// Talents principaux que trop peu d'artistes de la clairière possèdent
const talentsRares = (e) => LETTRES.filter((t) => e.grille.filter((i) => ARTISTES[i].talents.includes(t)).length < REGLAGES.disponibilite * e.joueurs.filter((j) => NAINS[j.nain].plus === t).length);

/* ---------- Lecture de l'état ---------- */
const scoreDe = (j) => j.perf + j.equi;
const artiste = (e, c) => ARTISTES[e.grille[c]];
const peupleDe = (e, c) => e.peuples?.[c] || artiste(e, c).peuple;
const proprio = (e, c) => (e.gemmes[c] === null ? null : Math.floor(e.gemmes[c] / 3));
// Qui décide maintenant : le joueur dont c'est le tour, ou le propriétaire de la gemme arrivée sur la vedette qui se révèle
const aLaMain = (e) => (e.attente ? proprio(e, e.attente.c) : e.actif);
const noter = (e, joueur, texte) => e.journal.push({ joueur, texte, jour: e.jour });
const casesLibres = (e) => e.grille.map((_, c) => c).filter((c) => e.gemmes[c] === null);
const troupeDe = (e, i) => e.grille.map((_, c) => c).filter((c) => proprio(e, c) === i);

function voisins(e, c) {
  const l = Math.floor(c / e.colonnes), k = c % e.colonnes;
  return [[l - 1, k], [l, k - 1], [l, k + 1], [l + 1, k]]
    .filter(([a, b]) => a >= 0 && a < e.lignes && b >= 0 && b < e.colonnes).map(([a, b]) => a * e.colonnes + b);
}

function talentsDe(e, c) {
  const t = { ...e.modifs[c] };
  for (const k of artiste(e, c).talents) t[k]++;
  return t;
}
const ETOILES_MAX = 2;
const etoilesDe = (e, c) => artiste(e, c).etoiles + (e.astres?.[c] || 0);
const possedes = (e, c) => LETTRES.filter((t) => talentsDe(e, c)[t] > 0);

// Sauver le spectacle : sans talent complémentaire, trois symboles du talent principal rapportent 1 point
const pointsPerf = (plus, moins) => (!moins ? (plus >= 3 ? 1 : 0) : !plus ? 0 : Math.max(0, Math.min(3, plus - moins)));
function evaluer(e, i) {
  const nain = NAINS[e.joueurs[i].nain], cases = troupeDe(e, i), talents = { G: 0, C: 0, P: 0 };
  for (const c of cases) { const u = talentsDe(e, c); for (const k of LETTRES) talents[k] += u[k]; }
  const peuples = new Set(cases.map((c) => peupleDe(e, c))).size;
  return { talents, plus: talents[nain.plus], moins: talents[nain.moins], peuples, perf: pointsPerf(talents[nain.plus], talents[nain.moins]), equi: REGLAGES.equilibre[peuples], pop: cases.reduce((s, c) => s + etoilesDe(e, c), 0) };
}

// Tout artiste libre, y compris une vedette quittée par sa gemme (elle ne se redéclenche pas)
const recrutables = (e) => (e.phase !== "jeu" || e.attente ? [] : casesLibres(e));

// Tempérament que déclencherait un recrutement : clé de carte, "?" si inconnu, null si aucun
function temperamentPrevu(e, c) {
  if (!artiste(e, c).vedette) return null;
  const t = e.temperaments[c];
  if (t) return t.joue ? null : t.carte;
  // Jour 2 : la carte suivante ne se retourne qu'une fois l'effet en cours appliqué
  return e.jour === 2 && !e.attente ? e.pioche[0] : "?";
}

/* ---------- Tempéraments : tous les choix complets possibles ---------- */
function choix(e, carte, c) {
  const siens = possedes(e, c), v = voisins(e, c);
  switch (carte) {
    case "perfectionniste": return siens.map((talent) => ({ talent }));
    case "touche": return LETTRES.filter((t) => !siens.includes(t)).map((talent) => ({ talent }));
    case "reconversion": return siens.flatMap((soi) => LETTRES.filter((t) => t !== soi).map((talent) => ({ soi, talent })));
    case "mentor": case "don": return siens.flatMap((talent) => v.map((cible) => ({ talent, cible })));
    case "voleur": return v.flatMap((cible) => possedes(e, cible).map((talent) => ({ cible, talent })));
    case "saboteur": {
      // Deux opérations indépendantes : si l'une est impossible, l'autre s'applique quand même
      const autres = v.flatMap((cible) => possedes(e, cible).map((talent) => ({ cible, talent })));
      if (!siens.length) return autres;
      return siens.flatMap((soi) => (autres.length ? autres.map((o) => ({ soi, ...o })) : [{ soi }]));
    }
    case "magnetique": {
      const autres = e.gemmes.map((_, k) => k).filter((k) => e.gemmes[k] !== null && k !== c);
      return autres.flatMap((source) => v.filter((k) => k !== source).map((cible) => ({ source, cible })));
    }
    case "bagarreur": {
      const pousser = (x) => Object.keys(SENS).filter((sens) => rangee(e, x, sens)).map((sens) => ({ source: x, sens }));
      const voisines = v.filter((k) => e.gemmes[k] !== null).flatMap(pousser);
      // À défaut d'une gemme voisine que l'on puisse pousser, celle de la vedette
      return voisines.length ? voisines : pousser(c).map(({ sens }) => ({ sens }));
    }
    case "metamorphe": return Object.keys(PEUPLES).filter((p) => p !== peupleDe(e, c)).map((peuple) => ({ peuple }));
    case "passe": return e.gemmes.map((_, k) => k).filter((k) => ![null, proprio(e, c)].includes(proprio(e, k))).map((cible) => ({ cible }));
    case "farandole": return Object.keys(SENS).map((sens) => ({ sens }));
    default: return [];
  }
}

// [colonne ?, pas, texte]
const SENS = { gauche: [false, -1, "vers la gauche"], droite: [false, 1, "vers la droite"], haut: [true, -1, "vers le haut"], bas: [true, 1, "vers le bas"] };

// Bagarreur : cases des gemmes qui se suivent depuis x dans ce sens, ou null si le bord arrive avant une case libre
function rangee(e, x, sens) {
  const [colonne, pas] = SENS[sens], l = [];
  let lig = Math.floor(x / e.colonnes), col = x % e.colonnes;
  for (;; colonne ? (lig += pas) : (col += pas)) {
    if (lig < 0 || lig >= e.lignes || col < 0 || col >= e.colonnes) return null;
    const k = lig * e.colonnes + col;
    l.push(k);
    if (e.gemmes[k] === null) return l;
  }
}

function appliquerEffet(e, carte, c, a) {
  const nom = (k) => artiste(e, k).nom, T = (t) => TALENTS[t].nom;
  const plus = (k, t) => e.modifs[k][t]++, moins = (k, t) => e.modifs[k][t]--;
  switch (carte) {
    case "perfectionniste": case "touche": plus(c, a.talent); return `${nom(c)} gagne ${T(a.talent)}.`;
    case "reconversion": moins(c, a.soi); plus(c, a.talent); return `${nom(c)} abandonne ${T(a.soi)} pour ${T(a.talent)}.`;
    case "mentor": plus(a.cible, a.talent); return `${nom(a.cible)} gagne ${T(a.talent)}.`;
    case "don": moins(c, a.talent); plus(a.cible, a.talent); return `${nom(c)} donne ${T(a.talent)} à ${nom(a.cible)}.`;
    case "voleur": moins(a.cible, a.talent); plus(c, a.talent); return `${nom(c)} prend ${T(a.talent)} à ${nom(a.cible)}.`;
    case "saboteur": {
      const f = [];
      if (a.soi) { moins(c, a.soi); f.push(`${nom(c)} perd ${T(a.soi)}`); }
      if (a.cible != null) { moins(a.cible, a.talent); f.push(`${nom(a.cible)} perd ${T(a.talent)}`); }
      return f.join(", ") + ".";
    }
    case "magnetique": {
      const [x, y] = [a.source, a.cible].map((k) => proprio(e, k));
      [e.gemmes[a.source], e.gemmes[a.cible]] = [e.gemmes[a.cible], e.gemmes[a.source]];
      return y === null ? `la gemme de ${e.joueurs[x].nom} passe de ${nom(a.source)} à ${nom(a.cible)}.`
        : `la gemme de ${e.joueurs[x].nom} arrive sur ${nom(a.cible)}, celle de ${e.joueurs[y].nom} part sur ${nom(a.source)}.`;
    }
    case "bagarreur": {
      const depart = a.source ?? c, l = rangee(e, depart, a.sens), n = l.length - 1, qui = e.joueurs[proprio(e, depart)].nom;
      for (let i = n; i > 0; i--) e.gemmes[l[i]] = e.gemmes[l[i - 1]];
      e.gemmes[depart] = null;
      return `la gemme de ${qui} est poussée ${SENS[a.sens][2]} depuis ${nom(depart)}${n > 1 ? `, avec ${n > 2 ? `les ${n - 1} suivantes` : "la suivante"}` : ""}.`;
    }
    case "metamorphe": e.peuples[c] = a.peuple; return `${nom(c)} devient ${PEUPLES[a.peuple]} jusqu'au décompte.`;
    case "passe": {
      const autre = proprio(e, a.cible);
      [e.gemmes[c], e.gemmes[a.cible]] = [e.gemmes[a.cible], e.gemmes[c]];
      return `${e.joueurs[autre].nom} reçoit ${nom(c)} et cède ${nom(a.cible)}.`;
    }
    case "farandole": {
      const l = Math.floor(c / e.colonnes), k = c % e.colonnes, [colonne, pas, texte] = SENS[a.sens];
      const cases = colonne ? Array.from({ length: e.lignes }, (_, i) => i * e.colonnes + k) : Array.from({ length: e.colonnes }, (_, i) => l * e.colonnes + i);
      const avant = cases.map((x) => e.gemmes[x]), n = cases.length;
      cases.forEach((x, i) => { e.gemmes[cases[(i + pas + n) % n]] = avant[i]; });
      return `les gemmes de la ${colonne ? "colonne" : "ligne"} glissent d'un cran ${texte}.`;
    }
  }
}

/* ---------- Un coup ---------- */
function jouer(etat, joueur, action) {
  const refuser = (m) => { throw new Error(m); };
  if (etat.phase !== "jeu") refuser("La partie est terminée.");
  if (joueur !== aLaMain(etat)) refuser("Ce n'est pas à vous de jouer.");
  const e = copie(etat);

  if (action.type === "recruter") {
    const { c } = action;
    if (e.attente) refuser("Appliquez d'abord le Tempérament.");
    if (!recrutables(e).includes(c)) refuser("Cet artiste n'est pas disponible.");
    e.gemmes[c] = joueur * 3 + e.tour - 1;
    noter(e, joueur, `recrute ${artiste(e, c).nom}.`);
  } else if (action.type === "effet") {
    if (!e.attente) refuser("Aucun Tempérament à appliquer.");
    const { carte, c } = e.attente;
    const a = choix(e, carte, c).find((o) => ["talent", "cible", "soi", "sens", "source", "peuple"].every((k) => o[k] === action[k]));
    if (!a) refuser("Ce choix n'est pas possible.");
    const suite = appliquerEffet(e, carte, c, a);
    noter(e, joueur, `révèle ${TEMPERAMENTS[carte].nom} : ${suite}`);
    e.attente = null;
  } else refuser("Action inconnue.");

  if (!declencher(e)) joueurSuivant(e);
  return e;
}

// Vedettes occupées qui n'ont pas encore joué leur carte, dans l'ordre de lecture de la grille
const aReveler = (e) => e.gemmes.map((_, c) => c).filter((c) => e.gemmes[c] !== null && temperamentPrevu(e, c) !== null);

// Enchaînements : après chaque effet, on relit la grille et on résout la première vedette à révéler. Rend true si un choix est attendu (voir aLaMain).
function declencher(e) {
  for (let c; (c = aReveler(e)[0]) !== undefined;) {
    const t = (e.temperaments[c] ||= { carte: e.pioche.shift(), joue: false });
    t.joue = true;
    e.reveles.push({ carte: t.carte, id: e.grille[c] });
    if (choix(e, t.carte, c).length) { e.attente = { carte: t.carte, c }; return true; }
    const suite = t.carte === "etoile" ? (etoilesDe(e, c) < ETOILES_MAX ? (e.astres[c]++, `${artiste(e, c).nom} gagne une étoile de popularité.`) : "deux étoiles déjà, le maximum.") : "effet impossible, il est ignoré.";
    noter(e, proprio(e, c), `révèle ${TEMPERAMENTS[t.carte].nom} : ${suite}`);
  }
  return false;
}

function joueurSuivant(e) {
  if (++e.rang === e.n) { e.rang = 0; e.tour++; }
  if (e.tour <= REGLAGES.tours) { e.actif = (e.premier + e.rang) % e.n; return; }
  // Décompte. La clairière du soir est gardée : chacun la voit avant de passer à la suite.
  const { grille, gemmes, modifs, peuples, astres, temperaments, jour, reveles } = copie(e);
  e.bilans.push({
    table: { grille, gemmes, modifs, peuples, astres, temperaments, jour, reveles, tour: REGLAGES.tours, attente: null },
    joueurs: e.joueurs.map((j, i) => {
      const b = evaluer(e, i);
      j.perf += b.perf;
      j.equi += b.equi;
      j.pop += b.pop;
      return { ...b, troupe: troupeDe(e, i).map((c) => ({ id: e.grille[c], peuple: peupleDe(e, c), talents: talentsDe(e, c), etoiles: etoilesDe(e, c) })), totalPerf: j.perf, totalEqui: j.equi, totalPop: j.pop };
    }),
  });
  if (e.jour < REGLAGES.journees) installerJournee(e);
  else { e.phase = "fin"; e.tour = REGLAGES.tours; }
}

// Prix du public : chaque premier ex æquo en étoiles reçoit les points
const prix = (e, i) => (e.joueurs[i].pop === Math.max(...e.joueurs.map((j) => j.pop)) ? REGLAGES.prixDuPublic : 0);

// Performance + Équilibre + Prix du public, puis Performance ; sinon victoire partagée
function classement(e) {
  const l = e.joueurs.map((j, i) => ({ i, prix: prix(e, i), score: scoreDe(j) + prix(e, i), perf: j.perf })).sort((a, b) => b.score - a.score || b.perf - a.perf);
  l.forEach((x, k) => (x.rang = k && l[k - 1].score === x.score && l[k - 1].perf === x.perf ? l[k - 1].rang : k + 1));
  return l;
}

if (typeof module !== "undefined") {
  module.exports = { peupleDe, REGLAGES, SENS, nouvellePartie, jouer, recrutables, temperamentPrevu, choix, evaluer, pointsPerf, talentsDe, etoilesDe, troupeDe, proprio, voisins, scoreDe, classement, appliquerEffet, aReveler, talentsRares, aLaMain };
}
