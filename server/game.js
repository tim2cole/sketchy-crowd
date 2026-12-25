import { randomBytes } from 'node:crypto';
import { families } from './prompts.js';
import { makeNarrator, shuffle } from './narrator.js';

export const MAX_PLAYERS = 12;
const MIN_PLAYERS = 2;
const ROUNDS = 3;
const OPTIONS = 4;
const GUESS_MS = 25000;
const COLORS = ['#e4342b', '#1769d2', '#12894a', '#8a3fc4', '#d9480f', '#0c8599', '#c2255c', '#5c4a1f', '#364fc7', '#5c940d', '#862e9c', '#343a40'];
const token = () => randomBytes(12).toString('hex');

/**
 * One room. The server owns every rule and timer; the TV and the phones only
 * display state and send input. A "conn" is anything with send(object).
 *
 * lobby -> intro -> draw -> collect -> (present -> guess -> reveal)* -> scores -> draw ... -> final
 */
export class Game {
  constructor(code, { timeScale = 1, rounds = ROUNDS } = {}) {
    this.code = code;
    this.scale = timeScale;
    this.hostKey = token();
    this.host = null;
    this.players = [];
    this.rounds = rounds;
    this.settings = { drawSeconds: 80 };
    this.phase = 'lobby';
    this.round = 0;
    this.usedPrompts = new Set();
    this.say = makeNarrator();
    this.sayId = 0;
    this.gallery = [];
    this.colorIndex = 0;
    this.lastActive = Date.now();
  }

  // ---- connections ----

  attachHost(conn) {
    if (this.host && this.host !== conn) this.host.send({ t: 'replaced' });
    this.host = conn;
    conn.send({ t: 'hosting', code: this.code, key: this.hostKey });
    this.sendState(conn, null);
    if (this.art && ['present', 'guess', 'reveal'].includes(this.phase)) this.sendArt();
    if (this.phase === 'final') this.sendGallery();
    if (this.pendingLine) conn.send(this.pendingLine);
    else if (this.phase === 'lobby') this.speak(this.say('lobby'));
  }

  join(conn, rawName, tok) {
    let p = tok && this.players.find(x => x.token === tok);
    if (!p) {
      const name = String(rawName ?? '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
      if (!name) return { error: 'Type a name first.' };
      const same = this.players.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (same?.conn) return { error: 'Someone here already has that name.' };
      if (same) p = same; // came back on a new tab or phone
      else {
        if (this.players.length >= MAX_PLAYERS) return { error: `This room is full (${MAX_PLAYERS} players).` };
        const i = this.colorIndex++;
        const free = COLORS.find(c => !this.players.some(x => x.color === c));
        p = { id: 'p' + i, face: i % 6, color: free, name, token: token(), score: 0 };
        this.players.push(p);
      }
    }
    if (p.conn && p.conn !== conn) p.conn.send({ t: 'replaced' });
    p.conn = conn;
    conn.send({ t: 'joined', code: this.code, token: p.token, sketch: this.phase === 'draw' ? this.assign.get(p)?.strokes ?? [] : [] });
    this.broadcast();
    return { player: p };
  }

  leave(conn) {
    if (this.host === conn) this.host = null;
    const p = this.players.find(x => x.conn === conn);
    if (p) {
      p.conn = null;
      if (this.phase === 'lobby') this.players = this.players.filter(x => x !== p);
      this.broadcast();
      this.checkEveryoneIn();
    }
    this.lastActive = Date.now();
  }

  get empty() { return !this.host && !this.players.some(p => p.conn); }
  get online() { return this.players.filter(p => p.conn); }
  get vip() { return this.online[0]; }

  // ---- input ----

  hostMessage(m) {
    switch (m.t) {
      case 'start': return this.start();
      case 'again': return this.again();
      case 'skip': if (!['lobby', 'final'].includes(this.phase)) this.next?.(); return;
      case 'said': return this.said(m.id);
      case 'settings':
        if (this.phase !== 'lobby') return;
        if ([50, 80, 120].includes(m.drawSeconds)) this.settings.drawSeconds = m.drawSeconds;
        return this.broadcast();
      case 'kick': {
        const p = this.players.find(x => x.id === m.id);
        if (this.phase !== 'lobby' || !p) return;
        this.players = this.players.filter(x => x !== p);
        p.conn?.send({ t: 'kicked' });
        return this.broadcast();
      }
    }
  }

  playerMessage(p, m) {
    if (!this.players.includes(p)) return;
    switch (m.t) {
      case 'start': if (p === this.vip) this.start(); return;
      case 'again': if (p === this.vip) this.again(); return;
      case 'sketch': {
        const a = this.assign?.get(p);
        if (!a || a.done || !['draw', 'collect'].includes(this.phase)) return;
        const strokes = cleanStrokes(m.strokes);
        if (!strokes) return;
        a.strokes = strokes;
        if (m.done && this.phase === 'draw') {
          a.done = true;
          if (!this.someoneFinished) {
            this.someoneFinished = true;
            if (this.assign.size > 2) this.speak(this.say('firstDone', { name: p.name }));
          }
          this.broadcast();
          this.checkEveryoneIn();
        }
        return;
      }
      case 'pick': {
        const art = this.art;
        if (this.phase !== 'guess' || p === art.player || art.picks.has(p)) return;
        if (!Number.isInteger(m.i) || !art.options[m.i]) return;
        art.picks.set(p, { i: m.i, left: Math.max(0, this.deadline - Date.now()) / this.total });
        this.broadcast();
        this.checkEveryoneIn();
      }
    }
  }

  checkEveryoneIn() {
    if (this.phase === 'draw') {
      const drawing = [...this.assign].filter(([p]) => p.conn);
      if (drawing.length && drawing.every(([, a]) => a.done)) this.next();
    } else if (this.phase === 'guess') {
      const g = this.online.filter(p => p !== this.art.player);
      if (g.length && g.every(p => this.art.picks.has(p))) this.next();
    }
  }

  // ---- flow ----

  start() {
    if (this.phase !== 'lobby' || this.online.length < MIN_PLAYERS) return;
    this.round = 0;
    this.gallery = [];
    this.familyBag = shuffle([...families]);
    for (const p of this.players) p.score = 0;
    this.narrated('intro', [...this.say('welcome'), ...this.say('rules')], 2000, () => this.beginRound());
  }

  again() {
    if (this.phase !== 'final') return;
    this.players = this.online;
    for (const p of this.players) p.score = 0;
    this.enter('lobby');
    this.next = null;
    this.broadcast();
  }

  beginRound() {
    this.round++;
    const last = this.round === this.rounds && this.round > 1;
    const lead = this.round === 1 ? [] : this.say(last ? 'lastRound' : 'round');
    this.assign = new Map();
    for (const p of this.online) {
      if (!this.familyBag.length) this.familyBag = shuffle([...families]);
      const fam = this.familyBag.pop();
      const answer = shuffle(fam.filter(x => !this.usedPrompts.has(x)))[0] ?? shuffle([...fam])[0];
      this.usedPrompts.add(answer);
      const options = shuffle([answer, ...shuffle(fam.filter(x => x !== answer)).slice(0, OPTIONS - 1)]);
      this.assign.set(p, { player: p, answer, options, strokes: [], done: false, picks: new Map() });
    }
    this.someoneFinished = false;
    this.timed('draw', this.settings.drawSeconds * 1000, () => this.collect());
    this.speak([...lead, ...this.say('draw')]);
    this.hurry = setTimeout(() => this.speak(this.say('hurry')), (this.settings.drawSeconds - 20) * 1000 * this.scale);
  }

  collect() {
    // A beat for phones to send the stroke they were in the middle of.
    this.timed('collect', 900, () => {
      this.queue = shuffle([...this.assign.values()]);
      this.of = this.queue.length;
      this.n = 0;
      this.nextArt();
    });
  }

  nextArt() {
    const art = this.art = this.queue.shift();
    if (!art) return this.scores();
    this.n++;
    const name = art.player.name;
    if (!art.strokes.length) {
      return this.narrated('present', this.say('blank', { name }), 3500, () => this.nextArt());
    }
    this.narrated('present', this.say(this.n === 1 ? 'firstArt' : 'art', { name }), 5200, () => {
      this.timed('guess', GUESS_MS, () => this.reveal());
      this.speak(this.say('guess'));
    });
  }

  reveal() {
    const art = this.art, mult = this.multiplier;
    const guessers = new Set([...this.online.filter(p => p !== art.player), ...art.picks.keys()]);
    const right = [...art.picks].filter(([, k]) => art.options[k.i] === art.answer);
    art.gains = new Map();
    for (const [p, k] of right) art.gains.set(p, Math.round((500 + 500 * k.left) / 10) * 10 * mult);
    if (right.length) art.gains.set(art.player, Math.round(1000 * right.length / guessers.size / 10) * 10 * mult);
    for (const [p, g] of art.gains) p.score += g;
    this.gallery.push({ name: art.player.name, color: art.player.color, title: art.answer, strokes: art.strokes, right: right.length, of: guessers.size });

    const key = !right.length ? 'none' : right.length === guessers.size && right.length > 1 ? 'all' : right.length === 1 ? 'one' : 'some';
    const line = this.say(key, { answer: art.answer, name: art.player.name, count: right.length, who: right[0]?.[0].name });
    this.narrated('reveal', line, 7000, () => this.nextArt());
  }

  scores() {
    const top = this.leaders;
    if (this.round >= this.rounds) {
      this.narrated('final', this.say(top.length > 1 ? 'finalTie' : 'final', { name: names(top) }), 0, () => {});
      return this.sendGallery();
    }
    this.narrated('scores', this.say(top.length > 1 ? 'scoresTie' : 'scores', { name: names(top) }), 6500, () => this.beginRound());
  }

  get multiplier() { return this.round > 1 && this.round === this.rounds ? 2 : 1; }
  get leaders() {
    const best = Math.max(...this.players.map(p => p.score));
    return this.players.filter(p => p.score === best);
  }

  // ---- phases and timers ----

  enter(phase) {
    clearTimeout(this.timer);
    clearTimeout(this.hurry);
    this.phase = phase;
    this.pendingLine = null;
    this.deadline = 0;
    this.total = 0;
  }

  timed(phase, ms, next) {
    this.enter(phase);
    this.next = next;
    this.total = ms * this.scale;
    this.deadline = Date.now() + this.total;
    this.timer = setTimeout(next, this.total);
    this.broadcast();
  }

  /** A phase that lasts until the TV says Etchy has finished talking (or it plainly never will). */
  narrated(phase, parts, minMs, next) {
    this.enter(phase);
    this.next = next;
    this.earliest = Date.now() + minMs * this.scale;
    this.broadcast();
    if (this.art && ['present', 'reveal'].includes(phase)) this.sendArt();
    this.pendingLine = this.speak(parts);
    const letters = parts.reduce((n, p) => n + p.text.length, 0);
    this.timer = setTimeout(next, Math.max(minMs, 5000 + letters * 130) * this.scale);
  }

  said(id) {
    if (!this.pendingLine || this.pendingLine.id !== id) return;
    this.pendingLine = null;
    clearTimeout(this.timer);
    this.timer = setTimeout(this.next, Math.max(300 * this.scale, this.earliest - Date.now()));
  }

  speak(parts) {
    const msg = { t: 'say', id: ++this.sayId, parts };
    this.host?.send(msg);
    return msg;
  }

  destroy() { clearTimeout(this.timer); clearTimeout(this.hurry); }

  // ---- output ----

  sendArt() { this.host?.send({ t: 'art', strokes: this.art.strokes }); }
  sendGallery() { this.host?.send({ t: 'gallery', items: this.gallery }); }

  broadcast() {
    this.lastActive = Date.now();
    if (this.host) this.sendState(this.host, null);
    for (const p of this.players) if (p.conn) this.sendState(p.conn, p);
  }

  sendState(conn, me) {
    const { phase, art } = this;
    const s = {
      t: 'state', phase, code: this.code, round: this.round, rounds: this.rounds, settings: this.settings, minPlayers: MIN_PLAYERS,
      double: this.multiplier === 2, left: Math.max(0, this.deadline - Date.now()), total: this.total,
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, face: p.face, score: p.score, on: !!p.conn,
        done: phase === 'draw' ? !!this.assign.get(p)?.done : phase === 'guess' ? art.picks.has(p) : false
      }))
    };
    if (['present', 'guess', 'reveal'].includes(phase)) {
      s.art = { artist: art.player.id, n: this.n, of: this.of, blank: !art.strokes.length };
      if (phase !== 'present') s.art.options = art.options;
      if (phase === 'reveal') {
        s.art.answer = art.options.indexOf(art.answer);
        s.art.picks = [...art.picks].map(([p, k]) => [p.id, k.i]);
        s.art.gains = [...art.gains].map(([p, g]) => [p.id, g]);
      }
    }
    if (me) {
      s.me = { id: me.id, vip: me === this.vip, pick: art?.picks?.get(me)?.i ?? null };
      // Prompts go only to the phone that has to draw them.
      if (phase === 'draw' || phase === 'collect') {
        const a = this.assign.get(me);
        s.me.prompt = a?.answer ?? null;
        s.me.done = !!a?.done;
      }
    }
    conn.send(s);
  }
}

const names = ps => ps.length > 3 ? `${ps.length} of you` : ps.map(p => p.name).join(' and ');

/** Phones are not trusted: rebuild the drawing from checked numbers, or reject it. */
export function cleanStrokes(raw) {
  if (!Array.isArray(raw) || raw.length > 600) return null;
  let points = 0;
  const out = [];
  for (const s of raw) {
    if (!s || !Array.isArray(s.p) || s.p.length < 2 || s.p.length % 2) return null;
    if (!Number.isInteger(s.c) || s.c < 0 || s.c > 9 || !Number.isInteger(s.w) || s.w < 0 || s.w > 2) return null;
    points += s.p.length / 2;
    if (points > 25000 || !s.p.every(Number.isFinite)) return null;
    out.push({ c: s.c, w: s.w, p: s.p.map(v => Math.max(0, Math.min(1000, Math.round(v)))) });
  }
  return out;
}
