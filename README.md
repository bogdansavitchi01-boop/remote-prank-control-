# Control la distanță

Interfață inițială în limba română pentru un proiect de asistență la distanță între dispozitive autorizate.

## Stadiul actual

Acesta este doar un prototip web static. Pagina nu controlează mouse-ul sau tastatura, nu transmite ecranul și nu stabilește conexiuni între dispozitive. Butoanele afișează doar mesaje locale.

## Reguli de siguranță pentru implementarea viitoare

- Fiecare sesiune trebuie aprobată explicit pe dispozitivul care va fi controlat.
- Afișează permanent un indicator vizibil cât timp sesiunea este activă.
- Oferă un buton clar pentru oprirea imediată a sesiunii.
- Folosește coduri temporare, criptare și autentificare sigură.
- Nu implementa acces ascuns, pornire fără știrea utilizatorului sau capturarea parolelor.

## Fișiere

- `index.html` — interfața în română.
- `style.css` — aspectul paginii.
- `app.js` — validare locală a codului și mesaje demonstrative.

## Rulare

Deschide `index.html` într-un browser sau publică depozitul ca site static. Pentru funcții reale este necesară o aplicație companion pentru Android/Windows și un serviciu backend securizat.
