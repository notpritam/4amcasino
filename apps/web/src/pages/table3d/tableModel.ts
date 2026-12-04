// ABOUTME: The poker table as a piece of furniture - speed-cloth felt with a betting
// ABOUTME: line, a padded leather rail with brass trim, a walnut apron and two pedestals.
// ABOUTME: Its footprint matches the shared lounge collision map (4.65 x 3.0 ellipse).
import * as THREE from 'three';
import { FELT_TOP } from './props.ts';

export const TABLE_A = 4.65;
export const TABLE_B = 3;
/** Where the pot is stacked, and where the dealer's deck rests. */
export const POT_SPOT = { x: 2.2, z: -0.22 };
export const DECK_SPOT = { x: -2.05, z: -0.2 };

/** A closed ellipse on the horizontal plane, for rails and trim. */
function ellipse(a: number, b: number, y: number) {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 96; i++) {
    const angle = (i / 96) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * a, y, Math.sin(angle) * b));
  }
  return new THREE.CatmullRomCurve3(points, true);
}

function feltTexture(anisotropy: number) {
  const size = 1024;
  const element = document.createElement('canvas');
  element.width = element.height = size;
  const ink = element.getContext('2d')!;
  // Brighter under the light, deeper toward the rail.
  const cloth = ink.createRadialGradient(512, 512, 60, 512, 512, 540);
  cloth.addColorStop(0, '#1f5a54');
  cloth.addColorStop(0.62, '#184740');
  cloth.addColorStop(1, '#103029');
  ink.fillStyle = cloth;
  ink.fillRect(0, 0, size, size);
  // Woven speckle. Deterministic, so every client draws the same cloth.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    ink.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.05)';
    ink.fillRect(random() * size, random() * size, 2, 2);
  }
  // The betting line: chips across it are committed.
  ink.beginPath();
  ink.arc(512, 512, 372, 0, Math.PI * 2);
  ink.strokeStyle = 'rgba(214,190,138,0.5)';
  ink.lineWidth = 3;
  ink.stroke();
  for (const radius of [486, 476]) {
    ink.beginPath();
    ink.arc(512, 512, radius, 0, Math.PI * 2);
    ink.strokeStyle = radius === 486 ? 'rgba(214,190,138,0.7)' : 'rgba(120,170,158,0.5)';
    ink.lineWidth = 2;
    ink.stroke();
  }
  // A painted home for the pot.
  ink.save();
  ink.translate(512 + (POT_SPOT.x / TABLE_A) * 512, 512 + (POT_SPOT.z / TABLE_B) * 512);
  // The cloth is stretched along the table, so pre-squash to stay round.
  ink.scale(TABLE_B / TABLE_A, 1);
  ink.beginPath();
  ink.arc(0, 0, 80, 0, Math.PI * 2);
  ink.strokeStyle = 'rgba(214,190,138,0.36)';
  ink.lineWidth = 3;
  ink.stroke();
  ink.restore();
  ink.save();
  ink.translate(512, 716);
  ink.scale(TABLE_B / TABLE_A, 1);
  ink.textAlign = 'center';
  ink.fillStyle = 'rgba(150,190,178,0.62)';
  ink.font = '700 74px system-ui, sans-serif';
  ink.fillText('4 A M', 0, 0);
  ink.font = '600 25px system-ui, sans-serif';
  ink.fillStyle = 'rgba(150,190,178,0.5)';
  ink.fillText('A SEAT AT YOUR TABLE', 0, 44);
  ink.restore();
  const map = new THREE.CanvasTexture(element);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  return map;
}

export function buildTable(anisotropy = 8) {
  const table = new THREE.Group();
  table.name = 'poker-table';
  const walnut = new THREE.MeshStandardMaterial({
    color: 0x3a2a20,
    roughness: 0.52,
    metalness: 0.05,
  });
  const darkWalnut = new THREE.MeshStandardMaterial({ color: 0x271b15, roughness: 0.6 });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc2a468,
    roughness: 0.3,
    metalness: 0.85,
  });
  const leather = new THREE.MeshPhysicalMaterial({
    color: 0x2a1f1a,
    roughness: 0.5,
    clearcoat: 0.35,
    clearcoatRoughness: 0.55,
  });
  const add = (mesh: THREE.Mesh, cast = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    table.add(mesh);
    return mesh;
  };

  // Tabletop slab under the cloth.
  const slab = add(
    new THREE.Mesh(new THREE.CylinderGeometry(TABLE_B, TABLE_B + 0.06, 0.2, 72), walnut),
  );
  slab.scale.x = TABLE_A / TABLE_B;
  slab.position.y = FELT_TOP - 0.1;
  // A recessed apron makes the top read as a slab, not a drum.
  const apron = add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(TABLE_B - 0.42, TABLE_B - 0.62, 0.26, 64),
      darkWalnut,
    ),
  );
  apron.scale.x = TABLE_A / TABLE_B;
  apron.position.y = FELT_TOP - 0.33;

  const surface = add(
    new THREE.Mesh(
      new THREE.CircleGeometry(TABLE_B - 0.03, 96),
      new THREE.MeshStandardMaterial({ map: feltTexture(anisotropy), roughness: 0.94 }),
    ),
    false,
  );
  surface.name = 'felt';
  surface.rotation.x = -Math.PI / 2;
  surface.scale.x = TABLE_A / TABLE_B;
  surface.position.y = FELT_TOP + 0.003;

  // Padded rail: an even tube around the ellipse, flattened into an armrest.
  const railPath = ellipse(TABLE_A + 0.05, TABLE_B + 0.05, 0);
  const rail = add(new THREE.Mesh(new THREE.TubeGeometry(railPath, 160, 0.21, 14, true), leather));
  rail.name = 'rail';
  rail.scale.y = 0.62;
  rail.position.y = FELT_TOP + 0.045;
  const trim = add(
    new THREE.Mesh(
      new THREE.TubeGeometry(ellipse(TABLE_A - 0.16, TABLE_B - 0.16, 0), 160, 0.016, 6, true),
      brass,
    ),
    false,
  );
  trim.position.y = FELT_TOP + 0.02;
  // A warm line of light under the lip lifts the table off the rug.
  const glow = new THREE.Mesh(
    new THREE.TubeGeometry(ellipse(TABLE_A - 0.22, TABLE_B - 0.22, 0), 160, 0.018, 6, true),
    new THREE.MeshBasicMaterial({ color: 0xf0c986 }),
  );
  glow.name = 'table-underglow';
  glow.position.y = FELT_TOP - 0.215;
  table.add(glow);

  // Two turned pedestals and a stretcher, clear of every seated player's knees.
  for (const side of [-1, 1]) {
    const column = add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.62, 28), walnut));
    column.position.set(side * 2.05, 0.37, 0);
    const collar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.035, 28), brass));
    collar.position.set(side * 2.05, 0.075, 0);
    const foot = add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.06, 32), darkWalnut));
    foot.position.set(side * 2.05, 0.03, 0);
  }
  const stretcher = add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.22), darkWalnut));
  stretcher.position.y = 0.3;
  return { table, surface, rail, slab };
}
