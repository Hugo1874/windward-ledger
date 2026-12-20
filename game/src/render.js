// Composes one frame: project the world, draw the aircraft or cockpit, then lay the HUD or a
// full-screen panel over it. The 1280x720 logical view scales cleanly to any desktop window.

import { FIELD, THEMES } from './config.js';
import { createCamera } from './projection.js';
import { drawAircraft } from './render-aircraft.js';
import { drawComplete, drawCrashed, drawHud, drawPaused, drawTitle } from './render-hud.js';
import { drawScene } from './render-scene.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_CRASHED = 'crashed';

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(window.innerWidth * ratio));
    const height = Math.max(1, Math.round(window.innerHeight * ratio));
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function draw(state, screen, viewMode, time) {
    const theme = THEMES[state.mission.theme];
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#020710';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const camera = createCamera(state.aircraft, viewMode, time);
    drawScene(context, camera, state, theme, time);
    drawAircraft(context, state.aircraft, theme, time, viewMode);
    if (screen === SCREEN_TITLE) {
      drawTitle(context, state, theme, time);
      return;
    }
    drawHud(context, state, camera, theme, time, viewMode);
    if (screen === SCREEN_PAUSED) drawPaused(context, state, theme);
    else if (screen === SCREEN_COMPLETE) drawComplete(context, state, theme);
    else if (screen === SCREEN_CRASHED) drawCrashed(context, state, theme);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
