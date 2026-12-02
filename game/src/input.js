// Lumen Reef — keyboard and mouse, reduced to one small frame of intent.
// The world never sees keys: each frame main.js asks here for a direction
// (-1..1 on each axis) and whether a dash was asked for, and steps the world.
// That keeps the world pure enough to play-test headlessly from Node.
const MOVE_KEYS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false };
  const state = {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    dashQueued: false,
    /** Keys the shell reads for menus: Enter, KeyR, KeyP, KeyM, Escape. */
    pressed: new Set(),
  };

  function onKeyDown(event) {
    const dir = MOVE_KEYS[event.code];
    if (dir) {
      held[dir] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      state.dashQueued = true;
      event.preventDefault();
      return;
    }
    state.pressed.add(event.code);
    if (event.code === 'ArrowUp' || event.code === 'ArrowDown') event.preventDefault();
  }

  function onKeyUp(event) {
    const dir = MOVE_KEYS[event.code];
    if (dir) held[dir] = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = event.clientX - rect.left;
    state.mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    state.mouseDown = true;
    state.dashQueued = true;
  }

  function onMouseUp() {
    state.mouseDown = false;
  }

  function onBlur() {
    held.up = held.down = held.left = held.right = false;
    state.mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    state,
    /** Direction for this frame, normalised; consumes a queued dash. */
    frame() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const len = Math.hypot(x, y) || 1;
      const dash = state.dashQueued;
      state.dashQueued = false;
      return { x: x / len, y: y / len, dash, hasMove: x !== 0 || y !== 0 };
    },
    /** True once for a key pressed since the last check; menus consume it. */
    consume(code) {
      if (state.pressed.has(code)) {
        state.pressed.delete(code);
        return true;
      }
      return false;
    },
    clearMenuKeys() {
      state.pressed.clear();
    },
  };
}
