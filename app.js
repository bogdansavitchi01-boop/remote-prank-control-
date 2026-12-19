const prepareButton=document.querySelector("#prepare-button");
const prepareHint=document.querySelector("#prepare-hint");
const requestButton=document.querySelector("#request-button");
const requestHint=document.querySelector("#request-hint");
const codeInput=document.querySelector("#session-code");
prepareButton.addEventListener("click",()=>{prepareHint.textContent="Interfața este pregătită. Pentru a primi conexiuni reale este necesară aplicația companion și aprobarea sesiunii.";});
requestButton.addEventListener("click",()=>{const code=codeInput.value.replace(/\s/g,"");if(!/^\d{6,8}$/.test(code)){requestHint.textContent="Introdu un cod de sesiune valid, format din 6–8 cifre.";codeInput.focus();return;}requestHint.textContent="Codul a fost verificat ca format. Conectarea nu este activă: serverul securizat nu a fost încă adăugat.";});
codeInput.addEventListener("input",()=>{codeInput.value=codeInput.value.replace(/[^0-9\s]/g,"").slice(0,9);});
