// One player's body: accelerate toward a wanted velocity, keep players from
// standing inside each other, and spend and refill stamina. The AI and the
// human both steer through here, so everyone obeys the same legs.

import { PLAYER, clamp } from './config.js';

/** Move a player toward the wanted velocity (wx, wy) this frame, in-place. */
export function steer(p, wx, wy, dt, speedMax) {
  const dx = wx - p.vx;
  const dy = wy - p.vy;
  const d = Math.hypot(dx, dy);
  const step = PLAYER.accel * dt;
  if (d > step) {
    p.vx += (dx / d) * step;
    p.vy += (dy / d) * step;
  } else {
    p.vx = wx;
    p.vy = wy;
  }
  // A tired player loses a little top speed: shuffling back is part of the game.
  const fatigue = p.stamina < PLAYER.tiredBelow ? 0.72 + 0.28 * (p.stamina / PLAYER.tiredBelow) : 1;
  const cap = speedMax * fatigue;
  const s = Math.hypot(p.vx, p.vy);
  if (s > cap) {
    p.vx = (p.vx / s) * cap;
    p.vy = (p.vy / s) * cap;
  }
  p.speed = Math.hypot(p.vx, p.vy);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.speed > 4) p.facing = Math.atan2(p.vy, p.vx);
  p.kickTimer = Math.max(0, p.kickTimer - dt);
  p.tackleTimer = Math.max(0, p.tackleTimer - dt);
}

/** Push overlapping players apart, keeping each inside the pitch, in-place. */
export function separate(players, bounds) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.separation;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
  for (const p of players) {
    p.x = clamp(p.x, bounds.x0 + PLAYER.radius, bounds.x1 - PLAYER.radius);
    p.y = clamp(p.y, bounds.y0 + PLAYER.radius, bounds.y1 - PLAYER.radius);
  }
}

/** Spend stamina while sprinting, refill it otherwise, in-place. */
export function breathe(p, dt, sprinting, pressing) {
  const drain = (sprinting ? PLAYER.sprintDrain : 0) + (pressing ? PLAYER.pressDrain : 0);
  p.stamina = clamp(p.stamina - drain * dt + (drain === 0 ? PLAYER.regen * dt : 0), 0, PLAYER.staminaMax);
  p.sprinting = sprinting;
}
