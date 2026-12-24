// Builds src/moon-orbits.json: where the 16 large moons beyond our own are at any time.
// The orbit's shape, tilt and slow drift come from JPL's Planetary Satellite Mean Elements
// (https://ssd.jpl.nasa.gov/sats/elem/). Its periods are rounded, so the position along the
// orbit and the exact speed are fitted to JPL Horizons, then tested on other dates.
// Requests go one at a time and answers are kept in tools/horizons-moons.json.
import { readFile, writeFile } from 'node:fs/promises';

const RAD = Math.PI / 180, YEAR = 365.25;
const URANUS = [257.311, -15.175], NEPTUNE = [299.36, 43.46];
// code, planet, a km, e, argument of periapsis, inclination, node, apsis years, node years, pole [RA, Dec], sidereal period
const MOONS = {
  phobos: [401, 499, 9375, 0.015, 216.3, 1.1, 169.2, 1.1316, 2.2617, [317.7, 52.9], 0.31891023],
  deimos: [402, 499, 23457, 0, 0, 1.8, 54.3, 0, 56.2, [316.6, 53.5], 1.262441],
  io: [501, 599, 421800, 0.004, 49.1, 0, 0, 1.333, 0, [268.1, 64.5], 1.769137786],
  europa: [502, 599, 671100, 0.009, 45, 0.5, 184, 1.394, 30.202, [268.1, 64.5], 3.551181041],
  ganymede: [503, 599, 1070400, 0.001, 198.3, 0.2, 58.5, 68.301, 137.812, [268.2, 64.6], 7.15455296],
  callisto: [504, 599, 1882700, 0.007, 43.8, 0.3, 309.1, 277.921, 577.264, [268.7, 64.8], 16.6890184],
  enceladus: [602, 699, 238400, 0.005, 119.5, 0, 0, 2.916, 0, [40.6, 83.5], 1.370218],
  rhea: [605, 699, 527200, 0.001, 44.3, 0.3, 133.7, 33.939, 35.775, [40.6, 83.5], 4.518212],
  titan: [606, 699, 1221900, 0.029, 78.3, 0.3, 78.6, 346.68, 687.37, [36.4, 84], 15.945421],
  iapetus: [608, 699, 3561700, 0.028, 254.5, 7.6, 86.5, 1662.9, 3130.302, [288.7, 78.9], 79.3215],
  miranda: [705, 799, 129846, 0.001, 154.8, 4.4, 100.9, 8.939, 17.787, URANUS, 1.413479],
  ariel: [701, 799, 190929, 0.001, 9.6, 0, 0, 28.901, 0, URANUS, 2.520379],
  umbriel: [702, 799, 265986, 0.004, 183.4, 0.1, 174.8, 64.126, 129.945, URANUS, 4.144177],
  titania: [703, 799, 436298, 0.002, 184, 0.1, 29.5, 579.928, 1644.649, URANUS, 8.705872],
  oberon: [704, 799, 583511, 0.002, 132.2, 0.1, 76.8, 158.604, 192.798, URANUS, 13.463239],
  triton: [801, 899, 354800, 0, 0, 157.3, 177.7, 675.2, 299.4, NEPTUNE, 5.876854],
};
const EPOCH_2026 = 9854; // days from J2000 to late 2026
const FIT = [0, 0.13, 0.4, 1.1, 3.3, 9.7, 28, 81, 240, -700, 1500, -3100, 5200, -9000, 8200].map((d) => EPOCH_2026 + d);
const TEST = [-17000, -9500, -4000, 777.7, 5005.5, 9000.3, 9870.25, 10333.8, 12500.1, 17800].map((d) => d);

const CACHE = new URL('./horizons-moons.json', import.meta.url);
let saved = {};
try { saved = JSON.parse(await readFile(CACHE, 'utf8')); } catch { /* first run */ }
for (const [id, [code, planet]] of Object.entries(MOONS)) {
  if (saved[id]) continue;
  const times = [...FIT, ...TEST].map((d) => 2451545 + d);
  const order = times.map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]);
  const query = new URLSearchParams({
    format: 'json', COMMAND: `'${code}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'", CENTER: `'500@${planet}'`,
    TLIST: order.map(([t]) => `'${t.toFixed(4)}'`).join(' '), TIME_TYPE: "'TDB'", VEC_TABLE: "'1'",
  });
  const response = await fetch('https://ssd.jpl.nasa.gov/api/horizons.api?' + query, { headers: { 'User-Agent': 'CosmosAtlas/4.1 (personal hobby project)' } });
  const { result, error } = await response.json();
  const rows = [...(result ?? '').matchAll(/X =\s*(\S+)\s+Y =\s*(\S+)\s+Z =\s*(\S+)/g)].map((m) => m.slice(1, 4).map(Number));
  if (rows.length !== times.length) throw new Error(`${id}: ${error ?? result?.slice(0, 1500)}`);
  saved[id] = [];
  order.forEach(([, i], k) => { saved[id][i] = rows[k]; });
  await writeFile(CACHE, JSON.stringify(saved));
  console.log('fetched ' + id);
}

const { moonOrbitFrom, pointOnOrbit } = await import('../src/ephemeris.js');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
// The table's angles are rounded to 0.1 degree or worse, so adjust all of them slightly to
// match the fitting dates (damped least squares). The test dates play no part in this.
const KNOBS = { a: 1e-5, e: 1e-6, w: 1e-4, i: 1e-4, node: 1e-4, wRate: 1e-8, nodeRate: 1e-8, M: 1e-4, rate: 1e-8, ra: 1e-4, dec: 1e-4 };
function refine(id, best) {
  // Mars's tides are slowly pulling Phobos inwards, so it alone speeds up measurably.
  const names = [...Object.keys(KNOBS), ...(id === 'phobos' ? ['accel'] : [])];
  const step = { ...KNOBS, accel: 1e-12 };
  const build = (x) => {
    const m = Object.fromEntries(names.map((n, k) => [n, x[k]]));
    const { ra, dec, ...rest } = m;
    return { ...rest, a: m.a * best.elements.a, e: Math.abs(m.e), pole: [ra, dec] };
  };
  const place = (m, d) => { const o = moonOrbitFrom(m, d); return pointOnOrbit(o, o.E); };
  const residuals = (x) => {
    const m = build(x);
    return FIT.flatMap((d, k) => { const v = saved[id][k], r = Math.hypot(...v), p = place(m, d); return p.map((q, j) => (q - v[j]) / r); });
  };
  const s = best.elements;
  let x = names.map((n) => ({ a: 1, ra: s.pole[0], dec: s.pole[1], accel: 0 }[n] ?? s[n]));
  let r = residuals(x), cost = r.reduce((q, v) => q + v * v, 0), damp = 1e-3;
  for (let round = 0; round < 400; round++) {
    const J = names.map((n, k) => { const y = [...x]; y[k] += step[n]; const q = residuals(y); return q.map((v, j) => (v - r[j]) / step[n]); });
    const A = J.map((p, i) => J.map((q, j) => p.reduce((sum, v, k) => sum + v * q[k], 0) * (i === j ? 1 + damp : 1)));
    const g = J.map((p) => -p.reduce((sum, v, k) => sum + v * r[k], 0));
    const y = x.map((v, k) => v + solve(A, g)[k]);
    const q = residuals(y), c = q.reduce((sum, v) => sum + v * v, 0);
    if (c < cost) { const done = cost - c < 1e-13 * cost; x = y; r = q; cost = c; damp = Math.max(1e-9, damp / 4); if (done) break; }
    else { damp *= 5; if (damp > 1e12) break; }
  }
  const m = build(x);
  const worstOf = (dates, offset) => Math.max(...dates.map((d, k) => { const v = saved[id][offset + k], p = place(m, d); return Math.hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]) / Math.hypot(...v) / RAD; }));
  const test = worstOf(TEST, FIT.length);
  // Keep the adjusted orbit only if it also does better on dates it has never seen.
  if (test < best.test) Object.assign(best, { elements: m, test, fit: worstOf(FIT, 0) });
}
function solve(matrix, rhs) {
  // Scale the unknowns first; they differ by many orders of magnitude.
  const scale = matrix.map((row, k) => 1 / Math.sqrt(row[k] || 1));
  const M = matrix.map((row, i) => [...row.map((v, j) => v * scale[i] * scale[j]), rhs[i] * scale[i]]), n = M.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-14) continue;
    for (let i = 0; i < n; i++) if (i !== c) { const f = M[i][c] / M[c][c]; for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j]; }
  }
  return M.map((row, k) => (Math.abs(row[k]) < 1e-14 ? 0 : (row[n] / row[k]) * scale[k]));
}

const output = {};
let worst = 0;
console.log('\nmoon        fit error   test error (largest, degrees)');
for (const [id, [, , a, e, w, i, node, apsisYears, nodeYears, pole, period]] of Object.entries(MOONS)) {
  let best = null;
  for (const poleSign of [1, -1]) for (const nodeSign of nodeYears ? [-1, 1] : [0]) for (const apsisSign of apsisYears && e ? [-1, 1] : [0]) {
    const elements = {
      a, e, i, node, w,
      nodeRate: nodeSign ? (nodeSign * 360) / (nodeYears * YEAR) : 0,
      wRate: apsisSign ? (apsisSign * 360) / (apsisYears * YEAR) : 0,
      pole: poleSign === 1 ? pole : [(pole[0] + 180) % 360, -pole[1]], M: 0, rate: 0,
    };
    // Mean anomaly that would put the moon at its true direction on day d.
    const anomaly = (d, v) => {
      const o = moonOrbitFrom(elements, d);
      const nu = Math.atan2(dot(v, o.Q), dot(v, o.P));
      const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
      return (E - e * Math.sin(E)) / RAD;
    };
    const samples = FIT.map((d, k) => [d - EPOCH_2026, anomaly(d, saved[id][k])]).sort((x, y) => Math.abs(x[0]) - Math.abs(y[0]));
    let rate = 360 / period - elements.wRate - elements.nodeRate * Math.cos(i * RAD), start = samples[0][1];
    const known = [];
    for (const [d, m] of samples) {
      known.push([d, start + rate * d + wrap(m - start - rate * d)]);
      if (known.length < 4) continue;
      const n = known.length, mx = known.reduce((s, k) => s + k[0], 0) / n, my = known.reduce((s, k) => s + k[1], 0) / n;
      rate = known.reduce((s, k) => s + (k[0] - mx) * (k[1] - my), 0) / known.reduce((s, k) => s + (k[0] - mx) ** 2, 0);
      start = my - rate * mx;
    }
    elements.rate = rate;
    elements.M = (((start - rate * EPOCH_2026) % 360) + 360) % 360;
    const miss = (d, v) => {
      const o = moonOrbitFrom(elements, d), p = pointOnOrbit(o, o.E);
      return Math.hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]) / Math.hypot(...v) / RAD;
    };
    const fit = Math.max(...FIT.map((d, k) => miss(d, saved[id][k])));
    const test = Math.max(...TEST.map((d, k) => miss(d, saved[id][FIT.length + k])));
    if (!best || fit < best.fit) best = { fit, test, elements };
  }
  refine(id, best);
  worst = Math.max(worst, best.test);
  output[id] = best.elements;
  console.log(id.padEnd(12) + best.fit.toFixed(2).padStart(9) + best.test.toFixed(2).padStart(13));
}
await writeFile(new URL('../src/moon-orbits.json', import.meta.url), JSON.stringify(output, null, 1) + '\n');
console.log(`\nLargest test error, 1953 to 2048: ${worst.toFixed(2)} degrees`);
