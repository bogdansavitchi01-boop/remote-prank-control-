const { app, BrowserWindow, session, ipcMain, screen } = require("electron");
const path = require("node:path");
let controlEnabled = false;
let lastInputAt = 0;
let mouse, keyboard, Button, Point;

async function loadInputDriver() {
  if (process.platform !== "win32") throw new Error("Controlul de intrare este disponibil numai pe Windows.");
  if (!mouse) ({ mouse, keyboard, Button, Point } = await import("@nut-tree-fork/nut-js"));
}
ipcMain.handle("remote-control:set-enabled", async (_event, enabled) => {
  controlEnabled = enabled === true;
  return controlEnabled;
});
ipcMain.handle("remote-control:input", async (event, input) => {
  if (!controlEnabled || !event.sender || event.sender.isDestroyed()) return { ok: false };
  if (!input || !["move", "click", "scroll", "text"].includes(input.type)) return { ok: false };
  const now = Date.now();
  if (now - lastInputAt < 8) return { ok: false, reason: "rate" };
  lastInputAt = now;
  try {
    await loadInputDriver();
    if (!input || typeof input.type !== "string") return { ok: false };
    const bounds = screen.getPrimaryDisplay().size;
    if (input.type === "move" && Number.isFinite(input.x) && Number.isFinite(input.y)) {
      const x = Math.max(0, Math.min(bounds.width - 1, Math.round(input.x * bounds.width)));
      const y = Math.max(0, Math.min(bounds.height - 1, Math.round(input.y * bounds.height)));
      await mouse.setPosition(new Point(x, y));
      return { ok: true };
    }
    if (input.type === "click" && ["left", "right"].includes(input.button)) {
      await mouse.click(input.button === "left" ? Button.LEFT : Button.RIGHT);
      return { ok: true };
    }
    if (input.type === "scroll" && Number.isFinite(input.deltaY)) {
      await mouse.scrollDown(Math.max(0, Math.min(5, Math.round(input.deltaY / 100)))) ;
      if (input.deltaY < 0) await mouse.scrollUp(Math.max(0, Math.min(5, Math.round(-input.deltaY / 100))));
      return { ok: true };
    }
    if (input.type === "text" && typeof input.value === "string" && input.value.length <= 4 && /^[a-zA-Z0-9 .,!?-]+$/.test(input.value)) {
      await keyboard.type(input.value);
      return { ok: true };
    }
    return { ok: false };
  } catch (error) {
    return { ok: false, reason: String(error.message || error).slice(0, 120) };
  }
});
function createWindow() {
  const win = new BrowserWindow({
    width: 980, height: 760, minWidth: 360, minHeight: 600,
    title: "Control la distanță",
    backgroundColor: "#0b1220",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.removeMenu();
  win.on("closed", () => { controlEnabled = false; });
  win.loadFile("index.html");
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === "media");
  });
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("before-quit", () => { controlEnabled = false; });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
