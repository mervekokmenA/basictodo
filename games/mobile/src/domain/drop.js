// Rope physics in 0..1 coordinates.
export const GOAL_Y = 0.86;
export function newDrop(random = Math.random) {
  return {
    anchor: 0.5, target: 0.5, depth: 0.08, swing: 0, velocity: 0, clock: 0,
    care: 1, hurt: 0, holding: false, done: false,
    obstacles: [
      { x: 0.2 + random() * 0.25, y: 0.34, kind: 'cat' },
      { x: 0.55 + random() * 0.25, y: 0.52, kind: 'ac' },
      { x: 0.2 + random() * 0.5, y: 0.69, kind: 'laundry' },
    ],
    goal: 0.2 + random() * 0.6,
  };
}
export function step(s, dt) {
  if (s.done) return s;
  dt = Math.min(dt, 0.05);
  s.clock += dt;
  const wind = Math.sin(s.clock * 0.9) * 0.12;
  const old = s.anchor;
  s.anchor += (s.target - s.anchor) * Math.min(1, dt * 6);
  s.velocity += (-s.swing * 9 + wind - s.velocity * 1.2) * dt - (s.anchor - old) * 0.5;
  s.swing = Math.max(-0.3, Math.min(0.3, s.swing + s.velocity * dt));
  if (s.holding) s.depth = Math.min(GOAL_Y, s.depth + dt * 0.17);
  s.hurt = Math.max(0, s.hurt - dt);
  const x = s.anchor + s.swing;
  for (const o of s.obstacles) {
    if (!s.hurt && Math.abs(x - o.x) < 0.12 && Math.abs(s.depth - o.y) < 0.045) {
      s.care = Math.max(0, s.care - 0.25);
      s.hurt = 1;
      s.velocity += x < o.x ? -0.35 : 0.35;
    }
  }
  if (s.depth >= GOAL_Y) {
    if (Math.abs(x - s.goal) < 0.11) s.done = true;
    else if (!s.holding) s.depth -= dt * 0.1;
  }
  return s;
}
