---
name: 4AM Casino — Zeus
description: Private poker tables with a Zeus account interface and an immersive lounge.
colors:
  primary: 'oklch(62.3% 0.214 259.815)'
  primary-deep: 'oklch(54.6% 0.245 262.881)'
  canvas: '#ffffff'
  surface: '#f7f7f7'
  border: '#ebebeb'
  ink: '#171717'
  muted: '#707070'
typography:
  body:
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif'
    fontSize: '14px'
    lineHeight: '20px'
  title:
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif'
    fontSize: '24px'
    fontWeight: 600
rounded:
  control: '10px'
  panel: '16px'
  sidebar: '24px'
spacing:
  small: '8px'
  medium: '12px'
  panel: '20px'
  section: '24px'
components:
  sidebar:
    backgroundColor: '{colors.surface}'
    rounded: '{rounded.sidebar}'
    padding: '12px'
    width: '260px'
  panel:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    rounded: '{rounded.panel}'
    padding: '20px'
---

# Design System: 4AM Casino

## Overview

**Creative North Star: "Zeus around the table"**

Use the official Zeus UI design system selected by the user at myzeusui.com:
light or dark canvas, neutral panels, Inter typography, blue actions, and a floating icon
sidebar. Poker remains the content. The immersive 3D lounge uses the same action
language in transparent widgets over its night scene.

**Key Characteristics:**

- Zeus light and dark appearances, selected with the official theme control and saved on the device.
- Compact navigation that expands to show names and real tables.
- Actual account data, honest empty states, readable gains and losses.
- A full viewport for the 3D world, independent of the control state.

## Colors

The normative palette comes from `@zeus/tokens` 0.2.3. `zeus.css` bridges existing
slate and indigo utility names to the neutral and blue palette. Primary colors in
the frontmatter retain the source OKLCH values. Emerald means positive results,
rose means losses or a fold, and amber means committed chips or blind positions.
Small text on neutral panels uses a darker muted tone in light mode and a lighter muted tone in dark mode.

The 3D environment retains its night scene and glass controls in either application appearance.
Card faces stay white for recognition; card-back colorways and four-color suits remain player preferences.
The device preference is applied before the app renders and is independent of server profile preferences.

## Typography

Inter is self-hosted and used for both headings and body copy. The official Zeus
SDK supplies control metrics; use tabular numbers for chips, timestamps, and
charts. Keep labels in normal sentence case. Card ranks and cryptographic hashes
retain their appropriate card and monospace treatments.

## Layout

The desktop sidebar floats twelve pixels from the viewport edges. It is sixty
pixels wide as an icon rail and expands to the width recorded above. Its width is
persisted. Below 768 pixels, a keyboard-accessible navigation drawer replaces the
rail. Search uses the same destination list, including settlement and settings.

Account panels use a responsive grid with zero minimum column widths to prevent
long content from pushing the viewport wider. The lobby is checked down to 320
pixels. The 3D world always occupies the dynamic viewport; its floating controls
never reserve a page track or resize the canvas.

Public pages inherit the same Zeus controls and typography. Landing-page
composition, example-media rules, and responsive behavior live in its
[surface brief](apps/web/.impeccable/surfaces/apps-web-src-pages-landing-landingpage-tsx.md)
rather than changing the account interface's density or navigation.

The administration workspace is a separate shell: a 240px sidebar (210px below
1200px), a bounded content area, and section links for tournaments and earnings,
overview, dues, rooms, users, requests and platform settings. Below 900px navigation
moves above the content; below 600px all seven destinations remain visible in a two-column grid.
Tables scroll inside their own positioned container rather than widening the page.

Tournament operations extend this same account and administration layout. Published
terms use divided fact rows; earnings use wrapping totals above bounded tables.
The public watch surface pairs the table and completed-hand review with a supporting
column, then stacks them on small screens. Its measurements and responsive steps
belong to the [arena surface brief](.impeccable/surfaces/agent-arena.md).

## Elevation & Depth

Use Zeus tonal surfaces with restrained shadows on navigation and raised
controls. Selected navigation uses the official blue gradient and inset highlight.
Keep ordinary account panels quiet. Glass controls use a translucent dark backing,
a subtle border, and a stronger fallback for reduced transparency.

## Shapes

Controls are softly rounded; panels have broader corners, and the floating
sidebar has the broadest corners. Preserve actual playing-card proportions and
round status chips only where their meaning calls for a badge.

## Components

### Shared controls and navigation

Use `Button` and `InputBase` from `@zeus/ui/base` through the shared adapters.
Preserve native form submission, disabled state, keyboard focus, and accessible
names. Icons in the shared sidebar and settings navigation use Remix Icon.
The navigation supports collapse, search, active routes, account status, and a
mobile focus trap. Links from a live table open account destinations separately.

### Charts

Use the actual Zeus `ChartCard` and `ChartLegend` around the existing Recharts
plots. Winnings are cumulative chips with a visible zero line and a domain that
includes losses. Never substitute sample history. Include period filters,
explicit empty states, and an accessible data table. Respect reduced motion.

### Platform administration

Keep settings inline, with the current value beside the editable percentage,
explicit application scope, a whole-chip example, and an audit table. Save and
reload states must show whether another session changed the underlying value.
Use semantic secondary text tokens in custom CSS so both themes retain contrast;
selected blue options use tinted blue explanatory text. Neutral admin panels use
14px corners and 24px padding (18px on mobile), while shared controls retain Zeus
SDK geometry and interaction states.

The admin commission chart is a fixed 14-day SVG bar chart with real daily values,
a visible zero baseline, UTC date labels, an explicit empty state, and an accessible
daily-amounts table. No animation is needed for this operational snapshot.

### Tournament operations

Keep published terms, explicit consent, approval state and recording state visible
beside the relevant controls. Use native labeled fields, shared Zeus buttons,
semantic secondary text and tabular chip amounts. Financial tables retain separate
play and settlement columns, signed values and descriptive captions. Filters wrap;
review and receipt forms stay inline. Public watching separates the current table
from the selected completed hand and its decision controls. Sponsor disclosure and
external-link labels remain readable in both appearances. Reuse the shared playing
cards and neutral panels; this surface establishes no separate visual identity.

### Playing cards

Use `PlayingCard` everywhere, including marketing. Face-up and face-down cards
have image roles and accessible names; invisible spacing slots stay out of the
accessibility tree. Use dark text on bright blind badges.

### 3D midnight lounge

The 3D table uses teal wool felt, a walnut floor, brass window frames, warm perimeter
lamps, and a quiet city backdrop. Keep the space above the entire playing surface
open: no ceiling meshes, chandeliers, floating decoration, or pot labels across the
board in overhead view. Both runouts have equal-size, separate rows; private and
public opponent cards rest at their own places on the felt.

Characters sit on a cushion at 0.61 with hips at 0.73, bent thighs/knees, and grounded
boots. Upper-body gestures pivot at the pelvis. Chairs retain their canonical room
positions and orientation for every viewer; they never follow a gesture. Standing,
the chair aisle, walking, turning, and sitting are separate movement stages. Leg
IK keeps the soles grounded and the stride follows distance travelled. Gestures
layer on the current posture, with a short blend when interrupted; they cannot
move the character off its walking path. Targeted effects share a visible wind-up,
flight/contact, recoil, and recovery timeline. Reduced motion settles movement
immediately and keeps interaction feedback.

The room perimeter contains a TV wall, drinks counter, sofa corners, a dance area,
and a city-view spot. Use click/tap destinations around fixed furniture; reserve
dragging for the camera. A destination ring shows where the player is going. A
break reserves the seat and chips; a live, unfolded hand delays departure. Return
and choosing an empty chair use the same approach and sitting stages. Reactions
remain available to unseated members.

The TV has a real video surface, an original silent ambient loop, a public table
channel, and local-file playback. Label playback as local to the device. Keep
play/pause, mute, volume, seeking, fullscreen, recovery, and closing accessible.
Honor reduced motion and pause hidden playback.

Card and chip places belong to the felt, independently of the wider seating
layout. Both runouts, public opponent cards, and the viewer's private cards must
remain clear of the rail and chip stacks from all nine seats. The large-card
viewer and shared 2D controls remain available.

The 3D world fills the entire dynamic viewport. Header, navigation, cards, and
actions float as compact translucent glass widgets; no page track or opaque
full-width band reserves space for UI. Empty space between widgets passes input
to the canvas. Use the glass backing on a pseudo-element where a widget contains
fixed dialogs, so blur cannot trap those dialogs inside its bounds. Readability
comes from pale text, a restrained translucent dark backing, and a stronger
fallback for reduced transparency or unsupported backdrop filtering.

Keep the HUD concise. One header row holds the way back to 2D, the table name and
blinds, Chips, voice, chat, and the Table menu. One status pill says whose turn it
is, the clock, the street, and the pot; do not repeat the pot elsewhere in the HUD.
One rail holds the camera, reactions, and the lounge, plus return-to-seat while
away. Anything used less than once a hand (character, players, TV, sound, clear
view, help) belongs in the Table menu or on the object itself in the room, never
as another always-visible control. The camera is a single button that steps
through the views that fit where the player is; double-click on empty space
returns to the chosen view.

The card widget collapses on its own. Hide empty idle card placeholders. A
clear-view control hides the HUD and leaves a keyboard-accessible restore button;
Escape also restores it. Poker turns, unanswered ready checks, run-it-twice
prompts, and private-card offers restore required controls. The canvas never
resizes when these controls change. On phones the camera projection is offset,
with easing, so the table sits in the space between the header and the dock;
the card widget is a single line above the actions, touch devices hide keyboard
hints, and the bounded overlay scrolls internally. Account and table dialogs keep
the full viewport available for focus and scrolling.

The felt shows the state of the hand. Cards use large indices and follow the
card-back and four-colour preferences; the viewer's own cards stand towards the
camera. Chips use the 2D tier colours, slide in with the bet, sweep to the pot
when a street closes, and are pushed to the winner. Name tags carry the stack and
the last action; dealer and blind markers sit on the felt; a ring under the acting
player drains with the clock and turns red in the last seconds. Tags and callouts
keep a readable screen size, stay inside the screen edge, and are hidden in
overhead view. Objects in the room are the buttons: hover shows a hint and a ring,
and a tap on the cards, the board, the pot, a player, the viewer's own character,
the TV, the bar, the sofa, or a free chair acts on it.

The lounge perimeter uses a layered city skyline with instanced lit windows,
walnut portal frames, upholstered wall alcoves, brass sconces, and illuminated
bar shelves. Warm local lights distinguish seating and the drinks counter;
cool city fill and a soft warm table key keep characters and cards readable.
Only the main key casts realtime shadows. No new furniture enters the walking
lanes or playing area.

After taking a break, WASD and arrow keys steer relative to the camera while the
world has focus. Releasing keys, focusing UI, opening a decision prompt, switching
windows, or losing connection stops steering. Chair exits finish before direct
movement takes over. Swept floor checks slide along obstacles; diagonal movement
uses the same speed as forward movement. Reduced motion keeps direct steering
continuous while disabling gait flourishes. Click destinations and return-to-seat
hand control back to the path planner. Shared movement coalesces to four updates
per second and includes the final stop; authoritative server corrections remain
in charge of occupied arrival spots.

## Do's and Don'ts

- Do use the installed Zeus SDK and tokens for shared application controls.
- Do preserve native forms and all existing poker actions during visual changes.
- Do show real account data and readable negative chart values.
- Do keep the world canvas stable when controls appear, collapse, or hide.
- Keep appearance choices limited to Zeus light and dark; do not restore cyber overrides.
- Don't let UI typing steer the character.
- Don't put scenery or HUD labels across the overhead card area.
