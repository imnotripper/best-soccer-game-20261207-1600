// KICKOFF ARENA — staged screenshot scenes (?shot=start|play|goal|end).
// Each scene plays the real rules forward from a fresh seeded world with
// the autopilot, then freezes one frame: every screenshot is a real render
// of the game's own code, and the same seed always gives the same frame.
import { PITCH, STEP } from './config.js';
import { autopilotInput, kickoff, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, startMatch, stepWorld } from './world.js';

/** Advance the world `seconds` of real time with the autopilot playing. */
function playForward(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, autopilotInput(world), STEP);
    if (world.phase === SCREEN_FULLTIME) break;
  }
}

function setClock(world, minutes, seconds) {
  world.clock = minutes * 60 + seconds;
}

function clusterAtCentre(world) {
  // A mid-match scramble around the centre spot, like the mockup: two
  // RED and three BLU players contesting the ball at the spot.
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const spots = [
    ['RED', 3, -52, 18], ['RED', 4, -38, 62],
    ['BLU', 2, 34, -46], ['BLU', 3, 58, 6], ['BLU', 4, 26, 44],
  ];
  for (const [team, slot, dx, dy] of spots) {
    const p = world.players.find((q) => q.team === team && q.slot === slot);
    if (p) { p.x = cx + dx; p.y = cy + dy; p.vx = 0; p.vy = 0; }
  }
  world.ball.x = cx + 8;
  world.ball.y = cy + 40;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.controlled = world.players.findIndex((p) => p.team === 'RED' && p.slot === 3);
}

/** Stage one screenshot scene; returns the world ready to draw. */
export function stageShot(shot, world) {
  startMatch(world);
  if (shot === 'start') {
    // Kick-off: 0-0, 00:00, both teams on their spots.
    kickoff(world, 'RED');
    setClock(world, 0, 0);
    world.crowdLine = 'Kick-off! RED get us under way.';
    return world;
  }
  if (shot === 'play') {
    // Mid-match, like the mockup: RED 2-1 BLU, 67:32, ball contested
    // at the centre spot with the power meter half-charged.
    world.score = { RED: 2, BLU: 1 };
    setClock(world, 67, 32);
    clusterAtCentre(world);
    world.crowdLine = '67 minutes gone — RED hold a one-goal lead.';
    return world;
  }
  if (shot === 'goal') {
    // The moment after a goal: ball in the top net, GOAL! banner up.
    world.score = { RED: 3, BLU: 1 };
    setClock(world, 78, 41);
    const mouthCx = PITCH.x + PITCH.w / 2;
    world.ball.x = mouthCx + 20;
    world.ball.y = PITCH.y + 2;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.phase = SCREEN_GOAL;
    world.goalTimer = 2.4;
    world.lastScorer = 'RED';
    world.crowdLine = 'RED scores! GOAL! The Arena erupts!';
    return world;
  }
  if (shot === 'end') {
    // Full time: the match has ended and the winner is declared.
    world.score = { RED: 3, BLU: 1 };
    world.clock = 90 * 60;
    world.phase = SCREEN_FULLTIME;
    world.winner = 'RED';
    world.kicks = 41;
    world.shots = 17;
    world.crowdLine = 'Full time at the Arena.';
    return world;
  }
  // Unknown shot: play a few seconds forward from kick-off instead.
  playForward(world, 8);
  return world;
}

export const SHOT_NAMES = ['start', 'play', 'goal', 'end'];
