# Protocolul sesiunii

Toate mesajele WebSocket sunt JSON. Serverul de semnalizare nu transmite imaginea sau apăsările de taste; acestea vor circula printr-o conexiune WebRTC directă după aprobare.

## Flux
1. Dispozitivul care va fi controlat trimite mesajul host.
2. Serverul răspunde cu host-ready și un cod temporar de 6 cifre.
3. Dispozitivul operator trimite join cu acel cod.
4. Dispozitivul controlat afișează solicitarea și cere acceptare explicită.
5. Doar după apăsarea butonului „Aprobă”, host-ul trimite approve.
6. Serverul permite schimbul mesajelor WebRTC offer, answer și ice.
7. Oricare participant poate trimite stop; închiderea conexiunii oprește sesiunea.

## Mesaje permise
- host, host-ready
- join, waiting-approval, approval-request
- approve, reject, approved, rejected
- offer, answer, ice
- stop, session-ended, join-error, error

## Reguli obligatorii pentru clienții nativi
- Nu cere și nu obține permisiunea de control înainte ca utilizatorul local să vadă solicitarea și să o aprobe.
- Windows: afișează permanent indicatorul sesiunii și butonul „Oprește controlul”; nu instala serviciu ascuns și nu porni sesiuni automat.
- Android: capturarea ecranului trebuie pornită prin dialogul oficial MediaProjection. Orice automatizare a interfeței trebuie explicată clar, activată voluntar din Setări și oprită la închiderea sesiunii.
- Nu transmite parole, câmpuri de autentificare, clipboard sau comenzi de sistem.
- Nu implementa acces fără supraveghere, persistență ascunsă sau ocolirea permisiunilor.
- În producție folosește HTTPS/WSS, autentificare, verificarea originii, STUN/TURN administrat securizat și auditarea sesiunilor.

## Limitări actuale
Acesta este numai serverul de semnalizare. Nu există încă aplicații native Windows/Android, captură de ecran, control de mouse/tastatură sau canal WebRTC implementat. Nu publica serverul pe internet fără configurare TLS, autentificare și testare de securitate.
