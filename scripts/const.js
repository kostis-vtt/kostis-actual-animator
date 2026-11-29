// Shared constants for Kostis's Actual Animator.

export const MODULE_ID = "kostis-actual-animator";
export const MODULE_TITLE = "Kostis's Actual Animator";

/** Name of the canvas layer (canvas[LAYER_NAME]) and of its scene-control group. */
export const LAYER_NAME = "kaaPaths";

/** Scene flag key holding the animation definitions of a scene. */
export const FLAG_ANIMS = "animations";

/** Token flag key holding the active playback of a token. */
export const FLAG_PLAYBACK = "playback";

/** Render-option key used to tag our own database updates. */
export const OPT_KEY = MODULE_ID;

/** The family hub (Kostis's Flying Paths). The animator works without it: every use checks for it. */
export const HUB_ID = "kostis-flying-paths";

/** The hub's option that keeps a document operation out of Ctrl+Z (its guard covers every layer). */
export const NO_HISTORY = "kfpNoHistory";

/** The hub relay request that has the GM make a player's symmetry copies. */
export const RELAY_COPIES = `${MODULE_ID}.copies`;

/** Hub relay requests that save or delete a player's own animation (players may not write scene flags). */
export const RELAY_SAVE = `${MODULE_ID}.save`;
export const RELAY_DELETE = `${MODULE_ID}.delete`;

/** What players can be allowed to do (the hub's Permissions page; without the hub, only GMs edit). */
export const PERM_PLAY = "kaa.play";
export const PERM_EDIT = "kaa.edit";

/**
 * The most an animation a player saves may hold. The GM checks every save a player sends: more steps or points are
 * refused, more symmetry copies are cut down to this many, and shapes are kept within reach of the scene.
 */
export const PLAYER_LIMITS = {
  steps: 40,
  nodes: 400,           // points in one path
  totalNodes: 2000,     // points in all its paths
  symmetry: 12,         // the token and its copies
  tokens: 50,
  bytes: 200000         // the size of what is sent
};

/** Options for the animator's own token operations: tagged as ours, and kept out of the Ctrl+Z history. */
export const own = what => ({[OPT_KEY]: what, [NO_HISTORY]: true});

/** Geometric flattening tolerance in pixels. Paths are traced to within this distance. */
export const FLATTEN_TOLERANCE = 0.05;

/** Shape types a step can hold. */
export const SHAPE_TYPES = {
  path: {label: "Curve / Line", icon: "fa-solid fa-bezier-curve"},
  ellipse: {label: "Circle / Ellipse", icon: "fa-regular fa-circle"},
  rect: {label: "Square / Rectangle", icon: "fa-regular fa-square"},
  polygon: {label: "Polygon / Star", icon: "fa-solid fa-star"},
  spiral: {label: "Spiral", icon: "fa-solid fa-hurricane"},
  wave: {label: "Wave / Zig-zag", icon: "fa-solid fa-wave-square"},
  figure8: {label: "Figure eight", icon: "fa-solid fa-infinity"},
  point: {label: "Waypoint", icon: "fa-solid fa-location-dot"},
  homing: {label: "Homing leg", icon: "fa-solid fa-crosshairs"}
};

/** Where a homing leg flies to. */
export const HOMING_TARGETS = {
  target: "A targeted token",
  home: "Back to its start",
  anchor: "The anchor token",
  token: "A specific token"
};

/**
 * Canvas tools of the animator layer. Order matters for the toolbar. `title` explains the tool where nothing else
 * does (no hub); `short` is its name when the hub's guide and hover card explain it.
 */
export const TOOLS = {
  kaaEdit: {title: "Select & edit (drag nodes, handles, shapes)", short: "Select & edit", icon: "fa-solid fa-arrow-pointer"},
  kaaPen: {title: "Curve / line pen — click to add nodes, drag to pull curve handles, click the first node to close", short: "Curve / line pen", icon: "fa-solid fa-pen-nib", shape: "path"},
  kaaFreehand: {title: "Freehand — drag to draw a smooth path", short: "Freehand", icon: "fa-solid fa-signature", shape: "path"},
  kaaEllipse: {title: "Circle / ellipse — drag from the centre (Shift: circle)", short: "Circle / ellipse", icon: "fa-regular fa-circle", shape: "ellipse"},
  kaaRect: {title: "Square / rectangle — drag corner to corner (Shift: square, Alt: from centre)", short: "Square / rectangle", icon: "fa-regular fa-square", shape: "rect"},
  kaaPolygon: {title: "Polygon / star — drag from the centre", short: "Polygon / star", icon: "fa-solid fa-draw-polygon", shape: "polygon"},
  kaaSpiral: {title: "Spiral — drag from the centre", short: "Spiral", icon: "fa-solid fa-hurricane", shape: "spiral"},
  kaaWave: {title: "Wave / zig-zag — drag from start to end", short: "Wave / zig-zag", icon: "fa-solid fa-wave-square", shape: "wave"},
  kaaFigure8: {title: "Figure eight — drag from the centre", short: "Figure eight", icon: "fa-solid fa-infinity", shape: "figure8"},
  kaaPoint: {title: "Waypoint — click to place a stop", short: "Waypoint", icon: "fa-solid fa-location-dot", shape: "point"}
};

export const SPEED_UNITS = {
  grid: "squares / s",
  units: "scene units / s",
  px: "pixels / s"
};

export const FACING_MODES = {
  keep: {label: "Static", icon: "fa-solid fa-lock", hint: "The token keeps the facing it started with."},
  path: {label: "Follow path", icon: "fa-solid fa-route", hint: "Face the direction of travel, turning smoothly with the curve."},
  turn: {label: "Turn with path", icon: "fa-solid fa-rotate-right", hint: "Keep the starting facing, but turn exactly as much as the path turns — circling slowly spins the token the same way."},
  spin: {label: "Spin", icon: "fa-solid fa-rotate", hint: "Rotate continuously at a fixed speed."},
  fixed: {label: "Fixed angle", icon: "fa-solid fa-compass", hint: "Hold one exact angle for the whole run."},
  center: {label: "Face centre", icon: "fa-solid fa-crosshairs", hint: "Face the centre of the current shape (great for orbits)."},
  point: {label: "Face point", icon: "fa-solid fa-location-crosshairs", hint: "Always face a chosen point on the map."},
  token: {label: "Face token", icon: "fa-solid fa-user-large", hint: "Track another token, even while it moves."},
  target: {label: "Smart target", icon: "fa-solid fa-bullseye", hint: "Always look at the nearest, farthest, most or least wounded token of a group — enemies, allies, players, anyone, or your own chosen group."}
};

/** Offset (degrees) to add to a travel direction for token art that faces a given way at rotation 0. */
export const ART_FACING = {
  down: {label: "Down (Foundry default)", offset: -90},
  up: {label: "Up", offset: 90},
  right: {label: "Right", offset: 0},
  left: {label: "Left", offset: 180}
};

export const EASE_PRESETS = {
  none: {label: "None", in: 0, out: 0},
  gentle: {label: "Gentle", in: 250, out: 250},
  smooth: {label: "Smooth", in: 600, out: 600},
  heavy: {label: "Heavy", in: 1200, out: 1200}
};

export const PALETTE = ["#ff6b35", "#3fa7ff", "#5ad17a", "#f2c14e", "#c56cf0", "#ff4f79", "#2ed3c6", "#f78c40",
  "#9aa0ff", "#e6e6e6"];
