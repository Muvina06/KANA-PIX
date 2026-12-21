import * as THREE from 'three';
import type {
  AccessoryType,
  AnimalKind,
  EnemyKind,
  ForageKind,
  ObjectType,
  VillageShopDef,
} from '../shared/gameTypes.ts';
import { createNameplateTexture, createVoxelNoiseTexture } from './textures.ts';

// Shared geometry pool to avoid recreating buffers across 200+ objects
const box1 = new THREE.BoxGeometry(1, 1, 1);
const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.5, 7);
const crownLowerGeo = new THREE.BoxGeometry(1.5, 0.9, 1.5);
const crownTopGeo = new THREE.BoxGeometry(1.0, 0.8, 1.0);
const rockBaseGeo = new THREE.DodecahedronGeometry(0.62, 0);
const rockTopGeo = new THREE.DodecahedronGeometry(0.36, 0);
const crystalMainGeo = new THREE.OctahedronGeometry(0.46, 0);
const crystalSideGeo = new THREE.OctahedronGeometry(0.28, 0);
const stemGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.5, 6);
const petalGeo = new THREE.DodecahedronGeometry(0.18, 0);
const mushStemGeo = new THREE.CylinderGeometry(0.12, 0.16, 0.48, 7);
const mushCapGeo = new THREE.ConeGeometry(0.45, 0.34, 8);
const pillarShaftGeo = new THREE.CylinderGeometry(0.3, 0.35, 1.9, 8);
const pillarCapGeo = new THREE.BoxGeometry(0.95, 0.24, 0.95);
const lanternPoleGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.45, 6);
const lanternGlassGeo = new THREE.BoxGeometry(0.42, 0.48, 0.42);
const lanternRoofGeo = new THREE.ConeGeometry(0.42, 0.26, 4);

const texCache = new Map<string, THREE.CanvasTexture>();
function getCachedTex(baseHex: string, pattern: 'stone' | 'wood' | 'brick' | 'grass' | 'grid', maxAniso: number) {
  const key = `${baseHex}:${pattern}`;
  if (!texCache.has(key)) {
    texCache.set(key, createVoxelNoiseTexture(baseHex, 0.12, pattern, maxAniso));
  }
  return texCache.get(key)!;
}

export function buildWorldObjectMesh(
  type: ObjectType,
  colorHex: string,
  scale: number,
  maxAniso: number,
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(colorHex);
  const shadowFlag = !isSoftwareGl;

  if (type === 'tree') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#784E2C', roughness: 0.92, metalness: 0.0 });
    const leafMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.72, metalness: 0.0 });
    const leafTopMat = new THREE.MeshStandardMaterial({
      color: baseColor.clone().offsetHSL(0.02, 0.05, 0.08),
      roughness: 0.65,
      metalness: 0.0,
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.75;
    trunk.castShadow = shadowFlag;
    trunk.receiveShadow = true;
    const crown1 = new THREE.Mesh(crownLowerGeo, leafMat);
    crown1.position.y = 1.85;
    crown1.castShadow = shadowFlag;
    crown1.receiveShadow = true;
    const crown2 = new THREE.Mesh(crownTopGeo, leafTopMat);
    crown2.position.y = 2.58;
    crown2.rotation.y = Math.PI / 4;
    crown2.castShadow = shadowFlag;
    group.add(trunk, crown1, crown2);
  } else if (type === 'boulder') {
    const mainMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.92, metalness: 0.05, flatShading: true });
    const accentMat = new THREE.MeshStandardMaterial({
      color: baseColor.clone().offsetHSL(0, 0, -0.08),
      roughness: 0.68,
      metalness: 0.2,
      flatShading: true,
    });
    const main = new THREE.Mesh(rockBaseGeo, mainMat);
    main.position.y = 0.42;
    main.scale.set(1.25, 0.85, 1.05);
    main.castShadow = shadowFlag;
    main.receiveShadow = true;
    const side = new THREE.Mesh(rockTopGeo, accentMat);
    side.position.set(0.42, 0.28, 0.24);
    side.castShadow = shadowFlag;
    const moss = new THREE.Mesh(rockTopGeo, new THREE.MeshStandardMaterial({ color: '#5A8C47', roughness: 0.95 }));
    moss.scale.set(0.9, 0.4, 0.9);
    moss.position.set(-0.18, 0.8, 0);
    group.add(main, side, moss);
  } else if (type === 'gem_node' || type === 'crystal_block') {
    const rockMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9, metalness: 0.1, flatShading: true });
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    if (type === 'crystal_block') {
      const cube = new THREE.Mesh(box1, gemMat);
      cube.position.y = 0.5;
      cube.castShadow = shadowFlag;
      const core = new THREE.Mesh(crystalSideGeo, new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: baseColor, emissiveIntensity: 0.9 }));
      core.position.y = 0.5;
      group.add(cube, core);
    } else {
      const base = new THREE.Mesh(rockBaseGeo, rockMat);
      base.scale.set(1.1, 0.5, 1.1);
      base.position.y = 0.25;
      const spire1 = new THREE.Mesh(crystalMainGeo, gemMat);
      spire1.scale.set(0.75, 1.85, 0.75);
      spire1.position.y = 0.92;
      spire1.rotation.z = 0.12;
      spire1.castShadow = shadowFlag;
      const spire2 = new THREE.Mesh(crystalSideGeo, gemMat);
      spire2.scale.set(0.85, 1.5, 0.85);
      spire2.position.set(0.32, 0.65, 0.16);
      spire2.rotation.z = -0.35;
      const spire3 = new THREE.Mesh(crystalSideGeo, gemMat);
      spire3.scale.set(0.7, 1.25, 0.7);
      spire3.position.set(-0.28, 0.55, -0.18);
      spire3.rotation.x = 0.32;
      group.add(base, spire1, spire2, spire3);
    }
  } else if (type === 'flower') {
    const stemMat = new THREE.MeshStandardMaterial({ color: '#3F8C3A', roughness: 0.88 });
    const petalMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.55 });
    const centerMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.5 });
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 0.28;
      const oz = i === 1 ? 0.22 : -0.12;
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(ox, 0.25, oz);
      const bloom = new THREE.Mesh(petalGeo, petalMat);
      bloom.position.set(ox, 0.52, oz);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), centerMat);
      dot.position.set(ox, 0.64, oz);
      group.add(stem, bloom, dot);
    }
  } else if (type === 'bush') {
    const m1 = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.88 });
    const m2 = new THREE.MeshStandardMaterial({
      color: baseColor.clone().offsetHSL(0.02, 0.06, 0.08),
      roughness: 0.78,
    });
    const b1 = new THREE.Mesh(rockBaseGeo, m1);
    b1.position.y = 0.38;
    b1.scale.set(1.2, 0.8, 1.2);
    b1.castShadow = shadowFlag;
    const b2 = new THREE.Mesh(rockTopGeo, m2);
    b2.position.set(0.35, 0.5, 0.12);
    const b3 = new THREE.Mesh(rockTopGeo, m2);
    b3.position.set(-0.32, 0.44, -0.14);
    group.add(b1, b2, b3);
  } else if (type === 'mushroom') {
    const stem = new THREE.Mesh(mushStemGeo, new THREE.MeshStandardMaterial({ color: '#F1EFE7', roughness: 0.88 }));
    stem.position.y = 0.24;
    const cap = new THREE.Mesh(mushCapGeo, new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.55 }));
    cap.position.y = 0.62;
    cap.castShadow = shadowFlag;
    const spotMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.6 });
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), spotMat);
    s1.position.set(0.16, 0.66, 0.15);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), spotMat);
    s2.position.set(-0.18, 0.63, -0.12);
    group.add(stem, cap, s1, s2);
  } else if (type === 'pillar') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.75, metalness: 0.08 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: baseColor.clone().offsetHSL(0, 0, -0.12),
      roughness: 0.55,
      metalness: 0.2,
    });
    const base = new THREE.Mesh(pillarCapGeo, trimMat);
    base.position.y = 0.12;
    const shaft = new THREE.Mesh(pillarShaftGeo, stoneMat);
    shaft.position.y = 1.1;
    shaft.castShadow = shadowFlag;
    shaft.receiveShadow = true;
    const top = new THREE.Mesh(pillarCapGeo, trimMat);
    top.position.y = 2.1;
    top.castShadow = shadowFlag;
    group.add(base, shaft, top);
  } else if (type === 'lantern' || type === 'torch') {
    const metalMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.85 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    const pole = new THREE.Mesh(lanternPoleGeo, metalMat);
    pole.position.y = 0.72;
    pole.castShadow = shadowFlag;
    const housing = new THREE.Mesh(lanternGlassGeo, glowMat);
    housing.position.y = 1.56;
    const cap = new THREE.Mesh(lanternRoofGeo, metalMat);
    cap.position.y = 1.92;
    cap.rotation.y = Math.PI / 4;
    const warmRing = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 16),
      new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.25 }),
    );
    warmRing.rotation.x = -Math.PI / 2;
    warmRing.position.y = 0.03;
    group.add(pole, housing, cap, warmRing);
  } else if (type === 'glow_torch') {
    const stickMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.9 });
    const collarMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.7 });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });
    const outerMat = new THREE.MeshBasicMaterial({ color: '#FB923C', transparent: true, opacity: 0.85 });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.15, 6), stickMat);
    stick.position.y = 0.58;
    stick.castShadow = shadowFlag;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.18, 6), collarMat);
    collar.position.y = 1.12;
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.48, 6), outerMat);
    outer.position.y = 1.38;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), flameMat);
    core.position.y = 1.32;
    group.add(stick, collar, outer, core);
  } else if (type === 'sun_lamp') {
    const baseMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6, metalness: 0.4 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.25, metalness: 0.85 });
    const orbMat = new THREE.MeshStandardMaterial({
      color: '#FEF9C3',
      emissive: '#FACC15',
      emissiveIntensity: 1.9,
      roughness: 0.08,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.2, 0.72), baseMat);
    base.position.y = 0.1;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.25, 8), brassMat);
    stem.position.y = 0.8;
    stem.castShadow = shadowFlag;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), orbMat);
    orb.position.y = 1.66;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.04, 6, 20),
      new THREE.MeshBasicMaterial({ color: '#FDE047' }),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.66;
    group.add(base, stem, orb, halo);
  } else if (type === 'glow_crystal') {
    const pedMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7, metalness: 0.35 });
    const crysMat = new THREE.MeshPhysicalMaterial({
      color: '#7DD3FC',
      emissive: '#0EA5E9',
      emissiveIntensity: 1.45,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 0.22, 6), pedMat);
    base.position.y = 0.11;
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), crysMat);
    shard.scale.set(0.85, 1.65, 0.85);
    shard.position.y = 0.88;
    const side1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), crysMat);
    side1.position.set(0.26, 0.46, 0.12);
    side1.rotation.z = -0.45;
    const side2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crysMat);
    side2.position.set(-0.24, 0.4, -0.14);
    side2.rotation.z = 0.4;
    group.add(base, shard, side1, side2);
  } else if (type === 'crate') {
    const tex = getCachedTex(colorHex, 'wood', maxAniso);
    const body = new THREE.Mesh(box1, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0.0 }));
    body.position.y = 0.5;
    body.castShadow = shadowFlag;
    body.receiveShadow = true;
    const bandMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.75 });
    const bandTop = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 1.04), bandMat);
    bandTop.position.y = 0.82;
    const bandBot = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 1.04), bandMat);
    bandBot.position.y = 0.18;
    group.add(body, bandTop, bandBot);
  } else if (type === 'glass_block') {
    const mat = new THREE.MeshPhysicalMaterial({
      color: baseColor,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.58,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
    });
    const block = new THREE.Mesh(box1, mat);
    block.position.y = 0.5;
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(box1),
      new THREE.LineBasicMaterial({ color: '#E0F2FE', transparent: true, opacity: 0.85 }),
    );
    frame.position.y = 0.5;
    group.add(block, frame);
  } else if (type === 'gold_block') {
    const tex = getCachedTex(colorHex, 'grid', maxAniso);
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.22,
      metalness: 0.92,
      clearcoat: 0.6,
    });
    const block = new THREE.Mesh(box1, mat);
    block.position.y = 0.5;
    block.castShadow = shadowFlag;
    block.receiveShadow = true;
    group.add(block);
  } else if (type === 'lava_block') {
    const tex = getCachedTex(colorHex, 'stone', maxAniso);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: baseColor,
      emissiveIntensity: 0.8,
      roughness: 0.5,
    });
    const block = new THREE.Mesh(box1, mat);
    block.position.y = 0.5;
    group.add(block);
  } else if (type === 'pit_hole') {
    const pitMat = new THREE.MeshStandardMaterial({ color: '#2B1B12', roughness: 0.98, metalness: 0.0 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#785032', roughness: 0.95, metalness: 0.0 });
    const pitDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 0.08, 9), pitMat);
    pitDisc.position.y = 0.02;
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.14, 6, 10), rimMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.07;
    const pebbleMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.92, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), pebbleMat);
      p.position.set(Math.cos(a) * 0.78, 0.09, Math.sin(a) * 0.78);
      group.add(p);
    }
    group.add(pitDisc, rimRing);
  } else if (type === 'campfire') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.9, flatShading: true });
    const logMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.92 });
    const outerFlame = new THREE.MeshStandardMaterial({ color: '#F97316', emissive: '#EA580C', emissiveIntensity: 1.4, roughness: 0.3 });
    const innerFlame = new THREE.MeshStandardMaterial({ color: '#FDE047', emissive: '#FACC15', emissiveIntensity: 1.8, roughness: 0.2 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), stoneMat);
      rock.position.set(Math.cos(a) * 0.56, 0.11, Math.sin(a) * 0.56);
      group.add(rock);
    }
    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.95, 6), logMat);
    log1.rotation.z = Math.PI / 2;
    log1.rotation.y = 0.4;
    log1.position.y = 0.12;
    const log2 = log1.clone();
    log2.rotation.y = -0.9;
    log2.position.y = 0.16;
    const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.75, 6), outerFlame);
    flame1.position.y = 0.46;
    const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 6), innerFlame);
    flame2.position.y = 0.38;
    const glowBase = new THREE.Mesh(
      new THREE.CircleGeometry(0.52, 12),
      new THREE.MeshBasicMaterial({ color: '#FB923C', transparent: true, opacity: 0.35 }),
    );
    glowBase.rotation.x = -Math.PI / 2;
    glowBase.position.y = 0.03;
    group.add(log1, log2, flame1, flame2, glowBase);
  } else if (type === 'cooking_station') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#57534E', roughness: 0.9, flatShading: true });
    const potMat = new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.4, metalness: 0.8 });
    const brothMat = new THREE.MeshStandardMaterial({ color: '#10B981', emissive: '#059669', emissiveIntensity: 0.65, roughness: 0.25 });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#FB923C' });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.85 });
    // Hearth base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.42, 8), stoneMat);
    base.position.y = 0.21;
    base.castShadow = shadowFlag;
    base.receiveShadow = true;
    // Glow fire under cauldron
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.45, 6), flameMat);
    fire.position.y = 0.52;
    // Cauldron pot
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.52, 10), potMat);
    pot.position.y = 0.88;
    pot.castShadow = shadowFlag;
    const broth = new THREE.Mesh(new THREE.CircleGeometry(0.4, 10), brothMat);
    broth.rotation.x = -Math.PI / 2;
    broth.position.y = 1.15;
    // Wooden tripod poles
    for (const px of [-0.52, 0.52]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.55, 6), woodMat);
      pole.position.set(px, 0.78, 0);
      group.add(pole);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.16, 6), woodMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.52;
    const ladle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 5), woodMat);
    ladle.position.set(0.18, 1.28, 0.12);
    ladle.rotation.z = -0.35;
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: createNameplateTexture('Cooking Station', '#FB923C'), transparent: true, depthTest: false }),
    );
    label.position.set(0, 2.05, 0);
    label.scale.set(2.4, 0.52, 1);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 0.98, 22),
      new THREE.MeshBasicMaterial({ color: '#FB923C', side: THREE.DoubleSide, transparent: true, opacity: 0.45 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(base, fire, pot, broth, bar, ladle, label, ring);
  } else if (type === 'crafting_station') {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.8 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.9 });
    const anvilMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.88 });
    const runeMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });
    // Sturdy bench table
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 0.92), woodMat);
    top.position.y = 0.86;
    top.castShadow = shadowFlag;
    top.receiveShadow = true;
    for (const [lx, lz] of [[-0.56, -0.36], [0.56, -0.36], [-0.56, 0.36], [0.56, 0.36]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.14), darkWoodMat);
      leg.position.set(lx, 0.41, lz);
      leg.castShadow = shadowFlag;
      group.add(leg);
    }
    // Forged steel anvil sitting on top
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.36), anvilMat);
    anvilBase.position.set(-0.22, 1.04, 0);
    const anvilBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.32), anvilMat);
    anvilBody.position.set(-0.22, 1.24, 0);
    anvilBody.castShadow = shadowFlag;
    // Glowing blue forge hammer resting on workbench
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 6), darkWoodMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.36, 0.99, 0.14);
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.28), runeMat);
    hammerHead.position.set(0.56, 1.03, 0.14);
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: createNameplateTexture('Weapon Forge', '#38BDF8'), transparent: true, depthTest: false }),
    );
    label.position.set(0, 2.05, 0);
    label.scale.set(2.4, 0.52, 1);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 0.98, 22),
      new THREE.MeshBasicMaterial({ color: '#38BDF8', side: THREE.DoubleSide, transparent: true, opacity: 0.45 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(top, anvilBase, anvilBody, handle, hammerHead, label, ring);
  } else if (type === 'iron_ore' || type === 'emerald_ore' || type === 'diamond_ore') {
    const stoneTex = getCachedTex('#5F6978', 'stone', maxAniso);
    const body = new THREE.Mesh(
      box1,
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.88, metalness: 0.1 }),
    );
    body.position.y = 0.5;
    body.castShadow = shadowFlag;
    body.receiveShadow = true;
    const oreColor = type === 'diamond_ore' ? '#38BDF8' : type === 'emerald_ore' ? '#10B981' : '#CBD5E1';
    const oreMat = new THREE.MeshPhysicalMaterial({
      color: oreColor,
      emissive: type === 'iron_ore' ? '#334155' : oreColor,
      emissiveIntensity: type === 'iron_ore' ? 0.15 : 0.45,
      roughness: type === 'iron_ore' ? 0.35 : 0.1,
      metalness: type === 'iron_ore' ? 0.82 : 0.3,
      clearcoat: 1.0,
    });
    const studCoords: Array<[number, number, number]> = [
      [0.24, 0.68, 0.5],
      [-0.22, 0.36, 0.5],
      [0.5, 0.52, -0.2],
      [-0.5, 0.64, 0.18],
      [0.14, 1.0, -0.15],
      [-0.22, 0.5, -0.5],
      [0.28, 0.28, -0.5],
    ];
    for (const [ox, oy, oz] of studCoords) {
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), oreMat);
      stud.position.set(ox, oy, oz);
      stud.rotation.set(ox * 2, oz * 2, 0.4);
      group.add(stud);
    }
    group.add(body);
  } else if (type === 'safe_beacon') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.4, metalness: 0.55 });
    const glowMat = new THREE.MeshPhysicalMaterial({
      color: '#10B981',
      emissive: '#059669',
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1.0,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.95), stoneMat);
    base.position.y = 0.12;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.88, 6), trimMat);
    ped.position.y = 0.64;
    ped.castShadow = shadowFlag;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glowMat);
    crystal.scale.set(0.9, 1.55, 0.9);
    crystal.position.y = 1.6;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.05, 6, 20),
      new THREE.MeshBasicMaterial({ color: '#6EE7B7' }),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.58;
    // Ground safe-zone perimeter indicator ring
    const safeRing = new THREE.Mesh(
      new THREE.RingGeometry(6.8, 7.05, 48),
      new THREE.MeshBasicMaterial({
        color: '#34D399',
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    safeRing.rotation.x = -Math.PI / 2;
    safeRing.position.y = 0.06;
    group.add(base, ped, crystal, halo, safeRing);
  } else {
    // Standard textured voxel blocks (stone_block, grass_block, brick_block, wood_plank, oak_block, etc.)
    const pattern =
      type === 'brick_block'
        ? 'brick'
        : type === 'wood_plank' || type === 'oak_block'
          ? 'wood'
          : type === 'grass_block'
            ? 'grass'
            : 'stone';
    const tex = getCachedTex(colorHex, pattern, maxAniso);
    const block = new THREE.Mesh(
      box1,
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0.04 }),
    );
    block.position.y = 0.5;
    block.castShadow = shadowFlag;
    block.receiveShadow = true;
    group.add(block);
  }

  group.scale.setScalar(scale);
  return group;
}

export interface AvatarRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  toolSwing: THREE.Group;
  applyColors: (cfg: {
    avatarColor: string;
    avatarShirt: string;
    avatarPants: string;
    avatarHair: string;
    avatarSkin: string;
    avatarAccessory: AccessoryType;
    username?: string;
  }) => void;
}

export function buildAvatarRig(cfg: {
  avatarColor: string;
  avatarShirt: string;
  avatarPants: string;
  avatarHair: string;
  avatarSkin: string;
  avatarAccessory: AccessoryType;
  username?: string;
}, isRemote = false): AvatarRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.avatarSkin, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: cfg.avatarShirt, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.avatarPants, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: cfg.avatarHair, roughness: 0.82 });
  const accentMat = new THREE.MeshStandardMaterial({ color: cfg.avatarColor, roughness: 0.35, metalness: 0.45 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.74, 0.36), shirtMat);
  torso.position.y = 1.07;
  torso.castShadow = true;
  body.add(torso);

  // Backpack detail
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.18), accentMat);
  pack.position.set(0, 1.08, -0.25);
  pack.castShadow = true;
  body.add(pack);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), skinMat);
  head.position.y = 1.72;
  head.castShadow = true;
  body.add(head);

  // Hair cap
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.6), hairMat);
  hair.position.set(0, 1.96, -0.02);
  body.add(hair);

  // Eyes (facing +Z)
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.2 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.04), eyeMat);
  eyeL.position.set(-0.13, 1.72, 0.28);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.13;
  body.add(eyeL, eyeR);

  // Accessories group
  const accessoryGroup = new THREE.Group();
  body.add(accessoryGroup);

  const buildAccessory = (type: AccessoryType, accentHex: string) => {
    while (accessoryGroup.children.length > 0) {
      accessoryGroup.remove(accessoryGroup.children[0]);
    }
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.22, metalness: 0.9 });
    const glowMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.55, roughness: 0.2 });
    if (type === 'visor') {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.14), glowMat);
      visor.position.set(0, 1.74, 0.26);
      accessoryGroup.add(visor);
    } else if (type === 'crown') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.58), goldMat);
      band.position.y = 2.08;
      const tip1 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4), goldMat);
      tip1.position.set(-0.18, 2.22, 0.18);
      const tip2 = tip1.clone();
      tip2.position.set(0, 2.26, 0.2);
      const tip3 = tip1.clone();
      tip3.position.set(0.18, 2.22, 0.18);
      accessoryGroup.add(band, tip1, tip2, tip3);
    } else if (type === 'helmet') {
      const shell = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.36, 0.64),
        new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.28, metalness: 0.85 }),
      );
      shell.position.set(0, 1.92, -0.02);
      const plume = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.52), new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.6 }));
      plume.position.set(0, 2.2, -0.04);
      accessoryGroup.add(shell, plume);
    } else if (type === 'wings') {
      const wMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', emissive: accentHex, emissiveIntensity: 0.2, roughness: 0.35 });
      const wL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.06), wMat);
      wL.position.set(-0.62, 1.25, -0.3);
      wL.rotation.set(0, -0.25, 0.25);
      const wR = wL.clone();
      wR.position.x = 0.62;
      wR.rotation.set(0, 0.25, -0.25);
      accessoryGroup.add(wL, wR);
    } else if (type === 'cape') {
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.05), new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.72 }));
      cape.position.set(0, 0.96, -0.36);
      cape.rotation.x = 0.14;
      accessoryGroup.add(cape);
    }
  };
  buildAccessory(cfg.avatarAccessory, cfg.avatarColor);

  // Arms
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.66, 0.24), shirtMat);
  leftArm.position.set(-0.46, 1.08, 0);
  leftArm.castShadow = true;
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 1.32, 0);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.66, 0.24), shirtMat);
  rArmMesh.position.y = -0.24;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  // Held crystal sword / multi-tool
  const toolSwing = new THREE.Group();
  toolSwing.position.set(0, -0.5, 0.16);
  const hilt = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.28, 0.1),
    new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.85 }),
  );
  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.12),
    new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.25, metalness: 0.88 }),
  );
  guard.position.set(0, 0.14, 0.08);
  guard.rotation.x = Math.PI / 2;
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.72, 0.06),
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.8,
    }),
  );
  blade.position.set(0, 0.18, 0.42);
  blade.rotation.x = Math.PI / 2;
  toolSwing.add(hilt, guard, blade);
  rightArm.add(toolSwing);
  body.add(rightArm);

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.7, 0.28), pantsMat);
  leftLeg.position.set(-0.17, 0.35, 0);
  leftLeg.castShadow = true;
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.17;
  body.add(leftLeg, rightLeg);

  // Remote player floating nameplate
  if (isRemote && cfg.username) {
    const tex = createNameplateTexture(cfg.username, cfg.avatarColor);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(2.2, 0.55, 1);
    sprite.position.y = 2.65;
    root.add(sprite);
  }

  return {
    root,
    body,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    toolSwing,
    applyColors: (next) => {
      skinMat.color.set(next.avatarSkin);
      shirtMat.color.set(next.avatarShirt);
      pantsMat.color.set(next.avatarPants);
      hairMat.color.set(next.avatarHair);
      accentMat.color.set(next.avatarColor);
      buildAccessory(next.avatarAccessory, next.avatarColor);
    },
  };
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  hpBarFill: THREE.Mesh;
  nameSprite: THREE.Sprite;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  leftArm?: THREE.Mesh;
  rightArm?: THREE.Mesh;
  leftLeg?: THREE.Mesh;
  rightLeg?: THREE.Mesh;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  ring?: THREE.Mesh;
}

const ENEMY_DISPLAY_NAMES: Record<EnemyKind, string> = {
  slime: 'Forest Bandit',
  golem: 'Iron Knight',
  sentinel: 'Amethyst Mage',
  drake: 'Ember Warlord',
};

export function buildEnemyRig(kind: EnemyKind, colorHex: string, customName?: string): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: THREE.Color[] = [];

  const registerMat = (m: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(m);
    baseColors.push(m.color.clone());
    return m;
  };

  // Distinct outfit & dress theme per enemy class!
  const outfit =
    kind === 'slime'
      ? {
          scale: 1.0,
          skin: '#E0AC69',
          shirt: '#15803D',
          pants: '#14532D',
          trim: '#22C55E',
          hair: '#1E293B',
          weaponColor: '#86EFAC',
          weaponKind: 'dagger' as const,
          hasHood: true,
          hasHelmet: false,
          hasCrown: false,
          hasCape: true,
          hasWings: false,
          hasHalo: false,
        }
      : kind === 'golem'
        ? {
            scale: 1.24,
            skin: '#C68642',
            shirt: '#475569',
            pants: '#1E293B',
            trim: '#DC2626',
            hair: '#0F172A',
            weaponColor: '#CBD5E1',
            weaponKind: 'sword' as const,
            hasHood: false,
            hasHelmet: true,
            hasCrown: false,
            hasCape: true,
            hasWings: false,
            hasHalo: false,
          }
        : kind === 'sentinel'
          ? {
              scale: 1.08,
              skin: '#F1C27D',
              shirt: '#6D28D9',
              pants: '#3B0764',
              trim: '#38BDF8',
              hair: '#1E1B4B',
              weaponColor: '#38BDF8',
              weaponKind: 'staff' as const,
              hasHood: true,
              hasHelmet: false,
              hasCrown: false,
              hasCape: false,
              hasWings: true,
              hasHalo: true,
            }
          : {
              scale: 1.36,
              skin: '#D29B6B',
              shirt: '#991B1B',
              pants: '#1C1917',
              trim: '#FACC15',
              hair: '#0F172A',
              weaponColor: '#FB923C',
              weaponKind: 'hammer' as const,
              hasHood: false,
              hasHelmet: false,
              hasCrown: true,
              hasCape: true,
              hasWings: true,
              hasHalo: false,
            };

  const skinMat = registerMat(new THREE.MeshStandardMaterial({ color: outfit.skin, roughness: 0.72 }));
  const shirtMat = registerMat(new THREE.MeshStandardMaterial({ color: outfit.shirt, roughness: 0.52, metalness: kind === 'golem' ? 0.55 : 0.15 }));
  const pantsMat = registerMat(new THREE.MeshStandardMaterial({ color: outfit.pants, roughness: 0.72 }));
  const trimMat = new THREE.MeshStandardMaterial({
    color: outfit.trim,
    emissive: outfit.trim,
    emissiveIntensity: kind === 'sentinel' || kind === 'drake' ? 0.35 : 0.1,
    roughness: 0.28,
    metalness: 0.65,
  });

  // Layered Avatar-Style Dressed Warrior Body
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.82, 0.42), shirtMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  body.add(torso);

  // Chest sash / belt / armor plate detail
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.46), trimMat);
  sash.position.y = 0.88;
  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.08), trimMat);
  emblem.position.set(0, 1.28, 0.24);
  body.add(sash, emblem);

  // Shoulder pauldrons
  const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.44), trimMat);
  pauldronL.position.set(-0.52, 1.54, 0);
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.52;
  body.add(pauldronL, pauldronR);

  // Head + Glowing hostile eyes
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.58), skinMat);
  head.position.y = 1.88;
  head.castShadow = true;
  const eyeMat = new THREE.MeshBasicMaterial({ color: kind === 'drake' ? '#FEF08A' : kind === 'sentinel' ? '#38BDF8' : '#FCA5A5' });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.05), eyeMat);
  eyeL.position.set(-0.14, 1.88, 0.29);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.14;
  body.add(head, eyeL, eyeR);

  // Distinct Headgear / Dress Accessory
  let wingL: THREE.Mesh | undefined;
  let wingR: THREE.Mesh | undefined;
  let ring: THREE.Mesh | undefined;

  if (outfit.hasHood) {
    const hoodMat = new THREE.MeshStandardMaterial({ color: outfit.shirt, roughness: 0.72 });
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.3, 0.66), hoodMat);
    hood.position.set(0, 2.08, -0.02);
    const backHood = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.48, 0.14), hoodMat);
    backHood.position.set(0, 1.9, -0.32);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.12), trimMat);
    visor.position.set(0, 1.95, 0.27);
    body.add(hood, backHood, visor);
  }
  if (outfit.hasHelmet) {
    const helmMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.24, metalness: 0.88 });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.68), helmMat);
    shell.position.set(0, 2.06, -0.01);
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.56), trimMat);
    plume.position.set(0, 2.34, -0.04);
    body.add(shell, plume);
  }
  if (outfit.hasCrown) {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FACC15', emissive: '#D97706', emissiveIntensity: 0.35, metalness: 0.9, roughness: 0.2 });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.62), goldMat);
    band.position.y = 2.24;
    for (const ox of [-0.2, 0, 0.2]) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 4), goldMat);
      tip.position.set(ox, 2.42, 0.22);
      body.add(tip);
    }
    body.add(band);
  }
  if (outfit.hasCape) {
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 1.05, 0.06),
      new THREE.MeshStandardMaterial({ color: outfit.trim, roughness: 0.65 }),
    );
    cape.position.set(0, 1.04, -0.28);
    cape.rotation.x = 0.18;
    body.add(cape);
  }
  if (outfit.hasWings) {
    const wMat = new THREE.MeshStandardMaterial({
      color: kind === 'drake' ? '#7C2D12' : '#E0F2FE',
      emissive: outfit.trim,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    wingL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.07), wMat);
    wingL.position.set(-0.66, 1.38, -0.26);
    wingL.rotation.set(0, -0.25, 0.28);
    wingR = wingL.clone();
    wingR.position.x = 0.66;
    wingR.rotation.set(0, 0.25, -0.28);
    body.add(wingL, wingR);
  }
  if (outfit.hasHalo) {
    ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.055, 6, 20),
      new THREE.MeshBasicMaterial({ color: '#38BDF8' }),
    );
    ring.position.y = 1.6;
    ring.rotation.x = Math.PI / 2;
    body.add(ring);
  }

  // Arms & Held Weapon
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.26), shirtMat);
  leftArm.position.set(-0.52, 1.16, 0);
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.26), shirtMat);
  rightArm.position.set(0.52, 1.16, 0.06);
  rightArm.rotation.x = -0.35;
  rightArm.castShadow = true;

  const wMat = new THREE.MeshStandardMaterial({
    color: outfit.weaponColor,
    emissive: outfit.weaponColor,
    emissiveIntensity: kind === 'sentinel' || kind === 'drake' ? 0.5 : 0.12,
    metalness: 0.65,
    roughness: 0.2,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.85 });
  const wHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.08), handleMat);
  wHandle.position.set(0, -0.32, 0.22);
  wHandle.rotation.x = Math.PI / 2;
  rightArm.add(wHandle);

  if (outfit.weaponKind === 'hammer') {
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.56), wMat);
    headMesh.position.set(0, -0.32, 0.62);
    rightArm.add(headMesh);
  } else if (outfit.weaponKind === 'staff') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6), handleMat);
    rod.position.set(0, 0.05, 0.26);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), wMat);
    orb.position.set(0, 0.78, 0.26);
    rightArm.add(rod, orb);
  } else {
    const bladeLen = outfit.weaponKind === 'dagger' ? 0.58 : 1.05;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, bladeLen), wMat);
    blade.position.set(0, -0.32, 0.34 + bladeLen * 0.45);
    rightArm.add(blade);
  }

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.76, 0.3), pantsMat);
  leftLeg.position.set(-0.2, 0.38, 0);
  leftLeg.castShadow = true;
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.2;

  body.add(leftArm, rightArm, leftLeg, rightLeg);
  body.scale.setScalar(outfit.scale);

  // Crisp Avatar-style floating nameplate above dressed enemy
  const barY = 2.65 * outfit.scale;
  const accentHex = colorHex || outfit.trim;
  const labelTex = createNameplateTexture(customName ?? ENEMY_DISPLAY_NAMES[kind], accentHex);
  const nameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, transparent: true }));
  nameSprite.scale.set(2.4, 0.56, 1);
  nameSprite.position.y = barY + 0.48;
  root.add(nameSprite);

  // Clean framed HP bar beneath nameplate
  const barBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 0.2),
    new THREE.MeshBasicMaterial({ color: '#0F172A', side: THREE.DoubleSide }),
  );
  barBg.position.y = barY;
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.12),
    new THREE.MeshBasicMaterial({ color: '#EF4444', side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, barY, 0.01);
  root.add(barBg, hpBarFill);

  return {
    root,
    body,
    hpBarFill,
    nameSprite,
    hitFlashMaterials,
    baseColors,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    wingL,
    wingR,
    ring,
  };
}

export interface AnimalRig {
  root: THREE.Group;
  hpBarFill: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  legs: THREE.Mesh[];
}

export function buildAnimalRig(kind: AnimalKind): AnimalRig {
  const root = new THREE.Group();
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: THREE.Color[] = [];
  const legs: THREE.Mesh[] = [];

  const registerMat = (m: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(m);
    baseColors.push(m.color.clone());
    return m;
  };

  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.2 });

  if (kind === 'deer') {
    const coat = registerMat(new THREE.MeshStandardMaterial({ color: '#9C6B3F', roughness: 0.85 }));
    const belly = new THREE.MeshStandardMaterial({ color: '#E6CCB2', roughness: 0.88 });
    const antlerMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.58, 1.15), coat);
    body.position.y = 0.95;
    body.castShadow = true;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.28), coat);
    neck.position.set(0, 1.38, 0.44);
    neck.rotation.x = 0.22;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.52), coat);
    head.position.set(0, 1.66, 0.62);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), eyeMat);
    nose.position.set(0, 1.62, 0.9);
    const antL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.06), antlerMat);
    antL.position.set(-0.16, 1.94, 0.48);
    antL.rotation.z = 0.35;
    const antR = antL.clone();
    antR.position.x = 0.16;
    antR.rotation.z = -0.35;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.2), belly);
    tail.position.set(0, 1.05, -0.62);
    root.add(body, neck, head, nose, antL, antR, tail);
    for (const [lx, lz] of [[-0.22, 0.38], [0.22, 0.38], [-0.22, -0.38], [0.22, -0.38]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.14), coat);
      leg.position.set(lx, 0.36, lz);
      leg.castShadow = true;
      legs.push(leg);
      root.add(leg);
    }
  } else if (kind === 'boar') {
    const hide = registerMat(new THREE.MeshStandardMaterial({ color: '#5A3E31', roughness: 0.92 }));
    const tuskMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.66, 1.1), hide);
    body.position.y = 0.66;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.48), hide);
    head.position.set(0, 0.7, 0.66);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.16), new THREE.MeshStandardMaterial({ color: '#D69E8E', roughness: 0.75 }));
    snout.position.set(0, 0.6, 0.94);
    const tL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), tuskMat);
    tL.position.set(-0.18, 0.62, 0.96);
    tL.rotation.x = Math.PI / 2.6;
    const tR = tL.clone();
    tR.position.x = 0.18;
    root.add(body, head, snout, tL, tR);
    for (const [lx, lz] of [[-0.25, 0.34], [0.25, 0.34], [-0.25, -0.34], [0.25, -0.34]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.18), hide);
      leg.position.set(lx, 0.19, lz);
      leg.castShadow = true;
      legs.push(leg);
      root.add(leg);
    }
  } else if (kind === 'sheep') {
    const wool = registerMat(new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.96 }));
    const face = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.74, 1.05), wool);
    body.position.y = 0.82;
    body.castShadow = true;
    const puff = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.86), wool);
    puff.position.y = 1.24;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, 0.44), face);
    head.position.set(0, 0.96, 0.64);
    root.add(body, puff, head);
    for (const [lx, lz] of [[-0.24, 0.32], [0.24, 0.32], [-0.24, -0.32], [0.24, -0.32]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.16), face);
      leg.position.set(lx, 0.24, lz);
      leg.castShadow = true;
      legs.push(leg);
      root.add(leg);
    }
  } else {
    // Chicken
    const feather = registerMat(new THREE.MeshStandardMaterial({ color: '#FFFDF7', roughness: 0.8 }));
    const combMat = new THREE.MeshStandardMaterial({ color: '#E11D48', roughness: 0.5 });
    const beakMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.56), feather);
    body.position.y = 0.44;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), feather);
    head.position.set(0, 0.74, 0.22);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.2), combMat);
    comb.position.set(0, 0.94, 0.22);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.14), beakMat);
    beak.position.set(0, 0.72, 0.4);
    root.add(body, head, comb, beak);
    for (const lx of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.07), beakMat);
      leg.position.set(lx, 0.12, 0);
      legs.push(leg);
      root.add(leg);
    }
  }

  // Mini green/amber wildlife HP bar above animal
  const barY = kind === 'deer' ? 2.3 : kind === 'chicken' ? 1.25 : 1.72;
  const barBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.11),
    new THREE.MeshBasicMaterial({ color: '#0F172A', side: THREE.DoubleSide }),
  );
  barBg.position.y = barY;
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.07),
    new THREE.MeshBasicMaterial({ color: '#22C55E', side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, barY, 0.01);
  root.add(barBg, hpBarFill);

  return { root, hpBarFill, hitFlashMaterials, baseColors, legs };
}

export function buildForageNodeMesh(kind: ForageKind): THREE.Group {
  const root = new THREE.Group();

  // Subtle glowing base ring so players clearly spot herbs & ingredients
  const ringColor =
    kind === 'healing_herb' ? '#22C55E' :
    kind === 'honey_drop' ? '#FACC15' :
    kind === 'wild_garlic' ? '#E2E8F0' :
    kind === 'berry' ? '#F43F5E' : '#FB923C';

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 18),
    new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide, transparent: true, opacity: 0.5 }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  root.add(halo);

  if (kind === 'healing_herb') {
    const stemMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.7 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#4ADE80',
      emissive: '#16A34A',
      emissiveIntensity: 0.55,
      roughness: 0.4,
    });
    const tipMat = new THREE.MeshBasicMaterial({ color: '#BBF7D0' });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 5), leafMat);
      leaf.position.set(Math.cos(a) * 0.16, 0.28, Math.sin(a) * 0.16);
      leaf.rotation.z = -Math.cos(a) * 0.48;
      leaf.rotation.x = Math.sin(a) * 0.48;
      leaf.castShadow = true;
      root.add(leaf);
    }
    const centerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.52, 6), stemMat);
    centerStem.position.y = 0.26;
    const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), tipMat);
    bloom.position.y = 0.62;
    root.add(centerStem, bloom);
  } else if (kind === 'wild_garlic') {
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.65 });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#4D7C0F', roughness: 0.7 });
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 0.22;
      const oz = i === 1 ? -0.1 : 0.12;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), bulbMat);
      bulb.scale.set(1, 0.85, 1);
      bulb.position.set(ox, 0.13, oz);
      bulb.castShadow = true;
      const stem = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.52, 5), stemMat);
      stem.position.set(ox, 0.42, oz);
      root.add(bulb, stem);
    }
  } else if (kind === 'honey_drop') {
    const combMat = new THREE.MeshPhysicalMaterial({
      color: '#F59E0B',
      emissive: '#D97706',
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.15,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.9 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.46, 6), postMat);
    post.position.y = 0.23;
    const comb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), combMat);
    comb.position.y = 0.54;
    comb.scale.set(1, 1.15, 0.9);
    comb.castShadow = true;
    root.add(post, comb);
  } else if (kind === 'berry') {
    const bushMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85, flatShading: true });
    const berryMat = new THREE.MeshStandardMaterial({
      color: '#F43F5E',
      emissive: '#E11D48',
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), bushMat);
    bush.position.y = 0.3;
    bush.castShadow = true;
    root.add(bush);
    const offsets: Array<[number, number, number]> = [
      [0.24, 0.44, 0.18], [-0.22, 0.42, 0.2], [0.05, 0.56, -0.18], [-0.14, 0.34, -0.26], [0.22, 0.28, -0.18],
    ];
    for (const [bx, by, bz] of offsets) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), berryMat);
      b.position.set(bx, by, bz);
      root.add(b);
    }
  } else if (kind === 'glow_crystal') {
    const glowMat = new THREE.MeshPhysicalMaterial({
      color: '#7DD3FC',
      emissive: '#0EA5E9',
      emissiveIntensity: 1.6,
      roughness: 0.06,
      metalness: 0.25,
      clearcoat: 1.0,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
    core.scale.set(0.8, 1.55, 0.8);
    core.position.y = 0.62;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.03, 6, 18),
      new THREE.MeshBasicMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.8 }),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.62;
    root.add(core, halo);
  } else {
    // mushroom
    const stalkMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.85 });
    const capMat = new THREE.MeshStandardMaterial({
      color: '#EA580C',
      emissive: '#C2410C',
      emissiveIntensity: 0.25,
      roughness: 0.55,
    });
    for (const [ox, oz, s] of [[0, 0, 1.0], [0.24, 0.16, 0.65], [-0.2, 0.18, 0.55]] as const) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.1 * s, 0.32 * s, 7), stalkMat);
      stalk.position.set(ox, 0.16 * s, oz);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
      cap.position.set(ox, 0.28 * s, oz);
      cap.castShadow = true;
      root.add(stalk, cap);
    }
  }

  return root;
}

function createAwningTexture(mainColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const stripes = 8;
  const sw = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? mainColor : '#F8FAFC';
    ctx.fillRect(i * sw, 0, sw, canvas.height);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, canvas.height - 8, canvas.width, 8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createShopStallMesh(shop: VillageShopDef): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.88 });
  const counterMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.78 });
  const awningMat = new THREE.MeshStandardMaterial({
    map: createAwningTexture(shop.awningColor),
    roughness: 0.72,
  });

  // Floor deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 2.8), new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.9 }));
  deck.position.y = 0.08;
  deck.receiveShadow = true;
  group.add(deck);

  // 4 corner timber posts
  for (const [px, pz] of [[-1.7, -1.15], [1.7, -1.15], [-1.7, 1.15], [1.7, 1.15]]) {
    const h = pz > 0 ? 2.65 : 2.95;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), woodMat);
    post.position.set(px, h / 2 + 0.12, pz);
    post.castShadow = true;
    group.add(post);
  }

  // Front wooden shop counter (+Z side faces customer)
  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.92, 0.65), woodMat);
  counterBody.position.set(0, 0.6, 0.98);
  counterBody.castShadow = true;
  counterBody.receiveShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.14, 0.82), counterMat);
  counterTop.position.set(0, 1.08, 0.98);
  counterTop.castShadow = true;
  group.add(counterBody, counterTop);

  // Striped sloped awning roof
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.14, 3.15), awningMat);
  awning.position.set(0, 2.88, 0.08);
  awning.rotation.x = 0.15;
  awning.castShadow = true;
  group.add(awning);

  // Hanging glowing shop lantern on front right corner
  const lanternBulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.38, 0.32),
    new THREE.MeshBasicMaterial({ color: shop.id === 'lights' ? '#FDE047' : shop.accentHex }),
  );
  lanternBulb.position.set(1.58, 2.38, 1.35);
  const lanternWire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 4), woodMat);
  lanternWire.position.set(1.58, 2.66, 1.35);
  group.add(lanternBulb, lanternWire);

  // Display goods on the counter unique to each shop
  if (shop.id === 'lights') {
    for (const lx of [-0.9, 0, 0.9]) {
      const l = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: lx === 0 ? '#38BDF8' : '#FDE047' }),
      );
      l.position.set(lx, 1.38, 0.98);
      group.add(l);
    }
  } else if (shop.id === 'blacksmith') {
    const anvil = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.32, 0.34),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.9, roughness: 0.3 }),
    );
    anvil.position.set(-0.6, 1.3, 0.98);
    const ingot = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.18),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', metalness: 0.85, roughness: 0.25 }),
    );
    ingot.position.set(0.6, 1.22, 0.98);
    group.add(anvil, ingot);
  } else if (shop.id === 'market') {
    const colors = ['#E11D48', '#22C55E', '#FACC15'];
    colors.forEach((c, i) => {
      const basket = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.22, 0),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }),
      );
      basket.position.set((i - 1) * 0.85, 1.32, 0.98);
      group.add(basket);
    });
  } else {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: '#7C8594', roughness: 0.9 }));
    b1.position.set(-0.7, 1.35, 0.98);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: '#B85442', roughness: 0.85 }));
    b2.position.set(0.0, 1.35, 0.98);
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: '#7DD3FC', transparent: true, opacity: 0.7 }));
    b3.position.set(0.7, 1.35, 0.98);
    group.add(b1, b2, b3);
  }

  // Ground interaction highlight ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.32, 32),
    new THREE.MeshBasicMaterial({
      color: shop.accentHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.04, 1.25);
  group.add(ring);

  // Floating Shop Title Nameplate
  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createNameplateTexture(shop.shopName, shop.accentHex),
      transparent: true,
      depthTest: false,
    }),
  );
  label.position.set(0, 3.65, 0);
  label.scale.set(3.2, 0.62, 1);
  group.add(label);

  return group;
}


