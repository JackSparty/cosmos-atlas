// Downloads real asteroid orbits from JPL's Small-Body Database and saves them for the app.
// Run it again now and then to pick up new discoveries and improved orbits.
// JPL's rules: one request at a time, no needless repeats. This makes about six requests.
import { writeFile } from 'node:fs/promises';

const API = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api';
const FIELDS = ['pdes', 'name', 'epoch', 'a', 'e', 'i', 'om', 'w', 'ma', 'H', 'diameter'];
const GAUSS = 0.01720209895 * (180 / Math.PI); // degrees per day at 1 au

// JPL sorts by H, so each group holds its intrinsically brightest members: broadly, the largest.
const GROUPS = [
  { id: 'belt', query: { 'sb-class': 'IMB,MBA,OMB' }, limit: 10600, keep: 10000 },
  { id: 'trojan', query: { 'sb-class': 'TJN' }, limit: 1500 },
  { id: 'near', query: { 'sb-group': 'neo', 'sb-kind': 'a' }, limit: 2000 },
  { id: 'kuiper', query: { 'sb-class': 'TNO' }, limit: 1500 },
];
// Well-known near-Earth asteroids too small to make the list by brightness.
const EXTRA = ['99942', '101955', '162173', '25143', '65803'];

async function ask(query) {
  const response = await fetch(API + '?' + new URLSearchParams({ fields: FIELDS.join(','), 'full-prec': 'true', ...query }), { headers: { 'User-Agent': 'CosmosAtlas/4.2 (personal hobby project)' } });
  const body = await response.json();
  if (!response.ok || !body.data) throw new Error(`JPL answered ${response.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body.data.map((row) => Object.fromEntries(FIELDS.map((f, k) => [f, row[k]])));
}

// JPL's list keeps an old orbit for a few famous asteroids; ask Horizons for today's.
async function currentOrbit(pdes) {
  const query = new URLSearchParams({
    format: 'json', COMMAND: `'${pdes};'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'ELEMENTS'", CENTER: "'500@10'",
    TLIST: `'${reference}'`, TIME_TYPE: "'TDB'", OUT_UNITS: "'AU-D'", REF_PLANE: "'ECLIPTIC'",
  });
  const { result, error } = await (await fetch('https://ssd.jpl.nasa.gov/api/horizons.api?' + query, { headers: { 'User-Agent': 'CosmosAtlas/4.2 (personal hobby project)' } })).json();
  const block = result?.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!block) throw new Error(`Horizons, ${pdes}: ${error ?? result?.slice(0, 800)}`);
  const read = (key) => block.match(new RegExp(`(?:^|\\s)${key}\\s*=\\s*(\\S+)`))[1];
  console.log('        current orbit from Horizons for ' + pdes);
  return { epoch: reference, a: read('A'), e: read('EC'), i: read('IN'), om: read('OM'), w: read('W'), ma: read('MA') };
}

const reference = Math.floor(Date.now() / 86400000) + 2440587.5; // all orbits are moved to today
const rows = [];
for (const group of GROUPS) {
  const found = await ask({ ...group.query, sort: 'H', limit: group.limit });
  if (group.id === 'near') {
    const have = new Set(found.map((r) => r.pdes)), missing = EXTRA.filter((p) => !have.has(p));
    if (missing.length) found.push(...await ask({ 'sb-cdata': JSON.stringify({ OR: missing.map((p) => `pdes|EQ|${p}`) }) }));
  }
  for (const r of found) if (EXTRA.includes(r.pdes) && Math.abs(reference - r.epoch) > 400) Object.assign(r, await currentOrbit(r.pdes));
  // Leave out entries with no brightness, and orbits so old that the object may be lost.
  // The Kuiper Belt moves slowly, so older orbits there still hold. Pluto is already in the app.
  const oldest = group.id === 'kuiper' ? 6000 : 1500;
  const good = found.filter((r) => [r.epoch, r.a, r.e, r.i, r.om, r.w, r.ma, r.H].every((v) => v !== null && Number.isFinite(+v))
    && +r.e < 0.99 && +r.a > 0 && Math.abs(reference - r.epoch) < oldest && r.pdes !== '134340').slice(0, group.keep);
  console.log(`${group.id.padEnd(8)}${good.length} asteroids, H up to ${Math.max(...good.map((r) => +r.H))}, ${good.filter((r) => r.diameter).length} with a measured size`);
  rows.push(...good.map((r) => ({ ...r, group: group.id })));
}

const COLUMNS = ['a', 'e', 'i', 'node', 'w', 'M', 'H', 'diameter'];
const data = new Float32Array(rows.length * COLUMNS.length);
rows.forEach((r, k) => {
  const M = (+r.ma + (GAUSS / (+r.a) ** 1.5) * (reference - r.epoch)) % 360;
  data.set([+r.a, +r.e, +r.i, +r.om, +r.w, (M + 360) % 360, +r.H, +r.diameter || 0], k * COLUMNS.length);
});
const epochs = rows.map((r) => +r.epoch);
const out = new URL('../public/data/', import.meta.url);
await writeFile(new URL('asteroids.bin', out), Buffer.from(data.buffer));
await writeFile(new URL('asteroids.json', out), JSON.stringify({
  source: 'NASA/JPL Small-Body Database', retrieved: new Date().toISOString().slice(0, 10), reference, columns: COLUMNS,
  groups: GROUPS.map(({ id }) => ({ id, first: rows.findIndex((r) => r.group === id), count: rows.filter((r) => r.group === id).length })),
  names: rows.map((r) => (r.name ? (/^\d+$/.test(r.pdes) ? `${r.pdes} ${r.name}` : r.name) : r.pdes)),
}));
console.log(`saved ${rows.length} asteroids; JPL's orbits are dated JD ${Math.min(...epochs)} to ${Math.max(...epochs)}`);
