// Three complete sorties for Windward Ledger. Each mission changes the route, weather, fuel budget
// and terrain, while keeping the same readable flight loop: gates first, runway second.

const ring = (x, y, z, radius = 24) => ({ x, y, z, radius });

export const MISSIONS = [
  {
    id: 'dawn-run',
    number: 1,
    name: 'Dawn Run',
    subtitle: 'Archipelago Air Mail',
    briefing: 'Carry seed packets through five sky gates, then land at Cliffharbor.',
    theme: 'dawn',
    difficulty: 'CALM',
    fuel: 84,
    hull: 100,
    parTime: 52,
    start: { x: 0, y: 155, z: -260, heading: 0 },
    rings: [
      ring(25, 150, 90),
      ring(100, 165, 330, 26),
      ring(10, 135, 580),
      ring(-110, 155, 820, 26),
      ring(-45, 100, 1060),
    ],
    runway: { x: -35, y: 26, z: 1270, heading: 0.03, length: 180, width: 22, name: 'Cliffharbor' },
    islands: [
      { x: -170, z: 60, radius: 150, height: 78, kind: 'ridge', seed: 11, name: 'Gullwing Ridge' },
      { x: 190, z: 240, radius: 135, height: 58, kind: 'grass', seed: 12, name: 'Fern Cay' },
      { x: -250, z: 480, radius: 190, height: 118, kind: 'ridge', seed: 13, name: 'Crown Peak' },
      { x: 170, z: 720, radius: 130, height: 50, kind: 'grass', seed: 14, name: 'Coral Shelf' },
      { x: -40, z: 1300, radius: 210, height: 26, kind: 'airfield', seed: 15, name: 'Cliffharbor' },
      { x: 320, z: 1020, radius: 160, height: 70, kind: 'ridge', seed: 16, name: 'Eastwatch' },
      { x: -360, z: 980, radius: 150, height: 90, kind: 'ridge', seed: 17, name: 'Sable Horn' },
    ],
    stormCells: [],
    weather: { wind: { x: 1.8, z: 0.6 }, turbulence: 0.15, visibility: 1 },
  },
  {
    id: 'storm-survey',
    number: 2,
    name: 'Storm Survey',
    subtitle: 'Volcanic Beacon Line',
    briefing: 'Ride the lightning past six survey gates, then return to Ashport.',
    theme: 'storm',
    difficulty: 'ROUGH',
    fuel: 70,
    hull: 100,
    parTime: 62,
    start: { x: -60, y: 190, z: -260, heading: 0.04 },
    rings: [
      ring(-40, 175, 100, 26),
      ring(85, 195, 350, 28),
      ring(155, 165, 610, 26),
      ring(45, 130, 860, 26),
      ring(-125, 160, 1090, 26),
      ring(-90, 88, 1310, 24),
    ],
    runway: { x: -80, y: 28, z: 1560, heading: -0.02, length: 170, width: 22, name: 'Ashport' },
    islands: [
      { x: -180, z: 80, radius: 150, height: 110, kind: 'volcano', seed: 21, name: 'Ember Isle' },
      { x: 200, z: 300, radius: 140, height: 90, kind: 'volcano', seed: 22, name: 'Cinder Cay' },
      { x: -220, z: 580, radius: 170, height: 150, kind: 'volcano', seed: 23, name: 'Mount Cael' },
      { x: 180, z: 820, radius: 150, height: 100, kind: 'volcano', seed: 24, name: 'Blackstack' },
      { x: -80, z: 1590, radius: 200, height: 28, kind: 'airfield', seed: 25, name: 'Ashport' },
      { x: 330, z: 1100, radius: 170, height: 120, kind: 'volcano', seed: 26, name: 'Far Kiln' },
    ],
    stormCells: [
      { x: 205, z: 500, radius: 50, height: 260 },
      { x: -170, z: 760, radius: 58, height: 280 },
      { x: 120, z: 1030, radius: 52, height: 250 },
    ],
    weather: { wind: { x: -4.2, z: 1.4 }, turbulence: 0.55, visibility: 0.86 },
  },
  {
    id: 'night-rescue',
    number: 3,
    name: 'Night Rescue',
    subtitle: 'Lights Over Blackwater',
    briefing: 'Deliver blood plasma through four night gates and land at Blackwater.',
    theme: 'night',
    difficulty: 'TIGHT',
    fuel: 58,
    hull: 100,
    parTime: 58,
    start: { x: 30, y: 170, z: -230, heading: 0 },
    rings: [
      ring(15, 155, 130),
      ring(-90, 135, 380),
      ring(-150, 105, 650),
      ring(-55, 85, 920),
    ],
    runway: { x: -30, y: 24, z: 1120, heading: 0.02, length: 170, width: 22, name: 'Blackwater' },
    islands: [
      { x: -180, z: 100, radius: 160, height: 70, kind: 'ridge', seed: 31, name: 'Moth Ridge' },
      { x: 190, z: 300, radius: 140, height: 55, kind: 'grass', seed: 32, name: 'Glass Cay' },
      { x: -260, z: 560, radius: 180, height: 100, kind: 'ridge', seed: 33, name: 'Northstar Bluff' },
      { x: 150, z: 780, radius: 130, height: 50, kind: 'grass', seed: 34, name: 'Lantern Shoal' },
      { x: -30, z: 1150, radius: 210, height: 24, kind: 'airfield', seed: 35, name: 'Blackwater' },
    ],
    stormCells: [
      { x: 120, z: 620, radius: 45, height: 240 },
      { x: -180, z: 900, radius: 48, height: 250 },
    ],
    weather: { wind: { x: -3.2, z: 0.8 }, turbulence: 0.35, visibility: 0.9 },
  },
];

export function missionByIndex(index) {
  return MISSIONS[Math.max(0, Math.min(MISSIONS.length - 1, index))];
}
