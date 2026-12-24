// Compares our calculated positions with JPL Horizons and checks the Earth's rotation.
// JPL asks for one request at a time and no needless repeats, so answers are kept in
// tools/horizons-reference.json. Delete that file to fetch fresh ones.
import { readFile, writeFile } from 'node:fs/promises';
import { heliocentric, moonFromEarth, bodyAxes } from '../src/ephemeris.js';

const CACHE = new URL('./horizons-reference.json', import.meta.url);
const CODES = { mercury: 199, venus: 299, earth: 399, mars: 499, jupiter: 599, saturn: 699, uranus: 799, neptune: 899, pluto: 999, moon: 301 };
const DATES = ['1950-01-01', '2026-12-24', '2049-06-01'];

let reference;
try {
  reference = JSON.parse(await readFile(CACHE, 'utf8'));
} catch {
  reference = {};
  for (const [id, code] of Object.entries(CODES)) {
    const jd = DATES.map((d) => Date.parse(d + 'T00:00:00Z') / 86400000 + 2440587.5);
    const query = new URLSearchParams({
      format: 'json', COMMAND: `'${code}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'",
      CENTER: id === 'moon' ? "'500@399'" : "'500@10'", TLIST: jd.map((v) => `'${v}'`).join(' '), TIME_TYPE: "'UT'", VEC_TABLE: "'1'",
    });
    const response = await fetch('https://ssd.jpl.nasa.gov/api/horizons.api?' + query, { headers: { 'User-Agent': 'CosmosAtlas/4.0 (personal hobby project)' } });
    const { result, error } = await response.json();
    const rows = [...(result ?? '').matchAll(/X =\s*(\S+)\s+Y =\s*(\S+)\s+Z =\s*(\S+)/g)].map((m) => m.slice(1, 4).map(Number));
    if (rows.length !== DATES.length) throw new Error(`${id}: ${error ?? result.slice(0, 1500)}`);
    reference[id] = rows;
  }
  await writeFile(CACHE, JSON.stringify(reference, null, 1));
}

let worst = 0;
console.log('Angle between our position and JPL Horizons, in degrees\n');
console.log('body'.padEnd(10) + DATES.map((d) => d.padStart(13)).join(''));
for (const [id, rows] of Object.entries(reference)) {
  const errors = rows.map((v, i) => {
    const ms = Date.parse(DATES[i] + 'T00:00:00Z');
    const p = id === 'moon' ? moonFromEarth(ms) : heliocentric(id, ms);
    const miss = Math.hypot(...p.map((x, k) => x - v[k])) / Math.hypot(...v);
    return (miss * 180) / Math.PI;
  });
  worst = Math.max(worst, ...errors);
  console.log(id.padEnd(10) + errors.map((e) => e.toFixed(3).padStart(13)).join(''));
}

// At 12:00 UTC the Sun must stand near longitude 0 (within about 4 degrees, the equation of time).
const noon = Date.parse('2026-12-24T12:00:00Z');
const toSun = heliocentric('earth', noon).map((v) => -v);
const { pole, meridian } = bodyAxes('earth', noon);
const east = [pole[1] * meridian[2] - pole[2] * meridian[1], pole[2] * meridian[0] - pole[0] * meridian[2], pole[0] * meridian[1] - pole[1] * meridian[0]];
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const lon = (Math.atan2(dot(toSun, east), dot(toSun, meridian)) * 180) / Math.PI;
const lat = (Math.asin(dot(toSun, pole) / Math.hypot(...toSun)) * 180) / Math.PI;
console.log(`\nSun overhead at 12:00 UTC today: longitude ${lon.toFixed(2)}, latitude ${lat.toFixed(2)} (expected near 0 and -23.4)`);

const ok = worst < 1 && Math.abs(lon) < 4.5 && Math.abs(lat + 23.4) < 0.2;
console.log(ok ? '\nPASS' : '\nFAIL');
process.exit(ok ? 0 : 1);
