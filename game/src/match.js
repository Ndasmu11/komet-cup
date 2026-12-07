// The referee and the clock: who can touch the ball, what a goal does, kickoffs,
// half time, full time. It also runs the human player's own intentions (a
// charged shot, a pass) through the same kick the AI uses, so both sides play by
// one set of rules.

import { BALL, MATCH, PITCH, PLAYER, clamp } from './config.js';
import { kick, placeBall, stepBall } from './ball.js';
import { decide, think } from './ai.js';
import { breathe, separate, steer } from './motion.js';

const mid = () => ({ x: (PITCH.x0 + PITCH.x1) / 2, y: (PITCH.y0 + PITCH.y1) / 2 });
const bounds = { x0: PITCH.x0, x1: PITCH.x1, y0: PITCH.y0, y1: PITCH.y1 };

/** Put everyone back in a legal kickoff shape and give the ball to `team`. */
export function resetFormation(match, team) {
  const center = mid();
  placeBall(match.ball, center.x, center.y);
  for (const p of match.players) {
    const dir = p.team === 0 ? -1 : 1;
    p.x = clamp(p.home.x, PITCH.x0 + 20, PITCH.x1 - 20);
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.kickTimer = 0;
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + 12);
    if (p.role === 'forward') {
      p.x = center.x + dir * 30;
      p.y = center.y + (p.team === 0 ? -16 : 16);
    }
  }
  const taker = match.players.find((p) => p.team === team && p.role === 'forward');
  if (taker) {
    taker.x = center.x + (team === 0 ? -18 : 18);
    taker.y = center.y;
  }
  match.phase = 'kickoff';
  match.phaseTimer = MATCH.kickoffPause;
  match.restartTeam = team;
  match.shotCharge = 0;
}

/** Begin the match from the opening whistle. */
export function startMatch(match) {
  match.clock = 0;
  match.half = 1;
  match.score = [0, 0];
  match.events = [];
  resetFormation(match, 0);
}

/** A goal: count it, log it, and set up the kickoff for the team that conceded. */
function scoreGoal(match, team) {
  match.score[team]++;
  match.lastGoalBy = team;
  const kit = match.players.find((p) => p.team === team)?.kit;
  match.events.push({
    minute: Math.min(90, Math.floor(match.clock / 60) + 1),
    kind: 'goal',
    team,
    text: `GOAL! ${kit ? kit.name : 'Team'} ${match.score[0]}–${match.score[1]}`,
  });
  match.phase = 'goal';
  match.phaseTimer = MATCH.goalPause;
  match.restartTeam = 1 - team;
  match.shotCharge = 0;
}

/** Drive one player this frame: a human by input, an AI by its wants. */
function drivePlayer(p, match, human, intent, dt) {
  const isHuman = p === human;
  const wants = think(p, match, isHuman);
  let wx = 0;
  let wy = 0;
  let sprint = false;
  let pressing = false;

  if (isHuman && intent && (match.phase === 'play' || match.phase === 'kickoff')) {
    const len = Math.hypot(intent.mx, intent.my);
    sprint = intent.sprint && p.stamina > 6 && len > 0;
    const speed = sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    wx = intent.mx * speed;
    wy = intent.my * speed;
  } else if (match.phase !== 'goal' && match.phase !== 'halftime' && match.phase !== 'fulltime') {
    const dx = wants.x - p.x;
    const dy = wants.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      sprint = wants.sprint && p.stamina > 6;
      const speed = p.role === 'keeper' ? PLAYER.keeperSpeed : sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
      wx = (dx / d) * speed;
      wy = (dy / d) * speed;
    }
    pressing = wants.press;
  }
  breathe(p, dt, sprint, pressing);
  steer(p, wx, wy, dt, p.role === 'keeper' ? PLAYER.keeperSpeed : PLAYER.sprintSpeed);
}

/** The nearest player to the ball who can legally touch it, or null. */
function controller(match) {
  const ball = match.ball;
  let nearest = null;
  let nearestD = Infinity;
  for (const p of match.players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = p;
    }
  }
  if (!nearest || nearestD > PLAYER.controlRadius + BALL.radius || ball.z > BALL.controlHeight) return null;
  return nearest;
}

/** A defender closing on the carrier knocks the ball loose, at a chance per second. */
function tackle(match, p, dt) {
  const ball = match.ball;
  const carrier = ball.lastTouch;
  if (!carrier || carrier.team === p.team || p.tackleTimer > 0) return;
  const chance = (p.sprinting ? PLAYER.tacklePerSecondSprinting : PLAYER.tacklePerSecond) * dt;
  if (Math.random() < chance) {
    const dir = Math.sign(p.x - carrier.x) || 1;
    kick(ball, p, p.x + dir * 90, p.y + (Math.random() - 0.5) * 120, 260, 30);
    p.tackleTimer = PLAYER.tackleCooldown;
    carrier.kickTimer = 0.35;
  }
}

/** The human's own kicks, while they hold the ball. */
function humanKicks(match, p, intent, dt) {
  const ball = match.ball;
  const aim = { x: intent.aimX, y: intent.aimY };
  const toAim = Math.hypot(aim.x - ball.x, aim.y - ball.y) || 1;
  if (intent.shoot) {
    match.shotCharge = Math.min(1, match.shotCharge + dt * 1.15);
  } else if (intent.shootReleased && p.kickTimer <= 0) {
    const power = 420 + match.shotCharge * 520;
    const lift = 40 + match.shotCharge * 190;
    kick(ball, p, ball.x + ((aim.x - ball.x) / toAim) * 200, ball.y + ((aim.y - ball.y) / toAim) * 200, power, lift);
    p.kickTimer = PLAYER.kickCooldown;
    match.shotCharge = 0;
  } else {
    match.shotCharge = Math.max(0, match.shotCharge - dt * 2.5);
  }
  if (intent.pass && p.kickTimer <= 0) {
    let best = null;
    let bestScore = -Infinity;
    for (const q of match.players) {
      if (q.team !== p.team || q === p) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < 40) continue;
      const score = -Math.hypot(q.x - aim.x, q.y - aim.y) - d * 0.05;
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (best) {
      const power = clamp(Math.hypot(best.x - p.x, best.y - p.y) * 1.4, 320, 680);
      kick(ball, p, best.x + best.vx * 0.2, best.y + best.vy * 0.2, power, 30);
      p.kickTimer = PLAYER.kickCooldown;
    }
  }
}

/** An AI player's own kicks, while they hold the ball. */
function aiKicks(match, p, nearestD) {
  if (p.kickTimer > 0) return;
  const ball = match.ball;
  const choice = decide(p, match);
  if (choice.kind === 'shoot' && nearestD < 22) {
    kick(ball, p, choice.tx, choice.ty, choice.power, choice.lift);
    p.kickTimer = PLAYER.kickCooldown;
  } else if (choice.kind === 'pass') {
    kick(ball, p, choice.tx, choice.ty, choice.power, choice.lift);
    p.kickTimer = PLAYER.kickCooldown;
  } else if (nearestD < 18) {
    const dx = choice.tx - ball.x;
    const dy = choice.ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    kick(ball, p, ball.x + (dx / d) * 40, ball.y + (dy / d) * 40, choice.power, 0);
    p.kickTimer = 0.12;
  }
}

/**
 * Advance the whole match one frame. `human` is the player the input steers
 * (or null in a demo run), `intent` its input.
 */
export function stepMatch(match, dt, human, intent) {
  if (match.paused) return;

  if (match.phase === 'play') {
    match.clock += dt;
    if (match.clock >= 45 * 60 && match.half === 1) {
      match.phase = 'halftime';
      match.phaseTimer = MATCH.halfTimePause;
      match.events.push({ minute: 45, kind: 'half', team: null, text: 'Half time' });
    } else if (match.clock >= MATCH.minutes * 60) {
      match.clock = MATCH.minutes * 60;
      match.phase = 'fulltime';
      match.events.push({ minute: 90, kind: 'full', team: null, text: 'Full time' });
    }
  }

  if (match.phase !== 'play' && match.phase !== 'fulltime') {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      if (match.phase === 'goal' || match.phase === 'kickoff' || match.phase === 'restart') {
        resetFormation(match, match.restartTeam);
        match.phase = 'play';
      } else if (match.phase === 'halftime') {
        match.half = 2;
        resetFormation(match, 1);
        match.phase = 'play';
      }
    }
  }

  for (const p of match.players) drivePlayer(p, match, human, intent, dt);
  separate(match.players, bounds);

  if (match.phase === 'play') {
    // The keepers save: a ball racing at the goal inside reach is caught and
    // cleared. Checked before control, so a shot never passes through a keeper.
    for (const gk of match.players) {
      if (gk.role !== 'keeper') continue;
      const d = Math.hypot(gk.x - match.ball.x, gk.y - match.ball.y);
      const speed = Math.hypot(match.ball.vx, match.ball.vy);
      // A placed ball is saved more often than a rocket: reach 26, save odds falling with pace.
      const saveChance = clamp(1 - speed / 900, 0.3, 0.95);
      if (d < 30 && speed > 90 && match.ball.z < BALL.goalHeight && Math.random() < saveChance) {
        placeBall(match.ball, gk.x + (gk.team === 0 ? 26 : -26), gk.y);
        match.ball.lastTouch = gk;
        gk.kickTimer = 0;
      }
    }
    const p = controller(match);
    if (p) {
      match.possession = p.team;
      tackle(match, p, dt);
      const nearestD = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
      if (p === human && intent) humanKicks(match, p, intent, dt);
      else if (p !== human) aiKicks(match, p, nearestD);
    } else {
      match.shotCharge = Math.max(0, match.shotCharge - dt * 2.5);
    }
  }

  // The ball is stepped only while play is live: during a goal's celebration it
  // sits in the net, and stepping it there would score the same goal every frame.
  if (match.phase === 'play') {
    const scorer = stepBall(match.ball, dt);
    if (scorer) scoreGoal(match, scorer === 'home' ? 0 : 1);
  }
}

/** The match's display clock, as a football scoreboard shows it: MM:SS of game time. */
export function clockText(match) {
  const s = Math.floor(match.clock);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
