import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { loadCasinoProp, loadPBRMaps, type CasinoPropName } from './assets3d';

/** Cut away perimeter architecture only when the camera looks through it into the room. */
export function createLoungeCutaway(room: THREE.Group) {
  room.updateMatrixWorld(true);
  const walls = room.children.flatMap((object) => {
    if (object.userData.walkFloor || object instanceof THREE.Light) return [];
    const bounds = new THREE.Box3().setFromObject(object);
    if (bounds.isEmpty()) return [];
    const north = bounds.max.z < -8;
    const east = bounds.min.x > 11;
    const west = bounds.max.x < -11;
    return north || east || west ? [{ object, north, east, west }] : [];
  });
  return (camera: THREE.Vector3, target: THREE.Vector3) => {
    let changed = false;
    for (const { object, north, east, west } of walls) {
      const visible = !(
        (north && camera.z < -8 && target.z > -8) ||
        (east && camera.x > 11 && target.x < 11) ||
        (west && camera.x < -11 && target.x > -11)
      );
      if (object.visible !== visible) {
        object.visible = visible;
        changed = true;
      }
    }
    return changed;
  };
}

function attachProp(
  parent: THREE.Object3D,
  name: CasinoPropName,
  pos: [number, number, number],
  rotY = 0,
  scale: number | [number, number, number] = 1,
  onAttached?: (prop: THREE.Object3D) => void,
) {
  void loadCasinoProp(name).then((prop) => {
    if (!prop) return;
    prop.position.set(pos[0], pos[1], pos[2]);
    prop.rotation.y = rotY;
    if (Array.isArray(scale)) prop.scale.set(scale[0], scale[1], scale[2]);
    else prop.scale.setScalar(scale);
    parent.add(prop);
    onAttached?.(prop);
  });
}

/** An open-roof luxury midnight casino salon. All tall furnishings stay outside the playing area. */
export function buildLounge() {
  const room = new THREE.Group();
  room.name = 'midnight-lounge';

  const parquetMaps = loadPBRMaps('herringbone_parquet', 16, 16, 8);
  const walnutMaps = loadPBRMaps('black_walnut_veneer_01', 2, 2, 4);
  const darkWoodMaps = loadPBRMaps('dark_wood', 3, 2, 4);
  const marbleMaps = loadPBRMaps('marble_01', 2, 1, 4);
  const velvetMaps = loadPBRMaps('velour_velvet', 3, 3, 4);
  const rugMaps = loadPBRMaps('poly_wool_herringbone', 7, 5, 8);

  const material = (color: number, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const floorMat = new THREE.MeshStandardMaterial({
    color: parquetMaps.map ? 0x9b7a5e : 0x3a281e,
    map: parquetMaps.map ?? null,
    normalMap: parquetMaps.normalMap ?? null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: parquetMaps.roughnessMap ?? null,
    roughness: 0.42,
    metalness: 0.05,
  });

  const walnut = new THREE.MeshStandardMaterial({
    color: walnutMaps.map ? 0x856046 : 0x39251b,
    map: walnutMaps.map ?? null,
    normalMap: walnutMaps.normalMap ?? null,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: walnutMaps.roughnessMap ?? null,
    roughness: 0.46,
    metalness: 0.06,
  });

  const darkMahogany = new THREE.MeshStandardMaterial({
    color: darkWoodMaps.map ? 0x6f4730 : 0x2c1a12,
    map: darkWoodMaps.map ?? null,
    normalMap: darkWoodMaps.normalMap ?? null,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: darkWoodMaps.roughnessMap ?? null,
    roughness: 0.36,
    metalness: 0.08,
  });

  const marble = new THREE.MeshStandardMaterial({
    color: marbleMaps.map ? 0xe5dfd5 : 0x353b3b,
    map: marbleMaps.map ?? null,
    normalMap: marbleMaps.normalMap ?? null,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: marbleMaps.roughnessMap ?? null,
    roughness: 0.22,
    metalness: 0.08,
  });

  const wall = new THREE.MeshStandardMaterial({
    color: velvetMaps.map ? 0x1e3536 : 0x132629,
    map: velvetMaps.map ?? null,
    normalMap: velvetMaps.normalMap ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.88,
    metalness: 0.02,
  });

  const crimsonVelvet = new THREE.MeshStandardMaterial({
    color: velvetMaps.map ? 0x6e242c : 0x4b181f,
    map: velvetMaps.map ?? null,
    normalMap: velvetMaps.normalMap ?? null,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.9,
    metalness: 0.02,
  });

  const rugMat = new THREE.MeshStandardMaterial({
    color: rugMaps.map ? 0x223e3a : 0x182d2b,
    map: rugMaps.map ?? null,
    normalMap: rugMaps.normalMap ?? null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: rugMaps.roughnessMap ?? null,
    roughness: 0.92,
    metalness: 0.02,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd0a962,
    roughness: 0.26,
    metalness: 0.88,
  });
  const antiqueBronze = new THREE.MeshStandardMaterial({
    color: 0x6c5433,
    roughness: 0.38,
    metalness: 0.78,
  });
  const stone = material(0x222929, 0.45, 0.12);
  const fabric = material(0x213d39, 0.86);
  const upholstery = material(0x52392d, 0.78);
  const cushion = material(0x8e6142, 0.82);

  const softGlow = new THREE.MeshBasicMaterial({ color: 0xffd28e });
  const coolGlow = new THREE.MeshBasicMaterial({ color: 0x93c5d5 });
  const glow = new THREE.MeshStandardMaterial({
    color: 0xffe6b6,
    emissive: 0xffc978,
    emissiveIntensity: 1.15,
    roughness: 0.35,
  });

  const add = (
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = room,
  ) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (x: number, y: number, z: number, radius = 0.04) =>
    new RoundedBoxGeometry(x, y, z, 2, radius);

  // Seamless PBR herringbone hardwood salon floor.
  const floor = add(new THREE.PlaneGeometry(60, 60), floorMat, 0, -0.002, 0);
  floor.userData.walkFloor = true;
  floor.castShadow = false;
  floor.rotation.x = -Math.PI / 2;

  // Plush woven oval carpet framing the poker table & chairs.
  const rug = add(new THREE.CircleGeometry(1, 96), rugMat, 0, 0.004, 0);
  rug.rotation.x = -Math.PI / 2;
  rug.scale.set(7.55, 5.85, 1);
  rug.userData.walkFloor = true;
  rug.castShadow = false;

  // Outer crimson carpet border ring for Monte Carlo VIP contrast.
  const rugBorder = add(new THREE.RingGeometry(0.955, 1, 96), crimsonVelvet, 0, 0.006, 0);
  rugBorder.rotation.x = -Math.PI / 2;
  rugBorder.scale.set(7.55, 5.85, 1);
  rugBorder.userData.walkFloor = true;
  rugBorder.castShadow = false;

  // North panoramic wainscot, brass sill & dark window mullions overlooking the midnight skyline.
  add(box(27, 1.2, 0.25), walnut, 0, 0.6, -8.7);
  add(box(27, 0.055, 0.32), brass, 0, 1.22, -8.65);

  // Layered midnight city skyline with instanced warm/cool lit windows.
  const city = new THREE.Group();
  city.name = 'city-skyline';
  const silhouettes = [material(0x0f202c), material(0x162b38), material(0x1e3642)];
  const transform = new THREE.Object3D();
  const windows: THREE.Matrix4[] = [];
  const windowColors: THREE.Color[] = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 28; i++) {
      const x = (i - 13.5) * 1.55 + (layer % 2) * 0.65;
      const h = 1.7 + ((i * 13 + layer * 7) % 17) * 0.34;
      const z = -21 + layer * 3.6;
      const w = 0.85 + (i % 3) * 0.22;
      add(new THREE.BoxGeometry(w, h, 0.6), silhouettes[layer]!, x, h / 2 + 0.9, z, city);
      if (i % 7 === 2) {
        add(new THREE.BoxGeometry(0.035, 0.7, 0.035), silhouettes[layer]!, x, h + 1.25, z, city);
        add(new THREE.SphereGeometry(0.035, 6, 4), softGlow, x, h + 1.6, z, city);
      }
      for (let row = 0; row < Math.floor(h / 0.35); row++) {
        for (let col = 0; col < 3; col++) {
          if ((i * 19 + row * 7 + col * 3 + layer) % 5 < 2) continue;
          transform.position.set(x + (col - 1) * 0.23, 1.08 + row * 0.35, z + 0.31);
          transform.updateMatrix();
          windows.push(transform.matrix.clone());
          windowColors.push(new THREE.Color((i + row + col) % 4 ? 0xf2c588 : 0x8fc2d2));
        }
      }
    }
  }
  const cityWindows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.085, 0.14),
    new THREE.MeshBasicMaterial(),
    windows.length,
  );
  windows.forEach((matrix, i) => {
    cityWindows.setMatrixAt(i, matrix);
    cityWindows.setColorAt(i, windowColors[i]!);
  });
  city.add(cityWindows);
  room.add(city);

  // Perimeter walnut portal framing the skyline (strictly outside table overhead space).
  add(box(27, 0.3, 0.52), walnut, 0, 6.72, -8.7);
  add(box(26.4, 0.04, 0.06), softGlow, 0, 6.53, -8.4);

  // Velvet casino drapes framing the panoramic windows at far left and right.
  for (const side of [-1, 1]) {
    for (let fold = 0; fold < 4; fold++) {
      const drape = add(
        new THREE.CylinderGeometry(0.16, 0.2, 5.5, 12),
        crimsonVelvet,
        side * (11.15 - fold * 0.24),
        3.85,
        -8.48 + (fold % 2) * 0.06,
      );
      drape.castShadow = false;
    }
  }

  // East & West walnut-paneled salon walls with brass sconces & museum framed art.
  for (const side of [-1, 1]) {
    const wallGroup = new THREE.Group();
    wallGroup.name = side < 0 ? 'west-wall' : 'east-wall';
    add(box(0.45, 6.7, 0.55), walnut, side * 12, 3.35, -8.6, wallGroup);
    add(box(0.035, 5.8, 0.03), softGlow, side * 11.75, 3.1, -8.29, wallGroup);
    add(box(0.28, 4.4, 16.4), wall, side * 11.75, 2.2, -0.2, wallGroup);
    // Lower walnut wainscot & brass dado rail.
    add(box(0.32, 1.35, 16.2), walnut, side * 11.68, 0.68, -0.2, wallGroup);
    add(box(0.36, 0.07, 16.2), brass, side * 11.66, 1.38, -0.2, wallGroup);
    add(box(0.34, 0.08, 16.4), brass, side * 11.72, 4.4, -0.2, wallGroup);
    add(box(0.03, 0.045, 15.6), softGlow, side * 11.54, 0.16, -0.2, wallGroup);
    // Fluted mahogany pilasters along the wainscot.
    for (let i = 0; i < 24; i++) {
      add(
        new THREE.BoxGeometry(0.055, 1.24, 0.04),
        darkMahogany,
        side * 11.51,
        0.72,
        -7.2 + i * 0.62,
        wallGroup,
      );
    }
    // Warm recessed brass picture-gallery molding panels.
    for (let i = -1; i <= 1; i++) {
      add(box(0.06, 2.1, 2.05, 0.04), antiqueBronze, side * 11.56, 2.8, i * 2.5, wallGroup);
      add(box(0.08, 1.92, 1.88, 0.04), crimsonVelvet, side * 11.54, 2.8, i * 2.5, wallGroup);
    }
    // Framed oil-painting props hung inside the gallery panels.
    const artRotY = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    attachProp(wallGroup, 'frame_2', [side * 11.44, 2.85, 0], artRotY, 2.0);
    attachProp(wallGroup, 'frame_1', [side * 11.46, 2.85, -2.5], artRotY, 2.15);
    attachProp(wallGroup, 'frame_1', [side * 11.46, 2.85, 2.5], artRotY, 2.15);

    // Ornate brass wall sconces flanking the gallery.
    for (const z of [-4.2, 4.2]) {
      add(box(0.12, 1.15, 0.28), brass, side * 11.49, 2.75, z, wallGroup);
      add(box(0.15, 0.78, 0.13), glow, side * 11.39, 2.75, z, wallGroup);
    }
    room.add(wallGroup);

    const seatingLight = new THREE.PointLight(0xffca8c, 20, 11, 2);
    seatingLight.position.set(side * 10.2, 3.4, 0);
    room.add(seatingLight);
  }

  for (let i = -3; i <= 3; i++) add(box(0.065, 6.8, 0.12), brass, i * 3.7, 3.7, -8.7);
  add(box(27, 0.06, 0.12), brass, 0, 5.7, -8.7);

  // West & East VIP Lounge Alcoves: real Chesterfield/luxury sofas + coffee tables + candles + goblets + plants.
  for (const side of [-1, 1]) {
    const seating = new THREE.Group();
    seating.position.set(side * 9.3, 0, 0);
    seating.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    seating.userData.loungePoint = { x: side * 7.1, z: 0 };

    // Clean fallback sofa meshes hidden as soon as Poly Haven sofa.glb loads.
    const fallbackParts: THREE.Mesh[] = [];
    const addFallback = (
      g: THREE.BufferGeometry,
      m: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const mesh = add(g, m, x, y, z, seating);
      fallbackParts.push(mesh);
      return mesh;
    };
    addFallback(box(4.2, 0.3, 1.15, 0.12), fabric, 0, 0.56, 0);
    addFallback(box(4.2, 0.68, 0.24, 0.12), fabric, 0, 1.0, -0.48);
    for (let i = -1; i <= 1; i++) {
      addFallback(box(1.25, 0.16, 0.96, 0.07), upholstery, i * 1.32, 0.76, 0.04);
    }

    attachProp(seating, 'sofa', [0, 0, 0], 0, 1.48, () => {
      for (const m of fallbackParts) m.visible = false;
    });

    // Coffee table + candelabra + crystal goblets in front of each VIP sofa.
    attachProp(seating, 'coffee_table', [0, 0, 1.55], 0, 1.05);
    attachProp(seating, 'candles', [-0.24, 0.515, 1.55], 0.25, 0.42);
    attachProp(seating, 'goblets', [0.26, 0.515, 1.62], -0.4, 1.05);

    room.add(seating);

    // Lush Poly Haven parlor plants in the alcoves & corners.
    for (const z of [-5.8, 5.6]) {
      if (side === 1 && z < 0) continue;
      attachProp(room, 'plant', [side * 8.6, 0, z], z * 0.7, 1.42);
    }

    // Warm brass floor torchieres flanking the panoramic skyline.
    const lx = side * 6.8;
    add(new THREE.CylinderGeometry(0.32, 0.38, 0.05, 24), brass, lx, 0.03, -6.5);
    add(new THREE.CylinderGeometry(0.025, 0.025, 2.7, 12), brass, lx, 1.38, -6.5);
    add(new THREE.CylinderGeometry(0.36, 0.56, 0.58, 32, 1, true), glow, lx, 2.55, -6.5);
    const light = new THREE.PointLight(0xffd296, 20, 9.5, 2);
    light.position.set(lx, 2.35, -6.5);
    room.add(light);
  }

  // Vintage grandfather clock in the west VIP corner.
  attachProp(room, 'clock', [-10.5, 0, -6.8], Math.PI * 0.22, 1.15);

  // Media screen and walnut-and-marble credenza behind the table (clear from overhead).
  const tv = new THREE.Group();
  tv.userData.loungeSpot = 'tv';
  add(box(6.18, 3.68, 0.2, 0.1), stone, 0, 2.9, -8.38, tv);
  add(box(6.28, 0.05, 0.25), brass, 0, 1.08, -8.34, tv);
  const screen = add(
    new THREE.PlaneGeometry(5.8, 3.2625),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    0,
    2.9,
    -8.265,
    tv,
  );
  screen.name = 'lounge-tv-screen';
  add(box(6.7, 0.54, 0.85, 0.08), walnut, 0, 0.36, -8.45, tv);
  add(box(6.8, 0.055, 0.9, 0.03), marble, 0, 0.65, -8.45, tv);
  for (const side of [-1, 1]) {
    add(box(0.35, 0.72, 0.32), darkMahogany, side * 3.6, 0.65, -8.25, tv);
    add(
      new THREE.CylinderGeometry(0.095, 0.095, 0.018, 20),
      brass,
      side * 3.6,
      0.83,
      -8.07,
      tv,
    ).rotation.x = Math.PI / 2;
  }
  room.add(tv);

  // Luxury Casino Cocktail Bar (walnut fluted counter, veined marble top, brass stools & stocked shelves).
  const counter = new THREE.Group();
  counter.userData.loungeSpot = 'bar';
  add(box(3.75, 1.1, 1.12, 0.07), darkMahogany, 9.2, 0.55, -6.2, counter);
  add(box(4.02, 0.12, 1.34, 0.05), marble, 9.2, 1.16, -6.2, counter);
  // Brass foot rail along the guest side of the bar.
  add(box(3.7, 0.04, 0.05), brass, 9.2, 0.26, -5.52, counter);
  for (let i = 0; i < 24; i++) {
    add(new THREE.BoxGeometry(0.035, 0.84, 0.04), brass, 7.5 + i * 0.148, 0.6, -5.62, counter);
  }
  add(box(3.7, 0.025, 0.04), softGlow, 9.2, 1.07, -5.54, counter);

  // 4 sculpted Poly Haven bar stools lined up along the cocktail bar.
  for (let i = 0; i < 4; i++) {
    attachProp(counter, 'bar_stool', [7.8 + i * 0.94, 0, -4.92], Math.PI, 1.16);
  }

  // Bar-top glassware, decanters & candelabra.
  attachProp(counter, 'goblets', [8.1, 1.22, -6.15], 0.3, 1.1);
  attachProp(counter, 'goblets', [10.2, 1.22, -6.2], -0.4, 1.1);
  attachProp(counter, 'candles', [9.2, 1.22, -6.25], 0, 0.42);
  attachProp(counter, 'wine_bottles', [8.6, 1.22, -6.48], 0.15, 1.1);

  // Backlit walnut & brass liquor display wall.
  add(box(3.95, 2.75, 0.22), walnut, 9.2, 2.85, -8.4, counter);
  for (const y of [1.8, 2.65, 3.5]) {
    add(box(3.75, 0.065, 0.55), brass, 9.2, y, -8.1, counter);
    add(box(3.55, 0.035, 0.045), softGlow, 9.2, y + 0.055, -8.02, counter);
    // Stock each backlit shelf with real Poly Haven liquor bottle rows.
    for (const bx of [7.85, 8.75, 9.65, 10.55]) {
      attachProp(counter, 'wine_bottles', [bx, y + 0.035, -8.06], 0, 1.22);
    }
  }
  const barLight = new THREE.PointLight(0xffbd73, 28, 9.5, 2);
  barLight.position.set(9.2, 3.85, -6.3);
  counter.add(barLight);
  room.add(counter);

  const screenGlow = add(box(5.7, 0.035, 0.04), coolGlow, 0, 0.72, -8);
  screenGlow.name = 'tv-cabinet-light';

  // Double brushed-brass carpet inlay rings framing the poker table aisle.
  for (const radius of [1, 1.022]) {
    const inlay = add(new THREE.RingGeometry(radius, radius + 0.0028, 100), brass, 0, 0.009, 0);
    inlay.rotation.x = -Math.PI / 2;
    inlay.scale.set(7.35, 5.65, 1);
    inlay.userData.walkFloor = true;
    inlay.castShadow = false;
    inlay.receiveShadow = false;
  }

  // Lounge dance/celebration medallion.
  const dance = add(new THREE.CylinderGeometry(1.1, 1.1, 0.002, 48), crimsonVelvet, -7.2, 0.009, 3.8);
  dance.userData.loungeSpot = 'dance';
  dance.castShadow = false;
  const danceTrim = add(new THREE.RingGeometry(1.03, 1.06, 48), brass, -7.2, 0.011, 3.8);
  danceTrim.rotation.x = -Math.PI / 2;
  danceTrim.userData.loungeSpot = 'dance';
  danceTrim.castShadow = false;

  // Soft bloom around practical lights (non-raycasting sprites).
  const haloMap = glowTexture();
  const halo = (x: number, y: number, z: number, size: number, color = 0xffc98a, opacity = 0.5) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloMap,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    sprite.raycast = () => {};
    room.add(sprite);
  };
  for (const side of [-1, 1]) {
    halo(side * 6.8, 2.55, -6.5, 3.4);
    for (const z of [-4.2, 4.2]) halo(side * 11.3, 2.75, z, 2.3, 0xffc98a, 0.44);
  }
  halo(9.2, 2.7, -7.9, 4.8, 0xffb970, 0.34);
  halo(0, 0.75, -7.9, 3.0, 0x93c5d5, 0.24);

  // Balanced casino ambient + moonlight rim fill.
  room.add(new THREE.HemisphereLight(0xd4c6b2, 0x3b2a20, 0.45));
  const fill = new THREE.DirectionalLight(0x9dc6e8, 0.75);
  fill.position.set(-7, 6.5, -8.5);
  room.add(fill);
  return room;
}

/** A soft round falloff, computed rather than drawn so it also builds without a DOM. */
function glowTexture() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const reach = Math.min(1, Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2));
      const alpha = reach < 0.25 ? 0.9 - (reach / 0.25) * 0.58 : 0.32 * (1 - (reach - 0.25) / 0.75);
      pixels.set([255, 255, 255, Math.round(alpha * 255)], (y * size + x) * 4);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** A night sky that travels with the camera: warm horizon mist, stars, crescent moon. */
export function buildSky() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ink = canvas.getContext('2d')!;
  const air = ink.createLinearGradient(0, 0, 0, 1024);
  air.addColorStop(0, '#040812');
  air.addColorStop(0.28, '#081322');
  air.addColorStop(0.45, '#13283d');
  air.addColorStop(0.495, '#1f2830');
  air.addColorStop(0.52, '#101b26');
  air.addColorStop(1, '#0c151f');
  ink.fillStyle = air;
  ink.fillRect(0, 0, 2048, 1024);

  // Subtle amber city horizon glow.
  const cityGlow = ink.createRadialGradient(1024, 505, 40, 1024, 505, 760);
  cityGlow.addColorStop(0, 'rgba(232,168,94,0.16)');
  cityGlow.addColorStop(0.5, 'rgba(180,120,70,0.06)');
  cityGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ink.fillStyle = cityGlow;
  ink.fillRect(0, 320, 2048, 260);

  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 680; i++) {
    const y = random() ** 1.5 * 470;
    const size = random() > 0.92 ? 2.4 : 1.2;
    ink.fillStyle = `rgba(226,236,255,${0.25 + random() * 0.65 * (1 - y / 520)})`;
    ink.fillRect(random() * 2048, y, size, size);
  }
  // Crescent moon over the skyline.
  const mx = 0.7 * 2048;
  const my = 0.34 * 1024;
  const moonGlow = ink.createRadialGradient(mx, my, 10, mx, my, 165);
  moonGlow.addColorStop(0, 'rgba(218,232,255,0.36)');
  moonGlow.addColorStop(1, 'rgba(218,232,255,0)');
  ink.fillStyle = moonGlow;
  ink.fillRect(mx - 165, my - 165, 330, 330);
  ink.fillStyle = '#eef2fb';
  ink.beginPath();
  ink.arc(mx, my, 26, 0, Math.PI * 2);
  ink.fill();
  ink.fillStyle = '#0c1a2c';
  ink.beginPath();
  ink.arc(mx + 11, my - 6, 23, 0, Math.PI * 2);
  ink.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(48, 40, 24),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.name = 'night-sky';
  sky.renderOrder = -10;
  return sky;
}

/** The grand chandelier and dramatic warm card-table pool light.
 *  Kept separate from `buildLounge()` so overhead view cleanly fades it away. */
export function buildTableLight() {
  const rig = new THREE.Group();
  rig.name = 'table-light';

  // Primary golden pool spotlight illuminating the emerald felt & seated players.
  const spot = new THREE.SpotLight(0xffe1b5, 220, 16.5, 0.76, 0.78, 1.85);
  spot.position.set(0, 9.2, 0.5);
  spot.target.position.set(0, 1, 0);
  rig.add(spot, spot.target);

  // Soft warm chandelier fill light right at the crystal fixture height.
  const chandelierGlow = new THREE.PointLight(0xffcb80, 26, 13, 1.8);
  chandelierGlow.position.set(0, 5.4, 0);
  rig.add(chandelierGlow);

  // Sculpted Poly Haven brass & crystal chandelier suspended cleanly above the poker table.
  const fixture = new THREE.Group();
  fixture.name = 'grand-chandelier';
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd0a85c,
    metalness: 0.88,
    roughness: 0.25,
  });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.2, 12), brassMat);
  rod.position.set(0, 8.1, 0);
  fixture.add(rod);

  const bulbGlowMap = glowTexture();
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: bulbGlowMap,
      color: 0xffd28c,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.position.set(0, 5.95, 0);
  halo.scale.setScalar(3.6);
  halo.raycast = () => {};
  fixture.add(halo);

  void loadCasinoProp('chandelier').then((prop) => {
    if (!prop) return;
    prop.scale.setScalar(2.35);
    prop.position.set(0, 6.1, 0);
    prop.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.raycast = () => {};
      }
    });
    fixture.add(prop);
  });
  rig.add(fixture);

  // Slow golden dust motes drifting inside the chandelier light beam.
  const count = 90;
  const positions = new Float32Array(count * 3);
  let seed = 23;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const height = 1.6 + random() * 4.4;
    const spread = 0.5 + (7 - height) * 0.44;
    const angle = random() * Math.PI * 2;
    positions.set(
      [Math.cos(angle) * spread * random() * 1.4, height, Math.sin(angle) * spread * random()],
      i * 3,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: 0xffe8c4,
      size: 0.036,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  dust.name = 'beam-dust';
  rig.add(dust);

  const drift = (time: number) => {
    dust.rotation.y = time * 0.02;
    dust.position.y = Math.sin(time * 0.17) * 0.12;
    fixture.rotation.y = Math.sin(time * 0.18) * 0.015;
  };
  return { rig, drift };
}
