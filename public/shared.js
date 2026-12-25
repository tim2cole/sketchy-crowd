// Used by both the TV and the phones.
export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const INKS = ['#ffffff', '#221c35', '#e4342b', '#f77f00', '#ffc91f', '#2f9e44', '#1c7ed6', '#8a3fc4', '#ff7fa5', '#8d5a34'];
export const WIDTHS = [9, 22, 60];

const FACES = [
  '<circle cx="35" cy="42" r="6"/><circle cx="65" cy="42" r="6"/><path d="M32 62q18 18 36 0" fill="none"/>',
  '<circle cx="35" cy="42" r="6"/><path d="M57 42h16M34 66h30" fill="none"/>',
  '<path d="M27 44q8-12 16 0M57 44q8-12 16 0" fill="none"/><ellipse cx="50" cy="66" rx="10" ry="9"/>',
  '<circle cx="50" cy="38" r="9"/><path d="M34 64q8-9 16 0t16 0" fill="none"/>',
  '<path d="M26 34l16 6M74 34l-16 6M34 68q16-12 32 0" fill="none"/><circle cx="37" cy="48" r="5"/><circle cx="63" cy="48" r="5"/>',
  '<path d="M22 38h24v8q-12 10-24 0zM54 38h24v8q-12 10-24 0zM46 40h8"/><path d="M38 66q14 10 26-4" fill="none"/>'
];
export const face = p => `<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4c30-2 46 18 46 46S78 97 49 96 3 76 4 48 22 5 50 4z" fill="${esc(p.color)}"/><g fill="#fff" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${FACES[p.face % 6]}</g></svg>`;

/** Paint strokes on a square canvas. limit = how many points to show, for replays. */
export function paint(canvas, strokes, limit = Infinity) {
  const g = canvas.getContext('2d'), k = canvas.width / 1000;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = INKS[0];
  g.fillRect(0, 0, 1000, 1000);
  g.lineCap = g.lineJoin = 'round';
  for (const s of strokes) {
    if (limit <= 0) break;
    const n = Math.min(s.p.length / 2, Math.ceil(limit));
    limit -= n;
    const p = s.p;
    g.strokeStyle = INKS[s.c]; g.lineWidth = WIDTHS[s.w];
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(p[i * 2], p[i * 2 + 1], (p[i * 2] + p[i * 2 + 2]) / 2, (p[i * 2 + 1] + p[i * 2 + 3]) / 2);
    g.lineTo(p[n * 2 - 2], p[n * 2 - 1]);
    g.stroke();
  }
}

/** WebSocket that keeps reconnecting. room() is the code to connect to; hello() is sent each time it opens. */
export function connect({ room, hello, message, status }) {
  let ws, stopped = false, tries = 0, timer;
  const open = () => {
    clearTimeout(timer);
    const code = room();
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws${code ? '?code=' + encodeURIComponent(code) : ''}`);
    const mine = ws;
    ws.onopen = () => { tries = 0; status(true); const h = hello(); if (h) api.send(h); };
    ws.onmessage = e => message(JSON.parse(e.data));
    ws.onclose = () => {
      if (stopped || mine !== ws) return;
      status(false);
      if (room() === null) return; // nothing to go back to
      timer = setTimeout(open, Math.min(4000, 400 * 2 ** tries++));
    };
  };
  const api = {
    send: o => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); return ws?.readyState === 1; },
    reopen: () => { const old = ws; open(); old?.close(); },
    stop: () => { stopped = true; ws?.close(); }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !stopped && ws?.readyState > 1) open(); });
  setInterval(() => { if (!stopped && ws?.readyState === 1) api.send({ t: 'hi' }); }, 10000); // lets the server notice phones that vanish
  if (room() !== null) open();
  return api;
}

export const store = {
  get(k, where = sessionStorage) { try { return JSON.parse(where.getItem(k)); } catch { return null; } },
  set(k, v, where = sessionStorage) { try { where.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }
};
