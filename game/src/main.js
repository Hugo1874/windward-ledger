// Boot, input handling, fixed-step simulation and screen flow for Windward Ledger.
// ?shot=ring|storm|runway|cockpit|title stages a deterministic frame for real browser screenshots.

import { BEST_KEY, STEP } from './config.js';
import {
  ACTION_CAMERA,
  ACTION_CONFIRM,
  ACTION_MISSION_1,
  ACTION_MISSION_2,
  ACTION_MISSION_3,
  ACTION_PAUSE,
  ACTION_RESTART,
  createInput,
} from './input.js';
import {
  EVENT_CRASH,
  EVENT_FUEL_LOW,
  EVENT_HULL_LOW,
  EVENT_LANDED,
  EVENT_RING,
  EVENT_STORM,
} from './flight-model.js';
import { createAudio } from './audio.js';
import {
  SCREEN_COMPLETE,
  SCREEN_CRASHED,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBests() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveBest(missionId, score) {
  const bests = readBests();
  if (!(missionId in bests) || score > bests[missionId]) {
    bests[missionId] = score;
    try {
      window.localStorage.setItem(BEST_KEY, JSON.stringify(bests));
    } catch {
      // Private windows can disable storage; the current run still keeps its score.
    }
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.viewMode, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let viewMode = 'chase';
  let accumulator = 0;
  let last = performance.now();
  let audioStarted = false;
  let lastStormSound = -10;

  function announce(message) {
    status.textContent = message;
  }

  function startAudio() {
    if (audioStarted) return;
    audio.start();
    audioStarted = true;
  }

  function startMission(index) {
    world.reset(index);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing ${world.state.mission.name}. ${world.state.route.length} gates, then land at ${world.state.mission.runway.name}.`);
  }

  function showBoard() {
    world.loadMission(0);
    screen = SCREEN_TITLE;
    accumulator = 0;
    input.clearHeld();
    announce('Windward Ledger. Press 1, 2 or 3 to choose a sortie, then Enter to launch.');
  }

  function selectMission(index) {
    if (screen !== SCREEN_TITLE) return;
    world.loadMission(index);
    announce(`${world.state.mission.name}. ${world.state.mission.briefing} Press Enter to launch.`);
  }

  function handleActions(actions) {
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_MISSION_1) selectMission(0);
      if (actions & ACTION_MISSION_2) selectMission(1);
      if (actions & ACTION_MISSION_3) selectMission(2);
      if (actions & ACTION_CONFIRM) {
        startAudio();
        startMission(world.state.missionIndex);
      }
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        input.clearHeld();
        announce('Paused.');
      } else if (actions & ACTION_CAMERA) {
        viewMode = viewMode === 'chase' ? 'cockpit' : 'chase';
        announce(viewMode === 'chase' ? 'Chase camera.' : 'Cockpit camera.');
      } else if (actions & ACTION_RESTART) {
        startMission(world.state.missionIndex);
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_RESTART) {
        startMission(world.state.missionIndex);
      } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_COMPLETE) {
      if (actions & ACTION_RESTART) {
        startMission(world.state.missionIndex);
      } else if (actions & ACTION_CONFIRM) {
        const next = world.state.missionIndex + 1;
        if (next < world.state.missionList.length) startMission(next);
        else showBoard();
      }
      return;
    }
    if (screen === SCREEN_CRASHED && actions & (ACTION_CONFIRM | ACTION_RESTART)) {
      startMission(world.state.missionIndex);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { pitch: 0.015, roll: 0.12, throttleDelta: 0, boost: false }, true);
      return;
    }
    const events = world.step(STEP, input.controls(), false);
    if (events & EVENT_RING) audio.ring();
    if (events & EVENT_STORM && world.state.time - lastStormSound > 0.45) {
      audio.storm();
      lastStormSound = world.state.time;
    }
    if (events & (EVENT_FUEL_LOW | EVENT_HULL_LOW)) audio.alarm();
    if (events & EVENT_LANDED) {
      audio.land();
      saveBest(world.state.mission.id, world.state.aircraft.score);
      screen = SCREEN_COMPLETE;
      input.clearHeld();
      announce(`Sortie complete. Score ${Math.round(world.state.aircraft.score)}.`);
    } else if (events & EVENT_CRASH) {
      audio.crash();
      screen = SCREEN_CRASHED;
      input.clearHeld();
      announce('Sortie lost. Press Enter to retry.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions(input.takeActions());
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.update(world.state.aircraft, screen === SCREEN_TITLE || screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, viewMode, world.state.time);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      input.clearHeld();
      announce('Paused.');
    }
  });

  announce('Windward Ledger. Press 1, 2 or 3 to choose a sortie, then Enter to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
