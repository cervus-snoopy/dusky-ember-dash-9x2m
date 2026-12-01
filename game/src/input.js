// Keyboard + mouse input. Keys are tracked by code; the mouse aims the ship
// and fires while held. No input is read before the first user gesture matters.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mx: 640,
    my: 240,
    mouseDown: false,
    rightDown: false,
    actions: 0,
  };

  const onKeyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Enter' || e.code === 'Space') state.actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') state.actions |= ACTION_PAUSE;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.actions |= ACTION_DASH;
    if (e.code === 'KeyM') state.actions |= ACTION_MUTE;
  };
  const onKeyUp = (e) => keys.delete(e.code);
  const onMouseMove = (e) => {
    const r = canvas.getBoundingClientRect();
    state.mx = e.clientX - r.left;
    state.my = e.clientY - r.top;
  };
  const onMouseDown = (e) => {
    if (e.button === 0) {
      state.mouseDown = true;
      state.actions |= ACTION_CONFIRM;
    }
    if (e.button === 2) {
      state.rightDown = true;
      state.actions |= ACTION_DASH;
    }
  };
  const onMouseUp = (e) => {
    if (e.button === 0) state.mouseDown = false;
    if (e.button === 2) state.rightDown = false;
  };
  const onContext = (e) => e.preventDefault();
  const onBlur = () => {
    keys.clear();
    state.mouseDown = false;
    state.rightDown = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContext);

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  function takeActions() {
    const a = state.actions;
    state.actions = 0;
    return a;
  }

  function firing() {
    return state.mouseDown || keys.has('Space');
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('contextmenu', onContext);
  }

  return { state, direction, takeActions, firing, destroy };
}
