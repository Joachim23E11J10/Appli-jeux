const fs = require("fs");
const path = require("path");
const { dossierDonnees } = require("./licence");

// Temps de jeu de chaque jeu, en secondes : { "NomDuDossier": 3600, ... }
function fichierTemps() {
  return path.join(dossierDonnees(), "temps.json");
}

function lireTemps() {
  try {
    return JSON.parse(fs.readFileSync(fichierTemps(), "utf8"));
  } catch {
    return {};
  }
}

function ecrireTemps(temps) {
  fs.writeFileSync(fichierTemps(), JSON.stringify(temps, null, 2));
}

function ajouterTemps(id, secondes) {
  if (!(secondes > 0)) return;
  const temps = lireTemps();
  temps[id] = (temps[id] || 0) + secondes;
  ecrireTemps(temps);
}

function supprimerTemps(id) {
  const temps = lireTemps();
  if (!(id in temps)) return;
  delete temps[id];
  ecrireTemps(temps);
}

module.exports = { lireTemps, ajouterTemps, supprimerTemps };
