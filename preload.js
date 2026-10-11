const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  listerJeux: () => ipcRenderer.invoke("jeux:lister"),
  lancerJeu: (id) => ipcRenderer.invoke("jeux:lancer", id),
  ajouterJeu: () => ipcRenderer.invoke("jeux:ajouter"),
  idPC: () => ipcRenderer.invoke("licence:id"),
  activerCode: (code) => ipcRenderer.invoke("licence:activer", code),
});