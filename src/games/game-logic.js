export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Resolve the shallowest overlap and only reverse an incoming velocity.
export function bounceCircleRect(ball, rect) {
  const nearX = clamp(ball.x, rect.x, rect.x + rect.w);
  const nearY = clamp(ball.y, rect.y, rect.y + rect.h);
  const dx = ball.x - nearX;
  const dy = ball.y - nearY;
  if (dx * dx + dy * dy > ball.r * ball.r) return false;
  const overlaps = [
    { n: [-1, 0], depth: ball.x + ball.r - rect.x },
    { n: [1, 0], depth: rect.x + rect.w - ball.x + ball.r },
    { n: [0, -1], depth: ball.y + ball.r - rect.y },
    { n: [0, 1], depth: rect.y + rect.h - ball.y + ball.r },
  ];
  const hit = overlaps.reduce((a, b) => a.depth < b.depth ? a : b);
  ball.x += hit.n[0] * hit.depth;
  ball.y += hit.n[1] * hit.depth;
  if (ball.vx * hit.n[0] + ball.vy * hit.n[1] < 0) {
    if (hit.n[0]) ball.vx *= -1;
    if (hit.n[1]) ball.vy *= -1;
  }
  return true;
}

export function canTurn(current, next) {
  return !(current.x === -next.x && current.y === -next.y);
}

export function stepSnake(body, direction, food, cols, rows) {
  const head = { x: body[0].x + direction.x, y: body[0].y + direction.y };
  const ate = head.x === food?.x && head.y === food?.y;
  const collisionBody = ate ? body : body.slice(0, -1);
  const dead = head.x < 0 || head.x >= cols || head.y < 0 || head.y >= rows ||
    collisionBody.some(p => p.x === head.x && p.y === head.y);
  if (dead) return { body, ate: false, dead: true };
  return { body: [head, ...body.slice(0, ate ? body.length : -1)], ate, dead: false };
}

export function chooseFood(body, cols, rows, random = Math.random) {
  const occupied = new Set(body.map(p => `${p.x},${p.y}`));
  const free = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!occupied.has(`${x},${y}`)) free.push({ x, y });
  }
  return free.length ? free[Math.min(free.length - 1, Math.floor(random() * free.length))] : null;
}
