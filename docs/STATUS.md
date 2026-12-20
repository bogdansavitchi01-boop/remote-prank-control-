# Stadiul aplicațiilor

## Server
- Render folosește HTTPS/WSS; traficul WebSocket este criptat în tranzit prin TLS.
- Codurile au 6 cifre, expiră după 10 minute și pot fi folosite o singură dată.
- Gazda trebuie să aprobe sesiunea înainte de negocierea WebRTC.
- Limitare de încercări pe adresă IP.

## Windows
- Client Electron cu sesiuni gazdă/controler.
- Dialogul nativ de partajare a ecranului apare numai după aprobare.
- Indicator și buton vizibil de oprire.
- Controlul de intrare este dezactivat implicit și activat separat pe gazdă.
- Intrările acceptate sunt limitate la mișcare, clic, scroll și text simplu; fără taste de sistem, ecran de autentificare sau UAC.

## Android
- Aplicație nativă cu conectare WSS, cod de sesiune, solicitare de aprobare și dialog de aprobare.
- Partajarea ecranului cere confirmarea MediaProjection și afișează notificare persistentă.
- **Transmiterea video WebRTC și canalul de control Android nu sunt încă implementate.** În această etapă Android poate testa semnalizarea/aprobarea, dar nu oferă control complet.

## Build
- GitHub Actions produce un installer Windows și un APK Android debug ca artefacte.
- Artefactele trebuie testate pe dispozitive reale înainte de distribuire.
