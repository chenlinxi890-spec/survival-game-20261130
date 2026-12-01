// Emberfall — keyboard and mouse input. The game reads this one object;
// the renderer never touches the DOM events itself.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0, mouseY: 0, // canvas pixels
    mouseDown: false,
    clicked: false, // consumed by the game loop once per click
    clickedButton: 0,
    wheel: 0,
    pressed: new Set(), // keys pressed since last poll, consumed by the loop
    anyKey: false,
  };

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
    input.anyKey = true;
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouseX = p.x; input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    input.mouseX = p.x; input.mouseY = p.y;
    input.mouseDown = true;
    input.clicked = true;
    input.clickedButton = e.button;
    input.anyKey = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); input.wheel += Math.sign(e.deltaY); }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

export function axis(input, neg, pos) {
  return (input.keys.has(pos) ? 1 : 0) - (input.keys.has(neg) ? 1 : 0);
}

// Call once per frame after the game has read the input.
export function endFrame(input) {
  input.clicked = false;
  input.pressed.clear();
  input.wheel = 0;
}
