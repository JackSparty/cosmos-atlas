// Compares our asteroid positions with JPL Horizons at growing distances from today.
// One request at a time; answers are kept in tools/horizons-asteroids.json.
import { readFile, writeFile } from 'node:fs/promises';
import { pointOnOrbit } from '../src/ephemeris.js';
import { readAsteroids, asteroidOrbit } from '../src/asteroids.js';

const data = new URL('../public/data/', import.meta.url);
const info = JSON.parse(await readFile(new URL('asteroids.json', data), 'utf8'));
const bytes = await readFile(new URL('asteroids.bin', data));
const rocks = readAsteroids(info, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

const YEARS = [-50, -20, -10, -5, -1, 0, 1, 2, 5, 10, 20];
const SAMPLE = ['1 Ceres', '4 Vesta', '16 Psyche', '624 Hektor', '433 Eros', '99942 Apophis', '101955 Bennu', '162173 Ryugu', '136199 Eris'];
for (const share of [0.3, 0.6, 0.9]) SAMPLE.push(info.names.slice(0, 9000).filter((n) => /^\d+ /.test(n)).at(Math.floor(-share * 1000)));

const CACHE = new URL('./horizons-asteroids.json', import.meta.url);
let saved = {};
try { saved = JSON.parse(await readFile(CACHE, 'utf8')); } catch { /* first run */ }
if (saved.reference !== info.reference) saved = { reference: info.reference };
console.log('Angle between our position and JPL Horizons, in degrees, by years from today\n');
console.log('asteroid'.padEnd(20) + YEARS.map((y) => String(y).padStart(8)).join(''));
let near = 0;
for (const name of SAMPLE) {
  if (!saved[name]) {
    const query = new URLSearchParams({
      format: 'json', COMMAND: `'${name.split(' ')[0]};'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'", CENTER: "'500@10'",
      TLIST: YEARS.map((y) => `'${(info.reference + y * 365.25).toFixed(3)}'`).join(' '), TIME_TYPE: "'TDB'", VEC_TABLE: "'1'",
    });
    const response = await fetch('https://ssd.jpl.nasa.gov/api/horizons.api?' + query, { headers: { 'User-Agent': 'CosmosAtlas/4.2 (personal hobby project)' } });
    const { result, error } = await response.json();
    const rows = [...(result ?? '').matchAll(/X =\s*(\S+)\s+Y =\s*(\S+)\s+Z =\s*(\S+)/g)].map((m) => m.slice(1, 4).map(Number));
    if (rows.length !== YEARS.length) throw new Error(`${name}: ${error ?? result?.slice(0, 1500)}`);
    saved[name] = rows;
    await writeFile(CACHE, JSON.stringify(saved));
  }
  const el = rocks.get(rocks.indexOf(name));
  const errors = YEARS.map((y, k) => {
    const o = asteroidOrbit(el, y * 365.25), p = pointOnOrbit(o, o.E), v = saved[name][k];
    const miss = (Math.hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]) / Math.hypot(...v)) * (180 / Math.PI);
    if (Math.abs(y) <= 1) near = Math.max(near, miss);
    return miss;
  });
  console.log(name.padEnd(20) + errors.map((e) => e.toFixed(2).padStart(8)).join(''));
}
console.log(`\nLargest error within a year of today: ${near.toFixed(2)} degrees`);
process.exit(near < 1 ? 0 : 1);
