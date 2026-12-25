import { DurableObject } from 'cloudflare:workers';
import QRCode from 'qrcode';
import { Game } from './game.js';
import { openSession, newCode, isCode, qrOptions } from './session.js';

// Files in public/ are served by Cloudflare before this runs (see wrangler.jsonc).
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      // The code picks the room's Durable Object. A TV without one gets a fresh code.
      const asked = (url.searchParams.get('code') ?? '').toUpperCase();
      const code = isCode(asked) ? asked : newCode();
      url.searchParams.set('code', code);
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(url, request));
    }
    if (url.pathname === '/qr.svg') {
      const svg = await QRCode.toString((url.searchParams.get('d') || '').slice(0, 300) || ' ', qrOptions);
      return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } });
    }
    if (url.pathname === '/lan') return Response.json({ base: url.origin });
    return new Response('Not found', { status: 404 });
  }
};

const SILENT_MS = 75_000;       // phones check in every 10 s; background tabs may slow to once a minute
const IDLE_MS = 30 * 60_000;    // an abandoned room must not keep running, and billing, all night

/** One room. Its Game lives in memory for as long as anyone is connected. */
export class Room extends DurableObject {
  game = null;
  scale = Number(this.env.TIME_SCALE) || 1; // below 1 speeds everything up, for testing
  sockets = new Map(); // WebSocket -> { conn, session, heard }

  async fetch(request) {
    const code = new URL(request.url).searchParams.get('code');
    const { 0: client, 1: ws } = new WebSocketPair();
    ws.accept();
    const conn = { send: o => { try { ws.send(JSON.stringify(o)); } catch { /* already closed */ } } };
    const session = openSession(conn, {
      openRoom: m => {
        if (this.game && this.game.hostKey !== m.key) return { moved: true }; // someone else's room
        return this.game ??= new Game(code, { timeScale: this.scale });
      },
      findRoom: c => c === code ? this.game : null
    });
    const entry = { conn, session, heard: Date.now() };
    this.sockets.set(ws, entry);
    ws.addEventListener('message', e => {
      entry.heard = Date.now();
      if (typeof e.data === 'string' && e.data.length < 600 * 1024) session.message(e.data);
    });
    ws.addEventListener('close', () => this.drop(ws));
    ws.addEventListener('error', () => this.drop(ws));
    this.sweep ??= setInterval(() => this.tidy(), 15_000);
    return new Response(null, { status: 101, webSocket: client });
  }

  drop(ws) {
    const entry = this.sockets.get(ws);
    if (!entry) return;
    this.sockets.delete(ws);
    entry.session.close();
    try { ws.close(); } catch { /* already closed */ }
  }

  tidy() {
    const now = Date.now(), g = this.game;
    const idle = g && now - g.lastActive > IDLE_MS * this.scale;
    for (const [ws, e] of this.sockets) {
      if (idle) e.conn.send({ t: 'closed' });
      if (!g || idle || now - e.heard > SILENT_MS) // !g: a phone with a wrong code
        this.drop(ws);
    }
    if (g && (idle || (g.empty && now - g.lastActive > 10 * 60_000))) { g.destroy(); this.game = null; }
    if (!this.sockets.size && !this.game) { clearInterval(this.sweep); this.sweep = null; }
  }
}
