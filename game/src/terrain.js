// Builds deterministic island geometry, runway data, storm cells, clouds and the gate route from a
// mission definition. Rendering reads these plain points; physics reads groundHeightAt().

import { createRandom, range } from './random.js';

const TAU = Math.PI * 2;

export function normalize(vector) {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1;
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length };
}

export function angleDelta(from, to) {
  let delta = (to - from) % TAU;
  if (delta > Math.PI) delta -= TAU;
  if (delta < -Math.PI) delta += TAU;
  return delta;
}

function shapeRing(island, radius, y, random, segments = 16) {
  const points = [];
  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * TAU;
    const wobble = 0.88 + random() * 0.22;
    points.push({
      x: island.x + Math.cos(angle) * radius * wobble,
      y,
      z: island.z + Math.sin(angle) * radius * wobble,
    });
  }
  return points;
}

function ridgeFacets(mid, peak, height, random) {
  const facets = [];
  for (let index = 0; index < mid.length; index += 1) {
    const next = mid[(index + 1) % mid.length];
    facets.push({
      points: [mid[index], next, peak],
      tone: (index + Math.floor(random() * 2)) % 3 === 0 ? 'dark' : 'light',
    });
  }
  const cap = [];
  for (let index = 0; index < 10; index += 1) {
    const angle = (index / 10) * TAU;
    const radius = 0.12 + random() * 0.05;
    cap.push({
      x: peak.x + Math.cos(angle) * radius * (height * 0.2),
      y: peak.y - height * 0.14,
      z: peak.z + Math.sin(angle) * radius * (height * 0.2),
    });
  }
  return { facets, snowCap: cap };
}

function buildIsland(definition) {
  const random = createRandom(definition.seed);
  const { x, z, radius, height, kind } = definition;
  const base = shapeRing({ x, z }, radius, 0.15, random);
  const island = { ...definition, base, mid: [], facets: [], snowCap: null, crater: null };

  if (kind === 'airfield') {
    island.top = shapeRing({ x, z }, radius * 0.86, height, random);
    island.mid = shapeRing({ x, z }, radius * 0.93, height * 0.55, random);
    return island;
  }

  const midRadius = kind === 'volcano' ? radius * 0.55 : radius * 0.64;
  const midY = kind === 'volcano' ? height * 0.3 : height * 0.34;
  island.mid = shapeRing({ x, z }, midRadius, midY, random);

  if (kind === 'volcano') {
    const rim = [];
    for (let index = 0; index < 16; index += 1) {
      const angle = (index / 16) * TAU;
      const wobble = 0.9 + random() * 0.2;
      rim.push({
        x: x + Math.cos(angle) * radius * 0.2 * wobble,
        y: height * 0.88,
        z: z + Math.sin(angle) * radius * 0.2 * wobble,
      });
    }
    for (let index = 0; index < 16; index += 1) {
      const next = (index + 1) % 16;
      island.facets.push({
        points: [island.mid[index], island.mid[next], rim[next], rim[index]],
        tone: index % 3 === 0 ? 'dark' : index % 3 === 1 ? 'rock' : 'light',
      });
    }
    island.crater = {
      center: { x, y: height * 0.9, z },
      radius: radius * 0.085,
      rim,
    };
    return island;
  }

  const peak = {
    x: x + range(random, -radius * 0.09, radius * 0.09),
    y: height,
    z: z + range(random, -radius * 0.09, radius * 0.09),
  };
  const secondary = {
    x: x + range(random, -radius * 0.28, radius * 0.28),
    y: height * (kind === 'ridge' ? 0.76 : 0.68),
    z: z + range(random, -radius * 0.28, radius * 0.28),
  };
  island.peak = peak;
  island.secondary = secondary;
  const main = ridgeFacets(island.mid, peak, height, random);
  island.facets.push(...main.facets);
  island.snowCap = main.snowCap;
  for (let index = 0; index < 8; index += 1) {
    const left = island.mid[(index * 2) % 16];
    const right = island.mid[(index * 2 + 2) % 16];
    island.facets.push({ points: [left, right, secondary], tone: index % 2 === 0 ? 'dark' : 'rock' });
  }
  if (kind === 'grass') {
    island.top = shapeRing({ x, z }, radius * 0.5, height * 0.52, random, 14);
  }
  return island;
}

function createClouds(mission) {
  const random = createRandom(mission.start.z + mission.rings.length * 97 + mission.islands.length * 31);
  const clouds = [];
  for (let index = 0; index < 18; index += 1) {
    clouds.push({
      x: range(random, -420, 420),
      y: range(random, 245, 430),
      z: range(random, -120, 1700),
      radius: range(random, 55, 145),
      seed: random(),
    });
  }
  return clouds;
}

export function createRoute(mission) {
  const route = [];
  let previous = { x: mission.start.x, y: mission.start.y, z: mission.start.z };
  for (let index = 0; index < mission.rings.length; index += 1) {
    const ring = mission.rings[index];
    const normal = normalize({
      x: ring.x - previous.x,
      y: ring.y - previous.y,
      z: ring.z - previous.z,
    });
    route.push({
      index,
      center: { x: ring.x, y: ring.y, z: ring.z },
      radius: ring.radius,
      normal,
      collected: false,
    });
    previous = ring;
  }
  return route;
}

export function createTerrain(mission) {
  const runway = mission.runway
    ? {
        ...mission.runway,
        forward: { x: Math.sin(mission.runway.heading), z: Math.cos(mission.runway.heading) },
        right: { x: Math.cos(mission.runway.heading), z: -Math.sin(mission.runway.heading) },
      }
    : null;
  return {
    islands: mission.islands.map(buildIsland),
    runway,
    stormCells: mission.stormCells.map((cell) => ({ ...cell })),
    clouds: createClouds(mission),
  };
}

export function groundHeightAt(terrain, x, z) {
  let highest = 0;
  for (const island of terrain.islands) {
    const distance = Math.hypot(x - island.x, z - island.z);
    const ratio = distance / island.radius;
    if (ratio >= 1) continue;
    let height;
    if (island.kind === 'airfield') {
      height = ratio <= 0.86 ? island.height : island.height * Math.max(0, (1 - ratio) / 0.14);
    } else {
      height = island.height * Math.pow(1 - ratio, 1.45) * 0.9;
    }
    if (height > highest) highest = height;
  }
  return highest;
}
