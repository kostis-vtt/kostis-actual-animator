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

/** Hub relay requests that save, update, import or delete a player's own templates (a world setting: the GM writes it). */
export const RELAY_TPL_SAVE = `${MODULE_ID}.templateSave`;
export const RELAY_TPL_UPDATE = `${MODULE_ID}.templateUpdate`;
export const RELAY_TPL_IMPORT = `${MODULE_ID}.templateImport`;
export const RELAY_TPL_DELETE = `${MODULE_ID}.templateDelete`;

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
  bytes: 200000,        // the size of what is sent (and of each template)
  templates: 50,        // saved templates of one player
  fileBytes: 2000000    // a templates file a player imports
};

/**
 * The text of a lang/en.json key in the user's language, its {values} filled in from `data` (the key itself before
 * Foundry has loaded its languages).
 * @param {string} key
 * @param {object} [data]
 */
export function loc(key, data) {
  const i18n = globalThis.game?.i18n;
  if ( typeof i18n?.localize !== "function" ) return key;
  return data ? i18n.format(key, data) : i18n.localize(key);
}

/** The fields of a table's entries that hold texts. */
const TEXT_FIELDS = ["label", "hint", "title", "short", "name", "description"];

/**
 * Let a table of choices hold lang keys ("KAA.…") where it has texts: reading them gives the text in the user's
 * language, when it is read (Foundry loads its languages after the modules' scripts). Entries may be objects (their
 * label, hint, title, short, name, description) or the text itself.
 * @param {object|object[]} table
 * @returns {object|object[]}   The same table
 */
export function localized(table) {
  const define = (obj, field) => {
    const key = obj[field];
    if ( (typeof key !== "string") || !key.startsWith("KAA.") ) return;
    Object.defineProperty(obj, field, {get: () => loc(key), enumerable: true, configurable: true});
  };
  for ( const k of Object.keys(table) ) {
    const entry = table[k];
    if ( typeof entry === "string" ) define(table, k);
    else if ( entry && (typeof entry === "object") ) for ( const f of TEXT_FIELDS ) define(entry, f);
  }
  return table;
}

/** Options for the animator's own token operations: tagged as ours, and kept out of the Ctrl+Z history. */
export const own = what => ({[OPT_KEY]: what, [NO_HISTORY]: true});

/** Geometric flattening tolerance in pixels. Paths are traced to within this distance. */
export const FLATTEN_TOLERANCE = 0.05;

/** Shape types a step can hold. */
export const SHAPE_TYPES = localized({
  path: {label: "KAA.Choices.Shape.path", icon: "fa-solid fa-bezier-curve"},
  ellipse: {label: "KAA.Choices.Shape.ellipse", icon: "fa-regular fa-circle"},
  rect: {label: "KAA.Choices.Shape.rect", icon: "fa-regular fa-square"},
  polygon: {label: "KAA.Choices.Shape.polygon", icon: "fa-solid fa-star"},
  spiral: {label: "KAA.Choices.Shape.spiral", icon: "fa-solid fa-hurricane"},
  wave: {label: "KAA.Choices.Shape.wave", icon: "fa-solid fa-wave-square"},
  figure8: {label: "KAA.Choices.Shape.figure8", icon: "fa-solid fa-infinity"},
  point: {label: "KAA.Choices.Shape.point", icon: "fa-solid fa-location-dot"},
  homing: {label: "KAA.Choices.Shape.homing", icon: "fa-solid fa-crosshairs"}
});

/** Where a homing leg flies to. */
export const HOMING_TARGETS = localized({
  target: "KAA.Choices.Homing.target",
  home: "KAA.Choices.Homing.home",
  anchor: "KAA.Choices.Homing.anchor",
  token: "KAA.Choices.Homing.token"
});

/**
 * Canvas tools of the animator layer. Order matters for the toolbar. `title` explains the tool where nothing else
 * does (no hub); `short` is its name when the hub's guide and hover card explain it.
 */
export const TOOLS = localized({
  kaaEdit: {title: "KAA.Tools.kaaEdit.Title", short: "KAA.Tools.kaaEdit.Short", icon: "fa-solid fa-arrow-pointer"},
  kaaPen: {title: "KAA.Tools.kaaPen.Title", short: "KAA.Tools.kaaPen.Short", icon: "fa-solid fa-pen-nib", shape: "path"},
  kaaFreehand: {title: "KAA.Tools.kaaFreehand.Title", short: "KAA.Tools.kaaFreehand.Short", icon: "fa-solid fa-signature", shape: "path"},
  kaaEllipse: {title: "KAA.Tools.kaaEllipse.Title", short: "KAA.Tools.kaaEllipse.Short", icon: "fa-regular fa-circle", shape: "ellipse"},
  kaaRect: {title: "KAA.Tools.kaaRect.Title", short: "KAA.Tools.kaaRect.Short", icon: "fa-regular fa-square", shape: "rect"},
  kaaPolygon: {title: "KAA.Tools.kaaPolygon.Title", short: "KAA.Tools.kaaPolygon.Short", icon: "fa-solid fa-draw-polygon", shape: "polygon"},
  kaaSpiral: {title: "KAA.Tools.kaaSpiral.Title", short: "KAA.Tools.kaaSpiral.Short", icon: "fa-solid fa-hurricane", shape: "spiral"},
  kaaWave: {title: "KAA.Tools.kaaWave.Title", short: "KAA.Tools.kaaWave.Short", icon: "fa-solid fa-wave-square", shape: "wave"},
  kaaFigure8: {title: "KAA.Tools.kaaFigure8.Title", short: "KAA.Tools.kaaFigure8.Short", icon: "fa-solid fa-infinity", shape: "figure8"},
  kaaPoint: {title: "KAA.Tools.kaaPoint.Title", short: "KAA.Tools.kaaPoint.Short", icon: "fa-solid fa-location-dot", shape: "point"}
});

export const SPEED_UNITS = localized({
  grid: "KAA.Choices.Speed.grid",
  units: "KAA.Choices.Speed.units",
  px: "KAA.Choices.Speed.px"
});

export const FACING_MODES = localized({
  keep: {label: "KAA.Choices.Facing.keep.Label", icon: "fa-solid fa-lock", hint: "KAA.Choices.Facing.keep.Hint"},
  path: {label: "KAA.Choices.Facing.path.Label", icon: "fa-solid fa-route", hint: "KAA.Choices.Facing.path.Hint"},
  turn: {label: "KAA.Choices.Facing.turn.Label", icon: "fa-solid fa-rotate-right", hint: "KAA.Choices.Facing.turn.Hint"},
  spin: {label: "KAA.Choices.Facing.spin.Label", icon: "fa-solid fa-rotate", hint: "KAA.Choices.Facing.spin.Hint"},
  fixed: {label: "KAA.Choices.Facing.fixed.Label", icon: "fa-solid fa-compass", hint: "KAA.Choices.Facing.fixed.Hint"},
  center: {label: "KAA.Choices.Facing.center.Label", icon: "fa-solid fa-crosshairs", hint: "KAA.Choices.Facing.center.Hint"},
  point: {label: "KAA.Choices.Facing.point.Label", icon: "fa-solid fa-location-crosshairs", hint: "KAA.Choices.Facing.point.Hint"},
  token: {label: "KAA.Choices.Facing.token.Label", icon: "fa-solid fa-user-large", hint: "KAA.Choices.Facing.token.Hint"},
  target: {label: "KAA.Choices.Facing.target.Label", icon: "fa-solid fa-bullseye", hint: "KAA.Choices.Facing.target.Hint"}
});

/** Offset (degrees) to add to a travel direction for token art that faces a given way at rotation 0. */
export const ART_FACING = localized({
  down: {label: "KAA.Choices.Art.down", offset: -90},
  up: {label: "KAA.Choices.Art.up", offset: 90},
  right: {label: "KAA.Choices.Art.right", offset: 0},
  left: {label: "KAA.Choices.Art.left", offset: 180}
});

export const EASE_PRESETS = localized({
  none: {label: "KAA.Choices.Ease.none", in: 0, out: 0},
  gentle: {label: "KAA.Choices.Ease.gentle", in: 250, out: 250},
  smooth: {label: "KAA.Choices.Ease.smooth", in: 600, out: 600},
  heavy: {label: "KAA.Choices.Ease.heavy", in: 1200, out: 1200}
});

export const PALETTE = ["#ff6b35", "#3fa7ff", "#5ad17a", "#f2c14e", "#c56cf0", "#ff4f79", "#2ed3c6", "#f78c40",
  "#9aa0ff", "#e6e6e6"];
