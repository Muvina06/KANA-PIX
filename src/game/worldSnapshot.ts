import * as THREE from 'three';
import {
  BIOMES,
  type BiomeId,
  generateInitialWorldObjects,
  getTerrainHeight,
  TERRAIN_SIZE,
  WATER_LEVEL,
  WATER_SIZE,
} from '../shared/gameTypes.ts';
import {
  buildAnimalRig,
  buildAvatarRig,
  buildEnemyRig,
  buildWorldObjectMesh,
} from './models.ts';
import { createTerrainDetailTexture } from './textures.ts';

export interface PreviewSceneHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  cloudGroup: THREE.Group;
  avatarRoot: THREE.Group | null;
  dispose: () => void;
}

/**
 * Builds the exact same 3D scene geometry, terrain, sky dome, clouds,
 * mountain ring, trees, ores, campfire, animals, enemies, and hero avatar
 * that players see inside KANA PIX.
 */
export function buildRealInGamePreviewScene(
  biome: BiomeId,
  seed: number,
  options?: {
    includeAvatar?: boolean;
    avatarConfig?: {
      avatarColor: string;
      avatarShirt: string;
      avatarPants: string;
      avatarHair: string;
      avatarSkin: string;
      avatarAccessory: 'none' | 'visor' | 'crown' | 'helmet' | 'wings' | 'cape';
    };
    isSoftwareGl?: boolean;
    maxAniso?: number;
    objectLimit?: number;
  },
): PreviewSceneHandle {
  const bDef = BIOMES[biome] ?? BIOMES.meadow;
  const isSoftwareGl = options?.isSoftwareGl ?? true;
  const maxAniso = options?.maxAniso ?? 1;
  const objectLimit = options?.objectLimit ?? 78;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bDef.skyHorizon);
  scene.fog = new THREE.FogExp2(bDef.fogColor, 0.0042);

  const camera = new THREE.PerspectiveCamera(50, 16 / 10, 0.2, 640);

  // Sky gradient dome (identical shader to WorldViewport)
  const skyGeo = new THREE.SphereGeometry(420, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: { value: new THREE.Color(bDef.skyTop) },
      uBottomColor: { value: new THREE.Color(bDef.skyHorizon) },
    },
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
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Sun disc + soft halo
  const sunGroup = new THREE.Group();
  sunGroup.position.set(85, 72, -110);
  sunGroup.add(new THREE.Mesh(new THREE.SphereGeometry(6.5, 14, 14), new THREE.MeshBasicMaterial({ color: '#FFFBEB' })));
  sunGroup.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(11.5, 14, 14),
      new THREE.MeshBasicMaterial({ color: '#FDE68A', transparent: true, opacity: 0.26, depthWrite: false }),
    ),
  );
  scene.add(sunGroup);

  // Layered distant mountains matching in-game horizon
  const mColor = new THREE.Color(bDef.groundHigh).lerp(new THREE.Color(bDef.skyHorizon), 0.42);
  const peakMat = new THREE.MeshStandardMaterial({ color: mColor, roughness: 0.95, metalness: 0.02, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.85, flatShading: true });
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const dist = 190 + (i % 3) * 26;
    const h = 24 + ((i * 17) % 28);
    const r = 22 + (i % 4) * 5;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), peakMat);
    peak.position.set(Math.cos(ang) * dist, h / 2 - 4, Math.sin(ang) * dist);
    peak.rotation.y = ang;
    scene.add(peak);
    if (h > 30) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, h * 0.34, 5), snowMat);
      cap.position.set(Math.cos(ang) * dist, h - h * 0.17 - 4, Math.sin(ang) * dist);
      cap.rotation.y = ang;
      scene.add(cap);
    }
  }

  // Stylized voxel clouds matching in-game sky
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.96, metalness: 0.0 });
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group();
    const angle = (i / 14) * Math.PI * 2;
    const dist = 32 + (i % 3) * 24;
    c.position.set(Math.cos(angle) * dist, 24 + (i % 3) * 6, Math.sin(angle) * dist);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.2, 4.8), cloudMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.9, 3.9), cloudMat);
    b2.position.set(1.2, 1.7, 0.2);
    c.add(b1, b2);
    cloudGroup.add(c);
  }
  scene.add(cloudGroup);

  // Lighting matching in-game 3-point warm/cool rig
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x6b705c, 1.05));
  const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.95);
  keyLight.position.set(32, 48, 22);
  keyLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 120;
    const d = 32;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
  }
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
  rimLight.position.set(-28, 22, -32);
  scene.add(rimLight);

  // Biome terrain mesh (exact same math as getTerrainHeight)
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 84, 84);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cBase = new THREE.Color(bDef.groundBase);
  const cHigh = new THREE.Color(bDef.groundHigh);
  const cLow = new THREE.Color(bDef.groundLow);
  const cMix = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getTerrainHeight(vx, vz, seed, biome);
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

  const detailTex = createTerrainDetailTexture(maxAniso);
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTex,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Shimmering expanded water plane
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(WATER_SIZE, WATER_SIZE),
    new THREE.MeshPhysicalMaterial({
      color: bDef.waterColor,
      roughness: 0.12,
      metalness: 0.12,
      transparent: true,
      opacity: 0.78,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_LEVEL;
  scene.add(water);

  // Real generated world objects from SQL generator
  const objs = generateInitialWorldObjects(seed, biome).slice(0, objectLimit);
  for (const o of objs) {
    const m = buildWorldObjectMesh(o.type, o.color, o.scale, maxAniso, isSoftwareGl);
    m.position.set(o.x, o.y, o.z);
    m.rotation.y = o.rotationY;
    scene.add(m);
  }

  // Highlighted campfire + diamond/emerald ores near plaza so preview showcases actual new features!
  const showcaseItems: Array<{ type: 'campfire' | 'diamond_ore' | 'emerald_ore' | 'iron_ore'; x: number; z: number; color: string }> = [
    { type: 'campfire', x: 0.8, z: -1.4, color: '#F97316' },
    { type: 'diamond_ore', x: -2.4, z: -1.6, color: '#38BDF8' },
    { type: 'emerald_ore', x: 2.6, z: -1.9, color: '#10B981' },
    { type: 'iron_ore', x: -3.2, z: -0.4, color: '#94A3B8' },
  ];
  for (const s of showcaseItems) {
    const m = buildWorldObjectMesh(s.type, s.color, 1, maxAniso, isSoftwareGl);
    m.position.set(s.x, getTerrainHeight(s.x, s.z, seed, biome), s.z);
    scene.add(m);
  }

  // Add real in-game wildlife (deer & sheep)
  const deer = buildAnimalRig('deer');
  deer.root.position.set(-4.8, getTerrainHeight(-4.8, 3.2, seed, biome), 3.2);
  deer.root.rotation.y = 0.8;
  scene.add(deer.root);

  const sheep = buildAnimalRig('sheep');
  sheep.root.position.set(4.5, getTerrainHeight(4.5, 2.2, seed, biome), 2.2);
  sheep.root.rotation.y = -0.9;
  scene.add(sheep.root);

  // Add real in-game enemy (slime / golem) across the plaza
  const slime = buildEnemyRig('slime', biome === 'arctic' ? '#38BDF8' : '#22C55E');
  slime.root.position.set(6.2, getTerrainHeight(6.2, -3.5, seed, biome), -3.5);
  slime.root.rotation.y = -0.6;
  scene.add(slime.root);

  // Optional custom hero avatar standing in the plaza
  let avatarRoot: THREE.Group | null = null;
  if (options?.includeAvatar !== false) {
    const av = buildAvatarRig(
      options?.avatarConfig ?? {
        avatarColor: '#2563EB',
        avatarShirt: '#1D4ED8',
        avatarPants: '#1E293B',
        avatarHair: '#3B2A1E',
        avatarSkin: '#F1C27D',
        avatarAccessory: 'visor',
      },
    );
    av.root.position.set(-0.6, getTerrainHeight(-0.6, 1.8, seed, biome), 1.8);
    av.root.rotation.y = 0.35;
    scene.add(av.root);
    avatarRoot = av.root;
  }

  return {
    scene,
    camera,
    cloudGroup,
    avatarRoot,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      terrainGeo.dispose();
      terrainMat.dispose();
      detailTex.dispose();
    },
  };
}

// Cached real in-game WebGL snapshots so every world card shows genuine Three.js graphics
const snapshotCache = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;

function getSharedSnapshotRenderer(): THREE.WebGLRenderer | null {
  if (typeof document === 'undefined') return null;
  if (sharedRenderer) return sharedRenderer;
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setSize(640, 360);
    renderer.shadowMap.enabled = false;
    sharedRenderer = renderer;
    return renderer;
  } catch {
    return null;
  }
}

export function renderWorldSnapshotDataUrl(biome: BiomeId, seed: number): string | null {
  const key = `${biome}:${seed}`;
  if (snapshotCache.has(key)) return snapshotCache.get(key)!;
  const renderer = getSharedSnapshotRenderer();
  if (!renderer) return null;

  const built = buildRealInGamePreviewScene(biome, seed, {
    includeAvatar: true,
    isSoftwareGl: true,
    maxAniso: 1,
    objectLimit: 72,
  });
  built.camera.aspect = 640 / 360;
  built.camera.updateProjectionMatrix();
  const angle = ((seed % 360) * Math.PI) / 180;
  const camX = Math.sin(angle * 0.25 + 0.55) * 14.5;
  const camZ = Math.cos(angle * 0.25 + 0.55) * 14.5;
  built.camera.position.set(camX, 7.6, camZ);
  built.camera.lookAt(0, 1.4, -1.6);

  renderer.render(built.scene, built.camera);
  const url = renderer.domElement.toDataURL('image/png');
  built.dispose();
  snapshotCache.set(key, url);
  return url;
}
