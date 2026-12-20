(() => {
  const $ = id => document.getElementById(id);
  const code = $("code"), connect = $("connect"), stop = $("stop"), video = $("remote-screen");
  let socket = null, pc = null, approved = false, inputChannel = null, busy = false;
  const SERVER = "wss://control-la-distanta-signaling.onrender.com";
  function status(message, state="idle") {
    $("status").textContent = message;
    $("status-dot").className = "dot " + state;
    $("live-label").textContent = state === "live" ? "CONECTAT" : state === "wait" ? "ÎN AȘTEPTARE" : "INACTIV";
  }
  function send(message) {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }
  function cleanup() {
    approved = false;
    if (inputChannel) { try { inputChannel.close(); } catch {} inputChannel = null; }
    if (pc) { pc.ontrack = null; pc.close(); pc = null; }
    video.srcObject = null;
    $("screen-empty").hidden = false;
    stop.disabled = true;
    $("touch-area").classList.remove("enabled");
    $("touch-area").setAttribute("aria-disabled","true");
  }
  function end(message="Sesiunea a fost oprită.") {
    send({type:"stop"});
    cleanup();
    if (socket) { try { socket.close(); } catch {} socket = null; }
    status(message);
    connect.disabled = false;
  }
  async function handleMessage(msg) {
    if (msg.type === "waiting-approval") { status("Solicitarea a fost trimisă. Așteaptă aprobarea pe PC.", "wait"); return; }
    if (msg.type === "approved") { approved = true; status("Aprobat. Se așteaptă transmiterea ecranului…", "wait"); stop.disabled = false; return; }
    if (msg.type === "offer") {
      if (!approved) return;
      pc = new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
      pc.onicecandidate = e => { if (e.candidate) send({type:"ice",data:e.candidate}); };
      pc.ontrack = e => {
        video.srcObject = e.streams[0];
        $("screen-empty").hidden = true;
        status("Ecran conectat. Controlul tactil poate fi folosit dacă a fost activat pe Windows.", "live");
        $("touch-area").classList.add("enabled");
        $("touch-area").setAttribute("aria-disabled","false");
      };
      pc.ondatachannel = e => { inputChannel = e.channel; };
      await pc.setRemoteDescription(msg.data);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send({type:"answer",data:pc.localDescription});
      return;
    }
    if (msg.type === "ice" && pc && msg.data) {
      try { await pc.addIceCandidate(msg.data); } catch {}
      return;
    }
    if (["join-error","rejected","session-ended","error"].includes(msg.type)) end(msg.message || "Conexiunea s-a încheiat.");
  }
  connect.addEventListener("click", () => {
    const value = code.value.replace(/\D/g,"");
    if (!/^\d{6}$/.test(value)) { status("Introdu un cod format din exact 6 cifre."); code.focus(); return; }
    if (busy) return;
    busy = true; connect.disabled = true;
    status("Se conectează la serverul securizat…", "wait");
    socket = new WebSocket(SERVER);
    socket.onopen = () => send({type:"join",code:value});
    socket.onmessage = async event => {
      try { await handleMessage(JSON.parse(event.data)); }
      catch (err) { end("Eroare la negocierea conexiunii: " + err.message); }
    };
    socket.onerror = () => { status("Nu s-a putut conecta la server. Încearcă din nou."); connect.disabled=false; busy=false; };
    socket.onclose = () => { cleanup(); connect.disabled=false; busy=false; if (approved) status("Conexiunea s-a închis."); };
  });
  code.addEventListener("input", () => { code.value = code.value.replace(/\D/g,"").slice(0,6); });
  stop.addEventListener("click", () => end());
  const pad = $("touch-area");
  let lastSend = 0;
  pad.addEventListener("pointermove", e => {
    if (!approved || !inputChannel || inputChannel.readyState !== "open") return;
    const now = performance.now(); if (now-lastSend < 35) return; lastSend=now;
    const r=pad.getBoundingClientRect();
    inputChannel.send(JSON.stringify({type:"move",x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}));
  });
  pad.addEventListener("pointerdown", e => {
    if (!approved || !inputChannel || inputChannel.readyState !== "open") return;
    pad.setPointerCapture(e.pointerId);
    inputChannel.send(JSON.stringify({type:"click",button:"left"}));
  });
  pad.addEventListener("contextmenu", e => e.preventDefault());
  window.addEventListener("beforeunload", () => { if (socket && socket.readyState===WebSocket.OPEN) send({type:"stop"}); });
})();