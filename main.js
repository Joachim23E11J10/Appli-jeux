const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const jeux = require("./src/jeux");

function creerFenetre() {
  const fenetre = new BrowserWindow({
    width: 1000,
    height: 650,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  fenetre.loadFile("index.html");
}

ipcMain.handle("jeux:lister", () => jeux.listerJeux());

app.whenReady().then(creerFenetre);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});