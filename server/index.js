import http from 'node:http';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { Game } from './game.js';
import { openSession, newCode, qrOptions } from './session.js';

const PUBLIC = new URL('../public/', import.meta.url);
const FILES = {
  '/': ['index.html', 'text/html'], '/tv': ['tv.html', 'text/html'],
  '/play.js': ['play.js', 'text/javascript'], '/tv.js': ['tv.js', 'text/javascript'], '/shared.js': ['shared.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'], '/lobby.mp3': ['lobby.mp3', 'audio/mpeg'], '/titan.woff2': ['titan.woff2', 'font/woff2'], '/nunito.woff2': ['nunito.woff2', 'font/woff2']
};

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
        const svg = await QRCode.toString((url.searchParams.get('d') || '').slice(0, 300) || ' ', qrOptions);
        return res.writeHead(200, { 'content-type': 'image/svg+xml' }).end(svg);
      }
      if (url.pathname === '/lan') {
        const base = process.env.PUBLIC_URL || `http://${lanAddress()}:${server.address().port}`;
        return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ base }));
      }
      const f = FILES[url.pathname] ?? (/^\/voice\/[a-z0-9-]+\.mp3$/.test(url.pathname) && [url.pathname.slice(1), 'audio/mpeg']);
      if (!f) return res.writeHead(404).end('Not found');
      const body = await readFile(new URL(f[0], PUBLIC));
      res.writeHead(200, { 'content-type': f[1] + (f[1].startsWith('text') ? '; charset=utf-8' : ''), 'cache-control': 'no-cache' }).end(body);
    } catch (e) {
      if (e.code === 'ENOENT') return res.writeHead(404).end('Not found');
      console.error(e);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 600 * 1024 });
  wss.on('connection', ws => {
    const conn = { send: o => ws.readyState === 1 && ws.send(JSON.stringify(o)) };
    const session = openSession(conn, {
      findRoom: code => rooms.get(code),
      openRoom: m => {
        const old = rooms.get(m.code);
        if (old && old.hostKey === m.key) return old;
        if (rooms.size >= 500) return { error: 'Too many games are running. Try again soon.' };
        let code;
        do code = newCode(); while (rooms.has(code));
        const game = new Game(code, { timeScale });
        rooms.set(code, game);
        return game;
      }
    });
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('close', session.close);
    ws.on('message', session.message);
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
