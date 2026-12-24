// Facts for each body. Radii are equatorial, in km; flattening is (equator - pole) / equator.
export const BODIES = [
  { id: 'sun', name: 'Sun', kind: 'Star', radius: 695700, color: '#ffc861', map: 'sun.jpg', about: 'The star at the centre. It holds more than 99 percent of all the mass in the Solar System.' },
  { id: 'mercury', name: 'Mercury', kind: 'Rocky planet', radius: 2440.5, color: '#b5aca2', map: 'mercury.jpg', year: 87.969, about: 'The smallest planet and the closest to the Sun. Its cratered surface was mapped by the MESSENGER mission.' },
  { id: 'venus', name: 'Venus', kind: 'Rocky planet', radius: 6051.8, color: '#e6c388', map: 'venus.jpg', year: 224.701, about: 'The hottest planet, wrapped in thick cloud. You are seeing the cloud tops, not the ground. It spins backwards.' },
  { id: 'earth', name: 'Earth', kind: 'Rocky planet', radius: 6378.1, flattening: 0.00335, color: '#6fb1ff', map: 'earth.jpg', year: 365.256, about: 'Home. The line between day and night matches the time shown below. The clouds are a fixed picture, not today’s weather.' },
  { id: 'moon', name: 'Moon', kind: 'Moon of Earth', radius: 1737.4, color: '#cfccc4', map: 'moon.jpg', parent: 'earth', about: 'Earth’s only natural moon. It turns once per orbit, so the same side always faces us.' },
  { id: 'mars', name: 'Mars', kind: 'Rocky planet', radius: 3396.2, flattening: 0.00589, color: '#e07a4f', map: 'mars.jpg', year: 686.98, about: 'A cold desert world with the tallest volcano known, dry river valleys and polar ice caps.' },
  { id: 'jupiter', name: 'Jupiter', kind: 'Gas giant', radius: 71492, flattening: 0.06487, color: '#dcb48c', map: 'jupiter.jpg', year: 4332.59, about: 'The largest planet, with bands of cloud and a storm wider than the Earth. It spins so fast that it bulges at the equator.' },
  { id: 'saturn', name: 'Saturn', kind: 'Gas giant', radius: 60268, flattening: 0.09796, color: '#ead7a4', map: 'saturn.jpg', year: 10759.22, ring: { inner: 74500, outer: 140220, map: 'saturn-ring.png' }, about: 'Its rings are mostly water ice. They reach far out from the planet but are often only tens of metres thick.' },
  { id: 'uranus', name: 'Uranus', kind: 'Ice giant', radius: 25559, flattening: 0.02293, color: '#9fdfe2', map: 'uranus.jpg', year: 30688.5, about: 'An ice giant tipped on its side, so each pole gets decades of sunlight and then decades of darkness.' },
  { id: 'neptune', name: 'Neptune', kind: 'Ice giant', radius: 24764, flattening: 0.01708, color: '#6d8dff', map: 'neptune.jpg', year: 60182, about: 'The most distant planet, with the fastest winds measured anywhere in the Solar System.' },
  { id: 'pluto', name: 'Pluto', kind: 'Dwarf planet', radius: 1188.3, color: '#d8c3aa', map: 'pluto.jpg', mapCentre: 180, year: 90560, about: 'A small icy world with a bright heart-shaped plain, photographed by New Horizons in 2015.' },
];
// patchy marks a map with gaps and gives the longitude and latitude at the middle of the mapped part.
const UNSEEN = ' Plain grey marks the half that no spacecraft has photographed.';
const moon = (parent, id, name, radius, color, about, extra = {}) => ({ id, name, kind: `Moon of ${byId[parent].name}`, parent, radius, color, map: id + '.jpg', about, ...extra });
export const byId = Object.fromEntries(BODIES.map((b) => [b.id, b]));
for (const m of [
  moon('mars', 'phobos', 'Phobos', 13, '#b3a799', 'A lumpy, cratered moon so close to Mars that it goes round three times a day. The real one is more uneven than this smooth shape.', { shape: [13, 9.1, 11.4], size: '26 × 23 × 18 km' }),
  moon('mars', 'deimos', 'Deimos', 7.8, '#c4b6a5', 'The smaller of Mars’s two moons, small enough to cross on foot in a day. The real one is more uneven than this smooth shape.', { shape: [7.8, 5.1, 6], size: '16 × 12 × 10 km' }),
  moon('jupiter', 'io', 'Io', 1821.6, '#ecd36a', 'The most volcanic world known. The large red ring is fallout from the volcano Pele. Colours here are stronger than the eye would see.'),
  moon('jupiter', 'europa', 'Europa', 1560.8, '#e2dccb', 'A cracked shell of ice that probably hides a deep ocean of salt water.'),
  moon('jupiter', 'ganymede', 'Ganymede', 2631.2, '#c2bbad', 'The largest moon in the Solar System, bigger than Mercury.'),
  moon('jupiter', 'callisto', 'Callisto', 2410.3, '#a39b90', 'One of the most heavily cratered surfaces known, almost unchanged for four billion years.'),
  moon('saturn', 'enceladus', 'Enceladus', 252.1, '#f2f4f5', 'A bright, icy moon that sprays water into space from cracks near its south pole. This older map has blank areas.'),
  moon('saturn', 'rhea', 'Rhea', 763.8, '#cfcbc4', 'Saturn’s second-largest moon, a ball of ice covered in craters. This older map is blurred in places.'),
  moon('saturn', 'titan', 'Titan', 2574.7, '#e8a853', 'The only moon with a thick atmosphere, and lakes of liquid methane. This map looks through the orange haze that hides the surface from our eyes.', { mapCentre: 180, mapFrame: [86, 95, 1862, 983, 1920, 1066], tint: '#f0c58a' }),
  moon('saturn', 'iapetus', 'Iapetus', 734.5, '#b8a894', 'A two-faced moon: one side as dark as coal, the other as bright as snow.'),
  moon('uranus', 'miranda', 'Miranda', 235.8, '#c9c8c4', 'A small moon with a jumbled surface and one of the tallest cliffs known.' + UNSEEN, { patchy: [0, -50] }),
  moon('uranus', 'ariel', 'Ariel', 578.9, '#d3d2cd', 'The brightest of Uranus’s large moons, crossed by long valleys.' + UNSEEN, { patchy: [0, -50] }),
  moon('uranus', 'umbriel', 'Umbriel', 584.7, '#98989a', 'A dark, old and heavily cratered moon.' + UNSEEN, { patchy: [0, -50] }),
  moon('uranus', 'titania', 'Titania', 788.9, '#cbc6bf', 'The largest moon of Uranus, with huge canyons.' + UNSEEN, { patchy: [0, -50] }),
  moon('uranus', 'oberon', 'Oberon', 761.4, '#b9aea6', 'The outermost large moon of Uranus, icy and full of craters.' + UNSEEN, { patchy: [0, -50] }),
  moon('neptune', 'triton', 'Triton', 1353.4, '#dcc9c0', 'It circles Neptune backwards, so it was probably captured. Only the part Voyager 2 photographed in 1989 is mapped; the rest is plain grey.', { patchy: [-13, 5] }),
]) { BODIES.push(m); byId[m.id] = m; }
export const moonsOf = (id) => BODIES.filter((b) => b.parent === id);
