const http = require("node:http");
const crypto = require("node:crypto");
const { WebSocketServer, WebSocket } = require("ws");

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";
const SESSION_TTL_MS = 10 * 60 * 1000;
const MAX_CONNECTIONS_PER_IP_PER_MINUTE = 30;
const sessions = new Map();
const attempts = new Map();

function makeCode() { return String(crypto.randomInt(100000, 1000000)); }
function send(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}
function safeClose(ws, code = 1000, reason = "Sesiunea s-a încheiat") {
  if (ws && ws.readyState === WebSocket.OPEN) ws.close(code, reason);
}
function cleanSession(session, message = "Sesiunea s-a încheiat") {
  if (!session || session.closed) return;
  session.closed = true;
  clearTimeout(session.expiry);
  sessions.delete(session.code);
  send(session.host, { type: "session-ended", message });
  send(session.controller, { type: "session-ended", message });
  safeClose(session.host);
  safeClose(session.controller);
}
function rateAllowed(ip) {
  const now = Date.now();
  const recent = (attempts.get(ip) || []).filter(t => now - t < 60000);
  recent.push(now);
  attempts.set(ip, recent);
  return recent.length <= MAX_CONNECTIONS_PER_IP_PER_MINUTE;
}
function parseMessage(raw) {
  try {
    const value = JSON.parse(raw.toString());
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch { return null; }
}

const server = http.createServer((req, res) => {
  let pathname = new URL(req.url, "http://localhost").pathname;
  while (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
  if (pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ status: "ok", service: "control-la-distanta-signaling" }));
  }
  if (pathname === "/" || pathname === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    return res.end("<!doctype html><html lang=\"ro\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Control la distanță — Server</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:#0b1020;color:#eef2ff;font:16px system-ui}main{max-width:650px;padding:32px;border:1px solid #26314d;border-radius:20px;background:#151e35}h1{font-size:clamp(28px,5vw,40px)}p{line-height:1.6;color:#b8c3da}.ok{padding:14px;border-radius:12px;background:#123326;color:#bbf7d0}code{background:#202b46;padding:3px 7px;border-radius:6px}</style></head><body><main><p>CONTROL LA DISTANȚĂ · SERVER</p><h1>Serverul de conectare</h1><p class=\"ok\">● Serverul web răspunde corect.</p><p>Aceasta este pagina principală a serverului Render. Aplicația desktop folosește conexiunea securizată WSS pentru semnalizare.</p><p>Verificare tehnică: <code>/health</code></p><p>Sesiunile necesită aprobarea explicită pe calculatorul care partajează ecranul. Această pagină nu permite controlul direct al calculatorului.</p></main></body></html>");
  }
  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  res.end("Nu există această pagină.");
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
wss.on("connection", (ws, req) => {
  const ip = req.socket.remoteAddress || "necunoscut";
  if (!rateAllowed(ip)) return safeClose(ws, 1008, "Prea multe încercări. Încearcă mai târziu.");
  ws.role = null;
  ws.session = null;

  ws.on("message", raw => {
    const msg = parseMessage(raw);
    if (!msg || typeof msg.type !== "string") return safeClose(ws, 1008, "Mesaj invalid.");

    if (msg.type === "host") {
      if (ws.role) return safeClose(ws, 1008, "Rolul este deja stabilit.");
      let code = makeCode();
      while (sessions.has(code)) code = makeCode();
      const session = { code, host: ws, controller: null, approved: false, createdAt: Date.now(), closed: false };
      sessions.set(code, session);
      ws.role = "host";
      ws.session = session;
      send(ws, { type: "host-ready", code, expiresInSeconds: SESSION_TTL_MS / 1000 });
      session.expiry = setTimeout(() => cleanSession(session, "Codul sesiunii a expirat."), SESSION_TTL_MS);
      return;
    }

    if (msg.type === "join") {
      if (ws.role || typeof msg.code !== "string" || !/^\d{6}$/.test(msg.code)) {
        return safeClose(ws, 1008, "Cod de sesiune invalid.");
      }
      const session = sessions.get(msg.code);
      if (!session || session.closed || session.controller || Date.now() - session.createdAt > SESSION_TTL_MS) {
        send(ws, { type: "join-error", message: "Cod invalid, expirat sau deja folosit." });
        return;
      }
      ws.role = "controller";
      ws.session = session;
      session.controller = ws;
      send(ws, { type: "waiting-approval", message: "Așteaptă aprobarea pe dispozitivul controlat." });
      send(session.host, { type: "approval-request", message: "Un dispozitiv solicită conectarea. Aprobă numai dacă recunoști persoana." });
      return;
    }

    const session = ws.session;
    if (!session || session.closed) return safeClose(ws, 1008, "Nu există o sesiune activă.");

    if (msg.type === "approve" || msg.type === "reject") {
      if (ws !== session.host || !session.controller || session.approved) {
        return safeClose(ws, 1008, "Acțiune nepermisă.");
      }
      if (msg.type === "reject") {
        send(session.controller, { type: "rejected", message: "Solicitarea a fost refuzată pe dispozitivul controlat." });
        cleanSession(session, "Solicitarea a fost refuzată.");
        return;
      }
      session.approved = true;
      send(session.host, { type: "approved", message: "Sesiunea a fost aprobată." });
      send(session.controller, { type: "approved", message: "Sesiunea a fost aprobată." });
      return;
    }

    if (msg.type === "stop") {
      if (ws === session.host || ws === session.controller) cleanSession(session, "Sesiunea a fost oprită de un participant.");
      return;
    }

    if (["offer", "answer", "ice"].includes(msg.type)) {
      if (!session.approved || !session.controller || (ws !== session.host && ws !== session.controller)) {
        return safeClose(ws, 1008, "Semnalizarea este permisă numai după aprobare.");
      }
      const destination = ws === session.host ? session.controller : session.host;
      send(destination, { type: msg.type, data: msg.data });
      return;
    }
    send(ws, { type: "error", message: "Tip de mesaj necunoscut." });
  });

  ws.on("close", () => { if (ws.session) cleanSession(ws.session, "Un participant s-a deconectat."); });
  ws.on("error", () => { if (ws.session) cleanSession(ws.session, "Conexiunea a întâmpinat o eroare."); });
});

server.listen(PORT, HOST, () => console.log("Serviciul de semnalizare rulează pe portul " + PORT));

function shutdown() {
  for (const session of sessions.values()) cleanSession(session, "Serverul se oprește.");
  wss.close(() => server.close(() => process.exit(0)));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
