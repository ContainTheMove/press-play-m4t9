import { openLink } from './link.js?v=15';

const $ = (id) => document.getElementById(id);
const [title, loop, film, prompt, load] = ['title', 'loop', 'film', 'prompt', 'load'].map($);
const query = new URLSearchParams(location.search);
const portrait = window.matchMedia('(orientation: portrait)');
const V = '?v=15';

// A laptop on the telly, or a phone in the hand. ?tv=1 and ?tv=0 override the guess.
const tv = query.has('tv') ? query.get('tv') !== '0' : window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 900;
document.body.dataset.mode = tv ? 'tv' : 'phone';

const at = () => document.body.dataset.step;
const step = (name) => { document.body.dataset.step = name; report(); };
let armed = false;      // someone has clicked, so sound and full screen are allowed
let unlocked = false;
let refused = false;    // the browser wants one key press or click before it will play sound
let startedAt = 0;      // so the second half of a double click doesn't pause the film
let loaded = 0;         // how much of the film is on this computer, 0 to 1
let send = null;

/* ---------- title screen ---------- */

function titleVideo() {
  const src = `media/title_${!tv && portrait.matches ? 'p' : 'l'}.mp4${V}`;
  if (loop.getAttribute('src') !== src) { loop.src = src; loop.play().catch(() => {}); }
}
function words() {
  prompt.textContent = !tv ? 'Tap to press play' : '\u25B6 Click to play';
}
titleVideo();
words();
document.addEventListener('touchstart', () => { if (loop.paused && at() === 'title') loop.play().catch(() => {}); }, { passive: true });

/* ---------- hold music: straight away if the browser allows it, otherwise from the first press of F ---------- */

let audio, tune, level;
const tuneData = tv ? fetch(`media/idle.m4a${V}`).then((r) => r.arrayBuffer()).catch(() => null) : null;
async function idleOn() {
  if (!tv || tune) return;
  audio ||= new AudioContext();
  const awake = audio.resume();
  audio.buffer ||= await tuneData.then((d) => d && audio.decodeAudioData(d)).catch(() => null);
  await Promise.race([awake, new Promise((r) => setTimeout(r, 400))]);     // never settles while sound is blocked
  if (!audio.buffer || audio.state !== 'running' || tune || at() !== 'title') { hint(); return; }
  tune = audio.createBufferSource();
  tune.buffer = audio.buffer;
  Object.assign(tune, { loop: true, loopStart: 0.5, loopEnd: 20.5 });
  level = audio.createGain();
  level.gain.setValueAtTime(0, audio.currentTime);
  level.gain.linearRampToValueAtTime(0.8 * film.volume, audio.currentTime + 1.5);
  tune.connect(level).connect(audio.destination);
  tune.start(0, 0.5);
  hint();
}
function hint() {               // for whoever is setting up; gone once F or a click has been pressed
  if (loaded === 1 && tv) load.textContent = armed ? '' : tune ? 'Ready. Press F for full screen' : 'Ready. Press F for full screen and hold music';
}
function idleOff() {            // like a tape being stopped by hand
  if (!tune) return;
  const t = audio.currentTime;
  tune.playbackRate.setValueAtTime(1, t);
  tune.playbackRate.linearRampToValueAtTime(0.05, t + 0.35);
  level.gain.cancelScheduledValues(t);
  level.gain.setValueAtTime(level.gain.value, t);
  level.gain.linearRampToValueAtTime(0, t + 0.38);
  tune.stop(t + 0.4);
  tune = null;
}

/* ---------- the film: on a laptop, fetch all of it before it's needed ---------- */

const filmSrc = `media/${tv ? 'tv' : 'film'}.mp4${V}`;
film.src = filmSrc;
if (tv) { preload(); idleOn(); }
async function preload() {
  try {
    const r = await fetch(filmSrc);
    const total = +r.headers.get('content-length');
    const parts = [];
    let got = 0;
    for (const reader = r.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      loaded = total ? Math.min(0.99, got / total) : 0;
      load.textContent = `Loading the film: ${Math.round(loaded * 100)}%`;
    }
    const url = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
    if (at() === 'title') film.src = url;
    else film.addEventListener('ended', () => { film.src = url; }, { once: true });
    loaded = 1;
    hint();
  } catch {
    load.textContent = 'Still streaming: check the wifi, then refresh';
  }
  report();
}

/* ---------- playing it ---------- */

function arm() {                // needs a real click or key: browsers allow sound and full screen only then
  armed = true;
  hint();
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  navigator.wakeLock?.request('screen').catch(() => {});
  report();
}

// Safari only lets a film start by itself (from the phone) if that same film was once started by a key or click.
function unlock() {
  if (at() !== 'title' || unlocked) return;
  unlocked = true;
  film.muted = true;
  film.play().then(() => { if (at() === 'title' && film.muted) { film.pause(); film.currentTime = 0; } }).catch(() => { unlocked = false; });
}

async function startFilm() {
  startedAt = Date.now();
  film.muted = false;
  film.currentTime = 0;
  idleOff();
  try {
    await film.play();
    refused = false;
    step('film');
    loop.pause();
  } catch {
    if (tv) { startedAt = 0; refused = true; toTitle(); return; }     // back to the title, never a frozen picture
    step('blocked');
  }
}

function toTitle() {
  film.pause();
  film.currentTime = 0;
  loop.play().catch(() => {});
  step('title');
  words();
  idleOn();
}

function press() {              // the title screen has been clicked or tapped
  if (at() !== 'title' || Date.now() - startedAt < 900) return;
  if (tv) {
    // One click does it all. The film goes first, because asking for full screen uses the click up.
    startFilm();
    if (!armed) arm();
    return;
  }
  armed = true;
  if (window.innerHeight <= window.innerWidth) { startFilm(); return; }
  // Start and stop the film inside the tap, so the phone lets it play with sound later.
  film.muted = true;
  film.play().then(() => { if (at() !== 'film') { film.pause(); film.currentTime = 0; } }).catch(() => {});
  step('turn');
}

const toggle = () => { if (film.paused) film.play().catch(() => step('blocked')); else film.pause(); };

title.addEventListener('click', press);
film.addEventListener('click', () => { if (at() === 'film' && Date.now() - startedAt > 900) toggle(); });
film.addEventListener('ended', () => step('end'));
['play', 'pause', 'seeked', 'volumechange'].forEach((e) => film.addEventListener(e, () => report()));
['upright', 'play', 'again'].forEach((id) => $(id).addEventListener('click', startFilm));

portrait.addEventListener('change', () => { titleVideo(); if (at() === 'turn' && !portrait.matches) startFilm(); });
// Some iPhones report the new shape late, so keep looking while the "turn" screen is up.
setInterval(() => { if (at() === 'turn' && window.innerWidth > window.innerHeight) startFilm(); }, 250);

document.addEventListener('keydown', (e) => {
  if (tv && e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey) unlock();
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter' || k === 'k') {
    e.preventDefault();
    if (at() === 'title') press(); else if (at() === 'film') toggle(); else if (at() !== 'turn') startFilm();
  } else if (k === 'r' && at() !== 'title') startFilm();
  else if (k === 't') toTitle();
  else if (k === 'f' && tv && !armed) { unlock(); arm(); idleOn(); }      // full screen with the title still up, ready for the phone
  else if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
  else if (k === 'arrowleft' && at() === 'film') film.currentTime -= 10;
  else if (k === 'arrowright' && at() === 'film') film.currentTime += 10;
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && tv && armed) navigator.wakeLock?.request('screen').catch(() => {});
  if (tv) return;
  if (document.hidden) film.pause(); else if (at() === 'film') film.play().catch(() => step('blocked'));
});

if (tv) {                       // hide the pointer when it is still
  let still;
  const move = () => { document.body.classList.remove('still'); clearTimeout(still); still = setTimeout(() => document.body.classList.add('still'), 1800); };
  document.addEventListener('mousemove', move);
  move();
}

/* ---------- the phone remote ---------- */

const me = Math.random().toString(36).slice(2, 8);     // so the phone can tell two open pages apart
// Any key press or click on the page is enough for the browser, not only F.
function ready() { return armed || !!navigator.userActivation?.hasBeenActive || audio?.state === 'running'; }
function report() {
  send?.({ me, refused, s: at(), armed: ready(), paused: film.paused, t: Math.round(film.currentTime), d: Math.round(film.duration) || 0, vol: Math.round(film.volume * 100), loaded });
}
const orders = {
  play() { if (at() === 'film') film.play().catch(() => {}); else startFilm(); },
  pause() { if (at() === 'film') film.pause(); },
  restart: startFilm,
  title: toTitle,
  back() { if (at() === 'film') film.currentTime = Math.max(0, film.currentTime - 10); },
  forward() { if (at() === 'film') film.currentTime += 10; },
  vol(v) {
    film.volume = Math.min(1, Math.max(0, v / 100));
    if (tune) level.gain.setTargetAtTime(0.8 * film.volume, audio.currentTime, 0.05);
  },
};
if (tv && window.mqtt) {
  send = openLink('tv', (m) => {
    if (m.to && m.to !== me) return;
    if (Object.hasOwn(orders, m.c)) orders[m.c](m.v);
    report();
  }, () => report());
  setInterval(() => report(), 1500);
}
