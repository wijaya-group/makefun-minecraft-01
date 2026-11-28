// Every tuning number of UPSIDE ISLES in one place: the world's size, the block kinds, the
// player's body and speeds, the goal and the clock. Lengths are in blocks, times in seconds.

/** The fixed simulation step. */
export const STEP = 1 / 60;
/** The world seed and the generator version its layouts are written for. */
export const SEED = 20261128;
export const GENERATOR_VERSION = 1;
/** A chunk is a cube of this many blocks; the world stores them sparsely. */
export const CHUNK = 16;
/** The highest layer the sky reaches, and the depth the void swallows a faller at. */
export const WORLD_TOP = 128;
export const VOID_BOTTOM = -10;
export const VOID_TOP = 138;
/** The drawing surface the game is played at; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** Sky shards to collect and hearts to lose. */
export const SHARDS = 6;
export const HEARTS = 3;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const CLOUD = 4;
export const BARK = 5;
export const PLANKS = 6;
export const LEAVES = 7;
export const EMBER = 8;
export const FROST = 9;
export const CRYSTAL = 10;
export const SHARD_ORE = 11;
export const SEAM = 12;

/** The tiles of the procedural atlas, by index (a 8 by 2 sheet of 16 pixel tiles). */
export const TILE = {
  grassTop: 0,
  grassSide: 1,
  dirt: 2,
  stone: 3,
  bark: 4,
  planks: 5,
  leaves: 6,
  crystal: 7,
  frost: 8,
  ember: 9,
  shardOre: 10,
  cloud: 11,
  seam: 12,
};

/**
 * Each block kind: its name, the tiles its three faces wear, whether it is solid, how long it
 * takes to mine and which sound it makes. Blocks with `glow` are drawn unlit, so they shine.
 */
export const BLOCKS = [
  { name: 'Air', solid: false },
  {
    name: 'Tickly Turf',
    solid: true,
    hardness: 0.5,
    tiles: { top: TILE.grassTop, side: TILE.grassSide, bottom: TILE.dirt },
    sound: 'soft',
  },
  { name: 'Wormy Dirt', solid: true, hardness: 0.45, tiles: { top: TILE.dirt, side: TILE.dirt, bottom: TILE.dirt }, sound: 'soft' },
  { name: 'Grumble Stone', solid: true, hardness: 0.9, tiles: { top: TILE.stone, side: TILE.stone, bottom: TILE.stone }, sound: 'stone' },
  { name: 'Squishy Cloud', solid: true, hardness: 0.35, tiles: { top: TILE.cloud, side: TILE.cloud, bottom: TILE.cloud }, sound: 'soft' },
  { name: 'Ouch Bark', solid: true, hardness: 0.75, tiles: { top: TILE.bark, side: TILE.bark, bottom: TILE.bark }, sound: 'wood' },
  { name: 'Wobbly Planks', solid: true, hardness: 0.65, tiles: { top: TILE.planks, side: TILE.planks, bottom: TILE.planks }, sound: 'wood' },
  { name: 'Giggly Leaves', solid: true, hardness: 0.25, tiles: { top: TILE.leaves, side: TILE.leaves, bottom: TILE.leaves }, sound: 'soft' },
  { name: 'Spicy Ember', solid: true, hardness: 0.8, tiles: { top: TILE.ember, side: TILE.ember, bottom: TILE.ember }, sound: 'stone' },
  { name: 'Sneezy Frost', solid: true, hardness: 0.7, tiles: { top: TILE.frost, side: TILE.frost, bottom: TILE.frost }, sound: 'stone' },
  { name: 'Sparkle Crystal', solid: true, hardness: 1.1, tiles: { top: TILE.crystal, side: TILE.crystal, bottom: TILE.crystal }, sound: 'crystal', glow: true },
  { name: 'Shard Sprinkles', solid: true, hardness: 1.4, tiles: { top: TILE.shardOre, side: TILE.shardOre, bottom: TILE.shardOre }, sound: 'crystal', glow: true },
  { name: 'Boing Stone', solid: true, hardness: 1.6, tiles: { top: TILE.seam, side: TILE.seam, bottom: TILE.seam }, sound: 'stone', glow: true },
];

/** The nine blocks the player carries and places, in hotbar order (keys 1 to 9). */
export const HOTBAR = [DIRT, STONE, CLOUD, BARK, PLANKS, LEAVES, EMBER, FROST, CRYSTAL];

/** The blocks the player starts with, and the pockets that hold them. */
export const STARTING_BLOCKS = { [DIRT]: 12, [STONE]: 8, [CLOUD]: 16, [PLANKS]: 6 };

export const PLAYER = {
  width: 0.62,
  height: 1.72,
  eye: 1.5,
  speed: 5.2,
  sprint: 7.4,
  jump: 8.4,
  gravity: 26,
  glideFall: 2.4,
  glideDrift: 4.2,
  reach: 5.4,
  lookSpeed: 0.0026,
};

/** The camera orbits the explorer at this distance, rising a little to look down on the isles. */
export const CAMERA = { distance: 6.4, height: 0.6, minPitch: -0.95, maxPitch: 1.15, fov: 62 };

/** The gravity flip: a seam zone lifts whoever steps into it, and drops them again outside. */
export const FLIP = { flash: 1.6 };

/** Colours shared with the sky and the interface. */
/**
 * Playful lines the isles whisper in the HUD, taken in turn: the first flip always says the one the
 * sky is proudest of.
 */
export const QUIPS = {
  flip: [
    'Jatuh ke atas itu seru!',
    'Down is up now. Boing.',
    'Your boots are standing on the sky',
    'Gravity stepped out for a snack',
  ],
  shard: ['Ooh, shiny!', 'Puff approves', 'Shiny! Puff is thrilled'],
  fall: ['Boing! The clouds caught you', 'That was not a shortcut', 'Flap harder next time'],
};

export const PALETTE = {
  skyTop: '#1f6fd0',
  skyMid: '#6fb7ee',
  skyLow: '#cfeaff',
  sun: '#fff3c4',
  cloud: '#ffffff',
  haze: '#9fd8ff',
  ink: '#0d2036',
  gold: '#ffd35c',
  shard: '#63f2ff',
  heart: '#ff5a6e',
};
