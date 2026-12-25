import { $, esc, INKS, face, paint, connect, store } from './shared.js';

let state = null, strokes = [], history = [], live = null, ink = 1, width = 1;
let roundDrawn = null, left = 0, restored = null, dirty = false, sentAt = 0;
let session = store.get('player'); // {code, name, token}
const pad = $('#pad'), info = $('#info');

$('#code').value = new URLSearchParams(location.search).get('code')?.slice(0, 4).toUpperCase() ?? '';
$('#name').value = store.get('name', localStorage) ?? '';
if (session && $('#code').value && $('#code').value !== session.code) session = null; // scanned a new room
if ($('#code').value) $('#name').focus();

const net = connect({
  room: () => session?.code ?? null, // phones connect once they have a code
  hello: () => session && { t: 'join', ...session },
  status: ok => { $('#offline').hidden = ok || !session; if (ok && session) dirty = true; },
  message: m => {
    if (m.t === 'joined') {
      session = { ...session, code: m.code, token: m.token };
      store.set('player', session);
      $('#error').textContent = '';
      restored = m.sketch;
    } else if (m.t === 'state') { state = m; left = performance.now() + m.left; render(); }
    else if (m.t === 'error') { forget(m.text); }
    else if (m.t === 'kicked') { net.stop(); ended('You were removed from the room'); }
    else if (m.t === 'closed') { net.stop(); ended('This room closed'); }
    else if (m.t === 'replaced') { net.stop(); ended('You joined from another screen'); }
  }
});

function forget(text) {
  session = null; state = null;
  store.set('player', null);
  $('#error').textContent = text;
  show('join'); $('#who').textContent = ''; $('#clock').hidden = true;
}
function ended(text) {
  state = null; store.set('player', null);
  info.innerHTML = `<h1>${esc(text)}</h1><button class="big" id="back">Back to join</button>`;
  $('#back').onclick = () => location.assign('/');
  show('info');
}
const show = id => { for (const v of ['join', 'draw', 'info']) $('#' + v).hidden = v !== id; };

$('#join').onsubmit = e => {
  e.preventDefault();
  const code = $('#code').value.trim().toUpperCase(), name = $('#name').value.trim();
  if (code.length !== 4) return $('#error').textContent = 'The room code is 4 letters.';
  if (!name) return $('#error').textContent = 'Type a name first.';
  $('#error').textContent = '';
  store.set('name', name, localStorage);
  session = { code, name };
  $('#error').textContent = 'Connecting…';
  net.reopen(); // each room has its own connection
};

// ---- screens ----

function render() {
  const s = state, me = s.players.find(p => p.id === s.me.id);
  if (!me) return;
  $('#who').innerHTML = face(me) + `<span>${esc(me.name)}${s.phase === 'lobby' ? '' : ' · ' + (me.score - (s.phase === 'reveal' ? s.art.gains.find(g => g[0] === me.id)?.[1] ?? 0 : 0))}</span>`;
  if (s.phase === 'draw' && s.me.prompt && !s.me.done) return openPad(s);
  if (s.phase === 'collect' && s.me.prompt && !s.me.done) { finishStroke(); sendSketch(); }

  const artist = s.art && s.players.find(p => p.id === s.art.artist), mine = artist?.id === me.id;
  const say = (h, p = '') => `<h1>${h}</h1><p>${p}</p>`;
  let html;
  switch (s.phase) {
    case 'lobby': {
      const on = s.players.filter(p => p.on).length;
      html = face(me) + (s.me.vip
        ? say("You're in charge", on < s.minPlayers ? 'You need at least one more player.' : 'Start when everybody is in.') + `<button class="big" id="go" ${on < s.minPlayers ? 'disabled' : ''}>Everybody's in</button>`
        : say("You're in", 'Watch the TV. The game starts soon.'));
      break;
    }
    case 'intro': html = face(me) + say('Eyes on the TV', 'Etchy has something to say.'); break;
    case 'draw': case 'collect': html = face(me) + (s.me.prompt ? say('Masterpiece submitted', 'Waiting for the slower artists.') : say('You made it', "You'll draw next round. You can guess in this one.")); break;
    case 'present': html = face(artist) + (mine ? say('This one is yours', 'Act natural.') : say(`A piece by ${esc(artist.name)}`, 'Study it on the TV.')); break;
    case 'guess':
      html = mine ? face(me) + say('Say nothing', 'They are guessing what you drew.')
        : `<h1>What is it?</h1>` + s.art.options.map((o, i) => `<button class="pick ${s.me.pick === i ? 'mine' : ''}" data-i="${i}" ${s.me.pick === null ? '' : 'disabled'}>${esc(o)}</button>`).join('') + `<p>${s.me.pick === null ? '' : 'Locked in.'}</p>`;
      break;
    case 'reveal': {
      const gain = s.art.gains.find(g => g[0] === me.id)?.[1] ?? 0, answer = `It was “${esc(s.art.options[s.art.answer])}”.`;
      const right = s.me.pick === s.art.answer;
      html = `<div class="late">` + (mine ? say(gain ? `+${gain}` : 'Nobody got it', gain ? 'People recognized it!' : 'Too avant-garde.')
        : say(right ? `+${gain}` : s.me.pick === null ? 'No guess' : 'Nope', answer)) + `</div>`;
      break;
    }
    case 'scores': case 'final': {
      const rank = s.players.filter(p => p.score > me.score).length + 1;
      html = face(me) + say(s.phase === 'final' && rank === 1 ? 'You won!' : `You're ${['1st', '2nd', '3rd'][rank - 1] ?? rank + 'th'}`, `${me.score} points`)
        + (s.phase === 'final' && s.me.vip ? '<button class="big" id="go">Play again</button>' : '');
    }
  }
  if (info.dataset.html !== html) { info.innerHTML = info.dataset.html = html; } // don't restart animations
  show('info');
}
info.onclick = e => {
  const b = e.target.closest('button');
  if (!b || !state) return;
  if (b.id === 'go') net.send({ t: state.phase === 'final' ? 'again' : 'start' });
  if (b.dataset.i) { net.send({ t: 'pick', i: +b.dataset.i }); navigator.vibrate?.(30); }
};

setInterval(() => {
  const on = state && ['draw', 'guess'].includes(state.phase);
  $('#clock').hidden = !on;
  if (on) { const n = Math.max(0, Math.ceil((left - performance.now()) / 1000)); $('#clock').textContent = n; $('#clock').classList.toggle('low', n <= 10); }
  if (dirty && performance.now() - sentAt > 700) sendSketch();
}, 200);

// ---- drawing ----

function openPad(s) {
  const key = s.code + s.round + s.me.prompt;
  if (roundDrawn !== key) {
    roundDrawn = key;
    strokes = restored?.length ? restored : []; history = []; live = null; ink = 1; width = 1; dirty = false;
    $('#prompt').textContent = `Draw: ${s.me.prompt}`;
    tools(); repaint();
  }
  restored = null;
  show('draw');
}
const repaint = () => paint(pad, live ? [...strokes, live] : strokes);
function sendSketch(done = false) {
  if (!state?.me.prompt) { dirty = false; return; }
  if (net.send({ t: 'sketch', strokes: live ? [...strokes, live] : strokes, done })) { dirty = false; sentAt = performance.now(); }
}
const at = e => {
  const r = pad.getBoundingClientRect(), b = pad.clientLeft;
  return [(e.clientX - r.left - b) / pad.clientWidth, (e.clientY - r.top - b) / pad.clientHeight].map(v => Math.round(Math.max(0, Math.min(1, v)) * 1000));
};
let pointer = null;
pad.onpointerdown = e => {
  if (pointer !== null || strokes.length >= 599) return;
  e.preventDefault();
  pointer = e.pointerId;
  try { pad.setPointerCapture(pointer); } catch { /* pointer already gone */ }
  live = { c: ink, w: width, p: at(e) };
  repaint();
};
pad.onpointermove = e => {
  if (e.pointerId !== pointer || !live) return;
  for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const [x, y] = at(c), p = live.p;
    if (Math.hypot(x - p.at(-2), y - p.at(-1)) >= 5) p.push(x, y);
  }
  requestAnimationFrame(repaint);
};
function finishStroke() {
  pointer = null;
  if (!live) return;
  history.push(strokes);
  strokes = [...strokes, live];
  live = null; dirty = true;
  repaint(); tools();
}
pad.onpointerup = pad.onpointercancel = e => { if (e.pointerId === pointer) finishStroke(); };

$('#inks').innerHTML = INKS.map((c, i) => `<button data-c="${i}" style="${i ? 'background:' + c : ''}" aria-label="${['Eraser', 'Black', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink', 'Brown'][i]}"></button>`).join('');
$('#inks').onclick = e => { const c = e.target.dataset.c; if (c) { ink = +c; tools(); } };
$('#tools').onclick = e => { const b = e.target.closest('[data-w]'); if (b) { width = +b.dataset.w; tools(); } };
function tools() {
  document.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === ink));
  document.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.w === width));
  $('#undo').disabled = !history.length; $('#clear').disabled = $('#done').disabled = !strokes.length;
}
const change = next => { strokes = next; dirty = true; repaint(); tools(); };
$('#undo').onclick = () => { if (history.length) change(history.pop()); };
$('#clear').onclick = () => { history.push(strokes); change([]); }; // Undo brings it back
$('#done').onclick = () => { finishStroke(); sendSketch(true); };
