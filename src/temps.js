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

// Date du dernier lancement de chaque jeu : { "NomDuDossier": 1760000000000, ... }
function fichierDates() {
  return path.join(dossierDonnees(), "dernier-lancement.json");
}

function lireDates() {
  try {
    return JSON.parse(fs.readFileSync(fichierDates(), "utf8"));
  } catch {
    return {};
  }
}

function marquerLance(id) {
  const dates = lireDates();
  dates[id] = Date.now();
  fs.writeFileSync(fichierDates(), JSON.stringify(dates, null, 2));
}

function supprimerTemps(id) {
  const temps = lireTemps();
  if (id in temps) {
    delete temps[id];
    ecrireTemps(temps);
  }
  const dates = lireDates();
  if (id in dates) {
    delete dates[id];
    fs.writeFileSync(fichierDates(), JSON.stringify(dates, null, 2));
  }
}

module.exports = { lireTemps, ajouterTemps, supprimerTemps, lireDates, marquerLance };