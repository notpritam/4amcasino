// ABOUTME: Luxury casino poker table: speed-cloth baize felt with PBR micro-weave,
// ABOUTME: mahogany racetrack with brass cup holders, dealer chip tray, tufted leather rail & pedestals.
import * as THREE from 'three';
import { loadPBRMaps } from './assets3d.ts';
import { FELT_TOP } from './props.ts';

export const TABLE_A = 4.65;
export const TABLE_B = 3;

export const POT_SPOT = { x: 2.2, z: -0.22 };
export const DECK_SPOT = { x: -2.05, z: -0.2 };

function ellipse(rx: number, rz: number, y: number, steps = 128) {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * rx, y, Math.sin(a) * rz));
  }
  return new THREE.CatmullRomCurve3(points, true);
}

function feltTexture(anisotropy: number) {
  const w = 1536,
    h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Deep tournament emerald baize with overhead chandelier pool illumination
  const shade = ctx.createRadialGradient(w / 2, h / 2, 70, w / 2, h / 2, w * 0.52);
  shade.addColorStop(0, '#1c634b');
  shade.addColorStop(0.45, '#134d3a');
  shade.addColorStop(0.82, '#0d3629');
  shade.addColorStop(1, '#08251c');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  // Authentic diamond speed-cloth weave pattern (subtle gold-green threads)
  ctx.strokeStyle = 'rgba(218, 190, 130, 0.045)';
  ctx.lineWidth = 1.2;
  const step = 28;
  for (let y = -step; y < h + step; y += step) {
    for (let x = -step; x < w + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + 8, y);
      ctx.lineTo(x, y + 8);
      ctx.lineTo(x - 8, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Fine woolen nap micro-speckle
  let seed = 419;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // Double gilded casino betting line
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = 'rgba(216, 182, 108, 0.58)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.33, h * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(216, 182, 108, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.343, h * 0.333, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Outer felt perimeter hairline
  ctx.strokeStyle = 'rgba(216, 182, 108, 0.32)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.445, h * 0.432, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle five-card community board guides
  ctx.strokeStyle = 'rgba(216, 182, 108, 0.16)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.roundRect(i * 114 - 44, -66, 88, 132, 8);
    ctx.stroke();
  }

  // Pot ring
  const potX = (POT_SPOT.x / TABLE_A) * (w / 2);
  const potY = (POT_SPOT.z / TABLE_B) * (h / 2);
  ctx.strokeStyle = 'rgba(216, 182, 108, 0.42)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(potX, potY, 64, 0, Math.PI * 2);
  ctx.stroke();

  // 4AM Casino gilded crest watermark
  ctx.fillStyle = 'rgba(232, 206, 146, 0.24)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('4 A M   C A S I N O', 0, 128);
  ctx.font = '500 18px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 206, 146, 0.18)';
  ctx.fillText('HIGH STAKES  ·  PRIVATE SALON', 0, 166);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/** Dealer bank chip rack built along the far rail edge so the table reads as a real casino table. */
function buildDealerChipTray(brass: THREE.Material, darkWood: THREE.Material) {
  const tray = new THREE.Group();
  tray.name = 'dealer-chip-tray';
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.42), darkWood);
  base.castShadow = base.receiveShadow = true;
  tray.add(base);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.025, 0.46), brass);
  rim.position.y = -0.02;
  tray.add(rim);

  const chipColors = [0xf4f1ea, 0xc0323a, 0x1e7d52, 0x1c1f26, 0x6b3fa0, 0xd4a438];
  const chipGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.022, 18);
  chipColors.forEach((hex, col) => {
    const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.34, metalness: 0.08 });
    for (let row = 0; row < 9; row++) {
      const chip = new THREE.Mesh(chipGeo, mat);
      chip.rotation.x = Math.PI / 2;
      chip.position.set(-0.46 + col * 0.184, 0.036, -0.11 + row * 0.026);
      chip.castShadow = true;
      tray.add(chip);
    }
  });

  // Brass drop-box slot beside the tray
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.014, 0.07), brass);
  slot.position.set(0.76, 0.022, 0);
  tray.add(slot);
  return tray;
}

export function buildTable(anisotropy = 8) {
  const table = new THREE.Group();
  table.name = 'poker-table';

  const woodMaps = loadPBRMaps('dark_wood', 3, 2, anisotropy);
  const leatherMaps = loadPBRMaps('brown_leather', 8, 2, anisotropy);
  const feltPbr = loadPBRMaps('velour_velvet', 6, 4, anisotropy);

  const mahogany = new THREE.MeshStandardMaterial({
    color: 0x5c3622,
    map: woodMaps.map,
    normalMap: woodMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: woodMaps.roughnessMap,
    roughness: 0.38,
    metalness: 0.08,
  });
  const darkMahogany = new THREE.MeshStandardMaterial({
    color: 0x351e13,
    map: woodMaps.map,
    normalMap: woodMaps.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.48,
    metalness: 0.06,
  });
  const leather = new THREE.MeshStandardMaterial({
    color: 0x3a2318,
    map: leatherMaps.map,
    normalMap: leatherMaps.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: leatherMaps.roughnessMap,
    roughness: 0.56,
    metalness: 0.06,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd4b06a,
    metalness: 0.88,
    roughness: 0.22,
  });

  const add = <T extends THREE.Object3D>(obj: T) => {
    obj.castShadow = true;
    obj.receiveShadow = true;
    table.add(obj);
    return obj;
  };

  // Mahogany oval table carcass (bottom at y = 0.82 for clean knee/thigh tuck under rail)
  const slab = add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(1, 0.96, 0.20, 96),
      [mahogany, darkMahogany, darkMahogany],
    ),
  );
  slab.scale.set(TABLE_A + 0.14, 1, TABLE_B + 0.14);
  slab.position.y = FELT_TOP - 0.105;

  // Polished mahogany racetrack ring inside the leather rail
  const raceShape = new THREE.Shape();
  raceShape.absellipse(0, 0, TABLE_A - 0.08, TABLE_B - 0.08, 0, Math.PI * 2, false, 0);
  const feltHole = new THREE.Path();
  feltHole.absellipse(0, 0, TABLE_A - 0.52, TABLE_B - 0.44, 0, Math.PI * 2, true, 0);
  raceShape.holes.push(feltHole);
  const racetrack = add(new THREE.Mesh(new THREE.ShapeGeometry(raceShape, 96), mahogany));
  racetrack.rotation.x = -Math.PI / 2;
  racetrack.position.y = FELT_TOP + 0.002;

  // Embedded brushed-brass cup holders around the mahogany racetrack (9 seats)
  const cupOuter = new THREE.CylinderGeometry(0.115, 0.11, 0.02, 24);
  const cupWell = new THREE.CylinderGeometry(0.085, 0.085, 0.024, 20);
  const cupDark = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.7, metalness: 0.4 });
  for (let s = 0; s < 9; s++) {
    const a = Math.PI / 2 + ((s + 0.34) / 9) * Math.PI * 2;
    const cx = Math.cos(a) * (TABLE_A - 0.31);
    const cz = Math.sin(a) * (TABLE_B - 0.26);
    const ring = new THREE.Mesh(cupOuter, brass);
    ring.position.set(cx, FELT_TOP + 0.004, cz);
    table.add(ring);
    const well = new THREE.Mesh(cupWell, cupDark);
    well.position.set(cx, FELT_TOP + 0.005, cz);
    table.add(well);
  }

  // Printed speed-cloth casino baize felt with PBR micro-weave normal map
  const feltTex = feltTexture(anisotropy);
  const feltMat = new THREE.MeshStandardMaterial({
    color: feltTex ? 0xffffff : 0x154f3c,
    map: feltTex ?? undefined,
    normalMap: feltPbr.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.91,
    metalness: 0.02,
  });
  const feltShape = new THREE.Shape();
  feltShape.absellipse(0, 0, TABLE_A - 0.08, TABLE_B - 0.08, 0, Math.PI * 2, false, 0);
  const feltGeo = new THREE.ShapeGeometry(feltShape, 96);
  const pos = feltGeo.attributes.position as THREE.BufferAttribute;
  const uv = feltGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (2 * TABLE_A) + 0.5, 0.5 + pos.getY(i) / (2 * TABLE_B));
  }
  const surface = add(new THREE.Mesh(feltGeo, feltMat));
  surface.name = 'felt';
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = FELT_TOP;
  surface.castShadow = false;

  // Plush tufted espresso leather padded armrest rail (top at y = 1.19 for natural forearm rest)
  const rail = add(
    new THREE.Mesh(
      new THREE.TubeGeometry(ellipse(TABLE_A, TABLE_B, 0), 160, 0.21, 24, true),
      leather,
    ),
  );
  rail.name = 'rail';
  rail.scale.set(1, 0.56, 1);
  rail.position.y = FELT_TOP + 0.056;

  // Double brushed-brass casino molding rings (inner felt edge + outer rail skirt)
  const innerBrass = add(
    new THREE.Mesh(
      new THREE.TubeGeometry(ellipse(TABLE_A - 0.52, TABLE_B - 0.44, 0), 140, 0.016, 10, true),
      brass,
    ),
  );
  innerBrass.position.y = FELT_TOP + 0.008;

  const railBrass = add(
    new THREE.Mesh(
      new THREE.TubeGeometry(ellipse(TABLE_A - 0.2, TABLE_B - 0.2, 0), 140, 0.022, 10, true),
      brass,
    ),
  );
  railBrass.position.y = FELT_TOP + 0.012;

  const skirtBrass = add(
    new THREE.Mesh(
      new THREE.TubeGeometry(ellipse(TABLE_A + 0.14, TABLE_B + 0.14, 0), 140, 0.02, 10, true),
      brass,
    ),
  );
  skirtBrass.position.y = FELT_TOP - 0.19;

  // Warm recessed LED amber underglow beneath the rail
  const glow = new THREE.Mesh(
    new THREE.TubeGeometry(ellipse(TABLE_A - 0.18, TABLE_B - 0.18, 0), 140, 0.018, 6, true),
    new THREE.MeshBasicMaterial({ color: 0xf4c878 }),
  );
  glow.name = 'table-underglow';
  glow.position.y = FELT_TOP - 0.205;
  table.add(glow);

  // Dealer bank chip tray along the far edge (clear of all 9 seats and cards)
  const chipTray = buildDealerChipTray(brass, darkMahogany);
  chipTray.position.set(0, FELT_TOP + 0.01, -(TABLE_B - 0.26));
  table.add(chipTray);

  // Turned mahogany twin pedestals + brass base collars + brass footrest rail
  for (const side of [-1, 1]) {
    const column = add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.64, 32), mahogany));
    column.position.set(side * 2.05, 0.38, 0);
    const upperCollar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 32), brass));
    upperCollar.position.set(side * 2.05, 0.68, 0);
    const lowerCollar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.045, 32), brass));
    lowerCollar.position.set(side * 2.05, 0.08, 0);
    const foot = add(new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.78, 0.065, 36), darkMahogany));
    foot.position.set(side * 2.05, 0.032, 0);
  }
  const stretcher = add(new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 0.24), darkMahogany));
  stretcher.position.y = 0.28;
  const footRail = add(
    new THREE.Mesh(new THREE.TubeGeometry(ellipse(TABLE_A - 0.85, TABLE_B - 0.72, 0), 120, 0.025, 10, true), brass),
  );
  footRail.position.y = 0.18;

  return { table, surface, rail, slab };
}
