# Client Windows

## Cerințe
- Windows 10/11 pe 64 de biți
- Node.js 20 sau mai nou

## Pornire
```powershell
cd windows
npm install
$env:SIGNALING_URL="wss://remote.domeniul-tau.ro/ws"
npm start
```

Pentru pachet instalabil:
```powershell
npm run dist:win
```

## Stadiu
Clientul poate iniția o sesiune WSS, afișa codul temporar, cere/aproba/refuza o sesiune și deschide dialogul nativ de partajare a ecranului după aprobare. În această versiune imaginea este doar previzualizată local; negocierea WebRTC, transmiterea ecranului și comenzile remote de mouse/tastatură nu sunt încă implementate.
