// The ball: a little projectile with height. It rolls with drag on the grass,
// flies with gravity and drag through the air, bounces low, and is stopped by
// the goal frame, the touchlines and the two nets. Who may touch it is decided
// by the match, not here: this file only moves it and says where it went.

import { BALL, PITCH } from './config.js';

/** Advance the ball one frame, returning 'home' or 'away' when it fully crosses a goal line, else null. */
export function stepBall(ball, dt) {
  const air = ball.z > 0.001;
  const drag = air ? BALL.airDrag : BALL.groundDrag;
  const damp = Math.exp(-drag * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (air) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) * BALL.bounce;
      if (ball.vz < 40) ball.vz = 0;
    }
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  const goalTop = (PITCH.y0 + PITCH.y1) / 2 - PITCH.goalHalfHeight;
  const goalBottom = (PITCH.y0 + PITCH.y1) / 2 + PITCH.goalHalfHeight;
  const inMouth = ball.y > goalTop && ball.y < goalBottom && ball.z < BALL.goalHeight;

  // Crossed the right goal line (home attacks right).
  if (ball.x > PITCH.x1) {
    if (ball.y > goalTop && ball.y < goalBottom && ball.z < BALL.goalHeight) {
      if (ball.x > PITCH.x1 + PITCH.goalDepth) return 'home';
    } else {
      // Hit the post or the side netting: bounce back out.
      ball.x = PITCH.x1 - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    }
  }
  // Crossed the left goal line (away attacks left).
  if (ball.x < PITCH.x0) {
    if (ball.y > goalTop && ball.y < goalBottom && ball.z < BALL.goalHeight) {
      if (ball.x < PITCH.x0 - PITCH.goalDepth) return 'away';
    } else {
      ball.x = PITCH.x0 + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.5;
    }
  }
  // Touchlines: the ball bounces off the boards, like a cage football pitch.
  if (ball.y < PITCH.y0 + BALL.radius) {
    ball.y = PITCH.y0 + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y1 - BALL.radius) {
    ball.y = PITCH.y1 - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  if (!inMouth) {
    // Keep the ball out of the goal's mouth region from the side while it is
    // inside the pitch, so it never sneaks along the netting into a goal.
    if (ball.x < PITCH.x0 + BALL.radius) ball.x = PITCH.x0 + BALL.radius;
    if (ball.x > PITCH.x1 - BALL.radius) ball.x = PITCH.x1 - BALL.radius;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  return null;
}

/** Put the ball on a spot, still. */
export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.lastTouch = null;
}

/**
 * Kick the ball from (x, y) toward (tx, ty) with the given power and lift.
 * The kicker is recorded as the last touch. Clamped to the ball's own speed cap.
 */
export function kick(ball, kicker, tx, ty, power, lift) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * power;
  ball.vy = (dy / d) * power;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 1);
  ball.lastTouch = kicker;
}

/** Where the ball will be roughly `t` seconds from now, for a player to run onto (flat, no bounce). */
export function ballAhead(ball, t) {
  const damp = Math.exp(-BALL.groundDrag * t);
  return { x: ball.x + ball.vx * t * damp, y: ball.y + ball.vy * t * damp };
}
