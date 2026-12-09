import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { loungeSeat } from '@4am/shared';
import { getCachedCasinoProp, loadCasinoProp, loadPBRMaps } from './assets3d';

/** Physical seats never redistribute when someone joins or leaves. */
export function seatPlacement(seat: number, anchor = 0) {
  const angle = Math.PI / 2 + (((seat - anchor + 9) % 9) / 9) * Math.PI * 2;
  const point = loungeSeat((seat - anchor + 9) % 9);
  const position = new THREE.Vector3(point.x, 0, point.z);
  return { angle, position, yaw: Math.atan2(position.x, position.z) + Math.PI };
}

export function buildChair() {
  const chair = new THREE.Group();
  const leatherMaps = loadPBRMaps('brown_leather', 2, 2);
  const leather = new THREE.MeshStandardMaterial({
    color: leatherMaps.map ? 0x6f4b34 : 0x3b281d,
    map: leatherMaps.map ?? null,
    normalMap: leatherMaps.normalMap ?? null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: leatherMaps.roughnessMap ?? null,
    roughness: 0.62,
    metalness: 0.04,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc29e5e,
    metalness: 0.84,
    roughness: 0.28,
  });
  const placeholders: THREE.Mesh[] = [];
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    chair.add(mesh);
    placeholders.push(mesh);
  };
  // children[0] (seat cushion, max.y = 0.61) and children[1] (backrest) stay in place
  // for seating/orientation math and fall back cleanly in headless environments.
  add(new RoundedBoxGeometry(0.83, 0.12, 0.65, 3, 0.06), leather, 0, 0.55, -0.015);
  add(new RoundedBoxGeometry(0.86, 0.65, 0.14, 3, 0.065), leather, 0, 0.92, -0.32);
  add(new THREE.CylinderGeometry(0.065, 0.09, 0.47, 12), brass, 0, 0.27, -0.04);
  add(new THREE.CylinderGeometry(0.35, 0.38, 0.045, 24), brass, 0, 0.025, -0.04);

  const mountChair = (prop: THREE.Object3D) => {
    // Bespoke Sculta Monte Carlo swivel poker chair: exact cushion top 0.61, backrest 1.21,
    // low open walnut/brass armrests (0.81) so seated players' arms rest freely on the poker rail.
    prop.scale.set(1.08, 1.0, 1.06);
    prop.position.set(0, 0, -0.05);
    prop.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    chair.add(prop);
    for (const p of placeholders) p.visible = false;
  };
  const cached = getCachedCasinoProp('poker_chair');
  if (cached) {
    mountChair(cached);
  } else {
    void loadCasinoProp('poker_chair').then((prop) => {
      if (!prop || !chair.parent) return;
      mountChair(prop);
    });
  }

  return chair;
}

export function boardPlacement(index: number, second: boolean, doubleRunout: boolean) {
  return { x: (index - 2) * 0.72, z: doubleRunout ? (second ? -0.57 : 0.57) : 0 };
}

/** Card places belong to the felt, independently of chair/character clearance. */
export function opponentCardPlacement(seat: number) {
  const angle = Math.PI / 2 + (seat / 9) * Math.PI * 2;
  const x = Math.cos(angle) * 3.5,
    z = Math.sin(angle) * 2.46;
  return { x, z, yaw: Math.atan2(x, z) };
}

export function committedChipPlacement(seat: number) {
  const angle = Math.PI / 2 + (seat / 9) * Math.PI * 2;
  const x = Math.cos(angle) * 2.7,
    z = Math.sin(angle) * 1.85;
  return { x, z, yaw: Math.atan2(x, z) };
}

export function privateCardPlacement(seat: number) {
  const angle = Math.PI / 2 + (seat / 9) * Math.PI * 2;
  const x = Math.cos(angle) * 3.35,
    z = Math.sin(angle) * 2.2;
  return { x, z, yaw: Math.atan2(x, z) };
}

/** Flip clearance includes the card's rotating half-height, not just its center. */
export function dealPose(width: number, progress: number) {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  const remaining = (1 - p) ** 3;
  const angle = remaining * Math.PI;
  return { angle, lift: remaining * 0.6 + (Math.abs(Math.sin(angle)) * width * 1.39) / 2 };
}

/** Furniture belongs to the room, never to a character's gesture or walk. */
export function orientChair(chair: THREE.Group, seatYaw: number) {
  chair.rotation.set(0, seatYaw, 0);
}

/** Where a player's chips start from: just inside the rail, in front of them. */
export function stackPlacement(seat: number) {
  const angle = Math.PI / 2 + (seat / 9) * Math.PI * 2;
  return { x: Math.cos(angle) * 4.02, z: Math.sin(angle) * 2.62 };
}

/** Dealer button to the player's left of their cards, blind marker to the right. */
export function markerPlacement(seat: number, kind: 'D' | 'SB' | 'BB') {
  const angle = Math.PI / 2 + (seat / 9) * Math.PI * 2 + (kind === 'D' ? 0.25 : -0.25);
  return { x: Math.cos(angle) * 3.5, z: Math.sin(angle) * 2.34 };
}

/** Small and big blind seats, derived the way the engine does: heads-up the
 *  button is the small blind, otherwise the small blind is next after it. */
export function blindSeats(buttonSeat: number | null, seats: number[]) {
  if (buttonSeat === null || seats.length < 2 || !seats.includes(buttonSeat))
    return { sb: null, bb: null };
  const order = [...seats].sort((a, b) => a - b);
  const after = (seat: number) => order[(order.indexOf(seat) + 1) % order.length]!;
  const sb = order.length === 2 ? buttonSeat : after(buttonSeat);
  return { sb, bb: after(sb) };
}

/** Position in the deal: the first card goes to the seat after the button. */
export function dealIndex(seat: number, buttonSeat: number | null, seats: number[]) {
  const order = [...seats].sort((a, b) => a - b);
  const start = buttonSeat === null ? 0 : (order.indexOf(buttonSeat) + 1) % order.length;
  const index = order.indexOf(seat);
  return index < 0 ? 0 : (index - start + order.length) % order.length;
}

/** A player's last move this street, as a name-tag pill. */
export function describeAction(action: { type: string; amount?: number } | undefined) {
  if (!action) return undefined;
  const amount = action.amount === undefined ? '' : ` ${action.amount.toLocaleString('en-US')}`;
  return (
    { fold: 'Fold', check: 'Check', call: 'Call', bet: `Bet${amount}`, raise: `Raise${amount}` }[
      action.type
    ] ?? undefined
  );
}
