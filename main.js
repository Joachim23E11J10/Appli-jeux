const { app, BrowserWindow } = require("electron");

function creerFenetre() {
  const fenetre = new BrowserWindow({ width: 1000, height: 650 });
  fenetre.loadFile("index.html");
}

app.whenReady().then(creerFenetre);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});