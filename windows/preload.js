const { contextBridge } = require("electron");
contextBridge.exposeInMainWorld("appInfo", {
  platform: "windows",
  signalingUrl: process.env.SIGNALING_URL || ""
});
