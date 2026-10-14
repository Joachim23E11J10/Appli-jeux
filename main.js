const os = require("os");         
const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const jeux = require("./src/jeux");
const licence = require("./src/licence");

function creerFenetre() {
  const fenetre = new BrowserWindow({
    width: 1000,
    height: 650,
    autoHideMenuBar: true,
    icon: path.join(__dirname, "build", "icone.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  fenetre.loadFile("index.html");
}

// Pendant une partie : launcher réduit et à priorité basse. À la fin : retour à la normale
function modeJeu(fenetre, enPartie) {
  try {
    os.setPriority(
      process.pid,
      enPartie ? os.constants.priority.PRIORITY_BELOW_NORMAL : os.constants.priority.PRIORITY_NORMAL
    );
  } catch (e) {
    console.error("Priorité inchangée :", e.message);
  }
  if (!fenetre || fenetre.isDestroyed()) return;
  if (enPartie) {
    fenetre.minimize();
  } else {
    fenetre.restore();
    fenetre.focus();
  }
}

ipcMain.handle("jeux:lister", () => jeux.listerJeux());
ipcMain.handle("jeux:lancer", (e, id) => {
  const fenetre = BrowserWindow.fromWebContents(e.sender);
  return jeux.lancerJeu(
    String(id),
    () => modeJeu(fenetre, true),
    () => modeJeu(fenetre, false)
  );
});
ipcMain.handle("jeux:supprimer", (e, id) => jeux.supprimerJeu(String(id)));
ipcMain.handle("jeux:ajouter", async (e) => {
  const fenetre = BrowserWindow.fromWebContents(e.sender);
  const choix = await dialog.showOpenDialog(fenetre, {
    title: "Choisissez le dossier du jeu",
    properties: ["openDirectory"],
  });
  if (choix.canceled) return { ok: false, annule: true };
  return jeux.installerJeu(choix.filePaths[0], (pourcent) => {
    if (!e.sender.isDestroyed()) e.sender.send("jeux:progression", pourcent);
  });
});

ipcMain.handle("licence:id", () => licence.idPCAffichage());
ipcMain.handle("licence:activer", (e, code) =>
  licence.activer(String(code), jeux.listerJeux(false).map((j) => j.id))
);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const f = BrowserWindow.getAllWindows()[0];
    if (f) {
      if (f.isMinimized()) f.restore();
      f.focus();
    }
  });
  app.disableHardwareAcceleration(); // le launcher n'utilise plus le GPU
  app.whenReady().then(() => {
    jeux.nettoyerTemp();
    creerFenetre();
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});