// Keyboard state for the sedan. Arrows and WASD both drive; Space is
// the nitro bottle; Enter starts and restarts the race. The state is a
// plain object the player physics reads each frame.

export function makeInput() {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    nitro: false,
    confirm: false, // set for one frame when Enter goes down
    attach(target) {
      const down = (event) => {
        if (setKey(input, event.code, true)) event.preventDefault();
        if (event.code === 'Enter') input.confirm = true;
      };
      const up = (event) => {
        if (setKey(input, event.code, false)) event.preventDefault();
      };
      target.addEventListener('keydown', down);
      target.addEventListener('keyup', up);
      target.addEventListener('blur', () => {
        input.left = input.right = input.up = input.down = input.nitro = false;
      });
    },
    // Let staged scenes and tests drive without a keyboard.
    set(patch) {
      Object.assign(input, patch);
    },
    takeConfirm() {
      const was = input.confirm;
      input.confirm = false;
      return was;
    },
  };
  return input;
}

function setKey(input, code, value) {
  switch (code) {
    case 'ArrowLeft':
    case 'KeyA':
      input.left = value;
      return true;
    case 'ArrowRight':
    case 'KeyD':
      input.right = value;
      return true;
    case 'ArrowUp':
    case 'KeyW':
      input.up = value;
      return true;
    case 'ArrowDown':
    case 'KeyS':
      input.down = value;
      return true;
    case 'Space':
      input.nitro = value;
      return true;
    default:
      return false;
  }
}
