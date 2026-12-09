// ABOUTME: Realistic rigged human characters backed by MPFB2 CC0 skeletal GLBs,
// ABOUTME: with full customization and kinematic rig sync for seated, lounge, and emote poses.
import * as THREE from 'three';
import {
  cloneHumanRig,
  loadSkinTexture,
  notifyAssets3DReady,
  type ClonedHumanRig,
} from './assets3d.ts';
import { resolveHumanLook, type Avatar3D, type ResolvedHumanLook } from './avatar.ts';
import { posture, SHIN, THIGH } from './rigPose.ts';

/** Free GPU geometries and materials, skipping shared caches. */
export function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData.shared) mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of materials) {
      if (!mat || mat.userData.shared) continue;
      mat.dispose();
    }
  });
}

// Reusable invisible anchor material for virtual kinematic reference joints (no robot visuals).
const anchorMat = new THREE.MeshBasicMaterial({
  visible: false,
  depthWrite: false,
  colorWrite: false,
});
anchorMat.userData.shared = true;

function addAnchor(parent: THREE.Object3D, geo: THREE.BufferGeometry, x: number, y: number, z: number) {
  const m = new THREE.Mesh(geo, anchorMat);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

const _dq = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _tmp = new THREE.Quaternion();

function setBoneDelta(
  rig: ClonedHumanRig,
  boneName: string,
  rx: number,
  ry: number,
  rz: number,
  order: THREE.EulerOrder = 'XYZ',
) {
  const bone = rig.bones.get(boneName);
  const rest = rig.restByBone.get(boneName);
  if (!bone || !rest) return;
  _euler.set(rx, ry, rz, order);
  _dq.setFromEuler(_euler);
  // Exact character-space delta conjugated into bone local space:
  // q_local = restQ * (restWorldQInv * dq * restWorldQ)
  _tmp.copy(rest.restWorldQInv).multiply(_dq).multiply(rest.restWorldQ);
  bone.quaternion.copy(rest.restQ).multiply(_tmp);
}

/** Blend suit fabric material toward player's chosen bespoke suit color while preserving folds. */
function applySuitFabricTint(mat: THREE.Material, hex: string, folded: boolean) {
  const std = mat as THREE.MeshStandardMaterial;
  if (!std || !std.color) return;
  const target = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  target.getHSL(hsl);
  // Keep luminance high enough when multiplying over textured dark suits so details stay legible.
  const lifted = new THREE.Color().setHSL(
    hsl.h,
    Math.min(0.65, hsl.s * 0.9),
    Math.max(0.32, Math.min(0.92, hsl.l * 1.35 + 0.16)),
  );
  if (folded) lifted.multiplyScalar(0.62);
  std.color.copy(lifted);
  std.transparent = false;
  std.depthWrite = true;
  std.alphaTest = 0;
  std.roughness = Math.max(0.62, std.roughness ?? 0.78);
  std.metalness = 0.04;
  std.needsUpdate = true;
}

/** Apply all modular visibility toggles, skin texture, suit colors, hair & accessories. */
export function applyHumanLook(
  rig: ClonedHumanRig,
  look: ResolvedHumanLook,
  folded: boolean,
  onReady?: () => void,
) {
  const hairCol = new THREE.Color(look.hairColor);
  if (folded) hairCol.multiplyScalar(0.75);
  const hatCol = new THREE.Color(look.suitColor).lerp(new THREE.Color('#2a221c'), 0.45);
  if (folded) hatCol.multiplyScalar(0.68);

  for (const [name, mesh] of rig.meshes) {
    if (name.startsWith('outfit_')) {
      const active = name === `outfit_${look.outfit}`;
      mesh.visible = active;
      if (active) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => applySuitFabricTint(m, look.suitColor, folded));
      }
      continue;
    }
    if (name.startsWith('hair_')) {
      const active = look.hair !== 'none' && name === `hair_${look.hair}`;
      mesh.visible = active;
      if (active) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const s = m as THREE.MeshStandardMaterial;
          if (!s) return;
          s.color?.copy(hairCol);
          s.alphaTest = 0.28;
          s.transparent = false;
          s.side = THREE.DoubleSide;
          s.roughness = 0.62;
          s.needsUpdate = true;
        });
      }
      continue;
    }
    if (name.startsWith('beard_')) {
      const active = look.gender === 'male' && look.beard !== 'none' && name === `beard_${look.beard}`;
      mesh.visible = active;
      if (active) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const s = m as THREE.MeshStandardMaterial;
          if (!s) return;
          s.color?.copy(hairCol);
          s.alphaTest = 0.22;
          s.transparent = false;
          s.side = THREE.DoubleSide;
          s.roughness = 0.72;
          s.needsUpdate = true;
        });
      }
      continue;
    }
    if (name.startsWith('hat_')) {
      const active = look.headwear !== 'none' && name === `hat_${look.headwear}`;
      mesh.visible = active;
      if (active) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const s = m as THREE.MeshStandardMaterial;
          if (!s) return;
          s.color?.copy(hatCol);
          s.roughness = 0.84;
          s.needsUpdate = true;
        });
      }
      continue;
    }
    if (name.startsWith('glasses_')) {
      const active = look.glasses !== 'none' && name === `glasses_${look.glasses}`;
      mesh.visible = active;
      if (active) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const s = m as THREE.MeshStandardMaterial;
          if (!s) return;
          if (look.glasses === 'shades') {
            s.color?.set('#0d0f14');
            s.roughness = 0.08;
            s.metalness = 0.65;
          } else {
            s.color?.set('#c9a86a');
            s.roughness = 0.25;
            s.metalness = 0.75;
          }
          s.needsUpdate = true;
        });
      }
      continue;
    }
    if (name === 'part_eyebrows' || name === 'part_eyelashes') {
      mesh.visible = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const s = m as THREE.MeshStandardMaterial;
        if (!s) return;
        s.color?.copy(hairCol);
        s.alphaTest = 0.22;
        s.transparent = false;
        s.side = THREE.DoubleSide;
        s.needsUpdate = true;
      });
      continue;
    }
    if (name === 'part_eyes') {
      mesh.visible = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const s = m as THREE.MeshStandardMaterial;
        if (!s) return;
        s.roughness = 0.06;
        s.metalness = 0.12;
        s.needsUpdate = true;
      });
      continue;
    }
    if (name === 'body_mesh') {
      mesh.visible = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const s = m as THREE.MeshStandardMaterial;
        if (!s) return;
        s.color?.set(folded ? '#a8a29e' : '#ffffff');
        s.roughness = 0.56;
        s.metalness = 0.02;
        s.needsUpdate = true;
      });
    }
  }

  // Swap realistic CC0 skin diffuse texture cleanly.
  const bodyMesh = rig.meshes.get('body_mesh');
  if (bodyMesh) {
    void loadSkinTexture(look.gender, look.skin).then((tex) => {
      if (!tex) return;
      const mats = Array.isArray(bodyMesh.material) ? bodyMesh.material : [bodyMesh.material];
      mats.forEach((m) => {
        const s = m as THREE.MeshStandardMaterial;
        if (!s) return;
        s.map = tex;
        s.needsUpdate = true;
      });
      onReady?.();
      notifyAssets3DReady();
    });
  }
}

/**
 * Sync the real 53-bone MPFB2 human skeleton from the character's virtual kinematic joints
 * (body, head, arms, elbows, legs, knees, feet, seated state, and optional cocktail tray).
 */
export function syncHumanRig(char: THREE.Group) {
  const rig = char.userData.humanRig as ClonedHumanRig | undefined;
  if (!rig) return;

  const holder = char.userData.humanHolder as THREE.Group | undefined;
  const body = char.userData.body as THREE.Group;
  const head = char.userData.head as THREE.Group;
  const armL = char.userData.armL as THREE.Group;
  const armR = char.userData.armR as THREE.Group;
  const elbowL = char.userData.elbowL as THREE.Group;
  const elbowR = char.userData.elbowR as THREE.Group;
  const legL = char.userData.legL as THREE.Group;
  const legR = char.userData.legR as THREE.Group;
  const kneeL = char.userData.kneeL as THREE.Group;
  const kneeR = char.userData.kneeR as THREE.Group;
  const footL = char.userData.footL as THREE.Group;
  const footR = char.userData.footR as THREE.Group;

  // Determine how seated this character is (0 = standing, 1 = seated) from virtual hip height
  const sitting = THREE.MathUtils.clamp((1.03 - body.position.y) / 0.3, 0, 1);

  if (holder) {
    const baseFootY = (char.userData.humanBaseY as number | undefined) ?? 0;
    // Lower pelvis cleanly onto the chair cushion (y ~ 0.62) when seated; keep soles planted on floor.
    const isMale = (char.userData.humanLook as ResolvedHumanLook | undefined)?.gender === "male";
    const seatDrop = sitting * (isMale ? 0.44 : 0.34);
    const seatScoot = sitting * 0.08;
    const walkBob = (1 - sitting) * (body.position.y - 1.03);
    holder.position.set(0, baseFootY - seatDrop + walkBob, seatScoot);
    holder.scale.y = body.scale.y;
  }

  // Spine & torso: attentive forward poker lean toward the rail & felt
  const bx = body.rotation.x + sitting * 0.14;
  const by = body.rotation.y;
  const bz = body.rotation.z;
  setBoneDelta(rig, 'pelvis', bx * 0.1, by * 0.14, bz * 0.12);
  setBoneDelta(rig, 'spine_01', bx * 0.28, by * 0.26, bz * 0.28);
  setBoneDelta(rig, 'spine_02', bx * 0.34, by * 0.3, bz * 0.32);
  setBoneDelta(rig, 'spine_03', bx * 0.28, by * 0.3, bz * 0.28);

  // Neck + Head: counter-pitch slightly when leaning forward so gaze looks across the felt
  const neckPitch = head.rotation.x - sitting * 0.06;
  setBoneDelta(rig, 'neck_01', neckPitch * 0.35, head.rotation.y * 0.35, head.rotation.z * 0.35);
  setBoneDelta(rig, 'head', neckPitch * 0.65, head.rotation.y * 0.65, head.rotation.z * 0.65);

  // Legs: thighs slope cleanly forward under the poker table overhang, feet planted on the carpet
  const splay = sitting * 0.03;
  setBoneDelta(rig, 'thigh_l', legL.rotation.x * 0.94, legL.rotation.y + splay, legL.rotation.z + splay * 0.5);
  setBoneDelta(rig, 'thigh_r', legR.rotation.x * 0.94, legR.rotation.y - splay, legR.rotation.z - splay * 0.5);
  setBoneDelta(rig, 'calf_l', kneeL.rotation.x * 0.94, 0, 0);
  setBoneDelta(rig, 'calf_r', kneeR.rotation.x * 0.94, 0, 0);
  setBoneDelta(rig, 'foot_l', footL.rotation.x * 0.55, 0, 0);
  setBoneDelta(rig, 'foot_r', footR.rotation.x * 0.55, 0, 0);

  // Arms: MPFB game_engine rests in a ~44° A-pose; tuck shoulders down naturally along torso!
  const A_POSE_TUCK = 0.66;
  const carryingTray = !!char.userData.carryingTray;

  // Compute non-seated gesture offsets relative to the seated base (-1.15 / -0.42)
  const baseArmPitch = -1.15 * sitting;
  const baseElbowPitch = -0.08 - 0.34 * sitting;
  const lExtraPitch = armL.rotation.x - baseArmPitch;
  const rExtraPitch = armR.rotation.x - baseArmPitch;
  const lExtraElbow = elbowL.rotation.x - baseElbowPitch;
  const rExtraElbow = elbowR.rotation.x - baseElbowPitch;

  if (carryingTray) {
    // Casino Server left arm tucked naturally & forearm bent forward holding the brass cocktail tray.
    setBoneDelta(rig, 'clavicle_l', 0, 0, -0.04);
    setBoneDelta(rig, 'upperarm_l', -0.22, 0.1, -A_POSE_TUCK - 0.06);
    setBoneDelta(rig, 'lowerarm_l', -1.36, 0.12, 0.04);
    setBoneDelta(rig, 'hand_l', 0.24, 0.0, 0.05);
  } else {
    // Mathematically calibrated hands-on-table poker posture:
    // Elbows rest relaxed beside the rail (y~1.19), forearms angle gently inward over the
    // padded leather rail (y~1.20), and palms pronate flat-down (95%) onto the rail crest.
    const baseUaPitch = (char.userData.humanLook as ResolvedHumanLook | undefined)?.gender === 'male' ? -0.18 : -0.24;
    const lPitch = THREE.MathUtils.clamp(sitting * baseUaPitch + lExtraPitch * 0.72, -1.85, 1.1);
    const lYaw = armL.rotation.y * 0.55 - sitting * 0.17;
    const lRoll = -A_POSE_TUCK + sitting * 0.30 + armL.rotation.z * 0.65;
    setBoneDelta(rig, 'clavicle_l', sitting * -0.05, 0, sitting * -0.02);
    setBoneDelta(rig, 'upperarm_l', lPitch, lYaw, lRoll);
    setBoneDelta(
      rig,
      'lowerarm_l',
      THREE.MathUtils.clamp(sitting * -0.56 + lExtraElbow * 0.85, -1.9, 0.1),
      -0.78 * sitting,
      -0.10 * sitting,
    );
    setBoneDelta(rig, 'hand_l', 0.28 * sitting, -0.20 * sitting, 0.58 * sitting);
  }

  const baseUaPitchR = (char.userData.humanLook as ResolvedHumanLook | undefined)?.gender === 'male' ? -0.18 : -0.24;
  const rPitch = THREE.MathUtils.clamp(sitting * baseUaPitchR + rExtraPitch * 0.72, -1.85, 1.1);
  const rYaw = armR.rotation.y * 0.55 + sitting * 0.17;
  const rRoll = A_POSE_TUCK - sitting * 0.30 + armR.rotation.z * 0.65;
  setBoneDelta(rig, 'clavicle_r', sitting * -0.05, 0, sitting * 0.02);
  setBoneDelta(rig, 'upperarm_r', rPitch, rYaw, rRoll);
  setBoneDelta(
    rig,
    'lowerarm_r',
    THREE.MathUtils.clamp(sitting * -0.56 + rExtraElbow * 0.85, -1.9, 0.1),
    0.78 * sitting,
    0.10 * sitting,
  );
  setBoneDelta(rig, 'hand_r', 0.28 * sitting, 0.20 * sitting, -0.58 * sitting);

  // Relaxed natural finger curl so hands never appear flat/stiff
  for (const side of ['l', 'r'] as const) {
    const sign = side === 'l' ? -1 : 1;
    for (const finger of ['index', 'middle', 'ring', 'pinky'] as const) {
      setBoneDelta(rig, `${finger}_01_${side}`, 0, 0, sign * 0.24);
      setBoneDelta(rig, `${finger}_02_${side}`, 0, 0, sign * 0.34);
    }
  }

  // Keep optional handheld prop (like the Casino Server's brass tray) locked to hand_l
  const trayMount = char.userData.trayMount as THREE.Object3D | undefined;
  const handBoneL = rig.bones.get('hand_l');
  if (trayMount && handBoneL && trayMount.parent !== handBoneL) {
    handBoneL.add(trayMount);
  }
}

export function buildCharacter(cfg: Avatar3D, folded = false, seed: number | string = 0) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.userData.body = body;
  const look = resolveHumanLook(cfg, seed);
  root.userData.humanLook = look;
  root.userData.folded = folded;

  // Build lightweight invisible kinematic rig anchors (exact contract for poses/emotes/tests).
  const head = new THREE.Group();
  head.position.y = 1.43;
  body.add(head);
  root.userData.head = head;

  const eyes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const suffix = side === -1 ? 'L' : 'R';
    eyes.push(addAnchor(head, new THREE.BoxGeometry(0.04, 0.04, 0.02), side * 0.06, 0.02, 0.12));

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.39, 1.0, 0);
    body.add(shoulder);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);
    const hand = addAnchor(elbow, new THREE.BoxGeometry(0.08, 0.08, 0.08), 0, -0.29, 0.015);
    root.userData['hand' + suffix] = hand;
    root.userData['arm' + suffix] = shoulder;
    root.userData['elbow' + suffix] = elbow;

    const hip = new THREE.Group();
    hip.position.x = side * 0.175;
    root.add(hip);
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    hip.add(knee);
    const foot = new THREE.Group();
    foot.position.y = -SHIN;
    knee.add(foot);
    // Exact sole clearance anchor (min.y = 0.0055 when seated) matching kinematic invariants
    addAnchor(foot, new THREE.BoxGeometry(0.24, 0.045, 0.36), 0, -0.152, 0.07);
    root.userData['leg' + suffix] = hip;
    root.userData['knee' + suffix] = knee;
    root.userData['foot' + suffix] = foot;
  }
  root.userData.eyes = eyes;

  body.children.forEach((child) => {
    child.position.y -= 0.53;
  });
  const pelvis = addAnchor(body, new THREE.BoxGeometry(0.48, 0.18, 0.36), 0, -0.03, 0);
  root.userData.pelvis = pelvis;

  // Holder for the real rigged MPFB2 human SkinnedMesh
  const humanHolder = new THREE.Group();
  humanHolder.name = 'realistic-human-holder';
  root.add(humanHolder);
  root.userData.humanHolder = humanHolder;
  root.userData.syncRig = () => syncHumanRig(root);

  let disposed = false;
  root.userData.markDisposed = () => {
    disposed = true;
  };

  void cloneHumanRig(look.gender).then((rig) => {
    if (!rig || disposed) return;
    const targetHeight = look.gender === 'male' ? 2.48 : 2.34;
    const scale = targetHeight / rig.standingHeight;
    rig.root.scale.setScalar(scale);
    const baseY = -rig.footMinY * scale;
    root.userData.humanBaseY = baseY;
    root.userData.humanRig = rig;
    humanHolder.add(rig.root);
    applyHumanLook(rig, look, folded);
    syncHumanRig(root);
    notifyAssets3DReady();
  });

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
  const breath = reduced ? 0 : Math.sin(t * 1.55 + phase);
  const sway = reduced ? 0 : Math.sin(t * 0.45 + phase * 1.3);
  const hipY = seated ? 0.73 : 1.03;
  char.scale.setScalar(1);
  const body = char.userData.body as THREE.Group;
  body.position.set(0, hipY, 0);
  body.rotation.set(0, sway * 0.025, 0);
  body.scale.set(1, 1 + breath * 0.005, 1);
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1;
    const leg = char.userData['leg' + side] as THREE.Group;
    leg.position.set(sign * 0.175, hipY, 0);
    leg.rotation.set(seated ? -Math.PI / 2 : 0, 0, 0);
    (char.userData['foot' + side] as THREE.Group).rotation.set(0, 0, 0);
    (char.userData['knee' + side] as THREE.Group).rotation.set(seated ? Math.PI / 2 : 0, 0, 0);
    (char.userData['arm' + side] as THREE.Group).rotation.set(
      seated ? -1.08 : 0,
      0,
      sign * (seated ? 0.06 : 0.14) + breath * 0.01,
    );
    (char.userData['elbow' + side] as THREE.Group).rotation.set(seated ? -0.48 : -0.1, 0, 0);
  }
  (char.userData.head as THREE.Group).rotation.set(
    seated ? 0.08 : 0,
    reduced ? 0 : Math.sin(t * 0.48 + phase) * 0.08,
    reduced ? 0 : Math.sin(t * 0.31 + phase) * 0.025,
  );
  posture(char, seated ? 1 : 0);
  const blink = !reduced && (t + phase * 0.7) % 4.6 > 4.46;
  (char.userData.eyes as THREE.Mesh[]).forEach((eye) => {
    eye.scale.y = blink ? 0.12 : 1;
  });
  syncHumanRig(char);
}
