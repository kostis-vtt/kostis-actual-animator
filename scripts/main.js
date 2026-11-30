// Kostis's Actual Animator — entry point.

import {FLAG_PLAYBACK, LAYER_NAME, MODULE_ID, OPT_KEY, RELAY_COPIES, RELAY_DELETE, RELAY_SAVE, RELAY_TPL_DELETE, RELAY_TPL_IMPORT,
  RELAY_TPL_SAVE, RELAY_TPL_UPDATE, loc} from "./const.js";
import {KaaLayer} from "./layer.js";
import {Runner} from "./runner.js";
import {FLAG_COPY, Playback, poseAt, resolveTokens, tokenPivot} from "./playback.js";
import {Store, defaultStep, normalizeAnimation} from "./model.js";
import {Editor} from "./editor.js";
import {AnimatorPanel} from "./panel.js";
import {onRenderTokenHUD} from "./hud.js";
import {buildShape, shapeToPath} from "./shapes.js";
import {compileTimeline} from "./timeline.js";
import {TemplateGallery, openTemplateInEditor, placeTemplate} from "./gallery.js";
import {BUILTIN_TEMPLATES} from "./templates.js";
import {animationTrack, trackOffset} from "./track.js";
import {hub, mayEdit, registerManual, registerPermissions, selectedTokens} from "./family.js";
import {onHotbarDrop} from "./hotbar.js";
import {CHAPTER, markChapterAdded, openGuide} from "./manual.js";

const TPL = `modules/${MODULE_ID}/templates`;

/* -------------------------------------------- */
/*  Public API                                  */
/* -------------------------------------------- */

/**
 * Macro / module API, available as `game.modules.get("kostis-actual-animator").api` and `globalThis.KAA`.
 * @example
 * // Play "Patrol" on the selected tokens at double speed
 * KAA.play("Patrol", canvas.tokens.controlled, {rate: 2});
 * // Stop and send everyone back to where they started
 * KAA.stopAll({mode: "origin"});
 */
const API = {
  /** Play an animation (id or name) on tokens (defaults to its assigned tokens). */
  play: (anim, tokens, options) => Playback.play(anim, tokens, options),
  pause: (tokens, options) => Playback.pause(tokens, options),
  resume: (tokens, options) => Playback.resume(tokens, options),
  togglePause: (tokens, options) => Playback.togglePause(tokens, options),
  /** Stop tokens. mode: "here" (default) | "origin" | "end". */
  stop: (tokens, options) => Playback.stop(tokens, options),
  stopAll: options => Playback.stopAll(options),
  pauseAll: options => Playback.pauseAll(options),
  /** Change the live speed multiplier of playing tokens. */
  setRate: (tokens, rate, options) => Playback.setRate(tokens, rate, options),
  /** Jump playing tokens to a time (ms) of their animation. */
  seek: (tokens, ms, options) => Playback.seek(tokens, ms, options),
  isPlaying: token => !!resolveTokens(token)[0]?.getFlag(MODULE_ID, FLAG_PLAYBACK),
  status: token => Playback.status(resolveTokens(token)[0]),
  /** Tokens currently playing (optionally on one scene / for one animation id). */
  playing: (scene, animId) => Playback.playing(scene, animId),
  /**
   * The tokens selected on the map (with the hub, the selection it remembers while its or the animator's controls are
   * open). The hotbar macros play on these.
   * @returns {Token[]}
   */
  selectedTokens: () => selectedTokens(),
  animations: scene => Store.all(scene),
  getAnimation: (idOrName, scene) => Store.get(idOrName, scene) ?? Store.all(scene).find(a => a.name === idOrName) ?? null,
  /**
   * Create an animation from plain data (steps with shapes in scene pixels, motion, facing, tokens…).
   * Options: `scene`, and `sceneFlags` (your module's scene flags, written in the same update).
   * @example KAA.createAnimation({name: "Lap", steps: [{shape: {type: "ellipse", cx: 1000, cy: 800, rx: 300}}]})
   */
  createAnimation: (data, options={}) => Store.create({...data, steps: (data.steps ?? []).map(({shape, ...rest}) => defaultStep(shape, rest))}, options),
  /**
   * Change an animation: `changes` is merged into it, or a function receives an editable copy. Options: `scene`,
   * `undo` (false: the panel's Undo can't take it back), `sceneFlags`. Changes made here are not steps of the
   * family's history (record your own).
   */
  updateAnimation: (id, changes, options={}) => Store.mutate(id, a => {
    if ( typeof changes === "function" ) return changes(a);
    foundry.utils.mergeObject(a, changes);
  }, {...options, history: false}),
  /**
   * Where a playing token is now ({x, y, rotation}: its top-left corner), worked out from its playback the way every
   * client draws it. For a token on a scene this client isn't showing, whose document stays where its walk began.
   * @param {TokenDocument} doc
   * @param {object} [pb]      Its playback (its flag, by default)
   * @param {object} [anim]    The animation (the one it plays, by default)
   * @returns {{x: number, y: number, rotation: number}|null}
   */
  poseAt: (doc, pb, anim) => {
    pb ??= doc?.getFlag?.(MODULE_ID, FLAG_PLAYBACK);
    anim ??= pb ? Store.get(pb.anim, doc.parent) : null;
    return pb && anim ? poseAt(doc, pb, anim) : null;
  },
  /**
   * The drawn path of an animation, step by step, as polylines in travel order (reversed steps and loop start
   * points included). For drawing effects along a path.
   * @returns {{points: Float64Array, closed: boolean, length: number, stepId: string}[]}
   */
  track: (anim, {scene, spacing}={}) => {
    const a = typeof anim === "object" ? anim : API.getAnimation(anim, scene);
    return a ? animationTrack(a, {spacing}) : [];
  },
  /**
   * How far a token running an animation is from the drawn path: a relative animation is moved to begin where the
   * token began. Add it to a track's points to follow that token. {x: 0, y: 0} for absolute animations.
   */
  trackOffset: (anim, token, {scene}={}) => {
    const doc = token?.document ?? token;
    const a = typeof anim === "object" ? anim : API.getAnimation(anim, scene ?? doc?.parent);
    if ( !a || !doc?.getFlag ) return {x: 0, y: 0};
    return trackOffset(a, doc.getFlag(MODULE_ID, FLAG_PLAYBACK), tokenPivot(doc));
  },
  /**
   * Start drawing on an animation with one of the animator's tools. Editing ends when the user leaves the animator's
   * controls (the guide's Done button, another control, another scene): `onDone` is called then, and the hook
   * `kostis-actual-animator.editDone` fires with {animId, tool}, so the caller can open its own window again.
   * @param {string|object} anim
   * @param {string} [tool="pen"]   pen, freehand, ellipse, rect, polygon, spiral, wave, figure8, point or edit
   * @param {object} [options]
   * @param {boolean} [options.panel=true]      Open the animator panel (false: only the map tools)
   * @param {Function} [options.onDone]         Called with {animId, tool} when editing ends
   * @example KAA.draw(animId, "edit", {panel: false, onDone: () => myWindow.render({force: true})})
   */
  draw: (anim, tool="pen", {panel=true, onDone}={}) => {
    const id = typeof anim === "object" ? anim.id : anim;
    const name = tool.startsWith("kaa") ? tool : `kaa${tool[0].toUpperCase()}${tool.slice(1)}`;
    if ( panel ) AnimatorPanel.open({animId: id, tab: "path"});
    else {
      // Its first shape selected, so its points can be dragged straight away
      const a = Store.get(id);
      Editor.select(id, name === "kaaEdit" ? (a?.steps.find(s => s.shape.type !== "homing")?.id ?? null) : null);
    }
    if ( !canvas.ready ) return;
    ui.controls.activate({control: LAYER_NAME, tool: name});
    Editor.startSession({animId: id, tool: name.slice(3).toLowerCase(), onDone});
  },
  /** Delete an animation (its tokens stop where they are). Options: `scene`, `sceneFlags`. Nothing to undo. */
  deleteAnimation: async (id, options={}) => {
    // Stop tokens where they are first, so nothing snaps back to its start
    await Playback.stop(Playback.playing(options.scene ?? canvas.scene, id), {scene: options.scene});
    return Store.delete(id, {...options, history: false});
  },
  /** Assign tokens to an animation (adds by default). */
  assign: async (anim, tokens, {replace=false, scene}={}) => {
    const a = typeof anim === "object" ? anim : API.getAnimation(anim, scene);
    if ( !a ) return null;
    const ids = resolveTokens(tokens, scene).map(d => d.id);
    return Store.mutate(a.id, x => {
      x.tokens = replace ? ids : Array.from(new Set([...x.tokens, ...ids]));
    }, {scene, history: false});
  },
  openPanel: options => AnimatorPanel.open(options),
  /**
   * Open the guide at a section of the animator's chapter (the family's guide with the hub, else the animator's own).
   * @example KAA.openGuide("templates")
   * @example KAA.openGuide("start", {search: "homing"})
   */
  openGuide: (section, options) => openGuide(section, options),
  /** Open the template gallery (optionally applying to specific token ids). */
  openTemplates: options => TemplateGallery.open(options),
  /** Built-in and saved templates. */
  templates: () => [...BUILTIN_TEMPLATES, ...Store.library()],
  /**
   * Add a template (name, id or the template object itself) to the scene, assign tokens and play it.
   * `targets` (token ids, tokens or documents) replaces the current user's targets for homing and following.
   * @example KAA.applyTemplate("Drop & bounce", canvas.tokens.controlled)
   * @example KAA.applyTemplate("Homing hammer", [hammer], {targets: [goblin.id]})
   */
  applyTemplate: async (nameOrId, tokens, {play=true, scene, targets, rate}={}) => {
    const all = [...BUILTIN_TEMPLATES, ...Store.library()];
    const tpl = (typeof nameOrId === "object") && nameOrId?.steps ? nameOrId
      : all.find(t => (t.id === nameOrId) || (t.name === nameOrId));
    if ( !tpl ) {
      ui.notifications.warn(loc("KAA.Warn.TemplateNotFound", {name: nameOrId}));
      return null;
    }
    const docs = resolveTokens(tokens ?? selectedTokens(), scene);
    const anim = await placeTemplate(tpl, docs, {scene, targets, requireTargets: play && !!docs.length});
    if ( anim && play && docs.length ) await Playback.play(anim, docs, {scene, targets, rate});
    return anim;
  },
  /**
   * Put a template on the scene and open it in the editor (at the given tokens, else the middle of the view). Your own
   * templates stay linked, so the panel's "Update template" saves the changes back into them; a built-in one becomes
   * a copy to keep with "Save as template".
   * @example KAA.editTemplate("Orbit & strike", {tokens: canvas.tokens.controlled})
   */
  editTemplate: async (nameOrId, {tokens=[], scene}={}) => {
    const all = [...BUILTIN_TEMPLATES, ...Store.library()];
    const tpl = (typeof nameOrId === "object") && nameOrId?.steps ? nameOrId : all.find(t => (t.id === nameOrId) || (t.name === nameOrId));
    if ( !tpl ) {
      ui.notifications.warn(loc("KAA.Warn.TemplateNotFound", {name: nameOrId}));
      return null;
    }
    return openTemplateInEditor(tpl, resolveTokens(tokens, scene), {link: Store.canEditTemplate(tpl)});
  },
  /**
   * Make every point of an animation's drawn path a sharp corner (smooth 0) or a round curve (1, or anything between).
   * Shapes (circles, rectangles, stars…) become editable paths first. One undo step in the animator.
   * @example KAA.setSmooth("Seal", 0)    // a room's corners
   */
  setSmooth: (anim, smooth, {scene}={}) => {
    const a = typeof anim === "object" ? anim : API.getAnimation(anim, scene);
    if ( !a ) return null;
    const s = Math.min(1, Math.max(0, Number(smooth) || 0));
    return Store.mutate(a.id, x => {
      for ( const st of x.steps ) {
        if ( ["homing", "point"].includes(st.shape?.type) ) continue;
        if ( st.shape.type !== "path" ) {
          st.shape = shapeToPath(st.shape);
          st.startOffset = 0;
        }
        for ( const n of st.shape.nodes ) Object.assign(n, {smooth: s, mode: "auto", hin: null, hout: null, bend: 0});
      }
    }, {scene, history: false});
  },
  /** Low-level building blocks for advanced macros. */
  internals: {Store, Playback, Runner, Editor, buildShape, compileTimeline, defaultStep, normalizeAnimation}
};

/* -------------------------------------------- */
/*  Kostis's Flying Paths                       */
/* -------------------------------------------- */

// Join the family launcher when the hub module is enabled (the animator works fine on its own too)
Hooks.once("kostisFlyingPaths.register", kfp => {
  kfp.registerSubmodule({
    id: MODULE_ID,
    open: () => API.openPanel(),
    // The panel is for the GM, and for players the GM allows to draw their own animations (Permissions)
    canOpen: () => mayEdit(),
    actions: [
      {get label() { return loc("KAA.Launcher.Templates"); }, icon: "fa-solid fa-shapes", visible: () => mayEdit(), run: () => API.openTemplates()},
      {get label() { return loc("KAA.Launcher.DrawPath"); }, icon: "fa-solid fa-pen-nib", visible: () => mayEdit(),
        run: () => ui.controls.activate({control: LAYER_NAME, tool: "kaaPen"})}
    ]
  });
  // What players can be allowed to do: play animations, draw their own (the GM decides on the hub's Permissions page)
  registerPermissions(kfp);
  // The animator's chapter of the family's guide (hubs older than the guide have none: the animator's own opens then)
  if ( registerManual(kfp, CHAPTER) ) markChapterAdded();
  // A trusted player's symmetry copies are made by the GM (players may not be allowed to create tokens)
  kfp.relay?.register?.(RELAY_COPIES, (payload, user) => Playback.copiesFor(payload, user));
  // Players may not write scene flags: the GM saves and deletes their own animations for them, after checking them
  kfp.relay?.register?.(RELAY_SAVE, (payload, user) => Store.saveFor(payload, user));
  kfp.relay?.register?.(RELAY_DELETE, (payload, user) => Store.deleteFor(payload, user));
  // Templates are a world setting: the GM saves, updates, imports and deletes a player's own templates for them
  kfp.relay?.register?.(RELAY_TPL_SAVE, (payload, user) => Store.saveTemplateFor(payload, user));
  kfp.relay?.register?.(RELAY_TPL_UPDATE, (payload, user) => Store.updateTemplateFor(payload, user));
  kfp.relay?.register?.(RELAY_TPL_IMPORT, (payload, user) => Store.importTemplatesFor(payload, user));
  kfp.relay?.register?.(RELAY_TPL_DELETE, (payload, user) => Store.deleteTemplateFor(payload, user));
});

// The GM changed what players may do: a player who may no longer draw puts the animator away
Hooks.on("kostisFlyingPaths.permissions", () => {
  if ( !mayEdit() ) {
    AnimatorPanel.instance?.close();
    TemplateGallery.instance?.render();
    if ( canvas?.ready && canvas[LAYER_NAME]?.active ) ui.controls?.activate?.({control: "tokens", tool: "select"});
  } else {
    AnimatorPanel.instance?.requestRender();
    TemplateGallery.instance?.render();
  }
  const hud = canvas?.tokens?.hud;
  if ( hud?.rendered ) hud.render();
});

/* -------------------------------------------- */
/*  Init                                        */
/* -------------------------------------------- */

Hooks.once("init", () => {
  registerSettings();
  registerKeybindings();

  CONFIG.Canvas.layers[LAYER_NAME] = {layerClass: KaaLayer, group: "interface"};

  foundry.applications.handlebars.loadTemplates({"kaa-facing": `${TPL}/facing.hbs`});
  foundry.applications.handlebars.loadTemplates([`${TPL}/bar.hbs`, `${TPL}/sidebar.hbs`, `${TPL}/editor.hbs`, `${TPL}/transport.hbs`,
    `${TPL}/gallery.hbs`, `${TPL}/manual.hbs`]);

  const module = game.modules.get(MODULE_ID);
  module.api = API;
  globalThis.KAA = API;
});

Hooks.once("setup", () => {
  Editor.load();
  patchTokenUpdate();
});

Hooks.once("ready", () => {
  Playback.initialize();
  for ( const uuid of Playback.registry ) {
    const doc = fromUuidSync(uuid);
    const gid = doc?.getFlag(MODULE_ID, FLAG_PLAYBACK)?.gid;
    if ( gid ) groupMemory.set(uuid, gid);
  }
});

/** Last known playback group of each playing token, so its copies can follow it when it stops. */
const groupMemory = new Map();

function registerSettings() {
  game.settings.register(MODULE_ID, "interruptOnMove", {
    name: "KAA.Settings.InterruptOnMove.Name",
    hint: "KAA.Settings.InterruptOnMove.Hint",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, "playersCanPlay", {
    name: "KAA.Settings.PlayersCanPlay.Name",
    hint: "KAA.Settings.PlayersCanPlay.Hint",
    scope: "world", config: true, type: Boolean, default: false
  });
  game.settings.register(MODULE_ID, "startLead", {
    name: "KAA.Settings.StartLead.Name",
    hint: "KAA.Settings.StartLead.Hint",
    scope: "world", config: true, type: Number, default: 150,
    range: {min: 0, max: 1000, step: 10}
  });
  game.settings.register(MODULE_ID, "showRunning", {
    name: "KAA.Settings.ShowRunning.Name",
    hint: "KAA.Settings.ShowRunning.Hint",
    scope: "client", config: true, type: Boolean, default: false,
    onChange: () => canvas[LAYER_NAME]?.scheduleRefresh()
  });
  // (Saved templates: a player's are written by the GM, so every client redraws the gallery when they change)
  game.settings.register(MODULE_ID, "library", {scope: "world", config: false, type: Object, default: {},
    onChange: () => {
      if ( TemplateGallery.instance?.rendered ) TemplateGallery.instance.render();
      if ( AnimatorPanel.instance?.rendered ) AnimatorPanel.instance.render();
    }});
  game.settings.register(MODULE_ID, "editor", {scope: "client", config: false, type: Object, default: {}});
}

function registerKeybindings() {
  game.keybindings.register(MODULE_ID, "openPanel", {
    name: "KAA.Keys.OpenPanel",
    editable: [],
    restricted: true,
    onDown: () => {
      AnimatorPanel.open();
      return true;
    }
  });
  game.keybindings.register(MODULE_ID, "openTemplates", {
    name: "KAA.Keys.OpenTemplates",
    editable: [],
    restricted: true,
    onDown: () => {
      TemplateGallery.open();
      return true;
    }
  });
  game.keybindings.register(MODULE_ID, "finishPath", {
    name: "KAA.Keys.FinishPath",
    editable: [{key: "Enter"}],
    // (Players the GM allows to draw use it too; it does nothing unless the animator's tools are in use)
    restricted: false,
    onDown: () => !!canvas[LAYER_NAME]?.active && canvas[LAYER_NAME].finishDraft()
  });
  game.keybindings.register(MODULE_ID, "pauseAll", {
    name: "KAA.Keys.PauseAll",
    editable: [],
    restricted: true,
    onDown: () => {
      const docs = Playback.playing(canvas.scene);
      const running = docs.filter(d => !d.getFlag(MODULE_ID, FLAG_PLAYBACK)?.paused);
      if ( running.length ) Playback.pause(running);
      else Playback.resume(docs);
      return true;
    }
  });
  game.keybindings.register(MODULE_ID, "stopAll", {
    name: "KAA.Keys.StopAll",
    editable: [],
    restricted: true,
    onDown: () => {
      Playback.stopAll({scene: canvas.scene});
      return true;
    }
  });
}

/**
 * Let the Runner hand a token back to Foundry's animation system right before an update is processed,
 * so the next core animation starts from the pose the token visibly has. Also draws the height effect by raising
 * only the token's image, so vision, light and region tests stay at the token's true (ground) position.
 */
function patchTokenUpdate() {
  // Our own token operations (starting, pausing, committing, spawning and removing copies) are bookkeeping, not
  // user edits: keep them out of the token layer's Ctrl+Z history, or undo would replay them and resurrect copies.
  // They carry the hub's kfpNoHistory option, which the hub's own guard honours. Without a hub that guards (none, or
  // one too old to have the guard), guard them here.
  if ( !hub()?.NO_HISTORY ) guardTokenHistory();

  const afterRefreshPosition = function() {
    const rise = Runner.riseOf(this);
    if ( rise && this.mesh ) this.mesh.position.y -= rise;
  };
  if ( globalThis.libWrapper && game.modules.get("lib-wrapper")?.active ) {
    libWrapper.register(MODULE_ID, "foundry.canvas.placeables.Token.prototype._refreshPosition", function(wrapped, ...args) {
      const result = wrapped(...args);
      afterRefreshPosition.call(this);
      return result;
    }, "WRAPPER");
  } else {
    const proto = foundry.canvas.placeables.Token.prototype;
    const original = proto._refreshPosition;
    proto._refreshPosition = function(...args) {
      const result = original.apply(this, args);
      afterRefreshPosition.call(this);
      return result;
    };
  }

  const before = function(changed) {
    try {
      Runner.beforeTokenUpdate(this, changed);
    } catch(err) {
      console.error(`${MODULE_ID} | beforeTokenUpdate`, err);
    }
  };
  if ( globalThis.libWrapper && game.modules.get("lib-wrapper")?.active ) {
    libWrapper.register(MODULE_ID, "foundry.canvas.placeables.Token.prototype._onUpdate", function(wrapped, changed, ...args) {
      before.call(this, changed);
      return wrapped(changed, ...args);
    }, "WRAPPER");
    return;
  }
  const proto = foundry.canvas.placeables.Token.prototype;
  const original = proto._onUpdate;
  proto._onUpdate = function(changed, ...args) {
    before.call(this, changed);
    return original.call(this, changed, ...args);
  };
}

/** Keep the animator's own token operations out of the token layer's Ctrl+Z history (through libWrapper if active). */
function guardTokenHistory() {
  if ( globalThis.libWrapper && game.modules.get("lib-wrapper")?.active ) {
    libWrapper.register(MODULE_ID, "foundry.canvas.layers.TokenLayer.prototype.storeHistory", function(wrapped, type, data, options) {
      if ( options?.[OPT_KEY] ) return;
      return wrapped(type, data, options);
    }, "MIXED");
    return;
  }
  const TokenLayer = CONFIG.Canvas.layers.tokens?.layerClass ?? foundry.canvas.layers.TokenLayer;
  const originalStore = TokenLayer.prototype.storeHistory;
  TokenLayer.prototype.storeHistory = function(type, data, options) {
    if ( options?.[OPT_KEY] ) return;
    return originalStore.call(this, type, data, options);
  };
}

/* -------------------------------------------- */
/*  Canvas lifecycle                            */
/* -------------------------------------------- */

let lastScale = null;

Hooks.on("canvasReady", () => {
  Runner.activate();
  Runner.syncAll();
  Editor.validate();
  lastScale = canvas.stage.scale.x;
  canvas[LAYER_NAME]?.refresh();
  AnimatorPanel.instance?.requestRender();
});

Hooks.on("canvasTearDown", () => {
  Runner.deactivate();
  // Leaving the scene ends a pick (the panel comes back) and an edit started with KAA.draw
  if ( Editor.picking ) Editor.setPicking(null);
  Editor.endSession();
});

Hooks.on("canvasPan", (_canvas, view) => {
  if ( view?.scale === lastScale ) return;
  lastScale = view?.scale;
  canvas[LAYER_NAME]?.scheduleRefresh();
});

/* -------------------------------------------- */
/*  Document hooks                              */
/* -------------------------------------------- */

const touchesModuleFlags = changed => foundry.utils.hasProperty(changed, `flags.${MODULE_ID}`);

Hooks.on("updateToken", (doc, changed, options) => {
  if ( !touchesModuleFlags(changed) ) return;
  Playback.track(doc);
  Runner.sync(doc);
  const pb = doc.getFlag(MODULE_ID, FLAG_PLAYBACK);
  if ( pb?.gid ) groupMemory.set(doc.uuid, pb.gid);
  else if ( groupMemory.has(doc.uuid) ) {
    // Whoever stopped a source (GM, player, a manual move), its symmetry copies stop with it; the GM tidies up
    const gid = groupMemory.get(doc.uuid);
    groupMemory.delete(doc.uuid);
    if ( game.users.activeGM?.isSelf && !doc.getFlag(MODULE_ID, FLAG_COPY) ) Playback.cleanupGroup(doc.parent, gid);
  }
  if ( doc.parent === canvas.scene ) {
    AnimatorPanel.instance?.requestRender(["sidebar", "editor", "transport"]);
    canvas[LAYER_NAME]?.scheduleRefresh();
    const hud = canvas.tokens?.hud;
    if ( hud?.rendered && (hud.object?.document === doc) ) hud.render();
  }
});

Hooks.on("createToken", doc => {
  Playback.track(doc);
  Runner.sync(doc);
});

Hooks.on("deleteToken", (doc, options) => {
  Playback.untrack(doc);
  Runner.release(doc.id);
  if ( !options?.[OPT_KEY] && game.users.activeGM?.isSelf ) {
    const copy = doc.getFlag(MODULE_ID, FLAG_COPY);
    if ( copy ) Playback.markRemoved(doc.parent, copy).catch(err => console.error(err));
    else Store.forgetToken(doc.parent, doc.id).catch(err => console.error(err));
  }
  const gid = groupMemory.get(doc.uuid);
  groupMemory.delete(doc.uuid);
  if ( gid && !options?.[OPT_KEY] && game.users.activeGM?.isSelf && !doc.getFlag(MODULE_ID, FLAG_COPY) ) {
    Playback.cleanupGroup(doc.parent, gid);
  }
  if ( doc.parent === canvas.scene ) AnimatorPanel.instance?.requestRender();
});

Hooks.on("updateScene", (scene, changed) => {
  if ( !touchesModuleFlags(changed) ) return;
  // (No need to drop cached animations: Foundry gives every animation a new flag object when ours change)
  // Symmetry settings apply live to tokens that are already playing
  if ( game.users.activeGM?.isSelf ) Playback.reconcileSymmetry(scene);
  if ( scene !== canvas.scene ) return;
  Editor.validate();
  Editor.emit("data");
  canvas[LAYER_NAME]?.scheduleRefresh();
  AnimatorPanel.instance?.requestRender();
});

Hooks.on("controlToken", () => {
  AnimatorPanel.instance?.requestRender(["editor", "transport"]);
});

// The family's history changed (hub): the tool guide's Undo button follows it
Hooks.on("kostisFlyingPaths.history", () => {
  if ( canvas?.ready && canvas[LAYER_NAME]?.active ) canvas[LAYER_NAME].scheduleRefresh();
});

Hooks.on("renderTokenHUD", onRenderTokenHUD);

// An animation or a template dropped on the macro hotbar becomes a macro that plays it
Hooks.on("hotbarDrop", onHotbarDrop);

/**
 * A manual move of a playing token ends its animation (configurable). Foundry measures moves from the stored
 * position, which stays at the playback's start while a token animates, so the move is cancelled, the token is
 * stopped where it visibly is, and the move is issued again from there (arrow keys move relative to that spot).
 */
Hooks.on("preMoveToken", (doc, move, options) => {
  if ( options[OPT_KEY] || options[`${OPT_KEY}.reissue`] ) return;
  if ( !doc.getFlag(MODULE_ID, FLAG_PLAYBACK) ) return;
  if ( !game.settings.get(MODULE_ID, "interruptOnMove") ) return;
  const waypoints = [...(move.passed?.waypoints ?? []), ...(move.pending?.waypoints ?? [])].filter(w => !w.intermediate);
  const last = waypoints.at(-1);
  if ( !last ) return;
  const keyboard = move.method === "keyboard";
  const delta = {x: last.x - move.origin.x, y: last.y - move.origin.y};
  const isCopy = !!doc.getFlag(MODULE_ID, FLAG_COPY);
  (async () => {
    // A dragged symmetry copy is detached from its group and becomes an ordinary token
    await Playback.stop([doc], {mode: "here", detach: isCopy});
    if ( !doc.parent?.tokens.has(doc.id) ) return;
    let target;
    if ( keyboard ) {
      const p = {x: doc._source.x + delta.x, y: doc._source.y + delta.y, elevation: doc._source.elevation};
      const snapped = canvas.grid?.isGridless ? p : doc.getSnappedPosition(p);
      target = [{x: Math.round(snapped.x), y: Math.round(snapped.y)}];
    } else target = waypoints.map(w => ({x: w.x, y: w.y, elevation: w.elevation, action: w.action}));
    await doc.move(target, {autoRotate: move.autoRotate, showRuler: move.showRuler, [`${OPT_KEY}.reissue`]: true});
  })().catch(err => console.error(`${MODULE_ID} | Could not hand the move back`, err));
  return false;
});
