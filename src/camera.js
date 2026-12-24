// Camera that always orbits the focused body, which sits at the scene's origin.
// Because the world moves around it, the camera follows a planet through time by itself.
import * as THREE from 'three';

const MAX_DISTANCE = 1.6e7;
const TAP_PIXELS = 9, TAP_MS = 600;
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (6 * t - 15) + 10); };

export function createCameraRig(camera, element, { onTap }) {
  let yaw = 0.6, pitch = 0.55, distance = 1e6;
  let yawGoal = yaw, pitchGoal = pitch, distanceGoal = distance;
  let minDistance = 1, flight = null, moving = 0;
  const offset = new THREE.Vector3();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const limit = (d) => Math.min(MAX_DISTANCE, Math.max(minDistance, d));
  const wake = () => { moving = performance.now(); };

  // How far away a sphere of this radius must be to fill `share` of the narrower screen side.
  function fitDistance(radius, share) {
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const narrow = Math.atan(Math.tan(half) * Math.min(1, camera.aspect));
    return radius / Math.sin(narrow * share);
  }

  // `from` is where the previous focus sits as seen from the new one.
  function flyTo({ from, to, min, yaw: newYaw, pitch: newPitch }) {
    offset.add(from);
    minDistance = min;
    const start = offset.clone(), startDistance = distance, startYaw = yaw, startPitch = pitch;
    const endYaw = newYaw === undefined ? yaw : yaw + Math.atan2(Math.sin(newYaw - yaw), Math.cos(newYaw - yaw));
    const endPitch = newPitch ?? pitch;
    const high = Math.max(startDistance, to, Math.min(MAX_DISTANCE, start.length() * 0.9));
    const lift = Math.max(0, Math.log(high) - (Math.log(startDistance) + Math.log(to)) / 2);
    const seconds = reduceMotion.matches ? 0.01 : 2.4;
    const began = performance.now();
    flight = (now) => {
      const t = Math.min(1, (now - began) / 1000 / seconds);
      offset.copy(start).multiplyScalar(1 - smooth(t / 0.62));
      const s = smooth(t);
      distance = Math.exp(Math.log(startDistance) * (1 - s) + Math.log(to) * s + lift * 4 * s * (1 - s));
      yaw = startYaw + (endYaw - startYaw) * s;
      pitch = startPitch + (endPitch - startPitch) * s;
      distanceGoal = distance; yawGoal = yaw; pitchGoal = pitch;
      if (t === 1) { flight = null; offset.set(0, 0, 0); }
    };
  }

  function update(now, dt) {
    if (flight) flight(now);
    else {
      const k = 1 - Math.exp(-dt * 14);
      yaw += (yawGoal - yaw) * k;
      pitch += (pitchGoal - pitch) * k;
      distance = Math.exp(Math.log(distance) + (Math.log(distanceGoal) - Math.log(distance)) * k);
    }
    camera.position.set(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)).multiplyScalar(distance).add(offset);
    camera.up.set(0, 1, 0);
    camera.lookAt(offset);
  }

  const rotate = (dx, dy) => {
    const speed = 2.6 / element.clientHeight;
    yawGoal -= dx * speed;
    pitchGoal = Math.max(-1.5, Math.min(1.5, pitchGoal + dy * speed));
    wake();
  };
  // Zoom changes the height above the surface, so it stays gentle close to a planet.
  const zoom = (factor) => {
    const floor = minDistance * 0.8;
    distanceGoal = limit(floor + (distanceGoal - floor) * factor);
    wake();
  };

  const pointers = new Map();
  let press = null;
  element.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    element.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    press = pointers.size === 1 ? { x: e.clientX, y: e.clientY, at: performance.now() } : null;
  });
  element.addEventListener('pointermove', (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const next = { x: e.clientX, y: e.clientY };
    if (press && Math.hypot(next.x - press.x, next.y - press.y) > TAP_PIXELS) press = null;
    if (!flight && pointers.size === 1) rotate(next.x - last.x, next.y - last.y);
    else if (!flight && pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
      const before = Math.hypot(last.x - other.x, last.y - other.y), after = Math.hypot(next.x - other.x, next.y - other.y);
      if (before > 0 && after > 0) zoom(before / after);
    }
    pointers.set(e.pointerId, next);
  });
  const release = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (e.type === 'pointerup' && press && performance.now() - press.at < TAP_MS) onTap(e.clientX, e.clientY);
    press = null;
  };
  element.addEventListener('pointerup', release);
  element.addEventListener('pointercancel', release);
  element.addEventListener('wheel', (e) => {
    e.preventDefault();
    const pixels = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    if (!flight) zoom(Math.exp(Math.max(-240, Math.min(240, pixels)) * 0.0016));
  }, { passive: false });
  element.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key];
    if (flight) return;
    if (move) { rotate(...move); e.preventDefault(); }
    if (e.key === '+' || e.key === '=') zoom(0.8);
    if (e.key === '-') zoom(1.25);
  });

  return {
    flyTo, update, fitDistance,
    get distance() { return distance; },
    get busy() { return Boolean(flight) || pointers.size > 0 || performance.now() - moving < 900; },
  };
}
