const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { once } = require("events");
const { pipeline } = require("stream/promises");
const SECRET = require("./secret");
const { idPC } = require("./licence");

// Clé de 32 octets propre à ce PC (calculée avec le secret et l'identifiant du PC)
function cle() {
  return crypto.createHmac("sha256", SECRET).update("chiffrement|" + idPC()).digest();
}

// Fichier chiffré = IV (12 octets) + contenu chiffré + étiquette d'authentification (16 octets)
async function chiffrerFichier(source, destination, surOctets = () => {}) {
  const iv = crypto.randomBytes(12);
  const chiffreur = crypto.createCipheriv("aes-256-gcm", cle(), iv);
  fs.mkdirSync(path.dirname(destination), { recursive: true });

  const sortie = fs.createWriteStream(destination);
  sortie.write(iv);
  const lecture = fs.createReadStream(source);
  lecture.on("data", (morceau) => surOctets(morceau.length)); // pour la barre de progression
  await pipeline(lecture, chiffreur, sortie, { end: false });
  sortie.end(chiffreur.getAuthTag());
  await once(sortie, "finish");
}

async function dechiffrerFichier(source, destination) {
  const taille = fs.statSync(source).size;
  if (taille < 28) throw new Error("Fichier chiffré invalide");
  fs.mkdirSync(path.dirname(destination), { recursive: true });

  if (taille === 28) { // fichier vide
    fs.writeFileSync(destination, "");
    return;
  }

  const iv = Buffer.alloc(12);
  const tag = Buffer.alloc(16);
  const fd = fs.openSync(source, "r");
  fs.readSync(fd, iv, 0, 12, 0);
  fs.readSync(fd, tag, 0, 16, taille - 16);
  fs.closeSync(fd);

  const dechiffreur = crypto.createDecipheriv("aes-256-gcm", cle(), iv);
  dechiffreur.setAuthTag(tag);
  await pipeline(
    fs.createReadStream(source, { start: 12, end: taille - 17 }),
    dechiffreur,
    fs.createWriteStream(destination)
  );
}

// Liste tous les fichiers d'un dossier (chemins relatifs)
function listerFichiers(dossier, base = dossier) {
  const resultat = [];
  for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
    const complet = path.join(dossier, e.name);
    if (e.isDirectory()) resultat.push(...listerFichiers(complet, base));
    else if (e.isFile()) resultat.push(path.relative(base, complet));
  }
  return resultat;
}

// Les .exe sont chiffrés (.exe.enc), tous les autres fichiers sont copiés tels quels
// surProgression(pourcent) est appelée à chaque fois que le pourcentage (0 à 100) change
async function chiffrerDossier(source, destination, surProgression = () => {}) {
  fs.mkdirSync(destination, { recursive: true });

  const fichiers = listerFichiers(source);
  const total = fichiers.reduce((somme, rel) => somme + fs.statSync(path.join(source, rel)).size, 0);
  let fait = 0;
  let dernier = -1;

  function avancer(octets) {
    fait += octets;
    const pourcent = total === 0 ? 100 : Math.min(100, Math.floor((fait / total) * 100));
    if (pourcent !== dernier) {
      dernier = pourcent;
      surProgression(pourcent);
    }
  }

  avancer(0); // affiche 0 % tout de suite
  for (const rel of fichiers) {
    const origine = path.join(source, rel);
    const cible = path.join(destination, rel);
    if (rel.toLowerCase().endsWith(".exe")) {
      await chiffrerFichier(origine, cible + ".enc", avancer);
    } else {
      fs.mkdirSync(path.dirname(cible), { recursive: true });
      await fs.promises.copyFile(origine, cible);
      avancer(fs.statSync(origine).size);
    }
  }
  if (dernier !== 100) surProgression(100);
}

function listerExeChiffres(dossier) {
  return listerFichiers(dossier).filter((rel) => rel.toLowerCase().endsWith(".exe.enc"));
}

// Remet les .exe en clair, à côté de leur version chiffrée
async function dechiffrerExe(dossier) {
  for (const rel of listerExeChiffres(dossier)) {
    const chiffre = path.join(dossier, rel);
    await dechiffrerFichier(chiffre, chiffre.slice(0, -4));
  }
}

// Supprime les .exe en clair (la version .exe.enc reste)
function supprimerExe(dossier) {
  for (const rel of listerExeChiffres(dossier)) {
    try {
      fs.rmSync(path.join(dossier, rel).slice(0, -4), { force: true, maxRetries: 5, retryDelay: 200 });
    } catch (e) {
      console.error("Suppression impossible :", e.message);
    }
  }
}

module.exports = { chiffrerDossier, dechiffrerExe, supprimerExe };