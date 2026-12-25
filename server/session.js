/**
 * One TV or phone connection, from its first message to its close.
 * Shared by the Node server and the Cloudflare Worker, which differ only in where rooms live:
 *   openRoom(message) returns the Game a TV should host, or { error } / { moved: true }
 *   findRoom(code)    returns the Game with that code, if there is one
 */
export function openSession(conn, { openRoom, findRoom }) {
  let game = null, player = null;
  return {
    close() { game?.leave(conn); },
    message(data) {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try {
        if (game) {
          if (player) { if (player.conn === conn) game.playerMessage(player, m); }
          else if (game.host === conn) game.hostMessage(m);
        } else if (m.t === 'host') {
          const room = openRoom(m);
          if (room.moved) return conn.send({ t: 'moved' });
          if (room.error) return conn.send({ t: 'error', text: room.error });
          game = room;
          game.attachHost(conn);
        } else if (m.t === 'join') {
          const room = findRoom(String(m.code ?? '').toUpperCase());
          if (!room) return conn.send({ t: 'error', text: 'No game has that code. Check the TV.' });
          const r = room.join(conn, m.name, m.token);
          if (r.error) return conn.send({ t: 'error', text: r.error });
          game = room; player = r.player;
        }
      } catch (e) { console.error('Message failed:', m.t, e); }
    }
  };
}

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so no accidental words
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const isCode = c => /^[A-Z]{4}$/.test(c);

export const qrOptions = { type: 'svg', margin: 1, color: { dark: '#221c35', light: '#ffffff' } };
