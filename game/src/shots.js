// Deterministic screenshot scenes. They stage the real world, route, weather and aircraft state,
// then let the normal renderer draw the frame; nothing is composited or painted off-screen.

import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { normalize } from './terrain.js';

function markCollected(world, count) {
  world.state.route.forEach((ring, index) => {
    ring.collected = index < count;
  });
}

function stageBeforeRing(world, missionIndex, ringIndex, options) {
  world.loadMission(missionIndex);
  const state = world.state;
  const ring = state.route[ringIndex];
  const previous = ringIndex > 0 ? state.route[ringIndex - 1].center : state.mission.start;
  const direction = normalize({
    x: ring.center.x - previous.x,
    y: ring.center.y - previous.y,
    z: ring.center.z - previous.z,
  });
  const distance = options.distance ?? 170;
  const aircraft = state.aircraft;
  aircraft.position = {
    x: ring.center.x - direction.x * distance,
    y: ring.center.y - direction.y * distance,
    z: ring.center.z - direction.z * distance,
  };
  aircraft.heading = Math.atan2(direction.x, direction.z);
  aircraft.pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z)) * 0.72 + (options.pitch ?? 0);
  aircraft.roll = options.roll ?? 0.12;
  aircraft.speed = options.speed ?? 82;
  aircraft.verticalSpeed = Math.sin(aircraft.pitch) * aircraft.speed;
  aircraft.throttle = options.throttle ?? 0.76;
  aircraft.fuel = options.fuel ?? 72;
  aircraft.hull = options.hull ?? 96;
  aircraft.elapsed = options.elapsed ?? 18.4;
  aircraft.ringsPassed = ringIndex;
  aircraft.score = options.score ?? ringIndex * 1060 + 120;
  aircraft.shake = options.shake ?? state.mission.weather.turbulence * 0.25;
  aircraft.crashed = false;
  aircraft.landed = false;
  aircraft.boost = false;
  markCollected(world, ringIndex);
  state.time = options.time ?? 3.2;
  state.flash = 0;
  state.message = options.message ?? '';
  state.messageKind = options.messageKind ?? 'info';
  state.messageTimer = state.message ? 8 : 0;
  return state;
}

function stageRunway(world) {
  world.loadMission(2);
  const state = world.state;
  const runway = state.terrain.runway;
  const aircraft = state.aircraft;
  const distance = 196;
  aircraft.position = {
    x: runway.x - runway.forward.x * distance,
    y: runway.y + 44,
    z: runway.z - runway.forward.z * distance,
  };
  aircraft.heading = runway.heading;
  aircraft.pitch = -0.082;
  aircraft.roll = 0.025;
  aircraft.speed = 57;
  aircraft.verticalSpeed = Math.sin(aircraft.pitch) * aircraft.speed;
  aircraft.throttle = 0.34;
  aircraft.fuel = 31;
  aircraft.hull = 84;
  aircraft.elapsed = 43.8;
  aircraft.ringsPassed = state.route.length;
  aircraft.score = state.route.length * 1060;
  aircraft.shake = 0.04;
  aircraft.crashed = false;
  aircraft.landed = false;
  aircraft.boost = false;
  markCollected(world, state.route.length);
  state.time = 2.4;
  state.message = 'BLACKWATER TOWER // CLEARED TO LAND';
  state.messageKind = 'good';
  state.messageTimer = 8;
  return state;
}

export function stageShot(name, world) {
  if (name === 'storm') {
    stageBeforeRing(world, 1, 2, {
      distance: 166,
      roll: 0.2,
      speed: 77,
      throttle: 0.6,
      fuel: 58,
      hull: 72,
      elapsed: 27.6,
      score: 2230,
      time: 0.9,
      shake: 0.34,
      message: 'STORM FRONT // CELLS BATTER THE HULL',
      messageKind: 'danger',
    });
    return { screen: SCREEN_PLAY, viewMode: 'chase' };
  }
  if (name === 'runway') {
    stageRunway(world);
    return { screen: SCREEN_PLAY, viewMode: 'chase' };
  }
  if (name === 'cockpit') {
    stageBeforeRing(world, 0, 2, {
      distance: 154,
      roll: 0.06,
      speed: 81,
      throttle: 0.7,
      fuel: 68,
      hull: 97,
      elapsed: 21.2,
      score: 2230,
      time: 4.1,
      shake: 0.05,
      message: 'COASTAL ROUTE // FOLLOW THE AMBER GATE',
      messageKind: 'info',
    });
    return { screen: SCREEN_PLAY, viewMode: 'cockpit' };
  }
  if (name === 'title') {
    stageBeforeRing(world, 0, 1, {
      distance: 210,
      roll: 0.14,
      speed: 80,
      throttle: 0.72,
      fuel: 78,
      hull: 100,
      elapsed: 12.5,
      score: 1120,
      time: 2.2,
      shake: 0.05,
    });
    return { screen: SCREEN_TITLE, viewMode: 'chase' };
  }
  stageBeforeRing(world, 0, 1, {
    distance: 174,
    roll: 0.14,
    speed: 84,
    throttle: 0.78,
    fuel: 72,
    hull: 96,
    elapsed: 17.8,
    score: 2180,
    time: 3.4,
    shake: 0.06,
    message: 'CLIFFHARBOR // GATE 2 OF 5',
    messageKind: 'info',
  });
  return { screen: SCREEN_PLAY, viewMode: 'chase' };
}
