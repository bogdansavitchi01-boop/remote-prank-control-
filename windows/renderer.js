const $ = id => document.getElementById(id);
let socket = null, role = null, approved = false, localStream = null, pc = null, inputChannel = null;
const status = text => $("status").textContent = text;
const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];

function connect() {
  const url = $("server").value.trim();
  if (!url.startsWith("wss://")) { status("Folosește o adresă WSS securizată (wss://)."); return false; }
  socket = new WebSocket(url);
  socket.onopen = () => status("Conectat la serverul securizat.");
  socket.onerror = () => status("Eroare de conectare. Verifică serverul WSS.");
  socket.onclose = () => { approved=false; disableRemoteControl(); cleanupPeer(); $("approve").disabled=true; $("reject").disabled=true; $("stop").disabled=true; status("Conexiunea s-a închis."); };
  socket.onmessage = async event => {
    const msg = JSON.parse(event.data);
    try {
      if (msg.type === "host-ready") { $("code").value=msg.code; status("Codul tău este "+msg.code+". Așteaptă solicitarea."); }
      if (msg.type === "approval-request") { $("approve").disabled=false; $("reject").disabled=false; status("Solicitare primită. Aprobă numai dacă recunoști persoana."); }
      if (msg.type === "waiting-approval") status("Solicitarea a fost trimisă. Așteaptă aprobarea pe PC-ul controlat.");
      if (msg.type === "approved") {
        approved=true; $("stop").disabled=false; $("approve").disabled=true; $("reject").disabled=true; if(role==="host") $("allowInput").disabled=false;
        status("Sesiune aprobată. Confirmă capturarea ecranului în Windows.");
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
      if (msg.type === "session-ended") { approved=false; await disableRemoteControl(); cleanupPeer(); $("stop").disabled=true; status(msg.message || "Sesiunea s-a încheiat."); }
      if (msg.type === "join-error" || msg.type === "rejected" || msg.type === "error") { approved=false; await disableRemoteControl(); cleanupPeer(); status(msg.message || "Conexiunea a fost oprită."); }
    } catch (err) { status("Negocierea conexiunii a eșuat: "+err.message); }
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
    if(pc && ["failed","disconnected","closed"].includes(pc.connectionState)) status("Conexiunea s-a întrerupt.");
  };
  pc.ontrack = event => { $("remoteVideo").srcObject = event.streams[0]; status("Imaginea ecranului este transmisă prin WebRTC."); };
  pc.ondatachannel = event => { inputChannel=event.channel; inputChannel.onmessage=handleRemoteInput; };
  return pc;
}
function handleRemoteInput(event) {
  if(role!=="host" || !approved || !$("allowInput").checked) return;
  let input;
  try { input=JSON.parse(event.data); } catch { return; }
  if(!input || !["move","click","scroll","text"].includes(input.type)) return;
  window.appInfo.sendRemoteInput(input);
}
$("host").onclick = () => { role="host"; if(connect()) socket.addEventListener("open",()=>socket.send(JSON.stringify({type:"host"})),{once:true}); };
$("join").onclick = () => { role="controller"; const code=$("code").value.trim(); if(!/^\d{6}$/.test(code)){status("Introdu un cod din 6 cifre.");return;} if(connect()) socket.addEventListener("open",()=>socket.send(JSON.stringify({type:"join",code})),{once:true}); };
$("approve").onclick = () => { if(role==="host"&&socket?.readyState===1) socket.send(JSON.stringify({type:"approve"})); };
$("reject").onclick = () => { if(role==="host"&&socket?.readyState===1) socket.send(JSON.stringify({type:"reject"})); };
$("stop").onclick = stop;
$("allowInput").onchange = async () => {
  const enabled = approved && role==="host" && $("allowInput").checked;
  await window.appInfo.setRemoteControlEnabled(enabled);
  status(enabled ? "Controlul mouse-ului este activ. Îl poți dezactiva oricând." : "Partajarea ecranului continuă; controlul de intrare este dezactivat.");
};
function sendInput(data) {
  if(role==="controller" && approved && inputChannel?.readyState==="open") inputChannel.send(JSON.stringify(data));
}
$("remoteVideo").addEventListener("pointermove", event => {
  const rect=$("remoteVideo").getBoundingClientRect();
  if(rect.width && rect.height) sendInput({type:"move",x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height});
});
$("remoteVideo").addEventListener("click", event => {
  $("remoteVideo").focus();
  sendInput({type:"click",button:event.button===2?"right":"left"});
});
$("remoteVideo").addEventListener("contextmenu", event => event.preventDefault());
$("remoteVideo").addEventListener("wheel", event => { event.preventDefault(); sendInput({type:"scroll",deltaY:event.deltaY}); }, {passive:false});
$("remoteVideo").addEventListener("keydown", event => {
  if(event.key.length===1 && /^[a-zA-Z0-9 .,!?-]$/.test(event.key)) { sendInput({type:"text",value:event.key}); event.preventDefault(); }
});
async function startScreenShare() {
  if(!approved || role!=="host") return;
  try {
    localStream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:15,max:30}},audio:false});
    $("preview").srcObject=localStream;
    await ensurePeer();
    inputChannel=pc.createDataChannel("remote-input");
    inputChannel.onmessage=handleRemoteInput;
    localStream.getTracks().forEach(track=>pc.addTrack(track,localStream));
    const offer=await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSignal("offer",pc.localDescription);
    status("Ecran transmis. Controlul de intrare rămâne oprit până îl activezi separat.");
    localStream.getVideoTracks()[0].addEventListener("ended",stop);
  } catch(err) { status("Partajarea ecranului a fost anulată sau nu a putut porni: "+err.message); }
}
async function disableRemoteControl() {
  $("allowInput").checked=false;
  $("allowInput").disabled=true;
  await window.appInfo.setRemoteControlEnabled(false);
}
function cleanupPeer() {
  if(localStream) localStream.getTracks().forEach(track=>track.stop());
  localStream=null;
  if(inputChannel) { try { inputChannel.close(); } catch {} inputChannel=null; }
  if(pc) { pc.ontrack=null; pc.close(); pc=null; }
  $("preview").srcObject=null;
  $("remoteVideo").srcObject=null;
}
async function stop() {
  await disableRemoteControl();
  if(socket?.readyState===1) socket.send(JSON.stringify({type:"stop"}));
  cleanupPeer(); approved=false;
  $("stop").disabled=true; status("Sesiunea a fost oprită.");
}
