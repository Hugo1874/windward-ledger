// Flight physics and sortie rules. This module knows nothing about drawing: it advances the
// aircraft, burns fuel, applies storm and terrain damage, collects gates and judges the landing.

import { AIRCRAFT } from './config.js';
import { clamp } from './random.js';
import { angleDelta, groundHeightAt } from './terrain.js';

export const EVENT_RING = 1;
export const EVENT_LANDED = 2;
export const EVENT_CRASH = 4;
export const EVENT_STORM = 8;
export const EVENT_FUEL_LOW = 16;
export const EVENT_HULL_LOW = 32;
export const EVENT_BOOST = 64;

export function createAircraft(mission) {
  return {
    position: { x: mission.start.x, y: mission.start.y, z: mission.start.z },
    heading: mission.start.heading,
    pitch: 0,
    roll: 0,
    speed: AIRCRAFT.cruiseSpeed,
    verticalSpeed: 0,
    throttle: 0.66,
    fuel: mission.fuel,
    hull: mission.hull,
    elapsed: 0,
    ringsPassed: 0,
    score: 0,
    boost: false,
    stormHit: false,
    shake: 0,
    fuelOutTimer: 0,
    lowFuelWarned: false,
    lowHullWarned: false,
    crashed: false,
    landed: false,
    landingQuality: 0,
    lastRingAt: -10,
  };
}

function runwayCoordinates(runway, x, z) {
  const dx = x - runway.x;
  const dz = z - runway.z;
  return {
    along: dx * runway.forward.x + dz * runway.forward.z,
    lateral: dx * runway.right.x + dz * runway.right.z,
  };
}

function inStorm(mission, x, y, z) {
  for (const cell of mission.stormCells) {
    if (y > 18 && y < cell.height && Math.hypot(x - cell.x, z - cell.z) < cell.radius) return true;
  }
  return false;
}

export function stepAircraft(aircraft, controls, dt, mission, terrain, route, harmless = false) {
  let events = 0;
  aircraft.elapsed += dt;
  aircraft.throttle = clamp(aircraft.throttle + controls.throttleDelta * 0.82 * dt, 0, 1);
  aircraft.boost = !harmless && controls.boost && aircraft.fuel > 0.5 && aircraft.throttle > 0.18;

  const bankTarget = controls.roll * AIRCRAFT.maxBank;
  const pitchTarget = controls.pitch * AIRCRAFT.maxPitch;
  aircraft.roll += (bankTarget - aircraft.roll) * (1 - Math.exp(-dt * 5.2));
  aircraft.pitch += (pitchTarget - aircraft.pitch) * (1 - Math.exp(-dt * 3.6));

  const speedFactor = 0.62 + Math.min(1.15, aircraft.speed / 105) * 0.55;
  const hullFactor = 0.72 + (aircraft.hull / 100) * 0.28;
  const turnRate = Math.sin(aircraft.roll) * AIRCRAFT.turnRate * speedFactor * hullFactor;
  const turbulence = mission.weather.turbulence * 0.018;
  aircraft.heading += (turnRate + Math.sin(aircraft.elapsed * 2.3) * turbulence) * dt;

  let targetSpeed = AIRCRAFT.cruiseSpeed + aircraft.throttle * AIRCRAFT.throttleSpeed;
  if (aircraft.boost) targetSpeed += AIRCRAFT.boostSpeed;
  if (aircraft.pitch > 0) targetSpeed -= aircraft.pitch * 38;
  else targetSpeed -= aircraft.pitch * 34;
  if (aircraft.hull < 35) targetSpeed -= 8;
  if (aircraft.fuel <= 0) targetSpeed = Math.min(targetSpeed, 34);
  targetSpeed = clamp(targetSpeed, AIRCRAFT.minSpeed, AIRCRAFT.maxSpeed);
  const response = AIRCRAFT.speedResponse * dt;
  aircraft.speed += clamp(targetSpeed - aircraft.speed, -response, response);

  const horizontal = Math.cos(aircraft.pitch) * aircraft.speed;
  aircraft.verticalSpeed = Math.sin(aircraft.pitch) * aircraft.speed;
  aircraft.position.x += Math.sin(aircraft.heading) * horizontal * dt + mission.weather.wind.x * 0.16 * dt;
  aircraft.position.z += Math.cos(aircraft.heading) * horizontal * dt + mission.weather.wind.z * 0.16 * dt;
  aircraft.position.y += aircraft.verticalSpeed * dt;

  if (aircraft.position.y > 520) {
    aircraft.position.y = 520;
    aircraft.pitch = Math.min(aircraft.pitch, 0);
  }

  const storm = !harmless && inStorm(mission, aircraft.position.x, aircraft.position.y, aircraft.position.z);
  aircraft.stormHit = storm;
  const targetShake = storm ? 0.85 : mission.weather.turbulence * 0.22 + (aircraft.hull < 35 ? 0.14 : 0);
  aircraft.shake += (targetShake - aircraft.shake) * (1 - Math.exp(-dt * 4.5));

  if (harmless) return events;

  const fuelBurn =
    0.55 +
    aircraft.throttle * 0.85 +
    (aircraft.boost ? 1.2 : 0) +
    Math.abs(aircraft.roll) * 0.12 +
    (aircraft.hull < 35 ? 0.2 : 0);
  aircraft.fuel = Math.max(0, aircraft.fuel - fuelBurn * dt);
  if (aircraft.fuel <= 0) aircraft.fuelOutTimer += dt;
  if (storm) {
    aircraft.hull = Math.max(0, aircraft.hull - 27 * dt);
    events |= EVENT_STORM;
  }
  if (aircraft.boost) events |= EVENT_BOOST;

  if (!aircraft.lowFuelWarned && aircraft.fuel < 20) {
    aircraft.lowFuelWarned = true;
    events |= EVENT_FUEL_LOW;
  }
  if (!aircraft.lowHullWarned && aircraft.hull < 32) {
    aircraft.lowHullWarned = true;
    events |= EVENT_HULL_LOW;
  }

  const nextRing = route[aircraft.ringsPassed];
  if (nextRing) {
    const distance = Math.hypot(
      aircraft.position.x - nextRing.center.x,
      aircraft.position.y - nextRing.center.y,
      aircraft.position.z - nextRing.center.z,
    );
    if (distance <= nextRing.radius + 2) {
      nextRing.collected = true;
      aircraft.ringsPassed += 1;
      aircraft.fuel = Math.min(100, aircraft.fuel + AIRCRAFT.ringFuelGain);
      aircraft.score += AIRCRAFT.ringScore + Math.max(0, Math.round((nextRing.radius - distance) * 12));
      aircraft.lastRingAt = aircraft.elapsed;
      events |= EVENT_RING;
    }
  }

  if (aircraft.ringsPassed >= route.length && terrain.runway) {
    const runway = terrain.runway;
    const local = runwayCoordinates(runway, aircraft.position.x, aircraft.position.z);
    const overRunway = Math.abs(local.along) <= runway.length / 2 && Math.abs(local.lateral) <= runway.width / 2 + 2.5;
    const aligned = Math.abs(angleDelta(aircraft.heading, runway.heading)) < 0.42;
    const landingWindow =
      overRunway &&
      aircraft.position.y <= runway.y + 5.5 &&
      aircraft.speed < 76 &&
      aligned &&
      Math.abs(aircraft.verticalSpeed) < 18 &&
      Math.abs(aircraft.roll) < 0.5;
    if (landingWindow) {
        aircraft.landed = true;
        aircraft.landingQuality = clamp(
          1 -
            Math.abs(local.lateral) / runway.width -
            Math.abs(aircraft.verticalSpeed) / 28 -
            Math.abs(angleDelta(aircraft.heading, runway.heading)) / 1.4,
          0,
          1,
        );
        aircraft.score +=
          AIRCRAFT.landingScore +
          Math.max(0, Math.round((mission.parTime - aircraft.elapsed) * 100)) +
          Math.round(aircraft.fuel * 24 + aircraft.hull * 18 + aircraft.landingQuality * 1200);
        aircraft.throttle = 0;
        events |= EVENT_LANDED;
        return events;
    }
    if (overRunway && aircraft.position.y <= runway.y + 1.6) {
      aircraft.crashed = true;
      events |= EVENT_CRASH;
      return events;
    }
  }

  const ground = groundHeightAt(terrain, aircraft.position.x, aircraft.position.z);
  if (aircraft.position.y <= ground + 3.4) {
    aircraft.crashed = true;
    aircraft.hull = 0;
    events |= EVENT_CRASH;
  } else if (aircraft.hull <= 0) {
    aircraft.crashed = true;
    events |= EVENT_CRASH;
  } else if (aircraft.fuelOutTimer > 3.2 || (aircraft.fuel <= 0 && aircraft.speed < 34)) {
    aircraft.crashed = true;
    events |= EVENT_CRASH;
  }

  return events;
}
