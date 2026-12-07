// Everything you see on the canvas: the striped pitch with its marked areas,
// the goals and their nets, each player as a shirted disc with a number, the
// ball with its shadow and height, and the broadcast overlays (scoreboard,
// clock, goal flash, full-time card). Reads the match; changes nothing.

import { BALL, KITS, MATCH, PITCH, PLAYER, SKINS, WORLD, clamp } from './config.js';
import { clockText } from './match.js';

const W = WORLD.width;
const H = WORLD.height;
const midY = () => (PITCH.y0 + PITCH.y1) / 2;

/** The pitch: mown stripes, touchlines, the centre circle, both boxes, both goals. */
function drawPitch(ctx) {
  ctx.fillStyle = '#1e5c2f';
  ctx.fillRect(0, 0, W, H);
  const stripes = 10;
  const stripeW = (PITCH.x1 - PITCH.x0) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#22703a' : '#1d6232';
    ctx.fillRect(PITCH.x0 + i * stripeW, PITCH.y0, stripeW, PITCH.y1 - PITCH.y0);
  }
  // A soft vignette so the eye sits in the middle of the pitch.
  const glow = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 760);
  glow.addColorStop(0, 'rgba(255,255,255,0.06)');
  glow.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = glow;
  ctx.fillRect(PITCH.x0, PITCH.y0, PITCH.x1 - PITCH.x0, PITCH.y1 - PITCH.y0);

  ctx.strokeStyle = 'rgba(246,246,240,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH.x1 - PITCH.x0, PITCH.y1 - PITCH.y0);
  // The halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(W / 2, PITCH.y0);
  ctx.lineTo(W / 2, PITCH.y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, midY(), 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(246,246,240,0.85)';
  ctx.beginPath();
  ctx.arc(W / 2, midY(), 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x0 : PITCH.x1;
    const inward = side === 0 ? 1 : -1;
    // Penalty area and six-yard box.
    ctx.strokeRect(
      Math.min(gx, gx + inward * PITCH.boxDepth),
      midY() - PITCH.boxHalfHeight,
      PITCH.boxDepth,
      PITCH.boxHalfHeight * 2,
    );
    ctx.strokeRect(
      Math.min(gx, gx + inward * PITCH.sixYardDepth),
      midY() - PITCH.sixYardHalf,
      PITCH.sixYardDepth,
      PITCH.sixYardHalf * 2,
    );
    // The penalty spot and its arc.
    const spotX = gx + inward * PITCH.spotInset;
    ctx.beginPath();
    ctx.arc(spotX, midY(), 3.5, 0, Math.PI * 2);
    ctx.fill();
    // The corner arcs.
    for (const cy of [PITCH.y0, PITCH.y1]) {
      ctx.beginPath();
      ctx.arc(gx, cy, PITCH.cornerRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // The goal mouths, cut into the line, with their netting behind.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x0 : PITCH.x1;
    const out = side === 0 ? -PITCH.goalDepth : PITCH.goalDepth;
    const top = midY() - PITCH.goalHalfHeight;
    const h = PITCH.goalHalfHeight * 2;
    ctx.fillStyle = 'rgba(8,12,10,0.55)';
    ctx.fillRect(Math.min(gx, gx + out), top, PITCH.goalDepth, h);
    ctx.strokeStyle = 'rgba(246,246,240,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const x = gx + (out * i) / 6;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + h);
      ctx.stroke();
    }
    for (let i = 1; i < 8; i++) {
      const y = top + (h * i) / 8;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + out, y);
      ctx.stroke();
    }
    // The frame: two posts and a crossbar, drawn thick and white.
    ctx.strokeStyle = '#f6f6f0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, top + h);
    ctx.stroke();
    ctx.fillRect(gx - 2.5, top - 3, 5, 6);
    ctx.fillRect(gx - 2.5, top + h - 3, 5, 6);
  }
}

/** One player: shadow, shirt disc, trim ring, number, and the stamina ring of the human's own player. */
function drawPlayer(ctx, p, isHuman) {
  const r = PLAYER.radius;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 5, r * 0.95, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  const shirt = p.role === 'keeper' ? p.kit.keeper : p.kit.shirt;
  const shorts = p.role === 'keeper' ? p.kit.keeperShorts : p.kit.shorts;
  // The shorts: a dark half under the shirt.
  ctx.fillStyle = shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 3, r, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = p.kit.trim;
  ctx.stroke();
  // The head, a small skin-tone dot facing where they run.
  ctx.fillStyle = SKINS[p.skin % SKINS.length];
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 4, p.y + Math.sin(p.facing) * 4, 4.2, 0, Math.PI * 2);
  ctx.fill();
  // The number.
  ctx.fillStyle = p.role === 'keeper' ? '#101418' : p.kit.trim;
  ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1);

  if (isHuman) {
    // Stamina: an arc around your own player, green to red.
    const share = p.stamina / PLAYER.staminaMax;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share);
    ctx.strokeStyle = share > 0.5 ? '#7dff9b' : share > 0.25 ? '#ffd23f' : '#ff5d4a';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

/** The ball with its shadow and the height that reads as speed. */
function drawBall(ctx, ball) {
  const shadowScale = 1 - Math.min(0.5, ball.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + ball.z * 0.12, ball.y + 6 + ball.z * 0.3, BALL.radius * shadowScale, BALL.radius * 0.6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#f7f7f2';
  ctx.beginPath();
  ctx.arc(ball.x, y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1f24';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(ball.spin) * 2, y + Math.sin(ball.spin) * 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,28,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ball.x, y, BALL.radius, 0, Math.PI * 2);
  ctx.stroke();
}

/** The broadcast scoreboard: each club's block, the score, and the clock. */
function drawScoreboard(ctx, match) {
  const w = 430;
  const h = 54;
  const x = (W - w) / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(10,14,20,0.82)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  const home = KITS[0];
  const away = KITS[1];
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = home.shirt;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(home.short, x + 120, y + 21);
  ctx.fillStyle = '#f4f6f8';
  ctx.fillText(String(match.score[0]), x + 168, y + 21);
  ctx.textAlign = 'left';
  ctx.fillText(String(match.score[1]), x + 196, y + 21);
  ctx.fillStyle = away.shirt;
  ctx.fillText(away.short, x + 232, y + 21);

  // Clock, with a dot for a live ball or "HT"/"FT" for a stopped one.
  ctx.textAlign = 'center';
  ctx.fillStyle = match.phase === 'fulltime' ? '#ffd23f' : match.phase === 'halftime' ? '#c8d0d8' : '#e8edf2';
  ctx.font = 'bold 18px ui-monospace, Menlo, monospace';
  const label = match.phase === 'halftime' ? 'HT' : match.phase === 'fulltime' ? 'FT' : clockText(match);
  ctx.fillText(label, x + w / 2, y + 22);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,208,216,0.75)';
  ctx.fillText(match.half === 2 ? 'SECOND HALF' : 'FIRST HALF', x + w / 2, y + 40);
  // Club names, under each half of the bar.
  ctx.textAlign = 'center';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232,237,242,0.85)';
  ctx.fillText(home.name, x + 105, y + h - 11);
  ctx.fillText(away.name, x + w - 105, y + h - 11);
}

/** A corner card that says what just happened: goal, half time, full time. */
function drawBanner(ctx, match) {
  let title = null;
  let sub = '';
  if (match.phase === 'goal') {
    title = 'GOAL!';
    sub = match.lastGoalBy !== null ? `${KITS[match.lastGoalBy].name}  ${match.score[0]}–${match.score[1]}` : '';
  } else if (match.phase === 'halftime') {
    title = 'HALF TIME';
    sub = `${match.score[0]}–${match.score[1]}`;
  } else if (match.phase === 'fulltime') {
    title = 'FULL TIME';
    sub = `${match.score[0]}–${match.score[1]}  ·  press R to play again`;
  } else if (match.phase === 'kickoff' && match.clock === 0) {
    title = 'KICK OFF';
    sub = 'WASD to move · mouse to aim · hold left to shoot · E to pass';
  }
  if (!title) return;
  const flash = match.phase === 'goal' ? Math.min(1, (MATCH.goalPause - match.phaseTimer) * 4) : 1;
  ctx.globalAlpha = flash;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,10,14,0.55)';
  ctx.fillRect(W / 2 - 250, H / 2 - 64, 500, 128);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(title, W / 2, H / 2 - 16);
  ctx.fillStyle = '#f0f4f8';
  ctx.font = 'bold 20px ui-monospace, Menlo, monospace';
  ctx.fillText(sub, W / 2, H / 2 + 32);
  ctx.globalAlpha = 1;
}

/** A short feed of the match's events, bottom left, newest last. */
function drawFeed(ctx, match) {
  const lines = match.events.slice(-3);
  if (lines.length === 0) return;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '12px ui-monospace, Menlo, monospace';
  lines.forEach((e, i) => {
    const y = H - 22 - (lines.length - 1 - i) * 18;
    ctx.fillStyle = 'rgba(10,14,20,0.6)';
    ctx.fillRect(12, y - 9, 300, 18);
    ctx.fillStyle = e.kind === 'goal' ? '#ffd23f' : 'rgba(232,237,242,0.85)';
    ctx.fillText(`${String(e.minute).padStart(2, '0')}'  ${e.text}`, 20, y + 1);
  });
}

/** A thin bar under your player while you charge a shot: its length is the power. */
function drawShotCharge(ctx, match, human) {
  if (!human || match.shotCharge <= 0) return;
  const w = 46;
  const x = human.x - w / 2;
  const y = human.y + PLAYER.radius + 11;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x, y, w, 5);
  ctx.fillStyle = match.shotCharge > 0.85 ? '#ff5d4a' : '#ffd23f';
  ctx.fillRect(x, y, w * match.shotCharge, 5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw the whole frame, back to front. */
export function draw(ctx, match, human) {
  ctx.clearRect(0, 0, W, H);
  drawPitch(ctx);
  // Players behind the ball when they are above it, in front when below: a cheap painter's sort.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  const drawOrder = [...sorted, { ball: true }];
  drawOrder.sort((a, b) => (a.ball ? match.ball.y : a.y) - (b.ball ? match.ball.y : b.y));
  for (const item of drawOrder) {
    if (item.ball) drawBall(ctx, match.ball);
    else drawPlayer(ctx, item, item === human);
  }
  drawShotCharge(ctx, match, human);
  drawScoreboard(ctx, match);
  drawBanner(ctx, match);
  drawFeed(ctx, match);
  if (match.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f0f4f8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('press P to resume', W / 2, H / 2 + 36);
  }
}
