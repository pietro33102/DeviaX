// Avvio: npm install ws   poi   node server.js   (deviaX.html nella stessa cartella)
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const web = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(path.join(__dirname, 'deviaX.html')));
});
const wss = new WebSocketServer({ server: web, maxPayload: 1024 });
let prossimo = 1;
const invia = (tranne, o) => {
  const t = JSON.stringify(o);
  for (const c of wss.clients) if (c !== tranne && c.readyState === 1) c.send(t);
};
const stanze = new Map(); // nome -> { pass, membri }
const scrivi = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const lista = () => ({ k: 'lista', l: [...stanze].map(([nome, s]) => ({ nome, n: s.membri.size, privata: !!s.pass })) });
const aggiorna = () => { for (const c of wss.clients) scrivi(c, lista()); };
const altriIn = (ws, o) => { const s = stanze.get(ws.stanza); if (s) for (const c of s.membri) if (c !== ws) scrivi(c, o); };
function esci(ws) {
  const s = stanze.get(ws.stanza);
  if (!s) return;
  altriIn(ws, { k: 'via', id: ws.id });
  s.membri.delete(ws);
  if (!s.membri.size) stanze.delete(ws.stanza);
  ws.stanza = null;
}
wss.on('connection', ws => {
  ws.id = prossimo++;
  scrivi(ws, { k: 'ciao', id: ws.id });
  ws.on('message', dati => {
    let m;
    try { m = JSON.parse(dati); } catch { return; }
    if (!m) return;
    if (m.k === 'lista') return scrivi(ws, lista());
    if (m.k === 'entra') {
      const nome = String(m.stanza || '').slice(0, 24), pass = String(m.pass || '').slice(0, 24);
      if (!nome) return;
      const s = stanze.get(nome);
      if (s && s.pass !== pass) return scrivi(ws, { k: 'errore', t: 'Password sbagliata.' });
      if (!s && stanze.size >= 50) return scrivi(ws, { k: 'errore', t: 'Troppe stanze.' });
      esci(ws);
      if (!stanze.has(nome)) stanze.set(nome, { pass, membri: new Set() });
      stanze.get(nome).membri.add(ws);
      ws.stanza = nome;
      scrivi(ws, { k: 'dentro', stanza: nome });
      return aggiorna();
    }
    if (['pos', 'chat', 'colpo'].includes(m.k)) altriIn(ws, { ...m, id: ws.id });
  });
  ws.on('close', () => { esci(ws); aggiorna(); });
  ws.on('error', () => {});
});
web.listen(process.env.PORT || 3000, () => console.log('deviaX online sulla porta ' + (process.env.PORT || 3000)));
