const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("appInfo", {
  platform: "windows",
  signalingUrl: process.env.SIGNALING_URL || "",
  setRemoteControlEnabled: enabled => ipcRenderer.invoke("remote-control:set-enabled", enabled === true),
  sendRemoteInput: input => ipcRenderer.invoke("remote-control:input", input)
});
