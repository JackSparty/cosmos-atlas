// Where every body is, and which way it faces, at any moment.
//
// Planet orbits: JPL "Approximate Positions of the Planets" (Standish & Williams 1992),
//   https://ssd.jpl.nasa.gov/planets/approx_pos.html
//   Table 1 is used for 1800-2050, Table 2a/2b for 3000 BC-3000 AD.
// Moon: main periodic terms of the lunar theory (Meeus, Astronomical Algorithms, ch. 47).
// Other moons: JPL mean elements, fitted to JPL Horizons by tools/fit-moons.mjs.
// Axes and spin: IAU Working Group on Cartographic Coordinates and Rotational Elements.
//
// Positions are kilometres in the J2000 ecliptic frame: x to the equinox, z to ecliptic north.

import MOON_ORBITS from './moon-orbits.json' with { type: 'json' };

export const AU_KM = 149597870.7;
export const DAY_MS = 86400000;
const RAD = Math.PI / 180;
const OBLIQUITY = 23.43928 * RAD;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const TT_MINUS_UTC_DAYS = 69.184 / 86400;
const EARTH_MOON_MASS_RATIO = 81.30057;

// [a, e, I, L, longitude of perihelion, longitude of node], then rates per century.
const TABLE_1 = {
  mercury: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  earth: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  uranus: [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  neptune: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]],
  // Pluto is no longer in the published table; these are the values from its earlier edition.
  // tools/check-positions.mjs compares the result with JPL Horizons.
  pluto: [[39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684], [-0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482]],
};
const TABLE_2A = {
  mercury: [[0.38709843, 0.20563661, 7.00559432, 252.25166724, 77.45771895, 48.33961819], [0, 0.00002123, -0.00590158, 149472.67486623, 0.15940013, -0.12214182]],
  venus: [[0.72332102, 0.00676399, 3.39777545, 181.9797085, 131.76755713, 76.67261496], [-0.00000026, -0.00005107, 0.00043494, 58517.8156026, 0.05679648, -0.27274174]],
  earth: [[1.00000018, 0.01673163, -0.00054346, 100.46691572, 102.93005885, -5.11260389], [-0.00000003, -0.00003661, -0.01337178, 35999.37306329, 0.3179526, -0.24123856]],
  mars: [[1.52371243, 0.09336511, 1.85181869, -4.56813164, -23.91744784, 49.71320984], [0.00000097, 0.00009149, -0.00724757, 19140.29934243, 0.45223625, -0.26852431]],
  jupiter: [[5.20248019, 0.0485359, 1.29861416, 34.33479152, 14.27495244, 100.29282654], [-0.00002864, 0.00018026, -0.00322699, 3034.90371757, 0.18199196, 0.13024619]],
  saturn: [[9.54149883, 0.05550825, 2.49424102, 50.07571329, 92.86136063, 113.63998702], [-0.00003065, -0.00032044, 0.00451969, 1222.11494724, 0.54179478, -0.25015002]],
  uranus: [[19.18797948, 0.0468574, 0.77298127, 314.20276625, 172.43404441, 73.96250215], [-0.00020455, -0.0000155, -0.00180155, 428.49512595, 0.09266985, 0.05739699]],
  neptune: [[30.06952752, 0.00895439, 1.7700552, 304.22289287, 46.68158724, 131.78635853], [0.00006447, 0.00000818, 0.000224, 218.46515314, 0.01009938, -0.00606302]],
  pluto: TABLE_1.pluto,
};
const TABLE_2B = {
  jupiter: [-0.00012452, 0.0606406, -0.35635438, 38.35125],
  saturn: [0.00025899, -0.13434469, 0.87320147, 38.35125],
  uranus: [0.00058331, -0.97731848, 0.17689245, 7.67025],
  neptune: [-0.00041348, 0.68346318, -0.10162547, 7.67025],
};

export const PLANET_IDS = Object.keys(TABLE_1);
export const MIN_MS = (() => { const d = new Date(0); d.setUTCFullYear(-2999, 0, 1); return d.getTime(); })();
export const MAX_MS = Date.UTC(3000, 0, 1);

export const daysSinceJ2000 = (ms) => (ms - J2000_MS) / DAY_MS + TT_MINUS_UTC_DAYS;
const wrap180 = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

function solveKepler(meanAnomaly, e) {
  let E = meanAnomaly + e * Math.sin(meanAnomaly);
  for (let i = 0; i < 12; i++) {
    const step = (E - e * Math.sin(E) - meanAnomaly) / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < 1e-11) break;
  }
  return E;
}

// An ellipse from its elements: size in km, angles in degrees from the ecliptic.
export function orbitFrom(a, e, inclination, nodeDegrees, argument, meanAnomaly) {
  const w = argument * RAD, O = nodeDegrees * RAD, i = inclination * RAD;
  const [cw, sw, cO, sO, ci, si] = [Math.cos(w), Math.sin(w), Math.cos(O), Math.sin(O), Math.cos(i), Math.sin(i)];
  return {
    a, e, E: solveKepler(wrap180(meanAnomaly) * RAD, e),
    P: [cw * cO - sw * sO * ci, cw * sO + sw * cO * ci, sw * si],
    Q: [-sw * cO - cw * sO * ci, -sw * sO + cw * cO * ci, cw * si],
  };
}
// The orbit's shape and orientation at this time, plus where along it the planet is (E).
export function planetOrbit(id, ms) {
  const T = daysSinceJ2000(ms) / 36525;
  const year = new Date(ms).getUTCFullYear();
  const modern = year >= 1800 && year < 2050;
  const [base, rate] = (modern ? TABLE_1 : TABLE_2A)[id];
  const [a, e, I, L, peri, node] = base.map((v, i) => v + rate[i] * T);
  let M = L - peri;
  if (!modern && TABLE_2B[id]) {
    const [b, c, s, f] = TABLE_2B[id];
    M += b * T * T + c * Math.cos(f * T * RAD) + s * Math.sin(f * T * RAD);
  }
  return orbitFrom(a * AU_KM, e, I, node, peri - node, M);
}

export function pointOnOrbit(orbit, E, out = [0, 0, 0]) {
  const x = orbit.a * (Math.cos(E) - orbit.e);
  const y = orbit.a * Math.sqrt(1 - orbit.e * orbit.e) * Math.sin(E);
  for (let k = 0; k < 3; k++) out[k] = x * orbit.P[k] + y * orbit.Q[k];
  return out;
}

// A moon's orbit around its planet, in the same form as planetOrbit. Angles are measured from
// the plane whose pole is given; `days` counts from J2000. See tools/fit-moons.mjs.
export function moonOrbitFrom(m, days) {
  const w = (m.w + m.wRate * days) * RAD, O = (m.node + m.nodeRate * days) * RAD, i = m.i * RAD;
  const [cw, sw, cO, sO, ci, si] = [Math.cos(w), Math.sin(w), Math.cos(O), Math.sin(O), Math.cos(i), Math.sin(i)];
  const ra = m.pole[0] * RAD, dec = m.pole[1] * RAD;
  const z = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
  const x = [-Math.sin(ra), Math.cos(ra), 0];
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const turn = (p, q, r) => equatorialToEcliptic([0, 1, 2].map((k) => p * x[k] + q * y[k] + r * z[k]));
  return {
    a: m.a, e: m.e,
    E: solveKepler(wrap180(m.M + m.rate * days + (m.accel ?? 0) * days * days) * RAD, m.e),
    P: turn(cw * cO - sw * sO * ci, cw * sO + sw * cO * ci, sw * si),
    Q: turn(-sw * cO - cw * sO * ci, -sw * sO + cw * cO * ci, cw * si),
  };
}

// The Moon relative to the Earth's centre.
export function moonFromEarth(ms) {
  const T = daysSinceJ2000(ms) / 36525;
  const Lp = 218.3164477 + 481267.88123421 * T;
  const D = (297.8501921 + 445267.1114034 * T) * RAD;
  const M = (357.5291092 + 35999.0502909 * T) * RAD;
  const Mp = (134.9633964 + 477198.8675055 * T) * RAD;
  const F = (93.272095 + 483202.0175233 * T) * RAD;
  const { sin, cos } = Math;
  const lon = Lp + 6.288774 * sin(Mp) + 1.274027 * sin(2 * D - Mp) + 0.658314 * sin(2 * D)
    + 0.213618 * sin(2 * Mp) - 0.185116 * sin(M) - 0.114332 * sin(2 * F)
    + 0.058793 * sin(2 * D - 2 * Mp) + 0.057066 * sin(2 * D - M - Mp) + 0.053322 * sin(2 * D + Mp)
    + 0.045758 * sin(2 * D - M) - 0.040923 * sin(M - Mp) - 0.03472 * sin(D) - 0.030383 * sin(M + Mp);
  const lat = 5.128122 * sin(F) + 0.280602 * sin(Mp + F) + 0.277693 * sin(Mp - F)
    + 0.173237 * sin(2 * D - F) + 0.055413 * sin(2 * D - Mp + F) + 0.046271 * sin(2 * D - Mp - F)
    + 0.032573 * sin(2 * D + F);
  const r = 385000.56 - 20905.355 * cos(Mp) - 3699.111 * cos(2 * D - Mp) - 2955.968 * cos(2 * D)
    - 569.925 * cos(2 * Mp) + 246.158 * cos(2 * D - 2 * Mp) - 204.586 * cos(2 * D - M)
    - 170.733 * cos(2 * D + Mp) - 152.138 * cos(2 * D - M - Mp);
  // The series uses the equinox of date; remove precession to reach J2000.
  const l = (lon - 1.396971 * T) * RAD, b = lat * RAD;
  return [r * cos(b) * cos(l), r * cos(b) * sin(l), r * sin(b)];
}

export const moonOrbit = (id, ms) => moonOrbitFrom(MOON_ORBITS[id], daysSinceJ2000(ms));
export const moonPeriodDays = (id) => {
  if (id === 'moon') return 27.3217;
  const m = MOON_ORBITS[id];
  return 360 / (m.rate + m.wRate + m.nodeRate * Math.cos(m.i * RAD));
};
export const moonDistance = (id) => (id === 'moon' ? 384400 : MOON_ORBITS[id].a);

// These moons keep one face towards their planet. Longitude 0 faces it.
export function lockedAxes(orbit, fromPlanet) {
  const { P, Q } = orbit, r = Math.hypot(...fromPlanet);
  const pole = [P[1] * Q[2] - P[2] * Q[1], P[2] * Q[0] - P[0] * Q[2], P[0] * Q[1] - P[1] * Q[0]];
  return { pole, meridian: fromPlanet.map((v) => -v / r) };
}

export function heliocentric(id, ms) {
  if (id === 'sun') return [0, 0, 0];
  if (id === 'moon') {
    const earth = heliocentric('earth', ms), m = moonFromEarth(ms);
    return earth.map((v, k) => v + m[k]);
  }
  const orbit = planetOrbit(id, ms);
  const p = pointOnOrbit(orbit, orbit.E);
  if (id === 'earth') {
    // JPL's table gives the Earth-Moon balance point; step back to the Earth itself.
    const m = moonFromEarth(ms);
    return p.map((v, k) => v - m[k] / (1 + EARTH_MOON_MASS_RATIO));
  }
  return p;
}

// North pole right ascension and declination, prime meridian at J2000, degrees of spin per day.
const SPIN = {
  sun: [286.13, 63.87, 84.176, 14.1844],
  mercury: [281.0103, 61.4155, 329.5988, 6.1385108],
  venus: [272.76, 67.16, 160.2, -1.4813688],
  earth: [0, 90, 190.147, 360.9856235],
  moon: [269.9949, 66.5392, 38.3213, 13.17635815],
  mars: [317.68143, 52.8865, 176.63, 350.89198226],
  jupiter: [268.056595, 64.495303, 284.95, 870.536],
  saturn: [40.589, 83.537, 38.9, 810.7939024],
  uranus: [257.311, -15.175, 203.81, -501.1600928],
  neptune: [299.36, 43.46, 249.978, 541.1397757],
  pluto: [132.993, -6.163, 302.695, 56.3625225],
};
export const rotationHours = (id) => (360 / Math.abs(SPIN[id][3])) * 24;

const equatorialToEcliptic = ([x, y, z]) => [
  x,
  y * Math.cos(OBLIQUITY) + z * Math.sin(OBLIQUITY),
  -y * Math.sin(OBLIQUITY) + z * Math.cos(OBLIQUITY),
];

// Direction to a sky position (right ascension and declination in degrees).
export const skyDirection = (ra, dec) => equatorialToEcliptic([
  Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD),
]);

// Unit vectors of the body's north pole and of longitude 0 on its equator.
export function bodyAxes(id, ms) {
  const [ra, dec, w0, rate] = SPIN[id];
  // The table counts days in dynamical time, but the Earth's spin follows UTC.
  const d = daysSinceJ2000(ms) - (id === 'earth' ? TT_MINUS_UTC_DAYS : 0);
  const W = ((w0 + rate * d) % 360) * RAD;
  const a = ra * RAD, b = dec * RAD;
  const pole = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
  const node = [-Math.sin(a), Math.cos(a), 0];
  const east = [pole[1] * node[2] - pole[2] * node[1], pole[2] * node[0] - pole[0] * node[2], pole[0] * node[1] - pole[1] * node[0]];
  const meridian = node.map((v, k) => v * Math.cos(W) + east[k] * Math.sin(W));
  return { pole: equatorialToEcliptic(pole), meridian: equatorialToEcliptic(meridian) };
}
