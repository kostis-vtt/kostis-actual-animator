// The family hub (Kostis's Flying Paths), when it is active: its tool guides, its undo history and the token
// selection it remembers. The animator works fine without it, so every use goes through these checks.

import {HUB_ID} from "./const.js";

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
