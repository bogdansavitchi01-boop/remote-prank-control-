# HTTPS și WSS

Serverul Node din rădăcina proiectului ascultă HTTP pe portul 8080. Nu îl expune direct pe internet. Folosește Caddy în fața lui pentru HTTPS/WSS.

1. Alege un domeniu sau subdomeniu și configurează înregistrarea DNS A/AAAA către server.
2. Instalează Caddy pe server.
3. În `Caddyfile`, înlocuiește `remote.example.ro` cu domeniul tău.
4. Pornește aplicația Node pe `127.0.0.1:8080` sau ajustează reverse proxy-ul în funcție de rețea.
5. Pornește Caddy. Caddy solicită certificatul TLS și servește WSS prin proxy WebSocket.
6. În clienți folosește `wss://domeniul-tău/ws`.

Verifică endpoint-ul HTTPS `https://domeniul-tău/health`. Nu considera serverul publicat până când DNS, certificatul TLS și testul WSS nu reușesc.

## Important
- Nu folosi un certificat auto-semnat în aplicațiile de producție.
- Adaugă autentificare, verificarea originii, limitarea încercărilor și monitorizare înainte de utilizare publică.
- Configurația actuală este un prototip de semnalizare; nu transmite încă fluxuri WebRTC.
