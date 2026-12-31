// Les affiches des artistes, clouées en grille, et les gemmes qui glissent de l'une à l'autre.
const badge = (t, classe = "") => `<img class="badge ${classe}" src="${TALENTS[t].image}" alt="${TALENTS[t].nom}">`;
const couleur = (i) => `--j:var(--joueur-${i});--jt:var(--texte-${i})`;
const initiale = (j) => esc(Array.from(j.nom)[0].toUpperCase());
const etoiles = (n) => `<span class="etoiles" role="img" aria-label="${n} étoile${n > 1 ? "s" : ""}">${"★".repeat(n)}</span>`;
const TAILLES = ["M30 4H70L96 30V70L70 96H30L4 70V30Z", "M50 2L96 50L50 98L4 50Z", "M27 6H73L97 50L73 94H27L3 50Z", "M8 8H92V62L50 97L8 62Z", "M50 3L97 36L80 94H20L3 36Z"];
// Chaque joueur a sa couleur et sa taille de pierre
const gemme = (e, i) => `<span class="gem" style="${couleur(i)}"><svg viewBox="0 0 100 100" aria-hidden="true"><path class="g0" d="${TAILLES[i]}"/><path class="g1" d="${TAILLES[i]}" transform="translate(21 21) scale(.58)"/></svg><b>${initiale(e.joueurs[i])}</b></span>`;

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
// Un numéro : le faisceau du projecteur, puis l'artiste en scène
const portrait = (a) => `<span class="numero"><span class="rond"></span><span class="artiste" style="background-image:url(${a.image})"></span></span>`;
function visuel(id) {
  const a = ARTISTES[id], [peuple, nom] = scinder(a);
  return `<span class="papier">${portrait(a)}<span class="pancarte"><span class="nom"><i>${peuple}</i>${titre(nom, 84, 16)}</span><span class="talents"></span></span></span>`;
}

// Symboles imprimés, gagnés (cerclés) et perdus (barrés)
function symboles(id, t) {
  const a = ARTISTES[id];
  return LETTRES.map((k) => {
    const base = a.talents.split(k).length - 1, v = t[k];
    return badge(k).repeat(Math.min(base, v)) + badge(k, "gagne").repeat(Math.max(0, v - base)) + `<span class="perdu">${badge(k)}</span>`.repeat(Math.max(0, base - v));
  }).join("");
}

const Mur = (() => {
  let hote, cartes = [], gemmes = new Map(), cle = "", taille = "", obs;

  function legende(e, c, jouable) {
    const a = ARTISTES[e.grille[c]], t = talentsDe(e, c), g = proprio(e, c), prevu = temperamentPrevu(e, c), carte = e.temperaments[c];
    return [a.nom, `${etoilesDe(e, c)} étoile${etoilesDe(e, c) > 1 ? "s" : ""}`, LETTRES.filter((k) => t[k]).map((k) => `${t[k]} ${TALENTS[k].nom}`).join(", ") || "aucun talent",
      a.vedette && "fort tempérament", prevu === "?" ? "Tempérament inconnu" : prevu ? `Tempérament à venir : ${TEMPERAMENTS[prevu].nom}` : carte && `Tempérament révélé : ${TEMPERAMENTS[carte.carte].nom}`,
      g !== null && `recruté par ${e.joueurs[g].nom}`, jouable ? "sélectionnable" : carte && "toucher pour lire l'effet du Tempérament"].filter(Boolean).join(". ");
  }

  function planter(e, graine) {
    const bois = hote.querySelector(".bois"), g = hote.querySelector(".grille"), w = Math.round(g.offsetWidth), h = Math.round(g.offsetHeight);
    const t = `${w}/${h}/${e.lignes}`;
    if (!w || t === taille) return;
    taille = t;
    bois.innerHTML = Scene.gradins(e.lignes, w, h);
  }

  function construire(e, graine) {
    hote.style.setProperty("--cols", e.colonnes);
    hote.style.setProperty("--ligs", e.lignes);
    hote.innerHTML = `<div class="bois" aria-hidden="true"></div><div class="grille"></div><div class="gemmes" aria-hidden="true"></div>`;
    cartes = e.grille.map((id, c) => {
      const a = ARTISTES[id], b = document.createElement("button");
      b.dataset.case = c;
      b.style.cssText = `--n:${c};--elan:${((id * 37 + c * 13) % 24) / -10}s`;
      b.innerHTML = `${visuel(id)}<span class="bande"></span><span class="popularite"></span>${a.vedette ? '<span class="fort">!</span>' : ""}`;
      hote.children[1].append(b);
      return b;
    });
    gemmes = new Map();
    taille = "";
    obs?.disconnect();
    obs = new ResizeObserver(() => planter(e, graine));
    obs.observe(hote.children[1]);
  }

  // etats : { jouables, choisie, voisines, source, axe }
  function montrer(conteneur, e, etats, graine) {
    const k = `${graine}/${e.jour}`;
    if (hote !== conteneur || k !== cle) { hote = conteneur; cle = k; construire(e, graine); }
    const attente = etats.jouables.length > 0;
    cartes.forEach((b, c) => {
      const a = ARTISTES[e.grille[c]], g = proprio(e, c), t = e.temperaments[c], jouable = etats.jouables.includes(c);
      b.className = ["affiche", a.peuple, a.vedette && "vedette", jouable && "jouable", attente && !jouable && c !== etats.source && c !== etats.choisie && "retrait",
        c === etats.choisie && "choisie", c === etats.source && "source", etats.voisines.includes(c) && "voisine", g !== null && "prise"].filter(Boolean).join(" ");
      b.style.setProperty("--j", g === null ? "transparent" : `var(--joueur-${g})`);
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
        d.innerHTML = gemme(e, Math.floor(g / 3));
        hote.lastChild.append(d);
        gemmes.set(g, d);
      }
      d.style.left = `${((c % e.colonnes) / e.colonnes) * 100}%`;
      d.style.top = `${(Math.floor(c / e.colonnes) / e.lignes) * 100}%`;
    });
    for (const [g, d] of gemmes) if (!vues.has(g)) { d.remove(); gemmes.delete(g); }
  }
  return { montrer, oublier() { cle = ""; hote = null; obs?.disconnect(); } };
})();
