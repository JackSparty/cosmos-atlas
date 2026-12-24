// The 3D scene. One unit is 1,000 km, for sizes and distances alike.
// Everything hangs from `world`, which is shifted so the focused body sits at the origin;
// that keeps numbers small near the camera and prevents shaking at large distances.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BODIES } from './bodies.js';
import { asteroidOrbit, trustedYears, ROCK_COLOURS } from './asteroids.js';
import { heliocentric, planetOrbit, pointOnOrbit, moonFromEarth, moonOrbit, lockedAxes, bodyAxes, skyDirection, DAY_MS } from './ephemeris.js';

export const KM_PER_UNIT = 1000;
const toScene = ([x, y, z], out = new THREE.Vector3()) => out.set(x, z, -y);
const ORBIT_POINTS = 512;

const LOG_VERT_PARS = '#include <common>\n#include <logdepthbuf_pars_vertex>\n';
const LOG_FRAG_PARS = '#include <common>\n#include <logdepthbuf_pars_fragment>\n';
const FRAG_END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function createScene(canvas, onMapFailed) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x04060a);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.00001, 1e8);
  const world = new THREE.Group();
  scene.add(world);

  const sunLight = new THREE.PointLight(0xfff6e8, 3.3, 0, 0); // no fall-off: like a camera exposing for each planet
  const fill = new THREE.AmbientLight(0xb9c8e6, 0.5);
  world.add(sunLight);
  scene.add(fill);

  const loader = new THREE.TextureLoader();
  const loadMap = (file, name, colour = true) => {
    const texture = loader.load('/textures/' + file, undefined, undefined, () => onMapFailed(name));
    if (colour) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  };

  const sphere = new THREE.SphereGeometry(1, 96, 64);
  const items = BODIES.map((body) => {
    const radius = body.radius / KM_PER_UNIT;
    const group = new THREE.Group();   // position
    const spin = new THREE.Group();    // axis and rotation
    const item = { body, radius, group, spin, km: [0, 0, 0], position: group.position, uniforms: null };
    // Moon maps load only when their planet is visited; see wakeMoons.
    const map = body.parent && body.id !== 'moon' ? null : loadMap(body.map, body.name);
    let material;
    if (body.id === 'sun') {
      material = sunMaterial(map);
      item.uniforms = material.uniforms;
    } else {
      material = new THREE.MeshStandardMaterial({ map, color: map ? '#ffffff' : body.color, roughness: 1, metalness: 0 });
      item.material = material;
    }
    const mesh = new THREE.Mesh(sphere, material);
    if (body.shape) mesh.scale.fromArray(body.shape).divideScalar(KM_PER_UNIT);
    else mesh.scale.set(radius, radius * (1 - (body.flattening ?? 0)), radius);
    mesh.rotation.y = THREE.MathUtils.degToRad(body.mapCentre ?? 0);
    spin.add(mesh);
    group.add(spin);
    world.add(group);
    if (body.id === 'earth') dressEarth(item, material, loadMap, sphere);
    if (body.ring) addRing(item, loadMap(body.ring.map, 'Saturn’s rings'));
    if (body.id !== 'sun') item.orbit = addOrbit(world, body.color);
    return item;
  });
  const find = Object.fromEntries(items.map((it) => [it.body.id, it]));

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  find.sun.group.add(glow);

  let stars = null;
  const scratch = [0, 0, 0], basis = new THREE.Matrix4();
  const vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3();
  let orbitsAt = NaN, system = 'sun', orbitsOn = true;

  const wake = new Set();
  function wakeMoons(planetId) {
    if (wake.has(planetId)) return;
    wake.add(planetId);
    for (const { body, material } of items) {
      if (body.parent !== planetId || body.id === 'moon') continue;
      if (body.patchy) greyWhereUnseen(material);
      const map = loader.load('/textures/' + body.map, () => {
        material.map = map;
        material.color.set(body.tint ?? '#ffffff');
        material.needsUpdate = true;
      }, undefined, () => onMapFailed(body.name));
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      if (body.mapFrame) {
        // This picture has a printed border; use only the map inside it.
        const [l, t, r, b, w, h] = body.mapFrame;
        map.repeat.set((r - l) / w, (b - t) / h);
        map.offset.set(l / w, 1 - b / h);
      }
    }
  }

  // ---- Asteroids: one cloud of points per group, moved along their orbits on the graphics card.
  let rocks = null, rockDays = 0;
  const clouds = [];
  function addAsteroids(data) {
    rocks = data;
    for (const group of data.groups) {
      const cloud = rockCloud(data, group, renderer.getPixelRatio());
      cloud.visible = false;
      world.add(cloud);
      clouds.push({ group, cloud, limit: trustedYears(group.id) * 365.25 });
    }
  }
  // Shapes for asteroids met up close. Each is made once and reused.
  let shapeFile = null;
  const shapeCache = new Map();
  function useShapes(file) { shapeFile = file; }
  function rockShape(shape) {
    const key = shape.kind === 'real' ? shape.key : shape.kind === 'rock' ? 'rock' + shape.variant : 'ball';
    if (!shapeCache.has(key)) {
      const geometry = shape.kind === 'real' ? measuredShape(shapeFile.shapes[shape.key], shapeFile.scale)
        : shape.kind === 'rock' ? typicalRock(shape.variant) : sphere;
      geometry.computeBoundingSphere();
      shapeCache.set(key, geometry);
    }
    return shapeCache.get(key);
  }
  // Give one asteroid a body, an orbit line and a place to visit.
  function addRock(body) {
    const size = body.radius / KM_PER_UNIT, group = new THREE.Group();
    const geometry = rockShape(body.shape);
    // Both sides are drawn, so the few tiny gaps left by simplifying a measured shape do not show.
    const material = new THREE.MeshStandardMaterial({ color: 0x8d867c, roughness: 1, metalness: 0, vertexColors: geometry.hasAttribute('color'), side: body.shape.kind === 'real' ? THREE.DoubleSide : THREE.FrontSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.setScalar(size);
    // Haumea: its three measured widths, relative to a ball of the same volume.
    if (body.shape.kind === 'egg') {
      const [a, b, c] = body.shape.axes, mean = Math.cbrt(a * b * c);
      mesh.scale.set(a / mean, c / mean, b / mean).multiplyScalar(size);
    }
    const radius = geometry.boundingSphere.radius * Math.max(mesh.scale.x, mesh.scale.y, mesh.scale.z); // its farthest point, for framing
    group.add(mesh);
    world.add(group);
    const item = { body, radius, group, km: [0, 0, 0], position: group.position, orbit: addOrbit(world, body.color), rock: true };
    items.push(item);
    find[body.id] = item;
    moveRock(item);
    return item;
  }
  function removeRock(id) {
    const item = find[id];
    items.splice(items.indexOf(item), 1);
    delete find[id];
    world.remove(item.group, item.orbit);
    item.group.children[0].material.dispose();
    item.orbit.geometry.dispose();
    item.orbit.material.dispose();
  }
  function moveRock(it) {
    it.path = asteroidOrbit(it.body.elements, rockDays);
    it.km = pointOnOrbit(it.path, it.path.E);
    toScene(it.km, it.group.position).divideScalar(KM_PER_UNIT);
    it.orbit.position.copy(it.group.position);
  }
  // `near` and `far` fade the clouds: nearby ones vanish beside a planet, the Kuiper Belt when zoomed in.
  function showClouds(on, near, far) {
    for (const { group, cloud, limit } of clouds) {
      const opacity = group.id === 'kuiper' ? far : near;
      cloud.material.uniforms.opacity.value = opacity;
      cloud.visible = on && opacity > 0.02 && Math.abs(rockDays) < limit;
    }
  }
  // The asteroid drawn closest to a point on the screen.
  function rockAt(x, y, width, height, reach) {
    let best = -1, score = reach;
    const p = new THREE.Vector3();
    for (const { group, cloud } of clouds) {
      if (!cloud.visible) continue;
      for (let k = group.first; k < group.first + group.count; k++) {
        const o = asteroidOrbit(rocks.get(k), rockDays);
        toScene(pointOnOrbit(o, o.E, scratch), p).divideScalar(KM_PER_UNIT).add(world.position).project(camera);
        if (p.z > 1) continue;
        const miss = Math.hypot((p.x + 1) / 2 * width - x, (1 - p.y) / 2 * height - y);
        if (miss < score) { score = miss; best = k; }
      }
    }
    return best;
  }

  function setTime(ms) {
    if (rocks) {
      rockDays = rocks.daysFromEpoch(ms);
      for (const { cloud } of clouds) cloud.material.uniforms.days.value = rockDays;
    }
    for (const it of items) {
      if (it.rock) { moveRock(it); continue; }
      const id = it.body.id;
      const distant = it.body.parent && id !== 'moon'; // every moon except our own
      if (distant) {
        it.path = moonOrbit(id, ms);
        it.fromPlanet = pointOnOrbit(it.path, it.path.E);
        it.km = find[it.body.parent].km.map((v, k) => v + it.fromPlanet[k]);
      } else it.km = heliocentric(id, ms);
      toScene(it.km, it.group.position).divideScalar(KM_PER_UNIT);
      const { pole, meridian } = distant ? lockedAxes(it.path, it.fromPlanet) : bodyAxes(id, ms);
      toScene(meridian, vx); toScene(pole, vy); vz.crossVectors(vx, vy);
      it.spin.quaternion.setFromRotationMatrix(basis.makeBasis(vx, vy, vz));
      if (it.orbit) it.orbit.position.copy(it.group.position);
    }
    // Orbit curves barely change, so redraw them only after a minute of map time.
    if (Math.abs(ms - orbitsAt) < 60000) return;
    orbitsAt = ms;
    for (const it of items) {
      if (!it.orbit || (it.body.parent && it.body.parent !== system) || (it.rock && it.body.id !== system)) continue;
      if (it.body.id === 'moon') traceMoon(it, ms);
      else traceEllipse(it, it.path ?? planetOrbit(it.body.id, ms));
    }
  }

  // Points crowd together near the planet at both ends, so the line meets it exactly.
  const spread = (s) => (s < 0.5 ? 4 * s ** 3 : 1 - 4 * (1 - s) ** 3);
  function traceEllipse(it, orbit) {
    const here = pointOnOrbit(orbit, orbit.E);
    writeOrbit(it.orbit, (s) => {
      pointOnOrbit(orbit, orbit.E - 2 * Math.PI * spread(s), scratch);
      for (let k = 0; k < 3; k++) scratch[k] -= here[k];
      return scratch;
    });
  }
  function traceMoon(it, ms) {
    const here = moonFromEarth(ms);
    writeOrbit(it.orbit, (s) => moonFromEarth(ms - 27.3217 * DAY_MS * spread(s)).map((v, k) => v - here[k]));
  }
  function writeOrbit(line, at) {
    const attribute = line.geometry.attributes.position;
    for (let i = 0; i < ORBIT_POINTS; i++) {
      const [x, y, z] = at(i / (ORBIT_POINTS - 1));
      attribute.setXYZ(i, x / KM_PER_UNIT, z / KM_PER_UNIT, -y / KM_PER_UNIT);
    }
    attribute.needsUpdate = true;
  }

  const sunInView = new THREE.Vector3(), here = new THREE.Vector3();
  function render(seconds) {
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    const { sun, earth, saturn } = find;
    sun.uniforms.time.value = seconds;
    sun.group.getWorldPosition(here);
    const distance = here.distanceTo(camera.position);
    glow.scale.setScalar(Math.max(sun.radius * 5.2, distance * 0.075));

    earth.toSun.copy(earth.group.position).negate().normalize();
    sunInView.copy(earth.toSun).transformDirection(camera.matrixWorldInverse);
    earth.sunInView.copy(sunInView);
    saturn.ringUniforms.toSun.value.copy(saturn.group.position).negate().normalize();
    saturn.group.getWorldPosition(saturn.ringUniforms.centre.value);
    if (stars) stars.position.copy(camera.position);
    renderer.render(scene, camera);
  }

  function resize(width, height) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    if (stars) stars.material.uniforms.scale.value = renderer.getPixelRatio();
    for (const { cloud } of clouds) cloud.material.uniforms.scale.value = renderer.getPixelRatio();
  }

  async function loadStars() {
    const response = await fetch('/data/stars.json');
    if (!response.ok) throw new Error('stars');
    const { stars: list } = await response.json();
    stars = starField(list, renderer.getPixelRatio());
    scene.add(stars);
  }

  return {
    renderer, camera, world, items, find, setTime, render, resize, loadStars,
    addAsteroids, addRock, removeRock, showClouds, rockAt, useShapes,
    setSoftLight: (on) => { fill.intensity = on ? 0.5 : 0.012; },
    setOrbits: (on) => { orbitsOn = on; },
    // The planet whose moons matter now: load their maps and draw their paths.
    setSystem: (id) => { system = id; orbitsAt = NaN; wakeMoons(id); },
    fadeOrbits(focusId, planets, moons) {
      for (const { body, orbit } of items) {
        if (!orbit) continue;
        const opacity = body.parent ? (body.parent === system ? moons : 0) : body.id === focusId ? 1 : body.elements ? 0 : planets;
        orbit.material.opacity = opacity;
        orbit.visible = orbitsOn && opacity > 0.01;
      }
    },
  };
}

// A measured shape from tools/fetch-shapes.mjs: whole numbers, where `scale` means radius 1.
function measuredShape({ position, index }, scale) {
  const bytes = (text) => Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0)).buffer;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(bytes(position)), (v) => v / scale), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(index)), 1));
  geometry.computeVertexNormals();
  return geometry;
}

// One of a few made-up rocky shapes for asteroids whose real shape is unknown: stretched,
// lumpy and cratered, with a rough surface. The same number always gives the same rock.
function typicalRock(variant) {
  let seed = 7919 * (variant + 1);
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const direction = () => new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
  // Typical proportions of small asteroids: longest to shortest about 1 : 0.8 : 0.6.
  const stretch = new THREE.Vector3(1, 0.62 + random() * 0.3, 0.5 + random() * 0.25);
  const lumps = Array.from({ length: 7 }, () => ({ at: direction(), width: 0.5 + random() * 0.7, height: (random() - 0.4) * 0.28 }));
  const craters = Array.from({ length: 16 }, () => ({ at: direction(), width: 0.08 + random() ** 2 * 0.35 }));
  const offset = direction().multiplyScalar(10 * variant + 3);
  const geometry = mergeVertices(new THREE.IcosahedronGeometry(1, 32).deleteAttribute('normal').deleteAttribute('uv'));
  const p = geometry.attributes.position, colours = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let height = 1, shade = 0;
    for (const lump of lumps) height += lump.height * Math.exp(-((v.distanceTo(lump.at) / lump.width) ** 2));
    for (const { at, width } of craters) {
      const d = v.distanceTo(at) / width;
      if (d < 1.4) { const dent = d < 1 ? (d * d - 1) * 0.45 : (1.4 - d) * 0.3; height += dent * width * 0.5; shade += dent * 0.5; }
    }
    const rough = roughness(v.x * 6 + offset.x, v.y * 6 + offset.y, v.z * 6 + offset.z);
    height += rough * 0.05;
    v.multiplyScalar(height).multiply(stretch);
    p.setXYZ(i, v.x, v.y, v.z);
    const tone = THREE.MathUtils.clamp(1 + shade * 0.7 + rough * 0.4, 0.55, 1.2);
    colours.set([tone, tone, tone], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  // Scale to the volume of a ball of radius 1, so the stated width still holds.
  const { array } = p, index = geometry.index.array;
  let volume = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < index.length; t += 3) {
    a.fromArray(array, index[t] * 3); b.fromArray(array, index[t + 1] * 3); c.fromArray(array, index[t + 2] * 3);
    volume += a.dot(b.cross(c)) / 6;
  }
  geometry.scale(...Array(3).fill(Math.cbrt((4 * Math.PI) / 3 / Math.abs(volume))));
  geometry.computeVertexNormals();
  return geometry;
}
// Smooth random bumps from -1 to 1, a few sizes added together.
function roughness(x, y, z) {
  let total = 0, amount = 0.5;
  for (let octave = 0; octave < 4; octave++, x *= 2.1, y *= 2.1, z *= 2.1, amount *= 0.5) total += amount * valueNoise(x, y, z);
  return total;
}
function valueNoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fade = (t) => t * t * (3 - 2 * t), u = fade(x - xi), w = fade(y - yi), s = fade(z - zi);
  const corner = (i, j, k) => { const h = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return (h - Math.floor(h)) * 2 - 1; };
  const mix = THREE.MathUtils.lerp;
  return mix(
    mix(mix(corner(xi, yi, zi), corner(xi + 1, yi, zi), u), mix(corner(xi, yi + 1, zi), corner(xi + 1, yi + 1, zi), u), w),
    mix(mix(corner(xi, yi, zi + 1), corner(xi + 1, yi, zi + 1), u), mix(corner(xi, yi + 1, zi + 1), corner(xi + 1, yi + 1, zi + 1), u), w), s);
}

function rockCloud(data, { id, first, count }, pixelRatio) {
  const along = new Float32Array(count * 3), across = new Float32Array(count * 3), motion = new Float32Array(count * 3), size = new Float32Array(count);
  const rad = Math.PI / 180, brightest = data.get(first).H, faintest = data.get(first + count - 1).H;
  for (let k = 0; k < count; k++) {
    const el = data.get(first + k), o = asteroidOrbit(el, 0), long = o.a / KM_PER_UNIT, short = long * Math.sqrt(1 - o.e * o.e);
    along.set([o.P[0] * long, o.P[2] * long, -o.P[1] * long], k * 3);
    across.set([o.Q[0] * short, o.Q[2] * short, -o.Q[1] * short], k * 3);
    motion.set([el.e, el.M * rad, el.rate * rad], k * 3);
    size[k] = THREE.MathUtils.clamp((faintest - el.H) / Math.max(1, faintest - brightest), 0, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(along, 3));
  geometry.setAttribute('across', new THREE.BufferAttribute(across, 3));
  geometry.setAttribute('motion', new THREE.BufferAttribute(motion, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { days: { value: 0 }, base: { value: id === 'kuiper' || id === 'trojan' ? 2.4 : 1.5 }, scale: { value: pixelRatio }, opacity: { value: 0 }, tint: { value: new THREE.Color(ROCK_COLOURS[id]) } },
    transparent: true, depthWrite: false,
    vertexShader: LOG_VERT_PARS + `
      attribute vec3 across, motion; attribute float size; uniform float days, scale, base; varying float vSize;
      void main() {
        // Kepler's equation: from the date to the place on the ellipse.
        float e = motion.x, M = mod(motion.y + motion.z * days + PI, PI2) - PI;
        float E = M + e * sign(M) * 0.85;
        for (int i = 0; i < 7; i++) E -= (E - e * sin(E) - M) / (1.0 - e * cos(E));
        vec4 mvPosition = modelViewMatrix * vec4(position * (cos(E) - e) + across * sin(E), 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = (base + 3.5 * size * size) * scale;
        vSize = size;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: LOG_FRAG_PARS + `
      uniform vec3 tint; uniform float opacity; varying float vSize;
      void main() {
        #include <logdepthbuf_fragment>
        float edge = smoothstep(1.0, 0.5, length(gl_PointCoord - 0.5) * 2.0);
        gl_FragColor = vec4(tint, edge * opacity * (0.62 + 0.38 * vSize));
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  return points;
}

function addOrbit(world, color) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ORBIT_POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage));
  // Brightest just behind the planet, fading along the path it has already travelled.
  const c = new THREE.Color(color), rgba = new Float32Array(ORBIT_POINTS * 4);
  for (let i = 0; i < ORBIT_POINTS; i++) rgba.set([c.r, c.g, c.b, 0.16 + 0.6 * (1 - i / (ORBIT_POINTS - 1)) ** 2], i * 4);
  geometry.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
  const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
  line.frustumCulled = false;
  world.add(line);
  return line;
}

function sunMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, time: { value: 0 } },
    vertexShader: LOG_VERT_PARS + `
      varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main() {
        vUv = uv; vN = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vView = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: LOG_FRAG_PARS + `
      uniform sampler2D map; uniform float time;
      varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main() {
        #include <logdepthbuf_fragment>
        // The mapped surface shimmers slightly; the edge darkens as the real Sun's does.
        vec2 drift = vec2(sin(vUv.y * 90.0 + time * 0.35), cos(vUv.x * 120.0 - time * 0.3)) * 0.0011;
        vec3 surface = texture2D(map, vUv + drift).rgb;
        float mu = clamp(dot(normalize(vN), normalize(vView)), 0.0, 1.0);
        float limb = 0.36 + 0.64 * pow(mu, 0.55);
        gl_FragColor = vec4(surface * vec3(1.55, 1.25, 1.0) * limb, 1.0);
        ${FRAG_END}
      }`,
  });
}

// Black areas in these maps were never photographed; show them as plain grey instead.
function greyWhereUnseen(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(0.13), diffuseColor.rgb, smoothstep(0.004, 0.03, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));',
    );
  };
}

function dressEarth(item, material, loadMap, sphere) {
  item.toSun = new THREE.Vector3();
  item.sunInView = new THREE.Vector3();
  // City lights, shown only where the Sun is below the horizon.
  material.emissiveMap = loadMap('earth-night.jpg', 'Earth at night');
  material.emissive = new THREE.Color(0xffffff);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sunInView = { value: item.sunInView };
    shader.fragmentShader = 'uniform vec3 sunInView;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(0.08, -0.16, dot(normalize(vNormal), sunInView));',
    );
  };
  const clouds = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({ alphaMap: loadMap('earth-clouds.jpg', 'Earth’s clouds', false), transparent: true, depthWrite: false, roughness: 1, opacity: 0.85 }));
  clouds.scale.setScalar(item.radius * 1.003);
  clouds.renderOrder = 1;
  item.spin.add(clouds);

  const air = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
    uniforms: { toSun: { value: item.toSun } },
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: LOG_VERT_PARS + `
      varying vec3 vN; varying vec3 vToEye;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vToEye = cameraPosition - worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: LOG_FRAG_PARS + `
      uniform vec3 toSun; varying vec3 vN; varying vec3 vToEye;
      void main() {
        #include <logdepthbuf_fragment>
        float depth = clamp(-dot(normalize(vN), normalize(vToEye)), 0.0, 1.0);
        float day = smoothstep(-0.25, 0.5, dot(normalize(vN), toSun));
        gl_FragColor = vec4(vec3(0.28, 0.55, 1.0) * pow(depth * 3.6, 2.0) * day, 1.0);
        ${FRAG_END}
      }`,
  }));
  air.scale.setScalar(item.radius * 1.022);
  item.spin.add(air);
}

function addRing(item, map) {
  const { inner, outer } = item.body.ring;
  const uniforms = {
    map: { value: map }, inner: { value: inner / KM_PER_UNIT }, outer: { value: outer / KM_PER_UNIT },
    planet: { value: item.radius }, toSun: { value: new THREE.Vector3(1, 0, 0) }, centre: { value: new THREE.Vector3() },
  };
  const ring = new THREE.Mesh(new THREE.RingGeometry(inner / KM_PER_UNIT, outer / KM_PER_UNIT, 256, 1), new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: LOG_VERT_PARS + `
      uniform vec3 centre; varying vec3 vP; varying vec3 vAxis; varying vec3 vToEye;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vP = mat3(modelMatrix) * position;
        vAxis = mat3(modelMatrix) * vec3(0.0, 0.0, 1.0);
        vToEye = cameraPosition - worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: LOG_FRAG_PARS + `
      uniform sampler2D map; uniform float inner, outer, planet; uniform vec3 toSun;
      varying vec3 vP; varying vec3 vAxis; varying vec3 vToEye;
      void main() {
        #include <logdepthbuf_fragment>
        vec4 band = texture2D(map, vec2((length(vP) - inner) / (outer - inner), 0.5));
        // Dimmer when we look at the side the Sun is not shining on.
        float lit = dot(vAxis, toSun) * dot(vAxis, vToEye) > 0.0 ? 1.0 : 0.45;
        // Saturn's own shadow falling across the rings.
        float along = dot(vP, toSun);
        float miss = length(vP - toSun * along);
        float shade = along < 0.0 ? smoothstep(planet * 0.94, planet * 0.98, miss) : 1.0;
        gl_FragColor = vec4(band.rgb * lit * mix(0.07, 1.0, shade), band.a);
        ${FRAG_END}
      }`,
  }));
  ring.rotation.x = -Math.PI / 2;
  item.spin.add(ring);
  item.ringUniforms = uniforms;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const gradient = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,240,205,1)');
  gradient.addColorStop(0.12, 'rgba(255,214,140,.75)');
  gradient.addColorStop(0.4, 'rgba(255,160,70,.17)');
  gradient.addColorStop(1, 'rgba(255,130,40,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function starField(list, pixelRatio) {
  const positions = new Float32Array(list.length * 3), colours = new Float32Array(list.length * 3), mags = new Float32Array(list.length);
  const v = new THREE.Vector3(), c = new THREE.Color(), blue = new THREE.Color('#a9c6ff'), white = new THREE.Color('#ffffff'), orange = new THREE.Color('#ffb070');
  list.forEach(([ra, dec, mag, colour], i) => {
    toScene(skyDirection(ra, dec), v).multiplyScalar(1000).toArray(positions, i * 3);
    if (colour === null) c.copy(white);
    else if (colour < 0.6) c.lerpColors(blue, white, THREE.MathUtils.clamp((colour + 0.3) / 0.9, 0, 1));
    else c.lerpColors(white, orange, THREE.MathUtils.clamp((colour - 0.6) / 1.8, 0, 1));
    c.toArray(colours, i * 3);
    mags[i] = mag;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute('mag', new THREE.BufferAttribute(mags, 1));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { scale: { value: pixelRatio } },
    // Drawn first and without depth, so everything else covers them.
    depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 tint; attribute float mag; uniform float scale; varying vec3 vTint; varying float vGlow;
      void main() {
        vTint = tint;
        float brightness = clamp((6.8 - mag) / 5.0, 0.0, 1.0);
        vGlow = 0.26 + 0.74 * brightness;
        gl_PointSize = (1.3 + 2.9 * brightness * brightness) * scale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vTint; varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vTint * vGlow * smoothstep(1.0, 0.25, d), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  points.renderOrder = -10;
  points.frustumCulled = false;
  return points;
}
