# Kostis's Actual Animator

[![Latest release](https://img.shields.io/github/v/release/kostis-vtt/kostis-actual-animator?label=release)](https://github.com/kostis-vtt/kostis-actual-animator/releases/latest) ![Foundry v14](https://img.shields.io/badge/Foundry-v14-orange) [![Downloads](https://img.shields.io/github/downloads/kostis-vtt/kostis-actual-animator/total)](https://github.com/kostis-vtt/kostis-actual-animator/releases) [![Support on Ko-fi](https://img.shields.io/badge/Ko--fi-support-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/xgpro)

Draw motion paths on the map and send tokens along them, exactly on the line, at the speed you set.

The whole module is explained in the game: press **?** in the animator's scene controls, or **Guide** in its panel or
template gallery, for a searchable guide that opens at the page for what you are doing (with the Kostis's Flying
Paths hub, it is the animator's chapter of the family's guide).

Built for Foundry VTT v14.

## Installation

In Foundry, go to *Add-on Modules → Install Module*, paste this manifest URL and press *Install*:

`https://github.com/kostis-vtt/kostis-actual-animator/releases/latest/download/module.json`

It works on its own; with *Kostis's Flying Paths* installed it also joins the family's launcher and controls.
*libWrapper* is recommended: when it is active, the animator's changes to Foundry's token code go through it.

## Quick start

The panel can be resized down to a small window (drag its bottom-right corner; the tabs become icons) and opens
where and as big as you left it. While you pick a point or a token on the map (*Pick on map*), it closes so the whole
map is free, and comes back just as it was as soon as you have picked. Clicking where there is no token tells you so;
right-click the map (or press Escape) to cancel. *Click tokens on map* goes on until you press its button again, which
now says **Done picking** (right-click and Escape end it too).

The panel is for the GM (with the hub, the GM can let players draw their own animations: see [Permissions](#permissions)). **Help** (top right) explains how it works; with the Kostis's
Flying Paths hub, **History** next to it opens the family's undo history. **Undo** is at the end of the tabs.

1. Enable the module (Game Settings → Manage Modules).
2. Click the **route** icon (Kostis's Actual Animator) in the left scene controls, or press its button in the Token HUD.
3. Press **New animation**. The pen tool activates.
4. Draw: click to place nodes, drag while clicking to pull curves, click the first node to close a loop, or press **Enter** / double-click to finish.
5. Select tokens on the map and press **Play** in the bottom bar.

## Drawing tools

| Tool | How |
|---|---|
| Select & edit | Drag nodes, handles, shapes. Alt-drag a path to move the whole animation. |
| Curve / line pen | Click = node, click-drag = node with curve handles, click the first node = closed loop, Enter / double-click = finish, right-click = remove last node, Shift = 15° angles. |
| Freehand | Drag to draw; simplified into a smooth editable curve. Ending near the start closes the loop. |
| Circle / ellipse | Drag from the centre (Shift: circle). |
| Square / rectangle | Drag corner to corner (Shift: square, Alt: from centre). |
| Polygon / star | Drag from the centre; sides and star depth in *Drawing options*. |
| Spiral | Drag from the centre; turns and inner radius in *Drawing options*. |
| Wave / zig-zag | Drag from start to end. |
| Figure eight | Drag from the centre. |
| Waypoint | Click to add a stop (with an optional wait). |
| Homing leg | Adds a leg that flies to a targeted token, re-aiming every frame if it moves. |
| Return home | Adds a leg that flies back to where the token started. |

The toolbar also has **Grid snap** (hold Ctrl to invert while drawing) and **Show all paths** toggles. Points never snap unless you ask: motion is completely grid-free.

**With the Kostis's Flying Paths hub**, every tool has a guide at the bottom of the screen while you use it (and the same text as its hover card in the scene controls): what each click, drag, right-click, double-click and key does, with buttons and checkboxes for everything a key does, so the mouse alone will do. The pen has *Finish*, *Close the loop*, *Take back* and *Discard*; *Select & edit* has *Delete point* / *Delete step* and *Deselect*; every tool has *Undo* and *Panel*; checkboxes stand in for held keys (*Steady* or *Square* for Shift, *From the centre* or *Move everything* for Alt) and turn grid snap on or off. *Done* puts the tools away. Without the hub the tools work as before, with their explanations in their names.

### Editing curves

- **Node curvature**: select a node and use the *Curvature* slider (0% = sharp corner, 100% = fully smooth), or choose *Sharp*, *Smooth* or *Free handles*. Double-click a node to toggle sharp/smooth.
- **Bézier handles**: drag the round knobs next to a selected node. Handles stay mirrored; hold **Alt** to break them.
- **Segment bend**: drag the ◆ in the middle of any segment to bow it into an arc (or use the *Bend* slider).
- Double-click the line to insert a node. Right-click a node to delete it. **Delete** removes the selected node or step. **Ctrl+Z** undoes (see *Undo* below).
- Drag one end of an open path onto the other end to join them into a loop (or tick *Closed loop*).
- Closed shapes have a green start marker: drag it to choose where on the loop tokens begin.
- *Make editable curve* converts any shape (circle, square, star, spiral…) into free nodes.

### Undo

Each animation keeps its own edit history: the panel's **Undo** button (at the end of the tabs) takes back the
selected animation's last change. With the Kostis's Flying Paths hub, your edits are also steps of the family's one history (with painted
hints, particles, patrols…): **Ctrl+Z** on the animator's controls undoes whatever came last, and the hub's
*History* window lists every step. The two never undo the same edit twice. Deleting an animation in the panel can be
undone the same way (with the hub), and once it is back, the next Ctrl+Z undoes the edit you made before deleting it.
Two GMs editing the same animation at the same moment never undo each other's edit. Animations other modules make and delete (patrol walks, casts) leave nothing in
either history.

With the hub, *Play on selected*, *Assign selected* and the template gallery use the tokens you had selected before
opening the animator's controls (Foundry lets go of the selection when you switch controls).

## Steps

Every shape is a **step**. Tokens run the steps in order, linked automatically. Per step you can set:

- **Laps** (closed shapes, fractions allowed) or **passes** (open paths; each extra pass goes back the other way)
- **Reverse direction**, **start point**
- **Speed ×**, a multiplier on the animation speed
- **Wait after**, a pause in seconds
- **Arrive by**: travel or teleport from the previous step
- Its own **facing** override

## Homing legs and following a token

A **homing leg** has no fixed geometry. It is aimed when you press Play and re-aimed on every frame:

- **Flies to**: a token you have targeted (T; *Target number* picks the 1st, 2nd, 3rd… target), back to its start, to the anchor token, or to one specific token (*Pick the token on the map*).
- **Curve %** bows the flight to one side (negative values bow to the other side), and **Stop short** halts that many squares before the destination (a melee lunge).
- Chain legs to ricochet from target to target. Symmetry copies spread across your targets and fan out to alternating sides, so the copies in a volley don't overlap.

**Start → Follow a token** makes the whole drawing travel with a token: orbits stay centred on it when it moves. Choose *the first token I target* or a specific token (*Pick on map*). When an animation both follows the first target and has homing legs, the legs strike your *other* targets, so you can target the ally to circle first and then the enemies.

## Motion

- **Speed** in squares/s, scene units/s or pixels/s. Movement along curves is arc-length exact.
- **Easing**: smooth acceleration from every stop and deceleration into every stop (start, waits, teleports, end).
- **Looping**: once, loop or back-and-forth; any number of cycles (0 = forever); optional pause between cycles. If the end isn't joined to the start, choose travel or teleport back.
- **Start**: *on the drawn path* (travel or teleport to its start), or *relative to each token*, where the path's shape is carried along so it starts wherever each token stands.
- **Finish**: stay at the end, travel back, or teleport back.
- **Several tokens**: together, one after another (delay), or *spread evenly* (exact equal spacing around a loop).
- **Rate** slider (bottom bar): live speed multiplier for running tokens, applied without any jump.

## Height & bounce

Any step can add vertical motion: **Arc** (one thrown arc), **Hops** (equal jumps), **Drop & bounce** (falls, then bounces lower and lower until it settles), **Skip** (stone skipping: each hop shorter and lower), or **Hover** (gentle bobbing). On a waypoint, the effect plays out during its wait, so an item can drop and bounce in place.

Height is shown by growing the token, lifting it up the screen and drawing a shadow on the ground. The elevation readout shows the live height. All of this is adjustable under *Motion → Height effects*.

## Symmetry (kaleidoscope)

The **Symmetry** tab copies the whole animation up to ×50 around the token, the path's centre or a chosen point:
- **Radial** spaces copies evenly: ×2 is the opposite side, ×3 is every 120°.
- **Kaleidoscope** mirrors every other copy.

The map shows the pattern live as you drag the slider.

Copies are **real tokens**, created when the animation plays, so each can be targeted, damaged and tracked on its own. Independent copies have their own hit points. They follow the same motion, facing and height effects. Pause and stop act on the whole group. Changing the copy count while playing adds or removes copies instantly. Copies are removed when the animation stops, unless *Keep copies after stopping* is ticked. Creating copies needs permission to create tokens (normally the GM): when a player who may not create tokens plays a
kaleidoscope, the GM's client makes the copies for them (through the Kostis's Flying Paths hub; without the hub the
player is told the copies need that permission).

## Facing

- **Static**: keeps the facing it started with.
- **Follow path**: faces the travel direction, with adjustable turn smoothing.
- **Turn with path**: keeps the starting facing but turns exactly as much as the path turns. Circling slowly spins the token the same way.
- **Spin**: rotates at a fixed speed in °/s.
- **Fixed angle**.
- **Face centre**: faces the current shape's centre.
- **Face point**.
- **Face token**: tracked live.
- **Smart target**: always looks at the nearest, farthest, most wounded or least wounded token among enemies, allies, player characters, anyone, or your own picked group, with an optional range.

Set which way your token art faces, an angle offset, a max turn speed (heads swing smoothly to new targets), a reverse flag and an optional sway. Any step can override the animation's facing.

Tokens with *Lock Rotation* enabled in their token settings won't visibly turn. The panel warns you.

## Playing

- **Play** uses the assigned tokens, or the selected tokens if none are assigned. **Selected** plays on the selection only.
- **Stop** has three modes: stop here, stop and return to the start, or stop and jump to the end. **Restart** starts over.
- **Preview** runs the module's mascot, a small winged comet, along the animation on the map without moving any token. It looks the same whichever token is selected, runs at the panel's **Rate**, flies homing legs at your current targets and shows one mascot per symmetry copy.
- **Token HUD**: the route button opens a palette with play, pause and stop for that token's animations. Right-click it to open the panel focused on that token.
- **Who can play it** (Tokens tab): players who may play animations (the default: the world setting *Players can play animations*, or with the hub its permission, see [Permissions](#permissions)), anyone who owns the token, only chosen players, or only the GM. Players always play on tokens they own, from the token's HUD, at whatever they have targeted. The GM can play everything.
- **Hotbar macros**: drag an animation from the panel's list (the grip at the left of its row) onto the macro hotbar. The macro plays it on the selected tokens, or on its own tokens when none are selected. It finds the animation by name on other scenes. Templates work the same way (see below).
- Dragging a playing token by hand stops its animation. You can turn this off in the module settings.

## Templates

The **template gallery** (the shapes icon in the panel, or *Templates* in the Token HUD) holds ready-made animations: movement, loops and orbits, bounces and height, kaleidoscope patterns, behaviours such as a sentry that watches the nearest enemy, and **attacks**. Each card shows a live thumbnail of the real path.

**Attacks**: orbiting orbs, blade storm, spinning shields, orbit & strike, homing hammer, hammer barrage, boomerang, magic missiles, arrow volley, ricochet chain, lobbed fireball, meteor strike, dash strike, pounce and shockwave ring. Select the token(s) that do the moving (the orb, the hammer, the creature), target (T) the token(s) they fly at, then press **Apply**. Orbits circle the first token you target and follow it around.
- **Apply** adds the template, assigns the selected tokens and plays it in one click.
- **Add** places it on the scene to edit first.

Save any animation as **your own template** (book icon in the panel header). Templates are stored in grid squares, so they fit any scene, and they appear under *My templates*.

- **Edit** (your templates) places the template on the scene and opens it in the editor with its path visible (the gallery closes). A bar at the top lets you **Save to template** once you're happy.
- **Customize** (built-ins) gives you an editable copy you can save as your own (the gallery closes too; Apply keeps it open).
- Apply and Edit need permission to change the scene (normally the GM), or with the hub the permission to draw animations: when you don't have it, the gallery says so.
- **Hotbar**: drag a card (the grip next to its name) onto the macro hotbar. The macro applies the template to the selected tokens and plays it.

**Template files**: *Export all* saves your templates to a `.json` file, to keep or to take to another world. Tick the box next to a template's name to export only the ticked ones (the button then says *Export 2*, and so on). *Import* asks for a file and adds its templates under *My templates*. Each one is checked first: anything that isn't a template is skipped, and a name that is already taken gets " (2)". An animation exported from the panel can be imported as a template too.

**Whose templates are**: each saved template remembers who saved or imported it, and its card says so (*Saved by …*). Templates saved before 1.6.0 are the GM's. The GM saves, imports, changes and deletes any template. Without the hub, only the GM does. With the hub, players allowed to draw animations (see [Permissions](#permissions)) have **their own templates**: they save the animation they're editing as a template, update and delete their own, and import template files (each template becomes theirs). The panel and the gallery offer *Save as template*, *Save to template*, *Delete* and *Import* only where you may use them. Templates are a world setting, so the GM's client saves a player's, after checking them: a player has at most 50 templates, each as big as one of their animations may be (40 steps, 400 points in a path).
- Relative animations show faint outlines where each assigned token will actually run them, and **Move path to token** brings the drawn path to the token.

## Transform

The *Transform* row in the Path tab rotates (±15°, 90°) or scales (±10%) the selected step, or the whole animation when no step is selected.

## Import and export

Export and import animations as JSON (the panel header and the list's import button). The template gallery saves and reads template files (see [Templates](#templates)).

## Permissions

Without the *Kostis's Flying Paths* hub, the animator is the GM's: only the GM opens the panel and its controls, and the world setting *Players can play animations* lets players play animations on tokens they own.

With the hub (1.4.0 or later), the GM decides on the hub's Permissions page: **Configure Settings → Kostis's Flying Paths → Who may do what**, or **Who may do what** in the family launcher. For each permission, pick who may (players, trusted players, assistant GMs, or only the GM), and give any player their own yes or no. GMs may always do everything.

- **Play animations on their tokens**: players play, pause and stop animations on tokens they own, from the Token HUD, the panel or a hotbar macro. It starts as the world setting *Players can play animations* says. Each animation's *Who can play it* (Tokens tab) still applies on top.
- **Draw and change their own animations**: players get the animator's controls and panel, in a *My animations* view. They see only the animations they made, and can create new ones, draw with every tool, change all their settings, apply and customize templates, save their own templates, duplicate and delete their own. Undo, Ctrl+Z and History work for their changes. The GM sees and changes everything. Only the GM chooses who else may play a player's animation, and changes other people's templates. It starts as only the GM.

Players may not write a scene's data, so the GM's client saves their animations: **a GM must be connected** while they draw. The GM's client checks every change: the player must have the permission and own the animation, and an animation of theirs may have at most 40 steps, 400 points in a path (2000 in all) and 12 kaleidoscope copies (the token included). Shapes are kept within reach of the scene, and they can only add tokens they own.

**Hotbar macros** are script macros. A player needs Foundry's *Use script macros* permission to make one (they are told if they don't have it). From Foundry 14.371, a script macro a player writes may also need the GM's approval before it runs.

## Macro API

```js
// Play by name or id on the selected tokens at double speed
KAA.play("Patrol", canvas.tokens.controlled, {rate: 2});

// Pause / resume / stop ("here" | "origin" | "end")
KAA.togglePause(canvas.tokens.controlled);
KAA.stop(canvas.tokens.controlled, {mode: "origin"});
KAA.stopAll();

// Change speed live, query status
KAA.setRate(token, 0.5);
KAA.status(token);   // {playing, paused, progress, cycles, ...}

// Manage animations
KAA.animations();                     // all animations on the viewed scene
const lap = await KAA.createAnimation({name: "Lap", steps: [{shape: {type: "ellipse", cx: 1000, cy: 800, rx: 300}}],
  motion: {loop: "loop", speed: 2}});
await KAA.updateAnimation(lap.id, {motion: {speed: 3}});
KAA.assign("Patrol", canvas.tokens.controlled);
KAA.openPanel();
KAA.openGuide("templates");          // the guide, at a page (and {search: "…"})

// Templates
KAA.applyTemplate("Drop & bounce", canvas.tokens.controlled);
KAA.applyTemplate("Homing hammer", [hammerToken]);   // flies at the tokens you have targeted
KAA.applyTemplate("Homing hammer", [hammerToken], {targets: [goblin.id]});   // or at explicit targets
KAA.templates();                      // built-in + your own
KAA.selectedTokens();                 // the selected tokens (with the hub, the ones it remembers): what hotbar macros use
KAA.openTemplates();
KAA.editTemplate("Orbit & strike", {tokens: canvas.tokens.controlled});   // put it on the map to edit by hand

// Paths for other effects to follow
KAA.track("Lap");                     // the drawn path as polylines, in travel order: [{points, closed, length, stepId}]
KAA.draw(lap.id, "freehand");         // start drawing on an animation with a tool (pen, freehand, rect, ellipse…, edit)
KAA.draw(lap.id, "edit", {panel: false, onDone: () => reopenMyWindow()});   // map tools only; told when editing ends
KAA.setSmooth(lap.id, 0);             // every point a sharp corner (1: all round); shapes become editable paths
```

`KAA.play(anim, tokens, {targets})` also accepts explicit targets (a GM acting for a player, a macro).

The same object is available as `game.modules.get("kostis-actual-animator").api`.

## Kostis's Flying Paths

The animator is part of the **Kostis's Flying Paths** family. With the *Kostis's Flying Paths* hub enabled (1.4.0 or later) it appears in the family launcher, its tools get guides and hover cards, its edits join the family's undo history, and the GM can let players play and draw their own animations ([Permissions](#permissions)); the other members build on it: *Kostis's Particle Effects* flies its orbs and missiles along animator templates and paints its effect walls along animator paths, and *Kostis's Auto-Patrol System* turns its generated patrol routes into animator animations. The animator works fine on its own as well. Hooks `kostis-actual-animator.started` and `kostis-actual-animator.stopped` fire on play and stop, and
`kostis-actual-animator.editDone` ({animId, tool}) when an edit started with `KAA.draw` ends (the user leaves the
animator's controls, presses the guide's *Done*, or changes scene).

For other modules: `KAA.createAnimation`, `KAA.updateAnimation` and `KAA.deleteAnimation` take a `sceneFlags` option (your module's scene flags, written in the same scene update). Changes made through the API are not steps of the family's history (record your own), and deleting through the API keeps no undo.

## How the precision works

The token's database position is not updated while it moves. Each playback is stored once on the token as a start time (in server time) and a speed. Every client then computes the identical, exact position from that each frame and draws the token there directly, at sub-pixel accuracy, the same way Foundry's own token animation renders. Paths are traced to within 0.05 px, and constant speed is guaranteed by arc length.

What this means in practice:

- Movement is perfectly smooth and in sync for everyone, with no network traffic while tokens move. Players who join or reload mid-animation see it in the right place.
- Grid, snapping, walls and movement costs never affect the path. Vision and lights follow the token.
- When a run ends or you stop it, the final position is saved once. The database stores whole pixels, so that is within 0.5 px of the exact end point.
- Region behaviours that trigger on movement (for example "on enter") only see the start and end positions, not the path in between.
- Height is visual: the stored elevation and scale never change, so nothing is left lifted after a stop.
- The module's own bookkeeping (starting, pausing, stopping, spawning and removing copies) is kept out of Ctrl+Z, so undo only reverts your own token moves. In the animator tools, Ctrl+Z undoes path edits.
- Copies deleted on purpose (for example, destroyed in combat) never come back. Any copy that ends up without a running original is cleaned up by the GM automatically.

## Translations

Every text the animator shows is in `lang/en.json`. Translations are welcome: copy it to `lang/<language>.json`, translate the texts (keep the keys and the `{values}`), and send it as a pull request or in [Discussions](https://github.com/kostis-vtt/kostis-actual-animator/discussions).
The guide's pages are in `manual/en/`: a translation copies them to `manual/<language>/` (keep the file names and the
`data-manual` links; English is shown for any page left out).

## Support

Found a bug? [Report it](https://github.com/kostis-vtt/kostis-actual-animator/issues/new/choose). For questions, ideas, or to show what you made with it, head to [Discussions](https://github.com/kostis-vtt/kostis-actual-animator/discussions).

These modules are free. If you enjoy them, you can support their development on [Ko-fi](https://ko-fi.com/xgpro).

## Licence

MIT: see [LICENSE](LICENSE).

## Development

The tests run with plain Node, with Foundry mocked: run each file in `tests/` with `node` (for example
`node tests/integration.test.mjs`). Some load Handlebars and PIXI from a local Foundry install: set `FOUNDRY_APP` to its `resources/app`
folder if Foundry isn't installed in `C:/Program Files/Foundry Virtual Tabletop`. The family's other modules are
expected in folders next to this one.

To release a version: set it in `module.json`, add a `## <version>` section to `CHANGELOG.md`, commit, and push a tag
`v<version>`. GitHub Actions builds `module.zip` and publishes the release. The manifest URL of the latest version is
`https://github.com/kostis-vtt/kostis-actual-animator/releases/latest/download/module.json`.
