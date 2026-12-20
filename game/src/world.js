// The sortie state machine: loads a mission, owns the route and aircraft, turns flight events into
// radio messages, and exposes the current target for the HUD and screenshots.

import { MISSIONS, missionByIndex } from './missions.js';
import { createRoute, createTerrain } from './terrain.js';
import {
  EVENT_CRASH,
  EVENT_FUEL_LOW,
  EVENT_HULL_LOW,
  EVENT_LANDED,
  EVENT_RING,
  EVENT_STORM,
  createAircraft,
  stepAircraft,
} from './flight-model.js';

export function createWorld() {
  const state = {
    missionIndex: 0,
    missionList: MISSIONS,
    mission: MISSIONS[0],
    terrain: null,
    route: null,
    aircraft: null,
    time: 0,
    message: '',
    messageKind: 'info',
    messageTimer: 0,
    flash: 0,
    wasInStorm: false,
  };

  function loadMission(index) {
    state.missionIndex = Math.max(0, Math.min(MISSIONS.length - 1, index));
    state.mission = missionByIndex(state.missionIndex);
    state.terrain = createTerrain(state.mission);
    state.route = createRoute(state.mission);
    state.aircraft = createAircraft(state.mission);
    state.time = 0;
    state.message = '';
    state.messageKind = 'info';
    state.messageTimer = 0;
    state.flash = 0;
    state.wasInStorm = false;
  }

  function reset(index = state.missionIndex) {
    loadMission(index);
  }

  function say(text, kind = 'info', seconds = 2.4) {
    state.message = text;
    state.messageKind = kind;
    state.messageTimer = seconds;
  }

  function activeTarget() {
    if (!state.aircraft || state.aircraft.landed || state.aircraft.crashed) return null;
    if (state.aircraft.ringsPassed < state.route.length) {
      const ring = state.route[state.aircraft.ringsPassed];
      return {
        kind: 'ring',
        index: ring.index,
        total: state.route.length,
        center: ring.center,
        radius: ring.radius,
        normal: ring.normal,
      };
    }
    const runway = state.terrain.runway;
    if (!runway) return null;
    return {
      kind: 'runway',
      index: state.route.length,
      total: state.route.length,
      center: { x: runway.x, y: runway.y, z: runway.z },
      radius: runway.width * 0.7,
      normal: { x: runway.forward.x, y: 0, z: runway.forward.z },
    };
  }

  function step(dt, controls, harmless = false) {
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer = Math.max(0, state.messageTimer - dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.8);
    const events = stepAircraft(state.aircraft, controls, dt, state.mission, state.terrain, state.route, harmless);
    if (harmless) return events;

    if (events & EVENT_RING) {
      state.flash = Math.max(state.flash, 0.55);
      say(`Gate cleared — ${state.aircraft.ringsPassed}/${state.route.length}`, 'good', 2);
    }
    if (events & EVENT_STORM) {
      state.flash = Math.max(state.flash, 0.3);
      if (!state.wasInStorm) say('Storm cell — hull taking damage', 'danger', 2.4);
    }
    state.wasInStorm = Boolean(state.aircraft.stormHit);
    if (events & EVENT_FUEL_LOW) say('Fuel critical — ease off the throttle', 'danger', 3);
    if (events & EVENT_HULL_LOW) say('Hull critical — keep clear of the rocks', 'danger', 3);
    if (events & EVENT_LANDED) say(`Welcome to ${state.mission.runway.name}`, 'good', 4);
    if (events & EVENT_CRASH) say('Sortie lost — press Enter to retry', 'danger', 4);
    return events;
  }

  loadMission(0);
  return { state, reset, loadMission, activeTarget, step, say };
}
