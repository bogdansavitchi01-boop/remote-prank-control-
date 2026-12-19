# Client Android

Deschide directorul `android` în Android Studio și sincronizează proiectul Gradle.

## Cerințe
- Android Studio cu JDK 17
- Android 8.0 sau mai nou
- Pentru instalare pe dispozitiv, aprobă manual permisiunea de captură atunci când Android afișează dialogul de sistem.

## Configurare
În aplicație introdu adresa serverului WebSocket securizat, de exemplu:
`wss://remote.domeniul-tau.ro/ws`

## Stadiu
Clientul se conectează prin WSS, poate crea un cod de sesiune, trimite o solicitare și cere aprobarea locală înainte de a deschide dialogul MediaProjection. Serviciul afișează o notificare persistentă în timpul capturii. Fluxul video WebRTC nu este încă transmis; controlul de la distanță al interfeței Android nu este implementat.
