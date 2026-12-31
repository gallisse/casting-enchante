// Données de la V8, relevées sur les planches du kit (décembre 2026). Tempéraments : planches V9.
// Talents : G = Galipette, C = Chansonnette, P = Paillettes.
const TALENTS = {
  G: { nom: "Galipette", pluriel: "Galipettes", image: "images/galipette.png" },
  C: { nom: "Chansonnette", pluriel: "Chansonnettes", image: "images/chansonnette.png" },
  P: { nom: "Paillettes", pluriel: "Paillettes", image: "images/paillettes.png" },
};

const PEUPLES = { fee: "Fée", troll: "Troll", lutin: "Lutin" };

// [nom, talents, illustration du kit (non utilisée), étoiles de popularité, "!" pour un fort tempérament]
const ARTISTES = [
  ["Fée Ministe", "C", 0, 2],
  ["Fée Pasci", "C", 1, 2],
  ["Fée Licité", "C", 1, 1],
  ["Fée Line", "C", 2, 1],
  ["Fée Lée", "G", 3, 2],
  ["Fée Gnasse", "G", 3, 1],
  ["Fée Noménale", "P", 3, 2],
  ["Fée Cée", "P", 3, 1],
  ["Fée Tarde", "CG", 2, 1],
  ["Fée Roce", "CG", 2, 0],
  ["Fée Eric", "CP", 2, 1],
  ["Fée Stival", "CP", 0, 0],
  ["Fée Quemembêter", "GP", 0, 1],
  ["Fée Tiche", "CGP", 1, 1],
  ["Fée Brile", "CGP", 0, 0],
  ["Troll Eybus", "G", 4, 2],
  ["Troll Iste", "G", 4, 2],
  ["Troll Axatif", "G", 4, 1],
  ["Troll Factif", "G", 4, 1],
  ["Troll Atino", "P", 6, 2],
  ["Troll Aborieux", "P", 6, 1],
  ["Troll Ygoélément", "C", 7, 2],
  ["Troll Ercoaster", "C", 7, 1],
  ["Troll Alalalère", "GP", 7, 1],
  ["Troll Alouse", "GP", 9, 0],
  ["Troll Seum", "GC", 9, 1],
  ["Troll Apêche", "GC", 9, 0],
  ["Troll Ywood", "PC", 9, 1],
  ["Troll Olo", "GPC", 6, 1],
  ["Troll Agique", "GPC", 7, 0],
  ["Lutin Dustrie", "P", 12, 2],
  ["Lutin Dulgent", "P", 12, 2],
  ["Lutin Fâme", "P", 12, 1],
  ["Lutin Dochine", "P", 12, 1],
  ["Lutin Cendie", "C", 13, 2],
  ["Lutin Clusion", "C", 13, 1],
  ["Lutin Dex", "G", 13, 2],
  ["Lutin Pan", "G", 13, 1],
  ["Lutin Tin", "PC", 14, 1],
  ["Lutin Digné", "PC", 14, 0],
  ["Lutin Capable", "PG", 14, 1],
  ["Lutin & Laurier", "PG", 15, 0],
  ["Lutin Der", "CG", 15, 1],
  ["Lutin Croyable", "PCG", 12, 1],
  ["Lutin Forme", "PCG", 14, 0],
  ["Fée Paça", "CC", 0, 2, "!"],
  ["Fée Ria", "GG", 1, 1, "!"],
  ["Fée Blesse", "PP", 1, 1, "!"],
  ["Fée Nix", "CCG", 3, 0, "!"],
  ["Fée Dératrice", "CCP", 2, 0, "!"],
  ["Troll Style", "GG", 7, 2, "!"],
  ["Troll Umineux", "PP", 6, 1, "!"],
  ["Troll Ympique", "CC", 6, 1, "!"],
  ["Troll Ophone", "GGP", 4, 0, "!"],
  ["Troll Tapageur", "GGC", 6, 0, "!"],
  ["Lutin Touin", "PP", 15, 2, "!"],
  ["Lutin Tamarre", "CC", 15, 1, "!"],
  ["Lutin Turier", "GG", 14, 1, "!"],
  ["Lutin Visible", "PPC", 13, 0, "!"],
  ["Lutin Saisissable", "PPG", 15, 0, "!"],
].map(([nom, talents, portrait, etoiles, fort], id) => ({
  nom, talents, etoiles, portrait, vedette: !!fort, image: `images/artistes/${id}.webp`,
  peuple: nom.startsWith("Fée") ? "fee" : nom.startsWith("Troll") ? "troll" : "lutin",
}));

// plus = talent principal, moins = talent complémentaire
const NAINS = [
  { nom: "Nain Portequoi", plus: "G", moins: "P", image: "images/nains/nain-portequoi.png" },
  { nom: "Nain Tentionné", plus: "P", moins: "G", image: "images/nains/nain-tentionne.png" },
  { nom: "Nain Carnation", plus: "G", moins: "C", image: "images/nains/nain-carnation.png" },
  { nom: "Nain Stallationtechnique", plus: "C", moins: "P", image: "images/nains/nain-stallationtechnique.png" },
  { nom: "Nain Provision", plus: "C", moins: "G", image: "images/nains/nain-provision.png" },
  { nom: "Nain Pressionniste", plus: "P", moins: "C", image: "images/nains/nain-pressionniste.png" },
];

// Missions selon le nombre de joueurs : couples de même talent principal, ou cycles à trois (numéros de NAINS)
const COUPLES = [[0, 2], [3, 4], [1, 5]];
const CYCLES = [[0, 5, 4], [1, 3, 2]];

// etapes : choix demandés au joueur, dans l'ordre. Le moteur est dans regles.js (fonction choix).
const TEMPERAMENTS = {
  perfectionniste: { nom: "Perfectionniste", nb: 2, signe: "+", etapes: ["talent"], texte: "Ajoutez à cet artiste un symbole de talent qu'il possède déjà." },
  soif: { nom: "Soif d'apprendre", nb: 2, signe: "+?", etapes: ["talent"], texte: "Ajoutez à cet artiste un talent qu'il ne possède pas encore." },
  ascension: { nom: "En pleine ascension", nb: 2, signe: "★+", etapes: [], texte: "Cet artiste gagne une étoile de popularité, sans dépasser deux étoiles." },
  voleur: { nom: "Voleur de vedette", nb: 1, signe: "+←−", etapes: ["cible", "talent"], texte: "Prenez un talent à un voisin et ajoutez-le à cet artiste." },
  charisme: { nom: "Charismatique", nb: 2, signe: "→●←", etapes: ["source", "cible"], texte: "Déplacez une autre gemme de votre choix sur un artiste libre voisin de cette vedette." },
  demission: { nom: "Démissionnaire", nb: 1, signe: "●→○", etapes: ["cible"], texte: "Déplacez la gemme présente sur cet artiste vers un artiste voisin libre de votre choix." },
  surexcite: { nom: "Surexcité", nb: 2, signe: "↔↕", etapes: ["sens"], texte: "Décalez d'un cran toutes les gemmes d'une ligne ou d'une colonne passant par cet artiste, dans le sens de votre choix." },
  girouette: { nom: "Girouette", nb: 2, signe: "⇄", etapes: ["cible"], texte: "Échangez la gemme présente sur cet artiste avec celle d'un adversaire de votre choix." },
  elan: { nom: "Élan de générosité", nb: 2, signe: "●→+", etapes: ["talent", "cible"], texte: "Copiez un talent de cet artiste sur un voisin, sans le retirer à cet artiste." },
  don: { nom: "Don de soi", nb: 1, signe: "−→+", etapes: ["talent", "cible"], texte: "Transférez un talent de cet artiste à un voisin." },
  crise: { nom: "Crise de vocation", nb: 2, signe: "−/+", etapes: ["soi", "talent"], texte: "Remplacez un talent de cet artiste par un autre talent de votre choix." },
  onde: { nom: "Onde maléfique", nb: 1, signe: "− −", etapes: ["soi", "cible", "talent"], texte: "Retirez un talent à cet artiste et un talent à un voisin." },
};

const JOURNEES = [
  { nom: "Les auditions", regle: "La pioche de Tempéraments reste cachée : recruter une vedette, c'est prendre un risque." },
  { nom: "Les répétitions", regle: "Le prochain Tempérament est visible : la prochaine vedette recrutée le révélera." },
  { nom: "La grande première", regle: "Les masques tombent : chaque vedette porte son Tempérament, visible de tous." },
];

if (typeof module !== "undefined") module.exports = { TALENTS, PEUPLES, ARTISTES, NAINS, COUPLES, CYCLES, TEMPERAMENTS, JOURNEES };
