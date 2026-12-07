// KICKOFF ARENA — the match simulation: players, ball, clock, goals.
// DOM-free on purpose: the browser loop and the headless playtest both
// step this same world, so a full match can be verified in Node.
import { BALL, CROWD, FORMATION, FULL_TIME_SECONDS, GOAL_DEPTH, GOAL_W, KICK, MATCH_SECONDS_PER_REAL_SECOND, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { mulberry32, pick } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';
export const EVENT_GOAL = 'goal';
export const EVENT_SAVE = 'save';
export const EVENT_FULLTIME = 'fulltime';

const GOAL_PAUSE_SECONDS = 2.4;

function formationSpot(team, slot, pitch) {
  const f = FORMATION[slot];
  const x = pitch.x + f.x * pitch.w;
  // y is measured from the team's own goal: RED's own goal is the bottom.
  const y = team === 'RED'
    ? pitch.y + pitch.h - f.y * pitch.h
    : pitch.y + f.y * pitch.h;
  return { x, y };
}

function makePlayer(team, slot, pitch) {
  const spot = formationSpot(team, slot, pitch);
  return {
    team,
    slot,
    role: FORMATION[slot].role,
    num: slot + 1,
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    // Facing angle, for the little boot that shows the aim.
    face: team === 'RED' ? -Math.PI / 2 : Math.PI / 2,
  };
}

export function createWorld(seed = 1) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    rng,
    phase: SCREEN_TITLE,
    paused: false,
    score: { RED: 0, BLU: 0 },
    // Match seconds elapsed (0..5400). Displayed as MM:SS.
    clock: 0,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, loft: 0 },
    players: [],
    // Index into players[] of the RED outfield player you control.
    controlled: 3,
    goalTimer: 0,
    lastScorer: null,
    crowdLine: 'Welcome to KICKOFF ARENA — first to the final whistle wins.',
    events: [],
    kicks: 0,
    shots: 0,
    // Step counter: drives the shot and save cooldowns below.
    step: 0,
    lastSaveStep: -1000,
  };
  for (let slot = 0; slot < 5; slot++) world.players.push(makePlayer('RED', slot, PITCH));
  for (let slot = 0; slot < 5; slot++) world.players.push(makePlayer('BLU', slot, PITCH));
  return world;
}

/** Put everyone on their kickoff spots, ball dead centre. `kicking` kicks off. */
export function kickoff(world, kicking = 'RED') {
  for (const p of world.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
  }
  world.ball.x = PITCH.x + PITCH.w / 2;
  world.ball.y = PITCH.y + PITCH.h / 2;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.loft = 0;
  // The kicking team's striker starts right behind the ball, as a
  // kick-off should look: one touch and the match is under way.
  const striker = world.players.find((p) => p.team === kicking && p.role === 'FW');
  if (striker) {
    striker.x = PITCH.x + PITCH.w / 2 - 30;
    striker.y = PITCH.y + PITCH.h / 2 + (kicking === 'RED' ? 26 : -26);
  }
  world.controlled = world.players.findIndex((p) => p.team === 'RED' && p.role === 'FW');
  world.goalTimer = 0;
  world.lastScorer = null;
}

export function resetState(world) {
  world.score = { RED: 0, BLU: 0 };
  world.clock = 0;
  world.events = [];
  world.kicks = 0;
  world.shots = 0;
  world.crowdLine = 'Welcome to KICKOFF ARENA — first to the final whistle wins.';
  kickoff(world, 'RED');
  world.phase = SCREEN_TITLE;
}

export function startMatch(world) {
  world.phase = SCREEN_PLAY;
  world.crowdLine = 'Kick-off! RED get us under way.';
}

function clampToPitch(p, r) {
  p.x = Math.max(PITCH.x + r, Math.min(PITCH.x + PITCH.w - r, p.x));
  p.y = Math.max(PITCH.y + r, Math.min(PITCH.y + PITCH.h - r, p.y));
}

function teamHasBall(world, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team) continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return bestD < 46 ? best : null;
}

/** The nearest RED outfield player to the ball is the one you control. */
function autoSwitch(world) {
  const ball = world.ball;
  let best = -1;
  let bestD = Infinity;
  world.players.forEach((p, i) => {
    if (p.team !== 'RED' || p.role === 'GK') return;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; best = i; }
  });
  // Only switch when the new player is clearly closer: no flicker.
  if (best >= 0) {
    const cur = world.players[world.controlled];
    const curD = Math.hypot(cur.x - ball.x, cur.y - ball.y);
    if (bestD < curD - 30) world.controlled = best;
  }
}

function movePlayer(world, p, tx, ty, dt, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const tired = p.stamina < PLAYER.tiredBelow;
  let speed = PLAYER.speed * (tired ? PLAYER.tiredMul : 1);
  if (sprint && p.stamina > 0) speed *= PLAYER.sprintMul;
  const nx = dx / d;
  const ny = dy / d;
  p.vx = nx * speed;
  p.vy = ny * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.face = Math.atan2(ny, nx);
  if (sprint && d > 8) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  clampToPitch(p, PLAYER.r);
}

function aiTarget(world, p) {
  const ball = world.ball;
  const ownGoalY = p.team === 'RED' ? PITCH.y + PITCH.h : PITCH.y;
  const attackY = p.team === 'RED' ? PITCH.y : PITCH.y + PITCH.h;
  if (p.role === 'GK') {
    // The keeper shuffles along the goal mouth, tracking the ball.
    const mouthCx = PITCH.x + PITCH.w / 2;
    const tx = mouthCx + (ball.x - mouthCx) * 0.35;
    const ty = ownGoalY + (p.team === 'RED' ? -26 : 26);
    return { x: tx, y: ty, sprint: false };
  }
  const holder = teamHasBall(world, p.team);
  const chasing = holder === null;
  // The closest outfield player of the team without the ball chases it.
  let chaser = null;
  let bestD = Infinity;
  for (const q of world.players) {
    if (q.team !== p.team || q.role === 'GK') continue;
    const d = Math.hypot(q.x - ball.x, q.y - ball.y);
    if (d < bestD) { bestD = d; chaser = q; }
  }
  if (chasing && chaser === p) {
    return { x: ball.x, y: ball.y, sprint: bestD > 120 };
  }
  if (holder === p) {
    // With the ball: dribble toward the goal the team attacks.
    const goalCx = PITCH.x + PITCH.w / 2;
    return { x: goalCx + (ball.x - goalCx) * 0.4, y: attackY, sprint: false };
  }
  // Everyone else: hold a formation spot shifted toward the ball.
  const shiftX = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.3;
  const shiftY = (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35;
  return { x: p.homeX + shiftX, y: p.homeY + shiftY, sprint: false };
}

/** AI takes a shot when it is close to the goal it attacks, ball at feet. */
function aiShoot(world, p) {
  const ball = world.ball;
  const d = Math.hypot(p.x - ball.x, p.y - ball.y);
  if (d > KICK.reach + 6) return false;
  // One shot per player per ~0.8 real seconds: no machine-gun shooting.
  if (world.step - (p.lastShotStep ?? -1000) < 48) return false;
  const goalY = p.team === 'RED' ? PITCH.y : PITCH.y + PITCH.h;
  const distToGoal = Math.abs(ball.y - goalY);
  if (distToGoal > 230) return false;
  const goalCx = PITCH.x + PITCH.w / 2;
  const spread = (world.rng() - 0.5) * GOAL_W * 0.7;
  const power = 0.45 + world.rng() * 0.35;
  p.lastShotStep = world.step;
  strikeBall(world, p, goalCx + spread, goalY, power);
  return true;
}

function strikeBall(world, p, tx, ty, power) {
  const ball = world.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = KICK.minSpeed + power * (KICK.maxSpeed - KICK.minSpeed);
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.loft = power > 0.6 ? KICK.loftSeconds : 0;
  p.stamina = Math.max(0, p.stamina - PLAYER.kickCost);
  p.face = Math.atan2(dy, dx);
  world.kicks += 1;
  world.shots += 1;
}

function stepBall(world, dt) {
  const ball = world.ball;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const f = Math.pow(BALL.friction, dt * 60);
  ball.vx *= f;
  ball.vy *= f;
  if (Math.hypot(ball.vx, ball.vy) < 8) { ball.vx = 0; ball.vy = 0; }
  if (ball.loft > 0) ball.loft = Math.max(0, ball.loft - dt);

  const mouthX0 = PITCH.x + (PITCH.w - GOAL_W) / 2;
  const mouthX1 = mouthX0 + GOAL_W;
  const inMouth = ball.x > mouthX0 && ball.x < mouthX1;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;

  // The keeper gets a hand to it when a real shot comes in close to him.
  // Only fast balls count as shots, and one save per ~1 real second.
  if (inMouth && Math.hypot(ball.vx, ball.vy) > 320 && world.step - world.lastSaveStep > 60) {
    const defending = ball.y < PITCH.y + PITCH.h / 2 ? 'BLU' : 'RED';
    const gk = world.players.find((p) => p.team === defending && p.role === 'GK');
    const nearLine = defending === 'BLU'
      ? ball.y - BALL.r < top + 46
      : ball.y + BALL.r > bottom - 46;
    if (gk && nearLine && Math.hypot(gk.x - ball.x, gk.y - ball.y) < 62) {
      const towardGoal = defending === 'BLU' ? ball.vy < -60 : ball.vy > 60;
      if (towardGoal) {
        ball.vy = -ball.vy * 0.55;
        ball.vx += (world.rng() - 0.5) * 420;
        ball.y = defending === 'BLU' ? top + BALL.r + 30 : bottom - BALL.r - 30;
        world.lastSaveStep = world.step;
        world.crowdLine = pick(world.rng, CROWD.save);
        world.events.push({ type: EVENT_SAVE, team: defending, clock: world.clock });
        return false;
      }
    }
  }

  // Goal mouths: the ball crosses the line and it is a goal.
  if (ball.y - BALL.r <= top && inMouth) return onGoal(world, 'RED');
  if (ball.y + BALL.r >= bottom && inMouth) return onGoal(world, 'BLU');
  // Walls everywhere else, plus the goal frame's sides.
  if (ball.x - BALL.r < left) { ball.x = left + BALL.r; ball.vx = Math.abs(ball.vx) * 0.55; }
  if (ball.x + BALL.r > right) { ball.x = right - BALL.r; ball.vx = -Math.abs(ball.vx) * 0.55; }
  if (ball.y - BALL.r < top) { ball.y = top + BALL.r; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y + BALL.r > bottom) { ball.y = bottom - BALL.r; ball.vy = -Math.abs(ball.vy) * 0.55; }
  // The back of each goal net stops a ball that slipped behind the mouth.
  if (ball.y < top - GOAL_DEPTH) { ball.y = top - GOAL_DEPTH; ball.vy = Math.abs(ball.vy) * 0.3; }
  if (ball.y > bottom + GOAL_DEPTH) { ball.y = bottom + GOAL_DEPTH; ball.vy = -Math.abs(ball.vy) * 0.3; }
  return false;
}

function onGoal(world, team) {
  world.score[team] += 1;
  world.lastScorer = team;
  world.phase = SCREEN_GOAL;
  world.goalTimer = GOAL_PAUSE_SECONDS;
  world.crowdLine = `${team} scores! ` + pick(world.rng, CROWD.goal);
  world.events.push({ type: EVENT_GOAL, team, clock: world.clock, score: { ...world.score } });
  return true;
}

function collidePlayersBall(world) {
  const ball = world.ball;
  for (const p of world.players) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER.r + BALL.r;
    if (d >= min || d === 0) continue;
    // Dribble: a slow ball sticks to the player's feet and rides with
    // them, so a player can steer it out of a corner instead of pinning
    // it against the wall. A fast ball bounces off the player instead.
    if (Math.hypot(ball.vx, ball.vy) < 140) {
      const fx = Math.cos(p.face);
      const fy = Math.sin(p.face);
      ball.x = p.x + fx * (min - 2);
      ball.y = p.y + fy * (min - 2);
      ball.vx = p.vx;
      ball.vy = p.vy;
      continue;
    }
    const nx = dx / d;
    const ny = dy / d;
    ball.x = p.x + nx * min;
    ball.y = p.y + ny * min;
    const push = Math.hypot(p.vx, p.vy) * 0.9;
    ball.vx = nx * Math.max(Math.hypot(ball.vx, ball.vy), push) * 0.6 + p.vx * 0.55;
    ball.vy = ny * Math.max(Math.hypot(ball.vx, ball.vy), push) * 0.6 + p.vy * 0.55;
  }
}

function stepPlayers(world, input, dt) {
  const controlled = world.players[world.controlled];
  for (let i = 0; i < world.players.length; i++) {
    const p = world.players[i];
    // Stamina recovers when the player is not sprinting.
    const sprinting = i === world.controlled && input.sprint && (input.mx !== 0 || input.my !== 0);
    if (!sprinting) p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.recover * dt);
    if (i === world.controlled) {
      const speed = Math.hypot(input.mx, input.my);
      if (speed > 0) {
        const tired = p.stamina < PLAYER.tiredBelow;
        let sp = PLAYER.speed * (tired ? PLAYER.tiredMul : 1);
        if (input.sprint && p.stamina > 0) sp *= PLAYER.sprintMul;
        p.vx = input.mx * sp;
        p.vy = input.my * sp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.face = Math.atan2(input.my, input.mx);
        if (input.sprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
      } else {
        p.vx *= 0.8;
        p.vy *= 0.8;
      }
      clampToPitch(p, PLAYER.r);
    } else {
      const target = aiTarget(world, p);
      movePlayer(world, p, target.x, target.y, dt, target.sprint);
      // The keeper never holds the ball: he clears it upfield.
      if (p.role === 'GK' && teamHasBall(world, p.team) === p
        && world.step - (p.lastShotStep ?? -1000) >= 48) {
        const up = p.team === 'RED' ? -1 : 1;
        const mate = world.players.find((q) => q.team === p.team && q.role === 'FW');
        p.lastShotStep = world.step;
        strikeBall(world, p, mate ? mate.x : PITCH.x + PITCH.w / 2, p.y + up * 300, 0.5);
      } else if (p.role !== 'GK') {
        // AI players shoot when the chance is on.
        aiShoot(world, p);
      }
    }
  }
}

/** One fixed step of the match. `input` is the input state (or an autopilot). */
export function stepWorld(world, input, dt = STEP) {
  if (world.phase === SCREEN_GOAL) {
    world.goalTimer -= dt;
    if (world.goalTimer <= 0) {
      // The team that conceded kicks off again.
      kickoff(world, world.lastScorer === 'RED' ? 'BLU' : 'RED');
      world.phase = SCREEN_PLAY;
      world.crowdLine = 'Back under way after the goal.';
    }
    return;
  }
  if (world.phase !== SCREEN_PLAY || world.paused) return;

  world.step += 1;
  world.clock += MATCH_SECONDS_PER_REAL_SECOND * dt;
  if (world.clock >= FULL_TIME_SECONDS) {
    world.clock = FULL_TIME_SECONDS;
    world.phase = SCREEN_FULLTIME;
    const winner = world.score.RED === world.score.BLU
      ? null
      : world.score.RED > world.score.BLU ? 'RED' : 'BLU';
    world.winner = winner;
    world.crowdLine = CROWD.fullTime;
    world.events.push({ type: EVENT_FULLTIME, clock: world.clock, score: { ...world.score }, winner });
    return;
  }

  // The player's kick: a release strikes the ball toward the mouse.
  const rel = input.consumeRelease ? input.consumeRelease() : null;
  const controlled = world.players[world.controlled];
  if (rel && controlled) {
    const d = Math.hypot(controlled.x - world.ball.x, controlled.y - world.ball.y);
    if (d < KICK.reach + 14 && world.step - (controlled.lastShotStep ?? -1000) >= 48) {
      const tx = rel.aimed ? rel.x : controlled.x + Math.cos(controlled.face) * 200;
      const ty = rel.aimed ? rel.y : controlled.y + Math.sin(controlled.face) * 200;
      controlled.lastShotStep = world.step;
      strikeBall(world, controlled, tx, ty, Math.max(0.15, rel.power));
    }
  }

  autoSwitch(world);
  stepPlayers(world, input, dt);
  collidePlayersBall(world);
  stepBall(world, dt);
}

/** Autopilot input: plays the match on its own (screenshots + playtest). */
export function autopilotInput(world) {
  const controlled = world.players[world.controlled];
  const ball = world.ball;
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const d = Math.hypot(dx, dy) || 1;
  const goalY = PITCH.y;
  const goalCx = PITCH.x + PITCH.w / 2;
  const nearGoal = Math.abs(ball.y - goalY) < 340;
  const input = {
    mx: 0, my: 0, sprint: d > 140,
    charging: false, charge: 0, released: false, releasePower: 0,
    consumeRelease() {
      if (this.released) {
        this.released = false;
        // Aim for the far corner, away from the keeper who holds the middle.
        const farX = goalCx + (ball.x < goalCx ? 82 : -82);
        return { power: this.releasePower, x: farX, y: goalY, aimed: true };
      }
      return null;
    },
  };
  if (d > 26) {
    // Close the distance first: only dribble once the ball is at our feet
    // (inside the 28px stick range), or the player ping-pongs at the edge.
    input.mx = dx / d;
    input.my = dy / d;
  } else if (nearGoal) {
    // Close to the goal with the ball at our feet: shoot.
    input.released = true;
    input.releasePower = 0.85;
  } else {
    // Dribble upfield toward the goal.
    input.mx = (goalCx - controlled.x) / (Math.hypot(goalCx - controlled.x, goalY - controlled.y) || 1);
    input.my = (goalY - controlled.y) / (Math.hypot(goalCx - controlled.x, goalY - controlled.y) || 1);
  }
  return input;
}

/** Match clock as MM:SS. */
export function clockText(world) {
  const total = Math.floor(world.clock);
  const mm = Math.floor(total / 60);
  const ss = total % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export { TEAMS };
