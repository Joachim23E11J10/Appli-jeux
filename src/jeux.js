const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { dossierDonnees, statutJeu } = require("./licence");

function dossierJeux() {
  const dossier = path.join(dossierDonnees(), "jeux");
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
      resultat.push({
        id: nomDossier,
        nom: infos.nom,
        exe: infos.exe,
        licence: statutJeu(nomDossier),
      });
    } catch (e) {
      console.error("jeu.json invalide dans", nomDossier);
    }
  }
  return resultat;
}

function lancerJeu(id) {
  return new Promise((resolve) => {
    const jeu = listerJeux().find((j) => j.id === id);
    if (!jeu) return resolve({ ok: false, message: "Jeu introuvable." });
    if (!jeu.licence.valide) return resolve({ ok: false, message: "Licence expirée." });

    const dossier = path.join(dossierJeux(), jeu.id);
    const exe = path.resolve(dossier, jeu.exe);

    // Le .exe doit exister et rester dans le dossier du jeu
    if (!exe.startsWith(dossier + path.sep) || !fs.existsSync(exe)) {
      return resolve({ ok: false, message: "Fichier du jeu introuvable." });
    }

    const processus = spawn(exe, [], { cwd: dossier, detached: true, stdio: "ignore" });
    processus.once("error", (e) =>
      resolve({ ok: false, message: "Impossible de lancer le jeu : " + e.message })
    );
    processus.once("spawn", () => {
      processus.unref();
      resolve({ ok: true });
    });
  });
}

// Copie un dossier de jeu (choisi par le client) dans le dossier caché
async function installerJeu(dossierSource) {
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

  const exe = path.resolve(source, infos.exe);
  if (!exe.startsWith(source + path.sep) || !fs.existsSync(exe)) {
    return { ok: false, message: "Le fichier du jeu (" + infos.exe + ") est introuvable." };
  }

  const destination = path.join(racine, path.basename(source));
  if (fs.existsSync(destination)) {
    return { ok: false, message: "« " + infos.nom + " » est déjà installé." };
  }

  try {
    await fs.promises.cp(source, destination, { recursive: true });
  } catch (e) {
    fs.rmSync(destination, { recursive: true, force: true }); // nettoie la copie incomplète
    return { ok: false, message: "Copie impossible : " + e.message };
  }
  return { ok: true, message: "« " + infos.nom + " » a été ajouté à la bibliothèque." };
}

module.exports = { dossierJeux, listerJeux, lancerJeu, installerJeu };