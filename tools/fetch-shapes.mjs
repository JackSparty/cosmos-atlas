// Downloads NASA's measured asteroid shapes once, simplifies them for a phone, and saves them in
// public/data/shapes.json. Run: npm run fetch-shapes
//
// Source: NASA 3D Resources (https://github.com/nasa/NASA-3D-Resources), "free and without copyright".
// The large originals are not kept; only the simplified shapes are saved.
import { writeFileSync } from 'node:fs';

const BASE = 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Printing/';
// Name as it appears in public/data/asteroids.json, and the NASA file.
const SHAPES = [
  ['433 Eros', 'Asteroid 433 Eros/Asteroid 433 Eros.stl'],
  ['25143 Itokawa', 'Asteroid 25143 Itokawa/Asteroid 25143 Itokawa.stl'],
  ['101955 Bennu', 'Asteroid 101955 Bennu/Asteroid 101955 Bennu.stl'],
  ['4 Vesta', 'Asteroid 4 Vesta (A)/Asteroid 4 Vesta (A).stl'],
  ['4179 Toutatis', 'Asteroid 4179 Toutatis/Asteroid 4179 Toutatis.stl'],
  ['1620 Geographos', 'Asteroid 1620 Geographos/Asteroid 1620 Geographos.stl'],
  ['216 Kleopatra', 'Asteroid 216 Kleopatra/Asteroid 216 Kleopatra.stl'],
  ['4486 Mithra', 'Asteroid 4486 Mithra/Asteroid 4486 Mithra.stl'],
];
const CELLS = 44;      // detail kept along the longest side
const SCALE = 8000;    // stored as whole numbers: 1 = the radius of a ball of the same volume

// Reads an STL file (binary or text) into a list of triangle corners.
function readStl(buf) {
  const count = buf.readUInt32LE(80);
  if (84 + count * 50 === buf.length) {
    const out = new Float64Array(count * 9);
    for (let t = 0; t < count; t++) for (let j = 0; j < 9; j++) out[t * 9 + j] = buf.readFloatLE(84 + t * 50 + 12 + j * 4);
    return out;
  }
  const nums = [...buf.toString('latin1').matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].flatMap((m) => [+m[1], +m[2], +m[3]]);
  return Float64Array.from(nums);
}

// Some NASA files are made for 3D printing: the asteroid is cut in two and both halves lie flat,
// cut side down, next to each other. This turns one half over and puts it back on the other,
// trying each way round and every angle, and keeps the fit where the two cut faces match best.
function rejoinHalves(tri, name) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i++) { min[i % 3] = Math.min(min[i % 3], tri[i]); max[i % 3] = Math.max(max[i % 3], tri[i]); }
  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  // Find the separate pieces: corners at the same place belong together.
  const ids = new Map(), parent = [];
  const root = (x) => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  const corner = (i) => {
    const key = [0, 1, 2].map((j) => Math.round(tri[i + j] / (size * 1e-5))).join();
    if (!ids.has(key)) { ids.set(key, parent.length); parent.push(parent.length); }
    return ids.get(key);
  };
  const triCorner = [];
  for (let t = 0; t < tri.length; t += 9) {
    const [a, b, c] = [corner(t), corner(t + 3), corner(t + 6)];
    parent[root(a)] = root(b); parent[root(b)] = root(c);
    triCorner.push(a);
  }
  const pieces = new Map();
  triCorner.forEach((c, t) => { const r = root(c); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(t); });
  const big = [...pieces.values()].sort((p, q) => q.length - p.length);
  if (big.length < 2 || big[1].length < 0.2 * (tri.length / 9)) return tri; // already whole
  let [halfA, halfB] = big.map((list) => {
    const out = new Float64Array(list.length * 9);
    list.forEach((t, n) => out.set(tri.subarray(t * 9, t * 9 + 9), n * 9));
    return out;
  });
  // The cut face is the flat side lying on the print bed (lowest z).
  const cutFace = (half) => {
    let bed = Infinity;
    for (let i = 2; i < half.length; i += 3) bed = Math.min(bed, half[i]);
    const seen = new Set(), pts = [];
    for (let i = 0; i < half.length; i += 3) {
      if (half[i + 2] > bed + size * 0.002) continue;
      const key = Math.round(half[i] / (size * 1e-4)) + ',' + Math.round(half[i + 1] / (size * 1e-4));
      if (!seen.has(key)) { seen.add(key); pts.push([half[i], half[i + 1]]); }
    }
    const step = Math.max(1, Math.floor(pts.length / 700));
    return { bed, pts: pts.filter((_, n) => n % step === 0) };
  };
  const A = cutFace(halfA), B = cutFace(halfB);
  // The flat cut faces end up inside the rock once it is whole, so leave them out.
  const withoutCut = (half, bed) => {
    const keep = [];
    for (let t = 0; t < half.length; t += 9) if (Math.max(half[t + 2], half[t + 5], half[t + 8]) > bed + size * 0.002) keep.push(...half.subarray(t, t + 9));
    return Float64Array.from(keep);
  };
  halfA = withoutCut(halfA, A.bed); halfB = withoutCut(halfB, B.bed);
  const centroid = (pts) => pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  const cA = centroid(A.pts);
  const nearest = (p) => { let best = Infinity, at = null; for (const q of A.pts) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < best) { best = d; at = q; } } return [Math.sqrt(best), at]; };
  let best = { score: Infinity };
  for (const flip of [[1, -1], [-1, 1]]) { // turn over around the x axis, or around the y axis
    const flipped = B.pts.map(([x, y]) => [x * flip[0], y * flip[1]]);
    const cB = centroid(flipped);
    const fit = (angle, shift) => {
      const cos = Math.cos(angle), sin = Math.sin(angle);
      return flipped.map(([x, y]) => [cA[0] + shift[0] + (x - cB[0]) * cos - (y - cB[1]) * sin, cA[1] + shift[1] + (x - cB[0]) * sin + (y - cB[1]) * cos]);
    };
    const score = (pts) => pts.reduce((s, p) => s + nearest(p)[0], 0) / pts.length;
    for (let deg = 0; deg < 360; deg += 2) {
      const s = score(fit((deg * Math.PI) / 180, [0, 0]));
      if (s < best.score) best = { score: s, flip, angle: (deg * Math.PI) / 180, shift: [0, 0], cB };
    }
    // Fine-tune the best angle and position.
    if (best.flip === flip) for (let round = 0; round < 30; round++) {
      for (const da of [-0.01, 0.01, -0.002, 0.002]) { const s = score(fit(best.angle + da, best.shift)); if (s < best.score) Object.assign(best, { score: s, angle: best.angle + da }); }
      const moved = fit(best.angle, best.shift), pull = [0, 0];
      for (const p of moved) { const [, q] = nearest(p); pull[0] += (q[0] - p[0]) / moved.length; pull[1] += (q[1] - p[1]) / moved.length; }
      const shift = [best.shift[0] + pull[0], best.shift[1] + pull[1]], s = score(fit(best.angle, shift));
      if (s < best.score) Object.assign(best, { score: s, shift });
    }
  }
  console.log(`${name}: rejoined two printed halves; cut faces match to within ${((best.score / size) * 100).toFixed(2)}% of its length on average`);
  const { flip, angle, shift, cB } = best, cos = Math.cos(angle), sin = Math.sin(angle);
  const out = new Float64Array(halfA.length + halfB.length); // any tiny loose bits are left out
  out.set(halfA);
  for (let i = 0; i < halfB.length; i += 3) {
    // Turning over is a rotation, so the triangles still face outwards.
    const x = halfB[i] * flip[0] - cB[0], y = halfB[i + 1] * flip[1] - cB[1], z = -halfB[i + 2];
    out[halfA.length + i] = cA[0] + shift[0] + x * cos - y * sin;
    out[halfA.length + i + 1] = cA[1] + shift[1] + x * sin + y * cos;
    out[halfA.length + i + 2] = z + B.bed + A.bed; // B's cut face (now on top at -bed) meets A's
  }
  return out;
}

// Merges corners that fall in the same small cube. Keeps the overall shape, drops fine detail.
function simplify(tri) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i++) { min[i % 3] = Math.min(min[i % 3], tri[i]); max[i % 3] = Math.max(max[i % 3], tri[i]); }
  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / CELLS;
  const cells = new Map(), sums = [], index = [];
  const cellOf = (x, y, z) => {
    const key = `${Math.floor((x - min[0]) / size)},${Math.floor((y - min[1]) / size)},${Math.floor((z - min[2]) / size)}`;
    let id = cells.get(key);
    if (id === undefined) { id = sums.length; cells.set(key, id); sums.push([0, 0, 0, 0]); }
    const s = sums[id]; s[0] += x; s[1] += y; s[2] += z; s[3]++;
    return id;
  };
  const seen = new Set();
  for (let t = 0; t < tri.length; t += 9) {
    const a = cellOf(tri[t], tri[t + 1], tri[t + 2]), b = cellOf(tri[t + 3], tri[t + 4], tri[t + 5]), c = cellOf(tri[t + 6], tri[t + 7], tri[t + 8]);
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((p, q) => p - q).join();
    if (seen.has(key)) continue;
    seen.add(key);
    index.push(a, b, c);
  }
  const points = sums.map(([x, y, z, n]) => [x / n, y / n, z / n]);
  const edges = new Map();
  for (let t = 0; t < index.length; t += 3) for (let j = 0; j < 3; j++) {
    const a = index[t + j], b = index[t + ((j + 1) % 3)], key = a < b ? a + ',' + b : b + ',' + a;
    edges.set(key, (edges.get(key) ?? 0) + 1);
  }
  const open = [...edges.values()].filter((n) => n !== 2).length;
  return { points, index, open };
}

// Centres the shape on its middle by volume and scales it to a ball of radius 1 with the same volume.
function normalise(shape) {
  const { points, index } = shape;
  let volume = 0; const centre = [0, 0, 0];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [points[index[t]], points[index[t + 1]], points[index[t + 2]]];
    const v = (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    volume += v;
    for (let j = 0; j < 3; j++) centre[j] += v * (a[j] + b[j] + c[j]) / 4;
  }
  for (let j = 0; j < 3; j++) centre[j] /= volume;
  if (volume < 0) for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
  const radius = Math.cbrt((3 * Math.abs(volume)) / (4 * Math.PI));
  const used = new Map(), position = [], faces = [];
  for (const p of index) {
    if (!used.has(p)) { used.set(p, used.size); position.push(...points[p].map((v, j) => Math.round(((v - centre[j]) / radius) * SCALE))); }
    faces.push(used.get(p));
  }
  return { position, faces, open: shape.open };
}

const out = { source: 'NASA 3D Resources, https://github.com/nasa/NASA-3D-Resources', retrieved: new Date().toISOString().slice(0, 10), scale: SCALE, shapes: {} };
for (const [name, file] of SHAPES) { // one download at a time
  const res = await fetch(BASE + encodeURI(file), { headers: { 'User-Agent': 'CosmosAtlas (hobby project)' } });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const tri = readStl(Buffer.from(await res.arrayBuffer()));
  const { position, faces, open } = normalise(simplify(rejoinHalves(tri, name)));
  const longest = Math.max(...position.map(Math.abs)) / SCALE;
  out.shapes[name] = {
    file,
    position: Buffer.from(Int16Array.from(position).buffer).toString('base64'),
    index: Buffer.from(Uint16Array.from(faces).buffer).toString('base64'),
  };
  console.log(`${name}: ${tri.length / 9} triangles -> ${faces.length / 3}; longest reach ${longest.toFixed(2)} x the round size; ${open} edges not shared by exactly two triangles`);
}
writeFileSync(new URL('../public/data/shapes.json', import.meta.url), JSON.stringify(out));
console.log('Saved public/data/shapes.json');
