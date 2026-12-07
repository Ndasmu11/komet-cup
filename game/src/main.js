// The boot: the page's canvas, the match, and the frame loop that reads input,
// steps the simulation at a fixed step and draws. Also the screenshot poses:
// ?shot=title|play|goal|end&seed=N sets the game into one exact state, so a
// capture is a real render of this code, repeatable from its seed.

import { KITS, MATCH, PITCH, WORLD, mulberry32 } from './config.js';
import { makeBall, makeMatch, makePlayer } from './world.js';
import { startMatch, stepMatch } from './match.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { playGoal, playWhistle, unlockAudio } from './audio.js';

const canvas = document.getElementById('pitch');
canvas.width = WORLD.width;
canvas.height = WORLD.height;
const ctx = canvas.getContext('2d');

// A seeded run replays exactly (screenshots use one); a normal run is random.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 0) || 0;
const seeded = seed ? mulberry32(seed) : null;
if (seeded) Math.random = seeded;

/** Both squads in a 4-3-1-... five-a-side shape: keeper, defender, two mids, forward. */
function buildTeams() {
  const midY = (PITCH.y0 + PITCH.y1) / 2;
  const teams = [[], []];
  for (let team = 0; team < 2; team++) {
    const gx = team === 0 ? PITCH.x0 : PITCH.x1;
    const inward = team === 0 ? 1 : -1;
    const spots = [
      ['keeper', gx + inward * 40, midY],
      ['defender', gx + inward * 210, midY - 70],
      ['midfielder', gx + inward * 300, midY + 110],
      ['midfielder', gx + inward * 380, midY - 120],
      ['forward', gx + inward * 470, midY + 10],
    ];
    spots.forEach(([role, x, y], i) => {
      teams[team].push(makePlayer(team, role, { x, y }, i + 1, (team * 5 + i) % 8));
    });
  }
  return teams;
}

const teams = buildTeams();
const ball = makeBall({ x: WORLD.width / 2, y: (PITCH.y0 + PITCH.y1) / 2 });
const match = makeMatch(teams, ball, { seed });
const human = match.players.find((p) => p.team === 0 && p.role === 'forward');
const intent = createInput(canvas);
startMatch(match);

/** Fast-forward a match n seconds by stepping it in 1/60 s slices (for the seeded poses). */
function fastForward(seconds, humanPlayer = human) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    stepMatch(match, dt, humanPlayer, null);
    if (match.phase === 'fulltime') break;
  }
}

/** A scripted goal: the home forward strikes from the edge of the box, and we step until it goes in. */
function poseGoal() {
  fastForward(14);
  const f = match.players.find((p) => p.team === 0 && p.role === 'forward');
  f.x = PITCH.x1 - 230;
  f.y = (PITCH.y0 + PITCH.y1) / 2 + 40;
  ball.x = f.x + 14;
  ball.y = f.y - 4;
  ball.vx = 640;
  ball.vy = -60;
  ball.vz = 90;
  ball.z = 30;
  ball.lastTouch = f;
  match.phase = 'play';
  const goalsBefore = match.events.filter((e) => e.kind === 'goal').length;
  for (let i = 0; i < 240 && match.events.filter((e) => e.kind === 'goal').length === goalsBefore; i++) {
    stepMatch(match, 1 / 60, human, null);
  }
  // Hold the goal flash at its brightest for the capture.
  if (match.phase === 'goal') match.phaseTimer = MATCH.goalPause - 0.7;
}

if (shot === 'play') {
  fastForward(20);
} else if (shot === 'goal') {
  poseGoal();
  // Hold the goal flash at its brightest for the capture.
  if (match.phase === 'goal') match.phaseTimer = MATCH.goalPause - 0.6;
} else if (shot === 'end') {
  fastForward(90 * 60);
  match.phase = 'fulltime';
  match.score = [3, 2];
  match.events.push({ minute: 90, kind: 'full', team: null, text: 'Full time' });
}

let last = performance.now();
let acc = 0;
const fixed = 1 / 60;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += elapsed;
  intent.read();
  if (intent.pausePressed && !shot) match.paused = !match.paused;
  if (intent.pausePressed && match.phase === 'fulltime' && !shot) startMatch(match);
  while (acc >= fixed) {
    stepMatch(match, fixed, human, intent);
    acc -= fixed;
  }
  intent.consume();
  draw(ctx, match, human);
  // The status line for screen readers: the score and the clock, politely.
  const status = document.getElementById('status');
  if (status) {
    const text = `${KITS[0].short} ${match.score[0]}, ${KITS[1].short} ${match.score[1]}, ${Math.floor(match.clock / 60)} minutes`;
    if (status.textContent !== text) status.textContent = text;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

// A quiet whistle when the match starts, and a roar on each goal, read off the feed.
let seenGoals = 0;
setInterval(() => {
  const goals = match.events.filter((e) => e.kind === 'goal').length;
  if (goals > seenGoals) {
    seenGoals = goals;
    playGoal();
  }
}, 250);
playWhistle();
