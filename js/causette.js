// Réactions rapides et chat écrit. Les mots passent par le même salon chiffré que les coups ; rien n'est gardé ailleurs que chez les joueurs.
const REACTIONS = [["👏", "Bravo !"], ["🌟", "Quel talent !"], ["😱", "Oh non !"], ["😂", "Trop drôle !"], ["🦊", "Voleur !"], ["⏳", "C'est à toi !"]];

const Causette = (() => {
  const LONGUEUR = 240, GARDES = 80;
  const $zone = document.getElementById("causette"), $bulles = document.getElementById("bulles");
  let mots = [], vus = new Set(), code = "", ouvert = false, nonLus = 0, dernier = 0, relais;

  // Un mot vient d'un autre navigateur : on ne garde que ce qu'on attend, à la bonne taille
  const propre = (m) => {
    if (!m || typeof m.id !== "string" || typeof m.de !== "string") return null;
    const r = Number.isInteger(m.r) && REACTIONS[m.r] ? m.r : null, texte = r === null ? String(m.texte ?? "").trim().slice(0, LONGUEUR) : "";
    if (r === null && !texte) return null;
    return { id: m.id.slice(0, 40), de: m.de.slice(0, 40), nom: String(m.nom).slice(0, 20), place: Number.isInteger(m.place) && m.place >= 0 && m.place < 5 ? m.place : null, t: Number.isFinite(m.t) ? m.t : 0, r, texte };
  };
  const contenu = (m) => (m.r === null ? esc(m.texte) : `<b class="emoji">${REACTIONS[m.r][0]}</b> ${esc(REACTIONS[m.r][1])}`);
  const signature = (m) => `${m.place === null ? "" : pierre(m.place)}<strong>${m.de === moi.id ? "Vous" : esc(m.nom)}</strong>`;

  function ajouter(brut, direct) {
    const m = propre(brut);
    if (!m || vus.has(m.id)) return false; // le même mot arrive par chaque relais
    vus.add(m.id);
    mots.push(m);
    mots.sort((a, b) => a.t - b.t);
    if (mots.length > GARDES) mots = mots.slice(-GARDES);
    if (direct) {
      if (m.de !== moi.id && !ouvert && m.r === null) nonLus++;
      if (!ouvert || m.r !== null) bulle(m);
    }
    return true;
  }
  function recevoir(liste, direct) {
    if (liste.slice(-GARDES).map((m) => ajouter(m, direct)).some(Boolean)) { garder(sessionStorage, "ce8:mots:" + code, JSON.stringify(mots)); peindre(); }
  }
  function bulle(m) {
    const d = document.createElement("p");
    d.className = m.r === null ? "bulle" : "bulle reaction";
    d.innerHTML = `${signature(m)}<span>${contenu(m)}</span>`;
    $bulles.append(d);
    while ($bulles.children.length > 4) $bulles.firstChild.remove();
    setTimeout(() => d.remove(), m.r === null ? 6500 : 3600);
  }

  function dire(quoi) {
    if (!salon) return false;
    if (!vue.liaison) { noter("Connexion perdue : votre message n'est pas parti."); return false; }
    const place = vue.etat ? maPlace() : -1;
    const m = { id: nouveauCode(), de: moi.id, nom: moi.nom, place, t: Math.max(Date.now(), (mots.at(-1)?.t || 0) + 1), ...quoi };
    noter("");
    recevoir([m], true);
    salon.parler(m);
    return true;
  }
  const noter = (texte) => { const p = document.getElementById("causette-note"); if (p) p.textContent = texte; };

  function peindre() {
    const l = document.getElementById("mots");
    if (!l) return;
    const bas = l.scrollHeight - l.scrollTop - l.clientHeight < 60;
    l.innerHTML = mots.map((m) => `<li class="${m.de === moi.id ? "mien" : ""}">${signature(m)}<span>${contenu(m)}</span></li>`).join("") || '<li class="vide">Aucun message pour l\'instant. Dites bonjour !</li>';
    if (bas) l.scrollTop = l.scrollHeight;
    const b = $zone.querySelector("[data-f=causette]");
    b.innerHTML = `Chat${nonLus ? ` <span class="non-lus">${nonLus}</span>` : ""}`;
    b.setAttribute("aria-label", nonLus ? `Chat, ${pluriel(nonLus, "message")} à lire` : "Chat");
    b.setAttribute("aria-expanded", ouvert);
    $zone.classList.toggle("ouvert", ouvert);
  }

  // Suit l'écran : présent dès le salon d'attente, absent quand on joue sur un seul écran
  function suivre() {
    const actif = !!salon && vue.ecran !== "accueil";
    document.body.classList.toggle("avec-causette", actif);
    if (!actif) { if (code) { code = ""; ouvert = false; $zone.innerHTML = $bulles.innerHTML = ""; } return; }
    if (code === vue.code) return;
    code = vue.code; mots = []; vus = new Set(); nonLus = 0; ouvert = false;
    $zone.innerHTML = `<div class="fil"><header><h2>Chat des joueurs</h2><button class="lien" data-f="causette">Fermer</button></header>
      <ol id="mots" tabindex="0" aria-label="Messages"></ol><p id="causette-note" role="alert"></p>
      <form id="parler"><input id="mot" maxlength="${LONGUEUR}" autocomplete="off" enterkeyhint="send" aria-label="Votre message" placeholder="Votre message"><button class="btn">Envoyer</button></form></div>
      <div class="reactions" role="group" aria-label="Réagir">${REACTIONS.map(([e, t], i) => `<button data-f="reagir" data-v="${i}" title="${esc(t)}" aria-label="${esc(t)}">${e}</button>`).join("")}<button class="btn" data-f="causette"></button></div>`;
    // Le bouton de la barre d'abord : c'est lui qui porte le nombre de messages non lus
    $zone.prepend($zone.lastElementChild);
    try { recevoir(JSON.parse(lire(sessionStorage, "ce8:mots:" + code)) || [], false); } catch { /* rien de gardé */ }
    peindre();
  }

  $zone.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const i = document.getElementById("mot"), texte = i.value.trim();
    if (texte && dire({ texte })) i.value = "";
    const l = document.getElementById("mots");
    l.scrollTop = l.scrollHeight;
    i.focus();
  });

  return {
    suivre, recevoir,
    ouvert: () => ouvert,
    basculer() {
      ouvert = !ouvert;
      if (ouvert) { nonLus = 0; $bulles.innerHTML = ""; }
      peindre();
      if (ouvert) { const l = document.getElementById("mots"); l.scrollTop = l.scrollHeight; document.getElementById("mot").focus({ preventScroll: true }); }
      else $zone.querySelector("[data-f=causette]").focus({ preventScroll: true });
    },
    reagir(r) { if (Date.now() - dernier < 700) return; dernier = Date.now(); dire({ r: +r }); },
    // Quelqu'un arrive ou revient : un seul joueur, tiré au sort par le délai, lui renvoie la conversation
    rappeler() { clearTimeout(relais); if (mots.length) relais = setTimeout(() => salon?.rappelerMots(mots), 300 + Math.random() * 1500); },
    rappeles() { clearTimeout(relais); },
  };
})();
