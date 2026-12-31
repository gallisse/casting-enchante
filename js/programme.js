// Les affiches de fin : de vraies affiches de spectacle, une par joueur, chacune dans le style d'un imprimeur différent.
const Programme = (() => {
  const W = 600, H = 880, f = (n) => +n.toFixed(1), x = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const toile = document.createElement("canvas").getContext("2d"), TEXTE = "Archivo";
  // Une ligne composée à la largeur voulue, sans dépasser un corps maximal
  function corps(t, police, large, maxi, graisse) { toile.font = `${graisse} 100px "${police}"`; return Math.min(maxi, large / toile.measureText(t).width * 100); }
  function ligne(t, y, { police = TEXTE, large = 520, maxi = 60, c, ombre, graisse = police === TEXTE ? 800 : 400, cx = 300, plus = "" }) {
    const s = f(corps(t, police, large, maxi, graisse)), a = `x="${cx}" text-anchor="middle" font-family="'${police}', Archivo, sans-serif" font-weight="${graisse}" font-size="${s}" ${plus}`;
    return `${ombre ? `<text ${a} y="${f(y + s * .05)}" dx="${f(s * .05)}" fill="${ombre}">${x(t)}</text>` : ""}<text ${a} y="${f(y)}" fill="${c}">${x(t)}</text>`;
  }
  const rayons = (cx, cy, n, c, r = 1000) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, b = a + Math.PI / n; return `<path fill="${c}" d="M${cx} ${cy}L${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}L${f(cx + r * Math.cos(b))} ${f(cy + r * Math.sin(b))}Z"/>`; }).join("");
  const etoile = (cx, cy, r, c) => `<path fill="${c}" d="M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .42 : r; return `${f(cx + q * Math.cos(a))} ${f(cy + q * Math.sin(a))}`; }).join("L")}Z"/>`;
  const sapins = (y, c, k = 1) => [30, 95, 165, 430, 505, 575].map((p, i) => `<path fill="${c}" d="M${p} ${y - (190 + (i * 53) % 70) * k}l34 70h-16l34 66h-20l36 74h-136l36 -74h-20l34 -66h-16z"/>`).join("");
  const cadre = (c, m, e) => `<rect x="${m}" y="${m}" width="${W - 2 * m}" height="${H - 2 * m}" fill="none" stroke="${c}" stroke-width="${e}"/>`;

  // Cinq imprimeurs. titre : deux lignes ; pieds : couleur du bandeau ; fond() : ce qui est imprimé derrière la troupe
  const STYLES = [
    { police: "Rye", titre: ["Le Grand Cirque", "de la Clairière"], c: "#b3201c", ombre: "#f0b63a", texte: "#33140e", bande: "#b3201c", surBande: "#fbeecb", papier: "#fbeecb",
      fond: () => `<g opacity=".9">${rayons(300, 470, 22, "#f3c969")}</g><path fill="#b3201c" d="M22 640C160 600 440 600 578 640V880H22Z"/><path fill="#8f1613" d="M22 662C160 622 440 622 578 662V880H22Z"/>${cadre("#b3201c", 34, 6)}${cadre("#b3201c", 44, 1.6)}${[[34, 34], [566, 34], [34, 846], [566, 846]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="15" fill="#b3201c"/>${etoile(a, b, 11, "#fbeecb")}`).join("")}` },
    { police: "Limelight", titre: ["Cabaret", "de Minuit"], c: "#f3cf7a", ombre: "#0a0f24", texte: "#f5e6bd", bande: "#d9a441", surBande: "#d9a441", papier: "#121a38",
      fond: () => `${Array.from({ length: 9 }, (_, i) => `<circle cx="300" cy="655" r="${430 - i * 46}" fill="${i % 2 ? "#1c2a57" : "#253670"}" stroke="#d9a441" stroke-width="2.4"/>`).join("")}${rayons(300, 655, 26, "#d9a44122", 430)}<rect x="22" y="648" width="556" height="210" fill="#0d142d"/><path d="M22 648H578" stroke="#d9a441" stroke-width="5"/>${cadre("#d9a441", 34, 3)}${cadre("#d9a441", 41, 1.2)}` },
    { police: "Shrikhand", titre: ["La Fièvre", "des Sous-Bois"], c: "#fff0c9", ombre: "#7b1d3d", texte: "#fff0c9", bande: "#7b1d3d", surBande: "#fff0c9", papier: "#e8552b",
      fond: () => `${["#f07f2d", "#f6a93b", "#f9c95c", "#e8552b", "#c8354a", "#7b1d3d"].map((c, i) => `<path fill="none" stroke="${c}" stroke-width="42" d="M-20 ${330 + i * 40}C120 ${190 + i * 40} 210 ${470 + i * 34} 330 ${330 + i * 40}S520 ${250 + i * 40} 640 ${370 + i * 40}"/>`).join("")}<path fill="#7b1d3d" d="M0 610C120 570 230 650 340 605S520 580 600 620V880H0Z"/>` },
    { police: "Alfa Slab One", titre: ["GRAND GALA", "DES RACINES"], c: "#16323a", ombre: "", texte: "#16323a", bande: "#16323a", surBande: "#efe3c8", papier: "#efe3c8",
      fond: () => `<rect x="22" y="268" width="556" height="382" fill="#e0a53a"/><circle cx="300" cy="455" r="170" fill="#efe3c8"/>${sapins(650, "#2f7a78", .95)}<rect x="22" y="262" width="556" height="7" fill="#16323a"/><rect x="22" y="274" width="556" height="2.5" fill="#16323a"/><rect x="22" y="640" width="556" height="14" fill="#16323a"/>` },
    { police: "Abril Fatface", titre: ["Le Bal", "des Lucioles"], c: "#fdf3dc", ombre: "", texte: "#fdf3dc", bande: "#5c0f22", surBande: "#fdf3dc", papier: "#24405c",
      fond: () => `<circle cx="300" cy="420" r="185" fill="#f6e3a8"/><circle cx="300" cy="420" r="185" fill="none" stroke="#f6e3a8" stroke-opacity=".25" stroke-width="44"/>${sapins(655, "#142a3f", 1.15)}${Array.from({ length: 34 }, (_, i) => `<circle cx="${40 + (i * 157) % 520}" cy="${250 + (i * 89) % 330}" r="${2 + i % 3}" fill="#ffe98a"/>`).join("")}<rect x="22" y="640" width="556" height="218" fill="#5c0f22"/>${[-1, 1].map((k) => `<g transform="translate(${k < 0 ? 0 : 600} 0) scale(${-k} 1)"><path fill="#a01c34" d="M22 22H118C122 260 96 480 58 660H22Z"/><path fill="#7c1328" d="M44 22H62C62 260 56 470 44 660H34C42 470 46 240 44 22ZM86 22H102C102 250 82 460 56 650C72 470 88 250 86 22Z"/></g>`).join("")}<path d="M22 640H578" stroke="#f6c65a" stroke-width="6" stroke-dasharray="3 9"/>` },
  ];

  // La troupe réunie : trois têtes d'affiche devant, les autres derrière
  const PLACES = [[300, 640, 292], [120, 634, 236], [480, 634, 236], [208, 540, 214], [392, 540, 214], [84, 488, 192], [516, 488, 192], [222, 432, 182], [378, 432, 182]];
  function affiche(e, r) {
    const j = e.joueurs[r.i], S = STYLES[r.i % STYLES.length], id = `pr${r.i}`, troupe = e.bilans.flatMap((b) => b.joueurs[r.i].troupe).sort((a, b) => b.etoiles - a.etoiles);
    const noms = troupe.map((t) => ARTISTES[t.id].nom), bandeau = S.surBande, nain = NAINS[j.nain].nom;
    const perso = (k) => { const [cx, sol, h] = PLACES[k], c = h * .92; return `<image href="images/affiches/${troupe[k].id}.webp" x="${f(cx - c / 2)}" y="${f(sol - c * .98)}" width="${f(c)}" height="${f(c)}" preserveAspectRatio="xMidYMax"/>`; };
    const rang = (l) => `<g filter="url(#${id}d)">${l.filter((k) => troupe[k]).map(perso).join("")}</g>`;
    const autres = noms.slice(3), moitie = Math.ceil(autres.length / 2), T = { police: S.police };
    const lieu = S.police === "Rye" ? S.surBande : S.texte;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${x(`Affiche : ${S.titre.join(" ")}, présenté par ${j.nom} et ${nain}. Avec ${noms.join(", ")}.`)}"><defs>
      <filter id="${id}d" x="-5%" y="-5%" width="110%" height="112%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.3" result="a"/><feFlood flood-color="#fdf6e3"/><feComposite in2="a" operator="in" result="b"/><feOffset in="a" dx="3" dy="5" result="o"/><feFlood flood-color="#1a1026" flood-opacity=".38"/><feComposite in2="o" operator="in" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="${id}g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="${r.i + 3}"/><feColorMatrix values="0 0 0 0 .25  0 0 0 0 .17  0 0 0 0 .1  .9 .5 0 0 -.52"/></filter>
      <filter id="${id}u" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="4" seed="${r.i * 7 + 11}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .9  2.6 1.6 0 0 -2.55"/></filter>
      <linearGradient id="${id}v" x2="1" y2="0"><stop stop-color="#000" stop-opacity="0"/><stop offset=".485" stop-color="#000" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity=".3"/><stop offset=".512" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}h" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".1"/><stop offset=".325" stop-color="#000" stop-opacity=".09"/><stop offset=".333" stop-color="#fff" stop-opacity=".4"/><stop offset=".342" stop-color="#fff" stop-opacity=".05"/><stop offset=".66" stop-color="#000" stop-opacity=".1"/><stop offset=".667" stop-color="#fff" stop-opacity=".4"/><stop offset=".676" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
      <clipPath id="${id}c"><rect x="22" y="22" width="556" height="836"/></clipPath><clipPath id="${id}t"><rect x="22" y="22" width="556" height="636"/></clipPath>
      <clipPath id="${id}b"><path d="M2 3L140 1 300 4 455 1 598 3 597 210 599 430 597 640 599 877 430 879 290 876 130 879 2 877 4 660 1 440 3 220Z"/></clipPath></defs>
      <g clip-path="url(#${id}b)"><rect width="${W}" height="${H}" fill="#f7f0de"/><g clip-path="url(#${id}c)"><rect width="${W}" height="${H}" fill="${S.papier}"/>${S.fond()}</g>
      ${ligne(`${j.nom} et ${nain} présentent`, 76, { c: S.texte, large: 470, maxi: 25 })}
      ${ligne(S.titre[0], 154, { ...T, c: S.c, ombre: S.ombre, large: 480, maxi: 92 })}${ligne(S.titre[1], 230, { ...T, c: S.c, ombre: S.ombre, large: 500, maxi: 84 })}
      <g clip-path="url(#${id}t)">${rang([7, 8, 5, 6])}${rang([3, 4])}${rang([1, 2, 0])}</g>
      ${ligne(noms[0], 703, { ...T, c: lieu, large: 480, maxi: 46 })}${noms[1] ? ligne(noms.slice(1, 3).join("  •  "), 734, { ...T, c: lieu, large: 490, maxi: 29 }) : ""}
      ${autres.length ? ligne(`avec ${autres.slice(0, moitie).join(", ")}`, 760, { c: lieu, large: 480, maxi: 18, graisse: 700 }) + ligne(autres.slice(moitie).join(", "), 781, { c: lieu, large: 480, maxi: 18, graisse: 700 }) : ""}
      <rect x="56" y="794" width="488" height="42" fill="${S.police === "Alfa Slab One" ? S.bande : S.surBande}"/>${ligne("Grande Clairière  •  Soir de pleine lune  •  Au lever des lucioles", 812, { c: S.police === "Alfa Slab One" ? S.surBande : S.bande === "#d9a441" ? "#121a38" : S.bande, large: 460, maxi: 16 })}${ligne("Entrée : trois noisettes. Gratuit pour les champignons.", 829, { c: S.police === "Alfa Slab One" ? S.surBande : S.bande === "#d9a441" ? "#121a38" : S.bande, large: 440, maxi: 13, graisse: 600 })}
      <text transform="translate(17 850) rotate(-90)" font-family="Archivo" font-size="7.5" fill="#5b4a38">Imprimerie du Vieux Chêne, Forêt enchantée. Ne pas jeter dans la rivière.</text>
      ${r.prix ? `<g transform="translate(517 ${r.rang === 1 ? 318 : 302}) rotate(13) scale(.9)"><circle r="59" fill="#ffd21f"/><circle r="52" fill="none" stroke="#1b1440" stroke-width="2.4"/>${etoile(0, -30, 13, "#1b1440")}${ligne("PRIX", 7, { c: "#1b1440", cx: 0, large: 76, maxi: 30, graisse: 900 })}${ligne("DU PUBLIC", 27, { c: "#1b1440", cx: 0, large: 84, maxi: 18, graisse: 900 })}</g>` : ""}
      ${r.rang === 1 ? `<g transform="translate(${r.prix ? 270 : 300} 275) rotate(-3)"><path d="M-206 -20L206 -23 200 0 208 20 -204 22 -199 0Z" fill="#fffdf3"/><path d="M-196 -14H196M-196 15H196" stroke="#c0163a" stroke-width="2"/>${ligne("LE PLUS GRAND SPECTACLE DE LA FORÊT", 8, { c: "#c0163a", cx: 0, large: 372, maxi: 24, graisse: 900 })}</g>` : ""}
      <rect width="${W}" height="${H}" filter="url(#${id}g)" opacity=".34"/><rect width="${W}" height="${H}" filter="url(#${id}u)" opacity=".3"/><rect width="${W}" height="${H}" fill="url(#${id}v)"/><rect width="${W}" height="${H}" fill="url(#${id}h)"/></g>
      ${[[28, 10, -38], [572, 10, 40], [28, 870, 36], [572, 870, -40]].map(([a, b, q]) => `<rect x="-34" y="-11" width="68" height="22" transform="translate(${a} ${b}) rotate(${q})" fill="#efe2b4" fill-opacity=".78" stroke="#c9b67a" stroke-opacity=".5"/>`).join("")}</svg>`;
  }
  const charger = () => Promise.all(STYLES.map((s) => document.fonts.load(`400 100px "${s.police}"`, "ÉAàé").catch(() => {})));
  return { affiche, charger };
})();
