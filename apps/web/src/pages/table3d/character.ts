import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Avatar3D } from './avatar.ts';
import { posture, THIGH, SHIN } from './rigPose.ts';

/** Dispose each owned resource once, including textures on sprites and meshes. */
export function disposeObject(object: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  // Cards, chips and name tags share cached resources across rebuilds (props.ts).
  const owned = (resource: { userData: Record<string, unknown> }) => !resource.userData.shared;
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && owned(mesh.geometry)) geometries.add(mesh.geometry);
    for (const material of Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : []) {
      if (!owned(material)) continue;
      materials.add(material);
      for (const value of Object.values(material))
        if (value instanceof THREE.Texture && owned(value)) textures.add(value);
    }
  });
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

/** A little vinyl astronaut. Accessories follow the head and emotes use the existing rig. */
export function buildCharacter(cfg: Avatar3D, dimmed = false): THREE.Group {
  const root = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({
    color: cfg.c,
    metalness: 0.2,
    roughness: 0.3,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x171527, roughness: 0.38, metalness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0c1828,
    roughness: 0.16,
    metalness: 0.65,
    clearcoat: 1,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: cfg.t,
    emissive: cfg.t,
    emissiveIntensity: 1.3,
    roughness: 0.3,
  });
  const white = new THREE.MeshStandardMaterial({ color: 0xf1f5ff, roughness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.72,
    roughness: 0.24,
  });
  if (dimmed)
    [shell, dark, glass, glow, white, gold].forEach((mat) => {
      mat.color.multiplyScalar(0.48);
    });
  if (dimmed) glow.emissiveIntensity = 0.25;
  const add = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (x: number, y: number, z: number, radius = 0.08) =>
    new RoundedBoxGeometry(x, y, z, 3, radius);
  const body = new THREE.Group();
  root.add(body);
  root.userData.body = body;
  add(body, box(0.66, 0.65, 0.43, 0.14), shell, 0, 0.78, 0);
  add(body, box(0.38, 0.3, 0.055, 0.045), dark, 0, 0.81, 0.224);
  add(body, new THREE.SphereGeometry(0.066, 16, 12), glow, 0, 0.85, 0.265);
  for (let i = 0; i < 3; i++)
    add(body, box(0.045, 0.019, 0.02, 0.005), white, (i - 1) * 0.075, 0.72, 0.26);
  add(body, box(0.57, 0.08, 0.45, 0.035), dark, 0, 0.53, 0);
  add(body, box(0.14, 0.075, 0.03, 0.02), glow, 0, 0.53, 0.235);
  add(body, new THREE.CylinderGeometry(0.13, 0.15, 0.15, 16), dark, 0, 1.15, 0);

  const head = new THREE.Group();
  head.position.y = 1.49;
  body.add(head);
  root.userData.head = head;
  if (cfg.head === 'cube') add(head, box(0.7, 0.6, 0.59, 0.12), shell, 0, 0, 0);
  else if (cfg.head === 'cone') {
    const helmet = add(head, new THREE.SphereGeometry(0.37, 24, 18), shell, 0, 0, 0);
    helmet.scale.set(0.93, 0.87, 0.9);
    add(head, new THREE.ConeGeometry(0.24, 0.3, 24), shell, 0, 0.34, -0.015);
  } else {
    const helmet = add(head, new THREE.SphereGeometry(0.38, 28, 20), shell, 0, 0, 0);
    helmet.scale.set(1, 0.93, 0.92);
  }
  add(head, box(0.56, 0.29, 0.14, 0.095), glass, 0, -0.02, 0.286);
  const eyes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    eyes.push(add(head, box(0.063, 0.1, 0.025, 0.024), glow, side * 0.125, 0.012, 0.366));
    const ear = add(
      head,
      new THREE.CylinderGeometry(0.115, 0.115, 0.09, 20),
      dark,
      side * 0.363,
      0,
      0,
    );
    ear.rotation.z = Math.PI / 2;
    const earLight = add(
      head,
      new THREE.CylinderGeometry(0.065, 0.065, 0.095, 20),
      glow,
      side * 0.365,
      0,
      0,
    );
    earLight.rotation.z = Math.PI / 2;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.39, 1.0, 0);
    body.add(shoulder);
    add(shoulder, new THREE.SphereGeometry(0.12, 16, 12), dark, 0, 0, 0);
    add(shoulder, new THREE.CapsuleGeometry(0.105, 0.19, 5, 14), shell, 0, -0.17, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);
    add(elbow, new THREE.SphereGeometry(0.09, 14, 12), dark, 0, 0, 0);
    add(elbow, new THREE.CapsuleGeometry(0.095, 0.11, 5, 14), shell, 0, -0.12, 0);
    add(elbow, box(0.19, 0.07, 0.2, 0.03), glow, 0, -0.21, 0);
    const hand = add(elbow, new THREE.SphereGeometry(0.106, 16, 12), white, 0, -0.29, 0.015);
    root.userData[side === -1 ? 'handL' : 'handR'] = hand;
    const suffix = side === -1 ? 'L' : 'R';
    root.userData['arm' + suffix] = shoulder;
    root.userData['elbow' + suffix] = elbow;

    const hip = new THREE.Group();
    hip.position.x = side * 0.175;
    root.add(hip);
    add(hip, new THREE.SphereGeometry(0.12, 14, 12), dark, 0, 0, 0);
    add(hip, new THREE.CapsuleGeometry(0.115, 0.17, 5, 14), shell, 0, -THIGH / 2, 0);
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    hip.add(knee);
    add(knee, new THREE.SphereGeometry(0.11, 14, 12), dark, 0, 0, 0);
    add(knee, new THREE.CapsuleGeometry(0.105, 0.18, 5, 14), shell, 0, -SHIN / 2, 0);
    const foot = new THREE.Group();
    foot.position.y = -SHIN;
    knee.add(foot);
    add(foot, box(0.29, 0.23, 0.44, 0.075), shell, 0, -0.035, 0.07);
    add(foot, box(0.3, 0.045, 0.44, 0.015), dark, 0, -0.152, 0.07);
    root.userData['leg' + suffix] = hip;
    root.userData['knee' + suffix] = knee;
    root.userData['foot' + suffix] = foot;
  }
  root.userData.eyes = eyes;
  const smile = add(
    head,
    new THREE.TorusGeometry(0.052, 0.008, 6, 16, Math.PI),
    glow,
    0,
    -0.063,
    0.365,
  );
  smile.rotation.z = Math.PI;
  if (cfg.hat === 'cap') {
    add(
      head,
      new THREE.SphereGeometry(0.385, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      dark,
      0,
      0.12,
      0,
    );
    add(head, box(0.61, 0.055, 0.38, 0.025), shell, 0, 0.12, 0.27);
    add(head, new THREE.SphereGeometry(0.045, 12, 8), glow, 0, 0.51, 0);
  } else if (cfg.hat === 'halo') {
    const halo = add(head, new THREE.TorusGeometry(0.37, 0.025, 10, 40), glow, 0, 0.57, 0);
    halo.rotation.x = Math.PI / 2 + 0.15;
    add(head, new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8), dark, 0, 0.43, -0.23);
  } else if (cfg.hat === 'crown') {
    add(head, new THREE.CylinderGeometry(0.27, 0.29, 0.12, 24, 1, true), gold, 0, 0.35, 0);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      add(
        head,
        new THREE.ConeGeometry(0.08, 0.22, 4),
        gold,
        Math.sin(angle) * 0.23,
        0.49,
        Math.cos(angle) * 0.23,
      );
      add(
        head,
        new THREE.SphereGeometry(0.035, 10, 8),
        glow,
        Math.sin(angle) * 0.23,
        0.61,
        Math.cos(angle) * 0.23,
      );
    }
  }
  // Upper body pivots at the pelvis; knees and feet stay planted during a lean.
  body.children.forEach((child) => {
    child.position.y -= 0.53;
  });
  // A supported pelvis closes the old gap between the suit and the cushion.
  const pelvis = add(body, box(0.55, 0.18, 0.41, 0.07), shell, 0, -0.03, 0);
  root.userData.pelvis = pelvis;
  idleCharacter(root, 0, 0, true);
  return root;
}

export function idleCharacter(
  char: THREE.Group,
  t: number,
  phase = 0,
  reduced = false,
  seated = false,
) {
  char.userData.seated = seated;
  const breath = reduced ? 0 : Math.sin(t * 1.6 + phase);
  const hipY = seated ? 0.73 : 1.03;
  char.scale.setScalar(1);
  const body = char.userData.body as THREE.Group;
  body.position.set(0, hipY, 0);
  body.rotation.set(0, 0, 0);
  body.scale.set(1, 1 + breath * 0.006, 1);
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1;
    const leg = char.userData['leg' + side] as THREE.Group;
    leg.position.set(sign * 0.175, hipY, 0);
    leg.rotation.set(seated ? -Math.PI / 2 : 0, 0, 0);
    (char.userData['foot' + side] as THREE.Group).rotation.set(0, 0, 0);
    (char.userData['knee' + side] as THREE.Group).rotation.set(seated ? Math.PI / 2 : 0, 0, 0);
    (char.userData['arm' + side] as THREE.Group).rotation.set(
      seated ? -1.15 : 0,
      0,
      sign * (seated ? 0.08 : 0.16) + breath * 0.012,
    );
    (char.userData['elbow' + side] as THREE.Group).rotation.set(seated ? -0.42 : -0.08, 0, 0);
  }
  (char.userData.head as THREE.Group).rotation.set(
    0,
    reduced ? 0 : Math.sin(t * 0.5 + phase) * 0.07,
    0,
  );
  posture(char, seated ? 1 : 0);
  const blink = !reduced && (t + phase * 0.7) % 4.8 > 4.65;
  (char.userData.eyes as THREE.Mesh[]).forEach((eye) => {
    eye.scale.y = blink ? 0.12 : 1;
  });
}
