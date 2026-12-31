// Petites fonctions communes à l'affichage
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lire = (zone, cle) => { try { return zone.getItem(cle); } catch { return null; } };
const garder = (zone, cle, valeur) => { try { zone.setItem(cle, valeur); } catch { /* stockage indisponible */ } };
