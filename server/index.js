import http from 'node:http';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { Game } from './game.js';

const PUBLIC = new URL('../public/', import.meta.url);
const FILES = {
  '/': ['play.html', 'text/html'], '/tv': ['tv.html', 'text/html'],
  '/play.js': ['play.js', 'text/javascript'], '/tv.js': ['tv.js', 'text/javascript'], '/shared.js': ['shared.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'], '/titan.woff2': ['titan.woff2', 'font/woff2'], '/nunito.woff2': ['nunito.woff2', 'font/woff2']
};
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so no accidental words

/** The address phones on the same wifi can reach. */
function lanAddress() {
  const all = Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address);
  const rank = a => a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2;
  return all.sort((a, b) => rank(a) - rank(b))[0] ?? 'localhost';
}

export function createServer({ timeScale = 1 } = {}) {
  const rooms = new Map();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      if (url.pathname === '/qr.svg') {
        const svg = await QRCode.toString((url.searchParams.get('d') || '').slice(0, 300) || ' ', { type: 'svg', margin: 1, color: { dark: '#221c35', light: '#ffffff' } });
        return res.writeHead(200, { 'content-type': 'image/svg+xml' }).end(svg);
      }
      if (url.pathname === '/lan') {
        const base = process.env.PUBLIC_URL || `http://${lanAddress()}:${server.address().port}`;
        return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ base }));
      }
      const f = FILES[url.pathname];
      if (!f) return res.writeHead(404).end('Not found');
      const body = await readFile(new URL(f[0], PUBLIC));
      res.writeHead(200, { 'content-type': f[1] + (f[1].startsWith('text') ? '; charset=utf-8' : ''), 'cache-control': 'no-cache' }).end(body);
    } catch (e) {
      console.error(e);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });

  const newCode = () => {
    let c;
    do c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); while (rooms.has(c));
    return c;
  };

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 600 * 1024 });
  wss.on('connection', ws => {
    const conn = { send: o => ws.readyState === 1 && ws.send(JSON.stringify(o)) };
    let game = null, player = null;
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('close', () => game?.leave(conn));
    ws.on('message', data => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try {
        if (game) {
          if (player) { if (player.conn === conn) game.playerMessage(player, m); }
          else if (game.host === conn) game.hostMessage(m);
          return;
        }
        if (m.t === 'host') {
          const old = rooms.get(m.code);
          if (old && old.hostKey === m.key) game = old;
          else {
            if (rooms.size >= 500) return conn.send({ t: 'error', text: 'Too many games are running. Try again soon.' });
            game = new Game(newCode(), { timeScale });
            rooms.set(game.code, game);
          }
          game.attachHost(conn);
        } else if (m.t === 'join') {
          const g = rooms.get(String(m.code ?? '').toUpperCase());
          if (!g) return conn.send({ t: 'error', text: "No game has that code. Check the TV.", gone: true });
          const r = g.join(conn, m.name, m.token);
          if (r.error) return conn.send({ t: 'error', text: r.error });
          game = g; player = r.player;
        }
      } catch (e) { console.error('Message failed:', m.t, e); }
    });
  });

  const sweep = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false; ws.ping();
    }
    for (const [c, g] of rooms) if (g.empty && Date.now() - g.lastActive > 10 * 60000) { g.destroy(); rooms.delete(c); }
  }, 15000);
  server.on('close', () => { clearInterval(sweep); for (const g of rooms.values()) g.destroy(); });
  server.rooms = rooms;
  server.wss = wss;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3000;
  createServer({ timeScale: Number(process.env.TIME_SCALE) || 1 }).listen(port, () => {
    console.log(`\n  Sketchy Crowd is running.\n\n  On the TV or laptop, open:  http://localhost:${port}/tv\n  Phones join at:             ${process.env.PUBLIC_URL || `http://${lanAddress()}:${port}`}\n`);
  });
}
