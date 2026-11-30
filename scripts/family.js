// The family hub (Kostis's Flying Paths), when it is active: its tool guides, its undo history and the token
// selection it remembers. The animator works fine without it, so every use goes through these checks.

import {HUB_ID, MODULE_ID, PERM_EDIT, PERM_PLAY} from "./const.js";

/** The hub's API, or null when the hub is not active. */
export function hub() {
  const m = game.modules?.get(HUB_ID);
  return m?.active ? (m.api ?? null) : null;
}

/** The family's undo history (null without the hub). */
export function hubHistory() {
  const h = hub()?.history;
  return typeof h?.push === "function" ? h : null;
}

/** The hub's tool guide, for tools in the animator's own controls (hub 1.4.0 and later; null otherwise). */
export function hubGuide() {
  const g = hub()?.guide;
  return (typeof g?.show === "function") && (typeof g.toolclip === "function") ? g : null;
}

/**
 * The tokens selected on the map. Foundry releases the selection when the animator's controls (or the hub's) are
 * opened, so with the hub this is the selection it remembers; without it, the live selection.
 * @returns {Token[]}
 */
export function selectedTokens() {
  const remembered = hub()?.selection?.tokens;
  if ( typeof remembered === "function" ) return remembered();
  return [...(canvas?.tokens?.controlled ?? [])];
}

/** The hub's relay (null without the hub): runs a request on the active GM, who checks who asked. */
export function hubRelay() {
  const r = hub()?.relay;
  return (typeof r?.call === "function") && (typeof r.register === "function") ? r : null;
}

/** The hub's permissions (hub 1.4.0 and later; null otherwise). */
export function hubPermissions() {
  const h = hub();
  const p = h?.permissions;
  return (typeof p?.register === "function") && (typeof h.can === "function") && (typeof p.assert === "function") ? h : null;
}

/**
 * Tell the hub what players can be allowed to do. Playing defaults to the world setting "Players can play animations"
 * (so a world keeps working as it did); drawing defaults to only the GM.
 * @param {object} kfp   The hub's API
 */
export function registerPermissions(kfp) {
  const register = kfp?.permissions?.register;
  if ( typeof register !== "function" ) return;
  register({id: PERM_PLAY, module: MODULE_ID, label: "KAA.Permissions.Play.Label", hint: "KAA.Permissions.Play.Hint",
    default: () => (playersCanPlaySetting() ? "PLAYER" : "GAMEMASTER")});
  register({id: PERM_EDIT, module: MODULE_ID, label: "KAA.Permissions.Edit.Label", hint: "KAA.Permissions.Edit.Hint",
    default: "GAMEMASTER"});
}

function playersCanPlaySetting() {
  try {
    return !!game.settings.get(MODULE_ID, "playersCanPlay");
  } catch(err) {
    return false;
  }
}

/**
 * May a user play animations on their tokens? With the hub: its permission (the GM sets it on its Permissions page);
 * without: the world setting. (Each animation's own "Who can play it" applies on top.)
 * @param {User} [user]
 */
export function mayPlay(user=game.user) {
  if ( !user ) return false;
  if ( user.isGM ) return true;
  const h = hubPermissions();
  return h ? !!h.can(user, PERM_PLAY) : playersCanPlaySetting();
}

/**
 * May a user open the animator and draw their own animations? GMs always; players only with the hub, when the GM
 * allows it (their saves go to the GM through the hub's relay). Without the hub, only GMs.
 * @param {User} [user]
 */
export function mayEdit(user=game.user) {
  if ( !user ) return false;
  if ( user.isGM ) return true;
  const h = hubPermissions();
  return !!(h && hubRelay() && h.can(user, PERM_EDIT));
}

/** The hub's guide (KFP.manual: register a chapter, open it at a section), or null (no hub, or one without it). */
export function hubManual() {
  const m = hub()?.manual;
  return (typeof m?.register === "function") && (typeof m.open === "function") ? m : null;
}

/**
 * Add the animator's chapter to the hub's guide, when the hub has one.
 * @param {object} kfp       The hub's API
 * @param {object} chapter   {module, title, icon, order, sections}
 * @returns {boolean}        Whether it was added
 */
export function registerManual(kfp, chapter) {
  const register = kfp?.manual?.register;
  if ( typeof register !== "function" ) return false;
  try {
    register(chapter);
    return true;
  } catch(err) {
    console.warn("kostis-actual-animator | The guide chapter was not added", err);
    return false;
  }
}
