# Changelog

The module got its own repository at version 1.4.0; the entries before it are summaries.

## 1.6.1

- A guide to the animator, in the game and searchable: 22 pages from getting started to macros (the panel, every
  drawing tool, changing paths, steps, timing, facing, height, kaleidoscope copies, targets and homing, playing,
  templates and their files, hotbar macros, players and permissions, undo, settings, the other modules,
  troubleshooting). With the Kostis's Flying Paths hub it is the animator's chapter of the family's guide; without the
  hub it opens in a window of its own, with its contents, a search box (Ctrl+F in the window) that lights every match,
  and Previous / Next (or Enter) to step through them.
- It opens at the page for what is in front of you: the new *?* button in the animator's scene controls (at the tool
  in use), *Guide* in the panel's top bar (at its tab, or the selected step), *Guide* in the template gallery, and
  with the hub the *?* of each tool's guide at the bottom of the screen. `KAA.openGuide(section, {search})` opens it
  from a macro.
- The pages are `manual/en/*.html`: a translation adds `manual/<language>/` (English is shown where a page isn't
  translated).

## 1.6.0

- With the Kostis's Flying Paths hub (1.4.0): every tool shows a guide at the bottom of the screen while in use, and
  the same text as its hover card: what each click, drag, right-click, double-click and key does, with buttons and
  checkboxes for everything a key does (finish, close or discard a path, take back a point, delete or deselect, undo,
  Shift and Alt as checkboxes, grid snap), so everything can be done with the mouse alone. Without the hub nothing
  changes.
- With the hub, edits are also steps of the family's undo history: Ctrl+Z on the animator's controls undoes whatever
  came last (an animator edit or another module's step), and the History window lists them. The panel's Undo and the
  family history never undo the same edit twice. Deleting an animation in the panel can be undone.
- Deleting an animation no longer keeps an undo nobody could reach, and temporary animations (patrol walks) no longer
  push your own edit history out.
- With the hub, Play on selected, Assign selected and the template gallery use the tokens you had selected before
  opening the controls (Foundry lets go of them).
- The launcher's "Draw a path" is for the GM (and, with the permission, players who may draw); the template gallery
  redraws once when the selection changes, not once per token.
- The animator's own token updates carry the hub's "not for Ctrl+Z" option; with the hub, its guard keeps them out of
  the history (the animator still guards them itself without the hub).
- For other modules: `KAA.poseAt(token)` (where a playing token is now, also on a scene this client isn't showing);
  `sceneFlags` (their scene flags, written in the same update as an animation) on create, update
  and delete; API changes are not family history steps. `KAA.draw(anim, tool, {panel: false, onDone})` edits on the
  map without opening the panel, and says when the edit ends (`onDone`, and the hook `kostis-actual-animator.editDone`).
- *Pick on map* closes the panel while you click on the map (it was minimized, which in Foundry v14 is a blank bar)
  and opens it again just as it was. Clicking where there is no token says so, and right-clicking the map cancels a
  pick (with or without the hub). *Click tokens on map* and the target group's button turn into *Done picking* while
  you pick, and the instructions name that button first.
- *Edit* and *Customize* in the template gallery close it as the editor takes over (*Apply* keeps it open). When you
  can't change the scene, the gallery says why *Apply* is greyed out.
- Players aren't offered the panel or the templates in the family launcher unless the GM lets them draw. A player who may not create tokens gets
  their kaleidoscope copies from the GM (through the hub); without the hub they are told why there are none.
- The panel has *Help* and, with the hub, *History* at the top, and *Undo* at the end of the tabs, as the family's
  other windows. The animator's windows and dialogs stay dark with Foundry's light theme (they were muddy, their
  borders gone), tabs show a focus ring for the keyboard, and icon-only buttons have labels for screen readers.
- Ctrl+Z after bringing back a deleted animation undoes the edit made before the delete (it undid an older, unrelated
  step), and two GMs editing an animation at the same moment can't undo each other's edit.
- The animator keeps its own token operations out of Ctrl+Z unless the hub's guard is really there (not only because
  the hub is enabled), through libWrapper when it is active (now recommended).
- The ground shadow of a lifted token is drawn once and only scaled and faded as it moves (it was redrawn every frame).
- Saving an animation no longer redraws the Scenes sidebar on every client.
- Removed unused code.
- Permissions, with the hub (1.4.0): the GM decides on the hub's Permissions page who may **play animations on their
  tokens** (it starts as the world setting *Players can play animations*) and who may **draw and change their own
  animations** (it starts as only the GM). Players allowed to draw get the animator's controls and panel in a *My
  animations* view: they see and change only the animations they made (animations now remember who made them), with
  every tool, Undo, Ctrl+Z and History. The GM's client saves their changes after checking them (their permission,
  that the animation is theirs, at most 40 steps, 400 points in a path and 12 kaleidoscope copies, shapes within
  reach of the scene, only tokens they own); the GM keeps choosing who else may play them. When the GM takes the
  permission back, the player's panel closes. Without the hub nothing changes (only the GM draws). The Enter key that
  finishes a path now works for those players too.
- Template files: the gallery's *Export all* saves your templates to a `.json` file (tick templates to export only
  those), and *Import* adds the templates of a file, checked first. A name already taken gets " (2)".
- Players' templates, with the hub: a saved template remembers who saved or imported it, and its card says whose it
  is (older templates are the GM's). Players allowed to draw save the animation they're editing as a template, update
  and delete their own, and import template files (each template becomes theirs). The GM's client saves them after
  checking them: the permission, that the template and the animation are theirs, at most 50 templates each, each as
  big as one of their animations may be. The panel and the gallery offer these only where you may use them. The GM
  can still do everything. Without the hub nothing changes (only the GM).
- Every text the animator shows is now in `lang/en.json`, so the animator can be translated (the English is
  unchanged). Translations are welcome.
- Hotbar macros: drag an animation from the panel's list, or a template card from the gallery, onto the macro hotbar.
  The macro plays it (or applies the template) on the selected tokens. `KAA.selectedTokens()` gives the tokens they use.

## 1.5.0

- `KAA.editTemplate` opens a template on the map for editing (Kostis's Particle Effects uses it to shape an effect's
  motion by hand), and `KAA.setSmooth` turns every point of a path into sharp corners or round curves.
- A plain rectangle keeps its exact corners when it becomes a path.
- The panel: choosing a facing or start-and-finish tile no longer makes it jump to the first tile; it no longer
  redraws under an open dropdown; it steps aside while you pick a point or token on the map (back as soon as you have,
  or with Escape); it can be made much smaller (icon tabs, a narrower list) and opens where and as big as you left it.

## 1.4.0

- Who can play an animation (Tokens tab): the world setting, anyone who owns the token, chosen players, or only the GM.
  Players play from the HUD of tokens they own.

## 1.3.0

- Other modules can read an animation's drawn path (`KAA.track`) and start a drawing tool on it (`KAA.draw`): effect
  walls in Kostis's Particle Effects are drawn along animation paths.
- Facing smoothing is measured in pixels; undo keeps the 50 most recently changed animations.

## 1.2.0

- Homing legs that strike targets, following a token, the Attacks templates and the preview ghost.

## 1.1.0

- Symmetry copies are real tokens, height (lift), and moving a token by hand while it animates.
