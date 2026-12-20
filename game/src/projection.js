// Camera basis and perspective projection for the chase and cockpit views. World units are metres;
// the camera follows the aircraft without fighting its bank.

import { FIELD, FOCAL } from './config.js';

const WORLD_UP = { x: 0, y: 1, z: 0 };

export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function subtract(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(vector, amount) {
  return { x: vector.x * amount, y: vector.y * amount, z: vector.z * amount };
}

export function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function normalize(vector) {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1;
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length };
}

function rotateBasis(right, up, angle) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return {
    right: normalize({
      x: right.x * cosine + up.x * sine,
      y: right.y * cosine + up.y * sine,
      z: right.z * cosine + up.z * sine,
    }),
    up: normalize({
      x: up.x * cosine - right.x * sine,
      y: up.y * cosine - right.y * sine,
      z: up.z * cosine - right.z * sine,
    }),
  };
}

export function createCamera(aircraft, viewMode, time) {
  const cosinePitch = Math.cos(aircraft.pitch);
  const forward = {
    x: Math.sin(aircraft.heading) * cosinePitch,
    y: Math.sin(aircraft.pitch),
    z: Math.cos(aircraft.heading) * cosinePitch,
  };
  const flatRight = { x: Math.cos(aircraft.heading), y: 0, z: -Math.sin(aircraft.heading) };
  const aircraftUp = normalize(cross(forward, flatRight));
  const shake = aircraft.shake || 0;
  const shakeX = Math.sin(time * 27.1) * shake * 0.42;
  const shakeY = Math.sin(time * 33.7 + 1.2) * shake * 0.32;

  let position;
  let target;
  let camForward;
  let rollAngle;

  if (viewMode === 'cockpit') {
    position = add(add(aircraft.position, scale(forward, 2.1)), scale(aircraftUp, 1.05));
    target = add(position, add(scale(forward, 90), scale(aircraftUp, 0.35 + shakeY * 0.25)));
    camForward = normalize(subtract(target, position));
    rollAngle = aircraft.roll * 0.88 + shakeX * 0.035;
  } else {
    position = add(add(aircraft.position, scale(forward, -24)), scale(aircraftUp, 6.4));
    target = add(
      add(aircraft.position, scale(forward, 58)),
      scale(aircraftUp, 1.2 + shakeY * 0.55),
    );
    camForward = normalize(subtract(target, position));
    rollAngle = aircraft.roll * 0.52 + shakeX * 0.02;
  }

  let right = normalize(cross(WORLD_UP, camForward));
  let up = normalize(cross(camForward, right));
  const rotated = rotateBasis(right, up, rollAngle);
  right = rotated.right;
  up = rotated.up;

  return {
    position,
    forward: camForward,
    right,
    up,
    focal: FOCAL,
    width: FIELD.width,
    height: FIELD.height,
    viewMode,
  };
}

export function projectPoint(camera, point) {
  const relative = subtract(point, camera.position);
  const cx = dot(relative, camera.right);
  const cy = dot(relative, camera.up);
  const cz = dot(relative, camera.forward);
  if (cz < 1.4) return null;
  const scaleFactor = camera.focal / cz;
  return {
    x: camera.width / 2 + cx * scaleFactor,
    y: camera.height / 2 - cy * scaleFactor,
    z: cz,
    scale: scaleFactor,
  };
}

export function projectMany(camera, points) {
  const projected = [];
  for (const point of points) {
    const screen = projectPoint(camera, point);
    if (screen === null) return null;
    projected.push(screen);
  }
  return projected;
}
