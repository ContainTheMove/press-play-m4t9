const $ = (id) => document.getElementById(id);
const [cover, loop, intro, film] = ['cover', 'loop', 'intro', 'film'].map($);
const portrait = window.matchMedia('(orientation: portrait)');
const step = (name) => { document.body.dataset.step = name; };
const at = () => document.body.dataset.step;

const introSrc = () => `media/intro_${portrait.matches ? 'p' : 'l'}.mp4?v=1`;
intro.src = introSrc();
portrait.addEventListener('change', () => {
  if (at() === 'cover') intro.src = introSrc();
  if (at() === 'turn' && !portrait.matches) startFilm();
});
// Some iPhones report the new shape late, so keep looking while the "turn" screen is up.
setInterval(() => { if (at() === 'turn' && window.innerWidth > window.innerHeight) startFilm(); }, 250);

function startFilm() {
  if (at() === 'film') return;
  step('film');
  film.muted = false;
  film.currentTime = 0;
  film.play().catch(() => step('blocked'));
}

function afterIntro() {
  if (at() !== 'intro') return;
  if (window.innerHeight > window.innerWidth) step('turn'); else startFilm();
}

function begin() {
  if (at() !== 'cover') return;
  step('intro');
  // Start and stop the film inside the tap, so the phone lets it play with sound later.
  film.muted = true;
  film.play().then(() => { if (at() !== 'film') { film.pause(); film.currentTime = 0; } }).catch(() => {});
  intro.play().then(() => loop.pause()).catch(afterIntro);
}

cover.addEventListener('click', begin);
cover.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') begin(); });
document.addEventListener('touchstart', () => { if (at() === 'cover' && loop.paused) loop.play().catch(() => {}); }, { passive: true });
intro.addEventListener('ended', afterIntro);
intro.addEventListener('error', afterIntro);
film.addEventListener('ended', () => step('end'));
$('upright').addEventListener('click', startFilm);
$('play').addEventListener('click', startFilm);
$('again').addEventListener('click', startFilm);
film.addEventListener('click', () => { if (at() === 'film') { if (film.paused) film.play(); else film.pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { film.pause(); intro.pause(); } else if (at() === 'intro') intro.play().catch(afterIntro); else if (at() === 'film') film.play().catch(() => step('blocked')); });
