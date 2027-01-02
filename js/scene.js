// La clairière devient une scène : gradins de music-hall, rideaux, guirlandes, et la forêt en décor peint.
const Scene = (() => {
  const f = (n) => n.toFixed(1);
  const alea = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646;

  // Un arbre de décor : tronc droit et houppes rondes, peint à plat comme un châssis de théâtre
  const arbre = (x, y, k, c) => `<g class="${c}" transform="translate(${x} ${y}) scale(${k})"><path class="fut" d="M-15 0C-10 -60 -12 -120 -9 -170H9C12 -120 10 -60 15 0Z"/><path class="houppe" d="M-70 -150C-104 -160 -100 -214 -66 -216C-70 -262 -14 -284 8 -254C40 -276 84 -248 72 -212C108 -204 104 -152 68 -150C48 -128 -44 -126 -70 -150Z"/><path class="reflet" d="M-52 -188C-56 -218 -30 -240 -6 -236M22 -230C38 -236 52 -226 52 -210"/></g>`;
  const sapin = (x, y, k, c) => `<g class="${c}" transform="translate(${x} ${y}) scale(${k})"><path class="fut" d="M-9 0V-50H9V0Z"/><path class="houppe" d="M0 -250L46 -176H26L66 -108H36L80 -34H-80L-36 -108H-66L-26 -176H-46Z"/><path class="reflet" d="M-22 -120L-40 -92M-14 -190L-26 -168"/></g>`;

  function fond() {
    const r = alea(4242);
    let rayons = "", confettis = "", public_ = "";
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, b = a + Math.PI / 24; rayons += `<path d="M560 430L${f(560 + Math.cos(a) * 1900)} ${f(430 + Math.sin(a) * 1900)}L${f(560 + Math.cos(b) * 1900)} ${f(430 + Math.sin(b) * 1900)}Z"/>`; }
    for (let i = 0; i < 90; i++) confettis += `<rect class="c${i % 5}" x="${f(r() * 1600)}" y="${f(r() * 620)}" width="11" height="6" transform="rotate(${f(r() * 180)} ${f(r() * 1600)} ${f(r() * 600)})"/>`;
    const decor = [[60, 700, 1.9], [330, 690, 1.35], [860, 690, 1.45], [1130, 700, 1.9], [1420, 700, 1.7]].map(([x, y, k]) => sapin(x, y, k, "loin")).join("") + [[-10, 770, 1.9], [200, 770, 1.35], [980, 770, 1.4], [1230, 770, 2], [1530, 770, 1.8]].map(([x, y, k]) => arbre(x, y, k, "pres")).join("");
    for (let x = -20; x < 1640; x += 74) public_ += `<circle cx="${f(x + r() * 20)}" cy="${f(884 + r() * 14)}" r="${f(30 + r() * 8)}"/>${r() > 0.55 ? `<path d="M${x + 6} 880L${x - 14} ${f(800 + r() * 24)}M${x + 24} 880L${x + 40} ${f(806 + r() * 20)}"/>` : ""}`;
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><g class="rayons">${rayons}</g>${decor}<path class="sol" d="M0 752H1600V900H0Z"/><g class="confettis">${confettis}</g><g class="foule">${public_}</g></svg><i class="trame"></i>`;
  }

  // Lambrequin et guirlande
  function rideaux() {
    let festons = "", franges = "", lampes = "";
    for (let i = 0; i < 9; i++) { const x = i * 100; festons += `<path class="r${i % 2}" d="M${x} -4H${x + 100}V30C${x + 92} 66 ${x + 8} 66 ${x} 30Z"/>`; franges += `<path d="M${x} 32C${x + 8} 68 ${x + 92} 68 ${x + 100} 32"/>`; }
    for (let i = 0; i < 25; i++) lampes += `<i class="lampe" style="left:${f((i + 0.5) * 4)}%;top:${f(8 + 14 * Math.sin((((i + 0.5) * 4) % 25) / 25 * Math.PI))}px"></i>`;
    return `<svg class="lambrequin" viewBox="0 0 900 70" preserveAspectRatio="none">${festons}<g class="frange">${franges}</g></svg><span class="lampes">${lampes}</span>`;
  }
  return { fond, rideaux };
})();
