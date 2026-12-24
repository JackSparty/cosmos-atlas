// Facts for each body. Radii are equatorial, in km; flattening is (equator - pole) / equator.
export const BODIES = [
  { id: 'sun', name: 'Sun', kind: 'Star', radius: 695700, color: '#ffc861', map: 'sun.jpg', about: 'The star at the centre. It holds more than 99 percent of all the mass in the Solar System.' },
  { id: 'mercury', name: 'Mercury', kind: 'Rocky planet', radius: 2440.5, color: '#b5aca2', map: 'mercury.jpg', year: 87.969, about: 'The smallest planet and the closest to the Sun. Its cratered surface was mapped by the MESSENGER mission.' },
  { id: 'venus', name: 'Venus', kind: 'Rocky planet', radius: 6051.8, color: '#e6c388', map: 'venus.jpg', year: 224.701, about: 'The hottest planet, wrapped in thick cloud. You are seeing the cloud tops, not the ground. It spins backwards.' },
  { id: 'earth', name: 'Earth', kind: 'Rocky planet', radius: 6378.1, flattening: 0.00335, color: '#6fb1ff', map: 'earth.jpg', year: 365.256, about: 'Home. The line between day and night matches the time shown below. The clouds are a fixed picture, not today’s weather.' },
  { id: 'moon', name: 'Moon', kind: 'Moon of Earth', radius: 1737.4, color: '#cfccc4', map: 'moon.jpg', about: 'Earth’s only natural moon. It turns once per orbit, so the same side always faces us.' },
  { id: 'mars', name: 'Mars', kind: 'Rocky planet', radius: 3396.2, flattening: 0.00589, color: '#e07a4f', map: 'mars.jpg', year: 686.98, about: 'A cold desert world with the tallest volcano known, dry river valleys and polar ice caps.' },
  { id: 'jupiter', name: 'Jupiter', kind: 'Gas giant', radius: 71492, flattening: 0.06487, color: '#dcb48c', map: 'jupiter.jpg', year: 4332.59, about: 'The largest planet, with bands of cloud and a storm wider than the Earth. It spins so fast that it bulges at the equator.' },
  { id: 'saturn', name: 'Saturn', kind: 'Gas giant', radius: 60268, flattening: 0.09796, color: '#ead7a4', map: 'saturn.jpg', year: 10759.22, ring: { inner: 74500, outer: 140220, map: 'saturn-ring.png' }, about: 'Its rings are mostly water ice. They reach far out from the planet but are often only tens of metres thick.' },
  { id: 'uranus', name: 'Uranus', kind: 'Ice giant', radius: 25559, flattening: 0.02293, color: '#9fdfe2', map: 'uranus.jpg', year: 30688.5, about: 'An ice giant tipped on its side, so each pole gets decades of sunlight and then decades of darkness.' },
  { id: 'neptune', name: 'Neptune', kind: 'Ice giant', radius: 24764, flattening: 0.01708, color: '#6d8dff', map: 'neptune.jpg', year: 60182, about: 'The most distant planet, with the fastest winds measured anywhere in the Solar System.' },
  { id: 'pluto', name: 'Pluto', kind: 'Dwarf planet', radius: 1188.3, color: '#d8c3aa', map: 'pluto.jpg', mapCentre: 180, year: 90560, about: 'A small icy world with a bright heart-shaped plain, photographed by New Horizons in 2015.' },
];
export const byId = Object.fromEntries(BODIES.map((b) => [b.id, b]));
