import { $, esc, face, paint, connect, store } from './shared.js';

let state = null, art = [], gallery = [], left = 0, joinBase = location.origin, opened = false, screen = '', replay = 0, revealTimer;
const stage = $('#stage');
const player = id => state.players.find(p => p.id === id);

const base = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  ? fetch('/lan').then(r => r.json()).then(j => { joinBase = j.base; }).catch(() => {}) : Promise.resolve();

const net = connect({
  room: () => store.get('host')?.code ?? '',
  hello: () => ({ t: 'host', ...store.get('host') }),
  status: ok => { $('#offline').hidden = ok; },
  message: m => {
    if (m.t === 'hosting') store.set('host', { code: m.code, key: m.key });
    else if (m.t === 'state') { const prev = state; state = m; left = performance.now() + m.left; base.then(() => { if (state === m) { render(); sounds(prev, m); music(); } }); }
    else if (m.t === 'art') { art = m.strokes; base.then(drawArt); }
    else if (m.t === 'gallery') { gallery = m.items; base.then(drawGallery); }
    else if (m.t === 'say') speak(m);
    else if (m.t === 'moved') { store.set('host', null); net.reopen(); } // that code is taken: ask for a new room
    else if (m.t === 'replaced') stopped('This game is open on another screen.');
    else if (m.t === 'closed') { store.set('host', null); stopped('This room closed after sitting idle. Reload the page for a new one.'); }
    else if (m.t === 'error') stopped(m.text);
  }
});

function stopped(text) { net.stop(); state = null; hush(); $('#offline').textContent = text; $('#offline').hidden = false; }

// ---- screens ----

const chip = (p, cls = '') => `<span class="chip ${cls} ${p.on ? '' : 'off'}">${face(p)}${esc(p.name)}</span>`;

function render() {
  const s = state;
  const key = s.phase + s.round + (s.art?.n ?? '');
  const fresh = key !== screen;
  screen = key;
  $('#where').textContent = s.phase === 'lobby' || s.phase === 'intro' ? '' : `Round ${s.round} of ${s.rounds}${s.double ? ', double points' : ''}${s.art ? `, drawing ${s.art.n} of ${s.art.of}` : ''}`;
  $('#roomtag').textContent = s.phase === 'lobby' ? '' : `Room ${s.code}`;
  $('#skip').hidden = ['lobby', 'final'].includes(s.phase);

  if (s.phase === 'lobby') return lobby(fresh);
  if (s.phase === 'intro') { if (fresh) stage.innerHTML = `<div class="center" style="display:grid"><h1>Meet your host</h1><div class="crew">${s.players.map(p => chip(p)).join('')}</div></div>`; return; }
  if (s.phase === 'draw' || s.phase === 'collect') {
    stage.innerHTML = `<div class="center" style="display:grid"><h1>${s.phase === 'draw' ? 'Draw your prompt!' : 'Pens down!'}</h1><div class="crew">${s.players.map(p => chip(p, p.done ? 'done' : '')).join('')}</div></div>`;
    return;
  }
  if (s.art) return show(fresh);
  const sorted = [...s.players].sort((a, b) => b.score - a.score), top = Math.max(1, sorted[0].score);
  if (!fresh) return;
  const list = html => `<div class="list ${sorted.length > 6 ? 'two' : ''}" style="--n:${sorted.length > 6 ? Math.ceil(sorted.length / 2) : sorted.length}">${html}</div>`;
  if (s.phase === 'scores') {
    stage.innerHTML = `<div class="board"><h2>Scores so far</h2>${list(sorted.map(p => `<div class="row">${face(p)}<span>${esc(p.name)}</span><div class="bar" style="background:${esc(p.color)};width:${p.score / top * 100}%">${p.score}</div></div>`).join(''))}</div>`;
  } else if (s.phase === 'final') {
    const win = sorted.filter(p => p.score === sorted[0].score);
    stage.innerHTML = `<div class="finale"><div class="left"><div class="champ">${win.slice(0, 2).map(face).join('')}<h1 class="${win.length === 2 ? 'duo' : ''}">${win.length > 2 ? `A ${win.length}-way tie!` : win.map(p => esc(p.name)).join(' and ') + (win.length > 1 ? ' win!' : ' wins!')}</h1></div>${list(sorted.map(p => `<div class="row">${face(p)}<span>${esc(p.name)}</span><b>${p.score}</b></div>`).join(''))}<button class="big" id="again">Play again</button></div><div class="wall"></div></div>`;
    $('#again').onclick = () => net.send({ t: 'again' });
    drawGallery();
  }
}

function lobby(fresh) {
  const s = state, url = `${joinBase}/?code=${s.code}`, on = s.players.filter(p => p.on).length;
  if (fresh || !$('.lobby')) {
    stage.innerHTML = `<div class="lobby"><div class="ticket">On your phone, go to<br><u>${esc(joinBase.replace(/^https?:\/\//, ''))}</u><img alt="QR code to join" src="/qr.svg?d=${encodeURIComponent(url)}">and enter<div class="code">${esc(s.code)}</div></div>
      <div class="side"><h2 id="count"></h2><div class="crew"></div><p>3 rounds, 80 seconds to draw. The last round is worth double.</p><button class="big" id="go">Start the game</button></div></div>`;
    $('#go').onclick = () => net.send({ t: 'start' });
    $('.crew').onclick = e => { const b = e.target.closest('[data-id]'); if (b) net.send({ t: 'kick', id: b.dataset.id }); };
  }
  $('#count').textContent = on ? `${on} ${on === 1 ? 'artist' : 'artists'} in the room` : 'Waiting for artists';
  $('.crew').innerHTML = s.players.map(p => `<button class="chip" data-id="${esc(p.id)}" title="Remove ${esc(p.name)}">${face(p)}${esc(p.name)}</button>`).join('');
  $('#go').disabled = on < s.minPlayers;
  $('#go').textContent = on < s.minPlayers ? `Need ${s.minPlayers - on} more to start` : 'Start the game';
}

function show(fresh) {
  const s = state, a = s.art, artist = player(a.artist);
  if (fresh || !$('.show')) {
    const lone = s.phase === 'present';
    const keep = $('.frame canvas'); // same picture carries across guess and reveal
    stage.innerHTML = `<div class="show ${lone ? 'solo' : ''}"><div class="frame"><canvas width="1000" height="1000"></canvas></div>${lone ? '' : '<div class="opts"></div>'}</div>`;
    if (keep && !lone) { $('.frame canvas').replaceWith(keep); }
    else drawArt();
    clearTimeout(revealTimer);
    if (s.phase === 'reveal') {
      const by = i => a.picks.filter(p => p[1] === i).map(p => player(p[0])).filter(Boolean);
      $('.opts').innerHTML = `<h2>By ${esc(artist?.name ?? 'someone')}</h2>` + a.options.map((o, i) => `<div class="opt ${i === a.answer ? 'right' : ''}">${esc(o)}<span class="who">${by(i).map(face).join('')}</span></div>`).join('')
        + `<div class="gains">${a.gains.map(([id, g]) => { const p = player(id); return p ? `<span class="chip">${face(p)}+${g}</span>` : ''; }).join('')}</div>`;
      revealTimer = setTimeout(() => { $('.opts')?.classList.add('shown'); a.gains.length ? tune([523, 659, 784, 1047]) : tune([300, 250, 200]); }, 2600);
    }
  }
  if (s.phase === 'guess') {
    const waiting = s.players.filter(p => p.on && p.id !== a.artist);
    $('.opts').innerHTML = `<h2>What did ${esc(artist?.name ?? 'someone')} draw?</h2>` + a.options.map(o => `<div class="opt">${esc(o)}</div>`).join('') + `<div class="waiting">${waiting.map(p => `<span class="${p.done ? 'in' : ''}">${face(p)}</span>`).join('')}</div>`;
  }
}

function drawArt() {
  const c = $('.frame canvas');
  cancelAnimationFrame(replay);
  if (!c) return;
  if (state.phase !== 'present') return paint(c, art);
  const total = art.reduce((n, s) => n + s.p.length / 2, 0), t0 = performance.now(), ms = 4200;
  const tick = () => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    paint(c, art, k < 1 ? total * k : Infinity);
    if (k < 1) replay = requestAnimationFrame(tick);
  };
  tick();
}

function drawGallery() {
  const w = $('.wall');
  if (!w) return;
  w.innerHTML = gallery.map(g => `<figure><canvas width="360" height="360"></canvas><figcaption>${esc(g.title)}<br>by ${esc(g.name)}, ${g.right} of ${g.of} got it</figcaption></figure>`).join('');
  w.querySelectorAll('canvas').forEach((c, i) => paint(c, gallery[i].strokes));
}

let lastTick = -1;
setInterval(() => {
  const on = state && ['draw', 'guess'].includes(state.phase);
  $('#clock').hidden = !on;
  if (!on) return;
  const n = Math.max(0, Math.ceil((left - performance.now()) / 1000));
  $('#clock').textContent = n; $('#clock').classList.toggle('low', n <= 10);
  if (n !== lastTick && n <= 5 && n > 0) tune([880], .05);
  lastTick = n;
}, 200);

// ---- Etchy's voice ---- Apple's "Jester", spoken live, wherever this device has it. Everywhere else,
// recorded clips. Captions always show.

const synth = window.speechSynthesis;
let jesterBroken = false;
const jester = () => jesterBroken ? null : (synth?.getVoices() ?? []).find(v => /^Jester\b/i.test(v.name) || /\.Hysterical$/i.test(v.voiceURI)); // Hysterical: its old name
jester(); // some browsers only load their voices once asked
/** Resolves true once Jester has said it, or false if he never made a sound. */
function perform(voice, text, me) {
  return new Promise(resolve => {
    let started = false, timer;
    const done = ok => { clearTimeout(timer); resolve(ok); };
    const u = me.utterance = new SpeechSynthesisUtterance(text); // held so it isn't garbage collected mid-sentence
    u.voice = voice; u.lang = voice.lang; u.rate = 1.05; u.pitch = .85;
    u.onstart = () => { started = true; clearTimeout(timer); timer = setTimeout(() => done(true), 5000 + text.length * 200); }; // some browsers forget to say they finished
    u.onend = () => done(true);
    u.onerror = () => done(started);
    me.stop = () => { synth.cancel(); done(true); };
    timer = setTimeout(() => { synth.cancel(); done(false); }, 4000);
    synth.speak(u);
  });
}

let audio, muted = store.get('muted', localStorage) ?? false, current = null, queued = null;
const clips = new Map(); // clip id -> promise of decoded audio, or null if it can't be had
function clip(id) {
  if (!clips.has(id)) {
    const p = fetch(`/voice/${id}.mp3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => audio.decodeAudioData(b))
      .catch(() => { clips.delete(id); return null; });
    clips.set(id, p);
  }
  return clips.get(id);
}
const pause = ms => new Promise(r => setTimeout(r, ms));

function hush() { current?.stop?.(); current = null; document.body.classList.remove('talking'); music(); }
async function speak(m) {
  if (!opened) { $('#caption').textContent = m.parts[0].text; queued = m; return; } // browsers stay silent until someone clicks
  hush();
  const me = current = {};
  music();
  if (audio && !muted && !jester()) for (const p of m.parts) p.clips.forEach(clip); // fetch ahead
  for (const part of m.parts) {
    $('#caption').textContent = part.text;
    document.body.classList.add('talking');
    const voice = !muted && jester();
    if (voice) {
      const ok = await perform(voice, part.text, me);
      if (current !== me) return;
      if (ok) continue;
      jesterBroken = true; // use the recordings from here on
    }
    let heard = 0;
    for (const id of part.clips) {
      if (!audio || muted) break;
      const buffer = await Promise.race([clip(id), pause(4000)]); // slow network: carry on with captions
      if (current !== me) return;
      if (buffer && !muted) { heard++; await play(buffer, me); }
      if (current !== me) return;
    }
    if (heard < part.clips.length) await Promise.race([pause(900 + part.text.length * 55), new Promise(r => { me.stop = r; })]);
    else await pause(150);
    if (current !== me) return;
  }
  hush();
  net.send({ t: 'said', id: m.id });
}
/** Resolves when the clip ends, or when me.stop() is called. */
function play(buffer, me) {
  return new Promise(done => {
    const s = audio.createBufferSource();
    s.buffer = buffer;
    s.connect(audio.destination);
    const late = setTimeout(done, buffer.duration * 1000 + 1500); // in case the device's audio is stuck
    s.onended = () => { clearTimeout(late); done(); };
    me.stop = () => { try { s.stop(); } catch { /* not started */ } clearTimeout(late); done(); };
    s.start();
  });
}

const label = () => { $('#mute').textContent = muted ? 'Unmute' : 'Mute'; };
$('#mute').onclick = () => { muted = !muted; store.set('muted', muted, localStorage); label(); music(); if (muted) current?.stop?.(); };
label();
$('#skip').onclick = () => { hush(); net.send({ t: 'skip' }); };
$('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});

// ---- lobby music ---- loops in the lobby, dips under Etchy, fades out when the game starts

const LOOP = 1344000 / 44100; // seconds, from tools/music.py
let tuneGain, tuneLoading;
function music() {
  const want = !audio || muted || state?.phase !== 'lobby' ? 0 : current ? .12 : .4;
  if (want && !tuneLoading) {
    tuneLoading = fetch('/lobby.mp3').then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b)).then(buffer => {
      tuneGain = audio.createGain();
      tuneGain.gain.value = 0;
      tuneGain.connect(audio.destination);
      const s = audio.createBufferSource();
      s.buffer = buffer; s.loop = true; s.loopStart = .5; s.loopEnd = .5 + LOOP;
      s.connect(tuneGain); s.start();
      music();
    }).catch(() => { tuneLoading = null; });
  }
  tuneGain?.gain.setTargetAtTime(want, audio.currentTime, muted ? .02 : .35);
}

// ---- sound effects ----

function tune(notes, len = .12) {
  if (!audio || muted) return;
  notes.forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * len;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + len * 1.8);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len * 2);
  });
}
function sounds(a, b) {
  if (!a) return;
  if (b.phase === 'lobby' && b.players.length > a.players.length) tune([440, 660]);
  else if (b.phase === a.phase && b.players.filter(p => p.done).length > a.players.filter(p => p.done).length) tune([700], .07);
  else if (b.phase === 'final' && a.phase !== 'final') tune([523, 523, 523, 698, 880, 1047], .16);
}

$('#enter').onclick = () => {
  opened = true;
  $('#curtain').remove();
  try { audio = new AudioContext(); } catch { /* no sound on this device */ }
  if (queued) speak(queued);
};
