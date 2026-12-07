// Keyboard and mouse, read into one intent per frame: where the player wants
// to go, and whether they are charging a shot, asking for a pass, sprinting.
// The rest of the game never reads a raw event, only this intent.

export function createInput(canvas) {
  const down = new Set();
  const intent = {
    mx: 0,
    my: 0,
    aimX: 640,
    aimY: 360,
    shoot: false, // left button held: charge
    shootReleased: false,
    pass: false,
    sprint: false,
    pausePressed: false,
  };
  let shootWasDown = false;

  const onKey = (e, isDown) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (isDown) down.add(k);
    else down.delete(k);
    if (isDown && (k === 'p' || k === 'escape')) intent.pausePressed = true;
    if (isDown && (k === 'e' || k === ' ')) intent.pass = true;
  };
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => down.clear());

  const toWorld = (e) => {
    const r = canvas.getBoundingClientRect();
    intent.aimX = ((e.clientX - r.left) / r.width) * canvas.width;
    intent.aimY = ((e.clientY - r.top) / r.height) * canvas.height;
  };
  canvas.addEventListener('mousemove', toWorld);
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      shootWasDown = true;
      intent.shoot = true;
    }
    if (e.button === 2) intent.pass = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) intent.shoot = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  /** Fold this frame's raw events into the intent; call once per frame before the update. */
  intent.read = () => {
    let mx = 0;
    let my = 0;
    if (down.has('a') || down.has('arrowleft')) mx -= 1;
    if (down.has('d') || down.has('arrowright')) mx += 1;
    if (down.has('w') || down.has('arrowup')) my -= 1;
    if (down.has('s') || down.has('arrowdown')) my += 1;
    const len = Math.hypot(mx, my) || 1;
    intent.mx = mx / len;
    intent.my = my / len;
    intent.sprint = down.has('shift');
    intent.shootReleased = shootWasDown && !intent.shoot;
    shootWasDown = intent.shoot;
    return intent;
  };

  /** Clear the one-frame flags after the game has acted on them. */
  intent.consume = () => {
    intent.pass = false;
    intent.shootReleased = false;
    intent.pausePressed = false;
  };

  return intent;
}
