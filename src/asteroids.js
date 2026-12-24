// Real asteroids from JPL, saved by tools/fetch-asteroids.mjs.
// Each follows its own ellipse. The planets' pull is not included, so positions slowly drift
// from the truth. tools/check-asteroids.mjs measures by how much.
import { AU_KM, daysSinceJ2000, orbitFrom } from './ephemeris.js';

const J2000_JD = 2451545;
const GAUSS = 0.01720209895 * (180 / Math.PI); // degrees per day at 1 au
// How far from the download date to trust them. A close pass by the Earth can change a near-Earth
// asteroid's orbit completely, as it will for Apophis in April 2029.
export const trustedYears = (group) => ({ near: 2, kuiper: 50 }[group] ?? 10);

// How each one is drawn. NASA's measured shapes are in public/data/shapes.json (tools/fetch-shapes.mjs).
export const ROUND_KM = 400; // from about this width, a body's own gravity pulls it nearly round
// Haumea's measured proportions in km, from the 2017 occultation (Ortiz et al., Nature 550).
const EGGS = { Haumea: [2322, 1704, 1026] };
export const ROCK_SHAPES = 7;
const SHAPE_NOTES = {
  real: ' Its shape is NASA’s model made from real measurements, scaled to its size. Which way it is turned is not shown.',
  egg: ' It is drawn with its measured egg shape. Which way it is turned is not shown.',
  round: ' It is big enough for its own gravity to have pulled it nearly round, so it is drawn as a ball.',
  rock: ' Its real shape has not been measured, so it is drawn as a typical rocky shape of about the right size.',
};
// Well-known ones, always listed by name. `home` is the view that lists them.
export const FAMOUS = [
  ['Ceres', 'belt', 'The largest object in the asteroid belt, and a dwarf planet.', 'Dwarf planet'],
  ['Vesta', 'belt', 'The second-heaviest object in the belt. Some meteorites found on Earth were knocked off it.'],
  ['Pallas', 'belt', 'A large asteroid on a steeply tilted orbit.'],
  ['Hygiea', 'belt', 'One of the four largest asteroids, dark and nearly round.'],
  ['Psyche', 'belt', 'An unusually metal-rich asteroid, and the target of NASA’s Psyche spacecraft.'],
  ['Eros', 'belt', 'The first asteroid a spacecraft orbited and landed on, in 2000 and 2001.'],
  ['Apophis', 'belt', 'It will pass closer to Earth than our TV satellites on 13 April 2029, and will miss us safely.'],
  ['Bennu', 'belt', 'NASA’s OSIRIS-REx brought back pieces of it in 2023.'],
  ['Ryugu', 'belt', 'Japan’s Hayabusa2 brought back pieces of it in 2020.'],
  ['Itokawa', 'belt', 'The first asteroid ever sampled, by Japan’s Hayabusa.'],
  ['Eris', 'kuiper', 'A dwarf planet slightly smaller than Pluto but heavier. Its discovery led to Pluto being reclassified.', 'Dwarf planet'],
  ['Haumea', 'kuiper', 'A dwarf planet that spins so fast it is stretched into an egg shape.', 'Dwarf planet'],
  ['Makemake', 'kuiper', 'A bright, icy dwarf planet beyond Pluto.', 'Dwarf planet'],
];
const KINDS = { belt: 'Asteroid in the main belt', trojan: 'Trojan asteroid, sharing Jupiter’s orbit', near: 'Near-Earth asteroid', kuiper: 'Kuiper Belt object' };
export const ROCK_COLOURS = { belt: '#c9b08a', trojan: '#9cc49a', near: '#ff8a70', kuiper: '#9dbbe6' };

// Describes asteroid number k the way bodies.js describes a planet.
export function describe(rocks, k) {
  const el = rocks.get(k), group = rocks.groupOf(k);
  const name = rocks.names[k].replace(/^\d+ (?=[^\d])/, '');
  const egg = EGGS[name], width = egg ? { km: Math.cbrt(egg[0] * egg[1] * egg[2]), measured: true } : asteroidWidth(el);
  const famous = FAMOUS.find((f) => f[0] === name);
  const shape = rocks.shapes?.[rocks.names[k]] ? { kind: 'real', key: rocks.names[k] }
    : egg ? { kind: 'egg', axes: egg }
    : width.km >= ROUND_KM ? { kind: 'round' }
    : { kind: 'rock', variant: k % ROCK_SHAPES };
  const size = width.km >= 10 ? Math.round(width.km) : +width.km.toPrecision(2);
  return {
    id: 'rock-' + k, name, rock: k, shape, elements: el, group, home: famous?.[1] ?? (group === 'kuiper' ? 'kuiper' : 'belt'),
    kind: famous?.[3] ?? KINDS[group], radius: width.km / 2, color: ROCK_COLOURS[group], year: 360 / el.rate,
    size: egg ? egg.map((d) => d.toLocaleString('en')).join(' × ') + ' km' : `${width.measured ? '' : 'roughly '}${size.toLocaleString('en')} km`, estimated: !width.measured,
    about: (famous?.[2] ?? 'Asteroids are rarely round, and few have been seen up close.') + SHAPE_NOTES[shape.kind] + (width.measured ? '' : ' Its size is estimated from its brightness.'),
  };
}

export function readAsteroids(info, buffer) {
  const values = new Float32Array(buffer), width = info.columns.length;
  const count = values.length / width;
  const epoch = info.reference - J2000_JD;
  const get = (k) => {
    const [a, e, i, node, w, M, H, diameter] = values.subarray(k * width, (k + 1) * width);
    return { a, e, i, node, w, M, H, diameter, rate: GAUSS / a ** 1.5 };
  };
  return {
    count, epoch, get, shapes: null, groups: info.groups, names: info.names, retrieved: info.retrieved,
    groupOf: (k) => info.groups.find((g) => k >= g.first && k < g.first + g.count).id,
    indexOf: (name) => info.names.findIndex((n) => n === name || n.replace(/^\d+ /, '') === name),
    daysFromEpoch: (ms) => daysSinceJ2000(ms) - epoch,
  };
}

export function asteroidOrbit(el, days) {
  return orbitFrom(el.a * AU_KM, el.e, el.i, el.node, el.w, el.M + el.rate * days);
}

// Width in km: measured where JPL has it, otherwise estimated from brightness assuming
// a typical surface that reflects 14 percent of the light.
export function asteroidWidth(el) {
  if (el.diameter) return { km: el.diameter, measured: true };
  return { km: (1329 / Math.sqrt(0.14)) * 10 ** (-el.H / 5), measured: false };
}
