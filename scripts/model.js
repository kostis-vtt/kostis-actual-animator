// Animation data model and persistence (scene flags + world library).

import {FLAG_ANIMS, MODULE_ID, PALETTE, PERM_EDIT, PLAYER_LIMITS, RELAY_DELETE, RELAY_SAVE, RELAY_TPL_DELETE, RELAY_TPL_IMPORT,
  RELAY_TPL_SAVE, RELAY_TPL_UPDATE, loc, localized} from "./const.js";
import {normalizeShape, transformShape, translateShape} from "./shapes.js";
import {stepEndpoints} from "./timeline.js";
import {BUILTIN_TEMPLATES, TEMPLATE_CATEGORIES} from "./templates.js";
import {hubHistory, hubPermissions, hubRelay, mayEdit, mayPlay} from "./family.js";

/* -------------------------------------------- */
/*  Operators                                   */
/* -------------------------------------------- */

const DEL = () => globalThis._del ?? new foundry.data.operators.ForcedDeletion();
const REPLACE = v => (globalThis._replace ? globalThis._replace(v) : foundry.data.operators.ForcedReplacement.create(v));
export {DEL, REPLACE};

/** JSON with sorted keys (the same data always gives the same text). */
function stableJSON(v) {
  if ( Array.isArray(v) ) return `[${v.map(x => stableJSON(x) ?? "null").join(",")}]`;
  if ( v && (typeof v === "object") ) {
    return `{${Object.keys(v).sort().map(k => [k, stableJSON(v[k])]).filter(([, x]) => x !== undefined)
      .map(([k, x]) => `${JSON.stringify(k)}:${x}`).join(",")}}`;
  }
  return JSON.stringify(v);
}

/**
 * Which version of an animation this is: its revision and a fingerprint of its content. Two GMs editing at the same
 * moment can both write the same revision; the fingerprint tells their versions apart.
 */
export function versionKey(anim) {
  const json = stableJSON({...anim, rev: undefined});
  let h = 0x811c9dc5;
  for ( let i = 0; i < json.length; i++ ) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${anim.rev ?? 0}:${(h >>> 0).toString(36)}`;
}

/* -------------------------------------------- */
/*  Defaults                                    */
/* -------------------------------------------- */

export const newId = () => foundry.utils.randomID(16);

export function defaultMotion() {
  return {
    speed: 4,
    speedUnit: "grid",
    easeIn: 0,
    easeOut: 0,
    loop: "none",
    loopCount: 0,
    loopGap: 0,
    loopConnector: "travel",
    approach: "travel",
    anchor: "absolute",
    anchorToken: "target",
    finish: "stay"
  };
}

export function defaultFacing() {
  return {
    mode: "keep",
    art: "down",
    offset: 0,
    smoothing: 40,
    angle: 0,
    spinSpeed: 90,
    point: null,
    tokenId: null,
    reverse: false,
    swayAmp: 0,
    swayFreq: 0.5,
    turnRate: 0,
    target: {rule: "nearest", group: "enemies", tokens: [], range: 0}
  };
}

/** Vertical motion of a step (heights in grid squares). */
export function defaultLift() {
  return {mode: "none", height: 1, count: 4, decay: 0.5, freq: 0.5};
}

/** Symmetry / kaleidoscope copies. */
export function defaultSymmetry() {
  return {count: 1, mode: "rotate", center: "origin", point: null, axis: 0, link: "independent", keep: false};
}

/** How height is shown. */
export function defaultHeightFx() {
  return {scale: 0.25, rise: 0.35, shadow: true, elevation: true};
}

export function defaultStep(shape, extra={}) {
  return {
    id: newId(),
    label: "",
    shape: normalizeShape(shape),
    enabled: true,
    reverse: false,
    startOffset: 0,
    laps: 1,
    speedMul: 1,
    wait: 0,
    connector: "travel",
    facing: null,
    lift: defaultLift(),
    ...extra
  };
}

export function defaultAnimation(data={}) {
  return normalizeAnimation({
    id: newId(),
    name: loc("KAA.Panel.NewAnimation"),
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    ...data
  });
}

/* -------------------------------------------- */
/*  Normalisation                               */
/* -------------------------------------------- */

const num = (v, d) => (Number.isFinite(Number(v)) && (v !== null) && (v !== "") ? Number(v) : d);
const pick = (v, allowed, d) => (allowed.includes(v) ? v : d);

export function normalizeFacing(f, fallback=defaultFacing()) {
  f = {...fallback, ...(f ?? {})};
  return {
    mode: pick(f.mode, ["keep", "path", "turn", "spin", "fixed", "center", "point", "token", "target"], "keep"),
    art: pick(f.art, ["down", "up", "left", "right"], "down"),
    offset: num(f.offset, 0),
    smoothing: Math.max(0, num(f.smoothing, 40)),
    angle: num(f.angle, 0),
    spinSpeed: num(f.spinSpeed, 90),
    point: f.point && Number.isFinite(Number(f.point.x)) ? {x: Number(f.point.x), y: Number(f.point.y)} : null,
    tokenId: f.tokenId || null,
    reverse: !!f.reverse,
    swayAmp: num(f.swayAmp, 0),
    swayFreq: Math.max(0, num(f.swayFreq, 0.5)),
    turnRate: Math.max(0, num(f.turnRate, 0)),
    target: {
      rule: pick(f.target?.rule, ["nearest", "farthest", "mostDamaged", "leastDamaged"], "nearest"),
      group: pick(f.target?.group, ["enemies", "allies", "players", "all", "custom"], "enemies"),
      tokens: Array.from(new Set((f.target?.tokens ?? []).filter(t => typeof t === "string"))),
      range: Math.max(0, num(f.target?.range, 0))
    }
  };
}

export function normalizeLift(l) {
  l = {...defaultLift(), ...(l ?? {})};
  return {
    mode: pick(l.mode, ["none", "arc", "hops", "bounce", "skip", "bob"], "none"),
    height: Math.max(0, num(l.height, 1)),
    count: Math.min(50, Math.max(1, Math.round(num(l.count, 4)))),
    decay: Math.min(0.95, Math.max(0.05, num(l.decay, 0.5))),
    freq: Math.max(0.01, num(l.freq, 0.5))
  };
}

export function normalizeStep(s) {
  const d = defaultStep(s.shape ?? {type: "point", x: 0, y: 0});
  return {
    id: s.id || d.id,
    label: String(s.label ?? ""),
    shape: normalizeShape(s.shape ?? d.shape),
    enabled: s.enabled !== false,
    reverse: !!s.reverse,
    startOffset: Math.min(1, Math.max(0, num(s.startOffset, 0))),
    laps: Math.max(0.01, num(s.laps, 1)),
    speedMul: Math.max(0.01, num(s.speedMul, 1)),
    wait: Math.max(0, num(s.wait, 0)),
    connector: pick(s.connector, ["travel", "teleport"], "travel"),
    facing: s.facing ? normalizeFacing(s.facing) : null,
    lift: normalizeLift(s.lift)
  };
}

/** Who may play an animation (the GM always may; players only ever on tokens they own). */
export const ACCESS_MODES = localized({
  setting: "KAA.Choices.Access.setting",
  owners: "KAA.Choices.Access.owners",
  players: "KAA.Choices.Access.players",
  gm: "KAA.Choices.Access.gm"
});

export function normalizeAccess(a) {
  return {
    mode: pick(a?.mode, Object.keys(ACCESS_MODES), "setting"),
    users: Array.from(new Set((Array.isArray(a?.users) ? a.users : []).filter(u => (typeof u === "string") && u)))
  };
}

/**
 * May a user play an animation on a token?
 * @param {object} anim
 * @param {TokenDocument} doc
 * @param {User} [user]
 */
export function canPlay(anim, doc, user=game.user) {
  if ( user?.isGM ) return true;
  if ( !user || !doc?.testUserPermission?.(user, "OWNER") ) return false;
  const access = normalizeAccess(anim?.access);
  switch ( access.mode ) {
    case "gm": return false;
    case "owners": return true;
    case "players": return access.users.includes(user.id);
    // (The world setting; with the hub, its permission "Play animations on their tokens")
    default: return mayPlay(user);
  }
}

export function normalizeAnimation(a) {
  const m = {...defaultMotion(), ...(a.motion ?? {})};
  return {
    id: a.id || newId(),
    name: String(a.name ?? loc("KAA.Panel.Unnamed")).slice(0, 120) || loc("KAA.Panel.Unnamed"),
    color: /^#[0-9a-f]{6}$/i.test(a.color ?? "") ? a.color : PALETTE[0],
    folder: String(a.folder ?? ""),
    sort: num(a.sort, 0),
    rev: num(a.rev, 0),
    steps: (a.steps ?? []).map(normalizeStep),
    motion: {
      speed: Math.max(0.01, num(m.speed, 4)),
      speedUnit: pick(m.speedUnit, ["grid", "units", "px"], "grid"),
      easeIn: Math.max(0, num(m.easeIn, 0)),
      easeOut: Math.max(0, num(m.easeOut, 0)),
      loop: pick(m.loop, ["none", "loop", "pingpong"], "none"),
      loopCount: Math.max(0, Math.round(num(m.loopCount, 0))),
      loopGap: Math.max(0, num(m.loopGap, 0)),
      loopConnector: pick(m.loopConnector, ["travel", "teleport"], "travel"),
      approach: pick(m.approach, ["travel", "teleport"], "travel"),
      anchor: pick(m.anchor, ["absolute", "relative", "token"], "absolute"),
      anchorToken: typeof m.anchorToken === "string" && m.anchorToken ? m.anchorToken : "target",
      finish: pick(m.finish, ["stay", "return", "teleport"], "stay")
    },
    facing: normalizeFacing(a.facing),
    tokens: Array.from(new Set((a.tokens ?? []).filter(t => typeof t === "string"))),
    stagger: {
      mode: pick(a.stagger?.mode, ["none", "delay", "spread"], "none"),
      delay: Math.max(0, num(a.stagger?.delay, 500))
    },
    symmetry: normalizeSymmetry(a.symmetry),
    height: normalizeHeightFx(a.height),
    templateId: typeof a.templateId === "string" ? a.templateId : null,
    access: normalizeAccess(a.access),
    // Who made it: players see and change only their own (GMs, everything). Older animations have none (GM only)
    owner: (typeof a.owner === "string") && a.owner ? a.owner : null,
    created: num(a.created, Date.now())
  };
}

export function normalizeSymmetry(y) {
  y = {...defaultSymmetry(), ...(y ?? {})};
  return {
    count: Math.min(50, Math.max(1, Math.round(num(y.count, 1)))),
    mode: pick(y.mode, ["rotate", "mirror"], "rotate"),
    center: pick(y.center, ["origin", "path", "point"], "origin"),
    point: y.point && Number.isFinite(Number(y.point.x)) ? {x: Number(y.point.x), y: Number(y.point.y)} : null,
    axis: num(y.axis, 0),
    link: pick(y.link, ["independent", "linked"], "independent"),
    keep: !!y.keep
  };
}

export function normalizeHeightFx(h) {
  h = {...defaultHeightFx(), ...(h ?? {})};
  return {
    scale: Math.min(2, Math.max(0, num(h.scale, 0.25))),
    rise: Math.min(2, Math.max(0, num(h.rise, 0.35))),
    shadow: h.shadow !== false,
    elevation: h.elevation !== false
  };
}

/** Steps with fixed geometry (everything but homing legs, which are aimed at play time). */
export const isGeometric = step => step?.shape?.type !== "homing";

/** The first enabled step that has fixed geometry. */
export function firstGeometricStep(anim) {
  return anim.steps.find(s => (s.enabled !== false) && isGeometric(s)) ?? null;
}

/** Does playing this animation need targeted tokens (homing at a target, or following "the first target")? */
export function needsTargets(anim) {
  const m = anim.motion ?? {};
  return (anim.steps ?? []).some(s => (s.enabled !== false) && (s.shape?.type === "homing") && ((s.shape.to ?? "target") === "target"))
    || ((m.anchor === "token") && ((m.anchorToken ?? "target") === "target"));
}

/**
 * Split targeted tokens into the anchor token (for animations that follow a token) and the tokens homing legs
 * strike. The anchor is left out of the strikes whenever another target remains, so "target the ally to orbit
 * first, then the enemies" just works.
 * @param {object} anim
 * @param {Scene} scene
 * @param {TokenDocument[]} targets       In targeting order
 * @returns {{anchor: TokenDocument|null, strikes: TokenDocument[]}}
 */
export function aimTargets(anim, scene, targets) {
  let anchor = null;
  if ( anim.motion?.anchor === "token" ) {
    const id = anim.motion.anchorToken ?? "target";
    anchor = id === "target" ? (targets[0] ?? null) : (scene?.tokens.get(id) ?? null);
  }
  const rest = anchor ? targets.filter(d => d.id !== anchor.id) : targets;
  return {anchor, strikes: rest.length ? rest : targets};
}

/** Facing configuration in effect for a step (its override, or the animation's). */
export function facingFor(anim, stepIndex) {
  const step = anim.steps[stepIndex];
  return step?.facing ?? anim.facing;
}

/** Translate every step of an animation. */
export function translateAnimation(anim, dx, dy) {
  const a = foundry.utils.deepClone(anim);
  for ( const s of a.steps ) s.shape = translateShape(s.shape, dx, dy);
  const move = p => (p ? {x: p.x + dx, y: p.y + dy} : p);
  a.facing.point = move(a.facing.point);
  for ( const s of a.steps ) if ( s.facing ) s.facing.point = move(s.facing.point);
  if ( a.symmetry ) a.symmetry.point = move(a.symmetry.point);
  return a;
}

/**
 * Rotate and/or scale an animation (or only some of its steps) around a point.
 * @param {object} anim
 * @param {object} t
 * @param {number} [t.scale=1]
 * @param {number} [t.rotate=0]       Degrees
 * @param {{x:number,y:number}} t.about
 * @param {string[]} [t.stepIds]      Limit to these steps
 */
export function transformAnimation(anim, {scale=1, rotate=0, about, stepIds}={}) {
  const a = foundry.utils.deepClone(anim);
  const rad = rotate * Math.PI / 180;
  const P = p => {
    if ( !p ) return p;
    const dx = (p.x - about.x) * scale;
    const dy = (p.y - about.y) * scale;
    return {x: about.x + (dx * Math.cos(rad)) - (dy * Math.sin(rad)), y: about.y + (dx * Math.sin(rad)) + (dy * Math.cos(rad))};
  };
  for ( const s of a.steps ) {
    if ( stepIds && !stepIds.includes(s.id) ) continue;
    s.shape = transformShape(s.shape, {scale, rotate, about});
    if ( s.lift ) s.lift.height *= scale;
    if ( s.facing ) {
      s.facing.point = P(s.facing.point);
      s.facing.smoothing *= scale;
    }
  }
  if ( !stepIds ) {
    a.facing.point = P(a.facing.point);
    a.facing.smoothing *= scale;
    a.symmetry.point = P(a.symmetry.point);
  }
  return a;
}

/** Convert an animation to grid units (templates are stored scale-free so they fit any scene). */
export function toTemplate(anim, gridSize, extra={}) {
  const a = transformAnimation(anim, {scale: 1 / gridSize, about: {x: 0, y: 0}});
  // Heights are already in squares; undo the scaling applied to them
  for ( const s of a.steps ) s.lift.height = anim.steps.find(x => x.id === s.id)?.lift.height ?? s.lift.height;
  if ( a.motion.speedUnit === "px" ) {
    a.motion.speed /= gridSize;
    a.motion.speedUnit = "grid";
  }
  if ( (a.motion.anchor === "token") && (a.motion.anchorToken !== "target") ) a.motion.anchorToken = "target";
  return {...a, tokens: [], rev: 0, owner: null, unit: "grid", ...extra};
}

/** Convert a grid-unit template into scene pixels. */
export function fromTemplate(tpl, gridSize) {
  if ( tpl.unit !== "grid" ) return normalizeAnimation(tpl);
  const a = normalizeAnimation(tpl);
  const scaled = transformAnimation(a, {scale: gridSize, about: {x: 0, y: 0}});
  for ( const s of scaled.steps ) s.lift.height = a.steps.find(x => x.id === s.id)?.lift.height ?? s.lift.height;
  return scaled;
}

/* -------------------------------------------- */
/*  What a player may save                      */
/* -------------------------------------------- */

const within = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** A player's shape, kept within reach of the scene (a far-off or enormous shape would take ages to trace). */
function limitShape(shape, reach, grid) {
  const sh = foundry.utils.deepClone(shape);
  const at = v => within(v, -reach, reach);
  const size = v => within(v, 0, reach);
  switch ( sh.type ) {
    case "path":
      for ( const n of sh.nodes ) {
        n.x = at(n.x);
        n.y = at(n.y);
        for ( const h of [n.hin, n.hout] ) if ( h ) Object.assign(h, {x: at(h.x), y: at(h.y)});
      }
      break;
    case "ellipse": Object.assign(sh, {cx: at(sh.cx), cy: at(sh.cy), rx: size(sh.rx), ry: size(sh.ry)}); break;
    case "rect": Object.assign(sh, {cx: at(sh.cx), cy: at(sh.cy), w: size(sh.w), h: size(sh.h)}); break;
    case "polygon": Object.assign(sh, {cx: at(sh.cx), cy: at(sh.cy), radius: size(sh.radius)}); break;
    case "spiral": Object.assign(sh, {cx: at(sh.cx), cy: at(sh.cy), r0: size(sh.r0), r1: size(sh.r1)}); break;
    case "wave":
      Object.assign(sh, {x0: at(sh.x0), y0: at(sh.y0), x1: at(sh.x1), y1: at(sh.y1), amplitude: at(sh.amplitude),
        wavelength: within(sh.wavelength, grid / 2, reach)});
      break;
    case "figure8": Object.assign(sh, {cx: at(sh.cx), cy: at(sh.cy), w: size(sh.w), h: size(sh.h)}); break;
    case "point": Object.assign(sh, {x: at(sh.x), y: at(sh.y)}); break;
    case "homing": sh.stop = within(sh.stop, 0, 100); break;
  }
  return normalizeShape(sh);
}

/**
 * Hold an animation a player saves to what players may save (PLAYER_LIMITS), as theirs. Too many steps or points are
 * refused (an error with a message for the player); symmetry copies are cut down, shapes kept within reach of the
 * scene, only tokens the player owns can be added, and who else may play it stays as the GM set it.
 * Runs on the GM (the check that counts) and on the player's own client (so what it shows at once is what is saved).
 * @param {object} anim                A normalised animation (changed in place and returned)
 * @param {object} options
 * @param {object|null} options.prior  The version saved before (null: a new animation)
 * @param {Scene} options.scene
 * @param {User} options.user          The player
 * @returns {object}
 */
export function limitForPlayer(anim, {prior=null, scene, user}={}) {
  const L = PLAYER_LIMITS;
  const fail = (key, data) => {
    throw new Error(game.i18n.format(key, data));
  };
  if ( anim.steps.length > L.steps ) fail("KAA.Error.TooManySteps", {max: L.steps});
  let total = 0;
  for ( const s of anim.steps ) {
    const n = s.shape.type === "path" ? s.shape.nodes.length : 0;
    if ( n > L.nodes ) fail("KAA.Error.TooManyNodes", {max: L.nodes});
    total += n;
  }
  if ( total > L.totalNodes ) fail("KAA.Error.TooManyNodes", {max: L.totalNodes});
  const d = scene?.dimensions ?? {};
  const grid = d.size || 100;
  const reach = 2 * Math.max(d.width || 0, d.height || 0, 50 * grid);
  const point = p => (p ? {x: within(p.x, -reach, reach), y: within(p.y, -reach, reach)} : p);
  const facing = f => {
    if ( !f ) return f;
    f.point = point(f.point);
    f.target.tokens = f.target.tokens.slice(0, 100);
    return f;
  };
  for ( const s of anim.steps ) {
    s.shape = limitShape(s.shape, reach, grid);
    s.label = s.label.slice(0, 120);
    s.laps = Math.min(s.laps, 1000);
    s.facing = facing(s.facing);
  }
  anim.facing = facing(anim.facing);
  anim.symmetry.point = point(anim.symmetry.point);
  anim.symmetry.count = Math.min(anim.symmetry.count, L.symmetry);
  anim.folder = anim.folder.slice(0, 120);
  anim.owner = user?.id ?? null;
  // Who else may play it is the GM's choice
  anim.access = normalizeAccess(prior?.access);
  const had = new Set(prior?.tokens ?? []);
  anim.tokens = anim.tokens.filter(id => had.has(id) || !!scene?.tokens?.get(id)?.testUserPermission?.(user, "OWNER"))
    .slice(0, L.tokens);
  return anim;
}

/* -------------------------------------------- */
/*  Template files                              */
/* -------------------------------------------- */

/** The most templates one file may add. */
const IMPORT_MAX = 500;

/** The templates in a file's content: a templates file, an exported animation, a template, or a list of them. */
function templatesIn(data) {
  if ( Array.isArray(data) ) return data;
  if ( !data || (typeof data !== "object") ) return [];
  if ( data.module === MODULE_ID ) {
    if ( Array.isArray(data.templates) ) return data.templates;
    return data.animation ? [data.animation] : [];
  }
  return Array.isArray(data.steps) ? [data] : [];
}

/** A template read from a file, checked and cleaned (null: not a template). Scene animations become scale-free. */
function templateFrom(raw, gridSize) {
  if ( !raw || (typeof raw !== "object") || !Array.isArray(raw.steps) || !raw.steps.length || (raw.steps.length > 200) ) return null;
  if ( raw.steps.some(s => !s || (typeof s !== "object") || !s.shape || (typeof s.shape !== "object")) ) return null;
  try {
    const base = normalizeAnimation({...raw, tokens: [], owner: null, templateId: null, rev: 0});
    const grid = raw.unit === "grid";
    const tpl = grid ? {...base, unit: "grid"} : toTemplate(base, gridSize);
    let anchorOrigin = null;
    if ( tpl.motion.anchor === "token" ) {
      const o = raw.anchorOrigin;
      if ( grid && o && Number.isFinite(Number(o.x)) && Number.isFinite(Number(o.y)) ) anchorOrigin = {x: Number(o.x), y: Number(o.y)};
      else if ( !grid ) {
        const c = animationCenter(base);
        anchorOrigin = c ? {x: c.x / gridSize, y: c.y / gridSize} : null;
      }
    }
    return {
      ...tpl,
      id: newId(),
      templateId: null,
      category: Object.hasOwn(TEMPLATE_CATEGORIES, raw.category) ? raw.category : "mine",
      description: String(raw.description ?? "").slice(0, 2000),
      anchorOrigin
    };
  } catch(err) {
    return null;
  }
}

/** How many of the saved templates are a user's. */
function ownedTemplates(lib, userId) {
  return Object.values(lib).filter(t => t?.owner === userId).length;
}

/**
 * A template a player imports, held to what players may save (null: too many steps or points). Templates are in grid
 * squares: their shapes are kept within 100 squares.
 */
function limitTemplate(tpl, user) {
  const squares = {dimensions: {size: 1, width: 0, height: 0}, tokens: new Map()};
  try {
    const held = limitForPlayer(tpl, {scene: squares, user});
    const o = held.anchorOrigin;
    if ( o ) held.anchorOrigin = {x: within(o.x, -100, 100), y: within(o.y, -100, 100)};
    return held;
  } catch(err) {
    return null;
  }
}

/** A name not taken yet: "Name", else "Name (2)", "Name (3)"… */
export function uniqueName(name, taken) {
  if ( !taken.has(name) ) return name;
  let n = 2;
  while ( taken.has(`${name} (${n})`) ) n++;
  return `${name} (${n})`;
}

/* -------------------------------------------- */
/*  Store                                       */
/* -------------------------------------------- */

const UNDO_LIMIT = 60;

/** Animations whose edit history is kept (the most recently changed ones: casts and patrols make and delete many). */
const UNDO_ANIMATIONS = 50;

/**
 * Scene-scoped animation storage. Animations live in scene flags so every client sees edits instantly,
 * and running animations update live when their paths are edited.
 *
 * Undo: every animation keeps its own history of edits (the panel's Undo button). With the hub active, the edits
 * made in the animator are also steps of the family's history (Ctrl+Z, the History window). Both undo the same
 * edits: a family step only puts its edit back while the animation is still at the version that edit made, so
 * nothing is undone twice.
 */
export class Store {
  /** @type {Map<string, object[]>} animation id -> stack of previous versions */
  static #undo = new Map();

  /** When each previous version was recorded. */
  static #undoTimes = new WeakMap();

  /**
   * Versions brought back by an undo or a restored delete ("sceneId.animId" → {key, as}): the version `key` holds
   * the version first saved as `as`, so the family step of the edit before it can still undo that edit.
   */
  static #restored = new Map();

  /** Locally-pending versions (written but not yet echoed back by the server). */
  static #pending = new Map();

  static scene(scene) {
    if ( scene instanceof foundry.abstract.Document ) return scene;
    if ( typeof scene === "string" ) return game.scenes.get(scene);
    return canvas?.scene ?? null;
  }

  /** Raw map of animations on a scene. */
  static raw(scene) {
    scene = this.scene(scene);
    return scene?.flags?.[MODULE_ID]?.[FLAG_ANIMS] ?? {};
  }

  /**
   * Normalised animations keyed by their raw flag object. Foundry rebuilds a module's flag objects whenever one of
   * its flags changes (another module's flags leave ours alone), so identity is a free and exact cache key.
   * Normalised results are shared: never mutate them, clone first.
   * @type {WeakMap<object, object>}
   */
  static #normalized = new WeakMap();

  /** Drop cached normalisations (only needed if raw flag data were mutated in place, which the module never does). */
  static invalidate() {
    this.#normalized = new WeakMap();
  }

  static #norm(data, id) {
    let a = this.#normalized.get(data);
    if ( !a ) {
      a = normalizeAnimation({...data, id});
      this.#normalized.set(data, a);
    }
    return a;
  }

  /** All animations of a scene, normalised and sorted. */
  static all(scene) {
    scene = this.scene(scene);
    if ( !scene ) return [];
    const out = [];
    for ( const [id, data] of Object.entries(this.raw(scene)) ) {
      if ( !data || (typeof data !== "object") ) continue;
      out.push(this.#withPending(scene, this.#norm(data, id)));
    }
    out.sort((a, b) => (a.sort - b.sort) || a.name.localeCompare(b.name));
    return out;
  }

  static get(id, scene) {
    scene = this.scene(scene);
    const data = this.raw(scene)[id];
    if ( !data || (typeof data !== "object") ) return null;
    return this.#withPending(scene, this.#norm(data, id));
  }

  static #withPending(scene, anim) {
    const p = this.#pending.get(`${scene.id}.${anim.id}`);
    return p && (p.rev > anim.rev) ? p : anim;
  }

  /** May this user write the scene's flags themselves (GMs)? Players' saves go to the GM through the hub. */
  static #direct(scene) {
    return !!scene?.canUserModify(game.user, "update");
  }

  /**
   * May this user add and change animations on a scene? GMs may; so may players the GM allows to draw (with the hub),
   * who change only their own.
   */
  static canEdit(scene) {
    scene = this.scene(scene);
    return this.#direct(scene) || (!!scene && mayEdit());
  }

  /** May a user see and change this animation in the animator? GMs, everything; players, the ones they made. */
  static canEditAnim(anim, user=game.user) {
    if ( !anim || !user ) return false;
    return !!user.isGM || (!!anim.owner && (anim.owner === user.id));
  }

  /** The animations of a scene this user may change (GMs: all of them). */
  static editable(scene) {
    return this.all(scene).filter(a => this.canEditAnim(a));
  }

  /**
   * The scene update that writes animations, with other modules' flags written in the same update.
   * @param {object} anims                 {[id]: replacement or deletion}
   * @param {object} [sceneFlags]          {[otherModuleId]: {...}} (the animator's own flags can't be given here)
   */
  static #update(anims, sceneFlags) {
    const flags = {};
    for ( const [k, v] of Object.entries(sceneFlags ?? {}) ) if ( k !== MODULE_ID ) flags[k] = v;
    flags[MODULE_ID] = {[FLAG_ANIMS]: anims};
    return {flags};
  }

  /** The version an animation is at (a version brought back by an undo counts as the one it brought back). */
  static #version(scene, anim) {
    const key = versionKey(anim);
    const r = this.#restored.get(`${scene.id}.${anim.id}`);
    return r && (r.key === key) ? r.as : key;
  }

  /**
   * Persist an animation (full replace).
   * @param {object} anim
   * @param {object} [options]
   * @param {Scene} [options.scene]
   * @param {boolean} [options.undo=true]     Record the previous version for undo
   * @param {boolean} [options.history]       Also a step of the family's history (with the hub; defaults to `undo`).
   *                                          Edits other modules make through the API record their own steps.
   * @param {object} [options.sceneFlags]     Other modules' flags to write in the same scene update
   */
  static async save(anim, {scene, undo=true, history=undo, sceneFlags}={}) {
    scene = this.scene(scene);
    if ( !scene ) return null;
    const direct = this.#direct(scene);
    const prior = this.get(anim.id, scene);
    // A player saves only their own animations, through the GM (other modules' flags can't ride along)
    if ( !direct && (!mayEdit() || (prior && !this.canEditAnim(prior)) || sceneFlags) ) {
      ui.notifications.warn("KAA.Warn.NoPermission", {localize: true});
      return null;
    }
    let next = normalizeAnimation({...anim, rev: Math.max(anim.rev ?? 0, prior?.rev ?? 0) + 1});
    // Deleted tokens never linger in an animation (an undo of an older version could otherwise bring them back)
    next.tokens = next.tokens.filter(id => scene.tokens.has(id));
    if ( !prior && !next.owner ) next.owner = game.user.id;
    if ( !direct ) {
      try {
        next = limitForPlayer(next, {prior, scene, user: game.user});
      } catch(err) {
        ui.notifications.warn(err.message);
        return null;
      }
    }
    const snapshot = undo && prior ? this.#pushUndo(prior) : null;
    const before = prior ? this.#version(scene, prior) : null;
    const key = `${scene.id}.${next.id}`;
    const sent = next;
    this.#pending.set(key, sent);
    try {
      // (Flags only: nothing like the Scenes sidebar needs drawing again)
      if ( direct ) await scene.update(this.#update({[next.id]: REPLACE(next)}, sceneFlags), {render: false});
      // A player's: the GM checks it, saves it and answers with what was saved
      else next = normalizeAnimation(await hubRelay().call(RELAY_SAVE, {sceneId: scene.id, anim: sent}));
    } catch(err) {
      if ( direct ) throw err;
      this.#dropUndo(sent.id, snapshot);
      console.warn(`${MODULE_ID} | The GM did not save "${sent.name}"`, err);
      ui.notifications.error(game.i18n.format("KAA.Error.NotSaved", {name: sent.name, error: err.message}));
      return null;
    } finally {
      if ( this.#pending.get(key) === sent ) this.#pending.delete(key);
    }
    if ( snapshot && history ) this.#recordEdit(scene, snapshot, before, next);
    return next;
  }

  /** Take back a recorded previous version (the save it was for didn't happen). */
  static #dropUndo(id, snapshot) {
    const stack = snapshot ? this.#undo.get(id) : null;
    const i = stack ? stack.lastIndexOf(snapshot) : -1;
    if ( i >= 0 ) stack.splice(i, 1);
  }

  /** Check a player's request on the GM: the asking player may draw animations, and the scene exists. */
  static #sceneFor(payload, user) {
    const perms = hubPermissions();
    if ( !game.user.isGM || !user || !perms ) throw new Error(game.i18n.localize("KAA.Error.BadRequest"));
    perms.permissions.assert(user, PERM_EDIT);
    const scene = game.scenes.get(payload?.sceneId);
    if ( !scene ) throw new Error(game.i18n.localize("KAA.Error.NoScene"));
    // (Players only reach the scene they are viewing, as for the family's other requests)
    if ( !user.isGM && (user.viewedScene !== scene.id) ) throw new Error(game.i18n.localize("KAA.Error.NoScene"));
    return scene;
  }

  /**
   * Save a player's own animation (relay handler, on the active GM). The player must be allowed to draw animations and
   * own it (or it is new); what they sent is cleaned and held to PLAYER_LIMITS, as theirs.
   * @param {{sceneId: string, anim: object}} payload
   * @param {User} user   Who asked (Foundry vouches for it)
   * @returns {Promise<object>}   What was saved
   */
  static async saveFor(payload, user) {
    const scene = this.#sceneFor(payload, user);
    const data = payload?.anim;
    const bad = () => new Error(game.i18n.localize("KAA.Error.BadRequest"));
    if ( !data || (typeof data !== "object") || Array.isArray(data) || !/^[A-Za-z0-9]{1,64}$/.test(String(data.id ?? "")) ) throw bad();
    if ( JSON.stringify(data).length > PLAYER_LIMITS.bytes ) throw new Error(game.i18n.localize("KAA.Error.TooBig"));
    if ( !Array.isArray(data.steps) ) throw bad();
    if ( data.steps.length > PLAYER_LIMITS.steps ) {
      throw new Error(game.i18n.format("KAA.Error.TooManySteps", {max: PLAYER_LIMITS.steps}));
    }
    if ( data.steps.some(s => !s || (typeof s !== "object") || !s.shape || (typeof s.shape !== "object")) ) throw bad();
    const prior = this.get(data.id, scene);
    if ( prior && (prior.owner !== user.id) ) throw new Error(game.i18n.localize("KAA.Error.NotYours"));
    let next;
    try {
      next = normalizeAnimation({...data, rev: Math.max(num(data.rev, 0), (prior?.rev ?? 0) + 1)});
    } catch(err) {
      throw bad();
    }
    next.tokens = next.tokens.filter(id => scene.tokens.has(id));
    next = limitForPlayer(next, {prior, scene, user});
    await scene.update(this.#update({[next.id]: REPLACE(next)}), {render: false});
    return next;
  }

  /**
   * Delete a player's own animation (relay handler, on the active GM).
   * @param {{sceneId: string, id: string}} payload
   * @param {User} user
   * @returns {Promise<boolean>}   Whether there was one to delete
   */
  static async deleteFor(payload, user) {
    const scene = this.#sceneFor(payload, user);
    const prior = this.get(String(payload?.id ?? ""), scene);
    if ( !prior ) return false;
    if ( prior.owner !== user.id ) throw new Error(game.i18n.localize("KAA.Error.NotYours"));
    await scene.update(this.#update({[prior.id]: DEL()}), {render: false});
    return true;
  }

  /** An edit as a step of the family's history: it puts back the version before, unless the animation moved on. */
  static #recordEdit(scene, snapshot, before, next) {
    const family = hubHistory();
    if ( !family ) return;
    const id = next.id;
    family.push(game.i18n.format("KAA.History.Edit", {name: next.name}), async () => {
      const current = this.get(id, scene);
      // Undone already (with the panel's Undo), deleted or edited since (by anyone): nothing to put back (the next
      // step is undone)
      if ( !current || (this.#version(scene, current) !== versionKey(next)) ) return false;
      const stack = this.#undo.get(id);
      const i = stack ? stack.lastIndexOf(snapshot) : -1;
      if ( i >= 0 ) stack.splice(i, 1);
      const saved = await this.save({...foundry.utils.deepClone(snapshot), rev: current.rev}, {scene, undo: false});
      if ( saved ) this.#restored.set(`${scene.id}.${id}`, {key: versionKey(saved), as: before});
    }, {sceneId: scene.id, module: MODULE_ID});
  }

  /** Apply a mutation to a stored animation and save it (options as for save()). */
  static async mutate(id, fn, {scene, undo=true, history=undo, sceneFlags}={}) {
    const anim = this.get(id, scene);
    if ( !anim ) return null;
    const copy = foundry.utils.deepClone(anim);
    const result = fn(copy);
    return this.save(result ?? copy, {scene, undo, history, sceneFlags});
  }

  /**
   * Create an animation.
   * @param {object} [data]
   * @param {object} [options]
   * @param {Scene} [options.scene]
   * @param {object} [options.sceneFlags]     Other modules' flags to write in the same scene update
   */
  static async create(data={}, {scene, sceneFlags}={}) {
    scene = this.scene(scene);
    const all = this.all(scene);
    const anim = defaultAnimation({sort: (all.at(-1)?.sort ?? 0) + 10, ...data, owner: game.user.id});
    if ( !data.name ) anim.name = `Animation ${all.length + 1}`;
    return this.save(anim, {scene, undo: false, sceneFlags});
  }

  static async duplicate(id, {scene}={}) {
    const src = this.get(id, scene);
    if ( !src ) return null;
    const copy = foundry.utils.deepClone(src);
    copy.id = newId();
    copy.name = `${src.name} (copy)`;
    copy.rev = 0;
    copy.tokens = [];
    copy.owner = game.user.id;
    copy.sort = src.sort + 1;
    for ( const s of copy.steps ) s.id = newId();
    return this.save(copy, {scene, undo: false});
  }

  /** Remove a deleted token from every animation of a scene. */
  static async forgetToken(scene, tokenId) {
    for ( const anim of this.all(scene) ) {
      if ( !anim.tokens.includes(tokenId) ) continue;
      await this.save({...anim, tokens: anim.tokens.filter(t => t !== tokenId)}, {scene, undo: false});
    }
  }

  /**
   * Delete an animation; its edit history goes with it. A delete the user makes in the animator (`history`) is a
   * step of the family's history that brings it back (with the hub); deletes made by code record nothing.
   * @param {string} id
   * @param {object} [options]
   * @param {Scene} [options.scene]
   * @param {boolean} [options.history=false]
   * @param {object} [options.sceneFlags]     Other modules' flags to write in the same scene update
   */
  static async delete(id, {scene, history=false, sceneFlags}={}) {
    scene = this.scene(scene);
    if ( !scene ) return;
    const direct = this.#direct(scene);
    const prior = this.get(id, scene);
    // A player deletes only their own animations, through the GM
    if ( !direct ) {
      if ( !mayEdit() || !prior ) return;
      if ( !this.canEditAnim(prior) || sceneFlags ) {
        ui.notifications.warn("KAA.Warn.NoPermission", {localize: true});
        return;
      }
    }
    const stack = this.#undo.get(id) ?? null;
    // The version it was at: brought back, it is that version again (so the steps of earlier edits still undo them)
    const as = prior ? this.#version(scene, prior) : null;
    const restored = this.#restored.get(`${scene.id}.${id}`);
    this.#undo.delete(id);
    this.#restored.delete(`${scene.id}.${id}`);
    if ( direct ) await scene.update(this.#update({[id]: DEL()}, sceneFlags), {render: false});
    else {
      try {
        await hubRelay().call(RELAY_DELETE, {sceneId: scene.id, id});
      } catch(err) {
        // Nothing was deleted: its history stays
        if ( stack ) this.#undo.set(id, stack);
        if ( restored ) this.#restored.set(`${scene.id}.${id}`, restored);
        ui.notifications.error(game.i18n.format("KAA.Error.NotDeleted", {name: prior.name, error: err.message}));
        return;
      }
    }
    const family = history && prior ? hubHistory() : null;
    if ( !family ) return;
    const saved = foundry.utils.deepClone(prior);
    family.push(game.i18n.format("KAA.History.Delete", {name: prior.name}), async () => {
      if ( this.get(id, scene) ) return false;
      const back = await this.save(saved, {scene, undo: false});
      if ( back ) this.#restored.set(`${scene.id}.${id}`, {key: versionKey(back), as});
      if ( stack?.length && !this.#undo.has(id) ) this.#undo.set(id, stack);
    }, {sceneId: scene.id, module: MODULE_ID});
  }

  /** Record a previous version of an animation (returns the copy kept). */
  static #pushUndo(anim) {
    const stack = this.#undo.get(anim.id) ?? [];
    const snapshot = foundry.utils.deepClone(anim);
    stack.push(snapshot);
    this.#undoTimes.set(snapshot, Date.now());
    if ( stack.length > UNDO_LIMIT ) stack.shift();
    // Most recent last (a Map keeps insertion order): drop the histories of animations not touched for longest
    this.#undo.delete(anim.id);
    this.#undo.set(anim.id, stack);
    while ( this.#undo.size > UNDO_ANIMATIONS ) this.#undo.delete(this.#undo.keys().next().value);
    return snapshot;
  }

  static canUndo(id) {
    return !!this.#undo.get(id)?.length;
  }

  /** When the latest edit an animation can undo was made (0: there is none). */
  static undoTime(id) {
    const last = this.#undo.get(id)?.at(-1);
    return last ? (this.#undoTimes.get(last) ?? 0) : 0;
  }

  /** How many animations keep an edit history (for tests and diagnostics). */
  static get undoSize() {
    return this.#undo.size;
  }

  /** Restore the previous version of an animation. */
  static async undo(id, {scene}={}) {
    const stack = this.#undo.get(id);
    const prev = stack?.pop();
    if ( !prev ) return null;
    scene = this.scene(scene);
    const current = this.get(id, scene);
    const before = scene ? this.#version(scene, prev) : versionKey(prev);
    const saved = await this.save({...prev, rev: current?.rev ?? prev.rev}, {scene, undo: false});
    // (Not saved, a player's GM said no: it can still be undone)
    if ( !saved ) {
      stack.push(prev);
      return null;
    }
    // The family step of the edit before this one can still undo that edit
    if ( saved && scene ) this.#restored.set(`${scene.id}.${id}`, {key: versionKey(saved), as: before});
    return saved;
  }

  /* -------------------------------------------- */
  /*  Library (world-level templates)             */
  /* -------------------------------------------- */

  /**
   * User templates: raw entries keep their metadata (unit, category, description) and who saved them (`owner`; older
   * templates have none: only the GM changes them).
   */
  static library() {
    const lib = game.settings.get(MODULE_ID, "library") ?? {};
    return Object.values(lib).map(t => ({...normalizeAnimation(t), unit: t.unit, category: t.category ?? "mine",
      description: t.description ?? ""})).sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * May a user add templates (save one, import a file)? GMs; with the hub, players allowed to draw animations (the
   * GM's client saves them, as templates are a world setting). Without the hub, only GMs.
   * @param {User} [user]
   */
  static canAddTemplates(user=game.user) {
    return !!user && (!!user.isGM || mayEdit(user));
  }

  /**
   * May a user change (update, delete) a saved template? GMs, any; players who may add templates, their own.
   * Built-in templates, nobody.
   * @param {object} tpl
   * @param {User} [user]
   */
  static canEditTemplate(tpl, user=game.user) {
    if ( !tpl || tpl.builtin || !user ) return false;
    if ( user.isGM ) return true;
    return !!tpl.owner && (tpl.owner === user.id) && mayEdit(user);
  }

  /** Tell a user who may not add templates why (the hub's permission, or only the GM). */
  static #refuseTemplates() {
    ui.notifications.warn(hubPermissions() ? "KAA.Warn.NoEditPermission" : "KAA.Warn.TemplatesGMOnly", {localize: true});
    return null;
  }

  /** Ask the GM to do a player's template request (null if it didn't happen: the player is told why). */
  static async #askGM(request, payload, errorKey, data={}) {
    try {
      return await hubRelay().call(request, payload);
    } catch(err) {
      console.warn(`${MODULE_ID} | The GM did not do "${request}"`, err);
      ui.notifications.error(loc(errorKey, {...data, error: err.message}));
      return null;
    }
  }

  /** An animation as a template, in grid units. */
  static #makeTemplate(anim, meta, scene, owner, id=newId()) {
    const gridSize = scene?.dimensions?.size ?? 100;
    const name = String(meta.name || anim.name || "").trim().slice(0, 120) || anim.name;
    const tpl = toTemplate(normalizeAnimation(foundry.utils.deepClone(anim)), gridSize, {
      name,
      category: Object.hasOwn(TEMPLATE_CATEGORIES, meta.category) ? meta.category : "mine",
      description: String(meta.description ?? "").slice(0, 2000),
      anchorOrigin: anchorOriginOf(anim, scene, gridSize),
      owner: owner ?? null
    });
    tpl.id = id;
    tpl.templateId = null;
    return tpl;
  }

  /**
   * Save an animation as a reusable template (stored in grid units), as the user's. A player's goes through the GM
   * (with the hub, when they may draw animations): it must be their own animation, on the scene they are viewing.
   * @param {object} anim
   * @param {object} [meta]   {name, category, description}
   * @returns {Promise<object|null>}   The template
   */
  static async saveToLibrary(anim, meta={}, {scene}={}) {
    scene = this.scene(scene);
    if ( !game.user.isGM ) {
      if ( !this.canAddTemplates() ) return this.#refuseTemplates();
      const {name, category, description} = meta;
      return this.#askGM(RELAY_TPL_SAVE, {sceneId: scene?.id, animId: anim.id, meta: {name, category, description}},
        "KAA.Error.NotSaved", {name: name || anim.name});
    }
    const lib = foundry.utils.deepClone(game.settings.get(MODULE_ID, "library") ?? {});
    const tpl = this.#makeTemplate(anim, meta, scene, game.user.id);
    lib[tpl.id] = tpl;
    await game.settings.set(MODULE_ID, "library", lib);
    return tpl;
  }

  /**
   * Overwrite a saved template with the current state of an animation (keeps its name, category, description and
   * owner). A player may update their own templates (through the GM).
   * @returns {Promise<object|null>}   The template
   */
  static async updateTemplate(id, anim, {scene}={}) {
    scene = this.scene(scene);
    if ( !game.user.isGM ) {
      const old = this.library().find(t => t.id === id);
      if ( !old ) return null;
      if ( !this.canEditTemplate(old) ) {
        ui.notifications.warn("KAA.Warn.NotYourTemplate", {localize: true});
        return null;
      }
      return this.#askGM(RELAY_TPL_UPDATE, {sceneId: scene?.id, animId: anim.id, id}, "KAA.Error.NotSaved", {name: old.name});
    }
    const lib = foundry.utils.deepClone(game.settings.get(MODULE_ID, "library") ?? {});
    const old = lib[id];
    if ( !old ) return null;
    lib[id] = this.#makeTemplate(anim, {name: old.name, category: old.category, description: old.description}, scene,
      old.owner, id);
    await game.settings.set(MODULE_ID, "library", lib);
    return lib[id];
  }

  /**
   * Delete a saved template. A player may delete their own (through the GM).
   * @returns {Promise<boolean>}   Whether it was deleted
   */
  static async deleteFromLibrary(id) {
    if ( !game.user.isGM ) {
      const old = this.library().find(t => t.id === id);
      if ( !old ) return false;
      if ( !this.canEditTemplate(old) ) {
        ui.notifications.warn("KAA.Warn.NotYourTemplate", {localize: true});
        return false;
      }
      return !!(await this.#askGM(RELAY_TPL_DELETE, {id}, "KAA.Error.NotDeleted", {name: old.name}));
    }
    const lib = foundry.utils.deepClone(game.settings.get(MODULE_ID, "library") ?? {});
    if ( !lib[id] ) return false;
    delete lib[id];
    await game.settings.set(MODULE_ID, "library", lib);
    return true;
  }

  /**
   * The saved templates as the content of a templates file (all of them, or the given ones).
   * @param {string[]} [ids]
   */
  static exportTemplates(ids) {
    const lib = game.settings.get(MODULE_ID, "library") ?? {};
    const templates = Object.values(lib).filter(t => t && (typeof t === "object") && (!ids?.length || ids.includes(t.id)))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    return {module: MODULE_ID, type: "templates", version: game.modules.get(MODULE_ID)?.version ?? "",
      templates: foundry.utils.deepClone(templates)};
  }

  /**
   * Add the templates of a file (a templates file, or an animation exported from the panel) to the saved templates,
   * as the user's. Each is checked and cleaned; one whose name is taken gets " (2)". A player's go through the GM
   * (with the hub, when they may draw animations), held to what players may save.
   * @param {object|object[]} data      The file's parsed content
   * @param {object} [options]
   * @param {Scene} [options.scene]     Scene animations in the file are made scale-free at this scene's grid size
   * @returns {Promise<{added: number, renamed: number, skipped: number}|null>}
   */
  static async importTemplates(data, {scene}={}) {
    scene = this.scene(scene);
    const list = templatesIn(data);
    if ( !game.user.isGM ) {
      if ( !this.canAddTemplates() ) return this.#refuseTemplates();
      if ( JSON.stringify(list).length > PLAYER_LIMITS.fileBytes ) {
        ui.notifications.warn("KAA.Warn.TemplateFileTooBig", {localize: true});
        return null;
      }
      return this.#askGM(RELAY_TPL_IMPORT, {sceneId: scene?.id, templates: list}, "KAA.Error.NotImported");
    }
    return this.#importInto(list, {gridSize: scene?.dimensions?.size ?? 100, owner: game.user.id});
  }

  /**
   * Add templates to the library, as someone's.
   * @param {object[]} list
   * @param {object} options
   * @param {number} options.gridSize    For scene animations in the list
   * @param {string} options.owner
   * @param {User} [options.player]      A player's: held to PLAYER_LIMITS (their count of templates, each one's size)
   */
  static async #importInto(list, {gridSize, owner, player}) {
    const lib = foundry.utils.deepClone(game.settings.get(MODULE_ID, "library") ?? {});
    const taken = new Set([...BUILTIN_TEMPLATES, ...Object.values(lib)].map(t => t?.name));
    let room = player ? PLAYER_LIMITS.templates - ownedTemplates(lib, player.id) : Infinity;
    const result = {added: 0, renamed: 0, skipped: Math.max(0, list.length - IMPORT_MAX)};
    for ( const raw of list.slice(0, IMPORT_MAX) ) {
      let tpl = (room > 0) && !(player && (JSON.stringify(raw ?? null).length > PLAYER_LIMITS.bytes)) ? templateFrom(raw, gridSize) : null;
      if ( tpl && player ) tpl = limitTemplate(tpl, player);
      if ( !tpl ) {
        result.skipped++;
        continue;
      }
      const name = uniqueName(tpl.name, taken);
      if ( name !== tpl.name ) result.renamed++;
      tpl.name = name;
      tpl.owner = owner;
      taken.add(name);
      lib[tpl.id] = tpl;
      result.added++;
      room--;
    }
    if ( result.added ) await game.settings.set(MODULE_ID, "library", lib);
    return result;
  }

  /** Check a player's template request on the GM: the asking player may draw animations (kaa.edit). */
  static #assertTemplatePlayer(user) {
    const perms = hubPermissions();
    if ( !game.user.isGM || !user || !perms ) throw new Error(loc("KAA.Error.BadRequest"));
    perms.permissions.assert(user, PERM_EDIT);
  }

  /** A player's own animation on the scene they are viewing, to make a template of (relay handlers, on the GM). */
  static #playerAnimation(payload, user) {
    const scene = this.#sceneFor(payload, user);
    const anim = this.get(String(payload?.animId ?? ""), scene);
    if ( !anim ) throw new Error(loc("KAA.Error.BadRequest"));
    if ( !user.isGM && (anim.owner !== user.id) ) throw new Error(loc("KAA.Error.NotYours"));
    // Held to what players may save (as it was when they saved it, unless the GM has changed it since)
    if ( JSON.stringify(anim).length > PLAYER_LIMITS.bytes ) throw new Error(loc("KAA.Error.TooBig"));
    return {scene, anim: limitForPlayer(foundry.utils.deepClone(anim), {prior: anim, scene, user})};
  }

  /** The template meta a player sent, cleaned. */
  static #metaFrom(meta) {
    meta = (meta && (typeof meta === "object")) ? meta : {};
    return {name: String(meta.name ?? ""), category: String(meta.category ?? ""), description: String(meta.description ?? "")};
  }

  /**
   * Save a player's own animation as their template (relay handler, on the active GM). They must be allowed to draw
   * animations, the animation must be theirs, and they may have at most PLAYER_LIMITS.templates templates.
   * @param {{sceneId: string, animId: string, meta: object}} payload
   * @param {User} user
   * @returns {Promise<object>}   The template
   */
  static async saveTemplateFor(payload, user) {
    this.#assertTemplatePlayer(user);
    const {scene, anim} = this.#playerAnimation(payload, user);
    const lib = foundry.utils.deepClone(game.settings.get(MODULE_ID, "library") ?? {});
    if ( ownedTemplates(lib, user.id) >= PLAYER_LIMITS.templates ) {
      throw new Error(loc("KAA.Error.TooManyTemplates", {max: PLAYER_LIMITS.templates}));
    }
    const tpl = this.#makeTemplate(anim, this.#metaFrom(payload.meta), scene, user.id);
    lib[tpl.id] = tpl;
    await game.settings.set(MODULE_ID, "library", lib);
    return tpl;
  }

  /**
   * Update a player's own template from their own animation (relay handler, on the active GM).
   * @param {{sceneId: string, animId: string, id: string}} payload
   * @param {User} user
   * @returns {Promise<object>}   The template
   */
  static async updateTemplateFor(payload, user) {
    this.#assertTemplatePlayer(user);
    const lib = foundry.utils.deepClone(game.settings.get(MODULE_ID, "library") ?? {});
    const id = String(payload?.id ?? "");
    const old = Object.hasOwn(lib, id) ? lib[id] : null;
    if ( !old ) throw new Error(loc("KAA.Error.BadRequest"));
    if ( old.owner !== user.id ) throw new Error(loc("KAA.Error.NotYourTemplate"));
    const {scene, anim} = this.#playerAnimation(payload, user);
    lib[id] = this.#makeTemplate(anim, {name: old.name, category: old.category, description: old.description}, scene,
      user.id, id);
    await game.settings.set(MODULE_ID, "library", lib);
    return lib[id];
  }

  /**
   * Delete a player's own template (relay handler, on the active GM).
   * @param {{id: string}} payload
   * @param {User} user
   * @returns {Promise<boolean>}   Whether there was one to delete
   */
  static async deleteTemplateFor(payload, user) {
    this.#assertTemplatePlayer(user);
    const lib = foundry.utils.deepClone(game.settings.get(MODULE_ID, "library") ?? {});
    const id = String(payload?.id ?? "");
    if ( !Object.hasOwn(lib, id) ) return false;
    if ( lib[id]?.owner !== user.id ) throw new Error(loc("KAA.Error.NotYourTemplate"));
    delete lib[id];
    await game.settings.set(MODULE_ID, "library", lib);
    return true;
  }

  /**
   * Import templates from a player's file as theirs (relay handler, on the active GM): each is checked, cleaned and
   * held to what players may save; at most PLAYER_LIMITS.templates are theirs in all (the rest are skipped).
   * @param {{sceneId: string, templates: object[]}} payload
   * @param {User} user
   * @returns {Promise<{added: number, renamed: number, skipped: number}>}
   */
  static async importTemplatesFor(payload, user) {
    this.#assertTemplatePlayer(user);
    const list = payload?.templates;
    if ( !Array.isArray(list) ) throw new Error(loc("KAA.Error.BadRequest"));
    if ( JSON.stringify(list).length > PLAYER_LIMITS.fileBytes ) throw new Error(loc("KAA.Error.TooBig"));
    const gridSize = game.scenes.get(payload.sceneId)?.dimensions?.size ?? 100;
    return this.#importInto(list, {gridSize, owner: user.id, player: user});
  }

  /**
   * Insert a library template (or imported data) into a scene.
   * @param {object} data
   * @param {object} [options]
   * @param {{x:number,y:number}} [options.at]   Re-centre the paths on this point
   */
  static async insert(data, {scene, at, tokens=[], link=false}={}) {
    scene = this.scene(scene);
    const scaled = data.unit === "grid" ? fromTemplate(data, scene?.dimensions?.size ?? 100) : data;
    let anim = normalizeAnimation({...foundry.utils.deepClone(scaled), tokens, rev: 0, owner: game.user.id,
      templateId: link ? data.id : null});
    anim.id = newId();
    for ( const s of anim.steps ) s.id = newId();
    if ( at ) {
      // Relative animations are anchored at their start; ones that follow a token are placed around it (`at` is
      // then the token's centre); absolute ones are centred on the point
      const relative = anim.motion.anchor === "relative";
      const first = firstGeometricStep(anim);
      let ref = (relative && first ? stepEndpoints(first).start : null) ?? animationCenter(anim);
      if ( (anim.motion.anchor === "token") && data.anchorOrigin ) {
        const k = data.unit === "grid" ? (scene?.dimensions?.size ?? 100) : 1;
        ref = {x: data.anchorOrigin.x * k, y: data.anchorOrigin.y * k};
      }
      if ( ref ) anim = translateAnimation(anim, at.x - ref.x, at.y - ref.y);
    }
    const all = this.all(scene);
    anim.sort = (all.at(-1)?.sort ?? 0) + 10;
    return this.save(anim, {scene, undo: false});
  }
}

/** Where the followed token stands relative to an animation's drawing, in grid units (templates only). */
function anchorOriginOf(anim, scene, gridSize) {
  if ( anim.motion?.anchor !== "token" ) return null;
  const doc = anim.motion.anchorToken !== "target" ? scene?.tokens.get(anim.motion.anchorToken) : null;
  let p = null;
  if ( doc ) {
    const w = (doc.width ?? 1) * gridSize;
    const h = (doc.height ?? 1) * gridSize;
    p = {x: doc._source.x + (w / 2), y: doc._source.y + (h / 2)};
  }
  p ??= animationCenter(anim);
  return p ? {x: p.x / gridSize, y: p.y / gridSize} : null;
}

/**
 * The centre symmetry copies turn around, in scene space, for a token starting at `origin`.
 * @param {object} anim
 * @param {{x:number,y:number}} origin        The token's start centre
 * @param {{x:number,y:number}} [offset]      Relative-anchor translation of the timeline
 */
export function symmetryCenterFor(anim, origin, offset={x: 0, y: 0}) {
  const s = anim.symmetry;
  if ( s.center === "path" ) {
    const c = animationCenter(anim);
    if ( c ) return {x: c.x + offset.x, y: c.y + offset.y};
  }
  if ( (s.center === "point") && s.point ) {
    const rel = anim.motion.anchor === "relative";
    return {x: s.point.x + (rel ? offset.x : 0), y: s.point.y + (rel ? offset.y : 0)};
  }
  return {x: origin.x, y: origin.y};
}

/** Rough centre of all shapes of an animation. */
export function animationCenter(anim) {
  const pts = [];
  for ( const s of anim.steps ) {
    const sh = s.shape;
    if ( sh.type === "homing" ) continue;
    if ( sh.type === "path" ) pts.push(...sh.nodes);
    else if ( sh.type === "point" ) pts.push({x: sh.x, y: sh.y});
    else if ( sh.type === "wave" ) pts.push({x: sh.x0, y: sh.y0}, {x: sh.x1, y: sh.y1});
    else pts.push({x: sh.cx, y: sh.cy});
  }
  if ( !pts.length ) return null;
  return {x: pts.reduce((t, p) => t + p.x, 0) / pts.length, y: pts.reduce((t, p) => t + p.y, 0) / pts.length};
}
