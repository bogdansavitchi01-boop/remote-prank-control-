const $ = id => document.getElementById(id);
let socket = null, role = null, approved = false, localStream = null, pc = null;
const status = text => $("status").textContent = text;
const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];

function connect() {
  const url = $("server").value.trim();
  if (!url.startsWith("wss://")) { status("Folosește o adresă WSS securizată (wss://)."); return false; }
  socket = new WebSocket(url);
  socket.onopen = () => status("Conectat la serverul securizat.");
  socket.onerror = () => status("Eroare de conectare. Verifică serverul WSS.");
  socket.onclose = () => { approved=false; cleanupPeer(); $("approve").disabled=true; $("reject").disabled=true; $("stop").disabled=true; status("Conexiunea s-a închis."); };
  socket.onmessage = async event => {
    const msg = JSON.parse(event.data);
    try {
      if (msg.type === "host-ready") { $("code").value=msg.code; status("Codul tău este "+msg.code+". Așteaptă solicitarea."); }
      if (msg.type === "approval-request") { $("approve").disabled=false; $("reject").disabled=false; status("Cineva solicită conectarea. Aprobă numai dacă recunoști persoana."); }
      if (msg.type === "waiting-approval") status("Solicitarea a fost trimisă. Așteaptă aprobarea pe PC-ul controlat.");
      if (msg.type === "approved") {
        approved=true; $("stop").disabled=false; $("approve").disabled=true; $("reject").disabled=true;
        status("Sesiune aprobată. Confirmă alegerea ecranului în fereastra Windows.");
        if(role==="host") await startScreenShare();
      }
      if (msg.type === "offer" && role === "controller") {
        await ensurePeer();
        await pc.setRemoteDescription(msg.data);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal("answer", pc.localDescription);
      }
      if (msg.type === "answer" && role === "host" && pc) await pc.setRemoteDescription(msg.data);
      if (msg.type === "ice" && pc && msg.data) {
        try { await pc.addIceCandidate(msg.data); } catch (e) { console.warn("ICE candidate ignorat", e); }
      }
      if (msg.type === "join-error" || msg.type === "rejected" || msg.type === "session-ended" || msg.type === "error") status(msg.message);
    } catch (err) { status("Negocierea video a eșuat: "+err.message); }
  };
  return true;
}
function sendSignal(type, data) {
  if(socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify({type,data}));
}
async function ensurePeer() {
  if(pc) return pc;
  pc = new RTCPeerConnection({iceServers});
  pc.onicecandidate = event => { if(event.candidate) sendSignal("ice", event.candidate); };
  pc.onconnectionstatechange = () => {
    if(pc && ["failed","disconnected","closed"].includes(pc.connectionState)) status("Conexiunea video s-a întrerupt.");
  };
  pc.ontrack = event => { $("remoteVideo").srcObject = event.streams[0]; status("Imaginea ecranului este transmisă prin WebRTC."); };
  return pc;
}
$("host").onclick = () => { role="host"; if(connect()) socket.addEventListener("open",()=>socket.send(JSON.stringify({type:"host"})),{once:true}); };
$("join").onclick = () => { role="controller"; const code=$("code").value.trim(); if(!/^\d{6}$/.test(code)){status("Introdu un cod din 6 cifre.");return;} if(connect()) socket.addEventListener("open",()=>socket.send(JSON.stringify({type:"join",code})),{once:true}); };
$("approve").onclick = () => { if(role==="host"&&socket?.readyState===1) socket.send(JSON.stringify({type:"approve"})); };
$("reject").onclick = () => { if(role==="host"&&socket?.readyState===1) socket.send(JSON.stringify({type:"reject"})); };
$("stop").onclick = stop;

async function startScreenShare() {
  if(!approved || role!=="host") return;
  try {
    localStream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:15,max:30}},audio:false});
    $("preview").srcObject=localStream;
    await ensurePeer();
    localStream.getTracks().forEach(track=>pc.addTrack(track,localStream));
    const offer=await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSignal("offer",pc.localDescription);
    status("Ecranul este transmis. Oprește sesiunea oricând din butonul roșu.");
    localStream.getVideoTracks()[0].addEventListener("ended",stop);
  } catch(err) { status("Partajarea ecranului a fost anulată sau nu a putut porni: "+err.message); }
}
function cleanupPeer() {
  if(localStream) localStream.getTracks().forEach(track=>track.stop());
  localStream=null;
  if(pc) { pc.ontrack=null; pc.close(); pc=null; }
  $("preview").srcObject=null;
  $("remoteVideo").srcObject=null;
}
function stop() {
  if(socket?.readyState===1) socket.send(JSON.stringify({type:"stop"}));
  cleanupPeer(); approved=false;
  $("preview").srcObject=null; $("remoteVideo").srcObject=null;
  $("stop").disabled=true; status("Sesiunea a fost oprită.");
}
