const fs = require("fs");
const path = require("path");
const os = require("os");
const { machineIdSync } = require("node-machine-id");
const { lireCode, nettoyerCode } = require("./codes");
const SECRET = require("./secret");

function dossierDonnees() {
  const base = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
  const dossier = path.join(base, "AppliJeux");
  fs.mkdirSync(dossier, { recursive: true });
  return dossier;
}

function lireJSON(nom, defaut) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dossierDonnees(), nom), "utf8"));
  } catch {
    return defaut;
  }
}

function ecrireJSON(nom, contenu) {
  fs.writeFileSync(path.join(dossierDonnees(), nom), JSON.stringify(contenu, null, 2));
}

// Identifiant de ce PC : 12 caractères (ex. A1B2C3D4E5F6)
function idPC() {
  return machineIdSync().slice(0, 12).toUpperCase();
}

function idPCAffichage() {
  return idPC().match(/.{4}/g).join("-");
}

// Jour réel du PC (en jours depuis 1970)
function jourReel() {
  return Math.floor(Date.now() / 86400000);
}

// Jour actuel (en jours depuis 1970), sans jamais revenir en arrière
function aujourdhui() {
  // Essaie le code sur "tous", puis sur chaque jeu installé, puis sur "horloge"
  function activer(code, idsJeux) {
    const today = aujourdhui();
    const propre = nettoyerCode(code);

    for (const jeu of ["tous", ...idsJeux.map((j) => j.toLowerCase()), "horloge"]) {
      const infos = lireCode(SECRET, propre, idPC(), jeu);
      if (!infos) continue;

      // Code de réinitialisation de l'horloge : vérifié avec la vraie date du PC
      if (jeu === "horloge") {
        const reel = jourReel();
        if (reel < infos.debut || reel >= infos.debut + infos.jours) {
          return {
            ok: false,
            message: "Ce code de réinitialisation n'est plus valable. Vérifiez la date de Windows.",
          };
        }
        ecrireJSON("horloge.json", { dernierVu: reel });
        return { ok: true, message: "Horloge réinitialisée." };
      }

      if (infos.debut + infos.jours - today <= 0) {
        return { ok: false, message: "Ce code est expiré." };
      }
      const licences = lireJSON("licences.json", []);
      if (!licences.some((l) => l.code === propre)) {
        licences.push({ jeu, code: propre });
        ecrireJSON("licences.json", licences);
      }
      return { ok: true, message: "Licence activée !" };
    }
    return { ok: false, message: "Code invalide. Vérifiez qu'il correspond à ce PC et à ce jeu." };
  }
  const vu = lireJSON("horloge.json", { dernierVu: 0 }).dernierVu;
  if (reel > vu) {
    ecrireJSON("horloge.json", { dernierVu: reel });
    return reel;
  }
  return vu;
}

function jourVersTexte(jour) {
  return new Date(jour * 86400000).toISOString().slice(0, 10);
}

// État de la licence d'un jeu : { valide, joursRestants, dernierJour }
function statutJeu(jeuId) {
  const today = aujourdhui();
  let meilleur = { valide: false, joursRestants: 0, dernierJour: null };

  for (const l of lireJSON("licences.json", [])) {
    if (l.jeu !== "tous" && l.jeu !== jeuId.toLowerCase()) continue;
    const infos = lireCode(SECRET, l.code, idPC(), l.jeu);
    if (!infos) continue;
    const restants = infos.debut + infos.jours - today;
    if (restants > meilleur.joursRestants) {
      meilleur = {
        valide: true,
        joursRestants: restants,
        dernierJour: jourVersTexte(infos.debut + infos.jours - 1),
      };
    }
  }
  return meilleur;
}

// Essaie le code sur "tous" puis sur chaque jeu installé
function activer(code, idsJeux) {
  const today = aujourdhui();
  const propre = nettoyerCode(code);

  for (const jeu of ["tous", ...idsJeux.map((j) => j.toLowerCase())]) {
    const infos = lireCode(SECRET, propre, idPC(), jeu);
    if (!infos) continue;

    if (infos.debut + infos.jours - today <= 0) {
      return { ok: false, message: "Ce code est expiré." };
    }
    const licences = lireJSON("licences.json", []);
    if (!licences.some((l) => l.code === propre)) {
      licences.push({ jeu, code: propre });
      ecrireJSON("licences.json", licences);
    }
    return { ok: true, message: "Licence activée !" };
  }
  return { ok: false, message: "Code invalide. Vérifiez qu'il correspond à ce PC et à ce jeu." };
}

module.exports = { dossierDonnees, idPC, idPCAffichage, statutJeu, activer };