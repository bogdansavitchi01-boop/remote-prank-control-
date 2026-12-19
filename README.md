# Control la distanță

Proiect în limba română pentru sesiuni de asistență la distanță între dispozitive autorizate, cu aprobare vizibilă.

## Structură
- `index.html`, `style.css`, `app.js` — prototipul web.
- `server.js`, `package.json` — serverul de semnalizare WebSocket.
- `windows/` — client desktop Electron pentru Windows.
- `android/` — proiect Android Studio.
- `deploy/` — configurare TLS/WSS prin Caddy.
- `docs/` — protocol și cerințe de siguranță.

## Server
Instalează Node.js 20+ și rulează:
```sh
npm install
npm start
```
Serverul ascultă pe portul 8080. În producție, pune Caddy în față și folosește exclusiv HTTPS/WSS. Instrucțiunile sunt în `deploy/README.md`.

## Clienți
- Windows: vezi `windows/README.md`.
- Android: deschide `android/` în Android Studio și urmează `android/README.md`.

## Stadiul real al implementării
Există serverul de semnalizare cu cod temporar și flux de aprobare/refuz. Clientul Windows și clientul Android au schelete native și conectare/fluxuri de aprobare în lucru. Android folosește dialogul MediaProjection și notificare persistentă; Windows poate cere captură de ecran și previzualiza local.

**Nu este încă un sistem complet de control la distanță.** Transmiterea efectivă a ecranului prin WebRTC, negocierea completă între clienți și controlul mouse-ului/tastaturii nu sunt implementate. Serverul nu a fost publicat și nu există încă un domeniu sau certificat TLS configurat.

## Siguranță
- Sesiunile necesită aprobare explicită pe dispozitivul controlat.
- Utilizatorul poate opri sesiunea oricând.
- Nu există acces ascuns, persistent sau fără supraveghere.
- Folosește numai dispozitive proprii sau dispozitive pentru care ai permisiune explicită.
