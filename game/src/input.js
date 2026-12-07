// KICKOFF ARENA — input: keyboard movement, mouse aim, kick charging.
// The game is played with keyboard AND mouse: WASD/arrows to run,
// mouse to aim, hold Space (or the left mouse button) to charge the
// kick-power meter and release to strike. Shift sprints (stamina cost).
// No input state lives anywhere else; the world reads this each step.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    // Movement vector, normalised, from WASD/arrows.
    mx: 0,
    my: 0,
    sprint: false,
    // Mouse position in canvas pixels (aim point for kicks).
    aimX: 0,
    aimY: 0,
    aimActive: false,
    // Kick charge 0..1 while held; `released` fires once on release.
    charging: false,
    charge: 0,
    released: false,
    releasePower: 0,
    // One-shot UI keys, consumed by main.js each frame.
    pressedEnter: false,
    pressedR: false,
    pressedP: false,
    pressedTab: false,
    muted: false,
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function recompute() {
    let x = 0;
    let y = 0;
    if (keys.has('left')) x -= 1;
    if (keys.has('right')) x += 1;
    if (keys.has('up')) y -= 1;
    if (keys.has('down')) y += 1;
    const len = Math.hypot(x, y) || 1;
    state.mx = x / len;
    state.my = y / len;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / Math.max(1, rect.width);
    const sy = canvas.height / Math.max(1, rect.height);
    return { x: (event.clientX - rect.left) * sx, y: (event.clientY - rect.top) * sy };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter') state.pressedEnter = true;
    if (event.code === 'KeyR') state.pressedR = true;
    if (event.code === 'KeyP') state.pressedP = true;
    if (event.code === 'Tab') { state.pressedTab = true; event.preventDefault(); }
    if (event.code === 'KeyM') state.muted = !state.muted;
    if (event.code === 'Space') {
      if (!state.charging) { state.charging = true; state.charge = 0; }
      event.preventDefault();
      return;
    }
    const dir = KEYMAP[event.code];
    if (dir) { keys.add(dir); recompute(); event.preventDefault(); }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      keys.add(event.code);
      recompute();
    }
  });

  window.addEventListener('keyup', (event) => {
    const dir = KEYMAP[event.code];
    if (dir) { keys.delete(dir); recompute(); }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      keys.delete(event.code);
      recompute();
    }
    if (event.code === 'Space' && state.charging) {
      state.charging = false;
      state.released = true;
      state.releasePower = state.charge;
      state.charge = 0;
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPos(event);
    state.aimX = p.x;
    state.aimY = p.y;
    state.aimActive = true;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const p = canvasPos(event);
    state.aimX = p.x;
    state.aimY = p.y;
    state.aimActive = true;
    if (!state.charging) { state.charging = true; state.charge = 0; }
  });

  window.addEventListener('mouseup', (event) => {
    if (event.button !== 0) return;
    if (state.charging) {
      state.charging = false;
      state.released = true;
      state.releasePower = state.charge;
      state.charge = 0;
    }
  });

  // The world advances the charge while the button is held; main.js calls
  // this once per rendered frame with the frame's delta.
  state.tickCharge = function tickCharge(dt, chargeSeconds) {
    if (state.charging) {
      state.charge = Math.min(1, state.charge + dt / chargeSeconds);
    }
  };

  // Consume a released kick: main.js reads it, the world strikes the ball.
  state.consumeRelease = function consumeRelease() {
    if (!state.released) return null;
    state.released = false;
    return { power: state.releasePower, x: state.aimX, y: state.aimY, aimed: state.aimActive };
  };

  // Consume one-shot UI keys.
  state.consumeKeys = function consumeKeys() {
    const out = {
      enter: state.pressedEnter,
      r: state.pressedR,
      p: state.pressedP,
      tab: state.pressedTab,
    };
    state.pressedEnter = false;
    state.pressedR = false;
    state.pressedP = false;
    state.pressedTab = false;
    return out;
  };

  state.isMuted = function isMuted() { return state.muted; };

  return state;
}
