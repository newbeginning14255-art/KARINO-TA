const {
  app,
  BrowserWindow,
  shell,
  ipcMain,
} = require("electron");

const path = require("path");
const { pathToFileURL } = require("url");
const { autoUpdater } = require("electron-updater");

// آدرس سرور آپدیت را بعداً، پس از آماده‌شدن سرور HTTPS، وارد می‌کنیم.
const UPDATE_SERVER_URL = "";

const APP_FILE = path.join(
  __dirname,
  "..",
  "dist",
  "index.html"
);

const APP_URL = pathToFileURL(APP_FILE).href;

let mainWindow = null;
let updateAvailable = false;
let updateDownloaded = false;
let checkInProgress = false;

function isTrustedRenderer(event) {
  if (!event || !event.senderFrame) {
    return false;
  }

  if (event.senderFrame !== event.sender.mainFrame) {
    return false;
  }

  return event.senderFrame.url === APP_URL;
}

function sendUpdateStatus(status, details = {}) {
  if (
    mainWindow &&
    !mainWindow.isDestroyed() &&
    !mainWindow.webContents.isDestroyed()
  ) {
    mainWindow.webContents.send("karino:update-status", {
      status,
      ...details,
    });
  }
}

function isUpdateServerConfigured() {
  return (
    typeof UPDATE_SERVER_URL === "string" &&
    UPDATE_SERVER_URL.startsWith("https://")
  );
}

function configureAutoUpdater() {
  if (!app.isPackaged || !isUpdateServerConfigured()) {
    return;
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;

  autoUpdater.setFeedURL({
    provider: "generic",
    url: UPDATE_SERVER_URL,
  });

  autoUpdater.on("checking-for-update", () => {
    checkInProgress = true;
    sendUpdateStatus("checking");
  });

  autoUpdater.on("update-available", (info) => {
    checkInProgress = false;
    updateAvailable = true;
    updateDownloaded = false;

    sendUpdateStatus("available", {
      version: info.version,
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    checkInProgress = false;
    updateAvailable = false;
    updateDownloaded = false;

    sendUpdateStatus("not-available", {
      version: info.version,
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    sendUpdateStatus("downloading", {
      percent: Math.round(progress.percent),
      transferred: progress.transferred,
      total: progress.total,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    updateAvailable = true;
    updateDownloaded = true;

    sendUpdateStatus("downloaded", {
      version: info.version,
    });
  });

  autoUpdater.on("error", (error) => {
    checkInProgress = false;

    sendUpdateStatus("error", {
      message: error.message,
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    backgroundColor: "#101010",
    autoHideMenuBar: true,
    show: false,

    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) {
      shell.openExternal(url).catch(() => {});
    }

    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== APP_URL) {
      event.preventDefault();
    }
  });

  mainWindow.loadFile(APP_FILE);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// بررسی وجود نسخه جدید
ipcMain.handle("karino:check-update", async (event) => {
  if (!isTrustedRenderer(event)) {
    return {
      success: false,
      message: "درخواست غیرمجاز است.",
    };
  }

  if (!app.isPackaged) {
    return {
      success: false,
      message: "بررسی آپدیت در نسخه توسعه غیرفعال است.",
    };
  }

  if (!isUpdateServerConfigured()) {
    return {
      success: false,
      message: "سرور به‌روزرسانی هنوز تنظیم نشده است.",
    };
  }

  if (checkInProgress) {
    return {
      success: false,
      message: "بررسی به‌روزرسانی در حال انجام است.",
    };
  }

  try {
    checkInProgress = true;
    await autoUpdater.checkForUpdates();

    return {
      success: true,
      message: "درخواست بررسی به‌روزرسانی ارسال شد.",
    };
  } catch (error) {
    checkInProgress = false;

    return {
      success: false,
      message: error.message,
    };
  }
});

// دانلود نسخه جدید
ipcMain.handle("karino:download-update", async (event) => {
  if (!isTrustedRenderer(event)) {
    return {
      success: false,
      message: "درخواست غیرمجاز است.",
    };
  }

  if (!app.isPackaged || !isUpdateServerConfigured()) {
    return {
      success: false,
      message: "سیستم به‌روزرسانی هنوز آماده نیست.",
    };
  }

  if (!updateAvailable || updateDownloaded) {
    return {
      success: false,
      message: "نسخه جدیدی برای دانلود آماده نیست.",
    };
  }

  try {
    await autoUpdater.downloadUpdate();

    return {
      success: true,
      message: "درخواست دانلود ارسال شد.",
    };
  } catch (error) {
    return {
      success: false,
      message: error.message,
    };
  }
});

// نصب نسخه دانلودشده
ipcMain.handle("karino:install-update", (event) => {
  if (!isTrustedRenderer(event)) {
    return {
      success: false,
      message: "درخواست غیرمجاز است.",
    };
  }

  if (!app.isPackaged || !updateDownloaded) {
    return {
      success: false,
      message: "هنوز فایل به‌روزرسانی آماده نصب نیست.",
    };
  }

  autoUpdater.quitAndInstall(false, true);

  return {
    success: true,
    message: "برنامه برای نصب به‌روزرسانی بسته می‌شود.",
  };
});

app.whenReady().then(() => {
  configureAutoUpdater();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});