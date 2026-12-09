// ABOUTME: The small unscripted behaviours that make a seated player look present:
// ABOUTME: watching whoever is on the clock, mulling a decision, pushing chips in.
// ABOUTME: Layered after the idle pose and before any emote, so emotes always win.
import * as THREE from 'three';

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const ease = (current: number, target: number, rate: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

export interface Attention {
  /** Where to look, in world space; undefined looks straight ahead. */
  focus?: { x: number; z: number };
  /** This player is the one deciding. */
  thinking: boolean;
  /** Timestamp of the last chips pushed forward, if recent. */
  pushedAt?: number;
}

/** Head yaw toward a point, limited to what a neck can do. */
export function gazeYaw(
  char: { x: number; z: number; yaw: number },
  focus: { x: number; z: number },
) {
  const bearing = Math.atan2(focus.x - char.x, focus.z - char.z);
  return THREE.MathUtils.clamp(wrap(bearing - char.yaw), -1.05, 1.05) * 0.85;
}

export const PUSH_MS = 520;

/** Apply attention to a seated rig. State eases on the rig so nothing snaps. */
export function attend(
  char: THREE.Group,
  attention: Attention,
  now: number,
  dt: number,
  t: number,
) {
  const state = (char.userData.attention ??= { yaw: 0, think: 0 }) as {
    yaw: number;
    think: number;
  };
  const yaw = attention.focus
    ? gazeYaw({ x: char.position.x, z: char.position.z, yaw: char.rotation.y }, attention.focus)
    : 0;
  state.yaw = ease(state.yaw, yaw, 4.5, dt);
  state.think = ease(state.think, attention.thinking ? 1 : 0, 5, dt);
  const head = char.userData.head as THREE.Group;
  head.rotation.y += state.yaw;
  // The shoulders follow the eyes a little.
  (char.userData.body as THREE.Group).rotation.y += state.yaw * 0.18;
  const k = state.think;
  if (k > 0.001) {
    // Hand to chin, eyes down on the cards, the other hand worrying a chip.
    const arm = char.userData.armR as THREE.Group;
    const elbow = char.userData.elbowR as THREE.Group;
    arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, -1.42, k);
    arm.rotation.z += -0.34 * k;
    elbow.rotation.x = THREE.MathUtils.lerp(elbow.rotation.x, -1.72, k);
    head.rotation.x += (0.2 + Math.sin(t * 0.9) * 0.035) * k;
    head.rotation.z += Math.sin(t * 0.55) * 0.05 * k;
    (char.userData.elbowL as THREE.Group).rotation.x += Math.sin(t * 7) * 0.035 * k;
  }
  if (attention.pushedAt !== undefined) {
    const p = (now - attention.pushedAt) / PUSH_MS;
    if (p > 0 && p < 1) {
      const reach = Math.sin(Math.PI * p) ** 1.4;
      const arm = char.userData.armR as THREE.Group;
      const elbow = char.userData.elbowR as THREE.Group;
      arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, -1.62, reach);
      elbow.rotation.x = THREE.MathUtils.lerp(elbow.rotation.x, -0.06, reach);
      (char.userData.body as THREE.Group).rotation.x += 0.2 * reach;
    }
  }
  (char.userData.syncRig as (() => void) | undefined)?.();
}
