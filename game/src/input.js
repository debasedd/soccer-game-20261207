// Harbor Cup — keyboard + mouse state. One job: what the player is pressing.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    clicks: [], // queued { x, y } in canvas coordinates
    sprint: false,
  };

  const keyName = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    input.keys.add(k);
    if (k === 'shift') input.sprint = true;
    if (typeof input.onKey === 'function') input.onKey(k, true);
  });
  window.addEventListener('keyup', (e) => {
    const k = keyName(e);
    input.keys.delete(k);
    if (k === 'shift') input.sprint = false;
  });
  window.addEventListener('blur', () => { input.keys.clear(); input.sprint = false; });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.clicks.push({ x, y });
  });

  return input;
}

// Movement vector from WASD / arrow keys, normalized.
export function moveVector(input) {
  let x = 0, y = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
  const d = Math.hypot(x, y);
  if (d > 0) { x /= d; y /= d; }
  return { x, y };
}
