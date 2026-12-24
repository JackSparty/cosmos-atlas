// Downloads the surface maps and the bright-star list once, and saves them in public/.
// The app only ever reads these saved copies. Files already present are skipped.
import { access, writeFile } from 'node:fs/promises';

const root = new URL('../public/', import.meta.url);
const exists = (url) => access(url).then(() => true, () => false);
const MAPS = {
  'sun.jpg': '2k_sun.jpg', 'mercury.jpg': '2k_mercury.jpg', 'venus.jpg': '2k_venus_atmosphere.jpg',
  'earth.jpg': '2k_earth_daymap.jpg', 'earth-night.jpg': '2k_earth_nightmap.jpg', 'earth-clouds.jpg': '2k_earth_clouds.jpg',
  'moon.jpg': '2k_moon.jpg', 'mars.jpg': '2k_mars.jpg', 'jupiter.jpg': '2k_jupiter.jpg', 'saturn.jpg': '2k_saturn.jpg',
  'saturn-ring.png': '2k_saturn_ring_alpha.png', 'uranus.jpg': '2k_uranus.jpg', 'neptune.jpg': '2k_neptune.jpg',
};
const sources = Object.entries(MAPS).map(([file, name]) => [file, 'https://www.solarsystemscope.com/textures/download/' + name]);
sources.push(['pluto.jpg', 'https://images-assets.nasa.gov/image/PIA11707/PIA11707~large.jpg']);

const MOON_MAPS = {
  phobos: 'mar1kuu2', deimos: 'mar2kuu2', io: 'jup1vss2', europa: 'jup2vss2', ganymede: 'jup3vss2', callisto: 'jup4vss2',
  enceladus: 'sat2vss2', rhea: 'sat5vss2', iapetus: 'sat8vss2', miranda: 'ura5vuu2', ariel: 'ura1vuu2', umbriel: 'ura2vuu2',
  titania: 'ura3vuu2', oberon: 'ura4vuu2', triton: 'nep1vuu2',
};
for (const [id, name] of Object.entries(MOON_MAPS)) sources.push([id + '.jpg', `https://maps.jpl.nasa.gov/tmaps/pix/${name}.jpg`]);
sources.push(['titan.jpg', 'https://images-assets.nasa.gov/image/PIA19658/PIA19658~large.jpg']);

for (const [file, url] of sources) {
  const target = new URL('textures/' + file, root);
  if (await exists(target)) { console.log('kept   ' + file); continue; }
  const response = await fetch(url);
  const bytes = Buffer.from(await response.arrayBuffer());
  const isImage = bytes.subarray(0, 2).toString('hex') === 'ffd8' || bytes.subarray(1, 4).toString() === 'PNG';
  if (!response.ok || !isImage) throw new Error(`${file}: HTTP ${response.status}, not an image`);
  await writeFile(target, bytes);
  console.log(`saved  ${file}  ${(bytes.length / 1024).toFixed(0)} KB`);
}

const starFile = new URL('data/stars.json', root);
if (await exists(starFile)) {
  console.log('kept   stars.json');
} else {
  const query = 'SELECT ra, dec, phot_g_mean_mag, bp_rp FROM gaiadr3.gaia_source WHERE phot_g_mean_mag < 6.5 ORDER BY phot_g_mean_mag';
  const response = await fetch('https://gea.esac.esa.int/tap-server/tap/sync', {
    method: 'POST', body: new URLSearchParams({ REQUEST: 'doQuery', LANG: 'ADQL', FORMAT: 'csv', QUERY: query }),
  });
  const text = await response.text();
  const rows = text.trim().split(/\r?\n/);
  if (!response.ok || !rows[0].startsWith('ra,dec')) throw new Error('Gaia: ' + text.slice(0, 300));
  // A star without a measured colour keeps null; the app then draws it white.
  const stars = rows.slice(1).map((row) => {
    const [ra, dec, mag, colour] = row.split(',');
    return [+(+ra).toFixed(4), +(+dec).toFixed(4), +(+mag).toFixed(2), Number.isFinite(parseFloat(colour)) ? +(+colour).toFixed(2) : null];
  });
  await writeFile(starFile, JSON.stringify({ source: 'ESA Gaia DR3, G < 6.5', retrieved: new Date().toISOString().slice(0, 10), columns: ['ra', 'dec', 'mag', 'bp_rp'], stars }));
  console.log(`saved  stars.json  ${stars.length} stars`);
}
