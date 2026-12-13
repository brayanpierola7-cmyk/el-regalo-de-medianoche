// Cambia a false para activar el desbloqueo navideño.
const DEV_MODE = false;
// GitHub Pages: el texto solo existe en el sitio cuando se publica manualmente.
const STATIC_UNLOCK_AT = Date.parse('2026-12-25T00:00:00-04:00');
const STATIC_LETTER_FILE = './secret-letter.json';
const RECIPIENT_NAME = 'Diana';
const CONSTELLATION_ENABLED = true;
const CONSTELLATION_TEXT = 'DIANA';
const CONSTELLATION_MESSAGE = 'Esta noche las estrellas tienen tu nombre';
const CONSTELLATION_DURATION = 12000;
const LETTER = {
  salutation: 'Querida {nombre},',
  fallbackSalutation: 'Querida amiga,',
  title: 'Feliz Navidad',
  paragraphs: [
    'Quería regalarte algo diferente esta Navidad: unas palabras que puedas guardar y volver a leer cuando quieras.',
    'Espero que esta noche esté llena de tranquilidad, alegría y momentos bonitos. Gracias por tu amistad y por todos los recuerdos que hemos compartido.',
    'Que el próximo año te traiga nuevas oportunidades, muchas sonrisas y sueños cumplidos.'
  ],
  closing: 'Con cariño,',
  signature: 'Brayan',
  date: 'Navidad de 2026',
  message: 'Feliz Navidad'
};

const byId = id => document.getElementById(id);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = matchMedia('(pointer: fine)');
const experience = byId('experience');
const intro = byId('intro-scene');
const frostScene = byId('frost-scene');
const welcome = byId('welcome');
const celestial = byId('celestial');
const starMap = byId('constellation-map');
const wishStar = byId('wish-star');
const starWish = byId('star-wish');
const skipConstellation = byId('skip-constellation');
const finale = byId('finale');
const volumeLevel = byId('volume-level');
const giftScene = byId('gift-scene');
const reveal = byId('reveal');
const letter = byId('letter');
const skipWriting = byId('skip-writing');
const treeControls = byId('tree-interaction');
const openButton = byId('open');
const gift = byId('gift');
const envelope = byId('envelope');
const timer = byId('countdown');
const secretScene = byId('secret-scene');
const secretReading = byId('secret-reading');
const secretEnvelope = byId('secret-envelope');
const sound = byId('sound');
const timeDigits = ['days', 'hours', 'minutes', 'seconds'].map(byId);
let countdown;
const sceneJobs = new Set();
const pauseMotion = byId('pause-motion');
let manuallyPaused = false;
let wishTimer;
let introPoints = [];

const recipient = RECIPIENT_NAME.trim();
const dedication = byId('letter-dedication');
dedication.textContent = recipient ? `Para ${recipient}, en una noche especial` : '';
dedication.hidden = !recipient;
byId('wax-initial').textContent = Array.from(recipient)[0]?.toLocaleUpperCase('es') ?? '✦';
byId('celestial-title').textContent = `Constelación de ${CONSTELLATION_TEXT}`;
byId('constellation-message').textContent = CONSTELLATION_MESSAGE;
byId('envelope-name').textContent = recipient;
byId('envelope-name').hidden = !recipient;
byId('salutation').textContent = recipient
  ? LETTER.salutation.replaceAll('{nombre}', recipient)
  : LETTER.fallbackSalutation;
byId('letter-title').textContent = LETTER.title;
byId('letter-date').textContent = LETTER.date;
byId('letter-closing').textContent = LETTER.closing;
byId('signature').textContent = LETTER.signature;
byId('letter-message').textContent = LETTER.message;
byId('farewell-message').textContent = recipient ? `${LETTER.message}, ${recipient}` : LETTER.message;
const paragraphs = LETTER.paragraphs.map((text, index) => {
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  paragraph.style.setProperty('--line', Math.min(index + 2, 8));
  return paragraph;
});
byId('letter-body').append(...paragraphs);
const secretStatus = byId('secret-status');
const secretLock = byId('secret-lock');
const secretSkipWriting = byId('secret-skip-writing');
let secretState = 'loading';
let secretDeadline = 0;
let nextSecretCheck = 0;
let statusPending = false;
let letterPending = false;
let secretVisit = 0;
let postscriptObserver;
byId('secret-initial').textContent = byId('wax-initial').textContent;

function stopSecretClock() {
  clearInterval(countdown);
  countdown = undefined;
}

function showSecretState(state, celebrate = false) {
  secretState = state;
  secretScene.dataset.state = state;
  secretScene.classList.toggle('midnight-arrived', celebrate);
  secretEnvelope.disabled = state !== 'unlocked' || letterPending;
  secretLock.toggleAttribute('hidden', state === 'unlocked');
  timer.hidden = state !== 'locked' && !celebrate;
  secretStatus.textContent = {
    loading: 'Preparando el segundo sobre…',
    locked: DEV_MODE ? 'Simulación detenida · 25 de diciembre de 2026 · Bolivia' : '25 de diciembre de 2026 · 00:00 · hora de Bolivia',
    unlocked: 'Ha llegado el momento',
    unavailable: 'El segundo sobre estará disponible cuando se publique la carta.'
  }[state];

  if (celebrate) {
    playCue('midnight');
    if (!motion.matches) afterScene(850, () => { if (secretState === 'unlocked') timer.hidden = true; });
    else timer.hidden = true;
  }
}

function drawSecretClock(ms) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .forEach((value, index) => { timeDigits[index].textContent = String(value).padStart(2, '0'); });
}

async function requestSecretJSON(route, headers) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(route, {
      cache: 'no-store', referrerPolicy: 'no-referrer', headers, signal: controller.signal
    });
    if (!response.ok) throw new Error(String(response.status));
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function refreshSecretClock() {
  if (DEV_MODE || secretScene.hidden || document.hidden || statusPending || letterPending
      || secretScene.dataset.state === 'opening') return;
  statusPending = true;
  const visit = secretVisit;
  try {
    const remainingMs = Math.max(0, STATIC_UNLOCK_AT - Date.now());
    if (remainingMs === 0) {
      // La cuenta regresiva es visual; la protección previa depende de no publicar el archivo.
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6500);
      let response;
      try {
        response = await fetch(STATIC_LETTER_FILE, { method: 'HEAD', cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal });
      } finally { clearTimeout(timeout); }
      if (secretScene.hidden || visit !== secretVisit) return;
      if (!response.ok) throw new Error(String(response.status));
      const celebrate = secretState === 'locked' || secretState === 'unavailable';
      drawSecretClock(0);
      showSecretState('unlocked', celebrate);
      stopSecretClock();
    } else {
      if (secretScene.hidden || visit !== secretVisit) return;
      secretDeadline = performance.now() + remainingMs;
      nextSecretCheck = performance.now() + 30000;
      showSecretState('locked');
      drawSecretClock(remainingMs);
    }
  } catch {
    if (!secretScene.hidden && visit === secretVisit) {
      nextSecretCheck = performance.now() + 10000;
      showSecretState('unavailable');
    }
  } finally {
    if (visit === secretVisit) statusPending = false;
  }
}

function tickSecretClock() {
  if (secretScene.hidden || document.hidden) return;
  const now = performance.now();
  if (secretState === 'locked') drawSecretClock(secretDeadline - now);
  if (secretState !== 'unlocked' && (now >= nextSecretCheck || (secretState === 'locked' && now >= secretDeadline))) {
    refreshSecretClock();
  }
}

function enterSecret(focus = secretScene) {
  showScene('secret', focus);
  if (DEV_MODE) {
    showSecretState(secretState === 'unlocked' ? 'unlocked' : 'locked');
    if (secretState === 'locked') drawSecretClock(12_000);
    return;
  }
  showSecretState('loading');
  refreshSecretClock();
  countdown ??= setInterval(tickSecretClock, 250);
}

function startSecretReading() {
  postscriptObserver?.disconnect();
  secretReading.classList.remove('postscript-lit');
  secretReading.classList.add('read-without-motion');
  void secretReading.offsetHeight;
  secretReading.classList.toggle('read-without-motion', motion.matches);
  secretSkipWriting.hidden = motion.matches;
  showScene('secret-reading', secretReading);
  secretReading.scrollIntoView({ block: 'start', behavior: 'instant' });
  const postscript = secretReading.querySelector('.secret-postscript');
  if (!postscript || !('IntersectionObserver' in window)) return;
  postscriptObserver = new IntersectionObserver(entries => {
    if (secretReading.hidden || !entries.some(entry => entry.isIntersecting)) return;
    postscriptObserver.disconnect();
    secretReading.classList.add('postscript-lit');
  }, { threshold: .35 });
  postscriptObserver.observe(postscript);
}

byId('discover-secret').addEventListener('click', () => enterSecret());
byId('back-first-letter').addEventListener('click', () => {
  showScene('letter', byId('discover-secret'));
  finishWriting();
  byId('discover-secret').scrollIntoView({ block: 'center', behavior: 'instant' });
});
byId('back-secret-envelope').addEventListener('click', () => enterSecret());
byId('secret-reread').addEventListener('click', startSecretReading);
secretSkipWriting.addEventListener('click', () => {
  secretReading.classList.add('read-without-motion');
  secretReading.focus({ preventScroll: true });
  secretSkipWriting.hidden = true;
});

secretEnvelope.addEventListener('click', async () => {
  if (secretState !== 'unlocked' || secretScene.hidden || letterPending) return;
  letterPending = true;
  secretEnvelope.disabled = true;
  const visit = secretVisit;
  try {
    if (Date.now() < STATIC_UNLOCK_AT) throw new Error('403');
    const result = await requestSecretJSON(STATIC_LETTER_FILE);
    if (visit !== secretVisit || secretScene.hidden) return;
    if (typeof result.title !== 'string' || !Array.isArray(result.paragraphs)
        || !result.paragraphs.every(paragraph => typeof paragraph === 'string')) throw new Error('letter');
    const display = () => {
      byId('secret-reading-title').textContent = result.title;
      byId('secret-body').replaceChildren(...result.paragraphs.map((text, index) => {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        paragraph.style.setProperty('--line', index);
        if (text.startsWith('P. D.:')) {
          paragraph.className = 'secret-postscript';
          const ornament = starMap.cloneNode(true);
          ornament.removeAttribute('id');
          ornament.classList.add('postscript-constellation');
          const section = document.createElement('div');
          section.className = 'postscript-section';
          section.append(ornament, paragraph);
          return section;
        }
        if (text.startsWith('Con mucho cariño,\n')) paragraph.className = 'secret-signature';
        return paragraph;
      }));
      startSecretReading();
    };
    secretScene.dataset.state = 'opening';
    playCue('seal');
    rustle(.23, .085);
    if (motion.matches) display();
    else afterScene(810, display);
  } catch (err) {
    if (visit !== secretVisit || secretScene.hidden) return;
    if (!DEV_MODE && err.message === '403') {
      letterPending = false;
      enterSecret();
    } else if (!DEV_MODE) {
      showSecretState('unavailable');
      nextSecretCheck = performance.now() + 5000;
      countdown ??= setInterval(tickSecretClock, 250);
    } else {
      secretStatus.textContent = 'Para leer la carta en pruebas, abre la página con el servidor local.';
    }
  } finally {
    if (visit === secretVisit) {
      letterPending = false;
      secretEnvelope.disabled = secretScene.dataset.state !== 'unlocked';
    }
  }
});

for (const event of ['focus', 'pageshow']) window.addEventListener(event, refreshSecretClock);
document.addEventListener('visibilitychange', refreshSecretClock);
function showScene(name, focusTarget) {
  for (const job of sceneJobs) clearTimeout(job.timer);
  sceneJobs.clear();
  secretScene.hidden = name !== 'secret';
  secretReading.hidden = name !== 'secret-reading';
  if (name !== 'secret') {
    secretVisit++;
    statusPending = letterPending = false;
    stopSecretClock();
  }
  if (name !== 'secret-reading') {
    postscriptObserver?.disconnect();
    secretReading.classList.remove('postscript-lit');
    byId('secret-reading-title').textContent = '';
    byId('secret-body').replaceChildren();
  }
  intro.hidden = name !== 'intro' && name !== 'intro-exit';
  frostScene.hidden = name !== 'frost';
  if (name !== 'frost') byId('frost-glass').width = byId('frost-glass').height = 1;
  if (name === 'intro') delete document.body.dataset.starlight;
  if (name !== 'intro') introPoints = [];
  if (name === 'welcome') byId('village-wish').textContent = '';
  if (name !== 'letter') finale.open = false;
  experience.dataset.scene = name;
  document.body.dataset.scene = name;
  welcome.hidden = name !== 'welcome' && name !== 'travelling';
  celestial.hidden = name !== 'celestial';
  if (name !== 'celestial') {
    clearTimeout(wishTimer);
    celestial.classList.remove('wish-active');
    starWish.textContent = '';
  }
  giftScene.hidden = name !== 'gift' && name !== 'opening';
  reveal.hidden = name !== 'reveal' && name !== 'unsealing';
  letter.hidden = name !== 'letter';
  envelope.disabled = name === 'unsealing';
  gift.disabled = name === 'opening';
  treeControls.setAttribute('aria-hidden', String(name !== 'welcome'));
  for (const ornament of treeControls.children) {
    ornament.setAttribute('tabindex', name === 'welcome' ? '0' : '-1');
    if (name === 'welcome') ornament.setAttribute('aria-pressed', 'false');
  }

  if (focusTarget) {
    focusTarget.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (name === 'letter') letter.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  if (name === 'letter') startWriting();
  if (name === 'intro') afterScene(motion.matches ? 900 : 4900, exitIntro);
}

function armJob(job) {
  job.started = performance.now();
  job.timer = setTimeout(() => {
    sceneJobs.delete(job);
    job.callback();
  }, job.remaining);
}

function afterScene(remaining, callback) {
  const job = { remaining, callback, timer: null };
  sceneJobs.add(job);
  if (!manuallyPaused && !document.hidden) armJob(job);
}

function syncSceneJobs() {
  const paused = manuallyPaused || document.hidden;
  for (const job of sceneJobs) {
    if (paused && job.timer !== null) {
      clearTimeout(job.timer);
      job.timer = null;
      job.remaining = Math.max(0, job.remaining - (performance.now() - job.started));
    } else if (!paused && job.timer === null) armJob(job);
  }
}

function showVillage() {
  showScene('welcome', openButton);
}

function exitIntro() {
  if (experience.dataset.scene !== 'intro') return;
  if (motion.matches) {
    showScene('welcome');
    return;
  }
  showScene('intro-exit');
  afterScene(520, () => showScene('welcome'));
}
byId('skip-intro').addEventListener('click', showVillage);

const frostGlass = byId('frost-glass');
const frostBrush = frostGlass.getContext('2d');
let frostPointer = null;
let frostPoint;
let clearPatches = new Set();

function renderFrost() {
  if (!frostBrush || frostScene.hidden) return;
  const bounds = frostGlass.getBoundingClientRect();
  const ratio = Math.min(1, 1100 / bounds.width, 650 / bounds.height);
  const w = frostGlass.width = Math.max(1, Math.round(bounds.width * ratio));
  const h = frostGlass.height = Math.max(1, Math.round(bounds.height * ratio));
  clearPatches = new Set();
  frostPointer = null;
  const veil = frostBrush.createRadialGradient(w * .53, h * .49, 0, w * .53, h * .49, Math.max(w, h) * .56);
  veil.addColorStop(0, '#b6d4e5bc');
  veil.addColorStop(.6, '#a7cedde2');
  veil.addColorStop(1, '#eff9ffee');
  frostBrush.fillStyle = veil;
  frostBrush.fillRect(0, 0, w, h);
  frostBrush.lineWidth = .7;
  for (let i = 0; i < 170; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const length = 5 + Math.random() * Math.min(w, h) * .12;
    const angle = Math.random() * Math.PI;
    frostBrush.strokeStyle = i % 3 ? '#e8f8ffc1' : '#6f9cb155';
    frostBrush.beginPath();
    for (let j = 0; j < 6; j++) {
      const a = angle + j * Math.PI / 3;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      frostBrush.moveTo(x, y);
      frostBrush.lineTo(x + dx * length, y + dy * length);
      for (const t of [.46, .72]) {
        const bx = x + dx * length * t;
        const by = y + dy * length * t;
        frostBrush.moveTo(bx + Math.cos(a - .73) * length * .24, by + Math.sin(a - .73) * length * .24);
        frostBrush.lineTo(bx, by);
        frostBrush.lineTo(bx + Math.cos(a + .73) * length * .24, by + Math.sin(a + .73) * length * .24);
      }
    }
    frostBrush.stroke();
  }
}

function wipeFrost(event) {
  const bounds = frostGlass.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * frostGlass.width / bounds.width;
  const y = (event.clientY - bounds.top) * frostGlass.height / bounds.height;
  const radius = Math.max(19, frostGlass.width * .068);
  clearPatches.add(`${Math.floor(x / radius)},${Math.floor(y / radius)}`);
  const distance = frostPoint ? Math.hypot(x - frostPoint.x, y - frostPoint.y) : 0;
  const stops = Math.ceil(distance / (radius * .35));
  frostBrush.globalCompositeOperation = 'destination-out';
  for (let i = 0; i <= stops; i++) {
    const amount = stops ? i / stops : 1;
    const cx = frostPoint ? frostPoint.x + (x - frostPoint.x) * amount : x;
    const cy = frostPoint ? frostPoint.y + (y - frostPoint.y) * amount : y;
    const brush = frostBrush.createRadialGradient(cx, cy, radius * .42, cx, cy, radius);
    brush.addColorStop(0, '#000');
    brush.addColorStop(1, '#0000');
    frostBrush.fillStyle = brush;
    frostBrush.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  frostBrush.globalCompositeOperation = 'source-over';
  frostPoint = { x, y };
  if (clearPatches.size >= 9) frostScene.classList.add('glass-cleared');
}

byId('open-frost').addEventListener('click', () => {
  if (!frostBrush) return;
  frostScene.classList.remove('glass-cleared');
  showScene('frost', byId('skip-frost'));
  renderFrost();
});
byId('open-frost').hidden = !frostBrush;
byId('skip-frost').addEventListener('click', showVillage);
frostGlass.addEventListener('pointerdown', event => {
  frostPointer = event.pointerId;
  frostPoint = null;
  frostGlass.setPointerCapture(event.pointerId);
  wipeFrost(event);
});
frostGlass.addEventListener('pointermove', event => {
  if (event.pointerId === frostPointer || event.pointerType === 'mouse') wipeFrost(event);
});
for (const end of ['pointerup', 'pointercancel', 'pointerleave']) {
  frostGlass.addEventListener(end, () => {
    frostPointer = null;
    frostPoint = null;
  });
}
window.addEventListener('resize', renderFrost, { passive: true });

function enterVillage() {
  if (experience.dataset.scene !== 'welcome') return;
  if (CONSTELLATION_ENABLED && constellationPaths.length) {
    openConstellation();
    return;
  }
  if (motion.matches) {
    showScene('gift', gift);
    return;
  }
  showScene('travelling');
  playCue('travel');
  afterScene(1000, () => showScene('gift', gift));
}

function openGift() {
  if (experience.dataset.scene !== 'gift') return;
  if (motion.matches) {
    playCue('gift');
    showScene('reveal', envelope);
    return;
  }
  showScene('opening');
  afterScene(1760, () => showScene('reveal', envelope));
  afterScene(430, () => {
    scatter(gift, 'gift');
    playCue('gift');
    rustle(.17, .045);
  });
}

function openLetter() {
  if (experience.dataset.scene !== 'reveal') return;
  if (motion.matches) {
    playCue('seal');
    rustle(.23, .085);
  }
  if (motion.matches) {
    showScene('letter', letter);
    return;
  }
  showScene('unsealing');
  afterScene(190, () => {
    scatter(envelope, 'seal');
    playCue('seal');
    rustle(.23, .085);
  });
  afterScene(1480, () => showScene('letter', letter));
}

openButton.addEventListener('click', enterVillage);
gift.addEventListener('click', openGift);
envelope.addEventListener('click', openLetter);
function startWriting() {
  letter.dataset.writing = 'complete';
  // Aplicar el estado sin animación antes de comenzar otra lectura.
  void letter.offsetHeight;
  if (!motion.matches) delete letter.dataset.writing;
  skipWriting.hidden = motion.matches;
}

function finishWriting() {
  letter.dataset.writing = 'complete';
  if (document.activeElement === skipWriting) {
    byId('salutation').focus({ preventScroll: true });
  }
  skipWriting.hidden = true;
}

skipWriting.addEventListener('click', finishWriting);
letter.querySelector('.signature').addEventListener('animationend', event => {
  if (event.animationName === 'inscription' && document.activeElement !== skipWriting) {
    skipWriting.hidden = true;
  }
});
byId('reread').addEventListener('click', () => {
  finale.open = false;
  showScene('letter', letter);
});
for (const button of document.querySelectorAll('[data-restart]')) {
  button.addEventListener('click', () => {
    if (DEV_MODE) secretState = 'locked';
    flashes = [];
    showScene('intro', byId('skip-intro'));
    prepareIntro();
  });
}

openButton.disabled = false;
showScene('intro');

// Ilustración vectorial generada con semilla fija para conservar la composición.
let seed = 20261225;
function forestRandom() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

function tree(x, base, height, breadth, foliage, snow, detail, lit) {
  let shape = `<g transform="translate(${x} ${base}) scale(${breadth} ${height})">`;
  shape += '<path d="M-.026 0V-.73H.027V0Z" fill="#07111c"/>';
  for (let level = 7; level >= 0; level--) {
    const top = -1 + level * .105;
    const bottom = top + .26;
    const width = .15 + .062 * level;
    const drift = (forestRandom() - .5) * .12;
    shape += `<path fill="${foliage}" d="M${drift} ${top}Q${-width * .3} ${bottom - .11} ${-width} ${bottom}l${width * .34} -.018-.012 .036L${drift} ${bottom + .012}l${width * .51} .017-.012-.034 ${width * .48} .013Q${width * .3} ${bottom - .13} ${drift} ${top}Z"/>`;
    if (detail) {
      shape += `<path fill="${snow}" d="M${drift} ${top + .036}Q${-width * .42} ${bottom - .068} ${-width * .94} ${bottom - .013}Q${-width * .49} ${bottom - .007} ${drift} ${bottom - .109}Q${width * .42} ${bottom - .037} ${width * .85} ${bottom - .03}Q${width * .39} ${bottom - .084} ${drift} ${top + .036}Z"/>`;
    }
    if (lit && level > 0) {
      for (const side of [-1, 1]) {
        const spot = side * width * (.27 + forestRandom() * .43);
        const y = bottom - .04 - forestRandom() * .05;
        shape += `<ellipse class="lantern-glow" cx="${spot}" cy="${y}" rx=".044" ry=".019" fill="#ffbb65" opacity=".28"/><ellipse cx="${spot}" cy="${y}" rx=".015" ry=".006" fill="#ffe3a6"/>`;
      }
    }
  }
  return shape + '</g>';
}

let distant = '';
let middle = '';
for (let i = 0; i < 78; i++) {
  distant += tree(i * 21, 658 + forestRandom() * 35, 88 + forestRandom() * 145, 32 + forestRandom() * 28, forestRandom() > .5 ? '#2d485b' : '#385568', '', false, false);
}
for (let i = 0; i < 41; i++) {
  const x = i * 40 + (forestRandom() - .5) * 33;
  middle += tree(x, 754 + forestRandom() * 37, 100 + forestRandom() * 148, 58 + forestRandom() * 34, '#163044', '#7191a45e', true, false);
}
byId('distant').innerHTML = distant;
byId('middle').innerHTML = middle;
byId('near').innerHTML = [
  [-5, 874, 480, 241], [132, 835, 322, 138], [315, 829, 246, 105],
  [535, 791, 188, 93], [1010, 804, 228, 105], [1235, 820, 290, 143],
  [1444, 842, 367, 175], [1587, 888, 458, 234]
].map(([x, base, height, width], index) =>
  tree(x, base, height, width, '#10273a', '#95aec184', true, index > 0 && index < 7)
).join('');

// Fachadas en perspectiva, con planos de tejado, nieve y carpintería dibujados aparte.
function chalet(x, y, scale, palette, chimney, tower = false) {
  const [front, side, roof] = palette;
  const window = (left, top, width = 15) => `<g transform="translate(${left} ${top})">
    <rect x="-3" y="-3" width="${width + 6}" height="29" rx="1" fill="#e2bb8b"/>
    <rect width="${width}" height="23" rx="1" fill="url(#window-light)"/>
    <path d="M${width / 2} 0v23M0 11h${width}" stroke="#634038" stroke-width="1.7"/>
    <path d="M-3 25h${width + 6}" stroke="#e8edf1" stroke-width="2.6"/>
  </g>`;
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <ellipse cx="57" cy="-2" rx="98" ry="33" fill="url(#contact-shadow)"/>
    <ellipse cx="40" cy="5" rx="65" ry="23" fill="url(#snow-reflection)"/><path d="M17-7 5 12m35-12L28 21m35-26 7 15" stroke="#ffdb9e" stroke-width="2" opacity=".2"/>
    <path d="M0-9 32 1 81-13 47-22Z" fill="#c2d3dc" opacity=".58"/>
    <path d="M0-15v-77l43-43 42 43v77L42 0Z" fill="${front}"/>
    <path d="M85-92 129-113v76L85-15Z" fill="${side}"/>
    <path d="M0-15v-77l43-43 42 43v77L42 0ZM85-92l44-21v76L85-15Z" fill="url(#grain-boards)"/>
    <path d="M0-15v-11l42 12 43-11v10L42 0Zm85-10 44-22v10L85-15Z" fill="url(#stone-course)"/>
    <path d="M-4-87 43-141 89-91 129-113 85-162 43-141Z" fill="${roof}"/>
    <path d="M-7-90 42-149 87-99 129-121 139-117 91-87 83-90 42-136-1-85Z" fill="url(#roof-snow)"/>
    <path d="M42-149 84-171 134-122 87-99Z" fill="url(#roof-snow)"/>
    <path d="m52-149 42-20m-32 32 41-21m-31 32 42-21m-31 33 42-21" stroke="#667f98" stroke-opacity=".42" stroke-width="2"/>
    <path d="M0-23 42-9l43-15m0 0 44-22M0-89l42-42 43 42M0-76l43-42 42 43" fill="none" stroke="#f1d5a9" stroke-opacity=".42"/>
    <path d="M5-19v-64m73 1v60m-53 8v-58m33 0v61" stroke="#3a2631" stroke-opacity=".7" stroke-width="3"/>
    <path d="M31-7v-44q11-15 23-1v48" fill="#3d2932" stroke="#e8bc83" stroke-width="2"/>
    <path d="M36-39v-10q6-7 12 1v12Z" fill="url(#window-light)"/>
    <circle cx="47" cy="-23" r="1.8" fill="#ead4a6"/>
    ${window(9, -68, 12)}${window(64, -71, 12)}
    <g transform="translate(95 -68) skewY(-25)">${window(0, 0, 11)}${window(19, 0, 9)}</g>
    ${tower ? '<circle cx="43" cy="-96" r="13" fill="#efd2a1" stroke="#52343c" stroke-width="3"/><path d="M43-104v9l5 2" stroke="#52343c" stroke-width="2"/>' : window(36, -100, 13)}
    <g class="house-lights" fill="#ffe3a3"><circle cx="9" cy="-76" r="1.8"/><circle cx="24" cy="-71" r="1.5"/><circle cx="43" cy="-69" r="1.7"/><circle cx="59" cy="-71" r="1.5"/><circle cx="75" cy="-76" r="1.8"/><circle cx="100" cy="-82" r="1.5"/><circle cx="119" cy="-89" r="1.5"/></g>
    ${chimney ? '<path d="M96-154v-29l12-4 11 4v28l-11 7Z" fill="#59454d"/><path d="m93-183 15-7 15 5-15 8Z" fill="#dce3e4"/><g class="chimney-smoke"><ellipse cx="110" cy="-191" rx="13" ry="9" fill="url(#smoke)"/><ellipse cx="115" cy="-208" rx="19" ry="12" fill="url(#smoke)"/><ellipse cx="133" cy="-222" rx="25" ry="14" fill="url(#smoke)"/></g>' : ''}
  </g>`;
}

function villageTree() {
  let ornaments = '';
  for (let i = 0; i < 46; i++) {
    const y = 196 + forestRandom() * 229;
    const x = 667 + (forestRandom() - .5) * (y - 149) * .65;
    const size = 2.2 + forestRandom() * 3;
    ornaments += `<circle class="tree-light" cx="${x}" cy="${y}" r="${size * 2.6}" fill="url(#warm-pool)"/><circle cx="${x}" cy="${y}" r="${size}" fill="${i % 5 ? '#e6b875' : '#b4515e'}"/><circle cx="${x - 1}" cy="${y - 1}" r="1.2" fill="#fff1c7"/>`;
  }
  return `<g class="village-tree">
    <ellipse cx="669" cy="450" rx="125" ry="51" fill="url(#warm-pool)"/>
    <path d="M656 450v-94h23v94Z" fill="#493335"/>
    <path d="M667 125Q646 192 610 233l24-3q-18 38-56 71l36-4q-28 44-62 68l36-4q-27 42-62 65 143 31 283-5-40-22-66-60l36 3q-41-32-59-67l34 4q-39-40-55-71l25 5q-39-48-57-110Z" fill="url(#pine)" stroke="#538487" stroke-width="2"/>
    <path d="M613 231q42 18 111 2m-145 65q65 27 175 2m-201 62q97 34 225 2m-247 60q128 33 275-3" fill="none" stroke="#aac3c7" stroke-width="4" stroke-opacity=".65"/>
    <path d="M638 234q19 33 69 46t-63 49q-90 19 68 52t28 29" fill="none" stroke="#dfb572" stroke-width="2" stroke-opacity=".7"/>
    ${ornaments}
    <circle class="tree-light" cx="668" cy="123" r="42" fill="url(#warm-pool)"/>
    <path d="m668 102 6 13 15 2-11 10 2 14-12-7-13 7 3-14-11-10 15-2Z" fill="#ffe4a2" stroke="#d49d57"/>
  </g>`;
}

function lantern(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <ellipse cy="4" rx="47" ry="19" fill="url(#snow-reflection)"/><path d="m-2 1-23 9" stroke="#172942" stroke-width="2" opacity=".58"/>
    <path d="M-7 0H7M0 0v-56m-10-17L0-81l10 8Z" stroke="#322e3d" stroke-width="3" fill="#322e3d"/>
    <circle cy="-64" r="34" fill="url(#warm-pool)"/><ellipse cy="-61" rx="13" ry="19" fill="url(#warm-pool)"/>
    <path d="m-8-72 3 17h10l3-17Z" fill="url(#window-light)" stroke="#544052" stroke-width="2"/>
  </g>`;
}

const palettes = [
  ['#9b5860', '#493044', '#4f3447'], ['#527382', '#263c56', '#30445c'],
  ['#ac795e', '#543b48', '#624453'], ['#607e72', '#344a54', '#344858']
];
const lake = `<g class="frozen-lake">
  <path d="M349 558c36-17 99-23 171-13 61 9 89 22 80 36-13 21-155 29-217 10-34-10-49-24-34-33Z" fill="#a9c2d4"/>
  <path d="M355 559c40-14 104-19 163-10 64 10 81 19 75 31-11 17-146 24-209 8-28-8-39-21-29-29Z" fill="#557b96" stroke="#c2d8e2" stroke-opacity=".55"/>
  <path d="m356 568 56 9 29-7 49 10 38-7 50 5m-166-1 12 7m66-4 9 11" fill="none" stroke="#c6e0df" opacity=".45"/>
  <path d="M384 563q61-11 122-2m-90 22q61 6 130-3" stroke="#c5ebe2" stroke-opacity=".48" stroke-width="2" fill="none"/>
  <ellipse class="lake-reflection" cx="473" cy="573" rx="92" ry="13" fill="url(#snow-reflection)"/>
  <path d="M440 554q24-39 52 0m-55-3q28-41 58 0m-59-2v-15m14 2v-12m15 6v-13m15 13v-11m15 30v-14" stroke="#80594f" stroke-width="4" fill="none"/>
  <path d="M436 534q27-39 61 1" stroke="#e4e4dc" stroke-width="2" fill="none"/>
  <path d="M438 548q30-28 56 2" stroke="#e0b886" stroke-width="3" fill="none"/>
</g>`;
const snowman = `<g transform="translate(811 528)"><g class="snowman">
  <ellipse cy="20" rx="20" ry="6" fill="url(#contact-shadow)"/>
  <circle cy="8" r="13" fill="#c7d9e0"/><circle cy="-8" r="9" fill="#f3f4e9"/>
  <path d="M-12-12H9m-15 0-1-7H5l2 7" stroke="#273449" stroke-width="3"/>
  <path d="m1-7 10 2-10 1" fill="#da9155"/><path d="M-7 0 8 1l-3 8" fill="none" stroke="#904151" stroke-width="3"/>
  <circle cx="-3" cy="-9" r="1.2" fill="#17243b"/><circle cx="3" cy="6" r="1.1" fill="#17243b"/>
</g></g>`;
const footprints = `<g fill="#68849c" opacity=".62" transform="translate(585 530) rotate(18)">
  ${Array.from({ length: 9 }, (_, index) => `<ellipse cx="${index % 2 ? 5 : 0}" cy="${index * 6}" rx="2.1" ry="3"/>`).join('')}
</g>`;
const village = [
  '<path d="M14 487q120-105 313-89 177-58 357-37 242-16 403 94 32 71-93 117-232 75-552 45-297 1-413-82Z" fill="#101f31" opacity=".75"/>',
  '<path d="M17 475q123-105 310-89 177-58 357-37 242-16 403 91 32 71-93 117-232 75-552 45-297 1-413-82Z" fill="url(#village-snow)" stroke="#b4c5d1" stroke-opacity=".44" stroke-width="2"/>',
  '<path d="M1010 559Q874 493 743 492T556 451q-77-51-167-35t-222 53" stroke="#e7dcbd" stroke-opacity=".36" stroke-width="21" fill="none"/><path d="M1010 559Q874 493 743 492T556 451q-77-51-167-35t-222 53" stroke="#b99383" stroke-opacity=".42" stroke-width="12" fill="none"/>',
  chalet(300, 410, .91, palettes[1], true), chalet(413, 409, .8, palettes[3], false),
  chalet(508, 411, 1.01, palettes[2], true, true), chalet(755, 414, .95, palettes[0], true),
  chalet(866, 441, .9, palettes[1], false), villageTree(),
  chalet(206, 480, .99, palettes[0], true), chalet(341, 477, 1.05, palettes[2], true),
  lantern(451, 481, .78), lantern(578, 471, .92), lantern(759, 498, 1),
  chalet(844, 514, 1.17, palettes[3], true), chalet(100, 527, 1.06, palettes[1], false),
  lantern(265, 532, .84), lantern(966, 566, 1.18), lake, snowman, footprints,
  '<path d="M73 521q107 17 189 41m62 8q100 19 187 14m120 6q108 3 188-7" fill="none" stroke="#c7d6e2" stroke-opacity=".46" stroke-width="3"/>'
];
byId('village-art').innerHTML = village.join('');
const ornaments = [
  { x: 656, y: 188, color: '#dba660', label: 'Adorno de ámbar', note: 76 },
  { x: 698, y: 263, color: '#ba6570', label: 'Adorno rubí', note: 79 },
  { x: 615, y: 326, color: '#c2ccdf', label: 'Adorno de plata', note: 84 },
  { x: 668, y: 123, color: '#e8c284', label: 'Estrella del árbol', note: 88 },
  { x: 759, y: 435, color: '#d3a16b', label: 'Campana del pueblo', note: 72 }
];
treeControls.innerHTML = ornaments.map(({ x, y, color, label }) =>
  `<g class="tree-ornament" role="button" tabindex="0" aria-pressed="false" aria-label="${label}" transform="translate(${x} ${y})">
    <circle class="ornament-target" r="28" fill="transparent"/><circle class="ornament-halo" r="26" fill="url(#warm-pool)"/>
    <path d="M0-15v5" stroke="#ffe5af" stroke-width="1.6"/><rect x="-4" y="-11" width="8" height="4" rx="1" fill="#b78a53"/>
    <circle class="ornament-body" r="9" fill="${color}" stroke="#f2dcae" stroke-width="1.4"/>
    <path d="M-5-3q2-3 5-3m-4 9q4 4 9 0" fill="none" stroke="#fff1c6" stroke-opacity=".75" stroke-width="1.1"/>
  </g>`
).join('');

[...treeControls.children].forEach((node, index) => {
  function toggleOrnament() {
    if (experience.dataset.scene !== 'welcome') return;
    const lit = node.getAttribute('aria-pressed') !== 'true';
    node.setAttribute('aria-pressed', String(lit));
    if (!lit) return;
    byId('village-wish').textContent = ['Que esta noche te traiga calma.', 'Que nunca falten motivos para sonreír.', 'Que tengas una Navidad luminosa.'][index % 3];
    const bounds = node.getBoundingClientRect();
    addTrail(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, 15);
    if (playing && audio.state === 'running') bell(ornaments[index].note, audio.currentTime + .01, .19);
  }
  node.addEventListener('click', toggleOrnament);
  node.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    toggleOrnament();
  });
});

const starLetters = {
  A: ['09 25 40 75 99', '25 75'], B: ['09 00 60 83 64 04', '64 87 69 09'],
  C: ['80 20 02 07 29 89'], D: ['09 04 00 40 71 93 96 78 49 09'],
  E: ['90 00 09 99', '04 74'], F: ['09 00 90', '04 74'],
  G: ['90 20 02 07 29 99 95 55'], H: ['00 09', '90 99', '04 94'],
  I: ['10 80', '40 49', '19 89'], J: ['90 99 19 07'],
  K: ['00 09', '90 05 99'], L: ['00 09 99'],
  M: ['09 00 45 90 99'], N: ['09 05 00 34 66 99 94 90'],
  O: ['20 70 92 97 79 29 07 02 20'], P: ['09 00 70 92 75 05'],
  Q: ['20 70 92 97 79 29 07 02 20', '65 99'], R: ['09 00 70 92 75 05', '55 99'],
  S: ['90 20 03 65 97 69 09'], T: ['00 90', '40 49'],
  U: ['00 07 29 79 97 90'], V: ['00 49 90'], W: ['00 29 45 79 90'],
  X: ['00 99', '90 09'], Y: ['00 45 90', '45 49'], Z: ['00 90 09 99']
};
const constellationNodes = [];
const constellationPaths = [];
const constellationLetters = Array.from(CONSTELLATION_TEXT.normalize('NFD').replace(/[^a-z]/gi, '').toUpperCase());
const mapWidth = Math.max(13, constellationLetters.length * 13 - 4);
const nodeIndices = new Map();
const svgNS = 'http://www.w3.org/2000/svg';
starMap.setAttribute('viewBox', `-1 -1 ${mapWidth + 2} 11`);
constellationLetters.forEach((letterName, letterIndex) => {
  for (const segment of starLetters[letterName]) {
    const path = segment.split(' ').map(point => {
      const x = Number(point[0]) + letterIndex * 13;
      const y = Number(point[1]);
      const key = `${x},${y}`;
      if (!nodeIndices.has(key)) {
        nodeIndices.set(key, constellationNodes.length);
        constellationNodes.push({ x, y, letterIndex });
      }
      return nodeIndices.get(key);
    });
    constellationPaths.push({ path, letterIndex });
    const line = document.createElementNS(svgNS, 'polyline');
    line.setAttribute('points', path.map(index => {
      const { x, y } = constellationNodes[index];
      return `${x},${y}`;
    }).join(' '));
    starMap.append(line);
  }
});
for (const { x, y } of constellationNodes) {
  const point = document.createElementNS(svgNS, 'circle');
  point.setAttribute('cx', x);
  point.setAttribute('cy', y);
  point.setAttribute('r', '.17');
  starMap.append(point);
}

let celestialElapsed = 0;
let celestialCuePlayed = false;
let celestialPhase;
let celestialDust = [];
let celestialBounds;
let animatedConstellation = false;

function measureConstellation() {
  const rect = starMap.getBoundingClientRect();
  const scale = Math.min(rect.width / (mapWidth + 2), rect.height / 11);
  celestialBounds = {
    scale,
    x: rect.left + (rect.width - mapWidth * scale) / 2,
    y: rect.top + (rect.height - 9 * scale) / 2
  };
}

function openConstellation() {
  celestialElapsed = 0;
  celestialCuePlayed = false;
  celestialPhase = 'arrival';
  animatedConstellation = Boolean(context && !motion.matches && quality !== 'low' && stars.length >= constellationNodes.length);
  celestial.dataset.mode = animatedConstellation ? 'animated' : 'static';
  celestial.dataset.phase = animatedConstellation ? 'arrival' : 'formed';
  delete celestial.dataset.comet;
  celestialDust = animatedConstellation ? Array.from({ length: quality === 'medium' ? 25 : 46 }, () => ({
    phase: Math.random(), lane: Math.random(), rise: Math.random(), radius: .45 + Math.random() * .9
  })) : [];
  skipConstellation.textContent = animatedConstellation ? 'Omitir constelación' : 'Ir al regalo';
  showScene('celestial', celestial);
  measureConstellation();
}

function leaveConstellation() {
  if (experience.dataset.scene !== 'celestial') return;
  celestialDust = [];
  document.body.dataset.starlight = 'true';
  showScene('gift', gift);
  afterScene(395, () => scatter(gift, 'starlight'));
}

skipConstellation.addEventListener('click', () => leaveConstellation());
wishStar.addEventListener('click', () => {
  clearTimeout(wishTimer);
  celestial.classList.remove('wish-active');
  void wishStar.offsetWidth;
  celestial.classList.add('wish-active');
  starWish.textContent = 'Que esta Navidad todos tus deseos encuentren su camino';
  scatter(wishStar, 'gift');
  playCue('wish');
  wishTimer = setTimeout(() => {
    celestial.classList.remove('wish-active');
    starWish.textContent = '';
  }, 4100);
});

const ease = value => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

function advanceConstellation(delta) {
  if (experience.dataset.scene !== 'celestial' || !animatedConstellation) return;
  celestialElapsed += delta;
  const progress = celestialElapsed / CONSTELLATION_DURATION;
  if (progress >= 1) {
    leaveConstellation();
    return;
  }
  const phase = progress >= .79 ? 'departure' : progress >= .55 ? 'formed'
    : progress >= .12 ? 'gathering' : progress >= .045 ? 'stirring' : 'arrival';
  if (phase !== celestialPhase) {
    celestialPhase = phase;
    celestial.dataset.phase = phase;
    if (phase === 'gathering') playCue('constellationGather');
    if (phase === 'formed') playCue('constellation');
  }
  if (progress >= .65 && !celestialCuePlayed) {
    celestialCuePlayed = true;
    celestial.dataset.comet = 'true';
    playCue('constellationComet');
  }
}

function projectStar(star, node, index, progress, time) {
  const fromX = star.x - panX * .26;
  const fromY = star.y;
  const delay = node.letterIndex / Math.max(1, constellationLetters.length - 1) * .155 + index % 4 * .012;
  const arrival = ease((progress - .095 - delay) / .225);
  const departure = ease((progress - .79 - index % 4 * .007) / .175);
  const held = arrival * (1 - departure);
  const targetX = celestialBounds.x + node.x * celestialBounds.scale;
  const targetY = celestialBounds.y + node.y * celestialBounds.scale;
  const curve = Math.min(82, width * .13) * (index % 2 ? 1 : -1);
  const arc = Math.sin(Math.PI * arrival) * curve - Math.sin(Math.PI * departure) * curve * .67;
  const tremor = ease((progress - .035) / .06) * (1 - arrival) * (1 - departure);
  const drift = Math.sin(time * .0016 + star.phase) * held * .57;
  return {
    x: fromX + (targetX - fromX) * held + arc * .46 + Math.sin(time * .032 + index) * tremor * 1.3,
    y: fromY + (targetY - fromY) * held + arc + drift,
    held, tremor
  };
}

function drawConstellationLines(positions, progress) {
  const fade = 1 - ease((progress - .75) / .111);
  for (const { path, letterIndex } of constellationPaths) {
    const offset = letterIndex / Math.max(1, constellationLetters.length - 1) * .155;
    const ink = ease((progress - .339 - offset) / .056) * (path.length - 1);
    if (!ink || !fade) continue;
    context.strokeStyle = '#efc888';
    context.lineWidth = width < 500 ? .74 : .91;
    context.globalAlpha = fade * (.61 + .10 * Math.sin(progress * 30 + letterIndex));
    context.beginPath();
    context.moveTo(positions[path[0]].x, positions[path[0]].y);
    for (let index = 1; index < path.length && index - 1 < ink; index++) {
      const from = positions[path[index - 1]];
      const to = positions[path[index]];
      const segment = Math.min(1, ink - index + 1);
      context.lineTo(from.x + (to.x - from.x) * segment, from.y + (to.y - from.y) * segment);
    }
    context.stroke();
  }
}

function drawStarlightDust(progress, time) {
  const { x, y, scale } = celestialBounds;
  const centerX = x + mapWidth * scale / 2;
  const centerY = y + 4.5 * scale;
  const descend = ease((progress - .76) / .24);
  const intensity = ease((progress - .045) / .17) * (1 - ease((progress - .9) / .1));
  context.fillStyle = '#f0c275';
  for (const mote of celestialDust) {
    const t = (mote.phase + time * .00017) % 1;
    const rowX = x + t * mapWidth * scale;
    const rowY = centerY + (mote.lane - .5) * (height * .23) + Math.sin(t * 7 + mote.phase * 6) * 23;
    const cometX = centerX + (mote.lane - .5) * (1 - descend * .8) * 95 + Math.sin(descend * 4 + mote.rise) * 37;
    const cometY = centerY + height * .47 * descend - mote.phase * 133 * descend;
    context.globalAlpha = intensity * Math.sin(t * Math.PI) * (.16 + mote.rise * .31);
    context.fillRect(rowX + (cometX - rowX) * descend, rowY + (cometY - rowY) * descend, mote.radius, mote.radius);
  }
  const wave = (progress - .55) / .16;
  if (wave > 0 && wave < 1) {
    context.beginPath();
    context.ellipse(centerX, centerY, mapWidth * scale * (.26 + wave * .38), (13 + scale * 2) * (1 + wave), 0, 0, Math.PI * 2);
    context.globalAlpha = .15 * Math.sin(wave * Math.PI);
    context.strokeStyle = '#ffe0a3';
    context.lineWidth = .8;
    context.stroke();
  }
}

function drawConstellation(time) {
  const active = experience.dataset.scene === 'celestial' && animatedConstellation;
  const progress = celestialElapsed / CONSTELLATION_DURATION;
  const positions = active && stars.length >= constellationNodes.length
    ? constellationNodes.map((node, index) => projectStar(stars[index], node, index, progress, time))
    : [];
  if (positions.length) {
    drawStarlightDust(progress, time);
    drawConstellationLines(positions, progress);
  }
  const colors = ['#ffdaa3', '#f8f3e2', '#c9e3ff', '#e8edff'];
  stars.forEach((star, index) => {
    const point = positions[index];
    const x = point?.x ?? star.x - panX * (index % 4 === 0 ? .13 : .29);
    const y = point?.y ?? star.y;
    const held = point?.held ?? 0;
    const anchor = index === 3 || index === 15;
    const pulse = Math.sin(time * (anchor ? .0035 : .0021) + star.phase);
    const radius = star.size * (active ? .71 : 1) + held * (anchor ? 1.85 : 1.17);
    if (held > .015 || point?.tremor > .03) {
      context.fillStyle = '#ffd28a';
      context.globalAlpha = held * (.065 + (pulse + 1) * (anchor ? .065 : .032)) + point.tremor * .09;
      context.beginPath();
      context.arc(x, y, radius * (anchor ? 4.1 : 3.03), 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = held > .4 ? '#fff3d4' : colors[index % colors.length];
    context.globalAlpha = Math.min(1, (active ? .24 : .45) + (pulse + 1) * .16 + held * .58 + (point?.tremor ?? 0) * .12);
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  });
}
const canvas = byId('atmosphere');
const context = canvas.getContext('2d');
const root = document.documentElement;
const cores = navigator.hardwareConcurrency || 8;
const memory = navigator.deviceMemory || 8;
const graphics = {
  low: { ratio: 1, stars: 38, snow: 30, motes: 10, burst: 23 },
  medium: { ratio: 1.35, stars: 70, snow: 56, motes: 19, burst: 40 },
  high: { ratio: 1.55, stars: 105, snow: 82, motes: 24, burst: 62 },
  cinematic: { ratio: 1.8, stars: 148, snow: 110, motes: 31, burst: 72 }
};
let quality;
let budget;
let width;
let height;
let stars = [];
let flakes = [];
let motes = [];
let flashes = [];
let trailTime = 0;
let wind = 0;
let sway = 0;
let frame;
let previousTime = 0;
let targetX = 0;
let targetY = 0;
let panX = 0;
let panY = 0;

let introStart = 0;
let farewellStart = 0;
let renderClock = 0;
let farewellSparks = [];
const farewellCanvas = byId('farewell-canvas');
const farewellContext = farewellCanvas.getContext('2d');

function prepareIntro() {
  introPoints = [];
  if (!context || !budget || motion.matches || intro.hidden) return;
  const title = byId('intro-title');
  const rect = title.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const sample = document.createElement('canvas');
  sample.width = Math.ceil(rect.width / 2);
  sample.height = Math.ceil(rect.height / 2);
  const mask = sample.getContext('2d', { willReadFrequently: true });
  if (!mask) return;
  mask.textAlign = 'center';
  mask.textBaseline = 'middle';
  const normal = getComputedStyle(title);
  const italic = getComputedStyle(title.querySelector('em'));
  mask.font = `${normal.fontWeight} ${parseFloat(normal.fontSize) / 2}px ${normal.fontFamily}`;
  mask.fillText('El regalo de', sample.width / 2, sample.height * .235, sample.width);
  mask.font = `italic ${parseFloat(italic.fontSize) / 2}px ${italic.fontFamily}`;
  mask.fillText('medianoche', sample.width / 2, sample.height * .735, sample.width);
  const pixels = mask.getImageData(0, 0, sample.width, sample.height).data;
  const stride = quality === 'low' ? 4 : 3;
  for (let y = 0; y < sample.height && introPoints.length < 920; y += stride) {
    for (let x = 0; x < sample.width && introPoints.length < 920; x += stride) {
      if (pixels[(y * sample.width + x) * 4 + 3] < 100) continue;
      introPoints.push({
        x: rect.left + x * 2, y: rect.top + y * 2,
        dx: (Math.random() - .5) * 210, dy: (Math.random() - .5) * 120,
        phase: Math.random()
      });
    }
  }
  introStart = renderClock;
}

function drawIntro(time) {
  if (!introPoints.length || !time) return;
  const progress = Math.max(0, (time - introStart) / 1350);
  if (progress >= 1) {
    introPoints = [];
    return;
  }
  context.fillStyle = '#f0ce83';
  for (const speck of introPoints) {
    const amount = (1 - Math.min(1, progress * 1.4)) ** 2;
    context.globalAlpha = Math.sin(progress * Math.PI) * (.24 + speck.phase * .57);
    context.fillRect(speck.x + speck.dx * amount, speck.y + speck.dy * amount, 1.5, 1.5);
  }
  context.globalAlpha = 1;
}

function releaseFarewell() {
  farewellSparks = [];
  farewellCanvas.width = farewellCanvas.height = 1;
}

function prepareFarewell() {
  if (!finale.open) {
    releaseFarewell();
    return;
  }
  playCue('finale');
  if (!farewellContext || motion.matches || !budget) return;
  farewellCanvas.width = Math.max(1, farewellCanvas.clientWidth);
  farewellCanvas.height = Math.max(1, farewellCanvas.clientHeight);
  farewellStart = renderClock;
  farewellSparks = Array.from({ length: budget.burst * 2 }, (_, index) => ({
    angle: Math.random() * 2 * Math.PI, speed: .024 + Math.random() * .052,
    phase: index % 3, size: 1 + Math.random() * 1.6
  }));
}

function drawFarewell(time) {
  if (!farewellSparks.length) return;
  const elapsed = time - farewellStart;
  const w = farewellCanvas.width;
  const h = farewellCanvas.height;
  farewellContext.clearRect(0, 0, w, h);
  if (elapsed > 4450) {
    releaseFarewell();
    return;
  }
  farewellContext.fillStyle = '#f7d696';
  for (const spark of farewellSparks) {
    const age = elapsed - spark.phase * 840;
    if (age <= 0 || age > 1750) continue;
    const radius = spark.speed * age * (1 - age / 4500);
    const x = w * [.26, .73, .54][spark.phase] + Math.cos(spark.angle) * radius;
    const y = h * [.32, .28, .19][spark.phase] + Math.sin(spark.angle) * radius + age ** 2 * .000012;
    farewellContext.globalAlpha = Math.sin(Math.PI * age / 1750) * .8;
    farewellContext.fillRect(x, y, spark.size, spark.size);
  }
  farewellContext.globalAlpha = 1;
}

finale.addEventListener('toggle', prepareFarewell);
function resizeAtmosphere() {
  if (!context) return;
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  quality = (cores <= 4 || memory <= 3 || navigator.connection?.saveData) ? 'low'
    : (width < 760 || memory <= 4 || !pointer.matches) ? 'medium'
    : (width >= 1400 && cores >= 10 && memory >= 8) ? 'cinematic' : 'high';
  budget = graphics[quality];
  document.body.dataset.quality = quality;
  const ratio = Math.min(devicePixelRatio || 1, budget.ratio, Math.sqrt(2600000 / Math.max(1, width * height)));
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  stars = Array.from({ length: budget.stars }, () => ({
    x: Math.random() * width, y: Math.random() * height * .66,
    size: .35 + Math.random() * 1.15, phase: Math.random() * Math.PI * 2
  }));
  flakes = Array.from({ length: budget.snow }, (_, index) => {
    const depth = index % 3;
    return { x: Math.random() * width, y: Math.random() * height, depth, phase: Math.random() * 6, size: .55 + depth * .65 + Math.random() * .65, crystal: index % 19 === 8 };
  });
  motes = Array.from({ length: budget.motes }, () => ({
    x: Math.random() * width, y: height * (.42 + Math.random() * .48),
    size: 1 + Math.random() * 1.9, phase: Math.random() * 6
  }));
  if (!celestial.hidden) measureConstellation();
  drawAtmosphere(0, 0);
  prepareIntro();
}

function drawAtmosphere(time, delta) {
  context.clearRect(0, 0, width, height);
  drawConstellation(time);
  context.fillStyle = '#e3efff';
  for (const flake of flakes) {
    flake.y += delta * (.018 + flake.depth * .035);
    flake.x += delta * (Math.sin(time * .0013 + flake.phase) * .028 + sway * (.025 + flake.depth * .038));
    if (flake.y > height + 6) flake.y = -6;
    flake.x = ((flake.x % width) + width) % width;
    const x = flake.x;
    context.globalAlpha = .26 + flake.depth * .18;
    context.beginPath();
    context.arc(x, flake.y, flake.size, 0, Math.PI * 2);
    context.fill();
    if (flake.crystal && quality !== 'low') {
      context.fillRect(x - flake.size * 1.7, flake.y - .4, flake.size * 3.4, .8);
      context.fillRect(x - .4, flake.y - flake.size * 1.7, .8, flake.size * 3.4);
    }
  }
  context.fillStyle = '#efb570';
  for (const mote of motes) {
    const x = mote.x + Math.cos(time * .00058 + mote.phase) * 18;
    const y = mote.y + Math.sin(time * .00075 + mote.phase) * 14;
    context.globalAlpha = .09;
    context.beginPath();
    context.arc(x, y, mote.size * 2.8, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = .35 + Math.sin(time * .002 + mote.phase) * .23;
    context.fillRect(x, y, mote.size, mote.size);
  }
  context.fillStyle = '#ffe4a9';
  flashes = flashes.filter(spark => spark.life > 0);
  for (const spark of flashes) {
    spark.x += spark.vx * delta;
    spark.y += spark.vy * delta;
    spark.vy += delta * .00019;
    spark.life -= delta;
    context.globalAlpha = Math.max(0, spark.life / 940);
    context.fillRect(spark.x, spark.y, spark.size, spark.size);
  }
  context.globalAlpha = 1;
}

function animate(time) {
  if (!previousTime || quality !== 'low' || time - previousTime >= 31) {
    const elapsed = previousTime ? time - previousTime : 0;
    const delta = Math.min(40, elapsed);
    previousTime = time;
    renderClock += elapsed;
    if (Math.abs(targetX - panX) + Math.abs(targetY - panY) > .05) {
      panX += (targetX - panX) * .085;
      panY += (targetY - panY) * .085;
      root.style.setProperty('--px', `${panX.toFixed(2)}px`);
      root.style.setProperty('--py', `${panY.toFixed(2)}px`);
    }
    wind *= Math.exp(-delta / 660);
    const gust = Math.max(0, Math.sin(renderClock / 1540)) ** 9;
    sway = gust * .94 + wind;
    advanceConstellation(elapsed);
    drawAtmosphere(renderClock, delta);
    drawIntro(renderClock);
    drawFarewell(renderClock);
  }
  frame = requestAnimationFrame(animate);
}

function syncAtmosphere() {
  cancelAnimationFrame(frame);
  previousTime = 0;
  if (document.hidden || manuallyPaused) return;
  if (motion.matches) {
    targetX = targetY = panX = panY = 0;
    root.style.removeProperty('--px');
    root.style.removeProperty('--py');
    flashes = [];
    wind = sway = 0;
    if (experience.dataset.scene === 'letter') finishWriting();
    introPoints = [];
    releaseFarewell();
    if (context) drawAtmosphere(0, 0);
    if (experience.dataset.scene === 'intro-exit') showVillage();
    if (experience.dataset.scene === 'travelling') showScene('gift', gift);
    if (experience.dataset.scene === 'celestial') {
      animatedConstellation = false;
      celestial.dataset.mode = 'static';
      celestial.dataset.phase = 'formed';
      skipConstellation.textContent = 'Ir al regalo';
    }
    if (experience.dataset.scene === 'opening') showScene('reveal', envelope);
    if (experience.dataset.scene === 'unsealing') showScene('letter', letter);
    return;
  }
  if (context) frame = requestAnimationFrame(animate);
}

function scatter(element, kind) {
  if (!context || motion.matches) return;
  const bounds = element.getBoundingClientRect();
  if (bounds.bottom < 0 || bounds.top > height) return;
  const count = kind === 'gift' ? budget.burst : Math.ceil(budget.burst * .6);
  flashes = Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = .055 + Math.random() * (kind === 'gift' ? .34 : .19);
    return {
      x: bounds.left + bounds.width * .5,
      y: bounds.top + bounds.height * (kind === 'starlight' ? .26 : kind === 'seal' ? .53 : .42),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - .075,
      life: 440 + Math.random() * 500,
      size: 1.1 + Math.random() * 2.6
    };
  });
}
function addTrail(x, y, count) {
  if (!context || motion.matches) return;
  // Limitar el número de partículas que sobreviven a una secuencia rápida de puntero.
  const limit = budget.burst + 28;
  for (let i = 0; i < count && flashes.length < limit; i++) {
    flashes.push({
      x: x + (Math.random() - .5) * 12,
      y: y + (Math.random() - .5) * 12,
      vx: (Math.random() - .5) * .15,
      vy: -.02 - Math.random() * .13,
      life: 220 + Math.random() * 430,
      size: 1.1 + Math.random() * 2.5
    });
  }
}

window.addEventListener('pointermove', event => {
  if (!pointer.matches || motion.matches) return;
  if (quality !== 'low') {
    targetX = (event.clientX / innerWidth - .5) * 30;
    targetY = (event.clientY / innerHeight - .5) * 19;
  }
  const now = performance.now();
  if (event.pointerType !== 'touch' && now - trailTime > (quality === 'low' ? 92 : 53)) {
    trailTime = now;
    addTrail(event.clientX, event.clientY, 2);
    wind = Math.max(-1.2, Math.min(1.2, wind + (event.movementX || 0) * .018));
  }
}, { passive: true });
window.addEventListener('pointerdown', event => {
  addTrail(event.clientX, event.clientY, event.pointerType === 'touch' ? 12 : 8);
  if (!motion.matches) wind = .92;
}, { passive: true });
root.addEventListener('pointerleave', () => { targetX = targetY = 0; });
window.addEventListener('load', resizeAtmosphere, { once: true });
window.addEventListener('resize', resizeAtmosphere, { passive: true });
gift.addEventListener('pointermove', event => {
  if (motion.matches || manuallyPaused || experience.dataset.scene !== 'gift') return;
  const rect = gift.getBoundingClientRect();
  gift.style.setProperty('--gift-ry', `${(event.clientX - rect.left - rect.width / 2) / rect.width * 15}deg`);
  gift.style.setProperty('--gift-rx', `${(rect.top + rect.height / 2 - event.clientY) / rect.height * 11}deg`);
});
for (const event of ['pointerleave', 'pointerup', 'pointercancel']) {
  gift.addEventListener(event, () => {
    gift.style.removeProperty('--gift-rx');
    gift.style.removeProperty('--gift-ry');
  });
}
motion.addEventListener('change', syncAtmosphere);
document.addEventListener('visibilitychange', () => {
  syncSceneJobs();
  document.body.classList.toggle('tab-hidden', document.hidden);
  if (document.hidden) {
    introPoints = [];
    releaseFarewell();
  }
  syncAtmosphere();
});
pauseMotion.addEventListener('click', () => {
  manuallyPaused = !manuallyPaused;
  pauseMotion.setAttribute('aria-pressed', String(manuallyPaused));
  pauseMotion.textContent = manuallyPaused ? 'Reanudar movimiento' : 'Pausar movimiento';
  document.body.classList.toggle('motion-paused', manuallyPaused);
  syncSceneJobs();
  syncAtmosphere();
});
resizeAtmosphere();
syncAtmosphere();

// Melodía original para campanas suaves, sintetizada al activar el sonido.
const melody = [
  [72, 0], [76, 2], [79, 4], [83, 7], [81, 9], [79, 11], [76, 14],
  [74, 16], [77, 18], [81, 20], [84, 23], [83, 25], [79, 27], [74, 30],
  [76, 32], [79, 34], [84, 36], [86, 39], [84, 41], [81, 43], [77, 46],
  [79, 48], [76, 50], [74, 53], [71, 55], [72, 58]
];
let audio;
let volume;
let ambience;
let nextPhrase;
let phraseIndex = 0;
let noiseBuffer;
let soundValue = 55;
try {
  const savedVolume = localStorage.getItem('midnight-volume');
  if (savedVolume !== null && Number.isFinite(Number(savedVolume))) {
    soundValue = Math.max(0, Math.min(100, Number(savedVolume)));
  }
  if (localStorage.getItem('midnight-sound') === 'on') {
    byId('sound-state').textContent = 'Activar audio';
  }
} catch {
  // El almacenamiento puede estar deshabilitado al abrir un archivo local.
}
volumeLevel.value = soundValue;

function saveAudioPreference() {
  try {
    localStorage.setItem('midnight-volume', String(soundValue));
    localStorage.setItem('midnight-sound', playing ? 'on' : 'off');
  } catch {
    // El control sigue funcionando durante la sesión.
  }
}

function applyVolume(fade = .12) {
  if (!audio || !volume) return;
  const now = audio.currentTime;
  volume.gain.cancelScheduledValues(now);
  volume.gain.setTargetAtTime(playing ? soundValue / 190 : 0, now, fade);
}

volumeLevel.addEventListener('input', () => {
  soundValue = Number(volumeLevel.value);
  applyVolume(.045);
  saveAudioPreference();
});
let musicTimer;
let playing = false;
let changingSound = false;

function bell(note, start, strength, piano = false) {
  const frequency = 440 * 2 ** ((note - 69) / 12);
  const partials = piano ? [[1, 1], [2, .26], [3, .09], [4, .025]] : [[1, 1], [2, .16], [3.01, .055]];
  for (const [ratio, gain] of partials) {
    const oscillator = audio.createOscillator();
    const voice = audio.createGain();
    oscillator.frequency.value = frequency * ratio;
    voice.gain.setValueAtTime(.0001, start);
    voice.gain.exponentialRampToValueAtTime(strength * gain, start + (piano ? .008 : .024));
    voice.gain.exponentialRampToValueAtTime(.0001, start + (piano ? 1.65 / ratio : 2.1 / Math.sqrt(ratio)));
    oscillator.connect(voice).connect(volume);
    oscillator.start(start);
    oscillator.stop(start + 2.18);
  }
}

const score = melody.map(([note, beat]) => [beat * .24, note, .17]);
[48, 50, 53, 43].forEach((note, index) => {
  score.push([index * 3.84, note, .13], [index * 3.84 + 1.5, note + 7, .095], [index * 3.84 + 2.25, note + 12, .08]);
});
score.sort(([a], [b]) => a - b);

function scheduleMusic() {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  if (nextPhrase + 15.36 < now) {
    nextPhrase = now + .08;
    phraseIndex = 0;
  }
  while (nextPhrase + score[phraseIndex][0] < now + .72) {
    const [offset, note, strength] = score[phraseIndex];
    if (nextPhrase + offset >= now - .08) {
      const piano = experience.dataset.scene === 'secret-reading';
      bell(note, Math.max(now + .015, nextPhrase + offset), strength * (piano ? .63 : finale.open ? .7 : 1), piano);
    }
    phraseIndex++;
    if (phraseIndex === score.length) {
      phraseIndex = 0;
      nextPhrase += 15.36;
    }
  }
}

function rustle(duration, strength) {
  if (!playing || audio.state !== 'running') return;
  if (!noiseBuffer) {
    noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * .3), audio.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  }
  const source = audio.createBufferSource();
  source.buffer = noiseBuffer;
  const paper = audio.createBiquadFilter();
  paper.type = 'bandpass';
  const now = audio.currentTime;
  paper.frequency.setValueAtTime(1900, now);
  paper.frequency.exponentialRampToValueAtTime(710, now + duration);
  const level = audio.createGain();
  level.gain.setValueAtTime(.0001, now);
  level.gain.exponentialRampToValueAtTime(strength, now + .037);
  level.gain.exponentialRampToValueAtTime(.0001, now + duration);
  source.connect(paper).connect(level).connect(volume);
  source.start(now);
  source.stop(now + duration + .02);
}
function winterAir() {
  const rate = audio.sampleRate;
  const buffer = audio.createBuffer(1, rate * 3, rate);
  const channel = buffer.getChannelData(0);
  let smoothed = 0;
  for (let i = 0; i < channel.length; i++) {
    smoothed = .981 * smoothed + .019 * (Math.random() * 2 - 1);
    channel[i] = smoothed * Math.sin(Math.PI * i / channel.length) ** 2;
  }
  const wind = audio.createBufferSource();
  wind.buffer = buffer;
  wind.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 540;
  const level = audio.createGain();
  level.gain.value = .24;
  wind.connect(filter).connect(level).connect(volume);
  return wind;
}

const cues = {
  travel: [67, 74, 79],
  constellationGather: [71, 76],
  constellation: [76, 81, 84, 88],
  constellationComet: [88, 84],
  wish: [81, 88, 91],
  midnight: [72, 79, 84, 88],
  gift: [72, 79, 84, 88, 91],
  seal: [84, 79, 81],
  finale: [76, 79, 84, 88]
};

function playCue(name) {
  if (!playing || audio.state !== 'running') return;
  const start = audio.currentTime + .015;
  const celestialCue = name.startsWith('constellation');
  cues[name].forEach((note, index) => {
    bell(note, start + index * (celestialCue ? .12 : .073), celestialCue ? .083 : index === 0 ? .22 : .13);
  });
}

function showSoundState(message) {
  sound.setAttribute('aria-pressed', String(playing));
  byId('sound-state').textContent = message;
}

sound.addEventListener('click', async () => {
  if (changingSound) return;
  changingSound = true;
  try {
    if (playing) {
      playing = false;
      applyVolume(.045);
      await new Promise(resolve => setTimeout(resolve, 240));
      await audio.suspend();
      clearInterval(musicTimer);
      playing = false;
      showSoundState('Música desactivada');
      saveAudioPreference();
      return;
    }
    if (!audio) {
      const WebAudio = window.AudioContext || window.webkitAudioContext;
      audio = new WebAudio();
      volume = audio.createGain();
      volume.gain.value = 0;
      volume.connect(audio.destination);
      nextPhrase = 0;
      ambience = winterAir();
      ambience.start();
    }
    await audio.resume();
    playing = true;
    applyVolume();
    volumeLevel.closest('label').hidden = false;
    saveAudioPreference();
    scheduleMusic();
    musicTimer = setInterval(scheduleMusic, 350);
    showSoundState('Música activada');
  } catch {
    playing = false;
    showSoundState('Música no disponible');
  } finally {
    changingSound = false;
  }
});

document.addEventListener('visibilitychange', async () => {
  if (!playing || !audio) return;
  try {
    if (document.hidden) {
      clearInterval(musicTimer);
      await audio.suspend();
    } else {
      await audio.resume();
      if (!playing || document.hidden) return;
      clearInterval(musicTimer);
      scheduleMusic();
      musicTimer = setInterval(scheduleMusic, 350);
    }
  } catch {
    // El botón permite reactivar el audio si el navegador interrumpió la sesión.
  }
});



