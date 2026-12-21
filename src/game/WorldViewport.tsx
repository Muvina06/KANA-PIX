import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ANIMAL_LIMIT,
  type AnimalKind,
  BIOMES,
  type BiomeId,
  type CameraViewMode,
  createRng,
  ENEMY_LIMIT,
  FOOD_ITEMS,
  type ForageKind,
  getTerrainHeight,
  LIGHT_BLOCK_TYPES,
  type ObjectType,
  PLAYABLE_LIMIT,
  type RemotePlayerState,
  SOLID_COLLIDER_TYPES,
  TERRAIN_SIZE,
  type UserProfile,
  VILLAGE_SHOPS,
  type VillageShopId,
  WATER_LEVEL,
  WATER_SIZE,
  type WorldEnemyData,
  type WorldObjectData,
} from '../shared/gameTypes.ts';
import {
  buildAnimalRig,
  buildAvatarRig,
  buildEnemyRig,
  buildForageNodeMesh,
  buildWorldObjectMesh,
  createShopStallMesh,
  type AnimalRig,
  type AvatarRig,
  type EnemyRig,
} from './models.ts';
import { createContactShadowTexture, createTerrainDetailTexture } from './textures.ts';
import { soundEngine } from './audio.ts';

export type ActiveToolMode = 'build' | 'mine' | 'fight' | 'dig';
export type GraphicsQuality = 'balanced' | 'high' | 'ultra';

export interface MinimapSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  enemies: Array<{ x: number; z: number; kind: string; alive: boolean }>;
  remotes: Array<{ x: number; z: number; color: string; username: string }>;
  objects: Array<{ x: number; z: number; color: string }>;
}

export interface DamageNumberEvent {
  id: number;
  x: number;
  y: number;
  text: string;
  isCrit: boolean;
  color: string;
}

export interface TargetEnemyInfo {
  id: number;
  name: string;
  kind: string;
  hp: number;
  maxHp: number;
  dist: number;
}

export interface NearbyInteractInfo {
  kind: 'cooking' | 'crafting' | 'forage' | 'shop' | 'tree';
  label: string;
  keyHint: string;
  forageId?: number;
  shopId?: VillageShopId;
  treeObjectId?: number;
}

export type TutorialStepKey = 'move' | 'look' | 'mine' | 'build' | 'fight' | 'camera' | 'dig' | 'hunt';

export interface WorldViewportHandle {
  captureScreenshot: () => string | null;
  triggerAction: () => void;
  castBolt: () => void;
  triggerDash: () => void;
  triggerSlash: () => void;
  triggerJump: () => void;
  resetCamera: () => void;
  teleportSpawn: () => void;
  focusNearestEnemy: () => void;
  buildFortWall: () => void;
  gatherNearest: () => boolean;
  triggerNearestInteract: () => boolean;
  setVirtualMove: (dx: number, dz: number) => void;
  rotateCameraBy: (dyaw: number, dpitch: number) => void;
}

interface Props {
  worldId: number;
  seed: number;
  biome: BiomeId;
  timeOfDay: number;
  graphicsQuality: GraphicsQuality;
  viewMode: CameraViewMode;
  toolMode: ActiveToolMode;
  selectedBlock: ObjectType;
  selectedColor: string;
  equippedWeaponDamage: number;
  equippedWeaponRange: number;
  objects: WorldObjectData[];
  enemies: WorldEnemyData[];
  remotePlayers: RemotePlayerState[];
  user: UserProfile | null;
  onPlaceObject: (pos: { x: number; y: number; z: number; type: ObjectType; color: string }) => void;
  onMineObject: (objectId: number) => void;
  onSelectPlacedBlock: (obj: WorldObjectData) => void;
  onOpenStation: (station: 'cooking' | 'crafting') => void;
  onOpenShop: (shopId: VillageShopId) => void;
  onDigGround: (pos: { x: number; y: number; z: number }) => void;
  onGatherItem: (kind: ForageKind) => void;
  onHuntAnimal: (kind: AnimalKind) => void;
  onHitEnemy: (enemyId: number, damage: number, isCrit: boolean) => void;
  onPlayerMove: (state: { x: number; y: number; z: number; rotationY: number; action: 'idle' | 'walk' | 'attack' | 'mine' | 'build' }) => void;
  onPlayerDamaged: (damage: number) => void;
  onHoverInfo: (label: string | null) => void;
  onMinimapUpdate: (snap: MinimapSnapshot) => void;
  onDamageNumber: (evt: DamageNumberEvent) => void;
  onTargetEnemy: (info: TargetEnemyInfo | null) => void;
  onSafeZoneChange: (inSafeZone: boolean) => void;
  onNearbyInteract: (info: NearbyInteractInfo | null) => void;
  onTutorialEvent: (step: TutorialStepKey) => void;
  onContextError: (msg: string) => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  isCrit: boolean;
}

// Reusable scratch math objects (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _targetCam = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _colorDayTop = new THREE.Color();
const _colorDayHor = new THREE.Color();
const _colorNightTop = new THREE.Color('#0B132B');
const _colorNightHor = new THREE.Color('#1C2541');
const _colorSunsetTop = new THREE.Color('#2E2A5C');
const _colorSunsetHor = new THREE.Color('#F29E74');
const _skyTopOut = new THREE.Color();
const _skyHorOut = new THREE.Color();

let dmgIdSeq = 1;

export const WorldViewport = forwardRef<WorldViewportHandle, Props>(function WorldViewport(
  props,
  ref,
) {
  const mountRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  interface AnimalEntry {
    id: number;
    kind: AnimalKind;
    name: string;
    rig: AnimalRig;
    hp: number;
    maxHp: number;
    alive: boolean;
    respawnTimer: number;
    hitFlash: number;
    wanderAngle: number;
    wanderTimer: number;
    homeX: number;
    homeZ: number;
    fleeTimer: number;
    fleeX: number;
    fleeZ: number;
    walkPhase: number;
  }

  interface ForageEntry {
    id: number;
    kind: ForageKind;
    label: string;
    mesh: THREE.Group;
    baseY: number;
    alive: boolean;
    respawnTimer: number;
  }

  const worldStateRef = useRef<{
    objectsMap: Map<number, { group: THREE.Group; data: WorldObjectData }>;
    enemiesMap: Map<number, { rig: EnemyRig; data: WorldEnemyData; hitFlash: number; attackCooldown: number; patrolAngle: number; homeX: number; homeZ: number; knockX: number; knockZ: number }>;
    animalsMap: Map<number, AnimalEntry>;
    forageMap: Map<number, ForageEntry>;
    remotesMap: Map<string, { rig: AvatarRig; targetPos: THREE.Vector3; targetRot: number; action: string; walkPhase: number }>;
    objectsGroup: THREE.Group | null;
    enemiesGroup: THREE.Group | null;
    animalsGroup: THREE.Group | null;
    forageGroup: THREE.Group | null;
    remotesGroup: THREE.Group | null;
    particlesGroup: THREE.Group | null;
    particles: Particle[];
    projectiles: Projectile[];
    activeAttackerId: number | null;
    attackerHandoffCooldown: number;
    playerRig: AvatarRig | null;
    playerPos: THREE.Vector3;
    playerVelY: number;
    playerYaw: number;
    camYaw: number;
    camPitch: number;
    camDist: number;
    virtualMoveX: number;
    virtualMoveZ: number;
    grounded: boolean;
    attackAnim: number;
    slashArcMesh: THREE.Mesh | null;
    dashTimer: number;
    dashDir: THREE.Vector3;
    camShake: number;
    boltCooldown: number;
    renderer: THREE.WebGLRenderer | null;
    scene: THREE.Scene | null;
    camera: THREE.PerspectiveCamera | null;
    isSoftwareGl: boolean;
    maxAniso: number;
    spawnBurst: (pos: THREE.Vector3, colorHex: string, count?: number) => void;
    performActionAtCenterOrPointer: (usePointer: boolean, isRightClick?: boolean) => void;
    performMeleeSlash: () => void;
    fireEnergyBolt: () => void;
    triggerDashMove: () => void;
    triggerJumpMove: () => void;
    gatherForageById: (id: number) => boolean;
    projectDamage: (worldPos: THREE.Vector3, text: string, isCrit: boolean, color: string) => void;
  }>({
    objectsMap: new Map(),
    enemiesMap: new Map(),
    animalsMap: new Map(),
    forageMap: new Map(),
    remotesMap: new Map(),
    objectsGroup: null,
    enemiesGroup: null,
    animalsGroup: null,
    forageGroup: null,
    remotesGroup: null,
    particlesGroup: null,
    particles: [],
    projectiles: [],
    activeAttackerId: null,
    attackerHandoffCooldown: 0,
    playerRig: null,
    playerPos: new THREE.Vector3(0, 0, -2.5),
    playerVelY: 0,
    playerYaw: Math.PI,
    camYaw: 0,
    camPitch: 0.34,
    camDist: 10.2,
    virtualMoveX: 0,
    virtualMoveZ: 0,
    grounded: true,
    attackAnim: 0,
    slashArcMesh: null,
    dashTimer: 0,
    dashDir: new THREE.Vector3(),
    camShake: 0,
    boltCooldown: 0,
    renderer: null,
    scene: null,
    camera: null,
    isSoftwareGl: false,
    maxAniso: 1,
    spawnBurst: () => {},
    performActionAtCenterOrPointer: () => {},
    performMeleeSlash: () => {},
    fireEnergyBolt: () => {},
    triggerDashMove: () => {},
    triggerJumpMove: () => {},
    gatherForageById: () => false,
    projectDamage: () => {},
  });

  useImperativeHandle(ref, () => ({
    captureScreenshot: () => {
      const ws = worldStateRef.current;
      if (!ws.renderer || !ws.scene || !ws.camera) return null;
      ws.renderer.render(ws.scene, ws.camera);
      return ws.renderer.domElement.toDataURL('image/png');
    },
    triggerAction: () => {
      worldStateRef.current.performActionAtCenterOrPointer(false, false);
    },
    triggerSlash: () => {
      worldStateRef.current.performMeleeSlash();
    },
    castBolt: () => {
      worldStateRef.current.fireEnergyBolt();
    },
    triggerDash: () => {
      worldStateRef.current.triggerDashMove();
    },
    triggerJump: () => {
      worldStateRef.current.triggerJumpMove();
    },
    setVirtualMove: (dx: number, dz: number) => {
      worldStateRef.current.virtualMoveX = dx;
      worldStateRef.current.virtualMoveZ = dz;
      if (Math.hypot(dx, dz) > 0.1) {
        propsRef.current.onTutorialEvent('move');
      }
    },
    rotateCameraBy: (dyaw: number, dpitch: number) => {
      const ws = worldStateRef.current;
      ws.camYaw -= dyaw;
      ws.camPitch = THREE.MathUtils.clamp(ws.camPitch + dpitch, -0.35, 1.42);
      if (Math.hypot(dyaw, dpitch) > 0.004) {
        propsRef.current.onTutorialEvent('look');
      }
    },
    gatherNearest: () => {
      const ws = worldStateRef.current;
      let bestId: number | null = null;
      let bestDist = 7.5;
      for (const [fid, entry] of ws.forageMap.entries()) {
        if (!entry.alive) continue;
        const d = entry.mesh.position.distanceTo(ws.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestId = fid;
        }
      }
      if (bestId !== null) {
        return ws.gatherForageById(bestId);
      }
      return false;
    },
    triggerNearestInteract: () => {
      const ws = worldStateRef.current;
      const p = propsRef.current;
      // 1. Check nearby Cooking Station or Weapon Forge table
      for (const entry of ws.objectsMap.values()) {
        if (entry.data.type !== 'cooking_station' && entry.data.type !== 'crafting_station') continue;
        const d = Math.hypot(entry.data.x - ws.playerPos.x, entry.data.z - ws.playerPos.z);
        if (d < 5.0) {
          p.onOpenStation(entry.data.type === 'cooking_station' ? 'cooking' : 'crafting');
          return true;
        }
      }
      // 2. Check nearby Village Shop stall
      for (const shop of VILLAGE_SHOPS) {
        const d = Math.hypot(shop.x - ws.playerPos.x, shop.z - ws.playerPos.z);
        if (d < 5.5) {
          p.onOpenShop(shop.id);
          return true;
        }
      }
      // 3. Check nearby glowing herb / cooking ingredient / collectible light crystal
      let bestId: number | null = null;
      let bestDist = 4.6;
      for (const [fid, f] of ws.forageMap.entries()) {
        if (!f.alive) continue;
        const d = f.mesh.position.distanceTo(ws.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestId = fid;
        }
      }
      if (bestId !== null) {
        return ws.gatherForageById(bestId);
      }
      // 4. Check nearby Tree to chop for Oak Planks & Logs
      let bestTreeId: number | null = null;
      let bestTreeDist = 5.0;
      for (const entry of ws.objectsMap.values()) {
        if (entry.data.type !== 'tree') continue;
        const d = Math.hypot(entry.data.x - ws.playerPos.x, entry.data.z - ws.playerPos.z);
        if (d < bestTreeDist) {
          bestTreeDist = d;
          bestTreeId = entry.data.id;
        }
      }
      if (bestTreeId !== null) {
        const treeEntry = ws.objectsMap.get(bestTreeId);
        if (treeEntry) {
          ws.attackAnim = 0.9;
          soundEngine.playMine();
          ws.spawnBurst(
            new THREE.Vector3(treeEntry.data.x, treeEntry.data.y + 1.2, treeEntry.data.z),
            '#B57B45',
            14,
          );
        }
        p.onTutorialEvent('mine');
        p.onMineObject(bestTreeId);
        return true;
      }
      return false;
    },
    resetCamera: () => {
      const ws = worldStateRef.current;
      ws.camYaw = 0;
      ws.camPitch = propsRef.current.viewMode === 'isometric' ? 0.85 : 0.34;
      ws.camDist = propsRef.current.viewMode === 'isometric' ? 22 : 10.2;
    },
    teleportSpawn: () => {
      const ws = worldStateRef.current;
      const p = propsRef.current;
      const gy = getTerrainHeight(0, 1.2, p.seed, p.biome);
      ws.playerPos.set(0, gy, 1.2);
      ws.playerVelY = 0;
      ws.grounded = true;
    },
    focusNearestEnemy: () => {
      const ws = worldStateRef.current;
      const p = propsRef.current;
      let nearest: { x: number; z: number } | null = null;
      let best = Infinity;
      for (const entry of ws.enemiesMap.values()) {
        if (!entry.data.isAlive) continue;
        const d = entry.rig.root.position.distanceTo(ws.playerPos);
        if (d < best) {
          best = d;
          nearest = { x: entry.rig.root.position.x, z: entry.rig.root.position.z };
        }
      }
      if (nearest) {
        const dx = nearest.x - ws.playerPos.x;
        const dz = nearest.z - ws.playerPos.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        const tx = nearest.x - (dx / len) * 5.2;
        const tz = nearest.z - (dz / len) * 5.2;
        ws.playerPos.set(tx, getTerrainHeight(tx, tz, p.seed, p.biome), tz);
        ws.camYaw = Math.atan2(-dx, -dz);
        ws.playerYaw = Math.atan2(dx, dz);
        ws.grounded = true;
      }
    },
    buildFortWall: () => {
      const ws = worldStateRef.current;
      const p = propsRef.current;
      const cx = Math.round(ws.playerPos.x);
      const cz = Math.round(ws.playerPos.z);
      const baseY = getTerrainHeight(cx, cz, p.seed, p.biome);

      // Enclosed Safe House Blueprint: stone/brick walls, glass windows, doorway lantern, oak roof overhang, safe_beacon & campfire!
      const houseBlocks: Array<[number, number, number, ObjectType, string]> = [
        // Lower walls (with open front doorway at z=+2, x=0)
        [-2, 0, -2, 'brick_block', '#B85442'], [-1, 0, -2, 'stone_block', '#64748B'], [0, 0, -2, 'stone_block', '#64748B'], [1, 0, -2, 'stone_block', '#64748B'], [2, 0, -2, 'brick_block', '#B85442'],
        [-2, 0, -1, 'stone_block', '#64748B'], [2, 0, -1, 'stone_block', '#64748B'],
        [-2, 0, 0, 'stone_block', '#64748B'], [2, 0, 0, 'stone_block', '#64748B'],
        [-2, 0, 1, 'stone_block', '#64748B'], [2, 0, 1, 'stone_block', '#64748B'],
        [-2, 0, 2, 'brick_block', '#B85442'], [-1, 0, 2, 'stone_block', '#64748B'], [1, 0, 2, 'stone_block', '#64748B'], [2, 0, 2, 'brick_block', '#B85442'],
        // Upper walls with glowing glass windows
        [-2, 1, -2, 'brick_block', '#B85442'], [0, 1, -2, 'glass_block', '#7DD3FC'], [2, 1, -2, 'brick_block', '#B85442'],
        [-2, 1, 0, 'glass_block', '#7DD3FC'], [2, 1, 0, 'glass_block', '#7DD3FC'],
        [-2, 1, 2, 'brick_block', '#B85442'], [2, 1, 2, 'brick_block', '#B85442'],
        // Warm oak roof corners & center beam
        [-2, 2, -2, 'wood_plank', '#9A6338'], [-1, 2, -2, 'wood_plank', '#9A6338'], [0, 2, -2, 'wood_plank', '#9A6338'], [1, 2, -2, 'wood_plank', '#9A6338'], [2, 2, -2, 'wood_plank', '#9A6338'],
        [-2, 2, 0, 'wood_plank', '#B57B45'], [0, 2, 0, 'wood_plank', '#B57B45'], [2, 2, 0, 'wood_plank', '#B57B45'],
        [-2, 2, 2, 'wood_plank', '#9A6338'], [-1, 2, 2, 'wood_plank', '#9A6338'], [0, 2, 2, 'wood_plank', '#9A6338'], [1, 2, 2, 'wood_plank', '#9A6338'], [2, 2, 2, 'wood_plank', '#9A6338'],
        // Doorway Lanterns + Indoor Safe Beacon Sanctuary + Warm Campfire
        [-1, 0, 3, 'lantern', '#F59E0B'],
        [1, 0, 3, 'lantern', '#F59E0B'],
        [0, 0, -1, 'safe_beacon', '#10B981'],
        [1, 0, 0, 'campfire', '#F97316'],
      ];

      soundEngine.playPlace();
      p.onTutorialEvent('build');
      houseBlocks.forEach(([ox, oy, oz, type, color], idx) => {
        window.setTimeout(() => {
          const x = cx + ox;
          const z = cz + oz;
          const y = oy === 0 ? getTerrainHeight(x, z, p.seed, p.biome) : baseY + oy;
          ws.spawnBurst(new THREE.Vector3(x, y + 0.5, z), color, 4);
          p.onPlaceObject({ x, y, z, type, color });
        }, idx * 35);
      });
    },
  }));

  // ---------- Main Scene Init ----------
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const ws = worldStateRef.current;
    const biomeDef = BIOMES[props.biome];

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();
    ws.isSoftwareGl = isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const q = propsRef.current.graphicsQuality;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, q === 'ultra' ? 2 : q === 'high' ? 1.5 : 1),
    );
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    ws.maxAniso = maxAniso;
    ws.renderer = renderer;

    const handleLost = (e: Event) => {
      e.preventDefault();
      propsRef.current.onContextError('Graphics context paused. Restoring...');
    };
    const handleRestored = () => {
      propsRef.current.onContextError('');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(biomeDef.skyHorizon);
    scene.fog = new THREE.FogExp2(biomeDef.fogColor, 0.0040);
    ws.scene = scene;

    const camera = new THREE.PerspectiveCamera(
      62,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.15,
      780,
    );
    ws.camera = camera;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Rich Sky Gradient Dome
    const skyUniforms = {
      uTopColor: { value: new THREE.Color(biomeDef.skyTop) },
      uBottomColor: { value: new THREE.Color(biomeDef.skyHorizon) },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(480, 28, 18),
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uBottomColor;
          varying vec3 vWorldPos;
          void main() {
            float h = normalize(vWorldPos).y;
            float t = pow(max(h, 0.0), 0.5);
            gl_FragColor = vec4(mix(uBottomColor, uTopColor, t), 1.0);
          }
        `,
      }),
    );
    scene.add(skyDome);

    // Sun Disc with soft atmospheric halo
    const sunGroup = new THREE.Group();
    sunGroup.add(new THREE.Mesh(new THREE.SphereGeometry(7, 16, 16), new THREE.MeshBasicMaterial({ color: '#FFFBEB' })));
    sunGroup.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(12, 16, 16),
        new THREE.MeshBasicMaterial({ color: '#FDE68A', transparent: true, opacity: 0.25, depthWrite: false }),
      ),
    );
    scene.add(sunGroup);

    // Layered Distant Mountain Silhouette Ring for high-graphics open horizon
    const mountainRing = new THREE.Group();
    const mColor = new THREE.Color(biomeDef.groundHigh).lerp(new THREE.Color(biomeDef.skyHorizon), 0.45);
    const peakMat = new THREE.MeshStandardMaterial({ color: mColor, roughness: 0.95, metalness: 0.02, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.85, flatShading: true });
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const dist = 205 + (i % 3) * 28;
      const h = 30 + ((i * 19) % 34);
      const r = 24 + (i % 4) * 6;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), peakMat);
      peak.position.set(Math.cos(ang) * dist, h / 2 - 4, Math.sin(ang) * dist);
      peak.rotation.y = ang;
      mountainRing.add(peak);
      if (h > 42) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, h * 0.34, 5), snowMat);
        cap.position.set(Math.cos(ang) * dist, h - h * 0.17 - 4, Math.sin(ang) * dist);
        cap.rotation.y = ang;
        mountainRing.add(cap);
      }
    }
    scene.add(mountainRing);

    // Stylized Volumetric Voxel Clouds
    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.96, metalness: 0.0 });
    for (let i = 0; i < 26; i++) {
      const c = new THREE.Group();
      const angle = (i / 26) * Math.PI * 2;
      const dist = 55 + (i % 4) * 52;
      c.position.set(Math.cos(angle) * dist, 32 + (i % 3) * 10, Math.sin(angle) * dist);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(11, 2.6, 5.5), cloudMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.3, 4.6), cloudMat);
      b2.position.set(1.4, 2.0, 0.2);
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.9, 3.8), cloudMat);
      b3.position.set(-2.6, 1.5, -0.4);
      c.add(b1, b2, b3);
      cloudGroup.add(c);
    }
    scene.add(cloudGroup);

    // Drifting Ambient Sun-Motes / Fireflies (High Graphics atmospheric polish!)
    const moteCount = 240;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 6 + Math.random() * 110;
      motePositions[i * 3] = Math.cos(ang) * rad;
      motePositions[i * 3 + 1] = 1.2 + Math.random() * 14;
      motePositions[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: props.biome === 'crystal' ? '#C4B5FD' : props.biome === 'arctic' ? '#E0F2FE' : '#FEF08A',
      size: 0.28,
      transparent: true,
      opacity: 0.72,
      sizeAttenuation: true,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // 3-Point Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x6b705c, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.95);
    keyLight.position.set(35, 55, 25);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 160;
    const d = 58;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-35, 28, -42);
    scene.add(rimLight);

    // Expanded Open-Space Terrain Mesh with Biome Vertex Colors & Sandy Shorelines
    const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 112, 112);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const cBase = new THREE.Color(biomeDef.groundBase);
    const cHigh = new THREE.Color(biomeDef.groundHigh);
    const cLow = new THREE.Color(biomeDef.groundLow);
    const cMix = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = getTerrainHeight(vx, vz, props.seed, props.biome);
      posAttr.setY(i, vy);
      if (vy > 2.2) cMix.copy(cBase).lerp(cHigh, Math.min(1, (vy - 2.2) / 5.2));
      else if (vy < WATER_LEVEL + 0.9) cMix.copy(cBase).lerp(cLow, Math.min(1, (WATER_LEVEL + 0.9 - vy) / 2.2));
      else cMix.copy(cBase);
      const jitter = Math.sin(vx * 0.45) * Math.cos(vz * 0.45) * 0.035;
      colors[i * 3] = Math.min(1, Math.max(0, cMix.r + jitter));
      colors[i * 3 + 1] = Math.min(1, Math.max(0, cMix.g + jitter));
      colors[i * 3 + 2] = Math.min(1, Math.max(0, cMix.b + jitter));
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainDetailTex = createTerrainDetailTexture(maxAniso);
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: terrainDetailTex,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.name = 'terrain';
    scene.add(terrainMesh);

    // Expansive Shimmering Water Plane (inland lakes, rivers & surrounding ocean)
    const waterPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(WATER_SIZE, WATER_SIZE, 24, 24),
      new THREE.MeshPhysicalMaterial({
        color: biomeDef.waterColor,
        roughness: 0.1,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.78,
      }),
    );
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.y = WATER_LEVEL;
    scene.add(waterPlane);

    // Home Plaza Ring
    const padTex = createContactShadowTexture();
    const plazaRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.15, 36),
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.y = getTerrainHeight(0, 0, props.seed, props.biome) + 0.04;
    scene.add(plazaRing);

    // Ghost Placement Preview Box
    const ghostBox = new THREE.Group();
    const ghostFill = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.02, 1.02),
      new THREE.MeshBasicMaterial({ color: '#2563EB', transparent: true, opacity: 0.3, depthWrite: false }),
    );
    const ghostWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04)),
      new THREE.LineBasicMaterial({ color: '#FFFFFF' }),
    );
    ghostBox.add(ghostFill, ghostWire);
    ghostBox.visible = false;
    scene.add(ghostBox);

    // Groups
    const objectsGroup = new THREE.Group();
    const enemiesGroup = new THREE.Group();
    const animalsGroup = new THREE.Group();
    const forageGroup = new THREE.Group();
    const remotesGroup = new THREE.Group();
    const particlesGroup = new THREE.Group();
    const villageGroup = new THREE.Group();
    scene.add(objectsGroup, enemiesGroup, animalsGroup, forageGroup, remotesGroup, particlesGroup, villageGroup);

    // Pooled dynamic PointLights so placed lanterns/torches/sun lamps genuinely illuminate nearby blocks & ground!
    const dynamicLightPool: THREE.PointLight[] = [];
    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight('#FBBF24', 0, 14, 1.6);
      pl.castShadow = false;
      scene.add(pl);
      dynamicLightPool.push(pl);
    }

    // Build Living Village Market Plaza (4 shop stalls + working shopkeepers + 2 roaming villagers!)
    interface WorkingNpc {
      rig: AvatarRig;
      mode: 'shop' | 'roam';
      workType: 'hammer' | 'tend' | 'craft_light' | 'stack' | 'carry' | 'lamp';
      baseX: number;
      baseZ: number;
      baseYaw: number;
      phase: number;
      waypoints?: Array<[number, number]>;
      wpIdx: number;
      sparkTimer: number;
    }
    const workingNpcs: WorkingNpc[] = [];

    for (let i = 0; i < VILLAGE_SHOPS.length; i++) {
      const shop = VILLAGE_SHOPS[i];
      const sy = getTerrainHeight(shop.x, shop.z, props.seed, props.biome);
      const stall = createShopStallMesh(shop);
      stall.position.set(shop.x, sy, shop.z);
      stall.rotation.y = shop.facingYaw;
      stall.traverse((c) => {
        c.userData.shopId = shop.id;
      });
      villageGroup.add(stall);

      const npcRig = buildAvatarRig(
        {
          avatarColor: shop.accentHex,
          avatarShirt: shop.shirt,
          avatarPants: shop.pants,
          avatarHair: shop.hair,
          avatarSkin: shop.skin,
          avatarAccessory: shop.accessory,
          username: `${shop.keeperName} · ${shop.role}`,
        },
        true,
      );
      const behindX = shop.x - Math.sin(shop.facingYaw) * 0.4;
      const behindZ = shop.z - Math.cos(shop.facingYaw) * 0.4;
      npcRig.root.position.set(behindX, sy + 0.14, behindZ);
      npcRig.root.rotation.y = shop.facingYaw;
      npcRig.root.traverse((c) => {
        c.userData.shopId = shop.id;
      });
      villageGroup.add(npcRig.root);

      workingNpcs.push({
        rig: npcRig,
        mode: 'shop',
        workType: shop.workType,
        baseX: behindX,
        baseZ: behindZ,
        baseYaw: shop.facingYaw,
        phase: i * 1.4,
        wpIdx: 0,
        sparkTimer: 0.4 + i * 0.3,
      });
    }

    // 2 Roaming Working Villagers tending lanterns and carrying supplies around the plaza
    const roamDefs: Array<{
      name: string;
      shirt: string;
      pants: string;
      hair: string;
      skin: string;
      accent: string;
      accessory: 'none' | 'visor' | 'helmet';
      workType: 'carry' | 'lamp';
      waypoints: Array<[number, number]>;
    }> = [
      {
        name: 'Kavi · Lamp Keeper',
        shirt: '#F59E0B',
        pants: '#334155',
        hair: '#1E293B',
        skin: '#D29B6B',
        accent: '#FDE047',
        accessory: 'visor',
        workType: 'lamp',
        waypoints: [
          [-6.5, 4.5],
          [0, 6.2],
          [6.5, 4.5],
          [6.5, -1.5],
          [-6.5, -1.5],
        ],
      },
      {
        name: 'Dev · Carrier',
        shirt: '#0EA5E9',
        pants: '#1E293B',
        hair: '#27272A',
        skin: '#C68642',
        accent: '#38BDF8',
        accessory: 'none',
        workType: 'carry',
        waypoints: [
          [-7.5, -5.2],
          [0, -1.2],
          [7.5, -5.2],
          [7.5, 3.2],
          [-7.5, 3.2],
        ],
      },
    ];
    for (let i = 0; i < roamDefs.length; i++) {
      const r = roamDefs[i];
      const [sx, sz] = r.waypoints[0];
      const sy = getTerrainHeight(sx, sz, props.seed, props.biome);
      const rig = buildAvatarRig(
        {
          avatarColor: r.accent,
          avatarShirt: r.shirt,
          avatarPants: r.pants,
          avatarHair: r.hair,
          avatarSkin: r.skin,
          avatarAccessory: r.accessory,
          username: r.name,
        },
        true,
      );
      rig.root.position.set(sx, sy, sz);
      villageGroup.add(rig.root);
      workingNpcs.push({
        rig,
        mode: 'roam',
        workType: r.workType,
        baseX: sx,
        baseZ: sz,
        baseYaw: 0,
        phase: i * 2.1,
        waypoints: r.waypoints,
        wpIdx: 1,
        sparkTimer: 1.0,
      });
    }
    ws.objectsGroup = objectsGroup;
    ws.enemiesGroup = enemiesGroup;
    ws.animalsGroup = animalsGroup;
    ws.forageGroup = forageGroup;
    ws.remotesGroup = remotesGroup;
    ws.particlesGroup = particlesGroup;
    ws.objectsMap.clear();
    ws.enemiesMap.clear();
    ws.animalsMap.clear();
    ws.forageMap.clear();
    ws.remotesMap.clear();
    ws.particles = [];
    ws.projectiles = [];
    ws.activeAttackerId = null;
    ws.attackerHandoffCooldown = 0;

    // Local Player Avatar (spawns safely outside the front doorway of the starter Safe House!)
    const u = propsRef.current.user;
    const playerRig = buildAvatarRig({
      avatarColor: u?.avatarColor ?? '#2563EB',
      avatarShirt: u?.avatarShirt ?? '#1D4ED8',
      avatarPants: u?.avatarPants ?? '#1E293B',
      avatarHair: u?.avatarHair ?? '#3B2A1E',
      avatarSkin: u?.avatarSkin ?? '#F1C27D',
      avatarAccessory: u?.avatarAccessory ?? 'visor',
    });
    const startY = getTerrainHeight(0, 1.2, props.seed, props.biome);
    ws.playerPos.set(0, startY, 1.2);
    ws.playerVelY = 0;
    ws.grounded = true;
    ws.playerRig = playerRig;
    scene.add(playerRig.root);

    // Glowing Sword Slash Arc Ribbon
    const slashArcMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 2.25, 20, 1, -0.95, 1.9),
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    );
    slashArcMesh.rotation.x = -Math.PI / 2;
    slashArcMesh.position.y = 1.25;
    playerRig.root.add(slashArcMesh);
    ws.slashArcMesh = slashArcMesh;

    // Contact shadow beneath local player
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({ map: padTex, transparent: true, depthWrite: false, opacity: 0.65 }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    scene.add(shadowDisc);

    // Particle burst helper
    const particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    ws.spawnBurst = (origin: THREE.Vector3, colorHex: string, count = 12) => {
      const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.5 });
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(particleGeo, mat);
        mesh.position.copy(origin);
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.4 + Math.random() * 4.2;
        const vel = new THREE.Vector3(Math.cos(angle) * speed, 3.2 + Math.random() * 3.8, Math.sin(angle) * speed);
        particlesGroup.add(mesh);
        ws.particles.push({ mesh, vel, life: 0, maxLife: 0.45 + Math.random() * 0.25 });
      }
    };

    // Screen-projected floating damage numbers helper
    ws.projectDamage = (worldPos: THREE.Vector3, text: string, isCrit: boolean, color: string) => {
      _proj.copy(worldPos);
      _proj.project(camera);
      if (_proj.z > 1) return;
      const sx = ((_proj.x + 1) / 2) * container.clientWidth;
      const sy = ((-_proj.y + 1) / 2) * container.clientHeight;
      propsRef.current.onDamageNumber({
        id: dmgIdSeq++,
        x: sx + (Math.random() - 0.5) * 18,
        y: sy - 12,
        text,
        isCrit,
        color,
      });
    };

    // Populate initial objects & enemies
    for (const obj of propsRef.current.objects) {
      const g = buildWorldObjectMesh(obj.type, obj.color, obj.scale, maxAniso, isSoftwareGl);
      g.position.set(obj.x, obj.y, obj.z);
      g.rotation.y = obj.rotationY;
      g.userData.objectId = obj.id;
      g.traverse((c) => {
        c.userData.objectId = obj.id;
      });
      objectsGroup.add(g);
      ws.objectsMap.set(obj.id, { group: g, data: obj });
    }

    for (const enemy of propsRef.current.enemies) {
      const rig = buildEnemyRig(enemy.kind, enemy.color, enemy.name);
      rig.root.position.set(enemy.x, enemy.y, enemy.z);
      rig.root.visible = enemy.isAlive;
      rig.root.traverse((c) => {
        c.userData.enemyId = enemy.id;
      });
      enemiesGroup.add(rig.root);
      ws.enemiesMap.set(enemy.id, {
        rig,
        data: enemy,
        hitFlash: 0,
        attackCooldown: 1.8 + Math.random() * 1.2,
        patrolAngle: Math.random() * Math.PI * 2,
        homeX: enemy.x,
        homeZ: enemy.z,
        knockX: 0,
        knockZ: 0,
      });
    }

    // Ensure enemies start nicely spaced away from the starter Safe House (0, -4) and from each other
    const enemyEntries = Array.from(ws.enemiesMap.values());
    enemyEntries.forEach((en, idx) => {
      const distSafe = Math.hypot(en.homeX, en.homeZ + 4);
      if (distSafe < 22) {
        const ang = (idx / Math.max(1, enemyEntries.length)) * Math.PI * 2;
        en.homeX = Math.cos(ang) * 28;
        en.homeZ = -4 + Math.sin(ang) * 28;
        en.rig.root.position.set(en.homeX, getTerrainHeight(en.homeX, en.homeZ, props.seed, props.biome), en.homeZ);
      }
      for (let j = 0; j < idx; j++) {
        const other = enemyEntries[j];
        const dx = en.homeX - other.homeX;
        const dz = en.homeZ - other.homeZ;
        const d = Math.hypot(dx, dz);
        if (d < 12) {
          const pushAng = d > 0.01 ? Math.atan2(dz, dx) : (idx * 1.3);
          en.homeX = other.homeX + Math.cos(pushAng) * 14;
          en.homeZ = other.homeZ + Math.sin(pushAng) * 14;
          en.rig.root.position.set(en.homeX, getTerrainHeight(en.homeX, en.homeZ, props.seed, props.biome), en.homeZ);
        }
      }
    });

    // Spawn 15 glowing healing herbs & cooking ingredient forage patches across the open world
    const forageRng = createRng(props.seed + 5577);
    const foragePool: ForageKind[] = ['healing_herb', 'healing_herb', 'wild_garlic', 'berry', 'mushroom', 'honey_drop'];
    const starterSpots: Array<[number, number, ForageKind]> = [
      [-4.8, 2.5, 'healing_herb'],
      [4.8, 2.2, 'wild_garlic'],
      [-3.5, 6.2, 'berry'],
      [3.8, 5.8, 'mushroom'],
      [0.5, 8.2, 'honey_drop'],
    ];
    let fid = 1;
    for (const [fx, fz, fkind] of starterSpots) {
      const fy = getTerrainHeight(fx, fz, props.seed, props.biome);
      const mesh = buildForageNodeMesh(fkind);
      mesh.position.set(fx, fy, fz);
      mesh.traverse((c) => {
        c.userData.forageId = fid;
      });
      forageGroup.add(mesh);
      ws.forageMap.set(fid, {
        id: fid,
        kind: fkind,
        label: FOOD_ITEMS[fkind]?.label ?? fkind,
        mesh,
        baseY: fy,
        alive: true,
        respawnTimer: 0,
      });
      fid += 1;
    }
    for (let i = 0; i < 18; i++) {
      const fkind = foragePool[i % foragePool.length];
      let fx = 0;
      let fz = 0;
      let fy = 0;
      for (let attempt = 0; attempt < 10; attempt++) {
        const ang = (i / 18) * Math.PI * 2 + forageRng() * 0.45;
        const dist = 16 + forageRng() * 88;
        const cx = Math.round(Math.cos(ang) * dist * 10) / 10;
        const cz = Math.round(Math.sin(ang) * dist * 10) / 10;
        const cy = getTerrainHeight(cx, cz, props.seed, props.biome);
        fx = cx;
        fz = cz;
        fy = cy;
        if (cy >= WATER_LEVEL + 0.15) break;
      }
      if (fy < WATER_LEVEL + 0.1) continue;
      const mesh = buildForageNodeMesh(fkind);
      mesh.position.set(fx, fy, fz);
      mesh.traverse((c) => {
        c.userData.forageId = fid;
      });
      forageGroup.add(mesh);
      ws.forageMap.set(fid, {
        id: fid,
        kind: fkind,
        label: FOOD_ITEMS[fkind]?.label ?? fkind,
        mesh,
        baseY: fy,
        alive: true,
        respawnTimer: 0,
      });
      fid += 1;
    }

    // Spawn 6 collectible glowing Light Crystals along the village plaza paths
    const lightSpots: Array<[number, number]> = [
      [-6.8, 1.5],
      [6.8, 1.5],
      [-7.2, 7.2],
      [7.2, 7.2],
      [-14.5, 0],
      [14.5, 0],
    ];
    for (const [lx, lz] of lightSpots) {
      const ly = getTerrainHeight(lx, lz, props.seed, props.biome);
      const mesh = buildForageNodeMesh('glow_crystal');
      mesh.position.set(lx, ly, lz);
      mesh.traverse((c) => {
        c.userData.forageId = fid;
      });
      forageGroup.add(mesh);
      ws.forageMap.set(fid, {
        id: fid,
        kind: 'glow_crystal',
        label: 'Light Crystal',
        mesh,
        baseY: ly,
        alive: true,
        respawnTimer: 0,
      });
      fid += 1;
    }

    // Spawn 12 roaming wild animals for hunting & food across the wider land
    const animalRng = createRng(props.seed + 8888);
    const animalConfigs: Array<{ kind: AnimalKind; name: string; hp: number }> = [
      { kind: 'deer', name: 'Forest Deer', hp: 35 },
      { kind: 'boar', name: 'Wild Boar', hp: 48 },
      { kind: 'sheep', name: 'Hill Sheep', hp: 28 },
      { kind: 'chicken', name: 'Meadow Hen', hp: 18 },
    ];
    for (let i = 0; i < 12; i++) {
      const cfg = animalConfigs[i % animalConfigs.length];
      let ax = 0;
      let az = 0;
      let ay = 0;
      for (let attempt = 0; attempt < 12; attempt++) {
        const angle = (i / 12) * Math.PI * 2 + animalRng() * 0.5;
        const dist = 16 + animalRng() * 76;
        const cx = Math.round(Math.cos(angle) * dist * 10) / 10;
        const cz = Math.round(Math.sin(angle) * dist * 10) / 10;
        const cy = getTerrainHeight(cx, cz, props.seed, props.biome);
        ax = cx;
        az = cz;
        ay = cy;
        if (cy >= WATER_LEVEL + 0.15) break;
      }
      const rig = buildAnimalRig(cfg.kind);
      rig.root.position.set(ax, ay, az);
      rig.root.traverse((c) => {
        c.userData.animalId = i + 1;
      });
      animalsGroup.add(rig.root);
      ws.animalsMap.set(i + 1, {
        id: i + 1,
        kind: cfg.kind,
        name: cfg.name,
        rig,
        hp: cfg.hp,
        maxHp: cfg.hp,
        alive: true,
        respawnTimer: 0,
        hitFlash: 0,
        wanderAngle: animalRng() * Math.PI * 2,
        wanderTimer: 2 + animalRng() * 3,
        homeX: ax,
        homeZ: az,
        fleeTimer: 0,
        fleeX: 0,
        fleeZ: 0,
        walkPhase: 0,
      });
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);

    // Helper to check whether a coordinate is inside a player-built Safe House / Sanctuary zone
    const isInsideSafeZone = (x: number, z: number) => {
      for (const entry of ws.objectsMap.values()) {
        const d = entry.data;
        if (d.type === 'safe_beacon') {
          if (Math.hypot(x - d.x, z - d.z) < 7.0) return true;
        } else if (d.type === 'campfire') {
          if (Math.hypot(x - d.x, z - d.z) < 4.2) return true;
        }
      }
      return false;
    };

    // Solid circle-vs-AABB collision helper so walls/houses physically stop enemies & players!
    let lastShieldSpark = 0;
    const resolveSolidCollision = (x: number, z: number, radius: number, footY: number, isEnemy: boolean) => {
      let nx = x;
      let nz = z;
      for (const entry of ws.objectsMap.values()) {
        const d = entry.data;
        if (isEnemy && (d.type === 'safe_beacon' || d.type === 'campfire')) {
          const safeR = d.type === 'safe_beacon' ? 7.05 : 4.25;
          const dx = nx - d.x;
          const dz = nz - d.z;
          const dist = Math.hypot(dx, dz);
          if (dist < safeR) {
            const len = Math.max(0.01, dist);
            nx = d.x + (dx / len) * safeR;
            nz = d.z + (dz / len) * safeR;
            const nowT = performance.now();
            if (nowT - lastShieldSpark > 450) {
              lastShieldSpark = nowT;
              ws.spawnBurst(new THREE.Vector3(nx, footY + 1.1, nz), '#34D399', 5);
            }
          }
          continue;
        }
        if (!SOLID_COLLIDER_TYPES.has(d.type)) continue;
        const half = 0.52 * d.scale;
        const topY = d.y + 0.92 * d.scale;
        if (footY >= topY - 0.12) continue; // standing on top of block
        if (footY + 1.6 < d.y) continue; // beneath block
        const minX = d.x - half;
        const maxX = d.x + half;
        const minZ = d.z - half;
        const maxZ = d.z + half;
        const closestX = Math.max(minX, Math.min(nx, maxX));
        const closestZ = Math.max(minZ, Math.min(nz, maxZ));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            nx += (dx / dist) * push;
            nz += (dz / dist) * push;
          } else {
            const penLeft = Math.abs(nx - minX);
            const penRight = Math.abs(maxX - nx);
            const penTop = Math.abs(nz - minZ);
            const penBot = Math.abs(maxZ - nz);
            const m = Math.min(penLeft, penRight, penTop, penBot);
            if (m === penLeft) nx = minX - radius;
            else if (m === penRight) nx = maxX + radius;
            else if (m === penTop) nz = minZ - radius;
            else nz = maxZ + radius;
          }
        }
      }
      return { x: nx, z: nz };
    };

    const getSupportHeight = (x: number, z: number, radius: number, currentY: number, baseGround: number) => {
      let best = baseGround;
      for (const entry of ws.objectsMap.values()) {
        const d = entry.data;
        if (!SOLID_COLLIDER_TYPES.has(d.type)) continue;
        const half = 0.52 * d.scale + radius * 0.35;
        if (Math.abs(x - d.x) <= half && Math.abs(z - d.z) <= half) {
          const topY = d.y + 1.0 * d.scale;
          if (currentY >= topY - 0.35 && topY > best) {
            best = topY;
          }
        }
      }
      return best;
    };

    // ---------- Combat Actions ----------
    const applyHitToEnemy = (enemyId: number, baseDmg: number) => {
      const entry = ws.enemiesMap.get(enemyId);
      if (!entry || !entry.data.isAlive) return;
      const isCrit = Math.random() < 0.28;
      const dmg = Math.round(baseDmg * (isCrit ? 1.75 : 1));
      entry.hitFlash = 0.26;
      ws.camShake = isCrit ? 0.28 : 0.14;

      // Knockback impulse away from player
      const dx = entry.rig.root.position.x - ws.playerPos.x;
      const dz = entry.rig.root.position.z - ws.playerPos.z;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      entry.knockX = (dx / len) * (isCrit ? 9 : 5.5);
      entry.knockZ = (dz / len) * (isCrit ? 9 : 5.5);

      soundEngine.playHitEnemy();
      ws.spawnBurst(
        entry.rig.root.position.clone().add(_v1.set(0, 1.2, 0)),
        isCrit ? '#FACC15' : '#EF4444',
        isCrit ? 16 : 10,
      );
      ws.projectDamage(
        entry.rig.root.position.clone().add(_v1.set(0, 2.3, 0)),
        isCrit ? `CRIT -${dmg}` : `-${dmg}`,
        isCrit,
        isCrit ? '#FACC15' : '#FFFFFF',
      );
      propsRef.current.onTutorialEvent('fight');
      propsRef.current.onHitEnemy(enemyId, dmg, isCrit);
    };

    const applyHitToAnimal = (animalId: number, baseDmg: number) => {
      const a = ws.animalsMap.get(animalId);
      if (!a || !a.alive) return;
      a.hp -= baseDmg;
      a.hitFlash = 0.24;
      a.fleeTimer = 3.5;
      const dx = a.rig.root.position.x - ws.playerPos.x;
      const dz = a.rig.root.position.z - ws.playerPos.z;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      a.fleeX = dx / len;
      a.fleeZ = dz / len;

      soundEngine.playHitEnemy();
      ws.spawnBurst(a.rig.root.position.clone().add(_v1.set(0, 0.7, 0)), '#F97316', 8);
      const pct = Math.max(0.01, a.hp / a.maxHp);
      a.rig.hpBarFill.scale.x = pct;
      a.rig.hpBarFill.position.x = -0.44 * (1 - pct);

      if (a.hp <= 0) {
        a.alive = false;
        a.respawnTimer = 24;
        a.rig.root.visible = false;
        ws.spawnBurst(a.rig.root.position.clone().add(_v1.set(0, 0.8, 0)), '#FACC15', 14);
        ws.projectDamage(a.rig.root.position.clone().add(_v1.set(0, 1.8, 0)), '+FOOD!', true, '#4ADE80');
        soundEngine.playEnemyDefeated();
        propsRef.current.onTutorialEvent('hunt');
        propsRef.current.onHuntAnimal(a.kind);
      } else {
        ws.projectDamage(a.rig.root.position.clone().add(_v1.set(0, 1.6, 0)), `-${baseDmg}`, false, '#FDE047');
      }
    };

    const performMeleeSlash = () => {
      soundEngine.unlock();
      ws.attackAnim = 1.0;
      soundEngine.playSlash();
      const p = propsRef.current;
      const weaponDmg = Math.max(20, p.equippedWeaponDamage || 20);
      const baseDmg = weaponDmg + ((p.user?.level ?? 1) - 1) * 4;
      const strikeRange = Math.max(3.8, p.equippedWeaponRange || 4.1);
      let hitAny = false;
      for (const [eid, entry] of ws.enemiesMap.entries()) {
        if (!entry.data.isAlive) continue;
        if (entry.rig.root.position.distanceTo(ws.playerPos) <= strikeRange) {
          applyHitToEnemy(eid, baseDmg);
          hitAny = true;
        }
      }
      for (const [aid, a] of ws.animalsMap.entries()) {
        if (!a.alive) continue;
        if (a.rig.root.position.distanceTo(ws.playerPos) <= strikeRange) {
          applyHitToAnimal(aid, baseDmg);
          hitAny = true;
        }
      }
      if (!hitAny) {
        ws.projectDamage(ws.playerPos.clone().add(_v1.set(0, 2.2, 0)), 'Move closer to hit', false, '#CBD5E1');
        p.onTutorialEvent('fight');
      }
    };
    ws.performMeleeSlash = performMeleeSlash;

    const fireEnergyBolt = () => {
      soundEngine.unlock();
      if (ws.boltCooldown > 0) return;
      ws.boltCooldown = 0.45;
      ws.attackAnim = 0.7;
      soundEngine.playSlash();

      const boltGeo = new THREE.OctahedronGeometry(0.26, 1);
      const boltMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });
      const mesh = new THREE.Mesh(boltGeo, boltMat);
      mesh.position.set(ws.playerPos.x, ws.playerPos.y + 1.4, ws.playerPos.z);

      const dir = new THREE.Vector3(-Math.sin(ws.camYaw), -Math.sin(ws.camPitch) * 0.25, -Math.cos(ws.camYaw)).normalize();
      let bestDist = 26;
      let aimTarget: THREE.Vector3 | null = null;
      for (const entry of ws.enemiesMap.values()) {
        if (!entry.data.isAlive) continue;
        const d = entry.rig.root.position.distanceTo(ws.playerPos);
        if (d < bestDist) {
          const toE = _v1.copy(entry.rig.root.position).sub(ws.playerPos).normalize();
          if (toE.dot(dir) > 0.55) {
            bestDist = d;
            aimTarget = entry.rig.root.position.clone().add(new THREE.Vector3(0, 1.15, 0));
          }
        }
      }
      if (!aimTarget) {
        for (const a of ws.animalsMap.values()) {
          if (!a.alive) continue;
          const d = a.rig.root.position.distanceTo(ws.playerPos);
          if (d < bestDist) {
            const toA = _v1.copy(a.rig.root.position).sub(ws.playerPos).normalize();
            if (toA.dot(dir) > 0.65) {
              bestDist = d;
              aimTarget = a.rig.root.position.clone().add(new THREE.Vector3(0, 0.8, 0));
            }
          }
        }
      }
      if (aimTarget) {
        dir.copy(aimTarget).sub(mesh.position).normalize();
      }
      ws.playerYaw = Math.atan2(dir.x, dir.z);

      particlesGroup.add(mesh);
      ws.projectiles.push({
        mesh,
        vel: dir.multiplyScalar(28),
        life: 0,
        damage: 24 + ((propsRef.current.user?.level ?? 1) - 1) * 4,
        isCrit: false,
      });
      propsRef.current.onTutorialEvent('fight');
    };
    ws.fireEnergyBolt = fireEnergyBolt;

    const triggerDashMove = () => {
      soundEngine.unlock();
      if (ws.dashTimer > 0) return;
      ws.dashTimer = 0.24;
      ws.dashDir.set(-Math.sin(ws.camYaw), 0, -Math.cos(ws.camYaw)).normalize();
      soundEngine.playJump();
      ws.spawnBurst(ws.playerPos.clone().add(_v1.set(0, 0.5, 0)), '#38BDF8', 8);
    };
    ws.triggerDashMove = triggerDashMove;

    const triggerJumpMove = () => {
      soundEngine.unlock();
      if (ws.grounded) {
        ws.playerVelY = 8.6;
        ws.grounded = false;
        soundEngine.playJump();
      }
    };
    ws.triggerJumpMove = triggerJumpMove;

    // ---------- Input & 360° Raycasting ----------
    const keys: Record<string, boolean> = {};
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(0, 0);
    let activeDragPointerId: number | null = null;
    let pointerDownPos = { x: 0, y: 0 };
    let lastPointer = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const getPlacementTarget = (ndc: THREE.Vector2) => {
      raycaster.setFromCamera(ndc, camera);
      const targets: THREE.Object3D[] = [terrainMesh, ...objectsGroup.children];
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length === 0) return null;
      const hit = hits[0];
      const objId = hit.object.userData.objectId as number | undefined;
      if (objId !== undefined && hit.face) {
        const entry = ws.objectsMap.get(objId);
        if (entry) {
          const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
          return {
            hitObjectId: objId,
            hitPoint: hit.point,
            placeX: Math.round((hit.point.x + normal.x * 0.45) * 2) / 2,
            placeY: Math.max(
              getTerrainHeight(hit.point.x + normal.x * 0.45, hit.point.z + normal.z * 0.45, propsRef.current.seed, propsRef.current.biome),
              Math.floor(hit.point.y + normal.y * 0.45 + 0.05),
            ),
            placeZ: Math.round((hit.point.z + normal.z * 0.45) * 2) / 2,
          };
        }
      }
      const gx = Math.round(hit.point.x);
      const gz = Math.round(hit.point.z);
      return {
        hitObjectId: undefined,
        hitPoint: hit.point,
        placeX: gx,
        placeY: getTerrainHeight(gx, gz, propsRef.current.seed, propsRef.current.biome),
        placeZ: gz,
      };
    };

    const findEnemyUnderRay = (ndc: THREE.Vector2): number | null => {
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(enemiesGroup.children, true);
      for (const h of hits) {
        const eid = h.object.userData.enemyId as number | undefined;
        if (eid !== undefined && ws.enemiesMap.get(eid)?.data.isAlive) return eid;
      }
      return null;
    };

    const findAnimalUnderRay = (ndc: THREE.Vector2): number | null => {
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(animalsGroup.children, true);
      for (const h of hits) {
        const aid = h.object.userData.animalId as number | undefined;
        if (aid !== undefined && ws.animalsMap.get(aid)?.alive) return aid;
      }
      return null;
    };

    const findForageUnderRay = (ndc: THREE.Vector2): number | null => {
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(forageGroup.children, true);
      for (const h of hits) {
        const fid = h.object.userData.forageId as number | undefined;
        if (fid !== undefined && ws.forageMap.get(fid)?.alive) return fid;
      }
      return null;
    };

    const gatherForageById = (forageId: number): boolean => {
      const f = ws.forageMap.get(forageId);
      if (!f || !f.alive) return false;
      f.alive = false;
      f.respawnTimer = 20;
      f.mesh.visible = false;
      ws.attackAnim = 0.65;
      soundEngine.playMine();
      ws.spawnBurst(f.mesh.position.clone().add(_v1.set(0, 0.45, 0)), FOOD_ITEMS[f.kind]?.color ?? '#22C55E', 12);
      ws.projectDamage(f.mesh.position.clone().add(_v1.set(0, 1.35, 0)), `+${f.label}`, true, '#4ADE80');
      propsRef.current.onGatherItem(f.kind);
      return true;
    };
    ws.gatherForageById = gatherForageById;

    const performAction = (usePointer: boolean, isRightClick = false) => {
      soundEngine.unlock();
      const p = propsRef.current;
      const ndc = usePointer && document.pointerLockElement !== renderer.domElement ? pointerNdc : _ndc.set(0, 0);

      // Right-click in Fight mode casts Energy Bolt!
      if (isRightClick && p.toolMode === 'fight') {
        fireEnergyBolt();
        return;
      }

      // Clicking directly on Cooking Station or Weapon Forge table ONLY opens when standing close!
      const preTarget = getPlacementTarget(ndc);
      if (!isRightClick && preTarget?.hitObjectId !== undefined) {
        const hitEntry = ws.objectsMap.get(preTarget.hitObjectId);
        if (hitEntry?.data.type === 'cooking_station' || hitEntry?.data.type === 'crafting_station') {
          const dist = Math.hypot(hitEntry.data.x - ws.playerPos.x, hitEntry.data.z - ws.playerPos.z);
          if (dist < 5.0) {
            p.onOpenStation(hitEntry.data.type === 'cooking_station' ? 'cooking' : 'crafting');
          } else {
            ws.projectDamage(
              _v1.set(hitEntry.data.x, hitEntry.data.y + 2.1, hitEntry.data.z),
              hitEntry.data.type === 'cooking_station' ? 'Walk to Cooking Table' : 'Walk to Forge Table',
              false,
              hitEntry.data.type === 'cooking_station' ? '#FB923C' : '#38BDF8',
            );
          }
          return;
        }
      }

      // Clicking directly on a Village Shop Stall or Shopkeeper opens their shop when standing close!
      if (!isRightClick) {
        raycaster.setFromCamera(ndc, camera);
        const shopHits = raycaster.intersectObjects(villageGroup.children, true);
        const shopHit = shopHits.find((h) => h.object.userData.shopId);
        if (shopHit) {
          const sid = shopHit.object.userData.shopId as VillageShopId;
          const shop = VILLAGE_SHOPS.find((s) => s.id === sid);
          if (shop) {
            const dist = Math.hypot(shop.x - ws.playerPos.x, shop.z - ws.playerPos.z);
            if (dist < 5.5) {
              p.onOpenShop(sid);
            } else {
              ws.projectDamage(
                _v1.set(shop.x, getTerrainHeight(shop.x, shop.z, p.seed, p.biome) + 2.4, shop.z),
                `Walk to ${shop.keeperName}'s Shop`,
                false,
                shop.accentHex,
              );
            }
            return;
          }
        }
      }

      // Clicking directly on a glowing herb / cooking ingredient gathers it immediately when close!
      const clickedForageId = findForageUnderRay(ndc);
      if (clickedForageId !== null && !isRightClick) {
        const f = ws.forageMap.get(clickedForageId);
        if (f && f.mesh.position.distanceTo(ws.playerPos) < 7.5) {
          gatherForageById(clickedForageId);
          return;
        }
        if (f) {
          ws.projectDamage(f.mesh.position.clone().add(_v1.set(0, 1.3, 0)), 'Move closer to gather', false, '#86EFAC');
          return;
        }
      }

      // Clicking directly on an enemy ONLY hits when player walks close enough to interact!
      const clickedEnemyId = findEnemyUnderRay(ndc);
      if (clickedEnemyId !== null && !isRightClick) {
        const entry = ws.enemiesMap.get(clickedEnemyId);
        if (entry) {
          const dist = entry.rig.root.position.distanceTo(ws.playerPos);
          const strikeRange = Math.max(3.8, p.equippedWeaponRange || 4.1);
          const dmg = Math.max(20, p.equippedWeaponDamage || 20) + ((p.user?.level ?? 1) - 1) * 4;
          if (dist <= strikeRange + 0.6) {
            ws.attackAnim = 1.0;
            applyHitToEnemy(clickedEnemyId, dmg);
            return;
          } else {
            ws.projectDamage(entry.rig.root.position.clone().add(_v1.set(0, 2.2, 0)), 'Move closer to fight!', false, '#FDE047');
            return;
          }
        }
      }

      // Clicking directly on a wild animal hunts it when close!
      const clickedAnimalId = findAnimalUnderRay(ndc);
      if (clickedAnimalId !== null && !isRightClick) {
        const a = ws.animalsMap.get(clickedAnimalId);
        if (a) {
          const dist = a.rig.root.position.distanceTo(ws.playerPos);
          const strikeRange = Math.max(3.8, p.equippedWeaponRange || 4.1);
          const dmg = Math.max(20, p.equippedWeaponDamage || 20) + ((p.user?.level ?? 1) - 1) * 4;
          if (dist <= strikeRange + 0.8) {
            ws.attackAnim = 1.0;
            applyHitToAnimal(clickedAnimalId, dmg);
            return;
          } else {
            ws.projectDamage(a.rig.root.position.clone().add(_v1.set(0, 1.8, 0)), 'Move closer to hunt!', false, '#FDE047');
            return;
          }
        }
      }

      if (p.toolMode === 'fight' && !isRightClick) {
        performMeleeSlash();
        return;
      }

      const target = preTarget;
      if (!target) return;

      if (p.toolMode === 'dig' && !isRightClick) {
        ws.attackAnim = 0.85;
        soundEngine.playMine();
        ws.spawnBurst(_v1.set(target.hitPoint.x, target.hitPoint.y + 0.25, target.hitPoint.z), '#8B5E3C', 14);
        p.onTutorialEvent('dig');
        p.onDigGround({
          x: target.hitPoint.x,
          y: getTerrainHeight(target.hitPoint.x, target.hitPoint.z, p.seed, p.biome),
          z: target.hitPoint.z,
        });
        return;
      }

      const wantBuild = isRightClick || p.toolMode === 'build';
      if (wantBuild) {
        ws.attackAnim = 0.6;
        soundEngine.playPlace();
        ws.spawnBurst(_v1.set(target.placeX, target.placeY + 0.5, target.placeZ), p.selectedColor, 8);
        p.onTutorialEvent('build');
        p.onPlaceObject({
          x: target.placeX,
          y: target.placeY,
          z: target.placeZ,
          type: p.selectedBlock,
          color: p.selectedColor,
        });
      } else if (target.hitObjectId !== undefined) {
        const entry = ws.objectsMap.get(target.hitObjectId);
        if (entry) {
          if (entry.data.type === 'tree') {
            const d = Math.hypot(entry.data.x - ws.playerPos.x, entry.data.z - ws.playerPos.z);
            if (d <= 6.2) {
              ws.attackAnim = 0.9;
              soundEngine.playMine();
              ws.spawnBurst(_v1.set(entry.data.x, entry.data.y + 1.2, entry.data.z), '#B57B45', 14);
              p.onTutorialEvent('mine');
              p.onMineObject(entry.data.id);
              return;
            } else {
              ws.projectDamage(
                _v1.set(entry.data.x, entry.data.y + 2.4, entry.data.z),
                'Move closer to chop tree!',
                false,
                '#FDE047',
              );
              return;
            }
          }
          // Minecraft-style: clicking a built block opens Return to Inventory / Delete choice!
          p.onSelectPlacedBlock(entry.data);
        }
      }
    };
    ws.performActionAtCenterOrPointer = performAction;

    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      keys[e.code] = true;
      if (e.code === 'KeyE') {
        // Priority: interact with nearby Cooking Table, Weapon Forge Table, Village Shop, or herb/light crystal!
        let handled = false;
        for (const entry of ws.objectsMap.values()) {
          if (entry.data.type !== 'cooking_station' && entry.data.type !== 'crafting_station') continue;
          const d = Math.hypot(entry.data.x - ws.playerPos.x, entry.data.z - ws.playerPos.z);
          if (d < 5.0) {
            propsRef.current.onOpenStation(entry.data.type === 'cooking_station' ? 'cooking' : 'crafting');
            handled = true;
            break;
          }
        }
        if (!handled) {
          for (const shop of VILLAGE_SHOPS) {
            const d = Math.hypot(shop.x - ws.playerPos.x, shop.z - ws.playerPos.z);
            if (d < 5.5) {
              propsRef.current.onOpenShop(shop.id);
              handled = true;
              break;
            }
          }
        }
        if (!handled) {
          for (const [fid, f] of ws.forageMap.entries()) {
            if (!f.alive) continue;
            if (f.mesh.position.distanceTo(ws.playerPos) < 4.6) {
              ws.gatherForageById(fid);
              handled = true;
              break;
            }
          }
        }
        if (!handled) {
          for (const entry of ws.objectsMap.values()) {
            if (entry.data.type !== 'tree') continue;
            const d = Math.hypot(entry.data.x - ws.playerPos.x, entry.data.z - ws.playerPos.z);
            if (d < 5.0) {
              ws.attackAnim = 0.9;
              soundEngine.playMine();
              ws.spawnBurst(_v1.set(entry.data.x, entry.data.y + 1.2, entry.data.z), '#B57B45', 14);
              propsRef.current.onTutorialEvent('mine');
              propsRef.current.onMineObject(entry.data.id);
              handled = true;
              break;
            }
          }
        }
        if (!handled) performAction(false, false);
      }
      else if (e.code === 'KeyF') performMeleeSlash();
      else if (e.code === 'KeyQ') fireEnergyBolt();
      else if (e.code === 'ShiftLeft' && !e.repeat && (keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD'])) {
        triggerDashMove();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (activeDragPointerId !== null) return;
      soundEngine.unlock();
      activeDragPointerId = e.pointerId;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastPointer = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (document.pointerLockElement === renderer.domElement) {
        ws.camYaw -= e.movementX * 0.0028;
        ws.camPitch = THREE.MathUtils.clamp(ws.camPitch + e.movementY * 0.0025, -0.35, 1.42);
        propsRef.current.onTutorialEvent('look');
        return;
      }

      if (activeDragPointerId === e.pointerId) {
        const dx = e.clientX - lastPointer.x;
        const dy = e.clientY - lastPointer.y;
        if (Math.hypot(dx, dy) > 2) {
          propsRef.current.onTutorialEvent('look');
        }
        ws.camYaw -= dx * 0.0055;
        ws.camPitch = THREE.MathUtils.clamp(ws.camPitch + dy * 0.0048, -0.35, 1.42);
        lastPointer = { x: e.clientX, y: e.clientY };
      }

      const now = performance.now();
      if (now - lastHoverTime > 45) {
        lastHoverTime = now;
        const t = getPlacementTarget(pointerNdc);
        if (t && propsRef.current.toolMode === 'build') {
          ghostBox.visible = true;
          ghostBox.position.set(t.placeX, t.placeY + 0.5, t.placeZ);
          (ghostFill.material as THREE.MeshBasicMaterial).color.set(propsRef.current.selectedColor);
        } else if (t && propsRef.current.toolMode === 'dig') {
          ghostBox.visible = true;
          ghostBox.position.set(Math.round(t.hitPoint.x * 2) / 2, t.hitPoint.y + 0.08, Math.round(t.hitPoint.z * 2) / 2);
          (ghostFill.material as THREE.MeshBasicMaterial).color.set('#F59E0B');
        } else {
          ghostBox.visible = false;
        }
        const fid = findForageUnderRay(pointerNdc);
        const eid = findEnemyUnderRay(pointerNdc);
        const aid = findAnimalUnderRay(pointerNdc);
        if (fid !== null) {
          const fg = ws.forageMap.get(fid);
          propsRef.current.onHoverInfo(fg ? `${fg.label} — Click to gather into Herbs & Pantry` : null);
        } else if (eid !== null) {
          const en = ws.enemiesMap.get(eid);
          propsRef.current.onHoverInfo(en ? `${en.data.name} (${en.data.hp}/${en.data.maxHp} HP) — Click to attack` : null);
        } else if (aid !== null) {
          const an = ws.animalsMap.get(aid);
          propsRef.current.onHoverInfo(an ? `${an.name} — Click to hunt for meat` : null);
        } else if (propsRef.current.toolMode === 'dig' && t) {
          propsRef.current.onHoverInfo('Click terrain to dig ores & blocks');
        } else if (t?.hitObjectId !== undefined) {
          const obj = ws.objectsMap.get(t.hitObjectId);
          propsRef.current.onHoverInfo(
            obj
              ? propsRef.current.toolMode === 'mine'
                ? `${obj.data.type.replace('_', ' ')} — Click to Return to Bag or Delete`
                : obj.data.type.replace('_', ' ')
              : null,
          );
        } else {
          propsRef.current.onHoverInfo(null);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeDragPointerId !== e.pointerId) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      activeDragPointerId = null;
      if (dist < 6) performAction(true, e.button === 2);
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (activeDragPointerId === e.pointerId) {
        activeDragPointerId = null;
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      ws.camDist = THREE.MathUtils.clamp(ws.camDist + e.deltaY * 0.015, 3.2, 36);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // ---------- Continuous Game Loop ----------
    let frameId = 0;
    let disposed = false;
    let lastNetEmit = 0;
    let lastMinimapEmit = 0;
    let lastTargetEmit = 0;
    let walkPhase = 0;
    let movedNotified = false;
    const timer = new THREE.Timer();
    timer.connect(document);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();
      const p = propsRef.current;
      const bDef = BIOMES[p.biome];

      // Graphics quality dynamic exposure & fog tuning (lighter fog so expanded land & ocean stay clear!)
      const gq = p.graphicsQuality;
      renderer.toneMappingExposure = gq === 'ultra' ? 1.18 : gq === 'high' ? 1.1 : 1.02;
      (scene.fog as THREE.FogExp2).density = gq === 'ultra' ? 0.0032 : gq === 'high' ? 0.0040 : 0.0052;
      motes.visible = gq !== 'balanced';

      // Day/Night dynamic lighting
      const tDay = p.timeOfDay;
      const sunAngle = tDay * Math.PI * 2 - Math.PI / 2;
      const sunY = Math.sin(sunAngle);
      const sunX = Math.cos(sunAngle);
      sunGroup.position.set(sunX * 290, sunY * 220, -135);
      keyLight.position.set(sunX * 55, Math.max(12, sunY * 65), 25);

      const dayFactor = THREE.MathUtils.clamp((sunY + 0.15) / 0.6, 0, 1);
      const sunsetFactor = Math.max(0, 1 - Math.abs(sunY) * 3.8);

      _colorDayTop.set(bDef.skyTop);
      _colorDayHor.set(bDef.skyHorizon);
      _skyTopOut.copy(_colorNightTop).lerp(_colorDayTop, dayFactor).lerp(_colorSunsetTop, sunsetFactor * 0.65);
      _skyHorOut.copy(_colorNightHor).lerp(_colorDayHor, dayFactor).lerp(_colorSunsetHor, sunsetFactor * 0.75);
      skyUniforms.uTopColor.value.copy(_skyTopOut);
      skyUniforms.uBottomColor.value.copy(_skyHorOut);
      (scene.background as THREE.Color).copy(_skyHorOut);
      (scene.fog as THREE.FogExp2).color.copy(_skyHorOut);
      keyLight.intensity = 0.45 + dayFactor * 1.55;
      keyLight.color.setHex(sunsetFactor > 0.35 ? 0xffd2a6 : dayFactor > 0.2 ? 0xfff6e0 : 0x93c5fd);
      hemiLight.intensity = 0.35 + dayFactor * 0.7;

      // Animate clouds, motes & water shimmer
      cloudGroup.rotation.y += dt * 0.008;
      motes.rotation.y += dt * 0.02;
      motes.position.y = Math.sin(elapsed * 0.7) * 0.4;
      waterPlane.position.y = WATER_LEVEL + Math.sin(elapsed * 1.4) * 0.06;

      if (ws.boltCooldown > 0) ws.boltCooldown = Math.max(0, ws.boltCooldown - dt);
      if (ws.camShake > 0) ws.camShake = Math.max(0, ws.camShake - dt * 1.8);

      // Movement (Keyboard + Left Swipe Joystick!)
      const keyZ = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
      const keyX = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      const moveZ = keyZ !== 0 ? keyZ : ws.virtualMoveZ;
      const moveX = keyX !== 0 ? keyX : ws.virtualMoveX;
      const speed = (keys['ShiftLeft'] || keys['ShiftRight'] ? 13.5 : 8.6) * (p.viewMode === 'drone' ? 1.5 : 1);

      _forward.set(-Math.sin(ws.camYaw), 0, -Math.cos(ws.camYaw));
      _right.set(Math.cos(ws.camYaw), 0, -Math.sin(ws.camYaw));

      let isMoving = false;
      if (p.viewMode === 'drone') {
        _v2.set(0, 0, 0);
        if (moveZ) _v2.addScaledVector(_forward, moveZ);
        if (moveX) _v2.addScaledVector(_right, moveX);
        if (_v2.lengthSq() > 0) {
          _v2.normalize().multiplyScalar(speed * dt);
          if (!movedNotified) {
            movedNotified = true;
            p.onTutorialEvent('move');
          }
        }
        if (keys['Space']) _v2.y += speed * dt;
        if (keys['KeyC']) _v2.y -= speed * dt;
        camera.position.add(_v2);
      } else {
        _v2.set(0, 0, 0);
        if (Math.abs(moveZ) > 0.02) _v2.addScaledVector(_forward, moveZ);
        if (Math.abs(moveX) > 0.02) _v2.addScaledVector(_right, moveX);
        if (_v2.lengthSq() > 0.001) {
          isMoving = true;
          if (!movedNotified) {
            movedNotified = true;
            p.onTutorialEvent('move');
          }
          const mag = Math.min(1, _v2.length());
          _v2.normalize();
          const nextX = THREE.MathUtils.clamp(ws.playerPos.x + _v2.x * speed * mag * dt, -PLAYABLE_LIMIT, PLAYABLE_LIMIT);
          const nextZ = THREE.MathUtils.clamp(ws.playerPos.z + _v2.z * speed * mag * dt, -PLAYABLE_LIMIT, PLAYABLE_LIMIT);
          const resolved = resolveSolidCollision(nextX, nextZ, 0.42, ws.playerPos.y, false);
          ws.playerPos.x = resolved.x;
          ws.playerPos.z = resolved.z;
          const targetYaw = Math.atan2(_v2.x, _v2.z);
          let diff = targetYaw - ws.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ws.playerYaw += diff * Math.min(1, dt * 12);
        }

        // Dash impulse (also respects solid walls)
        if (ws.dashTimer > 0) {
          ws.dashTimer = Math.max(0, ws.dashTimer - dt);
          const nx = THREE.MathUtils.clamp(ws.playerPos.x + ws.dashDir.x * 24 * dt, -PLAYABLE_LIMIT, PLAYABLE_LIMIT);
          const nz = THREE.MathUtils.clamp(ws.playerPos.z + ws.dashDir.z * 24 * dt, -PLAYABLE_LIMIT, PLAYABLE_LIMIT);
          const resDash = resolveSolidCollision(nx, nz, 0.42, ws.playerPos.y, false);
          ws.playerPos.x = resDash.x;
          ws.playerPos.z = resDash.z;
        }

        const baseGround = getTerrainHeight(ws.playerPos.x, ws.playerPos.z, p.seed, p.biome);
        const solidGroundY = getSupportHeight(ws.playerPos.x, ws.playerPos.z, 0.4, ws.playerPos.y, baseGround);
        // Gentle swim buoyancy in lakes, rivers & surrounding ocean
        const groundY = Math.max(solidGroundY, WATER_LEVEL - 0.55);
        if (keys['Space'] && ws.grounded) {
          ws.playerVelY = 8.6;
          ws.grounded = false;
          soundEngine.playJump();
        }
        ws.playerVelY -= 22 * dt;
        ws.playerPos.y += ws.playerVelY * dt;
        if (ws.playerPos.y <= groundY) {
          ws.playerPos.y = groundY;
          ws.playerVelY = 0;
          ws.grounded = true;
        }
        shadowDisc.position.set(ws.playerPos.x, groundY + 0.04, ws.playerPos.z);
      }

      // Animate Player Rig & Slash Arc
      playerRig.root.position.copy(ws.playerPos);
      playerRig.root.rotation.y = p.viewMode === 'first_person' ? ws.camYaw + Math.PI : ws.playerYaw;
      playerRig.root.visible = p.viewMode !== 'first_person';

      if (isMoving) {
        walkPhase += dt * 11;
        playerRig.leftLeg.rotation.x = Math.sin(walkPhase) * 0.58;
        playerRig.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.58;
        playerRig.leftArm.rotation.x = -Math.sin(walkPhase) * 0.48;
      } else {
        playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(playerRig.leftLeg.rotation.x, 0, 10, dt);
        playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(playerRig.rightLeg.rotation.x, 0, 10, dt);
        playerRig.leftArm.rotation.x = THREE.MathUtils.damp(playerRig.leftArm.rotation.x, 0, 10, dt);
      }

      if (ws.attackAnim > 0) {
        ws.attackAnim = Math.max(0, ws.attackAnim - dt * 4.0);
        const swing = Math.sin(ws.attackAnim * Math.PI) * 1.5;
        playerRig.rightArm.rotation.x = -swing;
        playerRig.toolSwing.rotation.x = swing * 0.55;
        slashArcMesh.rotation.z = (1 - ws.attackAnim) * Math.PI * 1.2 - 0.6;
        (slashArcMesh.material as THREE.MeshBasicMaterial).opacity = ws.attackAnim * 0.78;
      } else {
        playerRig.rightArm.rotation.x = THREE.MathUtils.damp(playerRig.rightArm.rotation.x, isMoving ? Math.sin(walkPhase) * 0.45 : 0, 10, dt);
        playerRig.toolSwing.rotation.x = 0;
        (slashArcMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // Camera Modes + Micro Shake
      const shakeX = ws.camShake > 0 ? (Math.random() - 0.5) * ws.camShake : 0;
      const shakeY = ws.camShake > 0 ? (Math.random() - 0.5) * ws.camShake : 0;

      if (p.viewMode === 'third_person') {
        const horiz = Math.cos(ws.camPitch) * ws.camDist;
        const rawCamY = ws.playerPos.y + 1.85 + Math.sin(ws.camPitch) * ws.camDist;
        const camGround = getTerrainHeight(
          ws.playerPos.x + Math.sin(ws.camYaw) * horiz,
          ws.playerPos.z + Math.cos(ws.camYaw) * horiz,
          p.seed,
          p.biome,
        );
        _targetCam.set(
          ws.playerPos.x + Math.sin(ws.camYaw) * horiz,
          Math.max(camGround + 0.45, rawCamY),
          ws.playerPos.z + Math.cos(ws.camYaw) * horiz,
        );
        camera.position.lerp(_targetCam, 1 - Math.exp(-10 * dt));
        camera.position.x += shakeX;
        camera.position.y += shakeY;
        const lookUpLift = ws.camPitch < 0 ? -ws.camPitch * 4.5 : 0;
        _lookAt.set(ws.playerPos.x, ws.playerPos.y + 1.45 + lookUpLift, ws.playerPos.z);
        camera.lookAt(_lookAt);
      } else if (p.viewMode === 'first_person') {
        camera.position.set(ws.playerPos.x + shakeX, ws.playerPos.y + 1.78 + shakeY, ws.playerPos.z);
        _lookAt.set(
          ws.playerPos.x - Math.sin(ws.camYaw) * Math.cos(ws.camPitch) * 10,
          ws.playerPos.y + 1.78 - Math.sin(ws.camPitch) * 10,
          ws.playerPos.z - Math.cos(ws.camYaw) * Math.cos(ws.camPitch) * 10,
        );
        camera.lookAt(_lookAt);
      } else if (p.viewMode === 'isometric') {
        const dist = Math.max(15, ws.camDist + 8);
        _targetCam.set(
          ws.playerPos.x + Math.sin(ws.camYaw + Math.PI / 4) * dist,
          ws.playerPos.y + dist * 0.85,
          ws.playerPos.z + Math.cos(ws.camYaw + Math.PI / 4) * dist,
        );
        camera.position.lerp(_targetCam, 1 - Math.exp(-8 * dt));
        _lookAt.set(ws.playerPos.x, ws.playerPos.y + 0.8, ws.playerPos.z);
        camera.lookAt(_lookAt);
      } else {
        _lookAt.set(
          camera.position.x - Math.sin(ws.camYaw) * Math.cos(ws.camPitch) * 10,
          camera.position.y - Math.sin(ws.camPitch) * 10,
          camera.position.z - Math.cos(ws.camYaw) * Math.cos(ws.camPitch) * 10,
        );
        camera.lookAt(_lookAt);
      }

      // Projectiles (Crystal Energy Bolts)
      for (let i = ws.projectiles.length - 1; i >= 0; i--) {
        const proj = ws.projectiles[i];
        proj.life += dt;
        proj.mesh.position.addScaledVector(proj.vel, dt);
        proj.mesh.rotation.x += dt * 10;
        proj.mesh.rotation.y += dt * 12;

        let hit = false;
        for (const [eid, entry] of ws.enemiesMap.entries()) {
          if (!entry.data.isAlive) continue;
          const eCenter = _v1.set(entry.rig.root.position.x, entry.rig.root.position.y + 1.15, entry.rig.root.position.z);
          if (proj.mesh.position.distanceTo(eCenter) < 1.55) {
            applyHitToEnemy(eid, proj.damage);
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const [aid, a] of ws.animalsMap.entries()) {
            if (!a.alive) continue;
            const aCenter = _v1.set(a.rig.root.position.x, a.rig.root.position.y + 0.8, a.rig.root.position.z);
            if (proj.mesh.position.distanceTo(aCenter) < 1.35) {
              applyHitToAnimal(aid, proj.damage);
              hit = true;
              break;
            }
          }
        }
        if (hit || proj.life > 1.8) {
          if (!hit) ws.spawnBurst(proj.mesh.position, '#38BDF8', 4);
          particlesGroup.remove(proj.mesh);
          ws.projectiles.splice(i, 1);
        }
      }

      // Enemies AI: Well-Spaced + Single-Attacker Turn System (never gang up or rush together!)
      let closestEnemy: TargetEnemyInfo | null = null;
      let closestEnemyDist = 22;
      const playerSafe = isInsideSafeZone(ws.playerPos.x, ws.playerPos.z);

      if (ws.attackerHandoffCooldown > 0) ws.attackerHandoffCooldown -= dt;

      // Clear active attacker token if player enters Safe House, enemy died, or wandered away (> 10.5m)
      if (ws.activeAttackerId !== null) {
        const active = ws.enemiesMap.get(ws.activeAttackerId);
        if (!active || !active.data.isAlive || playerSafe) {
          ws.activeAttackerId = null;
          ws.attackerHandoffCooldown = 1.25;
        } else {
          const ad = Math.hypot(ws.playerPos.x - active.rig.root.position.x, ws.playerPos.z - active.rig.root.position.z);
          if (ad > 10.5) {
            ws.activeAttackerId = null;
            ws.attackerHandoffCooldown = 0.8;
          }
        }
      }

      // Elect ONLY ONE closest enemy ONLY when player walks close (<= 7.5m)!
      if (ws.activeAttackerId === null && ws.attackerHandoffCooldown <= 0 && !playerSafe && p.viewMode !== 'drone') {
        let bestId: number | null = null;
        let bestD = 7.5;
        for (const entry of ws.enemiesMap.values()) {
          if (!entry.data.isAlive) continue;
          const d = Math.hypot(ws.playerPos.x - entry.rig.root.position.x, ws.playerPos.z - entry.rig.root.position.z);
          if (d < bestD) {
            bestD = d;
            bestId = entry.data.id;
          }
        }
        if (bestId !== null) ws.activeAttackerId = bestId;
      }

      const aliveEnemyList = Array.from(ws.enemiesMap.values()).filter((e) => e.data.isAlive);

      for (const entry of aliveEnemyList) {
        const pos = entry.rig.root.position;
        const enemyRadius = entry.data.kind === 'golem' ? 0.82 : 0.65;

        // Apply knockback decay
        if (Math.hypot(entry.knockX, entry.knockZ) > 0.05) {
          pos.x += entry.knockX * dt;
          pos.z += entry.knockZ * dt;
          entry.knockX *= Math.pow(0.08, dt);
          entry.knockZ *= Math.pow(0.08, dt);
        }

        const distToPlayer = Math.hypot(ws.playerPos.x - pos.x, ws.playerPos.z - pos.z);
        if (distToPlayer < closestEnemyDist) {
          closestEnemyDist = distToPlayer;
          closestEnemy = {
            id: entry.data.id,
            name: entry.data.name,
            kind: entry.data.kind,
            hp: entry.data.hp,
            maxHp: entry.data.maxHp,
            dist: Math.round(distToPlayer),
          };
        }

        const isActiveAttacker = entry.data.id === ws.activeAttackerId && !playerSafe && p.viewMode !== 'drone';

        if (isActiveAttacker && distToPlayer > 2.05) {
          // Only this single nearby enemy approaches patiently
          const dirX = (ws.playerPos.x - pos.x) / Math.max(0.01, distToPlayer);
          const dirZ = (ws.playerPos.z - pos.z) / Math.max(0.01, distToPlayer);
          const eSpeed = entry.data.kind === 'slime' ? 2.2 : entry.data.kind === 'drake' ? 2.8 : 1.85;
          pos.x += dirX * eSpeed * dt;
          pos.z += dirZ * eSpeed * dt;
          entry.rig.root.rotation.y = Math.atan2(dirX, dirZ);
        } else if (!playerSafe && distToPlayer < 9.5 && p.viewMode !== 'drone') {
          // Other nearby enemies keep their distance (~7.5m+) and wait their turn
          const dirX = (ws.playerPos.x - pos.x) / Math.max(0.01, distToPlayer);
          const dirZ = (ws.playerPos.z - pos.z) / Math.max(0.01, distToPlayer);
          if (distToPlayer < 7.8) {
            pos.x -= dirX * 1.9 * dt;
            pos.z -= dirZ * 1.9 * dt;
          } else {
            pos.x += -dirZ * 0.65 * dt;
            pos.z += dirX * 0.65 * dt;
          }
          entry.rig.root.rotation.y = Math.atan2(dirX, dirZ);
        } else {
          // Peaceful patrol around spread-out home post
          entry.patrolAngle += dt * 0.35;
          pos.x = THREE.MathUtils.lerp(pos.x, entry.homeX + Math.cos(entry.patrolAngle) * 3.8, dt * 0.65);
          pos.z = THREE.MathUtils.lerp(pos.z, entry.homeZ + Math.sin(entry.patrolAngle) * 3.8, dt * 0.65);
        }

        // Keep enemies strictly spread apart from one another (never clump!)
        for (const other of aliveEnemyList) {
          if (other.data.id === entry.data.id) continue;
          const sx = pos.x - other.rig.root.position.x;
          const sz = pos.z - other.rig.root.position.z;
          const sd = Math.hypot(sx, sz);
          if (sd > 0.001 && sd < 7.5) {
            const push = ((7.5 - sd) / 7.5) * 3.2 * dt;
            pos.x += (sx / sd) * push;
            pos.z += (sz / sd) * push;
          }
        }

        const gy = getTerrainHeight(pos.x, pos.z, p.seed, p.biome);
        const blocked = resolveSolidCollision(pos.x, pos.z, enemyRadius, gy, true);
        pos.x = THREE.MathUtils.clamp(blocked.x, -ENEMY_LIMIT, ENEMY_LIMIT);
        pos.z = THREE.MathUtils.clamp(blocked.z, -ENEMY_LIMIT, ENEMY_LIMIT);

        const hop = entry.data.kind === 'slime' ? Math.abs(Math.sin(elapsed * 4.0 + entry.data.id)) * 0.52 :
                    entry.data.kind === 'drake' || entry.data.kind === 'sentinel' ? 0.55 + Math.sin(elapsed * 2.3 + entry.data.id) * 0.32 : 0;
        pos.y = Math.max(getTerrainHeight(pos.x, pos.z, p.seed, p.biome), WATER_LEVEL - 0.5) + hop;

        if (entry.rig.leftLeg && entry.rig.rightLeg) {
          const swing = Math.sin(elapsed * 5.8 + entry.data.id) * 0.42;
          entry.rig.leftLeg.rotation.x = swing;
          entry.rig.rightLeg.rotation.x = -swing;
          if (entry.rig.leftArm && entry.rig.rightArm) {
            entry.rig.leftArm.rotation.x = -swing * 0.9;
            entry.rig.rightArm.rotation.x = swing * 0.9;
          }
        }
        if (entry.rig.ring) entry.rig.ring.rotation.z += dt * 1.8;
        if (entry.rig.wingL && entry.rig.wingR) {
          const flap = Math.sin(elapsed * 7.2 + entry.data.id) * 0.38;
          entry.rig.wingL.rotation.z = 0.12 + flap;
          entry.rig.wingR.rotation.z = -0.12 - flap;
        }

        if (entry.attackCooldown > 0) entry.attackCooldown -= dt;
        const postDist = Math.hypot(ws.playerPos.x - pos.x, ws.playerPos.z - pos.z);
        if (isActiveAttacker && !playerSafe && postDist < 2.35 && entry.attackCooldown <= 0 && p.user) {
          entry.attackCooldown = 2.4;
          ws.camShake = 0.25;
          soundEngine.playHurt();
          ws.projectDamage(ws.playerPos.clone().add(_v1.set(0, 2.5, 0)), `-${entry.data.damage}`, false, '#FB7185');
          p.onPlayerDamaged(entry.data.damage);
          // Hand off turn briefly after attacking so combat stays fair & spaced out
          ws.activeAttackerId = null;
          ws.attackerHandoffCooldown = 1.4;
        }

        if (entry.hitFlash > 0) {
          entry.hitFlash = Math.max(0, entry.hitFlash - dt);
          entry.rig.hitFlashMaterials.forEach((m, i) => {
            if (entry.hitFlash > 0.08) m.color.setHex(0xffffff);
            else m.color.copy(entry.rig.baseColors[i]);
          });
        }
        entry.rig.hpBarFill.lookAt(camera.position);
      }

      // Gentle breathing animation & respawn for glowing Forage Herbs / Cooking Ingredients
      for (const fg of ws.forageMap.values()) {
        if (!fg.alive) {
          fg.respawnTimer -= dt;
          if (fg.respawnTimer <= 0) {
            fg.alive = true;
            fg.mesh.visible = true;
          }
          continue;
        }
        fg.mesh.rotation.y += dt * 0.45;
        fg.mesh.position.y = fg.baseY + Math.sin(elapsed * 2.2 + fg.id) * 0.05;
      }

      // Wild Animals Wander / Flee / Respawn AI
      for (const a of ws.animalsMap.values()) {
        if (!a.alive) {
          a.respawnTimer -= dt;
          if (a.respawnTimer <= 0) {
            a.alive = true;
            a.hp = a.maxHp;
            a.rig.hpBarFill.scale.x = 1;
            a.rig.hpBarFill.position.x = 0;
            a.rig.root.position.set(a.homeX, getTerrainHeight(a.homeX, a.homeZ, p.seed, p.biome), a.homeZ);
            a.rig.root.visible = true;
          }
          continue;
        }
        const pos = a.rig.root.position;
        if (a.fleeTimer > 0) {
          a.fleeTimer -= dt;
          const speed = a.kind === 'deer' ? 5.6 : 4.2;
          pos.x += a.fleeX * speed * dt;
          pos.z += a.fleeZ * speed * dt;
          a.rig.root.rotation.y = Math.atan2(a.fleeX, a.fleeZ);
          a.walkPhase += dt * 13;
        } else {
          a.wanderTimer -= dt;
          if (a.wanderTimer <= 0) {
            a.wanderTimer = 2.5 + Math.random() * 3.5;
            a.wanderAngle = Math.random() * Math.PI * 2;
          }
          const toHome = Math.hypot(a.homeX - pos.x, a.homeZ - pos.z);
          if (toHome > 16) a.wanderAngle = Math.atan2(a.homeZ - pos.z, a.homeX - pos.x);
          const wx = Math.cos(a.wanderAngle) * 1.45 * dt;
          const wz = Math.sin(a.wanderAngle) * 1.45 * dt;
          pos.x += wx;
          pos.z += wz;
          a.rig.root.rotation.y = Math.atan2(wx, wz);
          a.walkPhase += dt * 5.5;
        }
        const resolvedA = resolveSolidCollision(pos.x, pos.z, 0.5, getTerrainHeight(pos.x, pos.z, p.seed, p.biome), false);
        pos.x = THREE.MathUtils.clamp(resolvedA.x, -ANIMAL_LIMIT, ANIMAL_LIMIT);
        pos.z = THREE.MathUtils.clamp(resolvedA.z, -ANIMAL_LIMIT, ANIMAL_LIMIT);
        pos.y = Math.max(getTerrainHeight(pos.x, pos.z, p.seed, p.biome), WATER_LEVEL - 0.35);

        a.rig.legs.forEach((leg, idx) => {
          leg.rotation.x = Math.sin(a.walkPhase + idx * Math.PI) * 0.35;
        });

        if (a.hitFlash > 0) {
          a.hitFlash = Math.max(0, a.hitFlash - dt);
          a.rig.hitFlashMaterials.forEach((m, i) => {
            if (a.hitFlash > 0.08) m.color.setHex(0xffffff);
            else m.color.copy(a.rig.baseColors[i]);
          });
        }
        a.rig.hpBarFill.lookAt(camera.position);
      }

      // Remote Co-op Players
      for (const remote of ws.remotesMap.values()) {
        remote.rig.root.position.lerp(remote.targetPos, 1 - Math.exp(-10 * dt));
        remote.rig.root.rotation.y = remote.targetRot;
        if (remote.action === 'walk') {
          remote.walkPhase += dt * 10;
          remote.rig.leftLeg.rotation.x = Math.sin(remote.walkPhase) * 0.5;
          remote.rig.rightLeg.rotation.x = -Math.sin(remote.walkPhase) * 0.5;
        } else {
          remote.rig.leftLeg.rotation.x = 0;
          remote.rig.rightLeg.rotation.x = 0;
        }
      }

      // Particles
      for (let i = ws.particles.length - 1; i >= 0; i--) {
        const pt = ws.particles[i];
        pt.life += dt;
        pt.vel.y -= 14 * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        pt.mesh.rotation.x += dt * 6;
        pt.mesh.scale.setScalar(Math.max(0.01, 1 - pt.life / pt.maxLife));
        if (pt.life >= pt.maxLife) {
          particlesGroup.remove(pt.mesh);
          ws.particles.splice(i, 1);
        }
      }

      // Animate living working shopkeepers & roaming village workers continuously
      for (const npc of workingNpcs) {
        npc.phase += dt * 3.8;
        if (npc.mode === 'shop') {
          const distToPlayer = Math.hypot(npc.baseX - ws.playerPos.x, npc.baseZ - ws.playerPos.z);
          if (distToPlayer < 4.8) {
            // Turn politely toward nearby customer while still working slightly
            npc.rig.root.rotation.y = Math.atan2(ws.playerPos.x - npc.baseX, ws.playerPos.z - npc.baseZ);
          } else {
            npc.rig.root.rotation.y = npc.baseYaw + Math.sin(npc.phase * 0.45) * 0.28;
          }
          if (npc.workType === 'hammer') {
            npc.rig.rightArm.rotation.x = -0.65 + Math.abs(Math.sin(npc.phase * 2.1)) * -1.15;
            npc.rig.leftArm.rotation.x = -0.25 + Math.sin(npc.phase) * 0.15;
            npc.sparkTimer -= dt;
            if (npc.sparkTimer <= 0) {
              npc.sparkTimer = 1.6;
              ws.spawnBurst(
                _v1.set(npc.baseX + Math.sin(npc.baseYaw) * 0.7, npc.rig.root.position.y + 1.25, npc.baseZ + Math.cos(npc.baseYaw) * 0.7),
                '#FDE047',
                3,
              );
            }
          } else if (npc.workType === 'craft_light') {
            npc.rig.rightArm.rotation.x = -0.8 + Math.sin(npc.phase * 1.4) * 0.35;
            npc.rig.leftArm.rotation.x = -0.75 + Math.cos(npc.phase * 1.4) * 0.35;
            npc.rig.body.position.y = Math.sin(npc.phase * 1.2) * 0.04;
          } else if (npc.workType === 'tend') {
            npc.rig.rightArm.rotation.x = -0.4 + Math.sin(npc.phase * 1.6) * 0.45;
            npc.rig.leftArm.rotation.x = -0.35 - Math.sin(npc.phase * 1.6) * 0.4;
          } else {
            npc.rig.rightArm.rotation.x = -0.5 + Math.sin(npc.phase * 1.8) * 0.55;
            npc.rig.leftArm.rotation.x = -0.5 + Math.cos(npc.phase * 1.8) * 0.45;
          }
        } else if (npc.waypoints && npc.waypoints.length > 0) {
          const [tx, tz] = npc.waypoints[npc.wpIdx];
          const dx = tx - npc.rig.root.position.x;
          const dz = tz - npc.rig.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.45) {
            npc.wpIdx = (npc.wpIdx + 1) % npc.waypoints.length;
          } else {
            const speed = npc.workType === 'carry' ? 1.85 : 2.15;
            const nx = npc.rig.root.position.x + (dx / dist) * speed * dt;
            const nz = npc.rig.root.position.z + (dz / dist) * speed * dt;
            const ny = getTerrainHeight(nx, nz, p.seed, p.biome);
            npc.rig.root.position.set(nx, ny, nz);
            npc.rig.root.rotation.y = Math.atan2(dx, dz);
          }
          npc.rig.leftLeg.rotation.x = Math.sin(npc.phase * 2.2) * 0.45;
          npc.rig.rightLeg.rotation.x = -Math.sin(npc.phase * 2.2) * 0.45;
          if (npc.workType === 'carry') {
            npc.rig.leftArm.rotation.x = -0.85;
            npc.rig.rightArm.rotation.x = -0.85;
          } else {
            npc.rig.rightArm.rotation.x = -0.6 + Math.sin(npc.phase) * 0.25;
            npc.rig.leftArm.rotation.x = Math.sin(npc.phase * 2.2) * 0.35;
          }
        }
      }

      // Pool up to 6 nearest placed lights so lanterns/torches/sun lamps brighten the scene dynamically
      const lightCandidates: Array<{ x: number; y: number; z: number; d: number; type: ObjectType; color: string }> = [];
      for (const entry of ws.objectsMap.values()) {
        if (!LIGHT_BLOCK_TYPES.has(entry.data.type)) continue;
        const d = Math.hypot(entry.data.x - ws.playerPos.x, entry.data.z - ws.playerPos.z);
        if (d < 28) {
          lightCandidates.push({
            x: entry.data.x,
            y: entry.data.y + (entry.data.type === 'campfire' ? 0.9 : 1.7),
            z: entry.data.z,
            d,
            type: entry.data.type,
            color: entry.data.color,
          });
        }
      }
      lightCandidates.sort((a, b) => a.d - b.d);
      const isNightFactor = Math.max(0.45, 1.0 - Math.sin(Math.min(1, p.timeOfDay) * Math.PI) * 0.4);
      for (let i = 0; i < dynamicLightPool.length; i++) {
        const pl = dynamicLightPool[i];
        const c = lightCandidates[i];
        if (c) {
          pl.position.set(c.x, c.y, c.z);
          pl.color.set(
            c.type === 'sun_lamp'
              ? '#FEF08A'
              : c.type === 'glow_crystal'
                ? '#38BDF8'
                : c.type === 'campfire' || c.type === 'glow_torch'
                  ? '#FB923C'
                  : c.color || '#FBBF24',
          );
          const baseInt = c.type === 'sun_lamp' ? 4.8 : c.type === 'glow_crystal' ? 3.8 : 3.2;
          pl.intensity = baseInt * isNightFactor;
        } else {
          pl.intensity = 0;
        }
      }

      const now = performance.now();
      if (now - lastTargetEmit > 160) {
        lastTargetEmit = now;
        p.onTargetEnemy(closestEnemy);
        p.onSafeZoneChange(isInsideSafeZone(ws.playerPos.x, ws.playerPos.z));

        // Compute nearest Minecraft-style proximity interaction prompt
        let nearby: NearbyInteractInfo | null = null;
        let bestDist = 5.0;
        for (const entry of ws.objectsMap.values()) {
          if (entry.data.type !== 'cooking_station' && entry.data.type !== 'crafting_station') continue;
          const d = Math.hypot(entry.data.x - ws.playerPos.x, entry.data.z - ws.playerPos.z);
          if (d < bestDist) {
            bestDist = d;
            nearby = {
              kind: entry.data.type === 'cooking_station' ? 'cooking' : 'crafting',
              label: entry.data.type === 'cooking_station' ? 'Open Cooking Table' : 'Open Weapon Forge',
              keyHint: 'E',
            };
          }
        }
        if (!nearby) {
          let shopBest = 5.5;
          for (const shop of VILLAGE_SHOPS) {
            const d = Math.hypot(shop.x - ws.playerPos.x, shop.z - ws.playerPos.z);
            if (d < shopBest) {
              shopBest = d;
              nearby = {
                kind: 'shop',
                label: `Visit ${shop.keeperName} · ${shop.shopName}`,
                keyHint: 'E',
                shopId: shop.id,
              };
            }
          }
        }
        if (!nearby) {
          let forageBest = 4.6;
          for (const [fid, f] of ws.forageMap.entries()) {
            if (!f.alive) continue;
            const d = f.mesh.position.distanceTo(ws.playerPos);
            if (d < forageBest) {
              forageBest = d;
              nearby = {
                kind: 'forage',
                label: `Gather ${f.label}`,
                keyHint: 'E',
                forageId: fid,
              };
            }
          }
        }
        if (!nearby) {
          let treeBest = 5.0;
          for (const entry of ws.objectsMap.values()) {
            if (entry.data.type !== 'tree') continue;
            const d = Math.hypot(entry.data.x - ws.playerPos.x, entry.data.z - ws.playerPos.z);
            if (d < treeBest) {
              treeBest = d;
              nearby = {
                kind: 'tree',
                label: 'Chop Tree for Wood (+5)',
                keyHint: 'E',
                treeObjectId: entry.data.id,
              };
            }
          }
        }
        p.onNearbyInteract(nearby);
      }

      if (now - lastNetEmit > 100 && p.user) {
        lastNetEmit = now;
        p.onPlayerMove({
          x: Math.round(ws.playerPos.x * 100) / 100,
          y: Math.round(ws.playerPos.y * 100) / 100,
          z: Math.round(ws.playerPos.z * 100) / 100,
          rotationY: Math.round(ws.playerYaw * 100) / 100,
          action: ws.attackAnim > 0.2 ? 'attack' : isMoving ? 'walk' : 'idle',
        });
      }

      if (now - lastMinimapEmit > 125) {
        lastMinimapEmit = now;
        p.onMinimapUpdate({
          playerX: ws.playerPos.x,
          playerZ: ws.playerPos.z,
          playerYaw: ws.camYaw,
          enemies: Array.from(ws.enemiesMap.values()).map((e) => ({
            x: e.rig.root.position.x,
            z: e.rig.root.position.z,
            kind: e.data.kind,
            alive: e.data.isAlive,
          })),
          remotes: Array.from(ws.remotesMap.values()).map((r) => ({
            x: r.rig.root.position.x,
            z: r.rig.root.position.z,
            color: '#2563EB',
            username: '',
          })),
          objects: Array.from(ws.objectsMap.values()).slice(0, 200).map((o) => ({
            x: o.data.x,
            z: o.data.z,
            color: o.data.color,
          })),
        });
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      terrainGeo.dispose();
      terrainMat.dispose();
      terrainDetailTex.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      timer.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      ws.renderer = null;
      ws.scene = null;
      ws.camera = null;
    };
  }, [props.worldId, props.seed, props.biome]);

  // Apply Graphics Quality pixel ratio dynamically
  useEffect(() => {
    const ws = worldStateRef.current;
    if (!ws.renderer || ws.isSoftwareGl) return;
    const pr = props.graphicsQuality === 'ultra' ? 2 : props.graphicsQuality === 'high' ? 1.5 : 1;
    ws.renderer.setPixelRatio(Math.min(window.devicePixelRatio, pr));
  }, [props.graphicsQuality]);

  // Reactive Object Sync
  useEffect(() => {
    const ws = worldStateRef.current;
    if (!ws.objectsGroup) return;
    const aliveIds = new Set(props.objects.map((o) => o.id));
    for (const [id, entry] of ws.objectsMap.entries()) {
      if (!aliveIds.has(id)) {
        ws.objectsGroup.remove(entry.group);
        ws.objectsMap.delete(id);
      }
    }
    for (const obj of props.objects) {
      if (ws.objectsMap.has(obj.id)) continue;
      const g = buildWorldObjectMesh(obj.type, obj.color, obj.scale, ws.maxAniso, ws.isSoftwareGl);
      g.position.set(obj.x, obj.y, obj.z);
      g.rotation.y = obj.rotationY;
      g.userData.objectId = obj.id;
      g.traverse((c) => {
        c.userData.objectId = obj.id;
      });
      ws.objectsGroup.add(g);
      ws.objectsMap.set(obj.id, { group: g, data: obj });
    }
  }, [props.objects]);

  // Reactive Enemy Sync
  useEffect(() => {
    const ws = worldStateRef.current;
    if (!ws.enemiesGroup) return;
    for (const enemy of props.enemies) {
      const existing = ws.enemiesMap.get(enemy.id);
      if (existing) {
        if (enemy.hp < existing.data.hp) existing.hitFlash = 0.24;
        existing.data = enemy;
        existing.rig.root.visible = enemy.isAlive;
        const pct = Math.max(0.01, enemy.hp / enemy.maxHp);
        existing.rig.hpBarFill.scale.x = pct;
        existing.rig.hpBarFill.position.x = -0.66 * (1 - pct);
      } else {
        const rig = buildEnemyRig(enemy.kind, enemy.color, enemy.name);
        rig.root.position.set(enemy.x, enemy.y, enemy.z);
        rig.root.visible = enemy.isAlive;
        rig.root.traverse((c) => {
          c.userData.enemyId = enemy.id;
        });
        ws.enemiesGroup.add(rig.root);
        ws.enemiesMap.set(enemy.id, {
          rig,
          data: enemy,
          hitFlash: 0,
          attackCooldown: 1.5,
          patrolAngle: Math.random() * Math.PI * 2,
          homeX: enemy.x,
          homeZ: enemy.z,
          knockX: 0,
          knockZ: 0,
        });
      }
    }
  }, [props.enemies]);

  // Reactive Avatar Color Sync
  useEffect(() => {
    const u = props.user;
    if (!u || !worldStateRef.current.playerRig) return;
    worldStateRef.current.playerRig.applyColors({
      avatarColor: u.avatarColor,
      avatarShirt: u.avatarShirt,
      avatarPants: u.avatarPants,
      avatarHair: u.avatarHair,
      avatarSkin: u.avatarSkin,
      avatarAccessory: u.avatarAccessory,
    });
  }, [props.user?.avatarColor, props.user?.avatarShirt, props.user?.avatarPants, props.user?.avatarHair, props.user?.avatarSkin, props.user?.avatarAccessory]);

  // Reactive Co-op Remote Players Sync
  useEffect(() => {
    const ws = worldStateRef.current;
    if (!ws.remotesGroup) return;
    const seen = new Set(props.remotePlayers.map((r) => r.uid));
    for (const [uid, entry] of ws.remotesMap.entries()) {
      if (!seen.has(uid)) {
        ws.remotesGroup.remove(entry.rig.root);
        ws.remotesMap.delete(uid);
      }
    }
    for (const rp of props.remotePlayers) {
      const existing = ws.remotesMap.get(rp.uid);
      if (existing) {
        existing.targetPos.set(rp.x, rp.y, rp.z);
        existing.targetRot = rp.rotationY;
        existing.action = rp.action ?? 'idle';
      } else {
        const rig = buildAvatarRig(
          {
            avatarColor: rp.avatarColor,
            avatarShirt: rp.avatarShirt,
            avatarPants: rp.avatarPants,
            avatarHair: rp.avatarHair,
            avatarSkin: rp.avatarSkin,
            avatarAccessory: rp.avatarAccessory,
            username: rp.username,
          },
          true,
        );
        rig.root.position.set(rp.x, rp.y, rp.z);
        ws.remotesGroup.add(rig.root);
        ws.remotesMap.set(rp.uid, {
          rig,
          targetPos: new THREE.Vector3(rp.x, rp.y, rp.z),
          targetRot: rp.rotationY,
          action: rp.action ?? 'idle',
          walkPhase: 0,
        });
      }
    }
  }, [props.remotePlayers]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full overflow-hidden select-none touch-none cursor-crosshair"
      aria-label="KANA PIX 3D open world viewport"
    />
  );
});
