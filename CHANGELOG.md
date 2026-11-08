# Changelog

The module got its own repository at version 1.4.0; the entries before it are summaries.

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
- The launcher's "Draw a path" is for the GM only; the template gallery redraws once when the selection changes, not
  once per token.
- The animator's own token updates carry the hub's "not for Ctrl+Z" option; with the hub, its guard keeps them out of
  the history (the animator still guards them itself without the hub).
- For other modules: `sceneFlags` (their scene flags, written in the same update as an animation) on create, update
  and delete; API changes are not family history steps.
- Removed unused code.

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
