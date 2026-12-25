import { openLink } from '../link.js?v=13';

const $ = (id) => document.getElementById(id);
let tv = null;         // the last thing the TV told us
let heard = 0;
let brokers = 0;

const send = openLink('remote', (m) => { tv = m; heard = Date.now(); draw(); }, (n) => { brokers = n; draw(); });
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const on = () => Date.now() - heard < 6000;

function draw() {
  const live = on();
  document.body.classList.toggle('on', live);
  $('status').textContent = live
    ? (tv.armed ? 'Connected to the TV' : 'Connected. Press F on the laptop first, or click it to start the film.')
    : brokers ? 'Waiting for the TV page to open...' : 'Connecting...';
  $('main').disabled = !live || !tv.armed;
  if (!live) return;
  const playing = tv.s === 'film' && !tv.paused;
  $('main').classList.toggle('pause', playing);
  $('main').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  $('now').textContent = tv.s === 'film' ? `${playing ? 'Playing' : 'Paused'} ${clock(tv.t)} of ${clock(tv.d)}`
    : tv.s === 'end' ? 'Finished'
      : tv.loaded === 1 ? 'Ready on the title screen' : `Loading the film: ${Math.round(tv.loaded * 100)}%`;
  $('fill').style.width = tv.s === 'film' && tv.d ? `${(100 * tv.t) / tv.d}%` : tv.s === 'end' ? '100%' : '0';
  $('vol').textContent = `${tv.vol}%`;
}
setInterval(draw, 1000);

$('main').addEventListener('click', () => send({ c: tv.s === 'film' && !tv.paused ? 'pause' : 'play' }));
document.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => send({ c: b.dataset.c })));
document.querySelectorAll('[data-vol]').forEach((b) => b.addEventListener('click', () => {
  tv.vol = Math.min(100, Math.max(0, tv.vol + Number(b.dataset.vol)));
  send({ c: 'vol', v: tv.vol });
  draw();
}));
// Restart and Title screen need a second tap, so a stray thumb can't spoil it.
document.querySelectorAll('[data-sure]').forEach((b) => {
  const text = b.textContent;
  let off;
  const reset = () => { clearTimeout(off); b.classList.remove('sure'); b.textContent = text; };
  b.addEventListener('click', () => {
    if (b.classList.contains('sure')) { send({ c: b.dataset.sure }); reset(); return; }
    b.classList.add('sure');
    b.textContent = 'Tap again';
    off = setTimeout(reset, 2500);
  });
});
navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); });
