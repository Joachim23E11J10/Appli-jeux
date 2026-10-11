const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  listerJeux: () => ipcRenderer.invoke("jeux:lister"),
});