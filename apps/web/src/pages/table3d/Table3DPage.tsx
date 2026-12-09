// ABOUTME: The table as a three.js world - open-roof midnight card lounge, procedural
// ABOUTME: customisable characters at every seat, live cards/chips/turn state from
// ABOUTME: the same store as the 2D table, fully playable via the HUD action bar.
// ABOUTME: Requested by notpritam - see docs/FEATURES.md.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  RANKS,
  rankOf,
  suitOf,
  LOUNGE_DESTINATIONS,
  isLoungeWalkable,
  loungeSeat,
  seatExit,
  type LoungePoint,
  type CardId,
} from '@4am/shared';
import { wsClient } from '../../shared/ws.ts';
import { useStore } from '../../shared/store.ts';
import { play } from '../../shared/sounds.ts';
import { cn } from '../../shared/lib/cn.ts';
import { ActionBar } from '../../widgets/table/ActionBar.tsx';
import { ATTACKS, EMOTES, type EmoteKind } from './emotes.ts';

import {
  ArrowLeft,
  Camera,
  Check,
  ChatCircleDots,
  ChatCircle,
  DotsThree,
  SignOut,
  Question,
  HandWaving,
  SlidersHorizontal,
  SpeakerHigh,
  SpeakerSlash,
  Users,
  X,
  PersonSimpleWalk,
  Television,
  Armchair,
  CardsThree,
  CaretUp,
  Eye,
  EyeSlash,
  BellRinging,
} from '@phosphor-icons/react';
import { BankControls } from '../../widgets/table/BankControls.tsx';
import { LastHandStrip } from '../../widgets/table/LastHandStrip.tsx';
import { Dialog } from '../../shared/ui/index.tsx';
import { AppearanceToggle } from '../../shared/ui/AppearanceToggle.tsx';
import { TablePage, type TablePresentation } from '../table/TablePage.tsx';
import { TableCards } from './TableCards.tsx';
import { publicCardsBySeat } from './publicTableCards.ts';
import { soundsEnabled, setSoundsEnabled } from '../../shared/sounds.ts';
import { parseAvatar } from './avatar.ts';
import { buildCharacter, disposeObject, idleCharacter } from './character.ts';
import { loadCasinoHDRI, onAssets3DReady } from './assets3d.ts';
import { buildHostBriefing, createCasinoServer, type CasinoServerController } from './casinoServer.ts';
import {
  buildChair,
  boardPlacement,
  opponentCardPlacement,
  committedChipPlacement,
  privateCardPlacement,
  seatPlacement,
  dealPose,
  orientChair,
  stackPlacement,
  markerPlacement,
  blindSeats,
  dealIndex,
  describeAction,
} from './layout.ts';
import { buildLounge, buildSky, buildTableLight, createLoungeCutaway } from './scenery.ts';
import {
  FELT_TOP,
  TAG_ASPECT,
  buildCallout,
  buildChips,
  buildDeck,
  buildHoverRing,
  buildMarker,
  buildTag,
  buildTurnPointer,
  buildTurnRing,
  makeCard,
  makeChip,
  turnProgress,
  type CardLook,
} from './props.ts';
import { buildTable, DECK_SPOT, POT_SPOT } from './tableModel.ts';
import { attend, PUSH_MS } from './liveliness.ts';
import { capturePose, blendPose } from './pose.ts';
import {
  CharacterMotions,
  CONTACT_MS,
  chipPosition,
  motionDuration,
  type CharacterMotion,
} from './motion.ts';
import { Wardrobe } from './Wardrobe.tsx';
import { LoungeTV } from './LoungeTV.tsx';
import { LoungeLocomotion, type TravelPose } from './locomotion.ts';
import { posture, walkPose } from './rigPose.ts';
import { isWalkKey, walkDirection, LoungeMoveQueue } from './navigation.ts';
import {
  CAMERA_LABELS,
  cameraPresetFor,
  isSeatCamera,
  nextCameraView,
  type CameraView,
} from './camera.ts';
import './table3d.css';
import './glass-widgets.css';

/** Something in the world the pointer can act on: tap the thing itself
 *  instead of hunting for its button (requested by notpritam). */
type WorldPick =
  | { kind: 'seat'; seat: number; at: THREE.Vector3 }
  | { kind: 'walk'; point: LoungePoint; at: THREE.Vector3 }
  | { kind: 'spot'; spot: keyof typeof LOUNGE_DESTINATIONS; at: THREE.Vector3 }
  | { kind: 'floor'; point: LoungePoint; at: THREE.Vector3 }
  | { kind: 'player'; seat: number; name: string; at: THREE.Vector3 }
  | { kind: 'self'; at: THREE.Vector3 }
  | { kind: 'cards' }
  | { kind: 'board' }
  | { kind: 'host'; at: THREE.Vector3 };
type WorldHint = { label: string; ring?: number } | null;

const SUIT_GLYPHS = ['♣', '♦', '♥', '♠'];
const chips = (amount: number) => amount.toLocaleString('en-US');

/* ── the page ───────────────────────────────────────────────────────────── */

export function Table3DPage() {
  return <TablePage renderTable={(table) => <Table3DView table={table} />} />;
}

function Table3DView({ table }: { table: TablePresentation }) {
  // lightning flash on every showdown reveal (requested by notpritam)
  const [thunderKey, setThunderKey] = useState(0);
  useEffect(() => {
    const boom = () => {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setThunderKey((k) => k + 1);
    };
    window.addEventListener('4am-thunder', boom);
    return () => window.removeEventListener('4am-thunder', boom);
  }, []);
  const { id: roomId } = useParams<{ id: string }>();
  const mountRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLElement>(null);
  // How much of the view the HUD covers, so a phone can frame the table in what is left.
  const hudInsetsRef = useRef({ top: 0, bottom: 0 });
  const peekRef = useRef<HTMLDetailsElement>(null);
  const room = useStore((s) => s.room);
  const hand = useStore((s) => s.hand);
  const auth = useStore((s) => s.auth);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const flyRef = useRef<
    ((pos: [number, number, number], look: [number, number, number]) => void) | null
  >(null);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [targetMenu, setTargetMenu] = useState<{
    seat: number;
    name: string;
    x: number;
    y: number;
  } | null>(null);
  const targetMenuRef = useRef(setTargetMenu);
  targetMenuRef.current = setTargetMenu;
  const [panel, setPanel] = useState<'players' | 'help' | 'host' | null>(null);
  const casinoServerRef = useRef<CasinoServerController | null>(null);
  const [cameraView, setCameraView] = useState<CameraView>('Table');
  const cameraViewRef = useRef(cameraView);
  cameraViewRef.current = cameraView;
  const [soundOn, setSoundOn] = useState(soundsEnabled);
  const [sceneError, setSceneError] = useState('');
  const [kickArmed, setKickArmed] = useState<number | null>(null);
  const [reaction, setReaction] = useState('');
  const reactionTimer = useRef<ReturnType<typeof setTimeout>>();
  const connected = useStore((s) => s.wsConnected);
  const menuButton = useRef<HTMLButtonElement>(null);
  const activeRoom = room?.room.id === roomId ? room : null;
  const loungePresence = useStore((s) => s.lounge);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [tvOpen, setTVOpen] = useState(false);
  const [tvChannel, setTVChannel] = useState<'film' | 'table'>('film');
  const tvChannelRef = useRef(tvChannel);
  tvChannelRef.current = tvChannel;
  const videoRef = useRef<HTMLVideoElement>(null);
  const myPositionRef = useRef<TravelPose>();
  const navigationRef = useRef({ walk: (_point: LoungePoint) => {}, clear: () => {} });
  const keyboardAccessRef = useRef({ enabled: false, blocked: false, maySend: false });
  const focusWorld = () =>
    mountRef.current?.querySelector('canvas')?.focus({ preventScroll: true });
  const worldPositionsRef = useRef(new Map<number, LoungePoint>());
  const [travelStatus, setTravelStatus] = useState<TravelPose['status']>('seated');
  const [breakDestination, setBreakDestination] = useState<LoungePoint | null>(null);
  const [chooseSeat, setChooseSeat] = useState(false);
  const cameraButton = useRef<HTMLButtonElement>(null);
  const [cardsOpen, setCardsOpen] = useState(true);
  const [controlsHidden, setControlsHidden] = useState(false);
  const restoreControlsButton = useRef<HTMLButtonElement>(null);

  const me = activeRoom?.players.find((p) => p.userId === auth.userId);
  const mySeat = me?.seat ?? null;
  const selectCameraView = (view: CameraView) => {
    boardFocusRef.current = false;
    cameraViewRef.current = view;
    setCameraView(view);
    const preset = cameraPresetFor(view, mySeat);
    flyRef.current?.(preset.pos, preset.look);
  };
  useEffect(() => {
    if (!isSeatCamera(cameraViewRef.current)) return;
    const preset = cameraPresetFor(cameraViewRef.current, mySeat);
    flyRef.current?.(preset.pos, preset.look);
  }, [mySeat]);

  // Result panels share the viewport with the HUD. Measure only when it resizes,
  // so long recaps cannot cover Deal, Ready, or the betting controls.
  useEffect(() => {
    const dock = dockRef.current;
    const root = dock?.closest<HTMLElement>('.table3d-experience');
    if (!dock || !root) return;
    const measure = () => {
      const bounds = dock.getBoundingClientRect();
      // During rotation, innerHeight can change before the old dock rect moves.
      // Its height plus the anchored bottom gap stays valid in either orientation.
      const gap = Number.parseFloat(getComputedStyle(dock).bottom) || 0;
      const clearance = bounds.height ? bounds.height + gap : 0;
      root.style.setProperty('--lounge-dock-clearance', `${Math.ceil(clearance)}px`);
      const header = root.querySelector('.lounge-header')?.getBoundingClientRect();
      hudInsetsRef.current = { top: header?.height ? header.bottom : 0, bottom: clearance };
    };
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      root.style.removeProperty('--lounge-dock-clearance');
    };
  }, []);
  const isHost = room?.room.hostId === auth.userId;
  const handActive = !!hand.handId && !hand.result && !hand.abort;
  const myTurn = mySeat !== null && handActive && hand.betting?.toAct === mySeat;
  const readyResponse =
    !handActive &&
    !!hand.readyCheck?.eligible.includes(auth.userId ?? -1) &&
    !hand.readyCheck.ready.includes(auth.userId ?? -1);
  const needsResponse = myTurn || readyResponse || !!table.runTwice || hand.peekOffers.length > 0;
  const hudHidden = controlsHidden && !needsResponse && !sceneError;
  const hasCards =
    hand.myCards.length > 0 ||
    hand.board.length > 0 ||
    hand.board2.length > 0 ||
    Object.keys(publicCardsBySeat(hand)).length > 0 ||
    !!hand.result ||
    !!hand.abort;
  useEffect(() => {
    if (myTurn) dockRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [myTurn]);
  useEffect(() => {
    if (!needsResponse && !hand.result && !hand.abort) return;
    setControlsHidden(false);
    // A decision or new result brings attention back to the poker controls,
    // while leaving the renderer, camera, and any current walk untouched.
    setTVOpen(false);
    setCustomizeOpen(false);
    setPanel(null);
    setEmoteOpen(false);
    setExploreOpen(false);
    setTargetMenu(null);
    if (myTurn) setCardsOpen(true);
    else if (hand.peekOffers.length > 0)
      peekRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [needsResponse, myTurn, hand.peekOffers.length, hand.result, hand.abort]);
  /** One side panel at a time: opening anything closes the rest. */
  const closePanels = () => {
    setCustomizeOpen(false);
    setPanel(null);
    setEmoteOpen(false);
    setTargetMenu(null);
    setExploreOpen(false);
    setTVOpen(false);
  };
  const restoreControls = () => {
    setControlsHidden(false);
    requestAnimationFrame(() => menuButton.current?.focus());
  };
  const hideControls = () => {
    if (needsResponse) return;
    closePanels();
    setControlsHidden(true);
    requestAnimationFrame(() => restoreControlsButton.current?.focus());
  };
  const contesting =
    mySeat !== null &&
    (hand.handId
      ? handActive &&
        hand.seats.some((s) => s.userId === auth.userId) &&
        !hand.betting?.seats.find((s) => s.seat === mySeat)?.folded
      : !!activeRoom?.handActive);
  const away = !!loungePresence[auth.userId ?? 0] || mySeat === null;
  keyboardAccessRef.current = {
    enabled: connected && !!me && away && !contesting,
    maySend: connected && !!me && (me.sittingOut || mySeat === null) && !contesting,
    blocked:
      needsResponse ||
      tvOpen ||
      customizeOpen ||
      !!panel ||
      emoteOpen ||
      !!targetMenu ||
      !!sceneError,
  };
  const requestWalk = (point: LoungePoint) => {
    if (!connected || !me) return;
    if (!isLoungeWalkable(point)) {
      setReaction('Choose a clear spot inside the lounge.');
      clearTimeout(reactionTimer.current);
      reactionTimer.current = setTimeout(() => setReaction(''), 2200);
      return;
    }
    if (!away) {
      wsClient.send({ t: 'sit_out', sittingOut: true });
      setBreakDestination(point);
    } else navigationRef.current.walk(point);
    setChooseSeat(false);
    requestAnimationFrame(focusWorld);
  };
  const returnToSeat = () => {
    navigationRef.current.clear();
    setBreakDestination(null);
    if (mySeat === null) {
      setChooseSeat(true);
      setExploreOpen(false);
    } else wsClient.send({ t: 'lounge_return' });
    selectCameraView('Table');
  };
  const tooltipRef = useRef<HTMLDivElement>(null);
  // Tap the board or the pot for a closer look; tap again to come back.
  const boardFocusRef = useRef(false);
  const worldActionsRef = useRef({
    walk: requestWalk,
    tv: () => setTVOpen(true),
    seat: (_seat: number) => {},
    self: () => {},
    cards: () => {},
    board: () => {},
    host: () => {},
  });
  worldActionsRef.current = {
    walk: (point) => {
      if (away) requestWalk(point);
    },
    tv: () => setTVOpen(true),
    seat: (seat) => {
      if (!connected || !me) return;
      if (mySeat === null && !activeRoom?.handActive) wsClient.send({ t: 'sit', seat });
      else if (seat === mySeat) returnToSeat();
      else setChooseSeat(true);
    },
    self: () => {
      setCustomizeOpen(true);
      setPanel(null);
      setEmoteOpen(false);
      setTargetMenu(null);
    },
    cards: () => table.showLargeCards(),
    board: () => {
      if (boardFocusRef.current) {
        selectCameraView(cameraViewRef.current);
        return;
      }
      boardFocusRef.current = true;
      const home = mySeat === null ? { x: 0, z: 1 } : loungeSeat(mySeat);
      const reach = Math.hypot(home.x, home.z);
      flyRef.current?.([(home.x / reach) * 3.2, 7.4, (home.z / reach) * 3.2], [0, 1, 0]);
    },
    host: () => {
      closePanels();
      setPanel('host');
    },
  };
  const worldHintRef = useRef<(pick: WorldPick | null) => WorldHint>(() => null);
  worldHintRef.current = (pick) => {
    if (!pick || !connected || !me) return null;
    switch (pick.kind) {
      case 'seat':
        if (mySeat === null && !activeRoom?.handActive)
          return { label: `Sit at seat ${pick.seat + 1}`, ring: 0.62 };
        return pick.seat === mySeat && away ? { label: 'Return to your seat', ring: 0.62 } : null;
      case 'walk':
        return { label: away ? 'Walk to the sofa' : 'Take a break on the sofa', ring: 0.9 };
      case 'spot':
        return {
          label:
            pick.spot === 'tv'
              ? 'Watch TV'
              : pick.spot === 'bar'
                ? 'Walk to the bar'
                : 'Hit the dance floor',
          ring: 1.15,
        };
      case 'floor':
        return away ? { label: '', ring: 0.34 } : null;
      case 'player':
        return { label: `${pick.name} · interact`, ring: 0.62 };
      case 'self':
        return { label: 'Your character', ring: 0.62 };
      case 'cards':
        return { label: 'Enlarge your cards' };
      case 'board':
        return { label: boardFocusRef.current ? 'Back to your view' : 'Look closer' };
      case 'host':
        return { label: 'Floor host · live table briefing', ring: 0.72 };
    }
  };
  useEffect(() => {
    if (!breakDestination || !connected || !me?.sittingOut || contesting) return;
    navigationRef.current.walk(breakDestination);
    setExploreOpen(false);
    requestAnimationFrame(focusWorld);
    setCameraView('Lounge');
    flyRef.current?.([11, 10, 17], [0, 1, 0]);
    setBreakDestination(null);
  }, [breakDestination, connected, me?.sittingOut, contesting]);
  useEffect(() => {
    if (mySeat !== null) setChooseSeat(false);
  }, [mySeat]);

  // clock for the urgent state on the HUD bar
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(iv);
  }, []);
  const urgent = hand.deadline !== null && hand.deadline - now < 10_000;

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('[role="dialog"]')) return;
      setCustomizeOpen(false);
      setEmoteOpen(false);
      setPanel(null);
      setTargetMenu(null);
      setExploreOpen(false);
      setTVOpen(false);
      setControlsHidden(false);
      menuButton.current?.focus();
    };
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('keydown', close);
      clearTimeout(reactionTimer.current);
    };
  }, []);

  /* the whole three.js world lives in this effect */
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    setSceneError('');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101e2c);
    scene.fog = new THREE.Fog(0x101e2c, 32, 58);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
    camera.position.set(0, 5.2, 8.6);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setSceneError(
        'Your device could not start the 3D view. You can keep playing at the 2D table.',
      );
      return;
    }
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let alive = true;
    let renderRequested = true;
    const auxiliaryFrames = new Set<number>();
    const timeouts = new Set<ReturnType<typeof setTimeout>>();
    const nextFrame = (fn: FrameRequestCallback) => {
      const id = requestAnimationFrame((time) => {
        auxiliaryFrames.delete(id);
        if (alive) fn(time);
      });
      auxiliaryFrames.add(id);
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      setSceneError('The 3D view paused. Reload to restore it, or continue at the 2D table.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 700 ? 1.5 : 1.75));
    // the Blender-style setup: an environment map for image-based lighting,
    // filmic tone mapping, and a shadow-casting sun
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environmentScene = new RoomEnvironment();
    const environmentTarget = pmrem.fromScene(environmentScene, 0.04);
    environmentScene.dispose();
    scene.environment = environmentTarget.texture;
    scene.environmentIntensity = 0.58;
    const disposeHDRI = loadCasinoHDRI(renderer, (envMap) => {
      scene.environment = envMap;
      scene.environmentIntensity = 0.78;
      renderRequested = true;
    });
    const unsubAssets = onAssets3DReady(() => {
      renderRequested = true;
      renderer.shadowMap.needsUpdate = true;
    });
    mount.appendChild(renderer.domElement);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute(
      'aria-label',
      'Lounge world. After taking a break, use W A S D or arrow keys to walk. Drag to look around.',
    );
    renderer.domElement.setAttribute(
      'aria-keyshortcuts',
      'W A S D ArrowUp ArrowDown ArrowLeft ArrowRight',
    );
    const walkKeys = new Set<string>();
    let keyboardOwnsWalk = false;
    let lastOffered: LoungePoint | undefined;
    const sentTargets: LoungePoint[] = [];
    const moveQueue = new LoungeMoveQueue((point) => {
      if (!keyboardAccessRef.current.maySend) return;
      sentTargets.push(point);
      if (sentTargets.length > 24) sentTargets.shift();
      wsClient.send({ t: 'lounge_move', x: point.x, z: point.z });
    });
    const clearNavigation = () => {
      walkKeys.clear();
      keyboardOwnsWalk = false;
      lastOffered = undefined;
      moveQueue.clear();
    };
    navigationRef.current = {
      walk: (point) => {
        clearNavigation();
        moveQueue.offer(point);
      },
      clear: clearNavigation,
    };
    const stopKeys = () => {
      walkKeys.clear();
    };
    const keyboardBlocked = () =>
      keyboardAccessRef.current.blocked ||
      document.activeElement !== renderer.domElement ||
      !!document.querySelector(
        '[role="dialog"]:not([hidden]), [role="menu"]:not([hidden]), .lounge-panel:not([hidden])',
      );
    const onWalkDown = (event: KeyboardEvent) => {
      if (
        !isWalkKey(event.code) ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.isComposing
      )
        return;
      if (!keyboardAccessRef.current.enabled || keyboardBlocked()) return;
      event.preventDefault();
      if (event.repeat) return;
      walkKeys.add(event.code);
      keyboardOwnsWalk = true;
    };
    const onWalkUp = (event: KeyboardEvent) => {
      walkKeys.delete(event.code);
    };
    const onWorldVisibility = () => {
      if (document.hidden) stopKeys();
    };
    window.addEventListener('keydown', onWalkDown);
    window.addEventListener('keyup', onWalkUp);
    window.addEventListener('blur', stopKeys);
    document.addEventListener('visibilitychange', onWorldVisibility);
    renderer.domElement.addEventListener('blur', stopKeys);

    const sun = new THREE.DirectionalLight(0xffe0b3, 1.25);
    sun.position.set(7, 12, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 2;
    scene.add(sun);

    const shadowCatcher = new THREE.Mesh(
      new THREE.CircleGeometry(20, 48),
      new THREE.ShadowMaterial({ opacity: 0.35 }),
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = 0.001;
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.5, 0);
    controls.enableDamping = true;
    controls.maxPolarAngle = 1.42;
    controls.minDistance = 2.2;
    controls.maxDistance = 36;
    controls.enablePan = true;
    controls.keyPanSpeed = 14;
    // Camera keys never intercept sliders or text controls. Drag/touch uses OrbitControls.

    // smooth fly-to for the camera preset buttons
    let cameraPreset = cameraPresetFor(cameraViewRef.current, mySeat);
    let flyPos: THREE.Vector3 | null = null;
    let flyLook: THREE.Vector3 | null = null;
    const fly = (pos: [number, number, number], look: [number, number, number]) => {
      cameraPreset = { pos, look };
      const isPov = cameraViewRef.current === 'POV';
      const wantFov = isPov ? (camera.aspect < 0.8 ? 72 : 62) : 50;
      if (camera.fov !== wantFov) {
        camera.fov = wantFov;
        camera.updateProjectionMatrix();
      }
      controls.minDistance = isPov ? 0.55 : 2.2;
      controls.maxPolarAngle = isPov ? 1.68 : 1.42;
      flyPos = new THREE.Vector3(...pos);
      flyLook = new THREE.Vector3(...look);
      if (!isPov) {
        const fit = Math.max(1, 1.5 / camera.aspect);
        flyPos.sub(flyLook).multiplyScalar(Math.min(fit, 2.3)).add(flyLook);
      }
      if (motion.matches) {
        camera.position.copy(flyPos);
        controls.target.copy(flyLook);
        flyPos = null;
        flyLook = null;
      }
    };
    flyRef.current = fly;
    const stopFly = () => {
      flyPos = null;
      flyLook = null;
    };
    controls.addEventListener('start', stopFly);

    const lounge = buildLounge();
    scene.add(lounge);
    const updateCutaway = createLoungeCutaway(lounge);
    const destinationRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.37, 40),
      new THREE.MeshBasicMaterial({ color: 0xe8d5a9, transparent: true, opacity: 0.9 }),
    );
    destinationRing.name = 'walking-destination';
    destinationRing.rotation.x = -Math.PI / 2;
    destinationRing.visible = false;
    scene.add(destinationRing);
    const tvScreen = lounge.getObjectByName('lounge-tv-screen') as THREE.Mesh<
      THREE.PlaneGeometry,
      THREE.MeshBasicMaterial
    >;
    const video = videoRef.current;
    let videoTexture: THREE.VideoTexture | undefined;
    const liveCanvas = document.createElement('canvas');
    liveCanvas.width = 960;
    liveCanvas.height = 540;
    const liveTexture = new THREE.CanvasTexture(liveCanvas);
    liveTexture.colorSpace = THREE.SRGBColorSpace;
    const resetVideoTexture = () => {
      videoTexture?.dispose();
      if (video) {
        videoTexture = new THREE.VideoTexture(video);
        videoTexture.colorSpace = THREE.SRGBColorSpace;
      }
      renderRequested = true;
    };
    video?.addEventListener('loadeddata', resetVideoTexture);
    if (video && video.readyState >= 2) resetVideoTexture();
    const drawLiveTV = () => {
      const ink = liveCanvas.getContext('2d')!;
      const { hand: current, room: currentRoom } = useStore.getState();
      ink.fillStyle = '#112a2e';
      ink.fillRect(0, 0, 960, 540);
      ink.fillStyle = '#bfa376';
      ink.font = '500 28px Onest, sans-serif';
      ink.fillText('4AM  /  TABLE LIVE', 48, 60);
      const pot = current.betting?.seats.reduce((sum, seat) => sum + seat.total, 0) ?? 0;
      ink.fillStyle = '#f4f0e6';
      ink.font = '600 78px Bricolage Grotesque, sans-serif';
      ink.fillText(`${pot.toLocaleString()} in the pot`, 48, 167);
      const name = currentRoom?.players.find((p) => p.seat === current.betting?.toAct)?.displayName;
      ink.fillStyle = '#bad4ca';
      ink.font = '400 28px Onest, sans-serif';
      ink.fillText(
        current.result
          ? 'Hand complete'
          : name
            ? `${name.slice(0, 28)} is playing`
            : 'The next hand is coming',
        48,
        218,
      );
      current.board.forEach((card, index) => {
        const x = 48 + index * 133;
        ink.fillStyle = '#f4f0e6';
        ink.beginPath();
        ink.roundRect(x, 277, 108, 154, 10);
        ink.fill();
        const suit = suitOf(card);
        ink.fillStyle = suit === 1 || suit === 2 ? '#ae3237' : '#163138';
        ink.font = '600 46px Onest, sans-serif';
        ink.fillText(RANKS[rankOf(card)]!, x + 16, 331);
        ink.font = '54px serif';
        ink.fillText(SUIT_GLYPHS[suit]!, x + 31, 401);
      });
      ink.fillStyle = '#bad4ca';
      ink.font = '400 22px Onest, sans-serif';
      ink.fillText('Good company. One more hand.', 48, 491);
      liveTexture.needsUpdate = true;
    };
    drawLiveTV();
    let lastTVFrame = 0;

    /* the table: speed-cloth felt, padded leather rail, walnut pedestals */
    const { table: tableModel } = buildTable(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
    scene.add(tableModel);
    const sky = buildSky();
    scene.add(sky);
    const tableLight = buildTableLight();
    scene.add(tableLight.rig);
    const casinoServer = createCasinoServer();
    scene.add(casinoServer.group);
    casinoServerRef.current = casinoServer;

    /* everything live rebuilds into this group */
    const dynamic = new THREE.Group();
    scene.add(dynamic);
    // Effects that outlive a rebuild: sliding chips, flying pots.
    const effects = new THREE.Group();
    scene.add(effects);
    const turnRing = buildTurnRing();
    scene.add(turnRing);
    // a bobbing pointer over the head of whoever is up
    const turnArrow = buildTurnPointer();
    scene.add(turnArrow);

    /* fun: pokes, fold slumps, bust-out blasts */
    const motions = new CharacterMotions();
    const travel = new LoungeLocomotion();
    let lastTravelStatus = '';
    const startMotion = (anim: CharacterMotion) => motions.start(anim, charBySeat.get(anim.seat));
    const charBySeat = new Map<number, THREE.Group>();
    const homeBySeat = new Map<number, THREE.Vector3>();
    const seen = new Set<string>();
    // Keep deal start times across room/bet updates, so an in-flight card never snaps.
    const dealStarts = new Map<string, number>();
    const cardAnims: {
      mesh: THREE.Mesh;
      t0: number;
      dur: number;
      base: THREE.Vector3;
      baseRX: number;
      /** Where the card leaves the deck, in its parent's space. */
      from: THREE.Vector3;
      flip: boolean;
    }[] = [];
    const deckWorld = new THREE.Vector3(DECK_SPOT.x, FELT_TOP + 0.12, DECK_SPOT.z);
    // The scene a player walks into is already dealt; only new cards fly.
    let firstBuild = true;
    /** Deal a card from the deck to where it already sits. Face-up cards turn
     *  over as they land; face-down cards skim across the felt. */
    const spawnCard = (mesh: THREE.Mesh, key: string, delayMs: number, flip = true) => {
      if (!key || seen.has(key)) return;
      if (motion.matches || firstBuild) {
        seen.add(key);
        return;
      }
      const dur = flip ? 560 : 420;
      const t0 = dealStarts.get(key) ?? performance.now() + delayMs;
      dealStarts.set(key, t0);
      if (performance.now() - t0 >= dur) {
        seen.add(key);
        dealStarts.delete(key);
        return;
      }
      mesh.visible = false;
      mesh.userData.dealing = true;
      mesh.parent?.updateWorldMatrix(true, false);
      const from = mesh.parent ? mesh.parent.worldToLocal(deckWorld.clone()) : deckWorld.clone();
      cardAnims.push({
        mesh,
        t0,
        dur,
        base: mesh.position.clone(),
        baseRX: mesh.rotation.x,
        from,
        flip,
      });
    };
    const cardLook = (): CardLook => {
      const { cardBack, fourColor } = useStore.getState().prefs;
      return { back: cardBack, fourColor };
    };

    // Your own cards prop themselves up toward wherever you are looking from.
    let myCardTilt = 0;

    /* chips move like chips: bets slide out, streets sweep in, pots are pushed */
    const chipSlides = new Map<number, { t0: number; from: THREE.Vector3 }>();
    const pushedAt = new Map<number, number>();
    const lastCommitted = new Map<number, number>();
    let lastHandId: string | null = null;
    let paidHand: string | null = null;
    const flights: {
      object: THREE.Object3D;
      from: THREE.Vector3;
      to: THREE.Vector3;
      t0: number;
      dur: number;
      arc: number;
    }[] = [];
    const launch = (
      object: THREE.Object3D,
      from: THREE.Vector3,
      to: THREE.Vector3,
      dur: number,
      delay = 0,
      arc = 0.18,
    ) => {
      object.position.copy(from);
      object.visible = delay === 0;
      effects.add(object);
      flights.push({ object, from, to, t0: performance.now() + delay, dur, arc });
    };

    const particles: { pts: THREE.Points; vel: Float32Array; t0: number; dur: number }[] = [];

    const burst = (at: THREE.Vector3, color: number, count: number, spread: number, up: number) => {
      if (motion.matches) return;
      const pos = new Float32Array(count * 3);
      const vel = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos.set([at.x, at.y, at.z], i * 3);
        vel.set(
          [
            (Math.random() - 0.5) * spread,
            Math.random() * up + 0.5,
            (Math.random() - 0.5) * spread,
          ],
          i * 3,
        );
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(
        geo,
        new THREE.PointsMaterial({ color, size: 0.12, transparent: true, opacity: 1 }),
      );
      scene.add(pts);
      particles.push({ pts, vel, t0: performance.now(), dur: 1500 });
    };

    const powSprite = (at: THREE.Vector3) => {
      const sp = buildCallout('POW!', '#fbbf24');
      sp.position.copy(at).add(new THREE.Vector3(0, 1.9, 0));
      scene.add(sp);
      renderRequested = true;
      const timeout = setTimeout(() => {
        timeouts.delete(timeout);
        scene.remove(sp);
        renderRequested = true;
        sp.material.dispose();
      }, 900);
      timeouts.add(timeout);
    };

    const onPoke = (e: Event) => {
      const detail = (e as CustomEvent<{ targetSeat: number; fromUserId: number }>).detail;
      const fromSeat =
        useStore.getState().room?.players.find((p) => p.userId === detail.fromUserId)?.seat ?? null;
      if (fromSeat === null || !homeBySeat.has(fromSeat) || !homeBySeat.has(detail.targetSeat))
        return;
      e.preventDefault();
      onEmote(
        new CustomEvent('4am-emote', {
          detail: { fromSeat, targetSeat: detail.targetSeat, kind: 'shove' },
        }),
      );
    };
    window.addEventListener('4am-poke', onPoke);

    /** Text that lifts off a character and fades: an emoji, or chips won. */
    const emoteSprite = (at: THREE.Vector3, text: string, color?: string) => {
      const sp = buildCallout(text, color, !!color);
      if (!color) sp.scale.set(1.5, 0.63, 1);
      const base = at.y + (color ? 3.3 : 2.5);
      sp.position.set(at.x, base, at.z);
      scene.add(sp);
      renderRequested = true;
      const born = performance.now();
      const life = color ? 2200 : 1400;
      const rise = () => {
        const lifeP = (performance.now() - born) / life;
        if (lifeP >= 1) {
          scene.remove(sp);
          renderRequested = true;
          sp.material.dispose();
          return;
        }
        if (!motion.matches) {
          sp.position.y = base + lifeP * 0.6;
          sp.material.opacity = Math.min(1, (1 - lifeP) * 2.2);
        }
        nextFrame(rise);
      };
      rise();
    };

    const onEmote = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          fromSeat: number | null;
          fromUserId?: number;
          kind: string;
          targetSeat?: number;
        }>
      ).detail;
      const d = {
        ...detail,
        fromSeat: detail.fromSeat ?? (detail.fromUserId ? -detail.fromUserId : null),
      };
      if (
        detail.fromUserId &&
        d.fromSeat !== null &&
        charBySeat.get(d.fromSeat)?.userData.userId !== detail.fromUserId
      )
        return;
      if (ATTACKS[d.kind] && d.targetSeat !== undefined) {
        const home = homeBySeat.get(d.targetSeat);
        const from = d.fromSeat === null ? undefined : homeBySeat.get(d.fromSeat);
        if (!home || !from || d.fromSeat === d.targetSeat) return;
        if (motion.matches) {
          powSprite(home);
          play(ATTACKS[d.kind]!.sound);
          return;
        }
        const attackerId = charBySeat.get(d.fromSeat!)!.userData.userId;
        const targetId = charBySeat.get(d.targetSeat)!.userData.userId;
        const born = performance.now();
        startMotion({
          kind: 'throw',
          seat: d.fromSeat!,
          t0: born,
          direction: home.clone().sub(from).normalize(),
        });
        startMotion({
          kind: d.kind as 'shove' | 'slap' | 'chip',
          seat: d.targetSeat,
          t0: born,
          direction: home.clone().sub(from).normalize(),
        });
        if (!motion.matches) {
          const icon = document.createElement('canvas');
          icon.width = icon.height = 128;
          const ink = icon.getContext('2d')!;
          ink.font = '92px system-ui';
          ink.textAlign = 'center';
          ink.fillText(d.kind === 'slap' ? '✋' : '💨', 64, 98);
          const chip =
            d.kind === 'chip'
              ? makeChip(3)
              : new THREE.Sprite(
                  new THREE.SpriteMaterial({
                    map: new THREE.CanvasTexture(icon),
                    transparent: true,
                  }),
                );
          chip.name = 'targeted-projectile';
          if (chip instanceof THREE.Sprite) chip.scale.setScalar(0.65);
          let launch: THREE.Vector3 | null = null;
          const land = new THREE.Vector3();
          scene.add(chip);
          const flyChip = () => {
            const fp = (performance.now() - born - 160) / (CONTACT_MS - 160);
            chip.visible = fp >= 0;
            if (
              fp >= 1 ||
              motion.matches ||
              charBySeat.get(d.fromSeat!)?.userData.userId !== attackerId ||
              charBySeat.get(d.targetSeat!)?.userData.userId !== targetId
            ) {
              scene.remove(chip);
              renderRequested = true;
              disposeObject(chip);
              return;
            }
            if (fp >= 0 && !launch)
              launch =
                (
                  charBySeat.get(d.fromSeat!)?.userData.handR as THREE.Mesh | undefined
                )?.getWorldPosition(new THREE.Vector3()) ?? from.clone().setY(1.5);
            (charBySeat.get(d.targetSeat!)!.userData.head as THREE.Group).getWorldPosition(land);
            chip.position.copy(chipPosition(launch ?? from, land, Math.max(0, fp)));
            if (chip instanceof THREE.Mesh) chip.rotation.x = fp * Math.PI * 4;
            nextFrame(flyChip);
          };
          flyChip();
        }
        return;
      }
      const def = EMOTES[d.kind as EmoteKind];
      if (def && d.fromSeat !== null && charBySeat.has(d.fromSeat)) {
        startMotion({ kind: 'emote', emote: d.kind, seat: d.fromSeat, t0: performance.now() });
        if (def.sound) play(def.sound);
        const home = homeBySeat.get(d.fromSeat);
        if (home) emoteSprite(home, def.sprite ?? def.emoji);
      }
    };
    window.addEventListener('4am-emote', onEmote);
    /* tap a player to shove them (a click, not an orbit-drag) */
    const ray = new THREE.Raycaster();
    let downAt: { x: number; y: number; pointerId: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary) {
        downAt = null;
        return;
      }
      if (e.button !== 0) return;
      renderer.domElement.focus({ preventScroll: true });
      stopKeys();
      downAt = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    };
    const pickWorld = (clientX: number, clientY: number): WorldPick | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects([dynamic, tableModel, lounge, casinoServer.group], true);
      const ground = (point: LoungePoint) => new THREE.Vector3(point.x, 0, point.z);
      for (const hit of hits) {
        let visible = true;
        for (let ancestor: THREE.Object3D | null = hit.object; ancestor; ancestor = ancestor.parent)
          if (!ancestor.visible) visible = false;
        if (!visible || hit.object.name === 'card-shade') continue;
        let o: THREE.Object3D | null = hit.object;
        while (o) {
          const data = o.userData;
          if (data.casinoServer)
            return { kind: 'host', at: casinoServer.group.position.clone().setY(0) };
          if (data.myCards) return { kind: 'cards' };
          if (data.boardCard || data.potInfo) return { kind: 'board' };
          if (data.selfChar) return { kind: 'self', at: o.position.clone().setY(0) };
          if (data.chooseSeat !== undefined)
            return {
              kind: 'seat',
              seat: data.chooseSeat as number,
              at: o.position.clone().setY(0),
            };
          if (data.loungePoint)
            return { kind: 'walk', point: data.loungePoint, at: ground(data.loungePoint) };
          if (data.loungeSpot) {
            const spot = data.loungeSpot as keyof typeof LOUNGE_DESTINATIONS;
            return { kind: 'spot', spot, at: ground(LOUNGE_DESTINATIONS[spot]) };
          }
          if (data.walkFloor)
            return {
              kind: 'floor',
              point: { x: hit.point.x, z: hit.point.z },
              at: hit.point.clone().setY(0),
            };
          if (data.pokeSeat !== undefined) {
            const seat = data.pokeSeat as number;
            return {
              kind: 'player',
              seat,
              name: (data.pokeName as string) ?? 'player',
              at: (charBySeat.get(seat)?.position ?? hit.point).clone().setY(0),
            };
          }
          o = o.parent;
        }
        // Cards and the table surface block picking a player behind them.
        if (hit.object instanceof THREE.Mesh) break;
      }
      return null;
    };
    const hoverRing = buildHoverRing();
    scene.add(hoverRing);
    let hoverAt: { x: number; y: number } | null = null;
    let hoverChanged = false;
    const clearHover = () => {
      hoverAt = null;
      if (hoverRing.visible) renderRequested = true;
      hoverRing.visible = false;
      renderer.domElement.style.cursor = '';
      if (tooltipRef.current) tooltipRef.current.hidden = true;
    };
    const applyHover = () => {
      hoverChanged = false;
      if (!hoverAt) return;
      const pick = pickWorld(hoverAt.x, hoverAt.y);
      const hint = worldHintRef.current(pick);
      if (!pick || !hint) {
        const at = hoverAt;
        clearHover();
        hoverAt = at;
        return;
      }
      renderer.domElement.style.cursor = 'pointer';
      const at = 'at' in pick ? pick.at : null;
      hoverRing.visible = !!at && !!hint.ring;
      if (at && hint.ring) {
        hoverRing.position.set(at.x, 0.035, at.z);
        hoverRing.scale.setScalar(hint.ring);
      }
      renderRequested = true;
      const tip = tooltipRef.current;
      if (tip) {
        tip.hidden = !hint.label;
        tip.textContent = hint.label;
        const bounds = mount.getBoundingClientRect();
        tip.style.transform = `translate(${Math.min(hoverAt.x - bounds.left + 16, bounds.width - 190)}px, ${
          hoverAt.y - bounds.top + 20
        }px)`;
      }
    };
    const onMove = (e: PointerEvent) => {
      // Hover is a mouse affordance; touch gets the same targets by tapping.
      if (e.pointerType !== 'mouse' || e.buttons) {
        if (hoverAt) clearHover();
        return;
      }
      hoverAt = { x: e.clientX, y: e.clientY };
      hoverChanged = true;
    };
    const onUp = (e: PointerEvent) => {
      if (!downAt || downAt.pointerId !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
      downAt = null;
      if (moved > 6) return;
      const pick = pickWorld(e.clientX, e.clientY);
      const actions = worldActionsRef.current;
      if (pick?.kind !== 'player') targetMenuRef.current(null as never);
      if (!pick) return;
      if (pick.kind === 'seat') actions.seat(pick.seat);
      else if (pick.kind === 'walk' || pick.kind === 'floor') actions.walk(pick.point);
      else if (pick.kind === 'spot') {
        if (pick.spot === 'tv') actions.tv();
        actions.walk(LOUNGE_DESTINATIONS[pick.spot]);
      } else if (pick.kind === 'player')
        targetMenuRef.current({ seat: pick.seat, name: pick.name, x: e.clientX, y: e.clientY });
      else if (pick.kind === 'self') actions.self();
      else if (pick.kind === 'cards') actions.cards();
      else if (pick.kind === 'host') actions.host();
      else actions.board();
      hoverChanged = true;
    };
    // Double-click empty space to snap back to the chosen view.
    const onDouble = (e: MouseEvent) => {
      if (!pickWorld(e.clientX, e.clientY)) fly(cameraPreset.pos, cameraPreset.look);
    };
    const onCancel = () => {
      downAt = null;
    };
    renderer.domElement.addEventListener('pointercancel', onCancel);
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerleave', clearHover);
    renderer.domElement.addEventListener('dblclick', onDouble);

    const disposeDeep = disposeObject;

    let dirty = true;
    const viewAnchor = 0; // Everyone shares one physical room; only the camera changes.
    const rebuild = () => {
      dirty = false;
      renderer.shadowMap.needsUpdate = true;
      cardAnims.length = 0;
      // Keep rigs alive across betting/connection updates. Dispose only replaced looks.
      charBySeat.forEach((character) => dynamic.remove(character));
      disposeDeep(dynamic);
      dynamic.clear();
      homeBySeat.clear();
      const st = useStore.getState();
      const r = st.room;
      if (!r || r.room.id !== roomId) {
        charBySeat.forEach(disposeDeep);
        charBySeat.clear();
        motions.active.clear();
        return;
      }
      const h = st.hand;
      const betting = h.betting;
      const myId = st.auth.userId;
      const look = cardLook();
      const builtAt = performance.now();
      if (h.handId !== lastHandId) {
        lastCommitted.clear();
        chipSlides.clear();
        lastHandId = h.handId;
      }
      const handSeats = h.seats.map((x) => x.seat);
      const blinds = blindSeats(h.buttonSeat, handSeats);
      const handOnTable = h.handId !== null && !h.abort;
      const feltPoint = (spot: { x: number; z: number }) =>
        new THREE.Vector3(spot.x, FELT_TOP + 0.005, spot.z);

      const order = r.players.filter((p) => p.seat !== null || p.connected);
      const oldOwners = new Map([...charBySeat].map(([key, char]) => [key, char.userData.userId]));
      const oldCharacters = new Map(
        [...charBySeat.values()].map((char) => [char.userData.userId as number, char]),
      );
      charBySeat.clear();
      const currentKeys = new Set(order.map((p) => p.seat ?? -p.userId));
      for (const key of motions.active.keys())
        if (
          !currentKeys.has(key) ||
          oldOwners.get(key) !== order.find((p) => (p.seat ?? -p.userId) === key)?.userId
        )
          motions.remove(key);
      for (const [id, character] of oldCharacters)
        if (!order.some((p) => p.userId === id)) {
          disposeDeep(character);
          travel.remove(id);
          oldCharacters.delete(id);
        }

      turnRing.visible = false;
      turnArrow.visible = false;
      turnArrow.userData.active = false;
      if (seen.size > 600) seen.clear();
      for (const [key, t0] of dealStarts)
        if (performance.now() - t0 > 2000) {
          dealStarts.delete(key);
          seen.add(key);
        }
      order.forEach((p) => {
        const key = p.seat ?? -p.userId;
        const { position, yaw } =
          p.seat !== null
            ? seatPlacement(p.seat, viewAnchor)
            : { position: new THREE.Vector3(((p.userId % 5) - 2) * 0.65, 0, 6.4), yaw: Math.PI };
        const px = position.x,
          pz = position.z;
        const engine = betting?.seats.find((s) => s.seat === p.seat);
        const inHand = h.handId !== null && !h.abort && h.seats.some((s) => s.seat === p.seat);
        const folded = !!engine?.folded;

        const cfg = parseAvatar(p.avatar3d);
        const signature = JSON.stringify([p.userId, cfg, folded, p.sittingOut]);
        let char = oldCharacters.get(p.userId);
        if (!char || char.userData.signature !== signature) {
          const previousPose = char?.userData.userId === p.userId ? capturePose(char) : undefined;
          if (char) {
            if (char.userData.userId !== p.userId) motions.remove(p.seat!);
            disposeDeep(char);
          }
          char = buildCharacter(cfg, folded && !p.sittingOut, p.userId);
          char.userData.signature = signature;
          char.userData.userId = p.userId;
          char.position.copy(position);
          char.rotation.set(0, yaw, 0);
          idleCharacter(char, performance.now() / 1000, p.seat!, motion.matches, true);
          if (previousPose) blendPose(char, previousPose, 0);
        }
        char.userData.physicalSeat = p.seat;
        delete char.userData.pokeSeat;
        delete char.userData.pokeName;
        char.userData.selfChar = p.userId === myId;
        if (p.userId !== myId) {
          char.userData.pokeSeat = key;
          char.userData.pokeName = p.displayName;
        }
        charBySeat.set(key, char);
        homeBySeat.set(key, char.position.clone());
        dynamic.add(char);
        if (p.seat !== null) {
          const chair = buildChair();
          char.userData.chair = chair;
          chair.position.copy(position);
          orientChair(chair, yaw);
          chair.userData.chooseSeat = p.seat;
          dynamic.add(chair);
        }
        if (p.seat === null) {
          if (p.userId !== myId) {
            const label = buildTag({ name: p.displayName, detail: 'In the lounge', tone: 'muted' });
            label.userData.screenLabel = true;
            label.userData.hideOverhead = true;
            label.userData.followActor = key;
            label.userData.pokeSeat = key;
            label.userData.pokeName = p.displayName;
            dynamic.add(label);
          }
          return;
        }

        // a fresh fold gets its little slump (timeout folds included)
        const foldKey = `${h.handId}:fold:${p.seat}`;
        if (folded && h.handId && !seen.has(foldKey)) {
          seen.add(foldKey);
          startMotion({ kind: 'fold', seat: p.seat!, t0: performance.now() });
        }
        // the winner celebrates for everyone
        if (h.result && h.handId) {
          const winDelta = h.result.deltas.find((x) => x.seat === p.seat)?.delta ?? 0;
          const winKey = `${h.handId}:win:${p.seat}`;
          if (winDelta > 0 && !seen.has(winKey)) {
            seen.add(winKey);
            startMotion({
              kind: 'emote',
              emote: 'celebrate',
              seat: p.seat!,
              t0: performance.now(),
            });
            play('fanfare');
            burst(new THREE.Vector3(px, 1.6, pz), 0xfbbf24, 80, 3, 4);
            if (!firstBuild)
              emoteSprite(new THREE.Vector3(px, 0, pz), `+${chips(winDelta)}`, '#5ee0a5');
          }
        }
        // busting out fires the player's chosen blast
        if (h.result && h.handId) {
          const endStack = h.result.stacks.find((x) => x.seat === p.seat)?.stack;
          const blastKey = `${h.handId}:blast:${p.seat}`;
          if (endStack === 0 && !seen.has(blastKey)) {
            seen.add(blastKey);
            startMotion({ kind: cfg.fx, seat: p.seat!, t0: performance.now() });
            play('boom');
            const at = new THREE.Vector3(px, 1, pz);
            if (cfg.fx === 'boom') burst(at, 0xfb923c, 90, 5, 3);
            else if (cfg.fx === 'sparks') burst(at, 0xe879f9, 120, 2.4, 5);
            else burst(at, 0xa78bfa, 60, 1.6, 6);
          }
        }

        const isToAct = betting?.toAct === p.seat && h.handId !== null && !h.result && !h.abort;
        if (isToAct) {
          turnRing.visible = true;
          turnRing.position.set(px, 0.03, pz);
          turnRing.userData.seat = key;
          turnArrow.userData.active = p.userId !== myId;
          turnArrow.userData.seat = key;
        }

        const stackShown = engine && !h.result ? engine.stack : p.stack;
        const winnings = h.result?.deltas.find((x) => x.seat === p.seat)?.delta ?? 0;
        if (p.userId !== myId) {
          const label = buildTag({
            name: p.displayName,
            detail: chips(stackShown),
            status:
              winnings > 0
                ? `+${chips(winnings)}`
                : p.sittingOut
                  ? 'Away'
                  : !p.connected
                    ? 'Reconnecting'
                    : folded
                      ? 'Folded'
                      : engine?.allIn && inHand
                        ? 'All-in'
                        : inHand && !h.result
                          ? describeAction(h.lastActions[p.seat!])
                          : undefined,
            tone:
              winnings > 0
                ? 'win'
                : isToAct
                  ? 'turn'
                  : folded || p.sittingOut || !p.connected
                    ? 'muted'
                    : 'idle',
          });
          label.userData.hideOverhead = true;
          label.userData.screenLabel = true;
          label.userData.pokeSeat = key;
          label.userData.followActor = key;
          label.userData.pokeName = p.displayName;
          label.position.set(px, 2.8, pz);
          dynamic.add(label);
        }

        // This street's bet slides out from the player. When the street closes,
        // it is swept into the pot.
        const committed = engine?.committed ?? 0;
        const before = lastCommitted.get(p.seat!) ?? 0;
        const mine = p.userId === myId;
        const placement = committedChipPlacement(p.seat!);
        const betSpot = new THREE.Vector3(placement.x, FELT_TOP + 0.005, placement.z);
        if (mine) {
          // A compact personal stack fits between the larger private cards and
          // the board without spreading into the next player's card place.
          betSpot.x *= 0.84;
          betSpot.z *= 0.84;
        }
        if (committed > 0) {
          const pile = buildChips(committed, r.room.bb, mine);
          pile.position.copy(betSpot);
          pile.rotation.y = placement.yaw;
          if (mine) pile.scale.set(0.75, 0.5, 0.75);
          pile.userData.slideSeat = p.seat;
          pile.userData.rest = betSpot.clone();
          if (committed > before && !firstBuild && !motion.matches) {
            // The arm goes out first; the chips leave the hand a beat later.
            pushedAt.set(key, builtAt);
            chipSlides.set(p.seat!, {
              t0: builtAt + 130,
              from: feltPoint(stackPlacement(p.seat!)),
            });
          }
          dynamic.add(pile);
        } else if (before > 0 && !firstBuild && !motion.matches) {
          const swept = buildChips(before, r.room.bb, true);
          swept.scale.setScalar(0.74);
          launch(swept, betSpot, feltPoint(POT_SPOT), 460, 0, 0.1);
        }
        lastCommitted.set(p.seat!, committed);

        if (handOnTable && inHand) {
          const kinds = [
            h.buttonSeat === p.seat && 'D',
            blinds.sb === p.seat && h.buttonSeat !== p.seat && 'SB',
            blinds.bb === p.seat && 'BB',
          ].filter(Boolean) as ('D' | 'SB' | 'BB')[];
          for (const kind of kinds) {
            const marker = buildMarker(kind);
            const spot = markerPlacement(p.seat!, kind);
            marker.position.x = spot.x;
            marker.position.z = spot.z;
            marker.rotation.y = Math.atan2(spot.x, spot.z);
            dynamic.add(marker);
          }
        }

        // Opponents' cards rest at their place on the felt. Only publicly revealed
        // values may be face up; the private-card rail remains local to this player.
        const publicCards = publicCardsBySeat(h)[p.seat!];
        if (p.userId !== myId && ((inHand && !folded) || publicCards)) {
          const pair = new THREE.Group();
          const cards = opponentCardPlacement(p.seat!);
          pair.position.set(cards.x, 0, cards.z);
          pair.rotation.y = cards.yaw;
          dynamic.add(pair);
          const turn = dealIndex(p.seat!, h.buttonSeat, handSeats);
          for (let ci = 0; ci < 2; ci++) {
            const card = makeCard(publicCards?.[ci] ?? null, look, 0.36, 0);
            card.name = `player-card-${p.seat}-${ci}`;
            card.position.x = (ci - 0.5) * 0.41;
            pair.add(card);
            // Dealt round the table, one card each, then again.
            if (!publicCards)
              spawnCard(
                card,
                h.handId ? `${h.handId}:deal:${p.seat}:${ci}` : '',
                (turn + ci * handSeats.length) * 85,
                false,
              );
          }
        }
      });

      for (let seat = 0; seat < 9; seat++)
        if (!order.some((p) => p.seat === seat)) {
          const chair = buildChair(),
            placement = seatPlacement(seat);
          chair.position.copy(placement.position);
          orientChair(chair, placement.yaw);
          chair.userData.chooseSeat = seat;
          dynamic.add(chair);
        }
      drawLiveTV();

      /* board and my cards */
      h.board.forEach((cardId, i) => {
        const cardMesh = makeCard(cardId, look, 0.62, 0);
        cardMesh.name = `community-card-1-${i}`;
        cardMesh.userData.boardCard = true;
        const placement = boardPlacement(i, false, h.board2.length > 0);
        cardMesh.position.x = placement.x;
        cardMesh.position.z = placement.z;
        dynamic.add(cardMesh);
        // the flop cascades left to right; turn and river flip on arrival
        spawnCard(
          cardMesh,
          h.handId ? `${h.handId}:b:${i}` : '',
          h.board.length === 3 ? i * 150 : 0,
        );
      });
      // run it twice: the second board sits one row behind the first
      h.board2.forEach((cardId, i) => {
        const cardMesh = makeCard(cardId, look, 0.62, 0);
        cardMesh.name = `community-card-2-${i}`;
        cardMesh.userData.boardCard = true;
        const placement = boardPlacement(i, true, true);
        cardMesh.position.x = placement.x;
        cardMesh.position.z = placement.z;
        dynamic.add(cardMesh);
        spawnCard(cardMesh, h.handId ? `${h.handId}:b2:${i}` : '', 0);
      });
      const mySeatNow = r.players.find((p) => p.userId === myId)?.seat ?? null;
      if (mySeatNow !== null && h.myCards.length > 0 && h.handId) {
        const place = privateCardPlacement(mySeatNow);
        const pair = new THREE.Group();
        pair.position.set(place.x, 0, place.z);
        pair.rotation.y = place.yaw;
        pair.userData.myCards = true;
        pair.userData.baseCardPos = [place.x, place.z];
        dynamic.add(pair);
        const turn = dealIndex(mySeatNow, h.buttonSeat, handSeats);
        h.myCards.forEach((cardId, i) => {
          const mine = makeCard(cardId, look, 0.62, 0);
          mine.name = `private-card-${i}`;
          mine.position.x = (i - 0.5) * 0.69;
          pair.add(mine);
          spawnCard(mine, `${h.handId}:mine:${i}`, (turn + i * handSeats.length) * 85);
        });
      }

      /* the pot: chips already swept in, under a label with the whole amount */
      const pot = betting ? betting.seats.reduce((sum, x) => sum + x.total, 0) : 0;
      const potSpot = feltPoint(POT_SPOT);
      if (pot > 0 && !h.result && !h.abort) {
        const inFront = betting!.seats.reduce((sum, x) => sum + x.committed, 0);
        if (pot - inFront > 0) {
          const pile = buildChips(pot - inFront, r.room.bb);
          pile.name = 'pot-chips';
          pile.position.copy(potSpot);
          pile.scale.setScalar(0.82);
          pile.userData.potInfo = true;
          dynamic.add(pile);
        }
        const potLabel = buildTag({ name: 'Pot', detail: chips(pot), tone: 'pot' });
        potLabel.name = 'pot-label';
        potLabel.userData.hideOverhead = true;
        potLabel.userData.screenLabel = 0.8;
        potLabel.userData.potInfo = true;
        potLabel.position.set(POT_SPOT.x, 1.62, POT_SPOT.z);
        dynamic.add(potLabel);
      }
      // The pot is pushed to whoever won it.
      if (h.result && h.handId && paidHand !== h.handId) {
        paidHand = h.handId;
        if (!firstBuild && !motion.matches)
          h.result.deltas
            .filter((x) => x.delta > 0)
            .forEach((winner, i) => {
              const prize = buildChips(winner.delta, r.room.bb);
              prize.scale.setScalar(0.82);
              launch(
                prize,
                potSpot,
                feltPoint(stackPlacement(winner.seat)),
                820,
                350 + i * 160,
                0.5,
              );
            });
      }
      const deck = buildDeck(look);
      deck.position.set(DECK_SPOT.x, 0, DECK_SPOT.z);
      dynamic.add(deck);
      dynamic.traverse((o) => {
        const flat =
          o.userData.cardWidth !== undefined || o.parent?.userData.cardWidth !== undefined;
        if ((o as THREE.Mesh).isMesh && !flat) (o as THREE.Mesh).castShadow = true;
      });
      firstBuild = false;
    };

    const unsub = useStore.subscribe((state, previous) => {
      if (state.lounge !== previous.lounge) {
        const id = state.auth.userId;
        const target = id === null ? undefined : state.lounge[id!];
        const previousTarget = id === null ? undefined : previous.lounge[id!];
        if (keyboardOwnsWalk && target !== previousTarget) {
          // Self echoes must not pull the local rig backwards. A server-selected
          // free spot or another session's move hands control back to the path planner.
          const echo =
            target && sentTargets.some((p) => Math.hypot(p.x - target.x, p.z - target.z) < 0.001);
          if (!echo) clearNavigation();
        }
        renderRequested = true;
        renderer.shadowMap.needsUpdate = true;
      }
      if (
        state.room?.room !== previous.room?.room ||
        state.room?.players !== previous.room?.players ||
        state.room?.handActive !== previous.room?.handActive ||
        state.hand !== previous.hand ||
        state.auth.userId !== previous.auth.userId ||
        state.prefs.cardBack !== previous.prefs.cardBack ||
        state.prefs.fourColor !== previous.prefs.fourColor
      )
        dirty = true;
    });

    const size = () => {
      const w = mount.clientWidth;
      const hgt = mount.clientHeight;
      if (!w || !hgt) return;
      renderer.setSize(w, hgt);
      renderRequested = true;
      camera.aspect = w / hgt;
      camera.updateProjectionMatrix();
      frameApplied = Number.NaN;
      fly(cameraPreset.pos, cameraPreset.look);
    };
    // Portrait: the dock covers the lower part of the screen, so shift the picture up
    // into the clear area instead of leaving the table behind the buttons.
    let frameShift = 0;
    let frameApplied = 0;
    const frameTable = (dt: number) => {
      const insets = hudInsetsRef.current;
      const want = camera.aspect < 0.8 ? (insets.bottom - insets.top) / 2 : 0;
      frameShift = motion.matches
        ? want
        : THREE.MathUtils.lerp(frameShift, want, 1 - Math.exp(-6 * dt));
      if (Math.abs(want - frameShift) < 0.5) frameShift = want;
      const shift = Math.round(frameShift);
      if (shift === frameApplied) return false;
      frameApplied = shift;
      const w = mount.clientWidth;
      const hgt = mount.clientHeight;
      if (shift === 0) camera.clearViewOffset();
      else camera.setViewOffset(w, hgt, 0, shift, w, hgt);
      return true;
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(mount);

    let raf = 0;
    const tagProbe = new THREE.Vector3();
    const clock = new THREE.Clock();
    let previousReducedMotion = motion.matches;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const wasDirty = dirty;
      if (dirty) rebuild();
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const flyDt = Math.min(rawDt, 0.25);
      const t = motion.matches ? 0 : clock.elapsedTime;
      const nowMs = performance.now();
      if (turnRing.visible) {
        // The ring under the player to act drains with their clock and turns
        // red for the last ten seconds.
        const live = useStore.getState();
        const left = live.hand.deadline === null ? Infinity : live.hand.deadline - Date.now();
        const uniforms = (turnRing.material as THREE.ShaderMaterial).uniforms;
        uniforms.progress!.value = turnProgress(
          live.hand.deadline,
          live.room?.room.actionTimeoutMs ?? null,
          Date.now(),
        );
        uniforms.pulse!.value = 0.5 + Math.sin(t * (left < 10_000 ? 9 : 3.5)) * 0.5;
        (uniforms.tint!.value as THREE.Color).set(left < 10_000 ? 0xff6b5e : 0xf1cf7c);
        const actor = charBySeat.get(turnRing.userData.seat as number);
        if (actor) {
          turnRing.position.set(actor.position.x, 0.03, actor.position.z);
          turnArrow.position.set(actor.position.x, 3.42 + Math.sin(t * 4) * 0.07, actor.position.z);
        }
      }
      sky.position.copy(camera.position);
      tableLight.drift(t);
      casinoServer.tick(dt, nowMs / 1000, motion.matches);
      if (hoverChanged || (hoverAt && wasDirty)) applyHover();

      if (!keyboardAccessRef.current.maySend) clearNavigation();
      else if (walkKeys.size && (!keyboardAccessRef.current.enabled || keyboardBlocked()))
        stopKeys();
      const direction = walkDirection(walkKeys, {
        x: controls.target.x - camera.position.x,
        z: controls.target.z - camera.position.z,
      });
      const state = useStore.getState();
      const occupied: LoungePoint[] = [];
      for (const other of charBySeat.values()) {
        const id = other.userData.userId as number;
        if (id === state.auth.userId) continue;
        occupied.push({ x: other.position.x, z: other.position.z });
        if (state.lounge[id]) occupied.push(state.lounge[id]!);
      }
      const motionWasActive = motions.active.size > 0;
      // every character starts each frame at its base pose, breathes a little,
      // then active animations write absolute offsets on top - nothing drifts
      let travelling = false;
      worldPositionsRef.current.clear();
      for (const [key, char] of charBySeat) {
        const id = char.userData.userId as number;
        const pose = travel.update(
          id,
          char.userData.physicalSeat as number | null,
          useStore.getState().lounge[id],
          nowMs,
          motion.matches,
          id === state.auth.userId && keyboardOwnsWalk ? { direction, dt, occupied } : undefined,
        );
        if (
          id === state.auth.userId &&
          keyboardOwnsWalk &&
          pose.sitting === 0 &&
          isLoungeWalkable(pose)
        ) {
          if (!lastOffered || Math.hypot(pose.x - lastOffered.x, pose.z - lastOffered.z) > 0.001) {
            lastOffered = { x: pose.x, z: pose.z };
            moveQueue.offer(pose);
          }
        }
        char.position.set(pose.x, 0, pose.z);
        char.rotation.set(0, pose.yaw, 0);
        idleCharacter(char, nowMs / 1000, id, motion.matches, false);
        posture(char, pose.sitting);
        if (pose.status === 'walking') walkPose(char, pose.distance, motion.matches);
        const moving = !['seated', 'standing'].includes(pose.status);
        if (pose.sitting > 0.9 && !moving && !motion.matches) {
          const onClock = turnRing.visible ? (turnRing.userData.seat as number) : undefined;
          const actor =
            onClock === undefined || onClock === key ? undefined : charBySeat.get(onClock);
          const pushed = pushedAt.get(key);
          attend(
            char,
            {
              focus: actor ? { x: actor.position.x, z: actor.position.z } : undefined,
              thinking: onClock === key,
              pushedAt: pushed !== undefined && nowMs - pushed < PUSH_MS ? pushed : undefined,
            },
            nowMs,
            dt,
            t,
          );
        }
        travelling ||= moving;
        motions.layer(char, key, nowMs, motion.matches, moving);
        (char.userData.syncRig as (() => void) | undefined)?.();
        homeBySeat.set(key, new THREE.Vector3(pose.x, 0, pose.z));
        worldPositionsRef.current.set(key, { x: pose.x, z: pose.z });
        if (id === useStore.getState().auth.userId) {
          myPositionRef.current = pose;
          const target = useStore.getState().lounge[id];
          destinationRing.visible =
            !keyboardOwnsWalk && !!target && Math.hypot(pose.x - target.x, pose.z - target.z) > 0.3;
          if (target) destinationRing.position.set(target.x, 0.025, target.z);
          if (lastTravelStatus !== pose.status) {
            lastTravelStatus = pose.status;
            setTravelStatus(pose.status);
          }
        }
      }
      if (travelling) renderer.shadowMap.needsUpdate = true;
      const nextTVTexture =
        tvChannelRef.current === 'film' && videoTexture ? videoTexture : liveTexture;
      if (tvScreen.material.map !== nextTVTexture) {
        tvScreen.material.map = nextTVTexture;
        tvScreen.material.needsUpdate = true;
        renderRequested = true;
      }
      if (
        tvChannelRef.current === 'film' &&
        video &&
        !video.paused &&
        video.readyState >= 2 &&
        nowMs - lastTVFrame > 66
      ) {
        lastTVFrame = nowMs;
        renderRequested = true;
      }

      // dealt cards: drop from above while flipping face-down → face-up
      for (let i = cardAnims.length - 1; i >= 0; i--) {
        const ca = cardAnims[i]!;
        const cp = (nowMs - ca.t0) / ca.dur;
        if (cp < 0 && !motion.matches) {
          ca.mesh.visible = false;
          continue;
        }
        const shade = ca.mesh.userData.shade as THREE.Mesh | undefined;
        if (cp >= 1 || motion.matches || !ca.mesh.parent) {
          ca.mesh.visible = true;
          ca.mesh.position.copy(ca.base);
          ca.mesh.rotation.set(ca.baseRX, 0, 0);
          if (shade) shade.visible = true;
          ca.mesh.userData.dealing = false;
          ca.mesh.userData.settledAt = nowMs;
          cardAnims.splice(i, 1);
          continue;
        }
        ca.mesh.visible = true;
        if (shade) shade.visible = false;
        // Leave the deck fast, settle gently.
        const travel = 1 - (1 - cp) ** 3;
        ca.mesh.position.lerpVectors(ca.from, ca.base, travel);
        if (ca.flip) {
          const pose = dealPose(ca.mesh.userData.cardWidth as number, cp);
          ca.mesh.position.y = ca.base.y + pose.lift;
          ca.mesh.rotation.x = ca.baseRX + pose.angle;
        } else {
          ca.mesh.position.y = ca.base.y + Math.sin(Math.PI * cp) * 0.16;
          ca.mesh.rotation.z = (1 - travel) * 2.2;
        }
      }
      for (let i = flights.length - 1; i >= 0; i--) {
        const flight = flights[i]!;
        const fp = (nowMs - flight.t0) / flight.dur;
        if (fp < 0 && !motion.matches) continue;
        if (fp >= 1 || motion.matches) {
          effects.remove(flight.object);
          disposeDeep(flight.object);
          flights.splice(i, 1);
          renderRequested = true;
          continue;
        }
        flight.object.visible = true;
        const eased = fp * fp * (3 - 2 * fp);
        flight.object.position.lerpVectors(flight.from, flight.to, eased);
        flight.object.position.y += Math.sin(Math.PI * fp) * flight.arc;
      }
      for (const anim of motions.active.values()) {
        const home = homeBySeat.get(anim.seat);
        if (!home || anim.fired || motion.matches) continue;
        const prog = (nowMs - anim.t0) / motionDuration(anim);
        const def = anim.kind === 'emote' ? EMOTES[anim.emote as EmoteKind] : undefined;
        if (def?.burst && prog > 0.4) {
          anim.fired = true;
          burst(home.clone().setY(1.6), def.burst, 40, 2.2, 3);
        } else if (
          ['poke', 'shove', 'slap', 'chip'].includes(anim.kind) &&
          nowMs - anim.t0 >= CONTACT_MS
        ) {
          anim.fired = true;
          powSprite(home);
          play(ATTACKS[anim.kind]?.sound ?? 'thwack');
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i]!;
        const life = motion.matches ? 1 : (nowMs - pt.t0) / pt.dur;
        if (life >= 1) {
          scene.remove(pt.pts);
          renderRequested = true;
          pt.pts.geometry.dispose();
          (pt.pts.material as THREE.Material).dispose();
          particles.splice(i, 1);
          continue;
        }
        const positions = pt.pts.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let j = 0; j < positions.count; j++) {
          positions.setXYZ(
            j,
            positions.getX(j) + pt.vel[j * 3]! * dt,
            positions.getY(j) + (pt.vel[j * 3 + 1]! - life * 2.2) * dt,
            positions.getZ(j) + pt.vel[j * 3 + 2]! * dt,
          );
        }
        positions.needsUpdate = true;
        (pt.pts.material as THREE.PointsMaterial).opacity = 1 - life;
      }

      if (flyPos && flyLook) {
        const k = 1 - Math.exp(-9 * flyDt);
        camera.position.lerp(flyPos, k);
        controls.target.lerp(flyLook, k);
        if (camera.position.distanceTo(flyPos) < 0.05) {
          camera.position.copy(flyPos);
          controls.target.copy(flyLook);
          flyPos = null;
          flyLook = null;
        }
      }
      if (motionWasActive || previousReducedMotion !== motion.matches)
        renderer.shadowMap.needsUpdate = true;
      const reframed = frameTable(dt);
      const cameraChanged = controls.update() || reframed;
      if ((cameraChanged || renderRequested) && updateCutaway(camera.position, controls.target))
        renderer.shadowMap.needsUpdate = true;
      const overhead = camera.position.clone().sub(controls.target).normalize().y > 0.9;
      // Tags stay readable from across the room without ballooning up close.
      const narrow = mount.clientWidth < 700;
      const tagMin = narrow ? 80 : 104;
      const tagMax = narrow ? 112 : 134;
      const pixelScale =
        (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / mount.clientHeight;
      for (const char of charBySeat.values()) {
        if (!char.userData.selfChar) continue;
        const holder = char.userData.humanHolder as THREE.Object3D | undefined;
        if (!holder) continue;
        const headY = char.userData.seated ? 1.98 : 2.35;
        const dist = Math.hypot(
          camera.position.x - char.position.x,
          camera.position.y - headY,
          camera.position.z - char.position.z,
        );
        const wantVisible = cameraViewRef.current === 'POV' ? false : dist >= 1.35;
        if (holder.visible !== wantVisible) {
          holder.visible = wantVisible;
          renderRequested = true;
        }
      }
      const inPov = cameraViewRef.current === 'POV';
      dynamic.traverse((object) => {
        if (object.userData.myCards && Array.isArray(object.userData.baseCardPos)) {
          const [bx, bz] = object.userData.baseCardPos as [number, number];
          const wantScale = inPov ? (narrow ? 0.50 : 0.68) : 1;
          const pull = inPov ? (narrow ? 0.80 : 0.88) : 1;
          if (Math.abs(object.scale.x - wantScale) > 0.005) {
            object.scale.setScalar(wantScale);
            object.position.set(bx * pull, 0, bz * pull);
            renderRequested = true;
          }
        }
        if (object.userData.followActor !== undefined) {
          const actor = charBySeat.get(object.userData.followActor);
          if (actor) {
            const tagY = actor.userData.seated ? 2.46 : 2.94;
            object.position.set(actor.position.x, tagY, actor.position.z);
          }
        }
        if (object.userData.hideOverhead) object.visible = !overhead;
        if (object.userData.screenLabel) {
          const worldPerPixel = object.position.distanceTo(camera.position) * pixelScale;
          const width =
            Math.min(Math.max(1.5, worldPerPixel * tagMin), worldPerPixel * tagMax) *
            (object.userData.screenLabel === true ? 1 : (object.userData.screenLabel as number));
          object.scale.set(width, width * TAG_ASPECT, 1);
          // Keep a tag at the edge of the screen readable: slide it inwards on its anchor.
          const sprite = object as THREE.Sprite;
          const at = tagProbe.copy(object.position).project(camera);
          const half = width / worldPerPixel / mount.clientWidth;
          const over =
            at.z < 1 ? Math.max(0, at.x + half - 0.97) - Math.max(0, -0.97 - (at.x - half)) : 0;
          sprite.center.x = THREE.MathUtils.clamp(0.5 + over / (2 * half), 0, 1);
        }
        if (object.userData.myCards) {
          const eye = object.worldToLocal(camera.position.clone());
          const target =
            eye.z > 0
              ? THREE.MathUtils.clamp(
                  Math.atan2(eye.z, Math.max(0.5, eye.y - FELT_TOP)) * 0.84,
                  0,
                  0.86,
                )
              : 0;
          myCardTilt = motion.matches
            ? target
            : THREE.MathUtils.lerp(myCardTilt, target, 1 - Math.exp(-7 * dt));
          for (const card of object.children) {
            if (card.userData.dealing) continue;
            const settle = card.userData.settledAt
              ? Math.min(1, (nowMs - (card.userData.settledAt as number)) / 260)
              : 1;
            const tilt = myCardTilt * settle * settle * (3 - 2 * settle);
            card.rotation.x = -Math.PI / 2 + tilt;
            card.position.y =
              FELT_TOP + 0.02 + Math.sin(tilt) * (((card.userData.cardWidth as number) * 1.39) / 2);
            (card.userData.shade as THREE.Mesh).visible = tilt < 0.06;
          }
        }
        const slide =
          object.userData.slideSeat === undefined
            ? undefined
            : chipSlides.get(object.userData.slideSeat as number);
        if (slide) {
          const sp = Math.max(0, (nowMs - slide.t0) / 380);
          const rest = object.userData.rest as THREE.Vector3;
          if (sp >= 1 || motion.matches) {
            chipSlides.delete(object.userData.slideSeat as number);
            object.position.copy(rest);
          } else object.position.lerpVectors(slide.from, rest, 1 - (1 - sp) ** 3);
        }
      });
      turnArrow.visible = !!turnArrow.userData.active && !overhead;
      const chandelier = tableLight.rig.getObjectByName('grand-chandelier');
      if (chandelier) chandelier.visible = !overhead;
      casinoServer.bubble.visible = !overhead;
      if (
        !motion.matches ||
        wasDirty ||
        cameraChanged ||
        travelling ||
        renderRequested ||
        previousReducedMotion !== motion.matches
      ) {
        renderer.render(scene, camera);
        renderRequested = false;
      }
      previousReducedMotion = motion.matches;
    };
    loop();

    return () => {
      alive = false;
      clearNavigation();
      navigationRef.current = { walk: () => {}, clear: () => {} };
      window.removeEventListener('keydown', onWalkDown);
      window.removeEventListener('keyup', onWalkUp);
      window.removeEventListener('blur', stopKeys);
      document.removeEventListener('visibilitychange', onWorldVisibility);
      renderer.domElement.removeEventListener('blur', stopKeys);
      cancelAnimationFrame(raf);
      auxiliaryFrames.forEach(cancelAnimationFrame);
      timeouts.forEach(clearTimeout);
      window.removeEventListener('4am-emote', onEmote);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      flyRef.current = null;
      window.removeEventListener('4am-poke', onPoke);
      renderer.domElement.removeEventListener('pointercancel', onCancel);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerleave', clearHover);
      renderer.domElement.removeEventListener('dblclick', onDouble);
      unsub();
      unsubAssets();
      disposeHDRI();
      casinoServerRef.current = null;
      casinoServer.dispose();
      ro.disconnect();
      controls.dispose();
      video?.removeEventListener('loadeddata', resetVideoTexture);
      tvScreen.material.map = null;
      videoTexture?.dispose();
      liveTexture.dispose();
      disposeDeep(scene);
      environmentTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const pot = hand.betting?.seats.reduce((total, seat) => total + seat.total, 0) ?? 0;
  const allInNames = (hand.betting?.seats ?? [])
    .filter((s) => s.allIn && !s.folded)
    .map(
      (s) =>
        activeRoom?.players.find((p) => p.seat === s.seat)?.displayName ?? `Seat ${s.seat + 1}`,
    );
  const hostBriefing = buildHostBriefing({
    players: activeRoom?.players ?? [],
    tableSummary: activeRoom?.tableSummary,
    activePot: handActive ? pot : 0,
    allInNames: handActive ? allInNames : [],
  });
  const hostKey = JSON.stringify(hostBriefing.announcements.map((a) => [a.id, a.headline, a.detail]));
  useEffect(() => {
    casinoServerRef.current?.updateBriefing(hostBriefing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostKey]);
  const summonServer = () => {
    const target =
      myPositionRef.current ??
      (mySeat !== null ? loungeSeat(mySeat) : { x: 0, z: 4.5 });
    casinoServerRef.current?.summonTo(target);
    setPanel(null);
    setReaction('Floor host is heading over');
    clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(() => setReaction(''), 2400);
  };
  const actingName = activeRoom?.players.find(
    (player) => player.seat === hand.betting?.toAct,
  )?.displayName;
  const status = !connected
    ? 'Reconnecting…'
    : hand.abort
      ? 'Hand ended'
      : hand.result
        ? 'Hand complete'
        : myTurn
          ? 'Your turn'
          : handActive
            ? (table.status ?? `${actingName ?? 'Table'} is thinking`)
            : 'Waiting for the next hand';
  const seconds = hand.deadline ? Math.max(0, Math.ceil((hand.deadline - now) / 1000)) : null;
  const closeStudio = () => {
    setCustomizeOpen(false);
    menuButton.current?.focus();
  };
  const fromMenu = (open: () => void) => {
    table.setMenuOpen(false);
    closePanels();
    open();
  };
  const sendReaction = (kind: EmoteKind) => {
    if (!connected || !me) return;
    wsClient.send({ t: 'emote', kind });
    setEmoteOpen(false);
    setReaction(`${EMOTES[kind]?.label ?? 'Reaction'} sent`);
    clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(() => setReaction(''), 2200);
  };

  return (
    <div
      className={cn(
        'table3d-lounge dark',
        myTurn && 'is-my-turn',
        hand.myCards.length > 0 && mySeat !== null && 'has-private-hand',
        hudHidden && 'hud-hidden',
        hasCards && cardsOpen && 'cards-open',
      )}
    >
      <header className="lounge-header">
        <div className="lounge-identity lounge-glass">
          <Link
            to={`/room/${roomId}`}
            className="lounge-icon back-to-table"
            aria-label="2D table"
            title="Switch to 2D table"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="lounge-title">
            <h1>{activeRoom?.room.name ?? 'Your table'}</h1>
            <span>
              <i
                className={connected ? 'connection-dot connected' : 'connection-dot'}
                title={connected ? 'Connected' : 'Reconnecting'}
              />
              {!connected && 'Reconnecting · '}
              {activeRoom
                ? `${activeRoom.room.sb} / ${activeRoom.room.bb} blinds`
                : 'Joining table'}
            </span>
          </div>
        </div>
        {/* Concise HUD (requested by notpritam): one pill for whose turn it is, the
            clock and the pot. Rarely used controls live in the Table menu. */}
        <div
          className={cn(
            'table-status lounge-glass',
            myTurn && 'your-turn',
            urgent && myTurn && 'urgent',
          )}
          role="status"
        >
          <i className="status-indicator" />
          <span className="table-status-text">{status}</span>
          {handActive && seconds !== null && <strong>{seconds}s</strong>}
          {(handActive || pot > 0) && (
            <span className="table-status-pot">
              {handActive && <em>{hand.betting?.street ?? 'Dealing'}</em>}
              Pot <b>{pot.toLocaleString()}</b>
            </span>
          )}
        </div>
        <div className="lounge-room-tools lounge-glass">
          {!table.amSpectator && <BankControls roomId={roomId!} mode="hub" />}
          {table.voiceControl}
          <button
            className={cn('lounge-icon host-trigger', panel === 'host' && 'active')}
            aria-label="Floor host table briefing"
            title="Floor host briefing"
            aria-expanded={panel === 'host'}
            onClick={() => {
              const next = panel === 'host' ? null : 'host';
              closePanels();
              setPanel(next);
            }}
          >
            <BellRinging size={20} />
          </button>
          <button
            className="lounge-icon chat-trigger"
            aria-label={
              table.unreadChat ? `Open chat, ${table.unreadChat} unread messages` : 'Open chat'
            }
            aria-expanded={table.chatOpen}
            onClick={() => table.setChatOpen(true)}
          >
            <ChatCircle size={20} />
            {table.unreadChat > 0 && (
              <span className="lounge-unread">
                {table.unreadChat > 9 ? '9+' : table.unreadChat}
              </span>
            )}
          </button>
          <button
            ref={menuButton}
            className="lounge-icon table-controls-trigger"
            aria-label="More table controls"
            title="Table menu"
            aria-expanded={table.menuOpen}
            onClick={() => {
              table.setMenuOpen(true);
              closePanels();
            }}
          >
            <DotsThree size={24} weight="bold" />
          </button>
        </div>
      </header>

      {hudHidden && (
        <button
          ref={restoreControlsButton}
          className="lounge-button lounge-glass restore-controls"
          onClick={restoreControls}
        >
          <Eye size={18} /> Show controls
        </button>
      )}

      <main className="lounge-stage" aria-label="3D poker table">
        <div
          ref={mountRef}
          className="lounge-canvas"
          aria-label="3D casino. Drag to orbit. Use the camera buttons to change view."
        />
        <div ref={tooltipRef} className="lounge-tooltip" role="tooltip" hidden />
        {thunderKey > 0 && <div key={thunderKey} className="thunder-flash" aria-hidden="true" />}
        {exploreOpen && (
          <section className="lounge-panel lounge-explore-panel" aria-label="Explore the lounge">
            <div className="panel-heading">
              <div>
                <h2>Make yourself at home</h2>
                <p>
                  {breakDestination
                    ? 'Your break starts after this hand.'
                    : away
                      ? 'Use WASD or arrow keys to walk. Drag to look around.'
                      : 'Take a break. Your seat and chips stay yours.'}
                </p>
              </div>
              <button
                className="lounge-icon"
                aria-label="Close lounge controls"
                onClick={() => setExploreOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="lounge-destinations">
              {Object.entries(LOUNGE_DESTINATIONS)
                .filter(([key]) => key !== 'entry')
                .map(([key, destination]) => (
                  <button
                    className="lounge-button"
                    key={key}
                    disabled={!connected || !me}
                    onClick={() => {
                      requestWalk(destination);
                      setExploreOpen(false);
                      if (key === 'tv') setTVOpen(true);
                      if (key === 'dance') setEmoteOpen(true);
                    }}
                  >
                    {key === 'tv' ? <Television size={17} /> : <PersonSimpleWalk size={17} />}
                    {destination.label}
                  </button>
                ))}
            </div>
            {away && (
              <button
                className="lounge-button keyboard-walk-trigger"
                disabled={!connected}
                onClick={() => {
                  setExploreOpen(false);
                  requestAnimationFrame(focusWorld);
                }}
              >
                <span className="walk-keys" aria-hidden="true">
                  <kbd>W</kbd>
                  <kbd>A</kbd>
                  <kbd>S</kbd>
                  <kbd>D</kbd>
                </span>
                Walk with keyboard
              </button>
            )}
            <div className="lounge-break-actions">
              {!away && !breakDestination && (
                <button
                  className="lounge-button primary"
                  disabled={!connected || !me}
                  onClick={() => requestWalk(LOUNGE_DESTINATIONS.entry)}
                >
                  {contesting ? 'Leave after this hand' : 'Get up and explore'}
                </button>
              )}
              {(away || breakDestination) && me && (
                <button
                  className="lounge-button primary"
                  disabled={!connected}
                  onClick={returnToSeat}
                >
                  <Armchair size={17} />
                  {mySeat === null
                    ? 'Choose a seat'
                    : breakDestination
                      ? 'Cancel break'
                      : 'Return to seat'}
                </button>
              )}
              {away && travelStatus === 'walking' && (
                <button
                  className="lounge-button"
                  disabled={!connected}
                  onClick={() => {
                    const point = myPositionRef.current;
                    if (point && isLoungeWalkable(point)) navigationRef.current.walk(point);
                  }}
                >
                  Stop walking
                </button>
              )}
              {away && mySeat !== null && !activeRoom?.handActive && (
                <button
                  className="lounge-button"
                  disabled={!connected}
                  onClick={() => wsClient.send({ t: 'leave_seat' })}
                >
                  Free my seat
                </button>
              )}
            </div>
            <p className="lounge-travel-status" role="status">
              {breakDestination
                ? 'You remain in this hand. You can still use all poker actions.'
                : travelStatus === 'getting-up'
                  ? 'Getting up from your chair…'
                  : travelStatus === 'walking'
                    ? 'Walking through the lounge…'
                    : travelStatus === 'sitting-down'
                      ? 'Taking your seat…'
                      : away
                        ? 'Reactions and chat work throughout the room.'
                        : 'Standing dances are available when you leave the chair.'}
            </p>
          </section>
        )}
        <LoungeTV
          open={tvOpen}
          onClose={() => setTVOpen(false)}
          videoRef={videoRef}
          channel={tvChannel}
          onChannel={setTVChannel}
        />
        {sceneError && (
          <div className="scene-message" role="status">
            <h2>The 3D scene is unavailable</h2>
            <p>{sceneError}</p>
            <Link className="lounge-button primary" to={`/room/${roomId}`}>
              Open 2D table
            </Link>
          </div>
        )}
        {(table.runTwice || (table.seatPicker && (!away || chooseSeat))) && (
          <div className="lounge-game-prompt">
            <fieldset disabled={!connected}>
              {table.runTwice}
              {(!away || chooseSeat) && table.seatPicker}
            </fieldset>
          </div>
        )}
        {customizeOpen && <Wardrobe initial={parseAvatar(me?.avatar3d)} onClose={closeStudio} />}
        {panel === 'host' && (
          <section className="lounge-panel host-panel" aria-label="Floor host table briefing">
            <div className="panel-heading">
              <div>
                <h2>Floor Host</h2>
                <p>Live updates from the salon floor</p>
              </div>
              <button
                className="lounge-icon"
                aria-label="Close floor host briefing"
                onClick={() => setPanel(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="host-stat-grid">
              <div className="host-stat-card">
                <span className="host-stat-label">Chip leader</span>
                <strong>
                  {hostBriefing.chipLeader ? hostBriefing.chipLeader.name : 'No leader yet'}
                </strong>
                <small>
                  {hostBriefing.chipLeader
                    ? `${chips(hostBriefing.chipLeader.stack)} chips`
                    : 'Waiting for players'}
                </small>
              </div>
              <div className="host-stat-card">
                <span className="host-stat-label">Last pot won</span>
                <strong>
                  {hostBriefing.lastPot
                    ? `${chips(hostBriefing.lastPot.pot)} chips`
                    : 'No hands yet'}
                </strong>
                <small>
                  {hostBriefing.lastPot
                    ? `${hostBriefing.lastPot.winnerNames.join(' & ')}${
                        hostBriefing.lastPot.handName ? ` · ${hostBriefing.lastPot.handName}` : ''
                      }`
                    : 'Deal to start the ledger'}
                </small>
              </div>
              {hostBriefing.biggestPot && (
                <div className="host-stat-card">
                  <span className="host-stat-label">Biggest pot</span>
                  <strong>{chips(hostBriefing.biggestPot.pot)} chips</strong>
                  <small>
                    {hostBriefing.biggestPot.winnerNames.join(' & ')}
                    {hostBriefing.biggestPot.handName
                      ? ` · ${hostBriefing.biggestPot.handName}`
                      : ''}
                  </small>
                </div>
              )}
              {hostBriefing.streak && (
                <div className="host-stat-card">
                  <span className="host-stat-label">Hot streak</span>
                  <strong>{hostBriefing.streak.name}</strong>
                  <small>{hostBriefing.streak.count} pots in a row</small>
                </div>
              )}
            </div>
            <div className="host-feed">
              {hostBriefing.announcements.map((item) => (
                <div className="host-feed-row" key={item.id}>
                  <span className="host-feed-tag" style={{ color: item.accent }}>
                    {item.tag}
                  </span>
                  <div className="host-feed-copy">
                    <b>{item.headline}</b>
                    <span>{item.detail}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="host-panel-actions">
              <button className="lounge-button primary" onClick={summonServer}>
                <BellRinging size={17} />
                Call server to seat
              </button>
            </div>
          </section>
        )}
        {panel === 'players' && (
          <section className="lounge-panel players-panel" aria-label="Players at the table">
            <div className="panel-heading">
              <h2>At the table</h2>
              <button
                className="lounge-icon"
                aria-label="Close player list"
                onClick={() => setPanel(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p className="field-hint">Profiles, seats, and table reactions.</p>
            {table.players.map((player) => (
              <div className="lounge-player-entry" key={player.userId}>
                <div className="player-row">
                  <span
                    className="player-color"
                    style={{
                      background: parseAvatar(
                        activeRoom?.players.find((p) => p.userId === player.userId)?.avatar3d,
                      ).c,
                    }}
                  />
                  <span>
                    <Link to={`/players/${player.userId}`}>
                      {player.displayName}
                      {player.userId === auth.userId ? ' · You' : ''}
                    </Link>
                    <small>
                      Seat {player.seat + 1} ·{' '}
                      {player.sittingOut
                        ? 'Sitting out'
                        : !player.connected
                          ? 'Reconnecting'
                          : player.allIn
                            ? 'All-in'
                            : player.folded
                              ? 'Folded'
                              : player.isToAct
                                ? 'Their turn'
                                : 'At the table'}
                    </small>
                  </span>
                  <strong>{player.stack.toLocaleString()}</strong>
                </div>
                <div className="player-detail-row">
                  <span>
                    {[
                      player.isButton && 'Dealer',
                      player.isSB && 'Small blind',
                      player.isBB && 'Big blind',
                      player.speaking && 'Speaking',
                      player.voiceMuted && 'Muted',
                      player.pendingBuy > 0 && `${player.pendingBuy} pending`,
                      hand.readyCheck?.ready.includes(player.userId) && 'Ready',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {player.userId !== auth.userId && (
                    <>
                      <button
                        className="lounge-button"
                        disabled={!me || !connected}
                        onClick={(event) => {
                          const rect = event.currentTarget.getBoundingClientRect();
                          setTargetMenu({
                            seat: player.seat,
                            name: player.displayName,
                            x: rect.right + 8,
                            y: rect.top,
                          });
                        }}
                      >
                        React
                      </button>
                      {table.canManagePlayers && (
                        <button
                          className="lounge-button"
                          disabled={!connected}
                          aria-label={
                            kickArmed === player.userId
                              ? `Confirm stand up ${player.displayName}`
                              : `Stand up ${player.displayName}`
                          }
                          onClick={() => {
                            if (kickArmed === player.userId) {
                              table.standUp(player.userId);
                              setKickArmed(null);
                            } else setKickArmed(player.userId);
                          }}
                        >
                          {kickArmed === player.userId ? 'Confirm stand up' : 'Stand up'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </section>
        )}
        {panel === 'help' && (
          <section className="lounge-panel help-panel" aria-label="3D table help">
            <div className="panel-heading">
              <h2>Make yourself at home</h2>
              <button
                className="lounge-icon"
                aria-label="Close help"
                onClick={() => setPanel(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p>
              Drag to look around, pinch or scroll to zoom. The camera button steps through the
              views; double-tap empty space to come back to your seat.
            </p>
            <p>
              Tap things to use them: your cards to enlarge them, the board for a closer look, a
              player to wave or nudge, your own character to change the look, the TV, the bar or the
              sofa to head over.
            </p>
            <p>
              Chips, markers and name tags on the felt show bets, the dealer and blinds, and the
              gold ring is the clock for whoever is acting.
            </p>
            <p>
              Lounge takes a break without giving up your seat. Walk by tapping the floor, or with
              WASD and the arrow keys.
            </p>
            <p>
              The Table menu has sound, players, hide controls, invites, records and preferences.
              Press Escape to bring hidden controls back.
            </p>
            <Link to={`/room/${roomId}`} className="lounge-button">
              Switch to 2D table
            </Link>
          </section>
        )}
        {emoteOpen && (
          <section className="lounge-panel reactions-panel" aria-label="Table reactions">
            <div className="panel-heading">
              <div>
                <h2>Say it with a move</h2>
                <p>
                  {away
                    ? 'Standing moves. Everyone sees them.'
                    : 'Seated reactions. Explore for standing moves.'}
                </p>
              </div>
              <button
                className="lounge-icon"
                aria-label="Close reactions"
                onClick={() => setEmoteOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="reaction-grid">
              {(Object.entries(EMOTES) as [EmoteKind, NonNullable<(typeof EMOTES)[EmoteKind]>][])
                .filter(([kind]) => kind !== 'celebrate')
                .map(([kind, def]) => (
                  <button
                    key={kind}
                    aria-label={def.label}
                    disabled={!connected || !me}
                    onClick={() => sendReaction(kind)}
                  >
                    <span aria-hidden="true">{def.emoji}</span>
                    {def.label}
                  </button>
                ))}
            </div>
          </section>
        )}
      </main>

      <Dialog open={table.menuOpen} onClose={() => table.setMenuOpen(false)} title="Table controls">
        <div className="lounge-menu-actions">
          <button className="lounge-button" onClick={() => fromMenu(() => setCustomizeOpen(true))}>
            <SlidersHorizontal size={18} />
            Your character
          </button>
          <button className="lounge-button" onClick={() => fromMenu(() => setPanel('host'))}>
            <BellRinging size={18} />
            Floor host
          </button>
          <button className="lounge-button" onClick={() => fromMenu(() => setPanel('players'))}>
            <Users size={18} />
            Players
            <small>{activeRoom?.players.filter((p) => p.seat !== null).length ?? 0}</small>
          </button>
          <button className="lounge-button" onClick={() => fromMenu(() => setTVOpen(true))}>
            <Television size={18} />
            Lounge TV
          </button>
          <button
            className="lounge-button"
            aria-pressed={soundOn}
            onClick={() => {
              setSoundsEnabled(!soundOn);
              setSoundOn(!soundOn);
            }}
          >
            {soundOn ? <SpeakerHigh size={18} /> : <SpeakerSlash size={18} />}
            {soundOn ? 'Sound on' : 'Sound off'}
          </button>
          <button
            className="lounge-button"
            disabled={needsResponse}
            title={needsResponse ? 'Respond before hiding controls' : undefined}
            onClick={() => {
              table.setMenuOpen(false);
              hideControls();
            }}
          >
            <EyeSlash size={18} />
            Hide controls
          </button>
          <button className="lounge-button" onClick={() => fromMenu(() => setPanel('help'))}>
            <Question size={18} />
            How it works
          </button>
        </div>
        <AppearanceToggle />
        <div className="lounge-shared-controls">{table.utilities}</div>
        <div className="lounge-extra-controls">
          {table.fullscreenControl}
          <Link to="/lobby" className="lounge-button">
            <SignOut size={17} />
            Leave table
          </Link>
        </div>
      </Dialog>

      {targetMenu && (
        <>
          <button
            className="target-dismiss"
            aria-label="Dismiss player interaction"
            onClick={() => setTargetMenu(null)}
          />
          <section
            className="lounge-panel target-panel"
            aria-label={`Interact with ${targetMenu.name}`}
            style={{
              left: Math.max(12, Math.min(targetMenu.x, window.innerWidth - 232)),
              top: Math.max(80, Math.min(targetMenu.y, window.innerHeight - 245)),
            }}
          >
            <div className="panel-heading">
              <h2>{targetMenu.name}</h2>
              <button
                className="lounge-icon"
                aria-label="Close player interaction"
                onClick={() => setTargetMenu(null)}
              >
                <X size={16} />
              </button>
            </div>
            <button
              className="target-action"
              disabled={!connected || !me}
              onClick={() => {
                sendReaction('wave');
                setTargetMenu(null);
              }}
            >
              <HandWaving size={17} />
              Wave hello
            </button>
            <button
              className="target-action"
              disabled={!connected || !me}
              onClick={() => {
                let point =
                  targetMenu.seat >= 0
                    ? seatExit(targetMenu.seat).at(-1)!
                    : worldPositionsRef.current.get(targetMenu.seat);
                if (point && isLoungeWalkable(point)) {
                  const center = point;
                  for (let step = 0; step < 8; step++) {
                    const angle = (step * Math.PI) / 4;
                    const beside = {
                      x: center.x + Math.cos(angle) * 0.85,
                      z: center.z + Math.sin(angle) * 0.85,
                    };
                    if (isLoungeWalkable(beside)) {
                      point = beside;
                      break;
                    }
                  }
                  requestWalk(point);
                }
                setTargetMenu(null);
              }}
            >
              <PersonSimpleWalk size={17} />
              Walk over
            </button>
            {(
              [
                ['Shove', 'shove'],
                ['High-energy slap', 'slap'],
                ['Toss a chip', 'chip'],
              ] as const
            )
              .filter(() => targetMenu.seat >= 0)
              .map(([label, kind]) => (
                <button
                  className="target-action"
                  disabled={!connected || !me}
                  key={kind}
                  onClick={() => {
                    wsClient.send({ t: 'emote', kind, targetSeat: targetMenu.seat });
                    setTargetMenu(null);
                  }}
                >
                  <HandWaving size={17} />
                  {label}
                </button>
              ))}
          </section>
        </>
      )}

      <footer className="lounge-footer" ref={dockRef} aria-label="Poker widgets">
        <div className="lounge-toolbar">
          <div className="lounge-tools lounge-glass" role="toolbar" aria-label="Table tools">
            <button
              ref={cameraButton}
              className="lounge-button camera-trigger"
              aria-label={`Camera: ${CAMERA_LABELS[cameraView]} view. Switch view`}
              title="Switch camera view"
              onClick={() => selectCameraView(nextCameraView(cameraView, away))}
            >
              <Camera size={18} />
              <span>{CAMERA_LABELS[cameraView]}</span>
            </button>
            <button
              className={`lounge-button${cameraView === 'POV' ? ' is-active' : ''}`}
              aria-label={cameraView === 'POV' ? 'Exit first-person POV' : 'First-person POV'}
              aria-pressed={cameraView === 'POV'}
              title="Toggle first-person POV"
              onClick={() => selectCameraView(cameraView === 'POV' ? 'Table' : 'POV')}
            >
              <Eye size={18} />
              <span>{cameraView === 'POV' ? 'Exit POV' : 'POV'}</span>
            </button>
            <button
              className="lounge-button"
              aria-label="React"
              aria-expanded={emoteOpen}
              disabled={!me || !connected}
              onClick={() => {
                const open = !emoteOpen;
                closePanels();
                setEmoteOpen(open);
              }}
            >
              <ChatCircleDots size={18} />
              <span>React</span>
            </button>
            {(away || breakDestination) && me ? (
              <button
                className="lounge-button return-trigger"
                disabled={!connected}
                onClick={returnToSeat}
              >
                <Armchair size={18} />
                <span>
                  {mySeat === null
                    ? 'Choose seat'
                    : breakDestination
                      ? 'Stay seated'
                      : 'Back to seat'}
                </span>
              </button>
            ) : null}
            <button
              className="lounge-button"
              aria-label="Lounge"
              aria-expanded={exploreOpen}
              onClick={() => {
                const open = !exploreOpen;
                closePanels();
                setExploreOpen(open);
              }}
            >
              <PersonSimpleWalk size={18} />
              <span>Lounge</span>
            </button>
          </div>
          {hasCards && !cardsOpen && (
            <button
              className="lounge-button lounge-glass cards-trigger"
              aria-label="Show card widget"
              aria-expanded={false}
              aria-controls="lounge-card-widget"
              onClick={() => setCardsOpen(true)}
            >
              <CardsThree size={18} />
              <span>Cards</span>
              <CaretUp size={12} />
            </button>
          )}
        </div>
        {reaction && (
          <div className="reaction-feedback" role="status">
            <Check size={15} />
            {reaction}
          </div>
        )}
        <div className="play-controls">
          <fieldset className="poker-actions" disabled={!connected}>
            {activeRoom && (
              <ActionBar
                mySeat={mySeat}
                isHost={!!isHost}
                urgent={urgent}
                hideIdleStart={false}
                presentation="overlay"
              />
            )}
          </fieldset>
        </div>
        {cardsOpen && hasCards && (
          <TableCards
            onEnlarge={table.showLargeCards}
            onResult={table.showResult}
            onCollapse={() => setCardsOpen(false)}
          />
        )}
        {table.peekPanel && (
          <details
            ref={peekRef}
            className="lounge-peek"
            open={hand.peekOffers.length > 0 ? true : undefined}
          >
            <summary>
              {hand.peekOffers.length > 0 ? 'Private card offer — respond' : 'Private card peeks'}
            </summary>
            <fieldset disabled={!connected}>{table.peekPanel}</fieldset>
          </details>
        )}
        {cardsOpen && hasCards && (
          <div className="lounge-last-hand">
            <LastHandStrip roomId={roomId!} light />
          </div>
        )}
      </footer>
    </div>
  );
}
