const crypto = require("crypto");

// 32 caractères, sans I, L, O, U (faciles à confondre)
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function normaliserPC(idPC) {
  return String(idPC).replace(/[^0-9a-z]/gi, "").toUpperCase();
}

function normaliserJeu(jeu) {
  return String(jeu).trim().toLowerCase();
}

// Signature de 10 caractères calculée avec le secret
function signature(secret, idPC, jeu, debut, jours) {
  const message = [normaliserPC(idPC), normaliserJeu(jeu), debut, jours].join("|");
  const h = crypto.createHmac("sha256", secret).update(message).digest();
  let s = "";
  for (let i = 0; i < 10; i++) s += ALPHABET[h[i] & 31];
  return s;
}

// debut = numéro du jour (jours depuis 1970), jours = durée (1 à 4095)
function creerCode(secret, idPC, jeu, debut, jours) {
  let n = debut * 4096 + jours;
  let partie = "";
  for (let i = 0; i < 6; i++) {
    partie = ALPHABET[n % 32] + partie;
    n = Math.floor(n / 32);
  }
  const brut = partie + signature(secret, idPC, jeu, debut, jours);
  return brut.match(/.{4}/g).join("-");
}

// Corrige les confusions courantes : O→0, I et L→1
function nettoyerCode(code) {
  return String(code)
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

// Renvoie { debut, jours } si le code est valide pour ce PC et ce jeu, sinon null
function lireCode(secret, code, idPC, jeu) {
  const brut = nettoyerCode(code);
  if (brut.length !== 16) return null;

  let n = 0;
  for (const c of brut.slice(0, 6)) {
    const v = ALPHABET.indexOf(c);
    if (v < 0) return null;
    n = n * 32 + v;
  }
  const debut = Math.floor(n / 4096);
  const jours = n % 4096;

  const attendu = Buffer.from(signature(secret, idPC, jeu, debut, jours));
  const recu = Buffer.from(brut.slice(6));
  if (!crypto.timingSafeEqual(attendu, recu)) return null;

  return { debut, jours };
}

module.exports = { creerCode, lireCode, nettoyerCode};