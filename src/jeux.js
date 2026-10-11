const fs = require("fs");
const path = require("path");
const os = require("os");

function dossierJeux() {
  const base =
    process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
  const dossier = path.join(base, "AppliJeux", "jeux");
  fs.mkdirSync(dossier, { recursive: true });
  return dossier;
}

// Chaque jeu = un sous-dossier contenant un fichier jeu.json
// ex: { "nom": "Mon Jeu", "exe": "monjeu.exe" }
function listerJeux() {
  const racine = dossierJeux();
  const resultat = [];

  for (const nomDossier of fs.readdirSync(racine)) {
    const fichier = path.join(racine, nomDossier, "jeu.json");
    if (!fs.existsSync(fichier)) continue;
    try {
      const infos = JSON.parse(fs.readFileSync(fichier, "utf8"));
      resultat.push({ id: nomDossier, nom: infos.nom, exe: infos.exe, expire: !!infos.expire });
    } catch (e) {
      console.error("jeu.json invalide dans", nomDossier);
    }
  }
  return resultat;
}

module.exports = { dossierJeux, listerJeux };