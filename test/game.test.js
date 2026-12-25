import test from 'node:test';
import { readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Game, cleanStrokes } from '../server/game.js';
import { families } from '../server/prompts.js';
import { recordings, clipId, makeNarrator } from '../server/narrator.js';

const line = [{ c: 1, w: 1, p: [10, 10, 500, 500] }];
class Conn {
  send(m) { m = JSON.parse(JSON.stringify(m)); (this.log ??= []).push(m); if (m.t === 'state') this.state = m; }
}
function room(names, options = { rounds: 1 }) {
  const g = new Game('TEST', options);
  const tv = new Conn(); g.attachHost(tv);
  const ps = names.map(n => { const c = new Conn(); return { c, p: g.join(c, n).player }; });
  return { g, tv, ps };
}
const skipTo = (g, phase) => { for (let i = 0; i < 9 && g.phase !== phase; i++) g.hostMessage({ t: 'skip' }); assert.equal(g.phase, phase); };

test('prompt families are big enough and have no repeats', () => {
  const all = families.flat();
  assert.equal(new Set(all).size, all.length);
  assert.ok(families.length >= 36 && families.every(f => f.length >= 4 && f.every(Boolean)));
});

test('full game: options, secrecy, scoring, gallery, play again', () => {
  const { g, tv, ps } = room(['Ann', 'Bob', 'Cy']);
  ps[1].c.state && g.playerMessage(ps[1].p, { t: 'start' });
  assert.equal(g.phase, 'lobby', 'only the first player may start');
  g.playerMessage(ps[0].p, { t: 'start' });
  skipTo(g, 'draw');
  const prompts = ps.map(x => x.c.state.me.prompt);
  assert.equal(new Set(prompts).size, 3);
  for (const p of prompts) assert.ok(!JSON.stringify(tv.state).includes(p), 'TV must not know prompts');
  for (const x of ps) g.playerMessage(x.p, { t: 'sketch', strokes: line, done: true });
  assert.equal(g.phase, 'collect', 'ends early when all are done');
  for (let n = 0; n < 3; n++) {
    skipTo(g, 'guess');
    const { art } = g, i = art.options.indexOf(art.answer);
    assert.equal(new Set(art.options).size, 4);
    assert.ok(i >= 0);
    assert.equal(tv.state.art.answer, undefined, 'answer is not leaked while guessing');
    const guessers = ps.filter(x => x.p !== art.player);
    const before = art.player.score;
    g.playerMessage(art.player, { t: 'pick', i });
    assert.equal(art.picks.size, 0, 'artist cannot guess');
    g.playerMessage(guessers[0].p, { t: 'pick', i });
    g.playerMessage(guessers[0].p, { t: 'pick', i: (i + 1) % 4 });
    assert.equal(art.picks.get(guessers[0].p).i, i, 'first pick is final');
    g.playerMessage(guessers[1].p, { t: 'pick', i: (i + 1) % 4 });
    assert.equal(g.phase, 'reveal', 'ends early when all have guessed');
    assert.equal(art.player.score - before, 500);
    assert.ok(art.gains.get(guessers[0].p) > 900);
    assert.equal(art.gains.get(guessers[1].p), undefined);
    g.hostMessage({ t: 'skip' });
  }
  assert.equal(g.phase, 'final');
  assert.equal(tv.log.findLast(m => m.t === 'gallery').items.length, 3);
  g.playerMessage(ps[0].p, { t: 'again' });
  assert.equal(g.phase, 'lobby');
  g.destroy();
});

test('blank drawings are skipped, last round is double', () => {
  const { g, ps } = room(['Ann', 'Bob'], { rounds: 2 });
  g.start(); skipTo(g, 'draw');
  skipTo(g, 'present');
  assert.ok(ps[0].c.state.art.blank);
  g.hostMessage({ t: 'skip' }); g.hostMessage({ t: 'skip' });
  assert.equal(g.phase, 'scores');
  skipTo(g, 'draw');
  assert.equal(g.round, 2);
  assert.equal(g.multiplier, 2);
  g.destroy();
});

test('dropping out and coming back keeps score, drawing and seat', () => {
  const { g, ps } = room(['Ann', 'Bob', 'Cy']);
  g.start(); skipTo(g, 'draw');
  g.playerMessage(ps[1].p, { t: 'sketch', strokes: line });
  ps[1].p.score = 70;
  g.leave(ps[1].c);
  const c = new Conn(), r = g.join(c, 'bob');
  assert.equal(r.player, ps[1].p);
  assert.equal(r.player.score, 70);
  assert.deepEqual(c.log[0].sketch, line);
  assert.ok(g.join(new Conn(), 'Ann').error, 'a connected name is taken');
  const late = new Conn(); g.join(late, 'Dee');
  assert.equal(late.state.me.prompt, null, 'late joiners wait for the next round to draw');
  g.leave(ps[0].c); assert.equal(g.vip, ps[1].p);
  g.destroy();
});

test('the narrator holds the show until the TV says he is finished', async () => {
  const g = new Game('TEST', { timeScale: 0.001 });
  const tv = new Conn(); g.attachHost(tv);
  g.join(new Conn(), 'A'); g.join(new Conn(), 'B');
  g.scale = 1; g.start(); g.earliest = 0;
  const id = tv.log.findLast(m => m.t === 'say').id;
  g.said(id - 1); await new Promise(r => setTimeout(r, 400));
  assert.equal(g.phase, 'intro');
  g.said(id); await new Promise(r => setTimeout(r, 400));
  assert.equal(g.phase, 'draw');
  g.destroy();
});

test('bad drawings are rejected or clamped', () => {
  assert.equal(cleanStrokes('x'), null);
  assert.equal(cleanStrokes([{ c: 99, w: 0, p: [1, 1] }]), null);
  assert.equal(cleanStrokes([{ c: 1, w: 0, p: [1, 'x'] }]), null);
  assert.deepEqual(cleanStrokes([{ c: 1, w: 0, p: [-5, 2000], z: 1 }]), [{ c: 1, w: 0, p: [0, 1000] }]);
});

test('a game is always 3 rounds of 80 seconds', () => {
  const { g, tv } = room(['Ann', 'Bob'], {});
  assert.equal(g.rounds, 3);
  g.start();
  for (let r = 1; r <= 3; r++) {
    skipTo(g, 'draw');
    assert.equal(g.round, r);
    assert.equal(tv.state.total, 80000);
    skipTo(g, r < 3 ? 'scores' : 'final');
  }
  g.destroy();
});

test('every line and prompt has a recording, and none are left over', () => {
  const want = Object.keys(recordings()).sort();
  const have = readdirSync(new URL('../public/voice/', import.meta.url)).map(f => f.replace('.mp3', '')).sort();
  assert.deepEqual(have, want, 'run tools/record.py (see README)');
});

test('names show in captions but never in recordings', () => {
  const say = makeNarrator(), all = recordings();
  assert.ok(Object.values(all).every(t => !/[{}|/]/.test(t)));
  const parts = say('one', { answer: families[0][0], name: 'Zed', who: 'Yan' });
  assert.match(parts.map(p => p.text).join(' '), /Zed|Yan/);
  assert.equal(parts[0].clips[1], clipId(families[0][0]));
  assert.ok(parts.flatMap(p => p.clips).every(c => all[c]));
});
