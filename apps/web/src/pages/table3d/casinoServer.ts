import * as THREE from 'three';
import type { TablePotSummary, TableSummary } from '@4am/shared';
import type { Avatar3D } from './avatar.ts';
import { buildCharacter, disposeObject, idleCharacter } from './character.ts';
import { loadCasinoProp } from './assets3d.ts';
import { posture, walkPose } from './rigPose.ts';

export interface HostPlayerSnap {
  userId: number;
  displayName: string;
  seat: number | null;
  stack: number;
  sittingOut?: boolean;
}

export interface HostAnnouncement {
  id: string;
  tag: 'CHIP LEADER' | 'LAST POT' | 'BIGGEST POT' | 'HOT STREAK' | 'LIVE POT' | 'FLOOR HOST';
  accent: string;
  headline: string;
  detail: string;
  focusSeat?: number | null;
}

export interface HostBriefing {
  chipLeader: { userId: number; name: string; stack: number; seat: number | null; margin: number } | null;
  lastPot: TablePotSummary | null;
  biggestPot: TablePotSummary | null;
  streak: { userId: number; name: string; seat: number; count: number } | null;
  handsPlayed: number;
  activePot: number;
  announcements: HostAnnouncement[];
}

export const CASINO_SERVER_AVATAR: Avatar3D = {
  c: '#14171f',
  t: '#e8c474',
  head: 'round',
  hat: 'none',
  fx: 'sparks',
  gender: 'male',
  skin: 'tan',
  outfit: 'tuxedo',
  hair: 'short2',
  hairColor: '#1a1715',
  beard: 'none',
  glasses: 'none',
  headwear: 'none',
};

function fmtChips(n: number): string {
  return Math.max(0, Math.round(n)).toLocaleString('en-US');
}

/** Pure derivation of live table intelligence for the patrolling Casino Server & Host Briefing panel. */
export function buildHostBriefing(input: {
  players: HostPlayerSnap[];
  tableSummary?: TableSummary | null;
  activePot?: number;
  allInNames?: string[];
}): HostBriefing {
  const seated = input.players
    .filter((p) => p.seat !== null && p.stack > 0)
    .sort((a, b) => b.stack - a.stack || a.userId - b.userId);
  const top = seated[0] ?? null;
  const second = seated[1] ?? null;
  const chipLeader = top
    ? {
        userId: top.userId,
        name: top.displayName,
        stack: top.stack,
        seat: top.seat,
        margin: second ? top.stack - second.stack : top.stack,
      }
    : null;

  const nameBySeat = new Map<number, string>();
  const nameByUser = new Map<number, string>();
  for (const p of input.players) {
    if (p.seat !== null) nameBySeat.set(p.seat, p.displayName);
    nameByUser.set(p.userId, p.displayName);
  }
  const resolvePotNames = (pot: TablePotSummary | null): TablePotSummary | null =>
    pot
      ? {
          ...pot,
          winnerNames: pot.winnerNames.map(
            (fallback, i) =>
              (pot.winnerSeats[i] !== undefined ? nameBySeat.get(pot.winnerSeats[i]!) : undefined) ??
              fallback,
          ),
        }
      : null;

  const summary = input.tableSummary ?? null;
  const lastPot = resolvePotNames(summary?.lastPot ?? null);
  const biggestPot = resolvePotNames(summary?.biggestPot ?? null);
  const streak =
    summary?.streak && summary.streak.count >= 2
      ? { ...summary.streak, name: nameByUser.get(summary.streak.userId) ?? summary.streak.name }
      : null;
  const activePot = Math.max(0, Math.round(input.activePot ?? 0));
  const handsPlayed = summary?.handsPlayed ?? 0;

  const announcements: HostAnnouncement[] = [];

  if (input.allInNames && input.allInNames.length > 0) {
    announcements.push({
      id: `allin:${input.allInNames.join(',')}:${activePot}`,
      tag: 'LIVE POT',
      accent: '#f08a66',
      headline: `${input.allInNames[0]} is ALL-IN`,
      detail: activePot > 0 ? `Pot at ${fmtChips(activePot)} chips` : 'High stakes on the felt',
    });
  }

  if (lastPot && lastPot.winnerNames.length > 0) {
    const who =
      lastPot.winnerNames.length === 1
        ? lastPot.winnerNames[0]!
        : `${lastPot.winnerNames.slice(0, 2).join(' & ')} split`;
    const handSuffix = lastPot.handName ? ` · ${lastPot.handName}` : '';
    announcements.push({
      id: `last:${lastPot.handId}`,
      tag: 'LAST POT',
      accent: '#63d297',
      headline: `${who} won ${fmtChips(lastPot.pot)}`,
      detail: lastPot.handName ? `Showdown${handSuffix}` : 'Took it down uncontested',
      focusSeat: lastPot.winnerSeats[0] ?? null,
    });
  }

  if (chipLeader) {
    announcements.push({
      id: `leader:${chipLeader.userId}:${chipLeader.stack}`,
      tag: 'CHIP LEADER',
      accent: '#f0c975',
      headline: `${chipLeader.name} leads`,
      detail:
        second && chipLeader.margin > 0
          ? `${fmtChips(chipLeader.stack)} chips (+${fmtChips(chipLeader.margin)})`
          : `${fmtChips(chipLeader.stack)} chips`,
      focusSeat: chipLeader.seat,
    });
  }

  if (streak) {
    announcements.push({
      id: `streak:${streak.userId}:${streak.count}`,
      tag: 'HOT STREAK',
      accent: '#f59e56',
      headline: `${streak.name} on a heater`,
      detail: `${streak.count} pots won in a row`,
      focusSeat: streak.seat,
    });
  }

  if (biggestPot && (!lastPot || biggestPot.handId !== lastPot.handId || biggestPot.pot > lastPot.pot)) {
    const who = biggestPot.winnerNames[0] ?? 'Table';
    announcements.push({
      id: `biggest:${biggestPot.handId}:${biggestPot.pot}`,
      tag: 'BIGGEST POT',
      accent: '#d8b4fe',
      headline: `Record pot · ${fmtChips(biggestPot.pot)}`,
      detail: biggestPot.handName ? `${who} with ${biggestPot.handName}` : `Claimed by ${who}`,
      focusSeat: biggestPot.winnerSeats[0] ?? null,
    });
  }

  if (activePot > 0 && !(input.allInNames && input.allInNames.length > 0)) {
    announcements.push({
      id: `pot:${activePot}`,
      tag: 'LIVE POT',
      accent: '#7cd4e8',
      headline: `${fmtChips(activePot)} in the middle`,
      detail: `${seated.length} players seated · Hand #${handsPlayed + 1}`,
    });
  }

  if (announcements.length === 0) {
    announcements.push({
      id: 'welcome',
      tag: 'FLOOR HOST',
      accent: '#f0c975',
      headline: 'Evening at 4AM Salon',
      detail: seated.length > 0 ? `${seated.length} players at the felt` : 'Take a seat — cards are ready',
    });
  }

  return {
    chipLeader,
    lastPot,
    biggestPot,
    streak,
    handsPlayed,
    activePot,
    announcements,
  };
}

/** Smooth elliptical patrol ring outside all 9 chairs & clear of sofas/bar. */
const PATROL_WAYPOINTS: ReadonlyArray<{ x: number; z: number; pauseSec: number }> = [
  { x: 7.1, z: -4.0, pauseSec: 2.8 }, // Cocktail bar pickup
  { x: 6.5, z: -0.5, pauseSec: 2.2 }, // East VIP aisle
  { x: 5.2, z: 3.55, pauseSec: 3.0 }, // South-East table overlook
  { x: 0.5, z: 4.85, pauseSec: 3.4 }, // South promenade (right behind the felt)
  { x: -5.1, z: 3.55, pauseSec: 2.6 }, // South-West aisle
  { x: -6.5, z: -0.5, pauseSec: 2.4 }, // West VIP alcove
  { x: -4.8, z: -4.4, pauseSec: 2.6 }, // North-West skyline overlook
  { x: 3.6, z: -4.5, pauseSec: 2.2 }, // North-East bar approach
];

/** Builds a gleaming brass cocktail tray with two crystal whiskey/martini glasses. */
function buildCocktailTray(): THREE.Group {
  const tray = new THREE.Group();
  tray.name = 'casino-server-tray';

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd4ad62,
    metalness: 0.88,
    roughness: 0.22,
  });
  const walnut = new THREE.MeshStandardMaterial({
    color: 0x2d1a11,
    roughness: 0.35,
    metalness: 0.08,
  });
  const crystal = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8ff,
    roughness: 0.08,
    metalness: 0.04,
    transmission: 0.65,
    transparent: true,
    opacity: 0.72,
  });
  const whiskey = new THREE.MeshStandardMaterial({
    color: 0xc97324,
    emissive: 0x4e2406,
    emissiveIntensity: 0.25,
    roughness: 0.16,
    metalness: 0.05,
  });
  const martini = new THREE.MeshStandardMaterial({
    color: 0x99d1b8,
    emissive: 0x265442,
    emissiveIntensity: 0.18,
    roughness: 0.14,
  });

  // Circular tray base & raised brass rim.
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.018, 28), walnut);
  disc.castShadow = true;
  tray.add(disc);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.012, 10, 28), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.012;
  tray.add(rim);

  // Old-Fashioned rocks glass.
  const rocks = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.04, 0.095, 16), crystal);
  rocks.position.set(-0.08, 0.058, 0.02);
  tray.add(rocks);
  const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.05, 14), whiskey);
  pour.position.set(-0.08, 0.038, 0.02);
  tray.add(pour);

  // Stemmed cocktail coupe.
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.008, 16), crystal);
  foot.position.set(0.085, 0.014, -0.025);
  tray.add(foot);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 10), crystal);
  stem.position.set(0.085, 0.06, -0.025);
  tray.add(stem);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.012, 0.055, 16), crystal);
  bowl.position.set(0.085, 0.125, -0.025);
  tray.add(bowl);
  const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.014, 0.03, 14), martini);
  drink.position.set(0.085, 0.122, -0.025);
  tray.add(drink);

  // Small brass napkin coaster / bell accent.
  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 16), brass);
  coaster.position.set(0.01, 0.014, 0.11);
  tray.add(coaster);

  return tray;
}

/** Draws the floating frosted-glass & gold Casino Server announcement card onto a CanvasTexture. */
function drawMessengerTexture(
  canvas: HTMLCanvasElement,
  announcement: HostAnnouncement,
  isSummoned: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const pad = 16;
  const r = 28;
  const x = pad;
  const y = pad;
  const w = W - pad * 2;
  const h = H - pad * 2 - 18;

  // Soft outer drop shadow.
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;

  // Rounded obsidian glass card.
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(18, 22, 30, 0.94)');
  grad.addColorStop(1, 'rgba(10, 13, 18, 0.96)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.restore();

  // Speech pointer triangle centered at bottom.
  ctx.fillStyle = 'rgba(12, 15, 21, 0.96)';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 16, y + h - 1);
  ctx.lineTo(W / 2 + 16, y + h - 1);
  ctx.lineTo(W / 2, y + h + 16);
  ctx.closePath();
  ctx.fill();

  // Champagne-gold hairline border.
  ctx.strokeStyle = isSummoned ? '#f7d58b' : 'rgba(232, 196, 116, 0.65)';
  ctx.lineWidth = isSummoned ? 3.5 : 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  // Left accent bar.
  ctx.fillStyle = announcement.accent;
  ctx.beginPath();
  ctx.roundRect(x + 18, y + 22, 8, h - 44, 4);
  ctx.fill();

  // Tag pill + Host label.
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = announcement.accent;
  ctx.textBaseline = 'top';
  ctx.fillText(isSummoned ? 'AT YOUR SERVICE' : announcement.tag, x + 42, y + 20);

  ctx.font = '600 19px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(232, 224, 206, 0.56)';
  const hostTag = 'FLOOR HOST · TAP';
  const tw = ctx.measureText(hostTag).width;
  ctx.fillText(hostTag, x + w - 28 - tw, y + 22);

  // Main headline.
  ctx.font = '700 35px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#fbf6ec';
  ctx.fillText(announcement.headline.slice(0, 32), x + 42, y + 54);

  // Detail subline.
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(238, 228, 208, 0.82)';
  ctx.fillText(announcement.detail.slice(0, 42), x + 42, y + 102);
}

export interface CasinoServerController {
  group: THREE.Group;
  bubble: THREE.Sprite;
  updateBriefing: (briefing: HostBriefing) => void;
  summonTo: (target: { x: number; z: number; label?: string }) => void;
  tick: (dt: number, nowSec: number, reducedMotion: boolean) => void;
  getCurrentAnnouncement: () => HostAnnouncement | null;
  dispose: () => void;
}

/** Creates the patrolling Casino Server NPC carrying a cocktail tray & live floating announcements. */
export function createCasinoServer(): CasinoServerController {
  const root = new THREE.Group();
  root.name = 'casino-server-host';
  root.userData.casinoServer = true;

  const char = buildCharacter(CASINO_SERVER_AVATAR, false, 'casino-floor-host');
  char.userData.carryingTray = true;
  char.userData.casinoServer = true;
  root.add(char);

  const tray = buildCocktailTray();
  tray.scale.setScalar(1.14);
  void loadCasinoProp('cocktail_tray').then((prop) => {
    if (!prop) return;
    // Replace procedural fallback with bespoke Sculta brass gallery cocktail tray + crystal glassware.
    for (const child of [...tray.children]) child.visible = false;
    prop.scale.setScalar(1.06);
    tray.add(prop);
  });
  const _handWorld = new THREE.Vector3();
  // Initial position relative to character until left hand bone loads.
  tray.position.set(0.36, 1.48, 0.42);
  root.add(tray);

  // Floating in-world Messenger speech card above the server's head.
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (canvas) {
    canvas.width = 640;
    canvas.height = 188;
  }
  const texture = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
  }
  const bubble = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture ?? undefined,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  bubble.name = 'casino-server-bubble';
  bubble.scale.set(2.55, 0.75, 1);
  bubble.position.set(0, 2.98, 0);
  bubble.renderOrder = 22;
  bubble.userData.casinoServer = true;
  bubble.userData.hideOverhead = true;
  root.add(bubble);

  // Patrol state: starts near South-East lounge overlook so player spots him right away.
  let wpIdx = 2;
  let posX = PATROL_WAYPOINTS[wpIdx]!.x;
  let posZ = PATROL_WAYPOINTS[wpIdx]!.z;
  let yaw = Math.atan2(-posX, -posZ);
  let pauseTimer = 3.2;
  let walkDist = 0;

  let summonTarget: { x: number; z: number; arriveAt?: number } | null = null;
  let summonHoldSec = 0;

  let announcements: HostAnnouncement[] = [
    {
      id: 'init',
      tag: 'FLOOR HOST',
      accent: '#f0c975',
      headline: 'Evening at 4AM Salon',
      detail: 'Tap me for live table stats',
    },
  ];
  let activeIndex = 0;
  let rotateTimer = 0;
  let lastSeenLastPotId = '';
  let lastRenderedKey = '';

  const renderBubble = (force = false) => {
    if (!canvas || !texture) return;
    const item = announcements[activeIndex % announcements.length] ?? announcements[0]!;
    const summoned = summonHoldSec > 0 || summonTarget !== null;
    const key = `${item.id}|${item.headline}|${item.detail}|${summoned ? 1 : 0}`;
    if (!force && key === lastRenderedKey) return;
    lastRenderedKey = key;
    drawMessengerTexture(canvas, item, summoned);
    texture.needsUpdate = true;
  };
  renderBubble(true);

  const syncTrayToHand = () => {
    const rig = char.userData.humanRig as { bones?: Map<string, THREE.Bone> } | undefined;
    const handL = rig?.bones?.get('hand_l');
    if (handL) {
      root.updateMatrixWorld(true);
      handL.getWorldPosition(_handWorld);
      root.worldToLocal(_handWorld);
      // Keep the cocktail tray perfectly horizontal right above the waiter's left palm!
      tray.position.set(_handWorld.x, _handWorld.y + 0.07, _handWorld.z + 0.09);
      tray.rotation.set(0, 0, 0);
    }
  };

  root.position.set(posX, 0, posZ);
  root.rotation.set(0, yaw, 0);

  return {
    group: root,
    bubble,
    updateBriefing(briefing) {
      const next = briefing.announcements;
      if (next.length === 0) return;
      announcements = next;
      // Jump straight to a brand-new pot win when it arrives!
      const newestPot = briefing.lastPot?.handId ?? '';
      if (newestPot && newestPot !== lastSeenLastPotId) {
        lastSeenLastPotId = newestPot;
        const idx = announcements.findIndex((a) => a.tag === 'LAST POT');
        activeIndex = idx >= 0 ? idx : 0;
        rotateTimer = 0;
        renderBubble(true);
      } else {
        activeIndex = activeIndex % announcements.length;
        renderBubble(false);
      }
    },
    summonTo(target) {
      // Compute a polite standing point on the outer perimeter near the target seat.
      const angle = Math.atan2(target.z, target.x);
      const radiusX = 6.05;
      const radiusZ = 4.55;
      summonTarget = {
        x: THREE.MathUtils.clamp(Math.cos(angle) * radiusX, -7.8, 7.8),
        z: THREE.MathUtils.clamp(Math.sin(angle) * radiusZ, -5.2, 5.4),
      };
      summonHoldSec = 0;
      pauseTimer = 0;
      renderBubble(true);
    },
    tick(dt, nowSec, reducedMotion) {

      // Rotate announcements every 6.5s so the server shares chip leader, last pot, streak, biggest pot.
      rotateTimer += dt;
      if (rotateTimer >= 6.5 && announcements.length > 1) {
        rotateTimer = 0;
        activeIndex = (activeIndex + 1) % announcements.length;
        renderBubble(true);
      }

      let isWalking = false;

      if (!reducedMotion) {
        if (summonHoldSec > 0) {
          summonHoldSec = Math.max(0, summonHoldSec - dt);
          if (summonHoldSec === 0) renderBubble(true);
        } else if (summonTarget) {
          const dx = summonTarget.x - posX;
          const dz = summonTarget.z - posZ;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.22) {
            summonTarget = null;
            summonHoldSec = 7.5;
            renderBubble(true);
          } else {
            const speed = 1.65;
            const step = Math.min(dist, speed * dt);
            posX += (dx / dist) * step;
            posZ += (dz / dist) * step;
            walkDist += step;
            isWalking = true;
            const targetYaw = Math.atan2(dx, dz);
            const deltaYaw = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
            yaw += deltaYaw * Math.min(1, dt * 6);
          }
        } else if (pauseTimer > 0) {
          pauseTimer = Math.max(0, pauseTimer - dt);
          // Turn politely toward the poker table center while presenting an update.
          const tableYaw = Math.atan2(-posX, -posZ);
          const deltaYaw = Math.atan2(Math.sin(tableYaw - yaw), Math.cos(tableYaw - yaw));
          yaw += deltaYaw * Math.min(1, dt * 3.5);
          if (pauseTimer === 0) {
            wpIdx = (wpIdx + 1) % PATROL_WAYPOINTS.length;
          }
        } else {
          const wp = PATROL_WAYPOINTS[wpIdx]!;
          const dx = wp.x - posX;
          const dz = wp.z - posZ;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.18) {
            pauseTimer = wp.pauseSec;
          } else {
            const speed = 1.05;
            const step = Math.min(dist, speed * dt);
            posX += (dx / dist) * step;
            posZ += (dz / dist) * step;
            walkDist += step;
            isWalking = true;
            const targetYaw = Math.atan2(dx, dz);
            const deltaYaw = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
            yaw += deltaYaw * Math.min(1, dt * 5);
          }
        }
      }

      // If paused near table or summoned, keep facing the table politely.
      if (!isWalking) {
        const tableYaw = Math.atan2(-posX, -posZ);
        const deltaYaw = Math.atan2(Math.sin(tableYaw - yaw), Math.cos(tableYaw - yaw));
        yaw += deltaYaw * Math.min(1, dt * 4);
      }

      root.position.set(posX, 0, posZ);
      root.rotation.set(0, yaw, 0);

      // Keep standing posture + natural walking gait + tray-holding left arm + subtle polite head nod.
      idleCharacter(char, nowSec, 99, reducedMotion, false);
      posture(char, 0);
      if (isWalking) {
        walkPose(char, walkDist, reducedMotion);
        // Keep left shoulder steady while carrying the cocktail tray.
        const armL = char.userData.armL as THREE.Group | undefined;
        if (armL) armL.rotation.x = 0.04;
      } else if (!reducedMotion && summonHoldSec > 6.0) {
        // Brief courteous nod upon arriving at a player's seat.
        const head = char.userData.head as THREE.Group | undefined;
        if (head) head.rotation.x += Math.sin((7.5 - summonHoldSec) * Math.PI * 1.2) * 0.18;
      }

      // Sync the 53-bone MPFB2 human skeleton to this frame's pose.
      (char.userData.syncRig as (() => void) | undefined)?.();
      syncTrayToHand();

      // Gentle float on the Messenger card above the host.
      bubble.position.y = 2.5 + (reducedMotion ? 0 : Math.sin(nowSec * 2.1) * 0.04);
    },
    getCurrentAnnouncement() {
      return announcements[activeIndex % announcements.length] ?? null;
    },
    dispose() {
      texture?.dispose();
      disposeObject(root);
    },
  };
}
