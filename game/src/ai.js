// The teammates. Each player has one job at a time, decided by who holds the
// ball and where it is: the keeper guards the mouth, the defender marks the
// nearest threat, midfielders push up to support and the forward makes runs.
// With the ball they dribble at goal, look for a pass, or shoot when it is on.

import { PITCH, PLAYER, clamp } from './config.js';
import { ballAhead } from './ball.js';

const goalX = (team) => (team === 0 ? PITCH.x1 : PITCH.x0);
const ownGoalX = (team) => (team === 0 ? PITCH.x0 : PITCH.x1);
const midY = () => (PITCH.y0 + PITCH.y1) / 2;

/** Which side has the ball, by its last touch: 0, 1, or -1 for a loose ball. */
export function possessionOf(match) {
  return match.ball.lastTouch ? match.ball.lastTouch.team : -1;
}

/** The nearest player of `team` to a point. */
export function nearestOf(players, team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * The run a player wants to make. Returns {x, y, sprint, press}: the spot to
 * head for, whether to sprint, and whether they are pressing (which burns
 * stamina faster). Never touches the ball: decisions that kick live in decide.
 */
export function think(p, match, isHuman) {
  const ball = match.ball;
  const possessor = possessionOf(match);
  const wants = { x: p.home.x, y: p.home.y, sprint: false, press: false };

  if (p.role === 'keeper') {
    const gx = ownGoalX(p.team);
    const inward = p.team === 0 ? 1 : -1;
    // Sit on the line between the ball and the middle of the goal.
    const t = clamp((ball.x - gx) / 900, 0, 1);
    wants.x = gx + inward * (28 + 90 * t * t);
    wants.y = clamp(midY() + (ball.y - midY()) * 0.45, PITCH.y0 + 60, PITCH.y1 - 60);
    wants.sprint = Math.hypot(ball.x - p.x, ball.y - p.y) < 320;
    return wants;
  }

  const attacking = possessor === p.team;
  const defending = possessor === 1 - p.team;
  const ahead = ballAhead(ball, 0.35);

  if (attacking) {
    // Support the ball carrier: spread wide and ahead of the ball, never crowd it.
    const dir = p.team === 0 ? 1 : -1;
    wants.x = ball.x + dir * (p.role === 'forward' ? 190 : p.role === 'midfielder' ? 110 : -60);
    wants.y = clamp(p.home.y + (ball.y - midY()) * 0.35, PITCH.y0 + 40, PITCH.y1 - 40);
    wants.sprint = p.role === 'forward' && ball.x * dir > PITCH.x0 + 100;
  } else if (defending) {
    // The nearest two close the ball; the rest hold their shape between it and goal.
    const chaser = nearestOf(match.players, p.team, ball.x, ball.y);
    const second = match.players
      .filter((q) => q.team === p.team && q !== chaser && q.role !== 'keeper')
      .sort((a, b) => (a.x - ball.x) ** 2 + (a.y - ball.y) ** 2 - ((b.x - ball.x) ** 2 + (b.y - ball.y) ** 2))[0];
    if (p === chaser) {
      wants.x = ahead.x;
      wants.y = ahead.y;
      wants.press = true;
      wants.sprint = p.role !== 'defender' || Math.hypot(ball.x - p.x, ball.y - p.y) < 260;
    } else if (p === second) {
      wants.x = (ball.x + ownGoalX(p.team)) / 2 + (ball.x - ownGoalX(p.team)) * 0.18;
      wants.y = clamp(ball.y + (p.home.y - midY()) * 0.5, PITCH.y0 + 40, PITCH.y1 - 40);
      wants.press = true;
    } else {
      const gx = ownGoalX(p.team);
      wants.x = (gx + ball.x) / 2 - (gx - ball.x) * 0.08;
      wants.y = clamp(p.home.y * 0.6 + ball.y * 0.4, PITCH.y0 + 40, PITCH.y1 - 40);
    }
  } else {
    // Loose ball: everyone drifts toward the ball's future spot, the closest flat out.
    const closest = nearestOf(match.players, p.team, ball.x, ball.y);
    wants.x = ahead.x;
    wants.y = ahead.y;
    wants.sprint = p === closest;
    wants.press = p === closest;
  }

  // A human-controlled player is steered by input, not by this; skip it.
  if (isHuman) return wants;
  wants.x = clamp(wants.x, PITCH.x0 + 18, PITCH.x1 - 18);
  wants.y = clamp(wants.y, PITCH.y0 + 18, PITCH.y1 - 18);
  return wants;
}

/**
 * With the ball at their feet, what a player does with it: a shot at goal when
 * close or clear, a pass to an open teammate, or a dribble into space. Called
 * only for the player in control, by the match.
 */
export function decide(p, match) {
  const ball = match.ball;
  const dir = p.team === 0 ? 1 : -1;
  const gx = goalX(p.team);
  const gy = midY() + (Math.random() - 0.5) * 60;
  const toGoal = Math.hypot(gx - p.x, gy - p.y);

  // The keeper clears it upfield instead of dribbling out of the goal.
  if (p.role === 'keeper') {
    const open = match.players
      .filter((q) => q.team === p.team && q !== p)
      .sort((a, b) => Math.abs(b.x - p.x) - Math.abs(a.x - p.x))[0];
    return {
      kind: 'pass',
      tx: open ? open.x : (PITCH.x0 + PITCH.x1) / 2,
      ty: open ? open.y : midY(),
      power: 640,
      lift: 110,
    };
  }
  const pressure = match.players.filter(
    (q) => q.team !== p.team && Math.hypot(q.x - p.x, q.y - p.y) < 55,
  ).length;

  if (toGoal < 230 && pressure <= 1 && p.kickTimer <= 0) {
    return { kind: 'shoot', tx: gx, ty: gy, power: 760, lift: 120 };
  }
  if (pressure > 0 && p.kickTimer <= 0) {
    // Look for the most open teammate ahead.
    let best = null;
    let bestScore = -Infinity;
    for (const q of match.players) {
      if (q.team !== p.team || q === p || q.role === 'keeper') continue;
      const fwd = (q.x - p.x) * dir;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < 80 || d > 560) continue;
      const opp = match.players.filter((o) => o.team !== p.team && Math.hypot(o.x - q.x, o.y - q.y) < 60).length;
      const score = fwd * 0.5 - Math.abs(q.y - ball.y) * 0.15 - opp * 120 + Math.random() * 40;
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (best) {
      return {
        kind: 'pass',
        tx: best.x + best.vx * 0.25,
        ty: best.y + best.vy * 0.25,
        power: clamp(Math.hypot(best.x - p.x, best.y - p.y) * 1.35, 300, 640),
        lift: 40,
      };
    }
  }
  // Dribble: push the ball ahead, toward the goal but away from the nearest opponent.
  const marker = match.players
    .filter((q) => q.team !== p.team)
    .sort((a, b) => (a.x - p.x) ** 2 + (a.y - p.y) ** 2 - ((b.x - p.x) ** 2 + (b.y - p.y) ** 2))[0];
  let tx = gx;
  let ty = gy;
  if (marker && Math.hypot(marker.x - p.x, marker.y - p.y) < 90) {
    ty = p.y + (p.y - marker.y) * 1.6;
    tx = p.x + dir * 80;
  }
  return { kind: 'dribble', tx, ty, power: 190, lift: 0 };
}
