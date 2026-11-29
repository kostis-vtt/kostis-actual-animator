// Hotbar macros: drag an animation (a row of the panel's list) or a template (a card of the gallery) onto the macro
// hotbar, and it becomes a script macro that plays it on the selected tokens.

import {MODULE_ID, MODULE_TITLE} from "./const.js";

/** What is dragged (the `type` of the drag data). */
export const DRAG_ANIMATION = "KAA.Animation";
export const DRAG_TEMPLATE = "KAA.Template";

/** Drag data of an animation (a panel list row). */
export function animationDragData(anim, scene) {
  return {type: DRAG_ANIMATION, module: MODULE_ID, animId: anim.id, name: anim.name, sceneId: scene?.id ?? null};
}

/** Drag data of a template (a gallery card). */
export function templateDragData(tpl) {
  return {type: DRAG_TEMPLATE, module: MODULE_ID, templateId: tpl.id, name: tpl.name};
}

/**
 * Start dragging: what is dropped is read back by Foundry's hotbar (TextEditor.getDragEventData reads "text/plain").
 * @param {DragEvent} event
 * @param {object} data
 */
export function setDragData(event, data) {
  if ( !event?.dataTransfer ) return;
  event.dataTransfer.setData("text/plain", JSON.stringify(data));
  event.dataTransfer.effectAllowed = "copy";
}

/**
 * The macro a drop makes: its name, image and script. The script looks the animation up by id, then by name (a macro
 * made on one scene also plays an animation of the same name on another).
 * @param {object} data   Drag data
 * @returns {{name: string, img: string, command: string}|null}
 */
export function macroFor(data) {
  const q = v => JSON.stringify(String(v ?? ""));
  if ( (data?.type === DRAG_ANIMATION) && data.animId ) {
    return {
      name: game.i18n.format("KAA.Macro.Play", {name: data.name ?? ""}),
      img: "icons/svg/direction.svg",
      command: [
        `// ${MODULE_TITLE}: plays "${String(data.name ?? "").replace(/[\r\n]/g, " ")}" on the selected tokens (on its own tokens when none are selected).`,
        `const anim = KAA.getAnimation(${q(data.animId)}) ?? KAA.getAnimation(${q(data.name)});`,
        "if ( !anim ) return ui.notifications.warn(game.i18n.localize(\"KAA.Warn.NoAnimation\"));",
        "const tokens = KAA.selectedTokens();",
        "await KAA.play(anim, tokens.length ? tokens : undefined);"
      ].join("\n")
    };
  }
  if ( (data?.type === DRAG_TEMPLATE) && data.templateId ) {
    return {
      name: game.i18n.format("KAA.Macro.Apply", {name: data.name ?? ""}),
      img: "icons/svg/aura.svg",
      command: [
        `// ${MODULE_TITLE}: applies the template "${String(data.name ?? "").replace(/[\r\n]/g, " ")}" to the selected tokens and plays it.`,
        "const tokens = KAA.selectedTokens();",
        "if ( !tokens.length ) return ui.notifications.warn(game.i18n.localize(\"KAA.Warn.SelectTokens\"));",
        `const tpl = KAA.templates().find(t => t.id === ${q(data.templateId)}) ?? KAA.templates().find(t => t.name === ${q(data.name)});`,
        `await KAA.applyTemplate(tpl ?? ${q(data.templateId)}, tokens);`
      ].join("\n")
    };
  }
  return null;
}

/**
 * Make (or reuse) the user's macro for a drop and put it in the slot.
 * @param {object} data
 * @param {number|string} slot
 * @returns {Promise<Macro|null>}
 */
export async function createHotbarMacro(data, slot) {
  const spec = macroFor(data);
  if ( !spec ) return null;
  // (Foundry: only users allowed to write script macros may make one)
  if ( !game.user.can?.("MACRO_SCRIPT") ) {
    ui.notifications.warn("KAA.Warn.NoMacroPermission", {localize: true});
    return null;
  }
  // The same macro of this user already exists: put that one in the slot
  let macro = game.macros?.find?.(m => (m.command === spec.command) && ((m.author?.id ?? m.author) === game.user.id)) ?? null;
  if ( !macro ) {
    const cls = foundry.utils.getDocumentClass?.("Macro") ?? globalThis.Macro;
    macro = await cls.create({...spec, type: "script", author: game.user.id});
  }
  if ( !macro ) return null;
  await game.user.assignHotbarMacro(macro, slot);
  return macro;
}

/**
 * The hotbarDrop hook (Foundry calls it with the hotbar, the drop data and the slot, and doesn't wait for it): our
 * drops are handled here (returning false stops Foundry's own handling); anything else is left alone.
 */
export function onHotbarDrop(_hotbar, data, slot) {
  if ( !macroFor(data) ) return;
  createHotbarMacro(data, slot).catch(err => {
    console.error(`${MODULE_ID} | Could not make the macro`, err);
    ui.notifications.error(game.i18n.format("KAA.Error.MacroFailed", {error: err.message}));
  });
  return false;
}
