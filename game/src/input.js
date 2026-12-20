// Keyboard and mouse controls. Held keys and a drag stick feed the flight model; one-shot presses
// are queued as bit flags so a quick tap between frames is never lost.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CAMERA = 4;
export const ACTION_RESTART = 8;
export const ACTION_MISSION_1 = 16;
export const ACTION_MISSION_2 = 32;
export const ACTION_MISSION_3 = 64;

const PITCH_UP = new Set(['KeyW', 'ArrowUp']);
const PITCH_DOWN = new Set(['KeyS', 'ArrowDown']);
const ROLL_LEFT = new Set(['KeyA', 'ArrowLeft']);
const ROLL_RIGHT = new Set(['KeyD', 'ArrowRight']);
const THROTTLE_UP = new Set(['ShiftLeft', 'ShiftRight', 'Equal', 'NumpadAdd']);
const THROTTLE_DOWN = new Set(['ControlLeft', 'ControlRight', 'Minus', 'NumpadSubtract']);
const CONFIRM = new Set(['Enter', 'NumpadEnter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const CAMERA = new Set(['KeyC']);

export function createInput(target) {
  let pitchUp = false;
  let pitchDown = false;
  let rollLeft = false;
  let rollRight = false;
  let throttleUp = false;
  let throttleDown = false;
  let boostHeld = false;
  let actions = 0;
  let wheelThrottle = 0;
  let dragging = false;
  let mousePitch = 0;
  let mouseRoll = 0;

  function queueKey(event) {
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else if (CAMERA.has(event.code)) actions |= ACTION_CAMERA;
    else if (event.code === 'Digit1') actions |= ACTION_MISSION_1;
    else if (event.code === 'Digit2') actions |= ACTION_MISSION_2;
    else if (event.code === 'Digit3') actions |= ACTION_MISSION_3;
  }

  window.addEventListener('keydown', (event) => {
    if (PITCH_UP.has(event.code)) pitchUp = true;
    else if (PITCH_DOWN.has(event.code)) pitchDown = true;
    else if (ROLL_LEFT.has(event.code)) rollLeft = true;
    else if (ROLL_RIGHT.has(event.code)) rollRight = true;
    else if (THROTTLE_UP.has(event.code)) throttleUp = true;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = true;
    else if (event.code === 'Space') boostHeld = true;
    if (!event.repeat) queueKey(event);
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (PITCH_UP.has(event.code)) pitchUp = false;
    else if (PITCH_DOWN.has(event.code)) pitchDown = false;
    else if (ROLL_LEFT.has(event.code)) rollLeft = false;
    else if (ROLL_RIGHT.has(event.code)) rollRight = false;
    else if (THROTTLE_UP.has(event.code)) throttleUp = false;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = false;
    else if (event.code === 'Space') boostHeld = false;
  });

  function clearHeld() {
    pitchUp = false;
    pitchDown = false;
    rollLeft = false;
    rollRight = false;
    throttleUp = false;
    throttleDown = false;
    boostHeld = false;
    dragging = false;
    mousePitch = 0;
    mouseRoll = 0;
  }

  window.addEventListener('blur', clearHeld);

  function updateMouse(event) {
    if (!dragging) return;
    const bounds = target.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    mouseRoll = Math.max(-1, Math.min(1, (x - 0.5) * 3.6));
    mousePitch = Math.max(-1, Math.min(1, (0.5 - y) * 3.6));
  }

  target.addEventListener('pointerdown', (event) => {
    dragging = true;
    actions |= ACTION_CONFIRM;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional; drag still works while the pointer stays over the canvas.
    }
    updateMouse(event);
  });
  target.addEventListener('pointermove', updateMouse);
  target.addEventListener('pointerup', () => {
    dragging = false;
    mousePitch = 0;
    mouseRoll = 0;
  });
  target.addEventListener('pointercancel', () => {
    dragging = false;
    mousePitch = 0;
    mouseRoll = 0;
  });
  target.addEventListener(
    'wheel',
    (event) => {
      wheelThrottle = Math.max(-0.18, Math.min(0.18, wheelThrottle - Math.sign(event.deltaY) * 0.06));
      event.preventDefault();
    },
    { passive: false },
  );

  return {
    controls() {
      const keyPitch = (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0);
      const keyRoll = (rollRight ? 1 : 0) - (rollLeft ? 1 : 0);
      const pitch = Math.max(-1, Math.min(1, keyPitch + mousePitch));
      const roll = Math.max(-1, Math.min(1, keyRoll + mouseRoll));
      const throttleDelta = (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0) + wheelThrottle;
      wheelThrottle = 0;
      return { pitch, roll, throttleDelta, boost: boostHeld };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    clearHeld,
  };
}
