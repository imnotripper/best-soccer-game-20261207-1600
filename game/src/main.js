// KICKOFF ARENA — the game loop: fixed-step simulation, canvas rendering,
// tiny WebAudio blips (all synthesized, no files), and the ?shot= staging
// hook the screenshots are taken from. No network, no build step:
// open index.html in desktop Chrome and play.
import { KICK, STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createWorld, resetState, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, startMatch, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const world = createWorld(seed);
resetState(world);
const renderer = createRenderer(canvas);
const input = createInput(canvas);

// --- sound: three synthesized blips, created lazily on first user gesture --
let audioCtx = null;
function blip(freq, dur, type = 'sine', gain = 0.05) {
  if (input.isMuted()) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audioCtx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(amp);
    amp.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Audio is garnish: a browser without it still plays fine.
  }
}
function whistle() { blip(2200, 0.18, 'square', 0.04); setTimeout(() => blip(2200, 0.3, 'square', 0.04), 200); }
function cheer() {
  // A short burst of filtered noise reads as a crowd roar.
  if (input.isMuted()) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const len = audioCtx.sampleRate * 0.9;
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.25;
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    src.connect(filter);
    filter.connect(audioCtx.destination);
    src.start();
  } catch { /* garnish */ }
}

let lastPhase = world.phase;
function phaseSounds() {
  if (world.phase === lastPhase) return;
  if (world.phase === SCREEN_GOAL) { cheer(); blip(660, 0.25, 'triangle', 0.06); }
  if (world.phase === SCREEN_FULLTIME) whistle();
  if (world.phase === SCREEN_PLAY && lastPhase === SCREEN_TITLE) whistle();
  lastPhase = world.phase;
}

if (shot) {
  stageShot(shot, world);
  if (shot === 'play') {
    // The mid-match frame shows the aimed-kick mechanic in use: the
    // power meter part-charged, the aim line up toward the top goal.
    input.charging = true;
    input.charge = 0.8;
    input.aimActive = true;
    input.aimX = 640;
    input.aimY = 150;
  }
  renderer.draw(world, input);
  // A static frame: the screenshot tools capture this exact render.
  document.title = `KICKOFF ARENA — ${shot}`;
} else {
  let acc = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const keys = input.consumeKeys();
    if (keys.enter && world.phase === SCREEN_TITLE) startMatch(world);
    if (keys.r && (world.phase === SCREEN_FULLTIME || world.phase === SCREEN_PLAY)) {
      resetState(world);
      startMatch(world);
    }
    if (keys.p && world.phase !== SCREEN_TITLE) world.paused = !world.paused;
    if (keys.tab) {
      // Cycle the controlled player to the next RED outfield player.
      const reds = world.players.map((p, i) => ({ p, i })).filter(({ p }) => p.team === 'RED' && p.role !== 'GK');
      const pos = reds.findIndex(({ i }) => i === world.controlled);
      world.controlled = reds[(pos + 1) % reds.length].i;
    }
    // Clicking the title screen also kicks off.
    if (world.phase === SCREEN_TITLE && input.consumeRelease()) startMatch(world);
    input.tickCharge(dt, KICK.chargeSeconds);
    if (!world.paused) {
      acc += dt;
      while (acc >= STEP) {
        stepWorld(world, input, STEP);
        acc -= STEP;
      }
    }
    phaseSounds();
    renderer.draw(world, input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
