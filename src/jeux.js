const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { dossierDonnees, statutJeu } = require("./licence");
const { chiffrerDossier, dechiffrerExe, supprimerExe } = require("./chiffrement");
const { lireTemps, ajouterTemps, supprimerTemps, lireDates, marquerLance } = require("./temps");

const enCours = new Set(); // jeux en cours de lancement ou de partie

function dossierJeux() {
  const dossier = path.join(dossierDonnees(), "jeux");
  fs.mkdirSync(dossier, { recursive: true });
  return dossier;
}

function supprimer(dossier) {
  fs.rmSync(dossier, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

// Au démarrage : supprime les .exe restés en clair après un arrêt brutal
function nettoyerTemp() {
  try {
    supprimer(path.join(dossierDonnees(), "run")); // ancien dossier temporaire
    for (const nom of fs.readdirSync(dossierJeux())) {
      supprimerExe(path.join(dossierJeux(), nom));
    }
  } catch (e) {
    console.error("Nettoyage impossible :", e.message);
  }
}

// Chaque jeu = un sous-dossier contenant un fichier jeu.json
// ex: { "nom": "Mon Jeu", "exe": "monjeu.exe" }
function listerJeux(avecImages = true) {
  const racine = dossierJeux();
  const resultat = [];
  const temps = lireTemps();
  const dates = lireDates();

  for (const nomDossier of fs.readdirSync(racine)) {
    const fichier = path.join(racine, nomDossier, "jeu.json");
    if (!fs.existsSync(fichier)) continue;
    try {
      const infos = JSON.parse(fs.readFileSync(fichier, "utf8"));
      const dossierJeu = path.join(racine, nomDossier);
      let image = null;
      if (avecImages && infos.image) {
        const fichierImage = path.resolve(dossierJeu, infos.image);
        if (fichierImage.startsWith(dossierJeu + path.sep) && fs.existsSync(fichierImage)) {
          const ext = path.extname(fichierImage).slice(1).toLowerCase().replace("jpg", "jpeg");
          image = "data:image/" + ext + ";base64," + fs.readFileSync(fichierImage).toString("base64");
        }
      }
      resultat.push({
        id: nomDossier,
        nom: infos.nom,
        exe: infos.exe,
        image,
        ajoutLe: fs.statSync(dossierJeu).birthtimeMs,
        tempsJoue: temps[nomDossier] || 0, // en secondes
        dernierLancement: dates[nomDossier] || 0,
        licence: statutJeu(nomDossier),
      });
    } catch (e) {
      console.error("Erreur sur le jeu", nomDossier, ":", e);
    }
  }
  return resultat;
}

async function lancerJeu(id, surDemarrage = () => {}, surFermeture = () => {}) {
  const jeu = listerJeux(false).find((j) => j.id === id);
  if (!jeu) return { ok: false, message: "Jeu introuvable." };
  if (!jeu.licence.valide) return { ok: false, message: "Licence expirée." };
  if (enCours.has(id)) return { ok: false, message: "Ce jeu est déjà en cours de lancement." };

  const dossier = path.join(dossierJeux(), jeu.id);
  const exe = path.resolve(dossier, jeu.exe);
  if (!exe.startsWith(dossier + path.sep)) return { ok: false, message: "Fichier du jeu invalide." };

  enCours.add(id);

  // 1. Déchiffrement des .exe, sur place
  try {
    await dechiffrerExe(dossier);
  } catch (e) {
    supprimerExe(dossier);
    enCours.delete(id);
    return { ok: false, message: "Ce jeu ne peut pas être ouvert sur ce PC." };
  }
  if (!fs.existsSync(exe)) {
    supprimerExe(dossier);
    enCours.delete(id);
    return { ok: false, message: "Fichier du jeu introuvable." };
  }

  // 2. Lancement, puis suppression des .exe en clair quand le jeu se ferme
  return new Promise((resolve) => {
    const processus = spawn(exe, [], { cwd: dossier, stdio: "ignore" });

    // Temps de jeu : enregistré toutes les 30 s et à la fermeture du jeu,
    // pour ne rien perdre si le launcher est fermé pendant la partie
    let dernierPoint = 0;
    let minuteur = null;
    function enregistrerTemps() {
      const maintenant = Date.now();
      ajouterTemps(id, (maintenant - dernierPoint) / 1000);
      dernierPoint = maintenant;
    }

    processus.once("error", (e) => {
      clearInterval(minuteur);
      supprimerExe(dossier);
      enCours.delete(id);
      resolve({ ok: false, message: "Impossible de lancer le jeu : " + e.message });
    });

    processus.once("spawn", () => {
      dernierPoint = Date.now();
      minuteur = setInterval(enregistrerTemps, 30000);
      marquerLance(id);
      surDemarrage();
      resolve({ ok: true });
    });

    processus.once("exit", () => {
      clearInterval(minuteur);
      if (dernierPoint) enregistrerTemps();
      supprimerExe(dossier);
      enCours.delete(id);
      surFermeture();
    });
  });
}

// Copie un dossier de jeu (choisi par le client) dans le dossier caché, .exe chiffrés
async function installerJeu(dossierSource, surProgression) {
  const racine = dossierJeux();
  const source = path.resolve(dossierSource);

  if (source === racine || source.startsWith(racine + path.sep)) {
    return { ok: false, message: "Ce jeu est déjà dans la bibliothèque." };
  }

  const fichierJson = path.join(source, "jeu.json");
  if (!fs.existsSync(fichierJson)) {
    return { ok: false, message: "Ce dossier n'est pas un jeu valide (jeu.json manquant)." };
  }

  let infos;
  try {
    infos = JSON.parse(fs.readFileSync(fichierJson, "utf8"));
  } catch (e) {
    return { ok: false, message: "Le fichier jeu.json est illisible." };
  }
  if (!infos.nom || !infos.exe) {
    return { ok: false, message: "Le fichier jeu.json est incomplet (nom ou exe manquant)." };
  }
  if (!infos.exe.toLowerCase().endsWith(".exe")) {
    return { ok: false, message: "Le fichier à lancer doit être un .exe." };
  }

  const exe = path.resolve(source, infos.exe);
  if (!exe.startsWith(source + path.sep) || !fs.existsSync(exe)) {
    return { ok: false, message: "Le fichier du jeu (" + infos.exe + ") est introuvable." };
  }

  const destination = path.join(racine, path.basename(source));
  if (fs.existsSync(destination)) {
    return { ok: false, message: "« " + infos.nom + " » est déjà installé." };
  }

  try {
    await chiffrerDossier(source, destination, surProgression);
  } catch (e) {
    supprimer(destination); // nettoie l'installation incomplète
    return { ok: false, message: "Installation impossible : " + e.message };
  }
  return { ok: true, message: "« " + infos.nom + " » a été installé et protégé." };
}

// Supprime un jeu installé (dossier complet + temps de jeu)
// Les licences déjà activées sont conservées : si le jeu est réinstallé, elles restent valables
function supprimerJeu(id) {
  if (enCours.has(id)) return { ok: false, message: "Ferme le jeu avant de le supprimer." };

  const racine = dossierJeux();
  const dossier = path.resolve(racine, id);
  if (!dossier.startsWith(racine + path.sep)) return { ok: false, message: "Jeu invalide." };
  if (!fs.existsSync(path.join(dossier, "jeu.json"))) return { ok: false, message: "Jeu introuvable." };

  try {
    supprimer(dossier);
  } catch (e) {
    return { ok: false, message: "Suppression impossible : " + e.message };
  }
  supprimerTemps(id);
  return { ok: true, message: "Jeu supprimé." };
}

module.exports = { dossierJeux, listerJeux, lancerJeu, installerJeu, supprimerJeu, nettoyerTemp };