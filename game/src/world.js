// The shape of the game's data, as plain object factories: the ball, a player,
// the match state a snapshot holds. Kept apart from the code that moves them so
// a reader can see the whole model in one screen.

import { BALL, KITS, MATCH, PLAYER } from './config.js';

let nextPlayerId = 1;

/** The ball: a position, a velocity (z is height), and who last touched it. */
export function makeBall(spot) {
  return {
    x: spot.x,
    y: spot.y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    lastTouch: null,
    spin: 0,
  };
}

/**
 * A player. team is 0 (home, attacks the right goal) or 1 (away, attacks the
 * left). role is 'keeper', 'defender', 'midfielder' or 'forward'. home holds the
 * spot a player returns to when the team is out of possession.
 */
export function makePlayer(team, role, home, number, skinIndex) {
  return {
    id: nextPlayerId++,
    team,
    role,
    number,
    skin: skinIndex,
    kit: KITS[team],
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    speed: 0,
    stamina: PLAYER.staminaMax,
    home: { x: home.x, y: home.y },
    facing: team === 0 ? 0 : Math.PI,
    kickTimer: 0,
    tackleTimer: 0,
    sprinting: false,
    pressPhase: Math.random() * Math.PI * 2,
  };
}

/** The whole match: clock, score, the ball, both sides, and what the referee is waiting on. */
export function makeMatch(teams, ball, opts = {}) {
  return {
    clock: 0, // game seconds played, 0 to 90
    half: 1,
    score: [0, 0],
    ball,
    players: [...teams[0], ...teams[1]],
    phase: 'kickoff', // kickoff, play, goal, halftime, fulltime, restart
    phaseTimer: MATCH.kickoffPause,
    possession: 0,
    lastGoalBy: null,
    restartTeam: 0,
    events: [], // { minute, kind, team, text }
    seed: opts.seed ?? 1,
    paused: false,
    shotCharge: 0,
  };
}
