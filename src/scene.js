// The 3D scene. One unit is 1,000 km, for sizes and distances alike.
// Everything hangs from `world`, which is shifted so the focused body sits at the origin;
// that keeps numbers small near the camera and prevents shaking at large distances.
import * as THREE from 'three';
import { BODIES } from './bodies.js';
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
  const camera = new THREE.PerspectiveCamera(42, 1, 0.0005, 1e8);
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

  function setTime(ms) {
    for (const it of items) {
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
      if (!it.orbit || (it.body.parent && it.body.parent !== system)) continue;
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
    setSoftLight: (on) => { fill.intensity = on ? 0.5 : 0.012; },
    setOrbits: (on) => { orbitsOn = on; },
    // The planet whose moons matter now: load their maps and draw their paths.
    setSystem: (id) => { system = id; orbitsAt = NaN; wakeMoons(id); },
    fadeOrbits(focusId, planets, moons) {
      for (const { body, orbit } of items) {
        if (!orbit) continue;
        const opacity = body.parent ? (body.parent === system ? moons : 0) : body.id === focusId ? 1 : planets;
        orbit.material.opacity = opacity;
        orbit.visible = orbitsOn && opacity > 0.01;
      }
    },
  };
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
