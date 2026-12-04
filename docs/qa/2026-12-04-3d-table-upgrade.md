# 3D table upgrade — local follow-up

Local on `feat/3d-lounge-upgrade`. Nothing here is deployed to 4amcasino.com.

## What changed

**Concise controls.** The 3D page showed about fifteen controls in three top bars, a pot
readout and a toolbar. It now has one top row (back, table, Chips, voice, chat, menu), one
status pill (whose turn, clock, street, pot) and a three-button rail (camera, react, lounge).
Sound, players, TV, character, help and hide-controls live in the Table menu. The camera is
one button that steps Seat, Close, Top, Side (Room and TV when you are away from your chair).

**Phone.** One header row instead of four. Your cards and the board sit in one line above
the actions. The camera projection is shifted so the table is framed in the space the dock
leaves free (`frameTable` in `Table3DPage.tsx`), and name tags at the screen edge slide
inwards on their anchor. On touch devices the keyboard hints are hidden and the raise amount
sits beside its slider.

**The table.** `tableModel.ts` builds the table as furniture: padded rail, brass trim, betting
line, printed felt, pedestals. `props.ts` owns everything on the felt: large-index cards
(following the card-back and four-colour preferences), tiered striped chips, dealer and blind
markers, name tags with stack and last action, the turn-clock ring and the callouts. All
geometries, materials and textures there are built once and flagged `userData.shared`, so a
table update no longer redraws them and `disposeObject` leaves them alone.

**Motion.** Cards are dealt from the deck in deal order; your own stand up towards the
camera. Bets slide in with an arm push, sweep to the pot when a street closes and the pot is
pushed to the winner. `liveliness.ts` makes seated players look at whoever is acting and
rest a hand on the chin while they think. Reduced-motion skips all of it.

**Tap the world.** Hover shows a hint and a ring; tap your cards (enlarge), the board or pot
(closer look), a player (wave, nudge), your character (wardrobe), the TV, bar, sofa or a free
seat. Double-click empty space returns the camera to the chosen view.

## Validation

- Web unit tests: 173 passed, including 8 new ones in `table3dProps.test.ts` (blinds, deal
  order, action labels, chip split, turn clock, gaze, camera stepping, markers inside the rail).
- All-workspace TypeScript checks and the web production build passed. The existing lazy
  Three bundle size advisory remains.
- A local table with five scripted players was played in headless Chromium (software
  renderer) at 1440×900 and 390×844: acting on your turn, reactions, the lounge walk and
  back, Table menu, players, help, wardrobe and all four camera views. Deal, street sweep and
  hover hints were inspected frame by frame from recordings.
- The built app was opened in desktop Chrome on an Apple M4 Pro at 2504×1337 through a
  private tunnel: sign-in, table load and socket connection worked, and the scene held 60 fps
  with no frame over 40 ms across 8 seconds of live play.

Not covered: a physical phone, the feel of the animations on a real GPU beyond frame rate,
voice, and bank flows (unchanged by this work).

## Seen while testing, not changed

- Re-opening a table with the same account in the middle of a hand shows an error toast
  ("no such hand" or "not in commit phase"). It is present on `main` as well.
- The hand result card follows the site theme, so in light mode it is a white card over the
  dark room.

## Screenshots

- [Desktop before](./3d-table-upgrade/before-desktop.webp) · [Desktop now](./3d-table-upgrade/after-desktop.webp)
- [Phone before](./3d-table-upgrade/before-phone.webp) · [Phone now](./3d-table-upgrade/after-phone.webp)
- [Top view](./3d-table-upgrade/after-top.webp)
- [Table menu](./3d-table-upgrade/after-menu.webp)
- [Hardware GPU capture](./3d-table-upgrade/after-gpu.webp)
