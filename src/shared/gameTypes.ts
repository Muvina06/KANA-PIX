export type BiomeId = 'meadow' | 'crystal' | 'desert' | 'sunset' | 'arctic';

export type ObjectType =
  | 'grass_block'
  | 'stone_block'
  | 'dirt_block'
  | 'wood_plank'
  | 'brick_block'
  | 'glass_block'
  | 'gold_block'
  | 'crystal_block'
  | 'iron_ore'
  | 'emerald_ore'
  | 'diamond_ore'
  | 'lava_block'
  | 'water_block'
  | 'tree'
  | 'boulder'
  | 'flower'
  | 'bush'
  | 'mushroom'
  | 'pillar'
  | 'crate'
  | 'lantern'
  | 'gem_node'
  | 'torch'
  | 'oak_block'
  | 'campfire'
  | 'safe_beacon'
  | 'pit_hole'
  | 'raw_meat'
  | 'cooked_roast'
  | 'berry'
  | 'healing_herb'
  | 'wild_garlic'
  | 'honey_drop'
  | 'herb_tea'
  | 'berry_stew'
  | 'forest_soup'
  | 'cooking_station'
  | 'crafting_station'
  | 'wooden_sword'
  | 'stone_axe'
  | 'iron_sword'
  | 'emerald_spear'
  | 'crystal_blade'
  | 'diamond_greatsword'
  | 'ember_hammer'
  | 'glow_torch'
  | 'sun_lamp'
  | 'glow_crystal'
  | 'ranger_tunic'
  | 'knight_plate'
  | 'mage_robe'
  | 'warlord_armor';

export type AccessoryType = 'none' | 'visor' | 'crown' | 'helmet' | 'wings' | 'cape';

export type EnemyKind = 'slime' | 'golem' | 'sentinel' | 'drake';

export type AnimalKind = 'deer' | 'boar' | 'chicken' | 'sheep';

export type ForageKind = 'healing_herb' | 'wild_garlic' | 'honey_drop' | 'berry' | 'mushroom' | 'glow_crystal';

export const SOLID_COLLIDER_TYPES = new Set<ObjectType>([
  'grass_block',
  'stone_block',
  'dirt_block',
  'wood_plank',
  'brick_block',
  'glass_block',
  'gold_block',
  'crystal_block',
  'iron_ore',
  'emerald_ore',
  'diamond_ore',
  'lava_block',
  'oak_block',
  'crate',
  'pillar',
  'boulder',
  'cooking_station',
  'crafting_station',
]);

export const SAFE_ZONE_TYPES = new Set<ObjectType>(['safe_beacon', 'campfire']);

export const FOOD_ITEMS: Record<
  string,
  {
    label: string;
    hpRestore: number;
    hungerRestore: number;
    color: string;
    pantryGroup: 'herb' | 'ingredient' | 'cooked';
  }
> = {
  healing_herb: { label: 'Glowleaf Herb', hpRestore: 30, hungerRestore: 4, color: '#22C55E', pantryGroup: 'herb' },
  herb_tea: { label: 'Herbal Tea', hpRestore: 58, hungerRestore: 18, color: '#14B8A6', pantryGroup: 'cooked' },
  berry: { label: 'Wild Berry', hpRestore: 12, hungerRestore: 18, color: '#E11D48', pantryGroup: 'ingredient' },
  mushroom: { label: 'Forest Mushroom', hpRestore: 10, hungerRestore: 15, color: '#F97316', pantryGroup: 'ingredient' },
  wild_garlic: { label: 'Wild Garlic', hpRestore: 6, hungerRestore: 10, color: '#E2E8F0', pantryGroup: 'ingredient' },
  honey_drop: { label: 'Golden Honey', hpRestore: 18, hungerRestore: 24, color: '#FACC15', pantryGroup: 'ingredient' },
  raw_meat: { label: 'Raw Meat', hpRestore: 18, hungerRestore: 28, color: '#B45309', pantryGroup: 'ingredient' },
  cooked_roast: { label: 'Prime Feast', hpRestore: 48, hungerRestore: 58, color: '#D97706', pantryGroup: 'cooked' },
  berry_stew: { label: 'Berry Stew', hpRestore: 36, hungerRestore: 48, color: '#EC4899', pantryGroup: 'cooked' },
  forest_soup: { label: 'Forest Soup', hpRestore: 68, hungerRestore: 65, color: '#10B981', pantryGroup: 'cooked' },
};

export const PANTRY_ITEM_TYPES = new Set<string>(Object.keys(FOOD_ITEMS));

export interface CookingRecipe {
  id: string;
  label: string;
  resultType: ObjectType;
  color: string;
  hpRestore: number;
  hungerRestore: number;
  description: string;
  ingredients: Array<{ itemType: ObjectType; label: string; qty: number }>;
}

export const COOKING_RECIPES: CookingRecipe[] = [
  {
    id: 'herb_tea',
    label: 'Herbal Tea',
    resultType: 'herb_tea',
    color: '#14B8A6',
    hpRestore: 58,
    hungerRestore: 18,
    description: 'Brew healing herbs for strong HP recovery.',
    ingredients: [
      { itemType: 'healing_herb', label: 'Glowleaf Herb', qty: 2 },
    ],
  },
  {
    id: 'cooked_roast',
    label: 'Prime Feast',
    resultType: 'cooked_roast',
    color: '#D97706',
    hpRestore: 48,
    hungerRestore: 58,
    description: 'Savory campfire roast seasoned with wild garlic.',
    ingredients: [
      { itemType: 'raw_meat', label: 'Raw Meat', qty: 1 },
      { itemType: 'wild_garlic', label: 'Wild Garlic', qty: 1 },
    ],
  },
  {
    id: 'berry_stew',
    label: 'Berry Stew',
    resultType: 'berry_stew',
    color: '#EC4899',
    hpRestore: 36,
    hungerRestore: 48,
    description: 'Sweet warm bowl made from berries & honey.',
    ingredients: [
      { itemType: 'berry', label: 'Wild Berry', qty: 2 },
      { itemType: 'honey_drop', label: 'Golden Honey', qty: 1 },
    ],
  },
  {
    id: 'forest_soup',
    label: 'Forest Soup',
    resultType: 'forest_soup',
    color: '#10B981',
    hpRestore: 68,
    hungerRestore: 65,
    description: 'Full healing & stamina soup from the wild.',
    ingredients: [
      { itemType: 'healing_herb', label: 'Glowleaf Herb', qty: 1 },
      { itemType: 'mushroom', label: 'Forest Mushroom', qty: 1 },
      { itemType: 'wild_garlic', label: 'Wild Garlic', qty: 1 },
    ],
  },
];

export interface WeaponDef {
  type: ObjectType;
  label: string;
  tier: string;
  damage: number;
  range: number;
  color: string;
  description: string;
  ingredients: Array<{ itemType: ObjectType; label: string; qty: number }>;
}

export const WEAPON_RECIPES: WeaponDef[] = [
  {
    type: 'wooden_sword',
    label: 'Oak Blade',
    tier: 'Starter',
    damage: 28,
    range: 4.1,
    color: '#B57B45',
    description: 'Light wooden sword carved for close duels.',
    ingredients: [{ itemType: 'wood_plank', label: 'Oak Plank', qty: 2 }],
  },
  {
    type: 'stone_axe',
    label: 'Stone Battle Axe',
    tier: 'Common',
    damage: 36,
    range: 4.2,
    color: '#94A3B8',
    description: 'Heavy stone edge built to crack golem armor.',
    ingredients: [
      { itemType: 'stone_block', label: 'Stone Block', qty: 3 },
      { itemType: 'wood_plank', label: 'Oak Plank', qty: 1 },
    ],
  },
  {
    type: 'iron_sword',
    label: 'Iron Knight Sword',
    tier: 'Uncommon',
    damage: 46,
    range: 4.4,
    color: '#CBD5E1',
    description: 'Balanced forged steel blade with crisp reach.',
    ingredients: [
      { itemType: 'iron_ore', label: 'Iron Ore', qty: 2 },
      { itemType: 'wood_plank', label: 'Oak Plank', qty: 1 },
    ],
  },
  {
    type: 'emerald_spear',
    label: 'Emerald Halberd',
    tier: 'Rare',
    damage: 56,
    range: 5.0,
    color: '#10B981',
    description: 'Long emerald-tipped polearm for safe close sweeps.',
    ingredients: [
      { itemType: 'emerald_ore', label: 'Emerald Ore', qty: 2 },
      { itemType: 'iron_ore', label: 'Iron Ore', qty: 1 },
    ],
  },
  {
    type: 'crystal_blade',
    label: 'Crystal Katana',
    tier: 'Epic',
    damage: 66,
    range: 4.6,
    color: '#A855F7',
    description: 'Razor-sharp amethyst katana humming with energy.',
    ingredients: [
      { itemType: 'crystal_block', label: 'Crystal', qty: 2 },
      { itemType: 'gold_block', label: 'Gold Block', qty: 1 },
    ],
  },
  {
    type: 'diamond_greatsword',
    label: 'Diamond Greatsword',
    tier: 'Legendary',
    damage: 80,
    range: 4.9,
    color: '#38BDF8',
    description: 'Massive forged diamond blade that shatters bosses.',
    ingredients: [
      { itemType: 'diamond_ore', label: 'Diamond Ore', qty: 2 },
      { itemType: 'iron_ore', label: 'Iron Ore', qty: 2 },
    ],
  },
  {
    type: 'ember_hammer',
    label: 'Ember War Hammer',
    tier: 'Mythic',
    damage: 96,
    range: 5.2,
    color: '#F97316',
    description: 'Volcanic mythic hammer forged from rare gems.',
    ingredients: [
      { itemType: 'diamond_ore', label: 'Diamond Ore', qty: 2 },
      { itemType: 'emerald_ore', label: 'Emerald Ore', qty: 2 },
      { itemType: 'gold_block', label: 'Gold Block', qty: 1 },
    ],
  },
];

export const WEAPON_TYPE_SET = new Set<string>(WEAPON_RECIPES.map((w) => w.type));
export const WEAPON_MAP: Record<string, WeaponDef> = Object.fromEntries(
  WEAPON_RECIPES.map((w) => [w.type, w]),
);

export interface OutfitDef {
  type: ObjectType;
  label: string;
  tier: string;
  color: string;
  avatarColor: string;
  avatarShirt: string;
  avatarPants: string;
  avatarHair: string;
  avatarAccessory: AccessoryType;
  sourceEnemy: string;
  description: string;
}

export const OUTFIT_ITEMS: OutfitDef[] = [
  {
    type: 'ranger_tunic',
    label: 'Ranger Dress',
    tier: 'Uncommon',
    color: '#16A34A',
    avatarColor: '#22C55E',
    avatarShirt: '#15803D',
    avatarPants: '#14532D',
    avatarHair: '#3B2A1E',
    avatarAccessory: 'visor',
    sourceEnemy: 'Forest Bandit',
    description: 'Emerald forest scout tunic with glowing visor.',
  },
  {
    type: 'knight_plate',
    label: 'Knight Armor Dress',
    tier: 'Rare',
    color: '#64748B',
    avatarColor: '#DC2626',
    avatarShirt: '#475569',
    avatarPants: '#1E293B',
    avatarHair: '#0F172A',
    avatarAccessory: 'helmet',
    sourceEnemy: 'Iron Knight',
    description: 'Heavy forged steel plate armor with plumed helmet.',
  },
  {
    type: 'mage_robe',
    label: 'Amethyst Mage Dress',
    tier: 'Epic',
    color: '#7C3AED',
    avatarColor: '#38BDF8',
    avatarShirt: '#6D28D9',
    avatarPants: '#3B0764',
    avatarHair: '#1E1B4B',
    avatarAccessory: 'wings',
    sourceEnemy: 'Amethyst Mage',
    description: 'Royal violet robe paired with glowing sky wings.',
  },
  {
    type: 'warlord_armor',
    label: 'Royal Warlord Dress',
    tier: 'Mythic',
    color: '#EAB308',
    avatarColor: '#F59E0B',
    avatarShirt: '#991B1B',
    avatarPants: '#1C1917',
    avatarHair: '#0F172A',
    avatarAccessory: 'crown',
    sourceEnemy: 'Ember Warlord',
    description: 'Crimson & gold royal armor topped with a gold crown.',
  },
];

export const OUTFIT_TYPE_SET = new Set<string>(OUTFIT_ITEMS.map((o) => o.type));
export const OUTFIT_MAP: Record<string, OutfitDef> = Object.fromEntries(
  OUTFIT_ITEMS.map((o) => [o.type, o]),
);

export type CameraViewMode = 'third_person' | 'first_person' | 'isometric' | 'drone';

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  tagline: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  groundBase: string;
  groundHigh: string;
  groundLow: string;
  accent: string;
  treeLeaf: string;
  waterColor: string;
  imageUrl?: string;
}

export const BIOMES: Record<BiomeId, BiomeDefinition> = {
  meadow: {
    id: 'meadow',
    name: 'Emerald Valley',
    tagline: 'Rolling green hills, oak groves, and sunlit streams',
    skyTop: '#3B82C4',
    skyHorizon: '#CFE8F7',
    fogColor: '#C9E4F5',
    groundBase: '#4E9A47',
    groundHigh: '#7AB65B',
    groundLow: '#C8B07B',
    accent: '#2B7A3E',
    treeLeaf: '#3E8E3E',
    waterColor: '#2B9CD8',
  },
  crystal: {
    id: 'crystal',
    name: 'Crystal Peaks',
    tagline: 'Amethyst spires, cobalt ridges, and alpine meadows',
    skyTop: '#35519E',
    skyHorizon: '#D4DCF7',
    fogColor: '#CED6F0',
    groundBase: '#6E7F91',
    groundHigh: '#9CB0C4',
    groundLow: '#4F6272',
    accent: '#6D28D9',
    treeLeaf: '#386E82',
    waterColor: '#4F86C6',
  },
  desert: {
    id: 'desert',
    name: 'Sunstone Oasis',
    tagline: 'Warm sandstone mesas, palm pools, and gold ruins',
    skyTop: '#2E7CC9',
    skyHorizon: '#F4DFB8',
    fogColor: '#EFE0C4',
    groundBase: '#D9A760',
    groundHigh: '#C67B48',
    groundLow: '#E7C888',
    accent: '#B45309',
    treeLeaf: '#5C913B',
    waterColor: '#22A6B3',
  },
  sunset: {
    id: 'sunset',
    name: 'Amber Highlands',
    tagline: 'Golden canyon plateaus under crimson dusk skies',
    skyTop: '#3A3A70',
    skyHorizon: '#F2A374',
    fogColor: '#E5A282',
    groundBase: '#9E6240',
    groundHigh: '#C47E52',
    groundLow: '#6E4C3C',
    accent: '#C2410C',
    treeLeaf: '#B85A34',
    waterColor: '#3B6E8C',
  },
  arctic: {
    id: 'arctic',
    name: 'Frostfield Basin',
    tagline: 'Crisp snowfields, glacial cliffs, and ice lanterns',
    skyTop: '#3A6FA3',
    skyHorizon: '#E2EFF8',
    fogColor: '#DCEBF5',
    groundBase: '#DCE7F0',
    groundHigh: '#F2F7FB',
    groundLow: '#93B4CC',
    accent: '#0369A1',
    treeLeaf: '#2E6A6E',
    waterColor: '#3885B5',
  },
};

export const BIOME_LIST: BiomeDefinition[] = Object.values(BIOMES);

export interface BlockCatalogItem {
  type: ObjectType;
  label: string;
  defaultColor: string;
  category: 'block' | 'prop' | 'glow';
  roughness: number;
  metalness: number;
  xpValue: number;
}

export const BLOCK_CATALOG: BlockCatalogItem[] = [
  { type: 'grass_block', label: 'Grass Block', defaultColor: '#56A34A', category: 'block', roughness: 0.85, metalness: 0.0, xpValue: 5 },
  { type: 'stone_block', label: 'Stone Block', defaultColor: '#7C8594', category: 'block', roughness: 0.9, metalness: 0.05, xpValue: 6 },
  { type: 'wood_plank', label: 'Oak Plank', defaultColor: '#B57B45', category: 'block', roughness: 0.78, metalness: 0.0, xpValue: 5 },
  { type: 'brick_block', label: 'Brick Block', defaultColor: '#B85442', category: 'block', roughness: 0.82, metalness: 0.0, xpValue: 8 },
  { type: 'glass_block', label: 'Clear Glass', defaultColor: '#7DD3FC', category: 'glow', roughness: 0.08, metalness: 0.1, xpValue: 10 },
  { type: 'gold_block', label: 'Gold Block', defaultColor: '#EAB308', category: 'block', roughness: 0.25, metalness: 0.88, xpValue: 18 },
  { type: 'crystal_block', label: 'Crystal', defaultColor: '#8B5CF6', category: 'glow', roughness: 0.15, metalness: 0.25, xpValue: 16 },
  { type: 'lantern', label: 'Lantern', defaultColor: '#F59E0B', category: 'glow', roughness: 0.35, metalness: 0.4, xpValue: 12 },
  { type: 'glow_torch', label: 'Glow Torch', defaultColor: '#FB923C', category: 'glow', roughness: 0.55, metalness: 0.1, xpValue: 10 },
  { type: 'sun_lamp', label: 'Sun Lamp', defaultColor: '#FDE047', category: 'glow', roughness: 0.18, metalness: 0.55, xpValue: 18 },
  { type: 'glow_crystal', label: 'Light Crystal', defaultColor: '#38BDF8', category: 'glow', roughness: 0.12, metalness: 0.35, xpValue: 20 },
  { type: 'pillar', label: 'Pillar', defaultColor: '#CBD5E1', category: 'prop', roughness: 0.72, metalness: 0.1, xpValue: 9 },
  { type: 'crate', label: 'Crate', defaultColor: '#A16207', category: 'prop', roughness: 0.82, metalness: 0.0, xpValue: 10 },
  { type: 'tree', label: 'Oak Tree', defaultColor: '#3E8E3E', category: 'prop', roughness: 0.88, metalness: 0.0, xpValue: 12 },
  { type: 'lava_block', label: 'Ember Block', defaultColor: '#EA580C', category: 'glow', roughness: 0.45, metalness: 0.05, xpValue: 14 },
  { type: 'dirt_block', label: 'Dirt Block', defaultColor: '#8B5E3C', category: 'block', roughness: 0.94, metalness: 0.0, xpValue: 4 },
  { type: 'iron_ore', label: 'Iron Ore', defaultColor: '#94A3B8', category: 'block', roughness: 0.55, metalness: 0.65, xpValue: 16 },
  { type: 'emerald_ore', label: 'Emerald Ore', defaultColor: '#10B981', category: 'glow', roughness: 0.35, metalness: 0.35, xpValue: 22 },
  { type: 'diamond_ore', label: 'Diamond Ore', defaultColor: '#38BDF8', category: 'glow', roughness: 0.16, metalness: 0.5, xpValue: 30 },
  { type: 'campfire', label: 'Campfire', defaultColor: '#F97316', category: 'glow', roughness: 0.5, metalness: 0.05, xpValue: 18 },
  { type: 'safe_beacon', label: 'Safe Beacon', defaultColor: '#10B981', category: 'glow', roughness: 0.2, metalness: 0.45, xpValue: 25 },
];

export const BUILD_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'Cobalt', hex: '#2563EB' },
  { name: 'Emerald', hex: '#16A34A' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Crimson', hex: '#DC2626' },
  { name: 'Amethyst', hex: '#7C3AED' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Coral', hex: '#F97316' },
  { name: 'Rose', hex: '#E11D48' },
  { name: 'Sky', hex: '#0EA5E9' },
  { name: 'Sand', hex: '#D6B98C' },
  { name: 'Slate', hex: '#475569' },
  { name: 'Ivory', hex: '#F1F5F9' },
  { name: 'Obsidian', hex: '#1E293B' },
  { name: 'Lime', hex: '#65A30D' },
  { name: 'Gold', hex: '#EAB308' },
  { name: 'Oak', hex: '#9A6338' },
];

export const AVATAR_ACCESSORIES: Array<{ id: AccessoryType; label: string }> = [
  { id: 'none', label: 'Classic' },
  { id: 'visor', label: 'Scout Visor' },
  { id: 'crown', label: 'Gold Crown' },
  { id: 'helmet', label: 'Knight Helm' },
  { id: 'wings', label: 'Sky Wings' },
  { id: 'cape', label: 'Hero Cape' },
];

export interface UserProfile {
  id: number;
  uid: string;
  username: string;
  email: string;
  authProvider: string;
  avatarColor: string;
  avatarShirt: string;
  avatarPants: string;
  avatarHair: string;
  avatarSkin: string;
  avatarAccessory: AccessoryType;
  avatarBio: string;
  level: number;
  xp: number;
  score: number;
  enemiesDefeated: number;
  blocksPlaced: number;
  blocksMined: number;
}

export interface WorldSummary {
  id: number;
  ownerId: number;
  ownerName: string;
  name: string;
  description: string;
  biome: BiomeId;
  seed: number;
  isPublic: boolean;
  inviteCode: string;
  timeOfDay: number;
  maxPlayers: number;
  objectCount: number;
  activePlayers?: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorldObjectData {
  id: number;
  worldId: number;
  type: ObjectType;
  color: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotationY: number;
  placedByUserId: number | null;
  isCollectible: boolean;
}

export interface WorldEnemyData {
  id: number;
  worldId: number;
  kind: EnemyKind;
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  damage: number;
  xpReward: number;
  isAlive: boolean;
  respawnAt: string | null;
}

export interface InventoryItemData {
  id: number;
  itemType: ObjectType;
  color: string;
  quantity: number;
}

export interface FriendData {
  id: number;
  username: string;
  avatarColor: string;
  avatarShirt: string;
  avatarAccessory: AccessoryType;
  level: number;
  score: number;
  lastSeenAt: string;
}

export interface ChatMessageData {
  id: number;
  worldId: number;
  userId: number;
  username: string;
  content: string;
  createdAt: string;
}

export interface RemotePlayerState {
  uid: string;
  userId: number;
  username: string;
  avatarColor: string;
  avatarShirt: string;
  avatarPants: string;
  avatarHair: string;
  avatarSkin: string;
  avatarAccessory: AccessoryType;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  action?: 'idle' | 'walk' | 'attack' | 'mine' | 'build';
  heldItem?: string;
}

// Deterministic seeded PRNG (Mulberry32)
export function createRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Expanded world & water dimensions shared by terrain, physics, snapshots & spawning
export const TERRAIN_SIZE = 440;
export const WATER_SIZE = 720;
export const WATER_LEVEL = -1.6;
export const PLAYABLE_LIMIT = 185;
export const ENEMY_LIMIT = 178;
export const ANIMAL_LIMIT = 170;

// Continuous smooth terrain height shared by BOTH server (object seeding) and Three.js client!
export function getTerrainHeight(x: number, z: number, seed: number, biome: BiomeId): number {
  const s = (seed % 997) * 0.13;
  const distFromCenter = Math.hypot(x, z);
  // Keep central spawn, starter Safe House, and Village Shops flat & completely dry (0..16m)
  const centerFlatten = Math.min(1, Math.max(0, (distFromCenter - 15) / 18));

  const wave1 = Math.sin(x * 0.028 + s) * Math.cos(z * 0.028 - s * 0.7);
  const wave2 = Math.sin((x + z) * 0.058 + s * 1.4) * 0.48;
  const wave3 = Math.cos(x * 0.11 - z * 0.095 + s * 2.1) * 0.2;

  let amp = 3.2;
  if (biome === 'crystal') amp = 4.6;
  else if (biome === 'desert') amp = 2.6;
  else if (biome === 'sunset') amp = 4.1;
  else if (biome === 'arctic') amp = 3.4;

  // Broad inland lakes & winding river channels outside the dry village center
  const lakeMask = Math.min(1, Math.max(0, (distFromCenter - 28) / 22));
  const riverWave = Math.sin(x * 0.022 + Math.cos(z * 0.019 + s) * 1.8 + s * 0.5);
  const riverCarve = Math.max(0, 1 - Math.abs(riverWave) / 0.24) * 2.75 * lakeMask;
  const basinWave = Math.sin(x * 0.031 - s * 0.8) * Math.sin(z * 0.029 + s * 0.6);
  const lakeCarve = basinWave < -0.35 ? ((-basinWave - 0.35) / 0.65) * 3.8 * lakeMask : 0;

  // Outer coastal ridge around mid-horizon, sloping cleanly into vast surrounding ocean past ~165m
  const angle = Math.atan2(z, x);
  const coastOffset = 152 + Math.sin(angle * 4 + s) * 14 + Math.cos(angle * 3 - s * 0.6) * 9;
  const outerRidge =
    distFromCenter > 105 && distFromCenter < coastOffset
      ? Math.sin(((distFromCenter - 105) / Math.max(1, coastOffset - 105)) * Math.PI) *
        (4.2 + 2.2 * Math.sin(angle * 5 + s))
      : 0;
  const oceanDrop = distFromCenter > coastOffset - 18 ? Math.min(5.2, (distFromCenter - (coastOffset - 18)) * 0.14) : 0;

  const h = (wave1 + wave2 + wave3) * amp * centerFlatten + outerRidge - riverCarve - lakeCarve - oceanDrop;
  return Math.round(h * 100) / 100;
}

// Generate 260 rich interactive objects per world, spread across the expanded land & shorelines!
export function generateInitialWorldObjects(seed: number, biome: BiomeId) {
  const rng = createRng(seed);
  const def = BIOMES[biome];
  const objects: Array<{
    type: ObjectType;
    color: string;
    x: number;
    y: number;
    z: number;
    scale: number;
    rotationY: number;
    isCollectible: boolean;
  }> = [];

  // 1. Default Starter Safe House right near spawn at (0, y, -4)
  objects.push(...generateStarterSafeHouseObjects(seed, biome));

  // 2. Fill remaining to 260 diverse world objects across the expanded dry land
  const remaining = Math.max(0, 260 - objects.length);
  const flowerColors = ['#F43F5E', '#F59E0B', '#A855F7', '#38BDF8', '#FACC15', '#FB7185'];
  const blockColors = ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#7C3AED', '#0D9488', '#D6B98C'];

  for (let i = 0; i < remaining; i++) {
    let x = 0;
    let z = 0;
    let y = 0;
    for (let attempt = 0; attempt < 10; attempt++) {
      const angle = rng() * Math.PI * 2;
      const radius = 14 + Math.sqrt(rng()) * 118;
      const cx = Math.round(Math.cos(angle) * radius * 10) / 10;
      const cz = Math.round(Math.sin(angle) * radius * 10) / 10;
      const cy = getTerrainHeight(cx, cz, seed, biome);
      x = cx;
      z = cz;
      y = cy;
      if (cy >= WATER_LEVEL + 0.15) break;
    }
    if (y < WATER_LEVEL + 0.1) continue;
    const roll = rng();

    let type: ObjectType = 'tree';
    let color = def.treeLeaf;
    let scale = 0.85 + rng() * 0.45;

    if (roll < 0.24) {
      type = 'tree';
      color = def.treeLeaf;
      scale = 0.85 + rng() * 0.55;
    } else if (roll < 0.36) {
      type = 'boulder';
      color = biome === 'desert' ? '#B97A50' : biome === 'arctic' ? '#94A3B8' : '#737B87';
      scale = 0.75 + rng() * 0.8;
    } else if (roll < 0.48) {
      type = 'flower';
      color = flowerColors[Math.floor(rng() * flowerColors.length)];
      scale = 0.8 + rng() * 0.5;
    } else if (roll < 0.58) {
      type = 'bush';
      color = biome === 'sunset' ? '#A35C35' : biome === 'desert' ? '#658F3D' : '#2F7A3E';
      scale = 0.8 + rng() * 0.5;
    } else if (roll < 0.67) {
      type = 'gem_node';
      color = biome === 'crystal' ? '#8B5CF6' : biome === 'desert' ? '#F59E0B' : biome === 'arctic' ? '#38BDF8' : '#06B6D4';
      scale = 0.85 + rng() * 0.45;
    } else if (roll < 0.74) {
      type = 'mushroom';
      color = rng() > 0.5 ? '#E11D48' : '#F97316';
      scale = 0.85 + rng() * 0.4;
    } else if (roll < 0.81) {
      type = 'crate';
      color = '#B57B45';
      scale = 0.9 + rng() * 0.2;
    } else if (roll < 0.87) {
      type = 'pillar';
      color = biome === 'desert' ? '#E2C593' : '#CBD5E1';
      scale = 0.9 + rng() * 0.4;
    } else if (roll < 0.93) {
      type = 'lantern';
      color = biome === 'crystal' ? '#A855F7' : '#F59E0B';
      scale = 1.0;
    } else {
      const types: ObjectType[] = ['brick_block', 'gold_block', 'crystal_block', 'oak_block', 'glass_block'];
      type = types[Math.floor(rng() * types.length)];
      color = blockColors[Math.floor(rng() * blockColors.length)];
      scale = 1.0;
    }

    objects.push({
      type,
      color,
      x,
      y,
      z,
      scale: Math.round(scale * 100) / 100,
      rotationY: Math.round(rng() * Math.PI * 2 * 100) / 100,
      isCollectible: true,
    });
  }

  return objects;
}

export function generateStarterSafeHouseObjects(seed: number, biome: BiomeId) {
  const cx = 0;
  const cz = -4;
  const baseY = getTerrainHeight(cx, cz, seed, biome);
  const wallColor = biome === 'desert' ? '#D6B98C' : biome === 'arctic' ? '#94A3B8' : '#64748B';
  const trimColor = biome === 'crystal' ? '#7C3AED' : '#B85442';
  const roofColor = biome === 'arctic' ? '#475569' : '#9A6338';

  const layout: Array<[number, number, number, ObjectType, string, boolean]> = [
    // Lower walls (open front doorway at z=+2, x=0)
    [-2, 0, -2, 'brick_block', trimColor, false], [-1, 0, -2, 'stone_block', wallColor, false], [0, 0, -2, 'stone_block', wallColor, false], [1, 0, -2, 'stone_block', wallColor, false], [2, 0, -2, 'brick_block', trimColor, false],
    [-2, 0, -1, 'stone_block', wallColor, false], [2, 0, -1, 'stone_block', wallColor, false],
    [-2, 0, 0, 'stone_block', wallColor, false], [2, 0, 0, 'stone_block', wallColor, false],
    [-2, 0, 1, 'stone_block', wallColor, false], [2, 0, 1, 'stone_block', wallColor, false],
    [-2, 0, 2, 'brick_block', trimColor, false], [-1, 0, 2, 'stone_block', wallColor, false], [1, 0, 2, 'stone_block', wallColor, false], [2, 0, 2, 'brick_block', trimColor, false],
    // Upper walls with glass windows
    [-2, 1, -2, 'brick_block', trimColor, false], [0, 1, -2, 'glass_block', '#7DD3FC', false], [2, 1, -2, 'brick_block', trimColor, false],
    [-2, 1, 0, 'glass_block', '#7DD3FC', false], [2, 1, 0, 'glass_block', '#7DD3FC', false],
    [-2, 1, 2, 'brick_block', trimColor, false], [2, 1, 2, 'brick_block', trimColor, false],
    // Warm roof beams
    [-2, 2, -2, 'wood_plank', roofColor, false], [-1, 2, -2, 'wood_plank', roofColor, false], [0, 2, -2, 'wood_plank', roofColor, false], [1, 2, -2, 'wood_plank', roofColor, false], [2, 2, -2, 'wood_plank', roofColor, false],
    [-2, 2, 0, 'wood_plank', '#B57B45', false], [0, 2, 0, 'wood_plank', '#B57B45', false], [2, 2, 0, 'wood_plank', '#B57B45', false],
    [-2, 2, 2, 'wood_plank', roofColor, false], [-1, 2, 2, 'wood_plank', roofColor, false], [0, 2, 2, 'wood_plank', roofColor, false], [1, 2, 2, 'wood_plank', roofColor, false], [2, 2, 2, 'wood_plank', roofColor, false],
    // Doorway lanterns + Safe Beacon + Campfire + Default Cooking Station + Weapon Crafting Forge!
    [-1, 0, 3, 'lantern', '#F59E0B', false],
    [1, 0, 3, 'lantern', '#F59E0B', false],
    [0, 0, -1, 'safe_beacon', '#10B981', false],
    [1, 0, 0, 'campfire', '#F97316', false],
    [-3, 0, 2, 'cooking_station', '#F97316', false],
    [3, 0, 2, 'crafting_station', '#38BDF8', false],
  ];

  return layout.map(([ox, oy, oz, type, color, isCollectible]) => ({
    type,
    color,
    x: cx + ox,
    y: oy === 0 ? getTerrainHeight(cx + ox, cz + oz, seed, biome) : baseY + oy,
    z: cz + oz,
    scale: 1,
    rotationY: 0,
    isCollectible,
  }));
}

export function generateInitialEnemies(seed: number, biome: BiomeId) {
  const rng = createRng(seed + 4242);
  const enemies: Array<{
    kind: EnemyKind;
    name: string;
    color: string;
    x: number;
    y: number;
    z: number;
    hp: number;
    maxHp: number;
    damage: number;
    xpReward: number;
  }> = [];

  const configs: Array<{ kind: EnemyKind; name: string; color: string; hp: number; damage: number; xp: number }> = [
    { kind: 'slime', name: 'Forest Bandit', color: biome === 'arctic' ? '#0284C7' : '#16A34A', hp: 50, damage: 8, xp: 30 },
    { kind: 'golem', name: 'Iron Knight', color: biome === 'desert' ? '#B45309' : '#475569', hp: 90, damage: 14, xp: 55 },
    { kind: 'sentinel', name: 'Amethyst Mage', color: '#7C3AED', hp: 70, damage: 12, xp: 45 },
    { kind: 'drake', name: 'Ember Warlord', color: '#B91C1C', hp: 120, damage: 18, xp: 90 },
  ];

  // Spread 8 well-separated enemies across the expanded dry outer land (26–92m away from Safe House)
  const count = 8;
  for (let i = 0; i < count; i++) {
    const cfg = configs[i % configs.length];
    let x = 0;
    let z = 0;
    let y = 0;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      const radius = 26 + rng() * 64;
      const cx = Math.round(Math.cos(angle) * radius * 10) / 10;
      const cz = Math.round(Math.sin(angle) * radius * 10) / 10;
      const cy = getTerrainHeight(cx, cz, seed, biome);
      x = cx;
      z = cz;
      y = cy;
      if (cy >= WATER_LEVEL + 0.2) break;
    }
    enemies.push({
      kind: cfg.kind,
      name: cfg.name,
      color: cfg.color,
      x,
      y,
      z,
      hp: cfg.hp,
      maxHp: cfg.hp,
      damage: cfg.damage,
      xpReward: cfg.xp,
    });
  }

  return enemies;
}

export function xpForLevel(level: number): number {
  return level * 120;
}

export function computeLevelFromXp(xp: number): number {
  let lvl = 1;
  let rem = xp;
  while (rem >= xpForLevel(lvl)) {
    rem -= xpForLevel(lvl);
    lvl += 1;
  }
  return lvl;
}

export type MissionKey =
  | 'gather'
  | 'cook'
  | 'build'
  | 'dig'
  | 'craft_weapon'
  | 'hunt'
  | 'defeat_enemy'
  | 'build_tower'
  | 'build_cottage'
  | 'build_bridge'
  | 'build_palace'
  | 'place_lights';

export interface MissionDef {
  id: string;
  key: MissionKey;
  category: 'build' | 'combat' | 'survival';
  title: string;
  description: string;
  goal: number;
  xpReward: number;
  scoreReward: number;
  blueprintKey?: 'watchtower' | 'cottage' | 'bridge' | 'palace';
  recommendedBlocks?: string[];
  requiredTypes?: ObjectType[];
  itemRewards: Array<{ itemType: ObjectType; color: string; label: string; qty: number }>;
}

export const MISSIONS: MissionDef[] = [
  // ---- Blueprint Building Missions (with Simple Reference Diagrams!) ----
  {
    id: 'm_bp_watchtower',
    key: 'build_tower',
    category: 'build',
    title: 'Build Watchtower Outpost',
    description: 'Copy the simple diagram: stack stone walls, brick corners, oak balcony rim, glass window, and top lanterns.',
    goal: 12,
    xpReward: 110,
    scoreReward: 140,
    blueprintKey: 'watchtower',
    recommendedBlocks: ['Stone Block', 'Brick Block', 'Oak Plank', 'Clear Glass', 'Lantern'],
    requiredTypes: ['stone_block', 'brick_block', 'wood_plank', 'glass_block', 'lantern'],
    itemRewards: [
      { itemType: 'lantern', color: '#F59E0B', label: 'Warm Lantern', qty: 3 },
      { itemType: 'iron_ore', color: '#94A3B8', label: 'Iron Ore', qty: 2 },
    ],
  },
  {
    id: 'm_bp_cottage',
    key: 'build_cottage',
    category: 'build',
    title: 'Build Village Cottage',
    description: 'Copy the cottage diagram: stone walls, brick corners, clear glass windows, oak roof, and doorway lamps.',
    goal: 20,
    xpReward: 140,
    scoreReward: 180,
    blueprintKey: 'cottage',
    recommendedBlocks: ['Stone Block', 'Brick Block', 'Oak Plank', 'Clear Glass', 'Campfire'],
    requiredTypes: ['stone_block', 'brick_block', 'wood_plank', 'glass_block', 'campfire', 'lantern'],
    itemRewards: [
      { itemType: 'sun_lamp', color: '#FDE047', label: 'Sun Crystal Lamp', qty: 2 },
      { itemType: 'forest_soup', color: '#10B981', label: 'Forest Soup', qty: 2 },
    ],
  },
  {
    id: 'm_bp_bridge',
    key: 'build_bridge',
    category: 'build',
    title: 'Build Lantern Bridge',
    description: 'Copy the bridge diagram: stone piers over water, an oak plank walkway, low rails, and corner lanterns.',
    goal: 20,
    xpReward: 165,
    scoreReward: 220,
    blueprintKey: 'bridge',
    recommendedBlocks: ['Stone Block', 'Oak Plank', 'Glow Torch', 'Lantern'],
    requiredTypes: ['stone_block', 'wood_plank', 'oak_block', 'glow_torch', 'lantern'],
    itemRewards: [
      { itemType: 'glow_crystal', color: '#38BDF8', label: 'Light Crystal', qty: 4 },
      { itemType: 'gold_block', color: '#EAB308', label: 'Gold Block', qty: 3 },
    ],
  },
  {
    id: 'm_bp_palace',
    key: 'build_palace',
    category: 'build',
    title: 'Build Royal Grand Palace',
    description: 'Build your dream palace as big as you like! Use pillars, gold blocks, crystal spires, glass, brick steps, and sun lamps.',
    goal: 30,
    xpReward: 260,
    scoreReward: 380,
    blueprintKey: 'palace',
    recommendedBlocks: ['Pillar', 'Gold Block', 'Crystal', 'Clear Glass', 'Brick Block', 'Sun Lamp'],
    requiredTypes: ['pillar', 'gold_block', 'crystal_block', 'glass_block', 'brick_block', 'sun_lamp'],
    itemRewards: [
      { itemType: 'diamond_ore', color: '#38BDF8', label: 'Diamond Ore', qty: 3 },
      { itemType: 'warlord_armor', color: '#EAB308', label: 'Royal Warlord Dress', qty: 1 },
    ],
  },

  // ---- Combat & Dress/Weapon Hunt Missions ----
  {
    id: 'm_fight_2',
    key: 'defeat_enemy',
    category: 'combat',
    title: 'Hunt Dressed Enemies',
    description: 'Walk up and defeat 2 dressed enemies (Bandit, Knight, Mage, Warlord) to loot their outfits and weapons!',
    goal: 2,
    xpReward: 120,
    scoreReward: 180,
    itemRewards: [
      { itemType: 'emerald_ore', color: '#10B981', label: 'Emerald Ore', qty: 2 },
      { itemType: 'forest_soup', color: '#10B981', label: 'Forest Soup', qty: 1 },
    ],
  },
  {
    id: 'm_craft_1',
    key: 'craft_weapon',
    category: 'combat',
    title: 'First Forge',
    description: 'Walk to the Weapon Forge table [E] and craft any weapon.',
    goal: 1,
    xpReward: 100,
    scoreReward: 150,
    itemRewards: [
      { itemType: 'gold_block', color: '#EAB308', label: 'Gold Block', qty: 2 },
      { itemType: 'diamond_ore', color: '#38BDF8', label: 'Diamond Ore', qty: 1 },
    ],
  },

  // ---- Village, Lights & Survival Missions ----
  {
    id: 'm_lights_3',
    key: 'place_lights',
    category: 'survival',
    title: 'Light Up the Village',
    description: 'Place 3 Lanterns, Glow Torches, Sun Lamps, or Light Crystals anywhere in the world.',
    goal: 3,
    xpReward: 70,
    scoreReward: 100,
    itemRewards: [
      { itemType: 'sun_lamp', color: '#FDE047', label: 'Sun Crystal Lamp', qty: 2 },
      { itemType: 'glow_crystal', color: '#38BDF8', label: 'Light Crystal', qty: 2 },
    ],
  },
  {
    id: 'm_gather_3',
    key: 'gather',
    category: 'survival',
    title: 'Gatherer’s Start',
    description: 'Collect 3 glowing herbs, berries, garlic, mushrooms, honey, or light crystals.',
    goal: 3,
    xpReward: 40,
    scoreReward: 60,
    itemRewards: [
      { itemType: 'honey_drop', color: '#FACC15', label: 'Golden Honey', qty: 2 },
      { itemType: 'berry', color: '#E11D48', label: 'Wild Berry', qty: 2 },
    ],
  },
  {
    id: 'm_cook_1',
    key: 'cook',
    category: 'survival',
    title: 'Campfire Chef',
    description: 'Walk to the Cooking Table [E] and cook 1 healing tea or meal.',
    goal: 1,
    xpReward: 60,
    scoreReward: 85,
    itemRewards: [
      { itemType: 'healing_herb', color: '#22C55E', label: 'Glowleaf Herb', qty: 2 },
    ],
  },
  {
    id: 'm_dig_3',
    key: 'dig',
    category: 'survival',
    title: 'Deep Digger',
    description: 'Dig the ground 3 times to uncover hidden forging ores.',
    goal: 3,
    xpReward: 80,
    scoreReward: 110,
    itemRewards: [
      { itemType: 'iron_ore', color: '#94A3B8', label: 'Iron Ore', qty: 2 },
      { itemType: 'emerald_ore', color: '#10B981', label: 'Emerald Ore', qty: 1 },
    ],
  },
  {
    id: 'm_hunt_2',
    key: 'hunt',
    category: 'survival',
    title: 'Wild Hunter',
    description: 'Hunt 2 wild animals for meat & supplies.',
    goal: 2,
    xpReward: 75,
    scoreReward: 100,
    itemRewards: [
      { itemType: 'wild_garlic', color: '#E2E8F0', label: 'Wild Garlic', qty: 2 },
      { itemType: 'raw_meat', color: '#B45309', label: 'Raw Meat', qty: 2 },
    ],
  },
];

export type VillageShopId = 'blacksmith' | 'market' | 'lights' | 'builder';

export interface VillageShopDef {
  id: VillageShopId;
  shopName: string;
  keeperName: string;
  role: string;
  x: number;
  z: number;
  facingYaw: number;
  awningColor: string;
  accentHex: string;
  shirt: string;
  pants: string;
  hair: string;
  skin: string;
  accessory: AccessoryType;
  workType: 'hammer' | 'tend' | 'craft_light' | 'stack';
}

export const VILLAGE_SHOPS: VillageShopDef[] = [
  {
    id: 'lights',
    shopName: 'Lantern & Light Shop',
    keeperName: 'Lina',
    role: 'Lampmaker',
    x: -10.5,
    z: 3.5,
    facingYaw: Math.PI / 2,
    awningColor: '#D97706',
    accentHex: '#FACC15',
    shirt: '#D97706',
    pants: '#334155',
    hair: '#78350F',
    skin: '#F5CBA7',
    accessory: 'crown',
    workType: 'craft_light',
  },
  {
    id: 'builder',
    shopName: 'Timber & Block Shop',
    keeperName: 'Arun',
    role: 'Builder',
    x: -10.5,
    z: -5.5,
    facingYaw: Math.PI / 2,
    awningColor: '#2563EB',
    accentHex: '#60A5FA',
    shirt: '#1D4ED8',
    pants: '#1E293B',
    hair: '#1F2937',
    skin: '#D29B6B',
    accessory: 'visor',
    workType: 'stack',
  },
  {
    id: 'blacksmith',
    shopName: 'Blacksmith Ore Shop',
    keeperName: 'Mira',
    role: 'Blacksmith',
    x: 10.5,
    z: 3.5,
    facingYaw: -Math.PI / 2,
    awningColor: '#DC2626',
    accentHex: '#F87171',
    shirt: '#991B1B',
    pants: '#1E293B',
    hair: '#0F172A',
    skin: '#F1C27D',
    accessory: 'helmet',
    workType: 'hammer',
  },
  {
    id: 'market',
    shopName: 'Herb & Food Market',
    keeperName: 'Ravi',
    role: 'Grocer',
    x: 10.5,
    z: -5.5,
    facingYaw: -Math.PI / 2,
    awningColor: '#059669',
    accentHex: '#34D399',
    shirt: '#047857',
    pants: '#3F3F46',
    hair: '#18181B',
    skin: '#C68642',
    accessory: 'none',
    workType: 'tend',
  },
];

export interface VillageShopItemDef {
  id: string;
  shopId: VillageShopId;
  itemType: ObjectType;
  label: string;
  color: string;
  qty: number;
  costScore: number;
  description: string;
}

export const VILLAGE_SHOP_ITEMS: VillageShopItemDef[] = [
  // Lantern & Light Shop
  { id: 'buy_lantern', shopId: 'lights', itemType: 'lantern', label: 'Warm Lantern', color: '#F59E0B', qty: 2, costScore: 25, description: 'Glowing amber lantern you can place or pick back up.' },
  { id: 'buy_glow_torch', shopId: 'lights', itemType: 'glow_torch', label: 'Glow Torch', color: '#FB923C', qty: 3, costScore: 20, description: 'Tall wooden path torch that lights dark areas.' },
  { id: 'buy_sun_lamp', shopId: 'lights', itemType: 'sun_lamp', label: 'Sun Crystal Lamp', color: '#FDE047', qty: 1, costScore: 45, description: 'Bright golden beacon lamp for your Safe House.' },
  { id: 'buy_glow_crystal', shopId: 'lights', itemType: 'glow_crystal', label: 'Light Crystal', color: '#38BDF8', qty: 2, costScore: 30, description: 'Collectible radiant crystal shard for builds & decor.' },

  // Blacksmith Ore Shop
  { id: 'buy_iron_ore', shopId: 'blacksmith', itemType: 'iron_ore', label: 'Iron Ore', color: '#94A3B8', qty: 2, costScore: 35, description: 'Forging ore for swords & halberds at the Forge.' },
  { id: 'buy_emerald_ore', shopId: 'blacksmith', itemType: 'emerald_ore', label: 'Emerald Ore', color: '#10B981', qty: 1, costScore: 55, description: 'Rare green gem for Emerald Halberd & Mythic hammer.' },
  { id: 'buy_diamond_ore', shopId: 'blacksmith', itemType: 'diamond_ore', label: 'Diamond Ore', color: '#38BDF8', qty: 1, costScore: 95, description: 'High-tier crystal ore for legendary weapons.' },
  { id: 'buy_gold_block', shopId: 'blacksmith', itemType: 'gold_block', label: 'Gold Block', color: '#EAB308', qty: 2, costScore: 50, description: 'Polished gold for royal builds & katanas.' },

  // Herb & Food Market
  { id: 'buy_healing_herb', shopId: 'market', itemType: 'healing_herb', label: 'Glowleaf Herb', color: '#22C55E', qty: 3, costScore: 20, description: 'Healing herb (+30 HP) or brew Herbal Tea.' },
  { id: 'buy_berry', shopId: 'market', itemType: 'berry', label: 'Wild Berry', color: '#E11D48', qty: 4, costScore: 15, description: 'Fresh berries for quick snacks or Berry Stew.' },
  { id: 'buy_honey', shopId: 'market', itemType: 'honey_drop', label: 'Golden Honey', color: '#FACC15', qty: 2, costScore: 25, description: 'Sweet nectar needed for warm Berry Stew.' },
  { id: 'buy_herb_tea', shopId: 'market', itemType: 'herb_tea', label: 'Herbal Tea', color: '#14B8A6', qty: 1, costScore: 35, description: 'Ready-made tea (+58 HP, +18 Food).' },
  { id: 'buy_forest_soup', shopId: 'market', itemType: 'forest_soup', label: 'Forest Soup', color: '#10B981', qty: 1, costScore: 50, description: 'Full hearty meal (+68 HP, +65 Food).' },

  // Timber & Block Shop
  { id: 'buy_stone_block', shopId: 'builder', itemType: 'stone_block', label: 'Stone Block', color: '#7C8594', qty: 6, costScore: 15, description: 'Sturdy wall blocks for forts & towers.' },
  { id: 'buy_wood_plank', shopId: 'builder', itemType: 'wood_plank', label: 'Oak Plank', color: '#B57B45', qty: 6, costScore: 15, description: 'Warm timber planks for roofs & weapon handles.' },
  { id: 'buy_brick_block', shopId: 'builder', itemType: 'brick_block', label: 'Brick Block', color: '#B85442', qty: 5, costScore: 20, description: 'Classic masonry bricks for houses.' },
  { id: 'buy_glass_block', shopId: 'builder', itemType: 'glass_block', label: 'Clear Glass', color: '#7DD3FC', qty: 4, costScore: 25, description: 'Crystal-clear windows for your Safe House.' },
];

export const LIGHT_BLOCK_TYPES = new Set<ObjectType>([
  'lantern',
  'glow_torch',
  'sun_lamp',
  'glow_crystal',
  'campfire',
]);


