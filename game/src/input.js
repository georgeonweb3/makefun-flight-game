// input.js: keyboard, mouse and touch, folded into one frame of intent:
// { steer: -1..1, lift: -1..1, throttle: -1..1, boost: boolean } plus edge
// events (start, pause, restart, mute). Pointer steering is relative: drag
// left/right to bank, up/down to climb/descend; the plane follows the drag.

export function makeInput() {
  return {
    keys: new Set(),
    steer: 0,
    lift: 0,
    throttle: 0,
    boost: false,
    pointerDown: false,
    pointerX: null,
    pointerY: null,
    lastPointerX: null,
    lastPointerY: null,
    pressed: [], // edge events consumed by main.js each frame
  };
}

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'throttleUp',
  ArrowDown: 'throttleDown',
  KeyW: 'up',
  KeyS: 'down',
  Space: 'boost',
  Enter: 'start',
  KeyP: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
};

export function bindInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    e.preventDefault();
    if (!e.repeat) {
      input.keys.add(action);
      if (action === 'start' || action === 'pause' ||
          action === 'restart' || action === 'mute') {
        input.pressed.push(action);
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());

  const pos = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  canvas.addEventListener('pointerdown', (e) => {
    const p = pos(e);
    input.pointerDown = true;
    input.pointerX = p.x;
    input.pointerY = p.y;
    input.lastPointerX = p.x;
    input.lastPointerY = p.y;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!input.pointerDown) return;
    const p = pos(e);
    input.pointerX = p.x;
    input.pointerY = p.y;
  });
  const release = () => {
    input.pointerDown = false;
    input.pointerX = null;
    input.pointerY = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
}

// Read the current intent for this frame. Pointer drag steers toward the
// drag delta; keys steer directly. Keyboard wins when both are held.
export function readInput(input) {
  let steer = 0;
  let lift = 0;
  if (input.keys.has('left')) steer -= 1;
  if (input.keys.has('right')) steer += 1;
  if (input.keys.has('up')) lift += 1;
  if (input.keys.has('down')) lift -= 1;
  if (input.pointerDown && input.pointerX !== null) {
    const dx = (input.pointerX - input.lastPointerX) / 90;
    const dy = (input.pointerY - input.lastPointerY) / 90;
    if (Math.abs(dx) > 0.05) steer = Math.max(-1, Math.min(1, dx * 3));
    if (Math.abs(dy) > 0.05) lift = Math.max(-1, Math.min(1, -dy * 3));
    input.lastPointerX = input.pointerX;
    input.lastPointerY = input.pointerY;
  }
  let throttle = 0;
  if (input.keys.has('throttleUp')) throttle += 1;
  if (input.keys.has('throttleDown')) throttle -= 1;
  return {
    steer,
    lift,
    throttle,
    boost: input.keys.has('boost') || input.pointerDown,
  };
}

export function takePressed(input) {
  const out = input.pressed;
  input.pressed = [];
  return out;
}
