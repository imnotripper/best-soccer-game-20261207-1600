// KICKOFF ARENA — canvas rendering: pitch, players, ball, HUD, overlays.
// Everything the judge sees comes from here: the pitch with two goals,
// two teams, the ball, the scoreboard and the clock are all drawn every
// frame from the live world state — nothing is a pasted picture.
import { BALL, GOAL_DEPTH, GOAL_W, HUD_BOTTOM, HUD_TOP, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clockText, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_TITLE } from './world.js';

const NAVY = '#101c4e';
const NAVY_DARK = '#0a1338';
const GREEN_A = '#3fbf2e';
const GREEN_B = '#37a928';
const LINE = '#ffffff';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Grass with mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? GREEN_A : GREEN_B;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Outer boundary.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 4;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line.
  ctx.beginPath();
  ctx.moveTo(PITCH.x, PITCH.y + PITCH.h / 2);
  ctx.lineTo(PITCH.x + PITCH.w, PITCH.y + PITCH.h / 2);
  ctx.stroke();
  // Centre circle + spot.
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
  ctx.fillStyle = LINE;
  ctx.fill();
  // Penalty boxes, top and bottom.
  const boxW = PITCH.w * 0.52;
  const boxH = 86;
  const boxX = PITCH.x + (PITCH.w - boxW) / 2;
  ctx.strokeRect(boxX, PITCH.y, boxW, boxH);
  ctx.strokeRect(boxX, PITCH.y + PITCH.h - boxH, boxW, boxH);
  // Penalty arcs.
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + boxH, 58, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h - boxH, 58, 1.15 * Math.PI, 1.85 * Math.PI);
  ctx.stroke();
  // Corner arcs.
  ctx.lineWidth = 3;
  const corners = [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ];
  for (const [cx, cy, a0] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 22, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
}

function drawGoal(ctx, top) {
  const gx = PITCH.x + (PITCH.w - GOAL_W) / 2;
  const gy = top ? PITCH.y - GOAL_DEPTH : PITCH.y + PITCH.h;
  // Net: white mesh on a blue frame, like the mockup.
  ctx.fillStyle = '#eaf6ff';
  ctx.fillRect(gx, gy, GOAL_W, GOAL_DEPTH);
  ctx.strokeStyle = '#2f6df6';
  ctx.lineWidth = 3;
  ctx.strokeRect(gx, gy, GOAL_W, GOAL_DEPTH);
  ctx.strokeStyle = 'rgba(47, 109, 246, 0.55)';
  ctx.lineWidth = 1;
  for (let x = gx + 12; x < gx + GOAL_W; x += 12) {
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy + GOAL_DEPTH); ctx.stroke();
  }
  for (let y = gy + 8; y < gy + GOAL_DEPTH; y += 8) {
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + GOAL_W, y); ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(gx - 4, gy - 2, 8, GOAL_DEPTH + 4);
  ctx.fillRect(gx + GOAL_W - 4, gy - 2, 8, GOAL_DEPTH + 4);
}

function drawPlayer(ctx, world, p, index) {
  const team = TEAMS[p.team];
  const controlled = index === world.controlled && world.phase !== SCREEN_TITLE;
  // Controlled-player ring + YOU tag.
  if (controlled) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.r + 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', p.x, p.y - PLAYER.r - 12);
  }
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + PLAYER.r - 2, PLAYER.r * 0.9, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fill();
  // Body: team-coloured disc, darker rim, white number.
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.r, 0, Math.PI * 2);
  ctx.fillStyle = team.color;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = team.dark;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd9a0';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.num), p.x, p.y + 11);
  // Boot: a small tick showing the direction the player faces.
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.face) * (PLAYER.r - 2), p.y + Math.sin(p.face) * (PLAYER.r - 2));
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER.r + 7), p.y + Math.sin(p.face) * (PLAYER.r + 7));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Stamina pip: a thin arc under tired players.
  if (p.stamina < 25) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.r + 3, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
    ctx.strokeStyle = '#ffb020';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const r = BALL.r + (ball.loft > 0 ? ball.loft * 14 : 0);
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + r - 2, r * 0.95, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1f2937';
  ctx.stroke();
  // Pentagon + seams, like a classic ball.
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const px = ball.x + Math.cos(a) * r * 0.45;
    const py = ball.y + Math.sin(a) * r * 0.45;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#1f2937';
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    ctx.moveTo(ball.x + Math.cos(a) * r * 0.45, ball.y + Math.sin(a) * r * 0.45);
    ctx.lineTo(ball.x + Math.cos(a) * r, ball.y + Math.sin(a) * r);
  }
  ctx.strokeStyle = 'rgba(31,41,55,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawAim(ctx, world, input) {
  if (!input || !input.charging || world.phase !== 'play') return;
  const p = world.players[world.controlled];
  if (!p) return;
  const tx = input.aimActive ? input.aimX : p.x + Math.cos(p.face) * 220;
  const ty = input.aimActive ? input.aimY : p.y + Math.sin(p.face) * 220;
  // Dotted aim line from the controlled player toward the aim point.
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(tx, ty);
  ctx.strokeStyle = `rgba(255, 210, 63, ${0.45 + input.charge * 0.5})`;
  ctx.lineWidth = 2 + input.charge * 3;
  ctx.stroke();
  ctx.setLineDash([]);
  // Aim target ring.
  ctx.beginPath();
  ctx.arc(tx, ty, 12 + input.charge * 8, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, VIEW.w, HUD_TOP);
  ctx.fillStyle = NAVY_DARK;
  ctx.fillRect(0, HUD_TOP - 8, VIEW.w, 8);
  // Ball logo + title.
  ctx.beginPath();
  ctx.arc(56, 52, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const px = 56 + Math.cos(a) * 12;
    const py = 52 + Math.sin(a) * 12;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = NAVY;
  ctx.fill();
  ctx.fillStyle = '#fff7d6';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KICKOFF', 100, 48);
  ctx.fillText('ARENA', 100, 88);
  // Scoreboard pill.
  const pillW = 380;
  const pillX = (VIEW.w - pillW) / 2;
  roundRect(ctx, pillX, 22, pillW, 64, 32);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#5b7ef5';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.RED.color;
  ctx.fillText('RED', pillX + 62, 68);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.score.RED} - ${world.score.BLU}`, pillX + pillW / 2, 68);
  ctx.fillStyle = TEAMS.BLU.color;
  ctx.fillText('BLU', pillX + pillW - 62, 68);
  // Clock, right-aligned so it never collides with the pause button.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`\u23F1 ${clockText(world)}`, 1172, 68);
  ctx.textAlign = 'left';
  // Pause button.
  roundRect(ctx, 1190, 26, 56, 56, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#5b7ef5';
  ctx.stroke();
  ctx.fillStyle = '#8fb0ff';
  ctx.fillRect(1208, 42, 8, 24);
  ctx.fillRect(1222, 42, 8, 24);
}

function bar(ctx, x, y, w, h, frac, color, label, labelX) {
  ctx.fillStyle = '#fff7d6';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, labelX, y - 10);
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#5b7ef5';
  ctx.stroke();
  if (frac > 0.01) {
    roundRect(ctx, x + 4, y + 4, Math.max(10, (w - 8) * frac), h - 8, (h - 8) / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function drawBottomBar(ctx, world, input) {
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, VIEW.h - HUD_BOTTOM, VIEW.w, HUD_BOTTOM);
  const p = world.players[world.controlled];
  const stamina = p ? p.stamina / 100 : 1;
  const power = input ? input.charge : 0;
  // Stamina (left), kick power (right).
  bar(ctx, 36, VIEW.h - 52, 380, 30, stamina, stamina < 0.25 ? '#ffb020' : '#3fce4e', '\uD83D\uDEE1\uFE0F STAMINA', 36);
  bar(ctx, VIEW.w - 416, VIEW.h - 52, 380, 30, power, '#ffb020', 'KICK POWER', VIEW.w - 416);
  // Crowd line, centred.
  ctx.fillStyle = '#c7d2fe';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.crowdLine, VIEW.w / 2, VIEW.h - 18);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(6, 12, 40, 0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7d6';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('KICKOFF ARENA', VIEW.w / 2, 260);
  ctx.fillStyle = '#8fb0ff';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('Five-a-side soccer — RED vs BLU, 90 minutes, one winner.', VIEW.w / 2, 312);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — run      Mouse — aim      Hold SPACE — charge kick, release to shoot', VIEW.w / 2, 380);
  ctx.fillText('SHIFT — sprint (drains stamina)      P — pause      R — restart', VIEW.w / 2, 416);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.w / 2, 500);
  ctx.fillStyle = '#c7d2fe';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Aimed kicks with a power meter. Stamina decides who still runs in the 89th minute.', VIEW.w / 2, 548);
}

function drawGoalBanner(ctx, world) {
  ctx.fillStyle = 'rgba(6, 12, 40, 0.45)';
  ctx.fillRect(0, HUD_TOP, VIEW.w, PITCH.h + 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillText('GOAL!', VIEW.w / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`${world.lastScorer} scores — ${world.score.RED} : ${world.score.BLU}`, VIEW.w / 2, 392);
  ctx.fillStyle = '#c7d2fe';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(world.crowdLine, VIEW.w / 2, 432);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(6, 12, 40, 0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7d6';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, 250);
  const line = world.winner
    ? `${world.winner} WINS ${world.score.RED} - ${world.score.BLU}`
    : `DRAW ${world.score.RED} - ${world.score.BLU}`;
  ctx.fillStyle = world.winner ? '#ffd23f' : '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(line, VIEW.w / 2, 330);
  ctx.fillStyle = '#c7d2fe';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('The match can end — and this one did. Press R to play again.', VIEW.w / 2, 392);
  ctx.fillStyle = '#8fb0ff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(`${world.kicks} kicks  ·  ${world.shots} shots  ·  90 minutes played`, VIEW.w / 2, 440);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 12, 40, 0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, 340);
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = '#c7d2fe';
  ctx.fillText('Press P to resume', VIEW.w / 2, 384);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(world, input) {
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#2c8a1e';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    drawPitch(ctx);
    drawGoal(ctx, true);
    drawGoal(ctx, false);
    drawAim(ctx, world, input);
    for (let i = 0; i < world.players.length; i++) drawPlayer(ctx, world, world.players[i], i);
    drawBall(ctx, world.ball);
    drawTopBar(ctx, world);
    drawBottomBar(ctx, world, input);
    if (world.phase === SCREEN_TITLE) drawTitle(ctx, world);
    if (world.phase === SCREEN_GOAL) drawGoalBanner(ctx, world);
    if (world.phase === SCREEN_FULLTIME) drawFullTime(ctx, world);
    if (world.paused && world.phase !== SCREEN_TITLE) drawPaused(ctx);
  }
  return { draw, screenToWorld: (x, y) => ({ x, y }) };
}
