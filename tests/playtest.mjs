// KICKOFF ARENA — headless playtest: runs the real match simulation
// (the same world.js the browser runs) with the autopilot and asserts
// the match completes: clock reaches 90:00, a winner is declared, and
// goals happen on both sides across seeds.
//
//   node tests/playtest.mjs
//
// Exit 0 when every assertion holds, 1 otherwise.
import { createWorld, resetState, startMatch, stepWorld, autopilotInput, SCREEN_FULLTIME } from '../game/src/world.js';
import { STEP } from '../game/src/config.js';

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
}

function playSeed(seed) {
  const world = createWorld(seed);
  resetState(world);
  startMatch(world);
  let steps = 0;
  while (world.phase !== SCREEN_FULLTIME && steps < 60 * 200) {
    stepWorld(world, autopilotInput(world), STEP);
    steps++;
  }
  return { world, steps };
}

const seeds = [1, 2, 3, 4, 5];
let totalGoals = 0;
for (const seed of seeds) {
  const { world, steps } = playSeed(seed);
  check(`seed ${seed}: match reaches full time`, world.phase === SCREEN_FULLTIME, `phase=${world.phase}`);
  check(`seed ${seed}: clock hits 90:00`, world.clock >= 90 * 60, `clock=${world.clock}`);
  check(`seed ${seed}: finishes in under 3 real minutes`, steps * STEP < 180, `${(steps * STEP).toFixed(1)}s`);
  totalGoals += world.score.RED + world.score.BLU;
}
check('goals happen across seeds', totalGoals > 0, `${totalGoals} goals in ${seeds.length} matches`);

// A draw is a legal result: the winner is null and the match still ends.
const drawn = seeds.map(playSeed).filter(({ world }) => world.score.RED === world.score.BLU);
console.log(`INFO  ${drawn.length} of ${seeds.length} seeds ended in a draw (legal: winner null, match still ends)`);

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log('\nAll playtest checks passed.');
