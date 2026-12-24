const {
  contextBridge,
  ipcRenderer,
} = require("electron");

contextBridge.exposeInMainWorld("karinoUpdater", {
  checkForUpdates: () => {
    return ipcRenderer.invoke("karino:check-update");
  },

  downloadUpdate: () => {
    return ipcRenderer.invoke("karino:download-update");
  },

  installUpdate: () => {
    return ipcRenderer.invoke("karino:install-update");
  },

  onStatus: (callback) => {
    if (typeof callback !== "function") {
      return () => {};
    }

    const listener = (_event, data) => {
      callback(data);
    };

    ipcRenderer.on("karino:update-status", listener);

    return () => {
      ipcRenderer.removeListener(
        "karino:update-status",
        listener
      );
    };
  },
});