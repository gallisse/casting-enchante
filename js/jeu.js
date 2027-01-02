// Affichage et commandes. L'état de la partie vient de regles.js, la liaison de reseau.js.
const $app = document.getElementById("app"), $fen = document.getElementById("fenetre");

const vue = {
  ecran: "accueil", code: "", erreur: "", liaison: 0, copie: false,
  local: false, etat: null, place: null,
  sel: null, effet: {}, // artiste choisi ; choix déjà faits pour le Tempérament en cours
  bilansVus: 0, fenetre: null, reveleVu: 0, annonces: [],
};
const moi = { id: "", nom: lire(localStorage, "ce8:nom") || "", hote: false };
let salon = null;

/* ---------- Identité et salon ---------- */
// Deux onglets du même navigateur sont deux joueurs ; un rechargement garde sa place.
async function choisirIdentite() {
  const reserver = (id) => new Promise((ok) => {
    if (!navigator.locks) return ok(true);
    navigator.locks.request("ce8:" + id, { ifAvailable: true }, (verrou) => {
      ok(!!verrou);
      return verrou ? new Promise(() => {}) : undefined;
    }).catch(() => ok(true));
  });
  const ancien = lire(sessionStorage, "ce8:id") || lire(localStorage, "ce8:id");
  if (ancien && (await reserver(ancien) || (await new Promise((r) => setTimeout(r, 400)), await reserver(ancien)))) moi.id = ancien;
  else { moi.id = nouveauCode(); await reserver(moi.id); }
  garder(sessionStorage, "ce8:id", moi.id);
  garder(localStorage, "ce8:id", moi.id);
}

const lireSalon = (code) => { try { return JSON.parse(lire(localStorage, "ce8:salon:" + code)) || {}; } catch { return {}; } };
const memoriser = () => {
  if (salon) garder(localStorage, "ce8:salon:" + salon.code, JSON.stringify({ doc: salon.doc, hote: moi.hote, place: vue.place, bilansVus: vue.bilansVus }));
};

async function rejoindre(code, creer) {
  if (salon) { salon.fermer(); salon = null; }
  const memo = lireSalon(code);
  moi.hote = creer || !!memo.hote;
  Object.assign(vue, { ecran: "salon", code, erreur: "", etat: null, local: false, sel: null, effet: {}, fenetre: null, bilansVus: memo.bilansVus || 0, place: memo.place ?? null, liaison: 0 });
  if (location.hash.slice(1) !== code) location.hash = code;
  const s = salon = new Salon(code, moi, {
    liaison: (n) => { vue.liaison = n; dessiner(); },
    presents: () => { if (vue.ecran !== "accueil") dessiner(); },
    mots: (l, direct) => { if (!direct) Causette.rappeles(); Causette.recevoir(l, direct); },
    bonjour: () => Causette.rappeler(),
    doc: (doc) => { recevoirEtat(doc.etat); memoriser(); },
  });
  if (memo.doc) { s.doc = memo.doc; recevoirEtat(memo.doc.etat); }
  dessiner();
  try { await s.ouvrir(); } catch (err) {
    console.error(err);
    vue.erreur = window.isSecureContext ? "La liaison n'a pas pu s'ouvrir. Rechargez la page." : "Le jeu en ligne demande une adresse en https.";
    dessiner();
  }
}

// Tous les Tempéraments révélés depuis le début, le dernier étant le plus récent
const tousReveles = (e) => [...e.bilans.flatMap((b) => b.table.reveles || []), ...(e.phase === "jeu" ? e.reveles : [])];
const cleReveles = (e) => tousReveles(e).length;
// Cartes retirées par les révisions des règles : une partie commencée avant ne peut pas continuer
const ANCIENNES = /"(ambitieux|maudit|fusionnel|duos|ego|charisme|demission|soif|girouette|crise|elan|onde|ascension|surexcite)"/;
function recevoirEtat(etat) {
  if (ANCIENNES.test(JSON.stringify(etat))) {
    Object.assign(vue, { etat: null, ecran: "salon", fenetre: null, erreur: "Cette partie suivait les anciennes règles. Lancez-en une nouvelle." });
    return dessiner();
  }
  const avant = vue.etat;
  if (avant && etat.graineDepart !== avant.graineDepart) { vue.bilansVus = 0; vue.fenetre = null; }
  // À l'arrivée dans une partie déjà commencée, on ne rejoue pas le dernier Tempérament
  if (!avant || etat.graineDepart !== avant.graineDepart) { vue.reveleVu = cleReveles(etat); vue.annonces = []; }
  Object.assign(vue, { etat, ecran: "table", sel: null, effet: {}, erreur: "", remplace: null });
  dessiner();
  document.title = (estMonTour() ? "À vous ! " : "") + "Casting enchanté V8";
}

function demarrer(joueurs) {
  const graine = crypto.getRandomValues(new Uint32Array(1))[0];
  const etat = nouvellePartie(joueurs, graine);
  etat.graineDepart = graine;
  Object.assign(vue, { bilansVus: 0, fenetre: null, place: null });
  appliquer(etat);
}
const appliquer = (etat) => (vue.local ? recevoirEtat(etat) : salon.publier(etat));

function quitter() {
  if (salon) { salon.fermer(); salon = null; }
  Object.assign(vue, { ecran: "accueil", etat: null, local: false, erreur: "", fenetre: null, code: "" });
  history.replaceState(null, "", location.pathname + location.search);
  document.title = "Casting enchanté V8";
  dessiner();
}

function maPlace() {
  if (!vue.etat) return -1;
  if (vue.local) return aLaMain(vue.etat);
  if (Number.isInteger(vue.place) && vue.place < vue.etat.n) return vue.place;
  return vue.etat.joueurs.findIndex((j) => j.id === moi.id);
}
// Le soir d'une journée, chacun regarde la clairière terminée tant qu'il n'a pas fermé le décompte
const cestLeSoir = () => vue.etat && vue.bilansVus < vue.etat.bilans.length;
const estMonTour = () => vue.etat && vue.etat.phase === "jeu" && !cestLeSoir() && (maPlace() === aLaMain(vue.etat) || jeRemplace());
// Si le propriétaire de la gemme est parti, le joueur dont c'est le tour peut décider pour lui
const estAbsent = (i) => !vue.local && salon && vue.liaison && !salon.presents.has(vue.etat.joueurs[i].id);
const jeRemplace = () => vue.etat.attente && vue.remplace === vue.etat.reveles.length && maPlace() === vue.etat.actif && estAbsent(aLaMain(vue.etat));
const tableVue = () => (cestLeSoir() ? { ...vue.etat, ...vue.etat.bilans[vue.bilansVus].table, phase: "soir" } : vue.etat);

function faire(action) {
  if (!estMonTour()) return dessiner();
  try { appliquer(jouer(vue.etat, aLaMain(vue.etat), action)); } catch (err) { Object.assign(vue, { erreur: err.message, sel: null, effet: {} }); dessiner(); }
}

/* ---------- Morceaux ---------- */
const btn = (f, texte, classe = "", plus = "") => `<button class="btn ${classe}" data-f="${f}" ${plus}>${texte}</button>`;
const talent = (t) => `${badge(t).replace(/alt="[^"]*"/, 'alt=""')}<span>${TALENTS[t].nom}</span>`;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const nomCase = (e, c) => esc(ARTISTES[e.grille[c]].nom);
const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const erreurHtml = () => (vue.erreur ? `<p class="erreur" role="alert">${esc(vue.erreur)}</p>` : "");

/* ---------- Accueil et salon ---------- */
const grandeAffiche = () => `<div class="grande-affiche"><p class="sur">Trois séances de casting, neuf artistes, un spectacle</p>
  <h1>${titre("Casting", 92, 30)}${titre("enchanté", 92, 30)}</h1>
  <div class="trio" aria-hidden="true">${[53, 48, 55].map((p) => `<span class="${ARTISTES[p].peuple}"><i style="background-image:url(${ARTISTES[p].image})"></i></span>`).join("")}</div>
  <p class="sous">${titre("Trolls, fées et lutins de la forêt", 92, 7)}</p></div>`;

function vueAccueil() {
  return `<div class="accueil">${grandeAffiche()}
    <section class="volet"><p class="intro">Vous êtes un Nainpresario. Recrutez votre troupe avant vos rivaux, mais gare aux vedettes : les plus douées ont un sacré tempérament.</p>
    <label>Votre prénom<input id="nom" maxlength="16" autocomplete="given-name" value="${esc(moi.nom)}"></label>
    ${erreurHtml()}
    ${vue.code ? `${btn("rejoindre-lien", "Rejoindre la partie", "grand")}<button class="lien" data-f="oublier">Créer plutôt une nouvelle partie</button>`
    : `${btn("creer", "Créer une partie à distance", "grand")}
    <div class="ligne"><label>Vous avez un code ?<input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE-FGHJK"></label>${btn("rejoindre-code", "Rejoindre", "doux")}</div>
    <div class="ligne"><label>Autour d'un seul écran<input id="locaux" autocomplete="off" placeholder="Léa, Sam, Noé"></label>${btn("local", "Jouer ici", "doux")}</div>`}
    <button class="lien" data-f="regles">Lire les règles</button></section></div>`;
}

const listePresents = () => (salon ? [...salon.presents.values()].sort((a, b) => b.hote - a.hote || a.arrive - b.arrive || (a.id < b.id ? -1 : 1)) : []);

function vueSalon() {
  const p = listePresents(), nb = Math.min(p.length, 5), fichier = location.protocol === "file:";
  return `<div class="accueil">${grandeAffiche()}
    <section class="volet"><h2>Le jury s'installe</h2><p>${fichier ? "Donnez ce code aux autres joueurs." : "Envoyez le lien aux autres joueurs, ou dictez-leur le code."} Il faut être de 2 à 5.</p>
    <p class="code">${afficherCode(esc(vue.code))}</p>${btn("copier", vue.copie ? "Copié" : fichier ? "Copier le code" : "Copier le lien", "doux")}
    ${erreurHtml()}
    <h3>${vue.liaison ? pluriel(p.length, "joueur") + (p.length > 1 ? " présents" : " présent") : "Connexion au salon…"}</h3>
    <ul class="presents">${p.map((j, i) => `<li>${i < 5 ? pierre(i) : ""}${esc(j.nom)}${j.id === moi.id ? " (vous)" : ""}${i >= 5 ? ", spectateur" : ""}</li>`).join("")}</ul>
    ${moi.hote ? btn("demarrer", nb < 2 ? "En attente d'un deuxième joueur" : `Commencer à ${nb}`, "grand", nb < 2 ? "disabled" : "") : "<p>La personne qui a créé la partie va la lancer.</p>"}
    <button class="lien" data-f="quitter">Quitter</button></section></div>`;
}

/* ---------- Le tour de jeu ---------- */
const CHAMPS = ["soi", "talent", "source", "cible", "sens"];
// Où en est le choix du Tempérament : options restantes et prochaine question
function etapeEffet(e) {
  const { carte, c } = e.attente;
  const options = choix(e, carte, c).filter((o) => CHAMPS.every((k) => vue.effet[k] === undefined || o[k] === vue.effet[k]));
  const suivante = TEMPERAMENTS[carte].etapes.find((k) => vue.effet[k] === undefined && options.some((o) => o[k] !== undefined));
  return { carte, c, options, suivante };
}

function etatsCartes(e) {
  const r = { jouables: [], choisie: null, voisines: [], source: null };
  if (e.attente) {
    r.source = e.attente.c;
    if (estMonTour()) {
      const x = etapeEffet(e);
      if (x.suivante === "cible" || x.suivante === "source") r.jouables = [...new Set(x.options.map((o) => o[x.suivante]))];
      r.choisie = vue.effet.cible ?? vue.effet.source ?? null;
    }
  } else if (estMonTour()) {
    r.jouables = recrutables(e);
    r.choisie = vue.sel;
    if (vue.sel !== null && ARTISTES[e.grille[vue.sel]].vedette) r.voisines = voisins(e, vue.sel);
  }
  return r;
}

function cliquerCase(c) {
  const e = vue.etat;
  if (!estMonTour() || !etatsCartes(e).jouables.includes(c)) return;
  if (e.attente) vue.effet = { ...vue.effet, [etapeEffet(e).suivante]: c };
  else if (vue.sel === c) return faire({ type: "recruter", c });
  else vue.sel = c;
  vue.erreur = "";
  dessiner();
}

// Ce que vaudrait la troupe du jour si la séance s'arrêtait après ce coup
function apercu(e, modifier) {
  const f = copie(e), i = aLaMain(e), nain = NAINS[e.joueurs[i].nain], a = evaluer(e, i);
  modifier(f);
  const b = evaluer(f, i), v = (x, y) => `<b class="${y > x ? "plus" : y < x ? "moins" : ""}">${y}</b>`;
  return `<ul class="apercu"><li>${badge(nain.plus)}<b>${b.plus}</b>&nbsp;&gt;&nbsp;<b>${b.moins}</b>${badge(nain.moins)}</li><li>Performance ${v(a.perf, b.perf)}</li><li>Équilibre ${v(a.equi, b.equi)}</li><li>Étoiles ${v(a.pop, b.pop)}</li></ul>`;
}

const QUESTIONS = {
  perfectionniste: { talent: "Quel talent renforcer ?" }, touche: { talent: "Quel nouveau talent apprendre ?" },
  mentor: { talent: "Quel talent copier ?", cible: "Touchez le voisin qui le reçoit." }, don: { talent: "Quel talent donner ?", cible: "Touchez le voisin qui le reçoit." },
  voleur: { cible: "Touchez le voisin à dépouiller.", talent: "Quel talent lui prendre ?" },
  reconversion: { soi: "Quel talent abandonner ?", talent: "Pour quel autre talent ?" },
  saboteur: { soi: "Quel talent perd votre recrue ?", cible: "Touchez le voisin à saboter.", talent: "Quel talent perd ce voisin ?" },
  magnetique: { source: "Touchez l'artiste dont la gemme est attirée.", cible: "Touchez le voisin où elle arrive. S'il est occupé, les deux gemmes s'échangent." },
  bagarreur: { source: "Touchez la gemme voisine à pousser.", sens: "Dans quel sens pousser ?" },
  metamorphe: { peuple: "Quel peuple rejoint cet artiste ?" },
  passe: { cible: "Touchez l'artiste adverse à échanger." }, farandole: { sens: "Quel décalage ?" },
};
const POUSSEES = { gauche: "← À gauche", droite: "À droite →", haut: "↑ Vers le haut", bas: "↓ Vers le bas" };
const FLECHES = { gauche: "← Ligne à gauche", droite: "Ligne à droite →", haut: "↑ Colonne vers le haut", bas: "↓ Colonne vers le bas" };

// Le Tempérament en cours vient-il d'un déplacement, et non du recrutement lui-même ?
const enchaine = (e) => /^révèle/.test(e.journal.at(-1).texte);
function vueEffet(e) {
  const x = etapeEffet(e), t = TEMPERAMENTS[x.carte], q = x.suivante, maitre = proprio(e, x.c), chaine = enchaine(e);
  let corps;
  if (!q) {
    const f = copie(e), dit = appliquerEffet(f, x.carte, x.c, x.options[0]), suite = aReveler(f).map((c) => nomCase(e, c));
    corps = `<p>${esc(maj(dit))}${suite.length ? ` <b>Réaction en chaîne : ${suite.join(", puis ")}.</b>` : ""}</p>${apercu(e, (f) => appliquerEffet(f, x.carte, x.c, x.options[0]))}
      <div class="boutons">${btn("appliquer", "Appliquer")}${btn("recommencer", "Changer", "doux")}</div>`;
  } else {
    let boutons = "";
    if (q === "talent" || q === "soi") boutons = LETTRES.filter((k) => x.options.some((o) => o[q] === k)).map((k) => btn("choisir", talent(k), "doux", `data-v="${q}:${k}"`)).join("");
    if (q === "sens") boutons = Object.entries(x.carte === "bagarreur" ? POUSSEES : FLECHES).filter(([k]) => x.options.some((o) => o.sens === k)).map(([k, l]) => btn("choisir", l, "doux", `data-v="sens:${k}"`)).join("");
    if (q === "peuple") boutons = x.options.map((o) => btn("choisir", PEUPLES[o.peuple], "doux", `data-v="peuple:${o.peuple}"`)).join("");
    corps = `<p class="question">${QUESTIONS[x.carte][q]}</p><div class="boutons">${boutons}${Object.keys(vue.effet).length ? btn("recommencer", "Recommencer", "doux") : ""}</div>`;
  }
  return `<div class="dit"><h2>${esc(t.nom)}</h2><p>${chaine ? `<b>Réaction en chaîne.</b> ` : ""}${nomCase(e, x.c)} révèle son tempérament. ${esc(t.texte)}${maitre !== e.actif ? (maitre === maPlace() && !vue.local ? " Votre gemme y est arrivée : à vous de décider." : ` La gemme est à ${esc(e.joueurs[maitre].nom)}, qui décide${vue.local ? "" : " : vous le remplacez"}.`) : ""}</p></div><div class="fait">${corps}</div>`;
}

function vueAction(e) {
  if (e.phase === "soir") return `<div class="dit"><h2>Fin de séance</h2><p>${JOURNEES[e.jour - 1].nom} : les troupes du jour sont complètes.</p></div><div class="fait"><div class="boutons">${btn("bilan", "Voir le décompte")}</div></div>`;
  if (e.phase === "fin") return `<div class="dit"><h2>Le grand spectacle</h2></div><div class="fait"><div class="boutons">${btn("fin", "Voir les scores")}</div></div>`;
  const main = aLaMain(e), actif = e.joueurs[main];
  if (!estMonTour()) {
    const absent = estAbsent(main), relais = absent && e.attente && main !== e.actif && maPlace() === e.actif;
    if (relais) return `<div class="dit"><h2>${esc(actif.nom)} doit décider</h2><p>${nomCase(e, e.attente.c)} révèle ${lienTemperament(e.attente.carte)}, mais ce joueur semble déconnecté.</p></div><div class="fait"><div class="boutons">${btn("remplacer", "Décider à sa place")}</div></div>`;
    return `<div class="dit"><h2>${esc(actif.nom)} ${e.attente ? `décide pour ${lienTemperament(e.attente.carte)}` : "réfléchit"}</h2><p>${absent ? "Ce joueur semble déconnecté. Il peut revenir avec le même lien." : derniere(e)}</p></div>
      ${maPlace() < 0 || absent ? `<div class="fait"><div class="boutons">${btn("places", "Reprendre une place", "doux")}</div></div>` : ""}`;
  }
  if (e.attente) return erreurHtml() + vueEffet(e);
  if (vue.sel === null) {
    return `${erreurHtml()}<div class="dit"><h2>${vue.local ? `À ${esc(actif.nom)} de jouer` : "À vous de jouer"}</h2><p>Touchez un artiste libre pour l'étudier. ${derniere(e)}</p></div>`;
  }
  const c = vue.sel, prevu = temperamentPrevu(e, c);
  const risque = prevu === "?" ? "Fort tempérament : son caractère se révélera au recrutement."
    : prevu ? `<b>${esc(TEMPERAMENTS[prevu].nom)}.</b> ${esc(TEMPERAMENTS[prevu].texte)}` : ARTISTES[e.grille[c]].vedette ? `${lienTemperament(e.temperaments[c].carte)} : déjà révélé, il ne se déclenchera plus aujourd'hui.` : "Artiste fiable, sans surprise.";
  return `${erreurHtml()}<div class="dit"><h2>${nomCase(e, c)}</h2><p>${risque}</p></div>
    <div class="fait">${apercu(e, (f) => { f.gemmes[c] = e.actif * 3 + e.tour - 1; })}<div class="boutons">${btn("recruter", "Poser ma gemme")}${btn("annuler", "Annuler", "doux")}</div></div>`;
}
// Le nom d'un Tempérament révélé, à toucher pour lire son effet
const SAUVER = (n) => `Sans ${TALENTS[n.moins].nom} : 1 point dès 3 ${TALENTS[n.plus].pluriel}.`;
const lienTemperament = (k) => `<button class="lien temperament" data-f="temperament" data-v="${k}">${esc(TEMPERAMENTS[k].nom)}</button>`;
function texteJournal(texte) {
  const k = Object.keys(TEMPERAMENTS).find((x) => texte.startsWith(`révèle ${TEMPERAMENTS[x].nom} :`));
  return k ? `révèle ${lienTemperament(k)}${esc(texte.slice(7 + TEMPERAMENTS[k].nom.length))}` : esc(texte);
}
function vueTemperament(e, k, c) {
  const t = TEMPERAMENTS[k], ici = c !== undefined && e.temperaments[c];
  return cadre(t.nom, `<div class="fiche"><span class="signe" aria-hidden="true">${esc(t.signe)}</span><p>${esc(t.texte)}</p></div>${ici ? `<p>${ici.joue ? `${nomCase(e, c)} a déjà révélé ce Tempérament : il ne se déclenchera plus aujourd'hui.` : `${nomCase(e, c)} le révélera en recevant une gemme.`}</p>` : ""}`, btn("fermer", "Fermer"));
}
function derniere(e) {
  const l = e.journal.filter((x) => x.jour === e.jour).at(-1);
  return l ? `${l.joueur === null ? "" : esc(e.joueurs[l.joueur].nom) + " "}${texteJournal(l.texte)}` : "";
}

/* ---------- La table ---------- */
// Scores acquis avant la séance affichée, et valeur provisoire de la troupe du jour
function compte(e, i) {
  const j = e.joueurs[i], b = evaluer(e, i), soir = e.phase === "soir", fin = e.phase === "fin";
  const s = soir ? e.bilans[vue.bilansVus].joueurs[i] : null;
  return { b, enJeu: !fin, perf: s ? s.totalPerf - s.perf : j.perf, equi: s ? s.totalEqui - s.equi : j.equi, pop: s ? s.totalPop - s.pop : j.pop,
    dp: fin ? 0 : b.perf, de: fin ? 0 : b.equi, ds: fin ? 0 : b.pop };
}

function vuePublic(e) {
  const pop = e.joueurs.map((_, i) => { const c = compte(e, i); return c.pop + c.ds; }), max = Math.max(...pop), rang = {};
  return `<h2>Le public</h2><p>La troupe la plus étoilée gagne ${pluriel(REGLAGES.prixDuPublic, "point")} à la fin.</p><div class="ovation" role="img" aria-label="${esc(e.joueurs.map((j, i) => `${j.nom} ${pluriel(pop[i], "étoile")}`).join(", "))}">
    <i>${Array.from({ length: 19 }, (_, k) => `<u class="${k === max && max ? "max" : ""}">${k % 3 ? "" : k}</u>`).join("")}</i>
    ${pop.map((p, i) => { const k = (rang[p] = (rang[p] ?? -1) + 1); return `<span style="left:${(p / 18) * 100}%;--k:${k}">${pierre(i)}</span>`; }).join("")}</div>`;
}

const visage = (x) => { const a = ARTISTES[x.id]; return `<span class="visage ${a.peuple}" title="${esc(a.nom)}"><i style="background-image:url(${a.image})"></i></span>`; };
// La carte mission : le Nainpresario, le talent à rassembler, celui à limiter, et où en est la troupe du jour
function vueMission(nain, b) {
  const but = (t, mot, n, classe) => `<span class="vise ${classe} t${t}"><i>${mot}</i>${badge(t).replace(/alt="[^"]*"/, 'alt=""')}<em>${TALENTS[t].pluriel}</em>${b ? `<b>${n}</b>` : ""}</span>`;
  return `<span class="mission" title="${esc(nain.nom)} : plus de ${TALENTS[nain.plus].pluriel} que de ${TALENTS[nain.moins].pluriel}. ${SAUVER(nain)}"><span class="nain"><img src="${nain.image}" alt=""><span>${esc(nain.nom)}</span></span><span class="but">${but(nain.plus, "Plus de", b?.plus, "principal")}${but(nain.moins, "que de", b?.moins, "second")}</span></span>`;
}
function vueJoueur(e, i) {
  const j = e.joueurs[i], nain = NAINS[j.nain], c = compte(e, i), b = c.b;
  const loin = !vue.local && salon && vue.liaison && i !== maPlace() && !salon.presents.has(j.id);
  const passe = e.bilans.slice(0, e.phase === "soir" ? vue.bilansVus : e.bilans.length).map((x) => x.joueurs[i].troupe);
  const jours = [0, 1, 2].map((k) => passe[k] || (k === e.jour - 1 && c.enJeu ? troupeDe(e, i).map((x) => ({ id: e.grille[x] })) : []));
  const plusieurs = (d) => (c.enJeu ? `<small>+${d}</small>` : "");
  const total = e.phase === "fin" ? classement(e).find((x) => x.i === i) : null;
  return `<button class="joueur ${e.phase === "jeu" && aLaMain(e) === i ? "actif" : ""} ${e.n < 4 || (i === maPlace() && !vue.local) ? "ample" : ""}" style="${couleur(i)}" data-f="troupe" data-v="${i}" aria-label="Voir la troupe de ${esc(j.nom)}">
    <span class="qui">${pierre(i)}<strong>${esc(j.nom)}</strong>${loin ? "<em>absent</em>" : ""}${total ? `<span class="score-final"><b>${total.score}</b> ${total.score > 1 ? "points" : "point"}</span>` : ""}</span>
    ${vueMission(nain, c.enJeu ? b : null)}
    <span class="points"><span><b>${c.perf}</b>${plusieurs(c.dp)}<i>Performance</i></span><span class="fois">+</span><span><b>${c.equi}</b>${plusieurs(c.de)}<i>Équilibre</i></span><span class="pop"><b>${c.pop}</b>${plusieurs(c.ds)}<i>Étoiles</i></span></span>
    <span class="collection">${jours.map((t, k) => `<span class="${k === e.jour - 1 ? "ici" : ""}">${[0, 1, 2].map((n) => (t[n] ? visage(t[n]) : '<span class="visage vide"></span>')).join("")}</span>`).join("")}</span></button>`;
}

// Jour 2 : la carte du dessus de la pioche est face visible et attend la prochaine vedette
function vueEnAttente(e) {
  if (e.phase !== "jeu" || e.jour !== 2 || !e.pioche.length) return "";
  if (e.attente) return '<div class="carte-attente cachee"><span class="signe" aria-hidden="true">?</span><div><small>Tempérament en attente</small><p>La carte suivante se retournera une fois l\'effet en cours appliqué.</p></div></div>';
  const t = TEMPERAMENTS[e.pioche[0]], reste = e.grille.filter((id, c) => ARTISTES[id].vedette && !e.temperaments[c]).length;
  return `<div class="carte-attente"><span class="signe" aria-hidden="true">${esc(t.signe)}</span><div><small>Tempérament en attente</small><strong>${esc(t.nom)}</strong><p>${esc(t.texte)}</p></div>
    <p class="qui-le-prend">${reste ? `<span class="fort" aria-hidden="true">!</span><span>${reste > 1 ? `La prochaine des ${reste} vedettes encore calmes` : "La dernière vedette encore calme"} le révélera.</span>` : "<span>Toutes les vedettes du jour ont déjà révélé le leur.</span>"}</p></div>`;
}

function vueTable(e) {
  const ordre = e.joueurs.map((_, i) => i), place = maPlace();
  if (!vue.local && place > 0) ordre.push(...ordre.splice(0, place));
  return {
    tete: `<h1><small>Séance ${e.jour} sur 3, ${e.phase === "jeu" ? `tour ${e.tour} sur 3` : e.phase === "soir" ? "décompte" : "terminé"}</small>${esc(JOURNEES[e.jour - 1].nom)}</h1>
      <p class="ambiance">${vueEnAttente(e) ? "" : JOURNEES[e.jour - 1].regle}</p>
      ${!vue.local && !vue.liaison ? '<span class="alerte">Connexion perdue, nouvel essai…</span>' : ""}
      <nav><button class="lien" data-f="journal">Journal</button><button class="lien" data-f="regles">Règles</button><button class="lien" data-f="demander-quitter">Quitter</button></nav>`,
    enattente: vueEnAttente(e),
    action: vueAction(e),
    public: vuePublic(e),
    joueurs: ordre.map((i) => vueJoueur(e, i)).join(""),
  };
}

/* ---------- Fenêtres ---------- */
const cadre = (titreF, corps, pied, classe = "") => `<div class="voile"><div class="dialogue ${classe}" role="dialog" aria-modal="true" aria-label="${esc(titreF)}" tabindex="-1"><h2>${esc(titreF)}</h2>${corps}<div class="boutons pied">${pied}</div></div></div>`;
const vignette = (x) => { const a = ARTISTES[x.id]; return `<span class="affiche petite">${visuel(x.id, x.peuple).replace('<span class="talents"></span>', `<span class="talents">${x.talents ? symboles(x.id, x.talents) : ""}</span>`)}${etoiles(x.etoiles ?? a.etoiles)}</span>`; };

function vueBilan(e, k, pied) {
  const b = e.bilans[k];
  return cadre(`${JOURNEES[k].nom} : le décompte`, `<div class="bilan">${b.joueurs.map((x, i) => {
    const n = NAINS[e.joueurs[i].nain], ecart = x.plus - x.moins;
    const pourquoi = !x.plus ? "il manque le talent principal" : !x.moins ? (x.perf ? "spectacle sauvé" : "ni complémentaire, ni trois talents principaux") : ecart <= 0 ? "pas assez du talent principal" : `écart de ${ecart}`;
    return `<section style="${couleur(i)}"><h3>${pierre(i)}${esc(e.joueurs[i].nom)}<b>${x.totalPerf} + ${x.totalEqui} = ${x.totalPerf + x.totalEqui}</b></h3>
      <div class="troupe">${x.troupe.map(vignette).join("")}</div>
      <dl><dt>Performance</dt><dd>${badge(n.plus)}${x.plus} contre ${badge(n.moins)}${x.moins}, ${pourquoi}</dd><dd>+${x.perf}</dd>
      <dt>Équilibre</dt><dd>${pluriel(x.peuples, "peuple")}</dd><dd>+${x.equi}</dd>
      <dt>Popularité</dt><dd>${x.totalPop} au total</dd><dd>+${x.pop} ★</dd></dl></section>`;
  }).join("")}</div>`, pied, "large");
}

// L'affiche du spectacle de chacun (js/programme.js) et, dessous, son score
function afficheFinale(e, x) {
  const j = e.joueurs[x.i];
  return `<article class="finale" style="${couleur(x.i)}"><button class="placard" data-f="affiche" data-v="${x.i}" aria-label="Voir en grand l'affiche de ${esc(j.nom)}">${Programme.affiche(e, x)}</button>
    <div class="cartel">${pierre(x.i)}<p><strong>${esc(j.nom)}</strong><span>${j.perf} + ${j.equi}${x.prix ? ` + ${x.prix}` : ""}</span></p><b class="total">${x.score}<small> pts</small></b></div></article>`;
}
function vueAffiche(e, i) {
  return cadre(`L'affiche de ${e.joueurs[i].nom}`, `<div class="placard grand">${Programme.affiche(e, classement(e).find((x) => x.i === i))}</div>`, btn("fermer", "Retour aux scores"), "nuit seule");
}
// Le score final de chacun, du premier au dernier
const tableauFinal = (e, l) => `<table class="scores"><caption>Score final</caption><thead><tr><th scope="col">Rang</th><th scope="col">Joueur</th><th scope="col"><span class="long">Performance</span><abbr title="Performance">Perf.</abbr></th><th scope="col"><span class="long">Équilibre</span><abbr title="Équilibre">Équi.</abbr></th><th scope="col"><span class="long">Prix du public</span><abbr title="Prix du public">Prix</abbr></th><th scope="col">Score</th></tr></thead><tbody>
    ${l.map((x) => { const j = e.joueurs[x.i]; return `<tr class="${x.rang === 1 ? "premier" : ""}" style="${couleur(x.i)}"><td>${x.rang}${x.rang === 1 ? "er" : "e"}</td><th scope="row"><span>${pierre(x.i)}<b>${esc(j.nom)}</b></span></th><td>${j.perf}</td><td>${j.equi}</td><td>${x.prix ? `+${x.prix}` : "0"}</td><td class="total">${x.score}</td></tr>`; }).join("")}</tbody></table>`;
function vueFin(e) {
  const l = classement(e), g = l.filter((x) => x.rang === 1).map((x) => e.joueurs[x.i].nom);
  return cadre(g.length > 1 ? `Victoire partagée : ${g.join(" et ")}` : `${g[0]} remporte le casting !`, `${tableauFinal(e, l)}<div class="finales">${l.map((x) => afficheFinale(e, x)).join("")}</div>
    <p>Score : Performance + Équilibre, plus ${pluriel(REGLAGES.prixDuPublic, "point")} pour chaque troupe la plus étoilée. À égalité, la meilleure Performance l'emporte.</p>`,
    (maPlace() >= 0 ? btn("rejouer", "Rejouer ensemble") : "") + btn("fermer", "Fermer", "doux"), "large nuit");
}

// La collection de chacun est consultable par tous
function vueTroupe(e, i) {
  const j = e.joueurs[i], nain = NAINS[j.nain], c = compte(e, i), vus = e.phase === "soir" ? vue.bilansVus : e.bilans.length;
  const jours = e.bilans.slice(0, vus).map((b) => b.joueurs[i].troupe);
  if (c.enJeu) jours.push(troupeDe(e, i).map((x) => ({ id: e.grille[x], talents: talentsDe(e, x), etoiles: etoilesDe(e, x) })));
  return cadre(`La troupe de ${j.nom}`, `<div class="carte-mission"><h3>${pierre(i)}Sa mission</h3>${vueMission(nain, c.enJeu ? c.b : null)}<p>Plus l'écart est grand, plus la Performance rapporte, jusqu'à 3 points par séance. ${SAUVER(nain)}</p></div>
    ${jours.map((t, k) => `<h3>${JOURNEES[k].nom}</h3><div class="troupe">${t.map(vignette).join("") || "<p>Personne pour l'instant.</p>"}</div>`).join("")}`, btn("fermer", "Fermer"), "");
}

function vueRegles() {
  return `<div class="regles"><h3>Le but</h3><p>En trois séances de casting, recrutez neuf artistes. Score final : Performance + Équilibre, plus ${pluriel(REGLAGES.prixDuPublic, "point")} de Prix du public pour la troupe la plus étoilée. Le maximum est de 16 points. À égalité, la meilleure Performance l'emporte ; sinon, la victoire est partagée.</p>
    <h3>La clairière</h3><p>Pour chaque talent principal, elle vise au moins deux artistes par joueur qui le recherche. S'il en manque et qu'il reste des cartes, elle est tirée une seconde fois, et ce tirage est gardé.</p>
    <h3>À votre tour</h3><p>Posez une gemme sur un artiste libre. Les vedettes marquées « ! » sont plus douées, mais la première gemme qu'elles reçoivent dans la journée déclenche une carte Tempérament, que vous devez appliquer.</p>
    <h3>Trois journées</h3><ul>${JOURNEES.map((j) => `<li><b>${j.nom}.</b> ${j.regle}</li>`).join("")}</ul>
    <h3>Performance</h3><p>Avec les deux talents de votre mission dans la troupe du jour, comptez l'écart entre le principal et le complémentaire : 1, 2 ou 3 et plus rapportent 1, 2 ou 3 points. Sinon, 0. Le troisième talent ne compte pas.</p>
    <h3>Sauver le spectacle</h3><p>Sans talent complémentaire, au moins trois symboles du talent principal rapportent 1 point. Exemple : 4 et 2 rapportent 2 points ; 4 et 0 rapportent 1 point.</p>
    <h3>Équilibre</h3><p>Deux peuples différents rapportent 1 point, trois peuples 2 points.</p>
    <h3>Popularité</h3><p>Chaque artiste a 0, 1 ou 2 étoiles. Étoile montante peut en ajouter une, sans dépasser deux. Elles s'additionnent sur les trois séances. En cas d'égalité, chaque premier reçoit ${pluriel(REGLAGES.prixDuPublic, "point")}.</p>
    <h3>Qui commence ?</h3><p>Au hasard le premier jour, puis le joueur au plus faible total Performance + Équilibre. À égalité, au hasard.</p>
    <h3>À savoir</h3><ul><li>Seuls les voisins directs comptent : haut, bas, gauche, droite.</li><li>Un effet impossible est ignoré.</li><li><b>Enchaînement.</b> Une vedette occupée après un déplacement ou un échange de gemmes déclenche aussi sa carte, une seule fois par journée. Après chaque effet, on résout la première vedette occupée qui n'a pas encore joué la sienne, de gauche à droite puis de haut en bas. Le propriétaire de la gemme fait les choix.</li><li>Un décalage fait revenir la gemme sortie à l'autre bout.</li><li><b>Bagarreur.</b> La poussée va dans n'importe lequel des quatre sens, à condition qu'une case libre arrive avant le bord. S'il n'y a aucune gemme voisine à pousser, c'est celle de la vedette qui part.</li><li><b>Métamorphe.</b> Le nouveau peuple compte pour l'Équilibre de la journée.</li><li>Une vedette redevenue libre peut être recrutée de nouveau. Si sa carte a déjà été déclenchée, elle ne se redéclenche pas.</li><li>On ajoute, retire ou transfère un seul symbole de talent à la fois, sauf indication de la carte. Un transfert est indivisible.</li></ul>
    <h3>Les 20 cartes Tempérament</h3><dl>${Object.values(TEMPERAMENTS).map((t) => `<dt>${esc(t.nom)}${t.nb > 1 ? ` (× ${t.nb})` : ""}</dt><dd>${esc(t.texte)}</dd>`).join("")}</dl></div>`;
}

function vueFenetre() {
  const e = vue.etat, [f, arg] = (vue.fenetre || "").split(":");
  if (f === "regles") return cadre("Les règles en bref", vueRegles(), btn("fermer", "Fermer"));
  if (f === "quitter") return cadre("Quitter la partie ?", `<p>${vue.local ? "La partie en cours sera perdue." : "Vous pourrez revenir avec le même lien et reprendre votre place."}</p>`, btn("quitter", "Quitter") + btn("fermer", "Rester", "doux"));
  if (!e) return "";
  if (f === "temperament") { const [k, c] = arg.split(","); return vueTemperament(tableVue(), k, c === undefined ? undefined : +c); }
  if (f === "troupe") return vueTroupe(tableVue(), +arg);
  if (f === "journal") return cadre("Journal", `<ol class="journal">${e.journal.filter((l) => l.jour <= tableVue().jour).reverse().map((l) => `<li class="${l.joueur === null ? "jour" : ""}">${l.joueur === null ? "" : `<b>${esc(e.joueurs[l.joueur].nom)}</b> `}${texteJournal(l.texte)}</li>`).join("")}</ol>`, (vue.bilansVus ? btn("revoir", "Dernier décompte", "doux") : "") + btn("fermer", "Fermer"));
  if (f === "places") return cadre("Reprendre une place", "<p>Prenez la place d'un joueur absent, ou la vôtre depuis un autre appareil.</p>", e.joueurs.map((j, i) => btn("place", esc(j.nom), "", `data-v="${i}"`)).join("") + btn("fermer", "Continuer à regarder", "doux"));
  if (f === "bilan" && cestLeSoir()) return vueBilan(e, vue.bilansVus, btn("jour-suivant", vue.bilansVus === 2 ? "Lever le rideau" : `Passer à la séance ${vue.bilansVus + 2}`));
  if (f === "revoir") return vueBilan(e, Math.max(0, vue.bilansVus - 1), btn("fermer", "Fermer"));
  if (f === "fin" && e.phase === "fin") return vueFin(e);
  if (f === "affiche" && e.phase === "fin") return vueAffiche(e, +arg);
  return "";
}

/* ---------- Dessin ---------- */
let appui = false, enAttente = false, derniereFenetre = "", minuterie = 0;
// Redessiner entre l'appui et le relâchement ferait perdre le clic : on attend la fin du geste.
addEventListener("pointerdown", () => (appui = true), true);
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => setTimeout(() => { appui = false; if (enAttente) dessiner(); }), true);

const regions = {};
function poser(id, html) {
  html = html.replace(/ ([?!;:»])/g, "\u00a0$1"); // espace insécable avant la ponctuation double
  if (regions[id] === html) return false;
  regions[id] = html;
  document.getElementById(id).innerHTML = html;
  return true;
}

// Un Tempérament vient d'être révélé : la carte se retourne au-dessus de la clairière, pour tout le monde
function annoncer(e) {
  const l = tousReveles(e);
  if (l.length === vue.reveleVu) return;
  vue.annonces = l.slice(vue.reveleVu); // un nouveau coup chasse l'annonce précédente
  vue.reveleVu = l.length;
  annonceSuivante();
}
// Une réaction en chaîne se montre carte après carte
function annonceSuivante() {
  clearTimeout(minuterie);
  minuterie = 0;
  const zone = document.getElementById("revele"), r = vue.annonces.shift();
  if (!zone) { vue.annonces = []; return; }
  if (!r) { zone.innerHTML = ""; return; }
  const t = TEMPERAMENTS[r.carte];
  zone.innerHTML = `<div class="revelation"><small>${esc(ARTISTES[r.id].nom)} révèle son tempérament</small>${titre(t.nom, 60, 9)}<p>${esc(t.texte)}</p></div>`;
  minuterie = setTimeout(annonceSuivante, vue.annonces.length ? 2200 : 3600);
}

function dessiner() {
  if (appui) { enAttente = true; return; }
  enAttente = false;
  const f = document.activeElement;
  const cle = f && f !== document.body && (f.id ? "#" + f.id : f.dataset.f ? `[data-f="${f.dataset.f}"]${f.dataset.v ? `[data-v="${f.dataset.v}"]` : ""}` : null);
  const bas = document.querySelector(".dialogue")?.scrollTop;
  const saisies = Object.fromEntries([...document.querySelectorAll("input")].map((i) => [i.id, i.value]));
  const table = vue.ecran === "table";
  if (regions.genre !== table) {
    for (const k in regions) delete regions[k];
    regions.genre = table;
    Mur.oublier();
    $app.innerHTML = table ? `<div class="table"><header class="tete" id="tete"></header><section id="enattente" aria-live="polite"></section>
      <div class="scene"><div class="theatre" aria-hidden="true">${Scene.rideaux()}</div><div class="mur" id="mur" role="group" aria-label="Les artistes en scène"></div><div id="revele" role="status"></div></div>
      <section class="action" id="action" aria-live="polite"></section>
      <aside><section class="public" id="public"></section><section class="joueurs" id="joueurs" aria-label="Les troupes"></section></aside></div>` : '<div id="page"></div>';
  }
  if (table) {
    const e = tableVue(), v = vueTable(e);
    document.body.className = `j${e.jour}${estMonTour() ? " mon-tour" : ""}`;
    for (const k in v) poser(k, v[k]);
    Mur.montrer(document.getElementById("mur"), e, etatsCartes(e), e.graineDepart);
    annoncer(vue.etat);
  } else {
    document.body.className = vue.ecran === "salon" ? "j2" : "j1";
    poser("page", vue.ecran === "accueil" ? vueAccueil() : vueSalon());
  }
  Causette.suivre();
  const fen = vueFenetre();
  poser("fenetre", fen);
  $app.inert = !!fen;
  for (const id in saisies) { const i = document.getElementById(id); if (i && i !== f) i.value = saisies[id]; }
  if (bas && fen && derniereFenetre) document.querySelector(".dialogue")?.scrollTo(0, bas);
  if (fen && !derniereFenetre) document.querySelector(".dialogue").focus();
  else if (cle && !document.contains(f)) document.querySelector(cle)?.focus({ preventScroll: true });
  derniereFenetre = fen;
}

/* ---------- Commandes ---------- */
function prendreNom() {
  const n = document.getElementById("nom").value.trim();
  if (!n) { vue.erreur = "Indiquez votre prénom."; dessiner(); document.getElementById("nom").focus(); return false; }
  moi.nom = n;
  garder(localStorage, "ce8:nom", n);
  vue.erreur = "";
  return true;
}
const ouvrir = (f) => () => { vue.fenetre = f; dessiner(); };

const commandes = {
  creer() { if (prendreNom()) rejoindre(nouveauCode(), true); },
  "rejoindre-lien"() { if (prendreNom()) rejoindre(vue.code, false); },
  "rejoindre-code"() {
    if (!prendreNom()) return;
    const c = normaliserCode(document.getElementById("code").value);
    if (c.length !== 10) { vue.erreur = "Le code compte dix caractères, par exemple ABCDE-FGHJK."; dessiner(); return; }
    rejoindre(c, false);
  },
  oublier: quitter,
  local() {
    const noms = document.getElementById("locaux").value.split(",").map((x) => x.trim().slice(0, 16)).filter(Boolean);
    if (noms.length < 2 || noms.length > 5) { vue.erreur = "Inscrivez de 2 à 5 prénoms, séparés par des virgules."; dessiner(); return; }
    vue.local = true;
    vue.erreur = "";
    demarrer(noms.map((nom, i) => ({ id: "local" + i, nom })));
  },
  async copier() {
    const texte = location.protocol === "file:" ? afficherCode(vue.code) : location.href.split("#")[0] + "#" + vue.code;
    try { await navigator.clipboard.writeText(texte); vue.copie = true; } catch { vue.erreur = "Copie impossible ici : dictez le code."; }
    dessiner();
    setTimeout(() => { vue.copie = false; if (vue.ecran === "salon") dessiner(); }, 2500);
  },
  demarrer() { const p = listePresents().slice(0, 5); if (p.length >= 2) demarrer(p.map(({ id, nom }) => ({ id, nom }))); },
  rejouer() { demarrer(vue.etat.joueurs.map(({ id, nom }) => ({ id, nom }))); },
  quitter,
  "demander-quitter": ouvrir("quitter"), regles: ouvrir("regles"), bilan: ouvrir("bilan"), revoir() { vue.fenetre = cestLeSoir() ? "bilan" : "revoir"; dessiner(); }, fin: ouvrir("fin"), places: ouvrir("places"),
  place(v) { vue.place = +v; vue.fenetre = null; memoriser(); dessiner(); },
  "jour-suivant"() {
    vue.bilansVus++;
    vue.fenetre = vue.etat.phase === "fin" && !cestLeSoir() ? "fin" : null;
    memoriser();
    dessiner();
    scrollTo(0, 0);
  },
  troupe(v) { vue.fenetre = `troupe:${v}`; dessiner(); },
  journal: ouvrir("journal"),
  affiche(v) { vue.fenetre = `affiche:${v}`; dessiner(); },
  temperament(v) { if (!/^temperament/.test(vue.fenetre)) vue.retour = vue.fenetre; vue.fenetre = `temperament:${v}`; dessiner(); },
  fermer() { vue.fenetre = /^temperament/.test(vue.fenetre) ? vue.retour : /^affiche/.test(vue.fenetre) ? "fin" : null; dessiner(); },
  annuler() { Object.assign(vue, { sel: null, erreur: "" }); dessiner(); },
  remplacer() { vue.remplace = vue.etat.reveles.length; dessiner(); },
  recruter() { faire({ type: "recruter", c: vue.sel }); },
  choisir(v) { const [k, x] = v.split(":"); vue.effet = { ...vue.effet, [k]: x }; dessiner(); },
  recommencer() { vue.effet = {}; dessiner(); },
  causette() { Causette.basculer(); },
  reagir(v) { Causette.reagir(v); },
  appliquer() { faire({ type: "effet", ...etapeEffet(vue.etat).options[0] }); },
};

document.addEventListener("click", (ev) => {
  appui = false;
  if (ev.target.closest(".revelation")) return annonceSuivante();
  const carte = ev.target.closest("[data-case]");
  if (carte) {
    // Toucher le bandeau d'un Tempérament, ou une affiche qui en porte un et qu'on ne peut pas choisir, montre son effet
    const c = +carte.dataset.case, e = tableVue(), t = e.temperaments[c], libre = etatsCartes(e).jouables.includes(c);
    if (t && (!libre || ev.target.closest(".bande"))) {
      if (libre && !e.attente) vue.sel = c;
      return commandes.temperament(`${t.carte},${c}`);
    }
    return cliquerCase(c);
  }
  const b = ev.target.closest("button[data-f]");
  if (b && !b.disabled) commandes[b.dataset.f]?.(b.dataset.v);
});
addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") { if (Causette.ouvert()) Causette.basculer(); else if (vue.fenetre) commandes.fermer(); else if (vue.sel !== null) commandes.annuler(); }
  if (ev.key === "Enter" && ev.target.tagName === "INPUT" && ev.target.id !== "mot") commandes[ev.target.id === "code" ? "rejoindre-code" : ev.target.id === "locaux" ? "local" : vue.code ? "rejoindre-lien" : "creer"]();
});
addEventListener("pagehide", () => salon && salon.direAdieu());
addEventListener("pageshow", (ev) => ev.persisted && salon && salon.presence(true));
addEventListener("visibilitychange", () => document.visibilityState === "visible" && salon && salon.cle && salon.presence(true));
addEventListener("hashchange", () => {
  const c = normaliserCode(location.hash);
  if (c.length === 10 && c !== vue.code) { if (salon) salon.fermer(); salon = null; Object.assign(vue, { ecran: "accueil", etat: null, code: c }); dessiner(); }
});

(async () => {
  document.getElementById("fond").innerHTML = Scene.fond();
  const c = normaliserCode(location.hash);
  if (c.length === 10) vue.code = c;
  // Les titres se mesurent avec la vraie police
  await Promise.race([document.fonts.load("900 100px Archivo", "ÉA★•"), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
  Programme.charger().then(() => /^(fin|affiche)/.test(vue.fenetre) && dessiner());
  await choisirIdentite();
  if (vue.code && moi.nom && lireSalon(vue.code).doc) rejoindre(vue.code, false);
  else dessiner();
})();
