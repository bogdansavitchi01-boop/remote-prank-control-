const $ = id => document.getElementById(id);
let socket = null, role = null, approved = false, localStream = null;
const status = text => $("status").textContent = text;
function connect() {
  const url = $("server").value.trim();
  if (!url.startsWith("wss://")) { status("Folosește o adresă WSS securizată (wss://)."); return false; }
  socket = new WebSocket(url);
  socket.onopen = () => status("Conectat la serverul securizat.");
  socket.onerror = () => status("Eroare de conectare. Verifică serverul WSS.");
  socket.onclose = () => { approved=false; $("approve").disabled=true; $("reject").disabled=true; $("stop").disabled=true; status("Conexiunea s-a închis."); };
  socket.onmessage = event => {
    const msg = JSON.parse(event.data);
    if (msg.type === "host-ready") { $("code").value=msg.code; status("Codul tău este "+msg.code+". Așteaptă solicitarea."); }
    if (msg.type === "approval-request") { $("approve").disabled=false; $("reject").disabled=false; status("Cineva solicită conectarea. Aprobă numai dacă recunoști persoana."); }
    if (msg.type === "waiting-approval") status("Solicitarea a fost trimisă. Așteaptă aprobarea pe PC-ul controlat.");
    if (msg.type === "approved") { approved=true; $("stop").disabled=false; $("approve").disabled=true; $("reject").disabled=true; status("Sesiune aprobată. Pentru partajare, apasă butonul de mai jos după confirmarea Windows."); if(role==="host") startPreview(); }
    if (msg.type === "join-error" || msg.type === "rejected" || msg.type === "session-ended" || msg.type === "error") status(msg.message);
  };
  return true;
}
$("host").onclick = () => { role="host"; if(connect()) socket.addEventListener("open",()=>socket.send(JSON.stringify({type:"host"})),{once:true}); };
$("join").onclick = () => { role="controller"; const code=$("code").value.trim(); if(!/^\d{6}$/.test(code)){status("Introdu un cod din 6 cifre.");return;} if(connect()) socket.addEventListener("open",()=>socket.send(JSON.stringify({type:"join",code})),{once:true}); };
$("approve").onclick = () => { if(role==="host"&&socket?.readyState===1) socket.send(JSON.stringify({type:"approve"})); };
$("reject").onclick = () => { if(role==="host"&&socket?.readyState===1) socket.send(JSON.stringify({type:"reject"})); };
$("stop").onclick = stop;
async function startPreview() {
  if(!approved || role!=="host") return;
  try { localStream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false}); $("preview").srcObject=localStream; status("Partajarea locală a ecranului este activă. Nu este încă transmisă la distanță."); localStream.getVideoTracks()[0].addEventListener("ended",stop); }
  catch { status("Partajarea ecranului a fost anulată."); }
}
function stop() {
  if(socket?.readyState===1) socket.send(JSON.stringify({type:"stop"}));
  if(localStream) localStream.getTracks().forEach(track=>track.stop());
  $("preview").srcObject=null; approved=false; status("Sesiunea a fost oprită.");
}
