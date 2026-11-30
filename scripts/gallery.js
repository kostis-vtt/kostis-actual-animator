// Template gallery: built-in and user templates, one click to apply to tokens.

import {LAYER_NAME, MODULE_ID, loc} from "./const.js";
import {Editor} from "./editor.js";
import {Store, aimTargets, needsTargets} from "./model.js";
import {Playback, resolveTokens, tokenPivot} from "./playback.js";
import {BUILTIN_TEMPLATES, TEMPLATE_CATEGORIES} from "./templates.js";
import {animationSVG} from "./thumbs.js";
import {rememberPosition, savePosition, savedPosition} from "./window-ui.js";
import {hubPermissions, selectedTokens} from "./family.js";
import {setDragData, templateDragData} from "./hotbar.js";
import {openGuide} from "./manual.js";

const {ApplicationV2, HandlebarsApplicationMixin, DialogV2} = foundry.applications.api;

/**
 * Tokens the user has targeted on a scene, in targeting order, leaving out the given movers.
 * @param {Scene} scene
 * @param {TokenDocument[]} [movers]
 * @param {Array<string|Token|TokenDocument>} [targets]   Explicit targets instead of the user's
 */
function aimedTokens(scene, movers=[], targets) {
  const ids = new Set(movers.map(d => d.id));
  const list = targets ? resolveTokens(targets, scene) : [...(game.user.targets ?? [])].map(t => t.document);
  return list.filter(d => (d?.parent === scene) && !ids.has(d.id));
}

/**
 * Put a template on a scene for some tokens: around the token it follows, otherwise starting at the first token
 * (or the middle of the view).
 * @param {object} tpl
 * @param {TokenDocument[]} tokens
 * @param {object} [options]
 * @param {Scene} [options.scene]
 * @param {boolean} [options.link]              Keep it linked to the template (Save to template)
 * @param {boolean} [options.requireTargets]    Refuse (with a warning) if it flies at targets and none are targeted
 * @param {Array} [options.targets]             Explicit targets instead of the current user's
 * @returns {Promise<object|null>}
 */
export async function placeTemplate(tpl, tokens, {scene, link=false, requireTargets=true, targets}={}) {
  scene = Store.scene(scene);
  if ( requireTargets && needsTargets(tpl) && !aimedTokens(scene, tokens, targets).length ) {
    ui.notifications.warn("KAA.Warn.NeedsTarget", {localize: true});
    return null;
  }
  const at = placementPoint(tpl, tokens, scene, targets);
  return Store.insert(tpl, {scene, at, tokens: tokens.map(t => t.id), link});
}

/**
 * Put a template on the scene and open it in the editor, its path shown and its first shape selected.
 * @param {object} tpl
 * @param {TokenDocument[]} tokens   Where it goes (and the tokens it is for)
 * @param {object} [options]
 * @param {boolean} [options.link]   Stay linked to the template, so changes can be saved back into it
 */
export async function openTemplateInEditor(tpl, tokens, {link=false}={}) {
  const at = placementPoint(tpl, tokens);
  const anim = await placeTemplate(tpl, tokens, {link, requireTargets: false});
  if ( !anim ) return null;
  canvas[LAYER_NAME]?.activate({tool: "kaaEdit"});
  game.modules.get(MODULE_ID).api.openPanel({animId: anim.id, tab: "path"});
  Editor.select(anim.id, anim.steps[0]?.id ?? null);
  canvas.animatePan?.({x: at.x, y: at.y, duration: 300});
  return anim;
}

/** Where a template goes: the centre of the token it follows, else of the first token, else the middle of the view. */
export function placementPoint(tpl, tokens, scene=canvas.scene, targets) {
  const center = d => {
    const p = tokenPivot(d);
    return {x: d._source.x + p.x, y: d._source.y + p.y};
  };
  if ( tpl.motion?.anchor === "token" ) {
    const {anchor} = aimTargets(tpl, scene, aimedTokens(scene, tokens, targets));
    if ( anchor ) return center(anchor);
  }
  return tokens.length ? center(tokens[0]) : {x: canvas.stage.pivot.x, y: canvas.stage.pivot.y};
}

/**
 * Add the templates of a file to the saved templates (the GM's, or with the hub a player's own), and say how it went.
 * @param {string} text   The file's content
 * @returns {Promise<{added: number, renamed: number, skipped: number}|null>}
 */
export async function importTemplateFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch(err) {
    ui.notifications.error("KAA.Error.NotJSON", {localize: true});
    return null;
  }
  const result = await Store.importTemplates(data, {scene: canvas?.scene});
  if ( !result ) return null;
  if ( !result.added ) ui.notifications.warn("KAA.Warn.NoTemplatesInFile", {localize: true});
  else ui.notifications.info(loc("KAA.Info.TemplatesImported", result));
  return result;
}

/** Ask for a file on this computer (resolves with it, or null if none was chosen). */
function chooseFile(accept) {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), {once: true});
    input.addEventListener("cancel", () => resolve(null), {once: true});
    input.click();
  });
}

export class TemplateGallery extends HandlebarsApplicationMixin(ApplicationV2) {

  static DEFAULT_OPTIONS = {
    id: "kaa-gallery",
    // Always dark, as the animator panel
    classes: ["kaa-panel", "kaa-gallery", "themed", "theme-dark"],
    window: {title: "KAA.Gallery.Title", icon: "fa-solid fa-shapes", resizable: true},
    position: {width: 940, height: 680},
    actions: {
      pickCategory: TemplateGallery.#onCategory,
      applyTemplate: TemplateGallery.#onApply,
      addTemplate: TemplateGallery.#onAdd,
      editTemplate: TemplateGallery.#onEdit,
      deleteTemplate: TemplateGallery.#onDelete,
      pickTemplate: TemplateGallery.#onPick,
      exportTemplates: TemplateGallery.#onExport,
      importTemplates: TemplateGallery.#onImport,
      openGuide: TemplateGallery.#onOpenGuide
    }
  };

  static PARTS = {
    main: {template: `modules/${MODULE_ID}/templates/gallery.hbs`, scrollable: [".kaa-gallery-grid"]}
  };

  static #instance = null;

  static get instance() {
    return this.#instance;
  }

  /** The guide, at its section on templates (the family's guide with the hub, else the animator's own). */
  static #onOpenGuide() {
    return openGuide(this.#category === "mine" ? "mytemplates" : "templates");
  }

  /**
   * Open the gallery.
   * @param {object} [options]
   * @param {string} [options.category]     "all" | a category key
   * @param {string[]} [options.tokenIds]   Apply to these tokens instead of the selection
   */
  static open({category, tokenIds}={}) {
    const app = this.#instance ??= new this({position: savedPosition(this.DEFAULT_OPTIONS.id)});
    if ( category ) app.#category = category;
    app.#tokenIds = tokenIds ?? null;
    app.render({force: true});
    if ( app.rendered ) app.bringToFront();
    return app;
  }

  #category = "all";

  #search = "";

  #tokenIds = null;

  /** Saved templates chosen for Export (none: Export takes them all). */
  #picked = new Set();

  /** @override */
  setPosition(position) {
    const out = super.setPosition(position);
    rememberPosition(this);
    return out;
  }

  /** @override */
  async _prepareContext(_options) {
    const library = Store.library();
    // (Templates deleted since were chosen for nothing)
    for ( const id of this.#picked ) if ( !library.some(t => t.id === id) ) this.#picked.delete(id);
    const isGM = !!game.user.isGM;
    const canAdd = Store.canAddTemplates();
    const mine = library.map(t => ({...t, mine: true}));
    // Whose a saved template is (older ones have no owner: the GM's)
    const ownerName = t => (t.owner ? (game.users.get(t.owner)?.name ?? loc("KAA.Gallery.SomeoneGone")) : loc("KAA.Gallery.TheGM"));
    const all = [...BUILTIN_TEMPLATES.map(t => ({...t, mine: false})), ...mine];
    const q = this.#search.trim().toLowerCase();
    const inCategory = t => (this.#category === "all") || (this.#category === "mine" ? t.mine : t.category === this.#category);
    const cards = all.filter(inCategory).map(t => {
      const sym = t.symmetry?.count ?? 1;
      const lifted = (t.steps ?? []).some(s => s.lift && (s.lift.mode !== "none"));
      const loop = t.motion?.loop && (t.motion.loop !== "none");
      return {
        id: t.id, name: t.name, description: t.description || "", mine: t.mine, builtin: !t.mine,
        // The GM changes any saved template; players (with the hub, allowed to draw) their own. Anyone may copy one
        // onto the scene
        editable: t.mine && Store.canEditTemplate(t), picked: this.#picked.has(t.id),
        owner: t.mine ? loc("KAA.Gallery.Owner", {name: ownerName(t)}) : null,
        category: TEMPLATE_CATEGORIES[t.category]?.label ?? TEMPLATE_CATEGORIES.mine.label,
        svg: animationSVG(t, {width: 200, height: 120}),
        badges: [
          sym > 1 ? {icon: "fa-solid fa-snowflake", label: `×${sym}`} : null,
          lifted ? {icon: "fa-solid fa-basketball", label: loc("KAA.Gallery.Badge.Height")} : null,
          loop ? {icon: "fa-solid fa-repeat", label: t.motion.loopCount ? `×${t.motion.loopCount}` : "∞"} : null,
          t.motion?.anchor === "relative" ? {icon: "fa-solid fa-user", label: loc("KAA.Gallery.Badge.OnToken")} : null,
          t.motion?.anchor === "token" ? {icon: "fa-solid fa-link", label: loc("KAA.Gallery.Badge.Follows")} : null,
          (t.steps ?? []).some(s => s.shape?.type === "homing") ? {icon: "fa-solid fa-crosshairs", label: loc("KAA.Gallery.Badge.Homing")} : null
        ].filter(Boolean),
        search: `${t.name} ${t.description ?? ""}`.toLowerCase(),
        hidden: !!q && !`${t.name} ${t.description ?? ""}`.toLowerCase().includes(q)
      };
    });
    const count = key => all.filter(t => (key === "all") || (key === "mine" ? t.mine : t.category === key)).length;
    const categories = [{key: "all", label: loc("KAA.Gallery.AllTemplates"), icon: "fa-solid fa-shapes"},
      ...Object.entries(TEMPLATE_CATEGORIES).map(([key, c]) => ({key, ...c}))]
      .map(c => ({...c, count: count(c.key), active: c.key === this.#category}));
    const targets = this.#targets();
    const aimed = canvas.scene ? aimedTokens(canvas.scene, targets) : [];
    const names = list => list.slice(0, 3).map(t => t.name).join(", ") + (list.length > 3 ? "…" : "");
    return {
      cards, categories, search: this.#search,
      targets: targets.length, targetNames: names(targets),
      aimed: aimed.length, aimedNames: names(aimed),
      canEdit: Store.canEdit(),
      lockedHint: game.i18n.localize(hubPermissions() ? "KAA.Gallery.LockedHub" : "KAA.Gallery.Locked"),
      scene: !!canvas.scene,
      empty: !cards.length,
      isGM,
      canAdd,
      saved: library.length,
      picked: this.#picked.size
    };
  }

  /** @inheritDoc */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.element.addEventListener("input", event => {
      if ( event.target.name !== "search" ) return;
      this.#search = event.target.value;
      const q = this.#search.trim().toLowerCase();
      for ( const card of this.element.querySelectorAll(".kaa-card-tpl") ) {
        card.hidden = !!q && !card.dataset.search.includes(q);
      }
    });
    // A card dragged onto the macro hotbar makes a macro that applies it to the selected tokens
    this.element.addEventListener("dragstart", event => {
      const card = event.target?.closest?.(".kaa-card-tpl[data-template-id]");
      const tpl = card ? this.#find(card.dataset.templateId) : null;
      if ( tpl ) setDragData(event, templateDragData(tpl));
    });
    // The hook fires once per token while a selection changes: redraw once it has settled
    this.#refresh = () => {
      clearTimeout(this.#refreshTimer);
      this.#refreshTimer = setTimeout(() => {
        if ( this.rendered ) this.render();
      }, 60);
    };
    Hooks.on("controlToken", this.#refresh);
  }

  #refresh = null;

  #refreshTimer = null;

  /** @inheritDoc */
  _onClose(options) {
    super._onClose(options);
    savePosition(this);
    if ( this.#refresh ) Hooks.off("controlToken", this.#refresh);
    clearTimeout(this.#refreshTimer);
    TemplateGallery.#instance = null;
  }

  /** Tokens a template will be applied to. */
  #targets() {
    if ( !canvas.scene ) return [];
    if ( this.#tokenIds?.length ) return this.#tokenIds.map(id => canvas.scene.tokens.get(id)).filter(Boolean);
    return selectedTokens().map(t => t.document);
  }

  #find(id) {
    return BUILTIN_TEMPLATES.find(t => t.id === id) ?? Store.library().find(t => t.id === id) ?? null;
  }

  /* -------------------------------------------- */

  static #onCategory(_event, target) {
    this.#category = target.dataset.category;
    this.render();
  }

  /** Create the animation from a template and play it on the target tokens right away. */
  static async #onApply(_event, target) {
    const tpl = this.#find(target.closest("[data-template-id]").dataset.templateId);
    const tokens = this.#targets();
    if ( !tpl ) return;
    if ( !tokens.length ) return ui.notifications.warn("KAA.Warn.SelectTokens", {localize: true});
    const anim = await placeTemplate(tpl, tokens);
    if ( !anim ) return;
    Editor.select(anim.id);
    await Playback.play(anim, tokens);
    ui.notifications.info(loc("KAA.Info.TemplateApplied", {name: tpl.name, count: tokens.length}));
  }

  /** Add the template to the scene for editing (at the selected token, or the centre of the view). */
  static async #onAdd(_event, target) {
    const tpl = this.#find(target.closest("[data-template-id]").dataset.templateId);
    if ( tpl ) await this.#openInEditor(tpl, {link: false});
  }

  /**
   * Edit a template: templates you may change stay linked so changes can be saved back; others (built-in ones,
   * someone else's) become an editable copy that can be saved as your own template.
   */
  static async #onEdit(_event, target) {
    const tpl = this.#find(target.closest("[data-template-id]").dataset.templateId);
    if ( tpl ) await this.#openInEditor(tpl, {link: Store.canEditTemplate(tpl)});
  }

  /**
   * Put a template on the scene and open it in the editor with its path visible and its first shape selected. The
   * gallery closes: the editor takes over (Apply keeps it open, to apply more).
   */
  async #openInEditor(tpl, {link}) {
    const anim = await openTemplateInEditor(tpl, this.#targets(), {link});
    if ( anim && this.rendered ) await this.close();
    return anim;
  }

  /** Choose a saved template for Export (or let go of it). */
  static #onPick(_event, target) {
    const id = target.closest("[data-template-id]")?.dataset.templateId;
    if ( !id ) return;
    if ( this.#picked.has(id) ) this.#picked.delete(id);
    else this.#picked.add(id);
    this.render();
  }

  /** Save the chosen templates (or all saved ones) to a file on this computer. */
  static #onExport() {
    const data = Store.exportTemplates([...this.#picked]);
    if ( !data.templates.length ) return ui.notifications.warn("KAA.Warn.NoTemplatesToExport", {localize: true});
    const name = data.templates.length === 1 ? (String(data.templates[0].name).slugify?.() || "template") : "templates";
    foundry.utils.saveDataToFile(JSON.stringify(data, null, 2), "application/json", `kaa-${name}.json`);
    ui.notifications.info(loc("KAA.Info.TemplatesExported", {count: data.templates.length}));
  }

  /** Add the templates of a file on this computer (the GM; with the hub, players allowed to draw, as their own). */
  static async #onImport() {
    if ( !Store.canAddTemplates() ) return ui.notifications.warn("KAA.Warn.TemplatesGMOnly", {localize: true});
    const file = await chooseFile(".json,application/json");
    if ( !file ) return;
    const result = await importTemplateFile(await file.text());
    if ( result?.added && this.rendered ) this.render();
  }

  static async #onDelete(_event, target) {
    const tpl = this.#find(target.closest("[data-template-id]").dataset.templateId);
    if ( !Store.canEditTemplate(tpl) ) return;
    const ok = await DialogV2.confirm({
      window: {title: "KAA.Gallery.DeleteTitle"},
      content: `<p>${loc("KAA.Gallery.DeleteText", {name: `<strong>${foundry.utils.escapeHTML(tpl.name)}</strong>`})}</p>`
    });
    if ( !ok ) return;
    await Store.deleteFromLibrary(tpl.id);
    if ( this.rendered ) this.render();
  }
}
