// Built-in animation templates. Coordinates are in grid squares with the token starting at (0, 0); every built-in
// template is "relative to each token", so it can be dropped onto any token on any scene.

import {localized} from "./const.js";
import {makeNode} from "./shapes.js";

export const TEMPLATE_CATEGORIES = localized({
  movement: {label: "KAA.Category.movement", icon: "fa-solid fa-person-running"},
  loops: {label: "KAA.Category.loops", icon: "fa-solid fa-arrows-spin"},
  height: {label: "KAA.Category.height", icon: "fa-solid fa-basketball"},
  kaleidoscope: {label: "KAA.Category.kaleidoscope", icon: "fa-solid fa-snowflake"},
  behaviour: {label: "KAA.Category.behaviour", icon: "fa-solid fa-eye"},
  attacks: {label: "KAA.Category.attacks", icon: "fa-solid fa-hand-fist"},
  mine: {label: "KAA.Category.mine", icon: "fa-solid fa-star"}
});

const N = (x, y, smooth=0) => makeNode(x, y, {smooth});
const step = (shape, extra={}) => ({shape, ...extra});
const lift = (mode, height, count=4, decay=0.5, freq=0.5) => ({mode, height, count, decay, freq});

/** Shared defaults for built-in templates. Their name and description are in lang/en.json (KAA.Builtin.<id>). */
function tpl(id, category, data) {
  return {
    id: `builtin-${id}`,
    builtin: true,
    unit: "grid",
    category,
    name: `KAA.Builtin.${id}.Name`,
    description: `KAA.Builtin.${id}.Description`,
    color: data.color ?? "#ff6b35",
    steps: data.steps,
    motion: {anchor: "relative", approach: "travel", speed: 3, speedUnit: "grid", ...(data.motion ?? {})},
    facing: {mode: "path", art: "down", smoothing: 0.5, ...(data.facing ?? {})},
    symmetry: data.symmetry ?? {count: 1},
    height: data.height ?? {},
    stagger: data.stagger ?? {mode: "none"},
    // Templates that follow a token are drawn around it, with that token at (0, 0)
    anchorOrigin: data.motion?.anchor === "token" ? {x: 0, y: 0} : null
  };
}

const LOOP = {loop: "loop", loopCount: 0};
const FOLLOW = {anchor: "token", anchorToken: "target"};
const SPIN = rps => ({mode: "spin", spinSpeed: rps * 360});
const home = (arc=0, extra={}) => step({type: "homing", to: "home", arc}, extra);
const hit = (arc=0, extra={}, index=0, stop=0) => step({type: "homing", to: "target", index, arc, stop}, extra);
const ring = r => step({type: "ellipse", cx: 0, cy: 0, rx: r, ry: r, rotation: 0, sweep: 360});

export const BUILTIN_TEMPLATES = localized([
  /* Movement ------------------------------------------------------------------ */
  tpl("pace", "movement", {
    color: "#3fa7ff",
    steps: [step({type: "path", nodes: [N(0, 0), N(4, 0)]}, {wait: 600})],
    motion: {loop: "pingpong", loopCount: 0, speed: 2.5, easeIn: 250, easeOut: 250}
  }),
  tpl("zigzag", "movement", {
    color: "#ff4f79",
    steps: [step({type: "wave", x0: 0, y0: 0, x1: 8, y1: 0, amplitude: 1, wavelength: 2, form: "zigzag"})],
    motion: {speed: 9, easeOut: 300}
  }),
  tpl("serpent", "movement", {
    color: "#5ad17a",
    steps: [step({type: "wave", x0: 0, y0: 0, x1: 8, y1: 0, amplitude: 1, wavelength: 4, form: "sine"})],
    motion: {loop: "pingpong", loopCount: 0, speed: 3, easeIn: 300, easeOut: 300}
  }),
  tpl("charge", "movement", {
    color: "#f78c40",
    steps: [step({type: "path", nodes: [N(0, 0), N(6, 0)]}, {wait: 500})],
    motion: {speed: 12, easeIn: 150, easeOut: 150, finish: "return"}
  }),
  tpl("shake", "movement", {
    color: "#e6e6e6",
    steps: [step({type: "path", nodes: [N(0, 0), N(0.08, 0)]})],
    motion: {loop: "pingpong", loopCount: 0, speed: 1.6},
    facing: {mode: "keep"}
  }),

  /* Loops & orbits ------------------------------------------------------------ */
  tpl("circle", "loops", {
    color: "#3fa7ff",
    steps: [step({type: "ellipse", cx: -2, cy: 0, rx: 2, ry: 2, rotation: 0, sweep: 360})],
    motion: {...LOOP, speed: 3}
  }),
  tpl("orbit-face", "loops", {
    color: "#9aa0ff",
    steps: [step({type: "ellipse", cx: -2, cy: 0, rx: 2, ry: 2, rotation: 0, sweep: 360})],
    motion: {...LOOP, speed: 2},
    facing: {mode: "center"}
  }),
  tpl("figure8", "loops", {
    color: "#c56cf0",
    steps: [step({type: "figure8", cx: 0, cy: 0, w: 6, h: 3, rotation: 0})],
    motion: {...LOOP, speed: 3}
  }),
  tpl("square", "loops", {
    color: "#f2c14e",
    steps: [step({type: "rect", cx: 2, cy: 2, w: 4, h: 4, rotation: 0, radius: 0})],
    motion: {...LOOP, speed: 2},
    facing: {mode: "path", smoothing: 0.4}
  }),
  tpl("pendulum", "loops", {
    color: "#2ed3c6",
    steps: [step({type: "ellipse", cx: -2.1213, cy: -2.1213, rx: 3, ry: 3, rotation: 45, sweep: 90})],
    motion: {loop: "pingpong", loopCount: 0, speed: 3, easeIn: 700, easeOut: 700},
    facing: {mode: "keep"}
  }),
  tpl("wander", "loops", {
    color: "#5ad17a",
    steps: [step({type: "path", closed: true, nodes: [N(0, 0, 1), N(2, -1, 1), N(3.5, 0.8, 1), N(1.5, 2.6, 1), N(-1.2, 1.6, 1)]})],
    motion: {...LOOP, speed: 1.5},
    facing: {mode: "path", turnRate: 220}
  }),
  tpl("spiral-out", "loops", {
    color: "#ffb347",
    steps: [step({type: "spiral", cx: 0, cy: 0, r0: 0, r1: 3, turns: 3, rotation: 0})],
    motion: {speed: 4}
  }),
  tpl("spiral-in", "loops", {
    color: "#ff7a3d",
    steps: [step({type: "spiral", cx: 0, cy: 0, r0: 0, r1: 3, turns: 3, rotation: 0}, {reverse: true})],
    motion: {speed: 4, easeOut: 400}
  }),

  /* Bounces & height ------------------------------------------------------------ */
  tpl("drop", "height", {
    color: "#ff6b35",
    steps: [step({type: "point", x: 0, y: 0}, {wait: 1800, lift: lift("bounce", 3, 4, 0.45)})],
    facing: {mode: "keep"}
  }),
  tpl("roll", "height", {
    color: "#f2c14e",
    steps: [step({type: "path", nodes: [N(0, 0), N(6, 0)]}, {lift: lift("bounce", 2.5, 5, 0.5)})],
    motion: {speed: 5, easeOut: 600},
    facing: {mode: "spin", spinSpeed: 540}
  }),
  tpl("skip", "height", {
    color: "#3fa7ff",
    steps: [step({type: "path", nodes: [N(0, 0), N(12, 0)]}, {lift: lift("skip", 1.2, 6, 0.6)})],
    motion: {speed: 9, easeOut: 900},
    facing: {mode: "spin", spinSpeed: 720}
  }),
  tpl("lob", "height", {
    color: "#c56cf0",
    steps: [step({type: "path", nodes: [N(0, 0), N(6, 0)]}, {lift: lift("arc", 2.5)})],
    motion: {speed: 6}
  }),
  tpl("hops", "height", {
    color: "#5ad17a",
    steps: [step({type: "path", nodes: [N(0, 0), N(6, 0)]}, {lift: lift("hops", 0.6, 6)})],
    motion: {speed: 3}
  }),
  tpl("hover", "height", {
    color: "#9aa0ff",
    steps: [step({type: "point", x: 0, y: 0}, {wait: 4000, lift: lift("bob", 0.35, 1, 0.5, 0.5)})],
    motion: {...LOOP},
    height: {rise: 0.5, scale: 0.12},
    facing: {mode: "keep"}
  }),
  tpl("leap", "height", {
    color: "#ff4f79",
    steps: [
      step({type: "path", nodes: [N(0, 0), N(4, 0)]}, {lift: lift("arc", 2)}),
      step({type: "path", nodes: [N(4, 0), N(5, 0)]}, {lift: lift("skip", 0.35, 2, 0.4)})
    ],
    motion: {speed: 6, easeOut: 300}
  }),

  /* Kaleidoscope ------------------------------------------------------------------ */
  tpl("twin", "kaleidoscope", {
    color: "#2ed3c6",
    steps: [step({type: "ellipse", cx: -2, cy: 0, rx: 2, ry: 2, rotation: 0, sweep: 360})],
    motion: {...LOOP, speed: 3},
    symmetry: {count: 2, mode: "rotate", center: "path"}
  }),
  tpl("bloom", "kaleidoscope", {
    color: "#ff4f79",
    steps: [step({type: "path", closed: true, nodes: [N(0, 0, 0), N(1.4, -1.5, 1), N(3, -1.1, 1), N(1.5, -0.2, 1)]})],
    motion: {...LOOP, speed: 2.5},
    symmetry: {count: 8, mode: "mirror", center: "origin"}
  }),
  tpl("cyclone", "kaleidoscope", {
    color: "#ffb347",
    steps: [step({type: "spiral", cx: 0, cy: 0, r0: 0, r1: 3.5, turns: 1.5, rotation: 0})],
    motion: {...LOOP, loopConnector: "teleport", speed: 4},
    symmetry: {count: 6, mode: "rotate", center: "origin"}
  }),
  tpl("starburst", "kaleidoscope", {
    color: "#f2c14e",
    steps: [step({type: "path", nodes: [N(0, 0), N(3, 0)]})],
    motion: {loop: "pingpong", loopCount: 0, speed: 4, easeIn: 300, easeOut: 300},
    symmetry: {count: 12, mode: "rotate", center: "origin"}
  }),
  tpl("ring", "kaleidoscope", {
    color: "#9aa0ff",
    steps: [step({type: "ellipse", cx: -2, cy: 0, rx: 2, ry: 2, rotation: 0, sweep: 360})],
    motion: {...LOOP, speed: 2},
    facing: {mode: "center", reverse: true},
    symmetry: {count: 5, mode: "rotate", center: "path"}
  }),

  /* Behaviours ---------------------------------------------------------------- */
  tpl("sentry", "behaviour", {
    color: "#ff5d6c",
    steps: [step({type: "point", x: 0, y: 0}, {wait: 5000})],
    motion: {...LOOP},
    facing: {mode: "target", turnRate: 180, target: {rule: "nearest", group: "enemies"}}
  }),
  tpl("patrol-watch", "behaviour", {
    color: "#f78c40",
    steps: [step({type: "path", nodes: [N(0, 0), N(4, 0)]}, {wait: 400})],
    motion: {loop: "pingpong", loopCount: 0, speed: 2, easeIn: 300, easeOut: 300},
    facing: {mode: "target", turnRate: 240, target: {rule: "nearest", group: "enemies"}}
  }),
  tpl("vulture", "behaviour", {
    color: "#c56cf0",
    steps: [step({type: "ellipse", cx: -2.5, cy: 0, rx: 2.5, ry: 2.5, rotation: 0, sweep: 360})],
    motion: {...LOOP, speed: 2},
    facing: {mode: "target", turnRate: 200, target: {rule: "mostDamaged", group: "enemies"}}
  }),
  tpl("waltz", "behaviour", {
    color: "#2ed3c6",
    steps: [step({type: "ellipse", cx: -1.5, cy: 0, rx: 1.5, ry: 1.5, rotation: 0, sweep: 360})],
    motion: {...LOOP, speed: 2},
    facing: {mode: "turn"}
  }),

  /* Attacks -------------------------------------------------------------------- */
  // Orbits follow the first token you target; homing legs fly at your (other) targets and re-aim if they move.
  tpl("orbs", "attacks", {
    color: "#7cc8ff",
    steps: [ring(1.5)],
    motion: {...LOOP, ...FOLLOW, speed: 3},
    facing: SPIN(0.75),
    symmetry: {count: 3, mode: "rotate", center: "path"}
  }),
  tpl("blade-storm", "attacks", {
    color: "#e6e6e6",
    steps: [ring(2)],
    motion: {...LOOP, ...FOLLOW, speed: 7},
    facing: SPIN(2.5),
    symmetry: {count: 6, mode: "rotate", center: "path"}
  }),
  tpl("shield-orbit", "attacks", {
    color: "#f2c14e",
    steps: [ring(1)],
    motion: {...LOOP, ...FOLLOW, speed: 1.5},
    facing: {mode: "center", reverse: true, smoothing: 0},
    symmetry: {count: 4, mode: "rotate", center: "path"}
  }),
  tpl("orbit-strike", "attacks", {
    color: "#c56cf0",
    steps: [step(ring(1.5).shape, {laps: 2}), hit(0.4)],
    motion: {...FOLLOW, speed: 5, finish: "teleport"},
    facing: {mode: "path", smoothing: 0.1},
    symmetry: {count: 4, mode: "rotate", center: "path"}
  }),
  tpl("hammer", "attacks", {
    color: "#c0c8d8",
    steps: [hit(0.15, {wait: 150}), home(0.15)],
    motion: {speed: 10, easeIn: 120, easeOut: 120},
    facing: SPIN(2.5)
  }),
  tpl("hammer-barrage", "attacks", {
    color: "#9fb4d8",
    steps: [hit(0.35, {wait: 150}), home(0.35)],
    motion: {speed: 10, easeIn: 120, easeOut: 120},
    facing: SPIN(2.5),
    symmetry: {count: 3, mode: "rotate", center: "origin"}
  }),
  tpl("boomerang", "attacks", {
    color: "#f78c40",
    steps: [hit(0.8), home(0.8)],
    motion: {speed: 8},
    facing: SPIN(2)
  }),
  tpl("missiles", "attacks", {
    color: "#c56cf0",
    steps: [hit(0.55)],
    motion: {speed: 14, finish: "teleport"},
    facing: {mode: "path", smoothing: 0.08},
    symmetry: {count: 3, mode: "rotate", center: "origin"}
  }),
  tpl("volley", "attacks", {
    color: "#a8d672",
    steps: [hit(0.2, {lift: lift("arc", 1.2)})],
    motion: {speed: 13, finish: "teleport"},
    facing: {mode: "path", smoothing: 0.05},
    symmetry: {count: 5, mode: "rotate", center: "origin"}
  }),
  tpl("ricochet", "attacks", {
    color: "#2ed3c6",
    steps: [hit(0.1, {wait: 80}), hit(0.2, {wait: 80}, 1), hit(-0.2, {wait: 80}, 2), home(0.1)],
    motion: {speed: 12},
    facing: {mode: "path", smoothing: 0.1}
  }),
  tpl("fireball", "attacks", {
    color: "#ff6b35",
    steps: [hit(0, {lift: lift("arc", 2.5)})],
    motion: {speed: 7},
    facing: {mode: "path", smoothing: 0.2}
  }),
  tpl("meteor", "attacks", {
    color: "#ff4f4f",
    steps: [hit(0, {lift: lift("bounce", 4, 3, 0.35)})],
    motion: {speed: 6},
    facing: SPIN(1)
  }),
  tpl("dash", "attacks", {
    color: "#ff4f79",
    steps: [hit(0, {wait: 450}, 0, 1), home(0, {speedMul: 0.35})],
    motion: {speed: 16, easeIn: 100, easeOut: 150},
    facing: {mode: "path", smoothing: 0.15}
  }),
  tpl("pounce", "attacks", {
    color: "#f78c40",
    steps: [hit(0, {lift: lift("arc", 1.5)}, 0, 0.6)],
    motion: {speed: 9, easeOut: 120},
    facing: {mode: "path", smoothing: 0.15}
  }),
  tpl("shockwave", "attacks", {
    color: "#ffd166",
    steps: [step({type: "path", nodes: [N(0, 0), N(3, 0)]})],
    motion: {speed: 9, easeOut: 400, finish: "teleport"},
    facing: {mode: "path", smoothing: 0},
    symmetry: {count: 12, mode: "rotate", center: "origin"}
  })
]);
