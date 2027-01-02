// Les affiches des artistes, clouées en grille, et les gemmes qui glissent de l'une à l'autre.
const badge = (t, classe = "") => `<img class="badge ${classe}" src="${TALENTS[t].image}" alt="${TALENTS[t].nom}">`;
const couleur = (i) => `--j:var(--joueur-${i});--jt:var(--texte-${i})`;
const etoiles = (n) => `<span class="etoiles" role="img" aria-label="${n} étoile${n > 1 ? "s" : ""}">${"★".repeat(n)}</span>`;
// Chaque joueur a sa pierre : topaze, rubis, saphir, émeraude, diamant (images produites par pierres/pierres.py)
const PIERRES = ["topaze", "rubis", "saphir", "émeraude", "diamant"];
const pierre = (i) => `<span class="gem"><img src="images/gemmes/${i}.png" alt="" title="${PIERRES[i]}"></span>`;

/* Titres justifiés, comme en typographie d'affiche : la police s'élargit ou se resserre pour remplir la ligne. */
const Titres = (() => {
  const connus = new Map();
  let regle;
  function mesurer(texte, chasse) {
    if (!regle) { regle = document.createElement("span"); regle.className = "titre regle"; document.body.append(regle); }
    regle.style.fontStretch = chasse + "%";
    regle.textContent = texte;
    return regle.getBoundingClientRect().width / 100;
  }
  // largeur et plafond en unités libres (cqw) ; rend le style de la ligne
  function style(texte, largeur, plafond, unite = "cqw") {
    const cle = [texte, largeur, plafond, unite].join("|");
    if (connus.has(cle)) return connus.get(cle);
    const etroit = mesurer(texte, 62), large = mesurer(texte, 125), voulu = largeur / plafond;
    let chasse = 62 + 63 * Math.min(1, Math.max(0, (voulu - etroit) / (large - etroit)));
    const taille = Math.min(plafond, largeur / mesurer(texte, chasse));
    const s = `font-size:${taille.toFixed(2)}${unite};font-stretch:${chasse.toFixed(1)}%`;
    connus.set(cle, s);
    return s;
  }
  return { style, vider: () => connus.clear() };
})();
const titre = (texte, largeur, plafond, classe = "", unite) => { const t = texte.toUpperCase(); return `<span class="titre ${/[ÀÂÉÈÊËÎÏÔÖÛÜ]/.test(t) ? "accent" : ""} ${classe}" style="${Titres.style(t, largeur, plafond, unite)}">${esc(t)}</span>`; };

const scinder = (a) => { const k = a.nom.indexOf(" "); return [a.nom.slice(0, k), a.nom.slice(k + 1)]; };
// Un artiste : son rond, la place vide où se pose la gemme, puis le bandeau (peuple, recruteur) et son nom
const portrait = (a) => `<span class="numero"><span class="rond"></span><span class="artiste" style="background-image:url(${a.image})"></span></span>`;
function visuel(id, peuple) {
  const a = ARTISTES[id], nom = scinder(a)[1];
  return `<span class="papier">${portrait(a)}<span class="place"></span><span class="barre"><i class="peuple">${etiquette(a, peuple)}</i><b class="a-qui"></b></span><span class="pancarte"><span class="nom">${titre(nom, 92, 19)}</span><span class="talents"></span></span></span>`;
}
// Le peuple de l'artiste ; s'il a changé (Métamorphe), le jeton du nouveau peuple
const etiquette = (a, peuple = a.peuple) => (peuple === a.peuple ? PEUPLES[peuple] : `<span class="jeton ${peuple}">→ ${PEUPLES[peuple]}</span>`);

// Symboles imprimés, gagnés (cerclés) et perdus (barrés)
function symboles(id, t) {
  const a = ARTISTES[id];
  return LETTRES.map((k) => {
    const base = a.talents.split(k).length - 1, v = t[k];
    return badge(k).repeat(Math.min(base, v)) + badge(k, "gagne").repeat(Math.max(0, v - base)) + `<span class="perdu">${badge(k)}</span>`.repeat(Math.max(0, base - v));
  }).join("");
}

const Mur = (() => {
  let hote, cartes = [], gemmes = new Map(), cle = "", obs;

  function legende(e, c, jouable) {
    const a = ARTISTES[e.grille[c]], t = talentsDe(e, c), g = proprio(e, c), prevu = temperamentPrevu(e, c), carte = e.temperaments[c];
    return [a.nom, peupleDe(e, c) !== a.peuple && `devenu ${PEUPLES[peupleDe(e, c)]}`, `${etoilesDe(e, c)} étoile${etoilesDe(e, c) > 1 ? "s" : ""}`, LETTRES.filter((k) => t[k]).map((k) => `${t[k]} ${TALENTS[k].nom}`).join(", ") || "aucun talent",
      a.vedette && "fort tempérament", prevu === "?" ? "Tempérament inconnu" : prevu ? `Tempérament à venir : ${TEMPERAMENTS[prevu].nom}` : carte && `Tempérament révélé : ${TEMPERAMENTS[carte.carte].nom}`,
      g !== null && `recruté par ${e.joueurs[g].nom}`, jouable ? "sélectionnable" : carte && "toucher pour lire l'effet du Tempérament"].filter(Boolean).join(". ");
  }

  // Chaque gemme se pose exactement sur la place de sa carte, quelle que soit la forme de celle-ci
  function placer() {
    for (const d of gemmes.values()) {
      let x = 0, y = 0;
      const p = cartes[d.dataset.c].querySelector(".place");
      for (let n = p; n && n !== hote; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      d.style.cssText = `left:${x}px;top:${y}px;width:${p.offsetWidth}px;height:${p.offsetHeight}px`;
    }
  }

  function construire(e) {
    hote.style.setProperty("--cols", e.colonnes);
    hote.style.setProperty("--ligs", e.lignes);
    hote.innerHTML = `<div class="grille"></div><div class="gemmes" aria-hidden="true"></div>`;
    cartes = e.grille.map((id, c) => {
      const a = ARTISTES[id], b = document.createElement("button");
      b.dataset.case = c;
      b.style.cssText = `--n:${c};--elan:${((id * 37 + c * 13) % 24) / -10}s`;
      b.innerHTML = `${visuel(id)}<span class="bande"></span><span class="popularite"></span>${a.vedette ? '<span class="fort">!</span>' : ""}`;
      hote.firstChild.append(b);
      return b;
    });
    gemmes = new Map();
    obs?.disconnect();
    obs = new ResizeObserver(placer);
    obs.observe(hote.firstChild);
  }

  // etats : { jouables, choisie, voisines, source, axe }
  function montrer(conteneur, e, etats, graine) {
    const k = `${graine}/${e.jour}`;
    if (hote !== conteneur || k !== cle) { hote = conteneur; cle = k; construire(e); }
    const attente = etats.jouables.length > 0;
    cartes.forEach((b, c) => {
      const a = ARTISTES[e.grille[c]], g = proprio(e, c), t = e.temperaments[c], jouable = etats.jouables.includes(c);
      b.className = ["affiche", a.peuple, a.vedette && "vedette", jouable && "jouable", attente && !jouable && (e.attente || g === null) && c !== etats.source && c !== etats.choisie && "retrait",
        c === etats.choisie && "choisie", c === etats.source && "source", etats.voisines.includes(c) && "voisine", g !== null && "prise"].filter(Boolean).join(" ");
      b.style.setProperty("--j", g === null ? "transparent" : `var(--joueur-${g})`);
      b.style.setProperty("--jt", g === null ? "inherit" : `var(--texte-${g})`);
      const q = b.querySelector(".a-qui"), qh = g === null ? "" : e.joueurs[g].nom;
      if (q.textContent !== qh) q.textContent = qh;
      const i = b.querySelector(".peuple"), ih = etiquette(a, peupleDe(e, c));
      if (i.dataset.h !== ih) { i.dataset.h = ih; i.innerHTML = ih; }
      // Avant de recruter, ma pierre apparaît en transparence à sa future place
      b.querySelector(".place").style.backgroundImage = c === etats.choisie && !e.attente ? `url(images/gemmes/${aLaMain(e)}.png)` : "";
      b.setAttribute("aria-disabled", String(!jouable && !t));
      b.setAttribute("aria-label", legende(e, c, jouable));
      const s = b.querySelector(".talents"), html = symboles(e.grille[c], talentsDe(e, c));
      if (s.dataset.h !== html) { s.classList.toggle("change", s.dataset.h !== undefined); s.dataset.h = html; s.innerHTML = html; }
      const p = b.querySelector(".popularite"), ph = etoiles(etoilesDe(e, c));
      if (p.dataset.n !== ph) { if (p.dataset.n !== undefined) p.classList.add("change"); p.dataset.n = ph; p.innerHTML = ph; }
      const r = b.querySelector(".bande"), rh = t ? TEMPERAMENTS[t.carte].nom : "";
      r.className = `bande ${t ? (t.joue ? "joue" : "avenir") : ""}`;
      if (r.textContent !== rh) r.textContent = rh;
      b.querySelector(".fort")?.classList.toggle("calme", !!(t && t.joue));
    });
    // Une gemme garde son élément d'un coup à l'autre : elle glisse vers sa nouvelle place
    const vues = new Set();
    e.gemmes.forEach((g, c) => {
      if (g === null) return;
      vues.add(g);
      let d = gemmes.get(g);
      if (!d) {
        d = document.createElement("div");
        d.className = "pose";
        d.innerHTML = pierre(Math.floor(g / 3));
        hote.lastChild.append(d);
        gemmes.set(g, d);
      }
      d.dataset.c = c;
    });
    for (const [g, d] of gemmes) if (!vues.has(g)) { d.remove(); gemmes.delete(g); }
    placer();
  }
  return { montrer, oublier() { cle = ""; hote = null; obs?.disconnect(); } };
})();
