// Liaison entre les joueurs, sans compte ni serveur à installer.
// Chaque salon passe par des relais MQTT publics ; les messages sont chiffrés avec le code du salon.
// Pour un relais à vous, remplacez simplement ces adresses.
const RELAIS = globalThis.RELAIS_TEST || [
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://broker.emqx.io:8084/mqtt",
];

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const nouveauCode = () => {
  const b = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join("");
};
const normaliserCode = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, "");
const afficherCode = (c) => c.replace(/^(.{5})(.+)$/, "$1-$2");

const versB64 = (u) => btoa(String.fromCharCode(...u));
const deB64 = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));

// doc = { v, sig, etat } : la version la plus haute gagne ; à égalité, la signature la plus grande.
const plusRecent = (a, b) => !b || a.v > b.v || (a.v === b.v && a.sig > b.sig);

class Salon {
  constructor(code, moi, rappels) {
    Object.assign(this, { code, moi, rappels, clients: [], presents: new Map(), doc: null, arrive: Date.now() });
  }

  async ouvrir() {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(this.code), "PBKDF2", false, ["deriveBits"]);
    const bits = new Uint8Array(await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: enc.encode("casting-enchante-v8"), iterations: 150000 }, base, 512));
    this.cle = await crypto.subtle.importKey("raw", bits.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]);
    this.sujet = "casting-enchante-v8/" + Array.from(bits.slice(32, 48), (x) => x.toString(16).padStart(2, "0")).join("");
    const adieu = await this.chiffrer({ type: "adieu", id: this.moi.id });
    this.adieu = adieu;
    if (this.ferme) return;
    for (const url of RELAIS) {
      const client = mqtt.connect(url, {
        clientId: "ce" + nouveauCode(), keepalive: 45, reconnectPeriod: 3000, connectTimeout: 10000,
        will: { topic: this.sujet + "/m", payload: adieu, qos: 0, retain: false },
      });
      client.on("connect", () => client.subscribe([this.sujet + "/e", this.sujet + "/m"], { qos: 1 }, () => {
        this.presence(true);
        if (this.doc) this.envoyerDoc();
        this.rappels.liaison(this.nbRelais());
      }));
      client.on("close", () => this.rappels.liaison(this.nbRelais()));
      client.on("error", () => {});
      client.on("message", (_, octets) => this.recevoir(octets));
      this.clients.push(client);
    }
    this.battement = setInterval(() => { this.presence(); this.menage(); }, 10000);
  }

  nbRelais() { return this.clients.filter((c) => c.connected).length; }

  async chiffrer(objet) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, this.cle, new TextEncoder().encode(JSON.stringify(objet))));
    return versB64(iv) + "." + versB64(data);
  }

  async envoyer(suffixe, objet, options) {
    const paquet = await this.chiffrer(objet);
    for (const c of this.clients) if (c.connected) c.publish(this.sujet + suffixe, paquet, options);
  }

  presence(bonjour = false) {
    return this.envoyer("/m", { type: "present", bonjour, ...this.moi, arrive: this.arrive, v: this.doc ? this.doc.v : 0 }, { qos: 0 });
  }

  envoyerDoc() { return this.envoyer("/e", { type: "doc", doc: this.doc }, { qos: 1, retain: true }); }

  publier(etat) {
    this.doc = { v: (this.doc ? this.doc.v : 0) + 1, sig: this.moi.id + Math.random().toString(36).slice(2, 8), etat };
    this.rappels.doc(this.doc);
    return this.envoyerDoc();
  }

  // Chat et réactions : pas gardés par les relais, chaque joueur a sa copie
  parler(mot) { return this.envoyer("/m", { type: "mots", mots: [mot], direct: true }, { qos: 1 }); }
  rappelerMots(mots) { return this.envoyer("/m", { type: "mots", mots }, { qos: 1 }); }

  async recevoir(octets) {
    let m;
    try {
      const [iv, data] = new TextDecoder().decode(octets).split(".");
      m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv) }, this.cle, deB64(data))));
    } catch { return; } // message étranger au salon
    if (this.ferme) return;
    if (m.type === "doc") {
      if (plusRecent(m.doc, this.doc)) { this.doc = m.doc; this.rappels.doc(m.doc); }
    } else if (m.type === "present") {
      this.presents.set(m.id, { id: m.id, nom: String(m.nom).slice(0, 20), hote: !!m.hote, arrive: +m.arrive || 0, vu: Date.now() });
      this.rappels.presents();
      if (m.id === this.moi.id) return;
      if (m.bonjour) { this.presence(); this.rappels.bonjour(); }
      // Quelqu'un a manqué un coup : on lui renvoie l'état, avec un délai aléatoire pour ne pas répondre tous ensemble
      if (this.doc && (m.v || 0) < this.doc.v) {
        clearTimeout(this.rattrapage);
        this.rattrapage = setTimeout(() => this.envoyerDoc(), 200 + Math.random() * 800);
      }
    } else if (m.type === "mots" && Array.isArray(m.mots)) {
      this.rappels.mots(m.mots, !!m.direct);
    } else if (m.type === "adieu" && m.id !== this.moi.id) {
      this.presents.delete(m.id);
      this.rappels.presents();
    }
  }

  menage() {
    // Un onglet en arrière-plan ne bat qu'une fois par minute
    for (const [id, p] of this.presents) if (Date.now() - p.vu > 80000) this.presents.delete(id);
    this.rappels.presents();
  }

  direAdieu() {
    for (const c of this.clients) if (c.connected) c.publish(this.sujet + "/m", this.adieu, { qos: 0 });
  }

  fermer() {
    this.ferme = true;
    clearInterval(this.battement);
    if (this.adieu) this.direAdieu();
    for (const c of this.clients) c.end();
  }
}
