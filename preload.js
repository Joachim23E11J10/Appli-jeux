const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  listerJeux: () => ipcRenderer.invoke("jeux:lister"),
  lancerJeu: (id) => ipcRenderer.invoke("jeux:lancer", id),
  supprimerJeu: (id) => ipcRenderer.invoke("jeux:supprimer", id),
  ajouterJeu: () => ipcRenderer.invoke("jeux:ajouter"),
  surProgression: (rappel) => ipcRenderer.on("jeux:progression", (e, pourcent) => rappel(pourcent)),
  idPC: () => ipcRenderer.invoke("licence:id"),
  activerCode: (code) => ipcRenderer.invoke("licence:activer", code),
});