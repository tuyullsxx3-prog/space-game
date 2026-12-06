// Keyboard and mouse input for Dustline Survey.
// Arrow keys / WASD drive, E or Space (hold) scans, Enter starts,
// M toggles sound. Touch/click: the on-screen SCAN button and the
// left/right pads set the same flags the keyboard does.
export function makeInput() {
  return {
    left: false,
    right: false,
    scan: false,
    pressed: {}, // one-shot keys, consumed by the main loop
  };
}

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyE: 'scan',
  Space: 'scan',
};

export function bindInput(input, onAction) {
  const down = (e) => {
    const flag = KEYMAP[e.code];
    if (flag) {
      input[flag] = true;
      e.preventDefault();
    }
    if (e.code === 'Enter') onAction('enter');
    if (e.code === 'KeyM') onAction('mute');
    if (e.code === 'KeyH') onAction('help');
    if (e.code === 'Escape') onAction('escape');
    if (!input.pressed[e.code]) input.pressed[e.code] = true;
  };
  const up = (e) => {
    const flag = KEYMAP[e.code];
    if (flag) input[flag] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.left = false;
    input.right = false;
    input.scan = false;
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

export function consumePress(input, code) {
  if (input.pressed[code]) {
    delete input.pressed[code];
    return true;
  }
  return false;
}
