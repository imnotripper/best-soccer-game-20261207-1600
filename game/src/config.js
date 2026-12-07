// KICKOFF ARENA — configuration: pitch, teams, timing and tuning.
// One place for every number the rest of the game reads, so a balance
// change never means hunting through the simulation or the renderer.
export const VIEW = { w: 1280, h: 720 };

// The pitch lives between the two HUD bars: top bar 108px, bottom bar 96px.
export const HUD_TOP = 108;
export const HUD_BOTTOM = 96;
export const PITCH = {
  x: 48,
  y: HUD_TOP + 14,
  w: 1280 - 96,
  h: 720 - HUD_TOP - HUD_BOTTOM - 28,
};
// Goal mouth width, in pitch pixels. The goals sit centred on the top
// (BLU's goal, attacked by RED) and bottom (RED's goal) edges.
export const GOAL_W = 220;
export const GOAL_DEPTH = 26;

// A full match is 90 match-minutes. The match clock runs 60 match-seconds
// per real second, so a whole match takes 90 real seconds to play.
export const MATCH_MINUTES = 90;
export const MATCH_SECONDS_PER_REAL_SECOND = 60;
export const STEP = 1 / 60;

export const BALL = { r: 11, friction: 0.985, maxSpeed: 980, minKick: 260 };

export const PLAYER = {
  r: 17,
  // Base run speed (px/s) at full stamina; sprint multiplies it.
  speed: 235,
  sprintMul: 1.45,
  // Stamina: sprinting drains, standing still or walking restores.
  staminaMax: 100,
  sprintDrain: 26,
  kickCost: 6,
  recover: 14,
  // Below this stamina a player is gassed: slower and weaker kicks.
  tiredBelow: 25,
  tiredMul: 0.72,
};

// Kick charging: hold Space (or the mouse button) to charge, release to
// strike the ball toward the mouse. Power 0..1 maps to ball speed.
export const KICK = {
  chargeSeconds: 0.9,
  minSpeed: 300,
  maxSpeed: 940,
  // A kick only connects when the ball is this close to the kicker.
  reach: 34,
  // A charged shot rises: the renderer draws it bigger while airborne.
  loftSeconds: 0.45,
};

export const TEAMS = {
  RED: {
    name: 'RED',
    short: 'RED',
    color: '#e5484d',
    dark: '#a92c31',
    trim: '#ffffff',
    // RED attacks the TOP goal (BLU's goal) and defends the bottom one.
    attackDir: -1,
    home: 'bottom',
  },
  BLU: {
    name: 'BLU',
    short: 'BLU',
    color: '#3b82f6',
    dark: '#1d4ed8',
    trim: '#ffffff',
    attackDir: 1,
    home: 'top',
  },
};

// Formation slots, as fractions of the pitch (x across, y down the pitch).
// y is measured from the team's own goal, so the same table works for
// both teams once mirrored. Order: goalkeeper, 2 defenders, 2 attackers.
export const FORMATION = [
  { x: 0.5, y: 0.06, role: 'GK' },
  { x: 0.24, y: 0.34, role: 'DF' },
  { x: 0.76, y: 0.34, role: 'DF' },
  { x: 0.3, y: 0.68, role: 'FW' },
  { x: 0.7, y: 0.68, role: 'FW' },
];

// How far the match clock has to run before the whistle: 90:00.
export const FULL_TIME_SECONDS = MATCH_MINUTES * 60;

// Crowd lines shown under the scoreboard after big moments.
export const CROWD = {
  goal: ['GOAL! The Arena erupts!', 'What a finish!', 'The crowd is on its feet!'],
  save: ['What a save by the keeper!', 'Denied at the line!'],
  fullTime: 'Full time at the Arena.',
};
