import * as THREE from 'three';
import { BODIES, byId, moonsOf } from './bodies.js';
import { AU_KM, DAY_MS, MIN_MS, MAX_MS, rotationHours, moonPeriodDays, moonDistance } from './ephemeris.js';
import { createScene, KM_PER_UNIT } from './scene.js';
import { readAsteroids, describe, trustedYears, FAMOUS } from './asteroids.js';
import { createCameraRig } from './camera.js';

const $ = (id) => document.getElementById(id);
const failed = [];
function notify(text) { $('notice').textContent = text; $('notice').hidden = false; }
window.addEventListener('error', (e) => notify('Something went wrong: ' + e.message));
window.addEventListener('unhandledrejection', (e) => notify('Something went wrong: ' + (e.reason?.message ?? e.reason)));

const view = $('view');
const space = createScene(view, (name) => {
  failed.push(name);
  notify(`These maps did not load: ${failed.join(', ')}. Reload the page to try again.`);
});
space.loadStars().catch(() => notify('The star background did not load. Everything else still works.'));

// ---- Time -----------------------------------------------------------------
const HOUR = 3600, DAY = 86400;
const RATES = [
  [1, 'Real time'], [HOUR, '1 hour / second'], [DAY, '1 day / second'], [7 * DAY, '1 week / second'], [30 * DAY, '1 month / second'], [365.25 * DAY, '1 year / second'],
];
const time = { ms: Date.now(), live: true, paused: false, notch: 0 };
const rate = () => (time.paused ? 0 : time.notch === 0 ? 1 : Math.sign(time.notch) * RATES[Math.abs(time.notch)][0]);

function advance(dt) {
  if (time.live) { time.ms = Date.now(); return; }
  time.ms += rate() * dt * 1000;
  if (time.ms < MIN_MS || time.ms > MAX_MS) {
    time.ms = Math.min(MAX_MS, Math.max(MIN_MS, time.ms));
    time.paused = true;
    notify('The orbit data covers 3000 BC to 3000 AD, so time stops here.');
    showTime();
  }
}
function showTime() {
  const label = RATES[Math.abs(time.notch)][1];
  $('rate').textContent = time.paused ? 'Paused' : time.notch < 0 ? 'Back ' + label : label;
  $('speed').value = time.notch;
  $('speed').setAttribute('aria-valuetext', $('rate').textContent);
  $('pause').textContent = time.paused ? '▶' : '❚❚';
  $('pause').setAttribute('aria-label', time.paused ? 'Play time' : 'Pause time');
  $('now').disabled = time.live;
  showDate();
}
function showDate() {
  if (document.activeElement === $('date')) return;
  const iso = new Date(time.ms).toISOString();
  const early = iso.startsWith('-') || iso.startsWith('+');
  $('date').value = early ? '' : iso.slice(0, 19);
  document.querySelector('.utc').textContent = early ? `${1 - new Date(time.ms).getUTCFullYear()} BC` : 'UTC';
}
$('pause').onclick = () => { time.paused = !time.paused; time.live = false; showTime(); };
$('now').onclick = () => { Object.assign(time, { live: true, paused: false, notch: 0 }); $('notice').hidden = !failed.length; showTime(); };
$('speed').oninput = (e) => { time.notch = +e.target.value; time.live = false; time.paused = false; showTime(); };
$('date').onchange = (e) => {
  const chosen = Date.parse(e.target.value + 'Z');
  if (!Number.isFinite(chosen)) return;
  time.ms = Math.min(MAX_MS, Math.max(MIN_MS, chosen));
  time.live = false;
  time.notch = 0;
  showTime();
};

// ---- Going places ---------------------------------------------------------
const OVERVIEWS = { inner: ['Inner planets', 1.75], belt: ['Asteroids', 5.7], whole: ['Whole system', 33], kuiper: ['Kuiper Belt', 50] };
const REGIONS = {
  belt: ['Real asteroids, real orbits', 'Asteroids', 'Each dot is a real asteroid, placed where its orbit puts it at this time. Tap one to see its name. Green groups are Trojans, which share Jupiter’s orbit. Red ones come close to Earth’s orbit.', ['belt', 'trojan', 'near']],
  kuiper: ['Real objects, real orbits', 'Kuiper Belt', 'Icy worlds beyond Neptune, left over from when the planets formed. Pluto is one of them. Tap a dot to see its name.', ['kuiper']],
};
let focus = space.find.sun, place = 'inner';
const rig = createCameraRig(space.camera, view, { onTap: tap });

function moveFocus(item, options) {
  const from = focus.position.clone().sub(item.position);
  focus = item;
  space.setSystem(item.body.parent ?? item.body.id);
  rig.flyTo({ from, min: item.radius * 1.12, ...options });
  // Only one asteroid that is not famous is kept at a time.
  if (picked && picked !== item.body.id) { dropPicked(); }
}
let rocks = null, picked = null;
function addRock(k) {
  const id = 'rock-' + k;
  if (byId[id]) return id;
  byId[id] = describe(rocks, k);
  space.addRock(byId[id]);
  addMarker(id);
  return id;
}
function dropPicked() {
  const at = markers.findIndex((m) => m.id === picked);
  markers.splice(at, 1)[0].element.remove();
  space.removeRock(picked);
  delete byId[picked];
  picked = null;
}
function visitRock(k) {
  const known = byId['rock-' + k], id = addRock(k);
  visit(id);
  if (!known) picked = id;
}
async function loadAsteroids() {
  const [info, bytes] = await Promise.all(['asteroids.json', 'asteroids.bin'].map(async (file) => {
    const response = await fetch('/data/' + file);
    if (!response.ok) throw new Error(file);
    return file.endsWith('json') ? response.json() : response.arrayBuffer();
  }));
  rocks = readAsteroids(info, bytes);
  // Measured shapes are a bonus: without them, asteroids are drawn as typical rocks.
  const shapeFile = await fetch('/data/shapes.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  rocks.shapes = shapeFile?.shapes ?? null;
  space.useShapes(shapeFile);
  space.addAsteroids(rocks);
  space.setTime(time.ms);
  for (const [name] of FAMOUS) {
    const k = rocks.indexOf(name);
    if (k >= 0) addRock(k);
  }
  if (REGIONS[place]) showCard();
}
const yearsAway = () => Math.abs(rocks.daysFromEpoch(time.ms)) / 365.25;
function visit(id) {
  const item = space.find[id];
  place = id;
  const reach = item.body.ring ? item.body.ring.outer / KM_PER_UNIT : item.radius;
  const options = { to: rig.fitDistance(reach, item.body.ring ? 0.9 : 0.62) };
  if (id !== 'sun') {
    // Arrive on the daylight side, a little off-centre so the shading shows its shape.
    options.yaw = Math.atan2(-item.position.x, -item.position.z) + 0.6;
    options.pitch = 0.22;
  }
  if (item.body.patchy) {
    // Arrive between the photographed side and the sunlit side, so there is something to see.
    const [lon, lat] = item.body.patchy.map(THREE.MathUtils.degToRad);
    const side = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)).applyQuaternion(item.spin.quaternion);
    side.addScaledVector(item.position.clone().normalize(), -0.7).normalize();
    options.yaw = Math.atan2(side.x, side.z);
    options.pitch = Math.asin(side.y);
  }
  moveFocus(item, options);
  showCard();
}
// Step back far enough to see a planet with all of its moons.
function family(id) {
  const reach = Math.max(...moonsOf(id).map((m) => moonDistance(m.id))) / KM_PER_UNIT;
  place = id;
  moveFocus(space.find[id], { to: rig.fitDistance(reach * 1.1, 0.95), pitch: 0.6 });
  showCard();
}
function overview(key) {
  place = key;
  moveFocus(space.find.sun, { to: rig.fitDistance((OVERVIEWS[key][1] * AU_KM) / KM_PER_UNIT, 1), pitch: 0.75 });
  showCard();
}
function addPlace(key, label, go) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.key = key;
  button.onclick = go;
  $('places').append(button);
}
for (const [key, [label]] of Object.entries(OVERVIEWS)) addPlace(key, label, () => overview(key));
for (const body of BODIES) if (!body.parent || body.id === 'moon') addPlace(body.id, body.name, () => visit(body.id));

// ---- Details --------------------------------------------------------------
const number = (n, digits = 3) => n.toLocaleString('en', { maximumSignificantDigits: digits });
const kilometres = (km) => (km >= 1e9 ? number(km / 1e9) + ' billion km' : km >= 1e6 ? number(km / 1e6) + ' million km' : number(Math.round(km), 6) + ' km');
function duration(seconds) {
  if (seconds < 60) return number(seconds, 2) + ' seconds';
  if (seconds < 7200) return number(seconds / 60, 2) + ' minutes';
  return number(seconds / 3600, 2) + ' hours';
}
const spinText = (hours) => (hours < 72 ? number(hours) + ' hours' : number(hours / 24) + ' days');
const gap = (a, b) => Math.hypot(a.km[0] - b.km[0], a.km[1] - b.km[1], a.km[2] - b.km[2]);

function showCard() {
  for (const b of $('places').children) {
    const current = b.dataset.key === place || (place !== 'moon' && b.dataset.key === (byId[place]?.parent ?? byId[place]?.home));
    b.setAttribute('aria-current', current);
    if (current) $('places').scrollTo({ left: b.offsetLeft - $('places').offsetLeft - $('places').clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' });
  }
  const body = byId[place], region = REGIONS[place];
  $('card').hidden = !body && !region;
  if (region) {
    [$('kind').textContent, $('name').textContent, $('about').textContent] = region;
    showFacts();
    showChoices(FAMOUS.filter((f) => f[1] === place && rocks).map(([name]) => [name, () => visitRock(rocks.indexOf(name))]));
  }
  if (body) {
    $('kind').textContent = body.kind;
    $('name').textContent = body.name;
    $('about').textContent = body.about;
    showFacts();
    showFamily(body);
  }
  frame();
}
function showFamily(body) {
  if (body.home) {
    const others = FAMOUS.filter((f) => f[1] === body.home).map(([name]) => [name, () => visitRock(rocks.indexOf(name)), name === body.name]);
    showChoices([['See them all', () => overview(body.home)], ...others]);
    return;
  }
  const planet = body.parent ?? body.id, moons = moonsOf(planet);
  const entries = moons.map((m) => [m.name, () => visit(m.id), m.id === place]);
  if (moons.length) entries.unshift(body.parent ? [byId[planet].name, () => visit(planet)] : [moons.length > 1 ? 'See all moons' : 'See its moon', () => family(planet)]);
  showChoices(entries);
}
function showChoices(entries) {
  $('system').hidden = !entries.length;
  $('system').replaceChildren(...entries.map(([label, go, current]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = go;
    if (current) button.setAttribute('aria-current', 'true');
    return button;
  }));
}
function showFacts() {
  if ($('card').hidden) return;
  if (REGIONS[place]) {
    const shown = rocks?.groups.filter((g) => REGIONS[place][3].includes(g.id)).reduce((sum, g) => sum + g.count, 0);
    listFacts([['Shown here', rocks ? number(shown, 6) : 'Loading…'], ...(rocks ? [['Orbits saved from JPL', new Date(rocks.retrieved).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })]] : [])]);
    return;
  }
  const body = byId[place];
  if (!body) return;
  const item = space.find[place], { sun, earth } = space.find;
  const facts = [[body.size ? 'Size' : 'Width', body.size ?? kilometres(body.radius * 2)]];
  if (body.parent && body.parent !== 'earth') facts.push(['From ' + byId[body.parent].name, kilometres(gap(item, space.find[body.parent]))]);
  if (body.id !== 'sun' && !body.parent) facts.push(['From the Sun', kilometres(gap(item, sun))]);
  if (body.id !== 'earth') facts.push(['From Earth', kilometres(gap(item, earth))]);
  if (body.id !== 'earth') facts.push(['Its light reaches us in', duration(gap(item, earth) / 299792.458)]);
  if (body.parent) facts.push(['Circles ' + byId[body.parent].name + ' in', spinText(moonPeriodDays(body.id) * 24)]);
  else if (!body.home) facts.push(['Turns once in', spinText(rotationHours(body.id))]);
  if (body.year) facts.push(['Circles the Sun in', body.year < 1000 ? number(body.year) + ' days' : number(body.year / 365.25) + ' years']);
  listFacts(facts);
}
function listFacts(facts) {
  $('facts').replaceChildren(...facts.map(([term, value]) => {
    const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = term; dd.textContent = value;
    row.append(dt, dd);
    return row;
  }));
}
// Closing the details leaves the camera where it is.
$('close').onclick = () => { $('card').hidden = true; frame(); view.focus({ preventScroll: true }); };

// ---- View options ---------------------------------------------------------
$('soft').onchange = (e) => space.setSoftLight(e.target.checked);
$('orbits').onchange = (e) => space.setOrbits(e.target.checked);
let asteroidsOn = true;
$('asteroids').onchange = (e) => { asteroidsOn = e.target.checked; };
// Say so when asteroids are hidden or doubtful because the date is too far away.
function showHint() {
  const body = byId[place];
  let text = '';
  if (rocks && asteroidsOn) {
    const away = yearsAway();
    if (body?.home && away > trustedYears(body.group)) text = 'At this date, this asteroid’s position is only a rough guess.';
    else if (place === 'belt' && away > trustedYears('belt')) text = 'Asteroids are hidden at this date, because their positions can only be trusted within 10 years of today.';
    else if (place === 'belt' && away > trustedYears('near')) text = 'Near-Earth asteroids are hidden at this date. Their positions can only be trusted within 2 years of today.';
    else if (place === 'kuiper' && away > trustedYears('kuiper')) text = 'These objects are hidden at this date, because their positions can only be trusted within 50 years of today.';
  }
  if ($('hint').textContent !== text) $('hint').textContent = text;
  $('hint').hidden = !text;
}
$('names').onchange = (e) => { $('labels').hidden = !e.target.checked; };
view.addEventListener('pointerdown', () => { $('options').open = false; $('date').blur(); });

// ---- Markers and tapping --------------------------------------------------
const PRIORITY = ['sun', 'jupiter', 'saturn', 'earth', 'mars', 'venus', 'mercury', 'uranus', 'neptune', 'pluto', 'moon', ...BODIES.filter((b) => b.parent && b.id !== 'moon').map((b) => b.id)];
const markers = [];
function addMarker(id) {
  const element = document.createElement('div'), ring = document.createElement('i'), text = document.createElement('span');
  element.className = id;
  element.style.setProperty('--tint', byId[id].color);
  text.textContent = byId[id].name;
  element.append(ring, text);
  $('labels').append(element);
  markers.push({ id, item: space.find[id], element, ring, text, width: byId[id].name.length * 7.5 + 8, x: 0, y: 0, size: 0, depth: 0, visible: false });
}
PRIORITY.forEach(addMarker);
const point = new THREE.Vector3(), eye = new THREE.Vector3();
let screen = { w: 1, h: 1 };

function placeMarkers() {
  const pixels = screen.h / 2 / Math.tan(THREE.MathUtils.degToRad(space.camera.fov / 2));
  for (const m of markers) {
    m.item.group.getWorldPosition(point);
    eye.copy(point).applyMatrix4(space.camera.matrixWorldInverse);
    m.depth = -eye.z;
    const range = eye.length();
    m.size = (m.item.radius / Math.sqrt(Math.max(1e-9, range * range - m.item.radius ** 2))) * pixels;
    point.project(space.camera);
    m.x = (point.x + 1) / 2 * screen.w;
    m.y = (1 - point.y) / 2 * screen.h;
    m.visible = m.depth > 0 && m.x > -40 && m.x < screen.w + 40 && m.y > -40 && m.y < screen.h + 40;
    // Asteroid names appear in their own view, or for the one being visited.
    const { home, group } = byId[m.id];
    if (home && m.id !== place) m.visible &&= asteroidsOn && home === place && yearsAway() < trustedYears(group);
  }
  const shown = [], boxes = [];
  const ordered = [...markers].sort((a, b) => (b.id === place) - (a.id === place));
  for (const m of ordered) {
    // Hidden behind a nearer globe, or sitting on top of a more important marker.
    if (m.visible) m.visible = !markers.some((o) => o !== m && o.visible && o.depth > 0 && o.depth < m.depth && o.size > 6 && Math.hypot(o.x - m.x, o.y - m.y) < o.size);
    if (m.visible) m.visible = !shown.some((o) => Math.hypot(o.x - m.x, o.y - m.y) < 14 + Math.max(0, o.size - 6));
    m.element.hidden = !m.visible;
    if (!m.visible) continue;
    shown.push(m);
    const top = Math.max(m.size, m.id === 'sun' ? 14 : 7) + 8;
    const box = { l: m.x - m.width / 2, r: m.x + m.width / 2, t: m.y + top, b: m.y + top + 17 };
    const clash = boxes.some((b) => box.l < b.r && box.r > b.l && box.t < b.b && box.b > b.t);
    const large = m.size > 60;
    m.text.hidden = clash || large;
    if (!clash && !large) boxes.push(box);
    m.ring.hidden = m.size > 6;
    m.text.style.top = top + 'px';
    m.element.classList.toggle('chosen', m.id === place);
    m.element.style.transform = `translate(${m.x}px, ${m.y}px)`;
  }
}
function tap(x, y) {
  let best = null, score = Infinity;
  for (const m of markers) {
    if (!m.visible) continue;
    const miss = Math.hypot(m.x - x, m.y - y) - Math.max(0, m.size);
    if (miss < 24 && miss < score) { best = m; score = miss; }
  }
  if (best) { visit(best.id); return; }
  const k = rocks ? space.rockAt(x, y, screen.w, screen.h, 16) : -1;
  if (k >= 0) visitRock(k);
}

// ---- Drawing --------------------------------------------------------------
let shift = 0, shiftGoal = 0;
function frame() {
  // On a phone the details cover the lower part, so centre the view in what is left.
  const covered = !$('card').hidden && screen.w < 760 && screen.h > 520;
  shiftGoal = covered ? (screen.h - $('card').getBoundingClientRect().top) / 2 - 20 : Math.min(60, screen.h * 0.08);
}
function resize() {
  screen = { w: window.innerWidth, h: window.innerHeight };
  space.resize(screen.w, screen.h);
  frame();
}
window.addEventListener('resize', resize);

let last = performance.now(), drawn = 0, told = 0;
function loop(now) {
  requestAnimationFrame(loop);
  // When nothing is moving quickly, draw less often to spare the phone's battery.
  const idle = !rig.busy && Math.abs(rate()) <= 1 && Math.abs(shiftGoal - shift) < 0.5;
  if (idle && now - drawn < 60) return;
  drawn = now;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  advance(dt);
  space.setTime(time.ms);
  space.world.position.copy(focus.position).negate();
  shift += (shiftGoal - shift) * (1 - Math.exp(-dt * 6));
  space.camera.setViewOffset(screen.w, screen.h, 0, shift, screen.w, screen.h);
  rig.update(now, dt);
  // Close to a world, other orbits step back. Moon paths show only near their own planet.
  const planet = space.find[focus.body.parent ?? focus.body.id], moons = moonsOf(planet.body.id);
  const reach = moons.length ? Math.max(...moons.map((m) => moonDistance(m.id))) / KM_PER_UNIT : 1;
  space.fadeOrbits(focus.body.id, THREE.MathUtils.clamp(rig.distance / planet.radius / 400, 0.16, 1), moons.length ? THREE.MathUtils.clamp(2 - rig.distance / (reach * 10), 0, 1) : 0);
  const au = rig.distance * KM_PER_UNIT / AU_KM;
  space.showClouds(asteroidsOn, THREE.MathUtils.smoothstep(au, 0.3, 2) * (1 - 0.7 * THREE.MathUtils.smoothstep(au, 30, 110)), THREE.MathUtils.smoothstep(au, 15, 60));
  space.render(now / 1000);
  placeMarkers();
  if (now - told > 250) { told = now; showDate(); showFacts(); showHint(); }
}

resize();
space.setTime(time.ms);
showTime();
overview('inner');
requestAnimationFrame(loop);
loadAsteroids().catch(() => notify('The asteroids did not load. Everything else still works.'));
if (import.meta.env.DEV) window.atlas = { space, rig, time, visit, visitRock, family, overview, markers, rocks: () => rocks };
