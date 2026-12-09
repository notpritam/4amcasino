import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ArrowsClockwise, HandWaving, PersonSimpleRun } from '@phosphor-icons/react';
import { loadCasinoHDRI, onAssets3DReady } from './assets3d.ts';
import { buildCharacter, disposeObject, idleCharacter, syncHumanRig } from './character.ts';
import { EMOTES, type EmoteKind } from './emotes.ts';
import { resolveHumanLook, type Avatar3D } from './avatar.ts';

export function CharacterPreview({ cfg }: { cfg: Avatar3D }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const [failed, setFailed] = useState(false);
  const [rotate, setRotate] = useState(false);
  const rotateRef = useRef(false);
  rotateRef.current = rotate;
  const poseRef = useRef<{ kind: EmoteKind; start: number } | null>(null);
  const look = resolveHumanLook(cfg);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const stopHdri = loadCasinoHDRI(renderer, (envMap) => {
      scene.environment = envMap;
      scene.environmentIntensity = 0.85;
    });

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    camera.position.set(0, 1.55, 4.15);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.15, 0);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 2.1;
    controls.maxDistance = 5.4;
    controls.enableDamping = true;
    controls.minPolarAngle = 0.7;
    controls.maxPolarAngle = 1.82;

    scene.add(new THREE.HemisphereLight(0xffe9cc, 0x1d1613, 1.1));
    for (const [color, intensity, position] of [
      [0xfff0d6, 2.8, [2.2, 3.8, 3.2]],
      [0xd4af37, 1.4, [-2.8, 2.2, -2.0]],
      [0x7dd3fc, 0.9, [2.5, 1.6, -2.2]],
    ] as const) {
      const light = new THREE.DirectionalLight(color, intensity);
      light.position.set(position[0], position[1], position[2]);
      scene.add(light);
    }

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.9, 0.12, 48),
      new THREE.MeshStandardMaterial({ color: 0x261a14, metalness: 0.25, roughness: 0.42 }),
    );
    pedestal.position.y = -0.06;
    scene.add(pedestal);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.016, 10, 64),
      new THREE.MeshStandardMaterial({ color: 0xc9a35d, metalness: 0.85, roughness: 0.24 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.01;
    scene.add(ring);

    let character: THREE.Group | null = null;
    let previousKey = '';
    let raf = 0;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const size = () => {
      const w = mount.clientWidth,
        h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(size);
    observer.observe(mount);
    size();
    const unsubReady = onAssets3DReady(() => {
      if (character) syncHumanRig(character);
    });

    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (document.hidden) return;
      const nextKey = JSON.stringify(cfgRef.current);
      if (previousKey !== nextKey) {
        if (character) {
          (character.userData.markDisposed as (() => void) | undefined)?.();
          scene.remove(character);
          disposeObject(character);
        }
        previousKey = nextKey;
        character = buildCharacter(cfgRef.current);
        scene.add(character);
      }
      if (character) {
        character.position.y = 0;
        character.rotation.set(0, 0, 0);
        idleCharacter(character, now / 1000, 0, motion.matches);
        const pose = poseRef.current;
        if (pose) {
          const def = EMOTES[pose.kind];
          const progress = (now - pose.start) / (def?.dur ?? 1800);
          if (progress >= 1) poseRef.current = null;
          else if (def && !motion.matches) def.apply(character, progress, now / 1000);
        }
        syncHumanRig(character);
      }
      controls.autoRotate = rotateRef.current && !motion.matches;
      controls.autoRotateSpeed = 1.6;
      controls.update(dt);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      unsubReady();
      stopHdri();
      observer.disconnect();
      controls.dispose();
      if (character) (character.userData.markDisposed as (() => void) | undefined)?.();
      disposeObject(scene);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="character-preview">
      <div
        ref={mountRef}
        className="character-preview-canvas"
        role="img"
        aria-label={`Live ${look.gender} character preview wearing ${look.outfit}. Drag to rotate or scroll to zoom.`}
      />
      {failed && (
        <p className="preview-fallback">
          3D preview is unavailable on this device. You can still customize and save.
        </p>
      )}
      <div className="preview-controls">
        <button
          type="button"
          aria-label="Rotate preview"
          aria-pressed={rotate}
          onClick={() => setRotate(!rotate)}
        >
          <ArrowsClockwise size={17} />
        </button>
        <span>Drag to orbit · Scroll to zoom</span>
        <button
          type="button"
          title="Preview wave"
          aria-label="Preview wave"
          onClick={() => {
            poseRef.current = { kind: 'wave', start: performance.now() };
          }}
        >
          <HandWaving size={18} />
        </button>
        <button
          type="button"
          title="Preview celebrate"
          aria-label="Preview celebrate"
          onClick={() => {
            poseRef.current = { kind: 'celebrate', start: performance.now() };
          }}
        >
          <PersonSimpleRun size={18} />
        </button>
      </div>
    </div>
  );
}
