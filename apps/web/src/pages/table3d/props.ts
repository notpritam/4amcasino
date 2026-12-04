// ABOUTME: Everything that sits on the felt in the 3D lounge - playing cards, chip
// ABOUTME: stacks, seat markers and the floating name tags. Textures, geometries and
// ABOUTME: materials are built once and shared, so a table update never re-draws them.
// Part of the 3D table upgrade (requested by notpritam).
import * as THREE from 'three';
import { RANKS, rankOf, suitOf, type CardId } from '@4am/shared';

export const FELT_TOP = 1.025;

/** Shared resources survive scene rebuilds; `disposeObject` leaves them alone. */
function keep<T extends { userData: Record<string, unknown> }>(resource: T): T {
  resource.userData.shared = true;
  return resource;
}

function canvas(width: number, height: number) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return { element, ink: element.getContext('2d')! };
}

function texture(element: HTMLCanvasElement, anisotropy = 8) {
  const map = new THREE.CanvasTexture(element);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  return map;
}

/* ── cards ──────────────────────────────────────────────────────────────── */

const SUIT_GLYPHS = ['♣', '♦', '♥', '♠'];
const TWO_COLOR = ['#16202e', '#d3223f', '#d3223f', '#16202e'];
// four-color deck: clubs green, diamonds blue (same meaning as the 2D cards)
const FOUR_COLOR = ['#0b7a55', '#1f5fd6', '#d3223f', '#16202e'];
export const CARD_BACKS = {
  indigo: '#6366f1',
  crimson: '#e11d48',
  emerald: '#059669',
  slate: '#475569',
} as const;
export type CardBack = keyof typeof CARD_BACKS;
export interface CardLook {
  back: CardBack;
  fourColor: boolean;
}
export const DEFAULT_CARD_LOOK: CardLook = { back: 'indigo', fourColor: false };

const CARD_W = 320;
const CARD_H = 445;
const cardMaps = new Map<string, THREE.CanvasTexture>();

function cardFace(id: CardId, fourColor: boolean) {
  const key = `face:${id}:${fourColor ? 4 : 2}`;
  const cached = cardMaps.get(key);
  if (cached) return cached;
  const { element, ink } = canvas(CARD_W, CARD_H);
  ink.beginPath();
  ink.roundRect(3, 3, CARD_W - 6, CARD_H - 6, 30);
  ink.clip();
  const paper = ink.createLinearGradient(0, 0, 0, CARD_H);
  paper.addColorStop(0, '#ffffff');
  paper.addColorStop(1, '#f1efe9');
  ink.fillStyle = paper;
  ink.fillRect(0, 0, CARD_W, CARD_H);
  ink.strokeStyle = 'rgba(15,23,42,0.16)';
  ink.lineWidth = 5;
  ink.beginPath();
  ink.roundRect(3, 3, CARD_W - 6, CARD_H - 6, 30);
  ink.stroke();
  const suit = suitOf(id);
  const rank = RANKS[rankOf(id)]!;
  ink.fillStyle = (fourColor ? FOUR_COLOR : TWO_COLOR)[suit]!;
  // Jumbo index: the rank has to read from across the table, so it gets the
  // top half of the card and the suit gets the bottom.
  ink.textAlign = 'center';
  ink.font = '800 196px system-ui, sans-serif';
  ink.fillText(rank, 104, 178);
  ink.font = '132px system-ui, sans-serif';
  ink.fillText(SUIT_GLYPHS[suit]!, 104, 306);
  ink.globalAlpha = 0.92;
  ink.font = '168px system-ui, sans-serif';
  ink.fillText(SUIT_GLYPHS[suit]!, CARD_W - 92, CARD_H - 44);
  ink.globalAlpha = 1;
  const map = keep(texture(element));
  cardMaps.set(key, map);
  return map;
}

function cardBack(colorway: CardBack) {
  const key = `back:${colorway}`;
  const cached = cardMaps.get(key);
  if (cached) return cached;
  const { element, ink } = canvas(CARD_W, CARD_H);
  ink.beginPath();
  ink.roundRect(3, 3, CARD_W - 6, CARD_H - 6, 30);
  ink.clip();
  ink.fillStyle = '#f7f5ef';
  ink.fillRect(0, 0, CARD_W, CARD_H);
  ink.beginPath();
  ink.roundRect(13, 13, CARD_W - 26, CARD_H - 26, 22);
  ink.clip();
  ink.fillStyle = CARD_BACKS[colorway];
  ink.fillRect(0, 0, CARD_W, CARD_H);
  ink.fillStyle = 'rgba(0,0,0,0.3)';
  ink.fillRect(0, 0, CARD_W, CARD_H);
  ink.strokeStyle = 'rgba(255,255,255,0.13)';
  ink.lineWidth = 3;
  for (let offset = -CARD_H; offset < CARD_W + CARD_H; offset += 30) {
    ink.beginPath();
    ink.moveTo(offset, 0);
    ink.lineTo(offset + CARD_H, CARD_H);
    ink.moveTo(offset, CARD_H);
    ink.lineTo(offset + CARD_H, 0);
    ink.stroke();
  }
  ink.fillStyle = CARD_BACKS[colorway];
  ink.beginPath();
  ink.ellipse(CARD_W / 2, CARD_H / 2, 78, 78, 0, 0, Math.PI * 2);
  ink.fill();
  ink.strokeStyle = 'rgba(255,255,255,0.75)';
  ink.lineWidth = 4;
  ink.stroke();
  ink.fillStyle = 'rgba(255,255,255,0.92)';
  ink.textAlign = 'center';
  ink.font = '700 50px system-ui, sans-serif';
  ink.fillText('4AM', CARD_W / 2, CARD_H / 2 + 18);
  const map = keep(texture(element));
  cardMaps.set(key, map);
  return map;
}

const cardShape = keep(new THREE.PlaneGeometry(1, 1.39));
const cardMaterials = new Map<THREE.Texture, THREE.MeshStandardMaterial>();
function cardMaterial(map: THREE.Texture, selfLight = 0.3) {
  let material = cardMaterials.get(map);
  if (!material) {
    // Lit like everything else on the felt, with enough self-light that a rank
    // stays readable in the darker corners of the room.
    material = keep(
      new THREE.MeshStandardMaterial({
        map,
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: selfLight,
        roughness: 0.5,
        alphaTest: 0.5,
      }),
    );
    cardMaterials.set(map, material);
  }
  return material;
}

let softShadow: THREE.MeshBasicMaterial | undefined;
function contactShadow() {
  if (!softShadow) {
    const { element, ink } = canvas(128, 128);
    const fade = ink.createRadialGradient(64, 64, 18, 64, 64, 64);
    fade.addColorStop(0, 'rgba(0,0,0,0.5)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ink.fillStyle = fade;
    ink.fillRect(0, 0, 128, 128);
    softShadow = keep(
      new THREE.MeshBasicMaterial({
        map: keep(texture(element, 1)),
        transparent: true,
        depthWrite: false,
      }),
    );
  }
  return softShadow;
}

/** A card resting on the felt: the tilt raises the pivot just enough that
 *  the near edge never clips through the table surface. */
export function makeCard(
  id: CardId | null,
  look: CardLook = DEFAULT_CARD_LOOK,
  w = 0.55,
  tilt = 0.14,
): THREE.Mesh {
  const h = w * 1.39;
  const back = cardMaterial(cardBack(look.back), 0.04);
  const mesh = new THREE.Mesh(
    cardShape,
    id === null ? back : cardMaterial(cardFace(id, look.fourColor)),
  );
  mesh.scale.set(w, w, 1);
  if (id !== null) {
    const reverse = new THREE.Mesh(cardShape, back);
    reverse.rotation.y = Math.PI;
    reverse.position.z = -0.004;
    mesh.add(reverse);
  }
  // A soft pool of shade keeps a card from looking pasted onto the cloth.
  const shade = new THREE.Mesh(cardShape, contactShadow());
  shade.name = 'card-shade';
  shade.scale.set(1.22, 1.16, 1);
  shade.position.z = -0.012;
  shade.renderOrder = -1;
  mesh.add(shade);
  mesh.userData.cardWidth = w;
  mesh.userData.shade = shade;
  mesh.rotation.x = -Math.PI / 2 + tilt;
  mesh.position.y = FELT_TOP + 0.02 + Math.sin(tilt) * (h / 2);
  return mesh;
}

/** The dealer's deck: a squared stack the hole cards are dealt from. */
export function buildDeck(look: CardLook = DEFAULT_CARD_LOOK) {
  const deck = new THREE.Group();
  deck.name = 'dealer-deck';
  const edge = keep(new THREE.MeshStandardMaterial({ color: 0xece8dd, roughness: 0.7 }));
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.61), edge);
  block.position.y = FELT_TOP + 0.05;
  block.castShadow = true;
  deck.add(block);
  const top = makeCard(null, look, 0.44, 0);
  top.position.y = FELT_TOP + 0.097;
  top.userData.shade.visible = false;
  deck.add(top);
  const shade = new THREE.Mesh(cardShape, contactShadow());
  shade.rotation.x = -Math.PI / 2;
  shade.scale.set(0.62, 0.6, 1);
  shade.position.y = FELT_TOP + 0.006;
  deck.add(shade);
  return deck;
}

/* ── chips ──────────────────────────────────────────────────────────────── */

// 100bb, 25bb, 5bb, 1bb - the same tier colours as the 2D table
const CHIP_TIERS = [
  { body: '#262a35', spot: '#e9c46a' },
  { body: '#10a36f', spot: '#f4f1e8' },
  { body: '#e0445c', spot: '#f4f1e8' },
  { body: '#f2c14e', spot: '#fffaf0' },
];
export const CHIP_RADIUS = 0.13;
export const CHIP_HEIGHT = 0.046;

export function chipSplit(amount: number, bb: number, cap = 6): number[] {
  const unit = Math.max(1, bb);
  const denoms = [unit * 100, unit * 25, unit * 5, unit];
  const counts = [0, 0, 0, 0];
  let rest = amount;
  denoms.forEach((d, i) => {
    counts[i] = Math.min(Math.floor(rest / d), cap);
    rest -= counts[i]! * d;
  });
  if (!counts.some((c) => c > 0)) counts[3] = 1;
  return counts;
}

const chipShape = keep(new THREE.CylinderGeometry(CHIP_RADIUS, CHIP_RADIUS, CHIP_HEIGHT, 28));
const chipMaterials: THREE.Material[][] = [];
function chipMaterial(tier: number) {
  if (chipMaterials[tier]) return chipMaterials[tier]!;
  const { body, spot } = CHIP_TIERS[tier]!;
  // Edge: six inlaid spots around the rim.
  const edge = canvas(384, 32);
  edge.ink.fillStyle = body;
  edge.ink.fillRect(0, 0, 384, 32);
  edge.ink.fillStyle = spot;
  for (let i = 0; i < 6; i++) edge.ink.fillRect(i * 64 + 6, 5, 26, 22);
  edge.ink.fillStyle = 'rgba(0,0,0,0.22)';
  edge.ink.fillRect(0, 0, 384, 3);
  edge.ink.fillRect(0, 29, 384, 3);
  // Face: spotted rim, a recessed ring and a plain centre.
  const face = canvas(192, 192);
  const ink = face.ink;
  ink.fillStyle = body;
  ink.fillRect(0, 0, 192, 192);
  ink.translate(96, 96);
  ink.fillStyle = spot;
  for (let i = 0; i < 6; i++) {
    ink.save();
    ink.rotate((i / 6) * Math.PI * 2);
    ink.fillRect(-13, -96, 26, 26);
    ink.restore();
  }
  ink.beginPath();
  ink.arc(0, 0, 64, 0, Math.PI * 2);
  ink.fillStyle = body;
  ink.fill();
  ink.lineWidth = 5;
  ink.strokeStyle = spot;
  ink.globalAlpha = 0.85;
  ink.stroke();
  ink.globalAlpha = 1;
  ink.beginPath();
  ink.arc(0, 0, 40, 0, Math.PI * 2);
  ink.fillStyle = 'rgba(255,255,255,0.14)';
  ink.fill();
  const side = keep(
    new THREE.MeshStandardMaterial({
      map: keep(texture(edge.element, 4)),
      roughness: 0.46,
      metalness: 0.08,
    }),
  );
  const cap = keep(
    new THREE.MeshStandardMaterial({
      map: keep(texture(face.element, 4)),
      roughness: 0.5,
      metalness: 0.08,
    }),
  );
  chipMaterials[tier] = [side, cap, cap];
  return chipMaterials[tier]!;
}

/** One loose chip, for a toss or a slide. */
export function makeChip(tier = 3) {
  const chip = new THREE.Mesh(chipShape, chipMaterial(tier));
  chip.castShadow = true;
  return chip;
}

/** A bet as real stacks: one column per denomination, each chip a little off
 *  square the way a hand-stacked pile is. `compact` makes a single column. */
export function buildChips(amount: number, bb: number, compact = false): THREE.Group {
  const group = new THREE.Group();
  const counts = chipSplit(amount, bb);
  let column = 0;
  let level = 0;
  counts.forEach((count, tier) => {
    if (count === 0) return;
    for (let i = 0; i < count; i++) {
      const chip = makeChip(tier);
      const n = column * 7 + i;
      // deterministic scatter: the same bet always looks the same
      const wobble = Math.sin(n * 12.9898) * 43758.5453;
      const jitter = wobble - Math.floor(wobble) - 0.5;
      chip.position.set(
        (compact ? 0 : column * 0.3) + jitter * 0.022,
        CHIP_HEIGHT / 2 + (compact ? level++ : i) * (CHIP_HEIGHT + 0.003),
        Math.cos(n * 3.7) * 0.012,
      );
      chip.rotation.y = jitter * 2.4;
      group.add(chip);
    }
    column++;
  });
  if (!compact)
    group.children.forEach((chip) => {
      chip.position.x -= ((column - 1) * 0.3) / 2;
    });
  group.userData.amount = amount;
  return group;
}

/* ── seat markers ───────────────────────────────────────────────────────── */

const markerMaterials = new Map<string, THREE.Material[]>();
const markerShape = keep(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 32));
/** Dealer button and blind markers, lying on the felt beside a player's bet. */
export function buildMarker(kind: 'D' | 'SB' | 'BB') {
  let materials = markerMaterials.get(kind);
  if (!materials) {
    const { element, ink } = canvas(160, 160);
    const fill = kind === 'D' ? '#f6f1e4' : kind === 'SB' ? '#3f7fbf' : '#d9a441';
    ink.fillStyle = fill;
    ink.fillRect(0, 0, 160, 160);
    ink.beginPath();
    ink.arc(80, 80, 66, 0, Math.PI * 2);
    ink.strokeStyle = kind === 'D' ? 'rgba(20,30,40,0.35)' : 'rgba(255,255,255,0.55)';
    ink.lineWidth = 5;
    ink.stroke();
    ink.fillStyle = kind === 'D' ? '#16202e' : '#ffffff';
    ink.textAlign = 'center';
    ink.font = `800 ${kind === 'D' ? 86 : 62}px system-ui, sans-serif`;
    ink.fillText(kind, 80, kind === 'D' ? 110 : 102);
    const rim = keep(new THREE.MeshStandardMaterial({ color: fill, roughness: 0.5 }));
    const top = keep(
      new THREE.MeshStandardMaterial({ map: keep(texture(element, 4)), roughness: 0.5 }),
    );
    materials = [rim, top, rim];
    markerMaterials.set(kind, materials);
  }
  const marker = new THREE.Mesh(markerShape, materials);
  marker.name = `marker-${kind}`;
  marker.position.y = FELT_TOP + 0.02;
  marker.castShadow = true;
  if (kind !== 'D') marker.scale.setScalar(0.78);
  return marker;
}

/* ── name tags ──────────────────────────────────────────────────────────── */

export interface TagInfo {
  name: string;
  /** Second line: a stack, or where the player is. */
  detail: string;
  /** Short state shown as a pill: Folded, All-in, Call 40… */
  status?: string;
  tone?: 'idle' | 'turn' | 'muted' | 'win' | 'pot';
}

const TAG_W = 512;
const TAG_H = 208;
const tagMaps = new Map<string, THREE.CanvasTexture>();
const TONES = {
  idle: { edge: 'rgba(190,214,208,0.55)', text: '#f4f7f6', sub: '#bed6d0' },
  turn: { edge: '#f1cf7c', text: '#ffffff', sub: '#f1cf7c' },
  muted: { edge: 'rgba(190,214,208,0.25)', text: '#9fb1ae', sub: '#7d908d' },
  win: { edge: '#5ee0a5', text: '#ffffff', sub: '#5ee0a5' },
  pot: { edge: 'rgba(241,207,124,0.75)', text: '#f1cf7c', sub: '#ffffff' },
};

function tagTexture(info: TagInfo) {
  const tone = info.tone ?? 'idle';
  const key = `${info.name}|${info.detail}|${info.status ?? ''}|${tone}`;
  const cached = tagMaps.get(key);
  if (cached) {
    // refresh recency: Map iteration order is insertion order
    tagMaps.delete(key);
    tagMaps.set(key, cached);
    return cached;
  }
  const { element, ink } = canvas(TAG_W, TAG_H);
  const colors = TONES[tone];
  const plateTop = info.status ? 60 : 34;
  if (tone === 'turn' || tone === 'win') {
    ink.shadowColor = colors.edge;
    ink.shadowBlur = 26;
  }
  ink.fillStyle = 'rgba(9,22,26,0.9)';
  ink.beginPath();
  ink.roundRect(26, plateTop, TAG_W - 52, TAG_H - plateTop - 26, 34);
  ink.fill();
  ink.shadowBlur = 0;
  ink.strokeStyle = colors.edge;
  ink.lineWidth = tone === 'turn' || tone === 'win' ? 6 : 4;
  ink.stroke();
  ink.textAlign = 'center';
  ink.fillStyle = colors.text;
  ink.font = '700 54px system-ui, sans-serif';
  const name = info.name.length > 13 ? `${info.name.slice(0, 12)}…` : info.name;
  const lineOne = plateTop + (TAG_H - plateTop - 26) / 2 - 6;
  ink.fillText(name, TAG_W / 2, lineOne);
  ink.fillStyle = colors.sub;
  ink.font = '600 44px ui-monospace, SFMono-Regular, Menlo, monospace';
  ink.fillText(info.detail, TAG_W / 2, lineOne + 52);
  if (info.status) {
    ink.font = '700 40px system-ui, sans-serif';
    const width = Math.min(TAG_W - 70, ink.measureText(info.status).width + 56);
    ink.fillStyle = colors.edge.startsWith('rgba') ? '#bed6d0' : colors.edge;
    ink.beginPath();
    ink.roundRect((TAG_W - width) / 2, 4, width, 60, 30);
    ink.fill();
    ink.fillStyle = '#0b1b1f';
    ink.fillText(info.status, TAG_W / 2, 48, TAG_W - 110);
  }
  const map = keep(texture(element, 4));
  tagMaps.set(key, map);
  // Stacks change every bet; keep the cache from growing through a long session.
  if (tagMaps.size > 96) {
    const oldest = tagMaps.keys().next().value as string;
    tagMaps.get(oldest)?.dispose();
    tagMaps.delete(oldest);
  }
  return map;
}

export const TAG_ASPECT = TAG_H / TAG_W;

/** A floating name plate. The sprite owns its material; the texture is shared. */
export function buildTag(info: TagInfo) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tagTexture(info), transparent: true, depthWrite: false }),
  );
  sprite.scale.set(1.5, 1.5 * TAG_ASPECT, 1);
  return sprite;
}

/* ── turn timer ─────────────────────────────────────────────────────────── */

/** A floor ring that drains with the clock of whoever is to act. */
export function buildTurnRing() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      progress: { value: 1 },
      tint: { value: new THREE.Color(0xf1cf7c) },
      pulse: { value: 0 },
    },
    vertexShader:
      'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv;
      uniform float progress;
      uniform float pulse;
      uniform vec3 tint;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float turn = atan(p.x, -p.y) / 6.2831853 + 0.5;
        float band = smoothstep(0.82, 0.85, r) * (1.0 - smoothstep(0.93, 0.96, r));
        float halo = (1.0 - smoothstep(0.55, 1.0, r)) * 0.16 * (0.6 + 0.4 * pulse);
        float lit = step(turn, progress);
        float alpha = band * mix(0.16, 0.95, lit) + halo * smoothstep(0.2, 0.6, r);
        gl_FragColor = vec4(tint, alpha);
      }`,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), material);
  ring.name = 'turn-timer';
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 1;
  ring.visible = false;
  return ring;
}

/** How much of a turn is left, 1 → 0. Unlimited clocks stay full. */
export function turnProgress(deadline: number | null, totalMs: number | null, now: number) {
  if (deadline === null || !totalMs || totalMs <= 0) return 1;
  return Math.min(1, Math.max(0, (deadline - now) / totalMs));
}

/* ── callouts ───────────────────────────────────────────────────────────── */

const calloutMaps = new Map<string, THREE.CanvasTexture>();
/** A short burst of text over the scene: POW!, +1,240, an emoji. */
export function buildCallout(text: string, color = '#fbbf24', plate = true) {
  const key = `${text}|${color}|${plate}`;
  let map = calloutMaps.get(key);
  if (!map) {
    const { element, ink } = canvas(384, 160);
    ink.textAlign = 'center';
    if (plate) {
      ink.fillStyle = 'rgba(9,22,26,0.9)';
      ink.beginPath();
      ink.roundRect(12, 22, 360, 116, 34);
      ink.fill();
      ink.strokeStyle = color;
      ink.lineWidth = 5;
      ink.stroke();
      ink.fillStyle = color;
      ink.font = '800 68px system-ui, sans-serif';
      ink.fillText(text, 192, 104, 330);
    } else {
      ink.font = '118px system-ui, sans-serif';
      ink.fillText(text, 192, 122);
    }
    map = keep(texture(element, 4));
    calloutMaps.set(key, map);
    if (calloutMaps.size > 64) {
      const oldest = calloutMaps.keys().next().value as string;
      calloutMaps.get(oldest)?.dispose();
      calloutMaps.delete(oldest);
    }
  }
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }),
  );
  sprite.scale.set(1.3, 1.3 * (160 / 384), 1);
  return sprite;
}

let chevronMap: THREE.CanvasTexture | undefined;
/** The bobbing pointer over whoever is on the clock. */
export function buildTurnPointer() {
  if (!chevronMap) {
    const { element, ink } = canvas(128, 128);
    ink.shadowColor = '#f1cf7c';
    ink.shadowBlur = 18;
    ink.fillStyle = '#f1cf7c';
    ink.beginPath();
    ink.moveTo(24, 34);
    ink.lineTo(104, 34);
    ink.quadraticCurveTo(110, 36, 106, 44);
    ink.lineTo(70, 98);
    ink.quadraticCurveTo(64, 104, 58, 98);
    ink.lineTo(22, 44);
    ink.quadraticCurveTo(18, 36, 24, 34);
    ink.fill();
    chevronMap = keep(texture(element, 2));
  }
  const pointer = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: chevronMap, transparent: true, depthWrite: false }),
  );
  pointer.name = 'turn-pointer';
  pointer.scale.setScalar(0.42);
  pointer.visible = false;
  return pointer;
}

/* ── hover ──────────────────────────────────────────────────────────────── */

/** A thin ring on the floor under whatever the pointer can act on. */
export function buildHoverRing() {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1, 56),
    new THREE.MeshBasicMaterial({
      color: 0xf1cf7c,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  ring.name = 'hover-ring';
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  return ring;
}
