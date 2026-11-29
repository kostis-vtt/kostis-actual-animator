// What each animator tool does: the hub's tool guide (a panel at the bottom of the screen while the tool is in use)
// and the tool's hover card in the scene controls. Every click, drag and key is explained, and everything a key
// does has a button or a checkbox here, so the mouse alone will do. Used only when the hub is active.

import {TOOLS} from "./const.js";

const loc = key => game.i18n.localize(`KAA.Guide.${key}`);
const fmt = (key, data) => game.i18n.format(`KAA.Guide.${key}`, data);

/** Guide section of each tool (KAA.Guide.<section>). */
const SECTION = {
  kaaEdit: "Edit", kaaPen: "Pen", kaaFreehand: "Freehand", kaaEllipse: "Ellipse", kaaRect: "Rect", kaaPolygon: "Polygon",
  kaaSpiral: "Spiral", kaaWave: "Wave", kaaFigure8: "Figure8", kaaPoint: "Point"
};

/** What each tool explains: [how (KAA.Guide.How.*), what (KAA.Guide.<section>.*)]. */
const LINES = {
  kaaEdit: [["ClickPath", "ClickPath"], ["ClickPoint", "ClickPoint"], ["DragPath", "DragPath"], ["DragPoint", "DragPoint"],
    ["DragBend", "DragBend"], ["DragStart", "DragStart"], ["DoubleClickPoint", "DoubleClickPoint"],
    ["DoubleClickLine", "DoubleClickLine"], ["RightClickPoint", "RightClickPoint"], ["RightClickHandle", "RightClickHandle"],
    ["RightClickBend", "RightClickBend"], ["Shift", "Shift"], ["Alt", "Alt"], ["Ctrl", "Ctrl"], ["Delete", "Delete"],
    ["Esc", "Esc"]],
  kaaPen: [["Click", "Click"], ["Drag", "Drag"], ["ClickFirst", "ClickFirst"], ["ClickLast", "ClickLast"],
    ["DoubleClick", "DoubleClick"], ["RightClick", "RightClick"], ["Shift", "Shift"], ["Ctrl", "Ctrl"], ["Enter", "Enter"],
    ["Esc", "Esc"]],
  kaaFreehand: [["Drag", "Drag"], ["LetGo", "LetGo"]],
  kaaEllipse: [["Drag", "Drag"], ["Shift", "Shift"], ["Ctrl", "Ctrl"]],
  kaaRect: [["Drag", "Drag"], ["Shift", "Shift"], ["Alt", "Alt"], ["Ctrl", "Ctrl"]],
  kaaPolygon: [["Drag", "Drag"], ["Shift", "Shift"], ["Ctrl", "Ctrl"]],
  kaaSpiral: [["Drag", "Drag"], ["Ctrl", "Ctrl"]],
  kaaWave: [["Drag", "Drag"], ["Ctrl", "Ctrl"]],
  kaaFigure8: [["Drag", "Drag"], ["Shift", "Shift"], ["Ctrl", "Ctrl"]],
  kaaPoint: [["Click", "Click"], ["Ctrl", "Ctrl"]]
};

/** The sticky stand-ins for held keys each tool offers (KAA.Guide.Sticky.*). */
const STICKY = {
  kaaEdit: ["steady", "whole", "apart"],
  kaaPen: ["steady"],
  kaaEllipse: ["circle"],
  kaaRect: ["square", "centre"],
  kaaPolygon: ["steady"],
  kaaFigure8: ["half"]
};

/** Tools that snap to the grid. */
const SNAPS = new Set(["kaaPen", "kaaEllipse", "kaaRect", "kaaPolygon", "kaaSpiral", "kaaWave", "kaaFigure8", "kaaPoint", "kaaEdit"]);

/** The tool's title in the guide and its hover card. */
export function toolTitle(name) {
  const t = TOOLS[name];
  return t?.short ?? t?.title ?? name;
}

/**
 * A tool's guide.
 * @param {string} name             The tool
 * @param {object} [ctx]            What is going on (none: the hover card, which only explains the tool)
 * @param {object} [ctx.anim]       The selected animation
 * @param {object} [ctx.step]       Its selected step
 * @param {object} [ctx.sel]        The selected point or segment
 * @param {number} [ctx.drafted]    Points of the path being drawn with the pen
 * @param {object} [ctx.picking]    A pick on the map asked for by the panel
 * @param {boolean} [ctx.canUndo]
 * @param {object} [ctx.sticky]     The held-key stand-ins switched on
 * @param {object} [ctx.opts]       Editor options (snap, showAll)
 * @param {object} [ctx.run]        What the buttons do
 * @returns {object|null}
 */
export function toolHelp(name, ctx) {
  const section = SECTION[name];
  if ( !section ) return null;
  const help = {
    title: toolTitle(name),
    icon: TOOLS[name].icon,
    intro: loc(`${section}.Intro`),
    lines: LINES[name].map(([how, what]) => ({how: loc(`How.${how}`), what: loc(`${section}.${what}`)}))
  };
  if ( !ctx ) return help;
  const run = ctx.run;
  const actions = [];
  const options = [];

  // A pick asked for by the panel (a point to face, tokens to assign…): only that, until it is done
  if ( ctx.picking ) {
    help.status = game.i18n.localize(ctx.picking.hint ?? "");
    help.intro = loc("Picking");
    help.lines = [{how: loc("How.Click"), what: loc("PickClick")}, {how: loc("How.RightClick"), what: loc("PickEsc")},
      {how: loc("How.Esc"), what: loc("PickEsc")}];
    help.actions = [{label: loc("StopPicking"), icon: "fa-solid fa-check", primary: true, run: run.stopPicking}];
    return help;
  }

  if ( name === "kaaPen" ) {
    const n = ctx.drafted ?? 0;
    help.status = n ? fmt("Drawing", {count: n}) : (ctx.anim ? fmt("Adding", {name: ctx.anim.name}) : loc("NewAnim"));
    actions.push(
      {label: loc("Finish"), icon: "fa-solid fa-check", primary: true, disabled: n < 2, hint: loc("FinishHint"), run: run.finish},
      {label: loc("Close"), icon: "fa-solid fa-circle-notch", disabled: n < 3, hint: loc("CloseHint"), run: run.close},
      {label: loc("Back"), icon: "fa-solid fa-delete-left", disabled: !n, hint: loc("BackHint"), run: run.back},
      {label: loc("Discard"), icon: "fa-solid fa-xmark", danger: true, disabled: !n, hint: loc("DiscardHint"), run: run.discard}
    );
  } else if ( name === "kaaEdit" ) {
    const point = (ctx.sel?.type === "node") && (ctx.step?.shape?.type === "path");
    help.status = ctx.anim
      ? (ctx.step ? fmt("Selected", {name: ctx.anim.name, step: ctx.stepNumber ?? 1}) : ctx.anim.name)
      : loc("NothingSelected");
    if ( ctx.step ) {
      actions.push({label: loc(point ? "DeletePoint" : "DeleteStep"), icon: "fa-solid fa-trash", danger: true,
        hint: loc(point ? "DeletePointHint" : "DeleteStepHint"), run: run.deleteSelected});
      actions.push({label: loc("Deselect"), icon: "fa-solid fa-xmark", hint: loc("DeselectHint"), run: run.deselect});
    }
  } else {
    help.status = ctx.anim ? fmt("Adding", {name: ctx.anim.name}) : loc("NewAnim");
  }
  actions.push({label: loc("Undo"), icon: "fa-solid fa-rotate-left", disabled: !ctx.canUndo, hint: loc("UndoHint"), run: run.undo});
  actions.push({label: loc("Panel"), icon: "fa-solid fa-sliders", hint: loc("PanelHint"), run: run.panel});

  if ( SNAPS.has(name) ) {
    options.push({label: loc("Snap"), checked: !!ctx.opts?.snap, hint: loc("SnapHint"), onChange: v => run.option("snap", v)});
  }
  if ( name === "kaaEdit" ) {
    options.push({label: loc("ShowAll"), checked: !!ctx.opts?.showAll, hint: loc("ShowAllHint"), onChange: v => run.option("showAll", v)});
  }
  for ( const k of STICKY[name] ?? [] ) {
    options.push({label: loc(`Sticky.${k}`), checked: !!ctx.sticky?.[k], hint: loc(`Sticky.${k}Hint`), onChange: v => run.sticky(k, v)});
  }
  help.actions = actions;
  help.options = options;
  return help;
}
