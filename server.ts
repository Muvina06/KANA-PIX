import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import {
  extractIdentity,
  requireAuth,
  SESSION_COOKIE_NAME,
  type AuthRequest,
  verifyTokenString,
} from './src/middleware/auth.ts';
import { parseCookieHeader, signSessionToken } from './src/lib/auth-crypto.ts';
import {
  addFriendByUsernameOrId,
  buyShopItem,
  claimMissionReward,
  consumeFoodItem,
  cookRecipeForUser,
  craftWeaponForUser,
  createWorldForUser,
  deleteWorldIfOwner,
  digGroundForLoot,
  ensureDefaultShowcaseWorlds,
  gatherHerbOrIngredient,
  getFriendsAndPlayers,
  getInventoryForUser,
  getLeaderboard,
  getMissionStateForUser,
  getUserByUid,
  getWorldByInviteCode,
  getWorldStateById,
  grantHuntFood,
  hitWorldEnemy,
  listWorldsForUser,
  loginLocalUser,
  mineWorldObject,
  placeWorldObject,
  registerLocalUser,
  removeFriend,
  saveChatMessage,
  updateAvatarProfile,
  updateWorldTimeOfDay,
  upsertFirebaseUser,
} from './src/db/worldService.ts';
import type {
  AccessoryType,
  AnimalKind,
  BiomeId,
  ObjectType,
  RemotePlayerState,
} from './src/shared/gameTypes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env['PORT'] || 3000);
const isProd = process.env['NODE_ENV'] === 'production';

// Real-time room tracking for co-op multiplayer (in-memory presence mapped by worldId)
interface ConnectedClient {
  ws: WebSocket;
  worldId: number;
  state: RemotePlayerState;
}
const worldRooms = new Map<number, Map<string, ConnectedClient>>();

function getRoomMap(worldId: number): Map<string, ConnectedClient> {
  let room = worldRooms.get(worldId);
  if (!room) {
    room = new Map();
    worldRooms.set(worldId, room);
  }
  return room;
}

function broadcastToWorld(worldId: number, payload: unknown, excludeUid?: string) {
  const room = worldRooms.get(worldId);
  if (!room) return;
  const raw = JSON.stringify(payload);
  for (const [uid, client] of room.entries()) {
    if (excludeUid && uid === excludeUid) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

function getActivePlayerCount(worldId: number): number {
  return worldRooms.get(worldId)?.size ?? 0;
}

function setSessionCookie(res: Response, token: string) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${60 * 60 * 24 * 7}`,
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`,
  );
}

async function resolveCurrentUser(req: AuthRequest) {
  const id = req.identity;
  if (!id) return null;
  if (id.provider === 'firebase') {
    return upsertFirebaseUser(id.uid, id.email, id.username);
  }
  return getUserByUid(id.uid);
}

const registerSchema = z.object({
  username: z.string().trim().min(2).max(24).regex(/^[a-zA-Z0-9_ ]+$/),
  email: z.string().trim().email().max(120),
  password: z.string().min(6).max(128),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(2).max(120),
  password: z.string().min(1).max(128),
});

const avatarSchema = z.object({
  username: z.string().trim().min(2).max(24).regex(/^[a-zA-Z0-9_ ]+$/).optional(),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  avatarShirt: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  avatarPants: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  avatarHair: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  avatarSkin: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  avatarAccessory: z.enum(['none', 'visor', 'crown', 'helmet', 'wings', 'cape']).optional(),
  avatarBio: z.string().max(140).optional(),
});

const createWorldSchema = z.object({
  name: z.string().trim().min(2).max(48),
  description: z.string().max(200).optional(),
  biome: z.enum(['meadow', 'crystal', 'desert', 'sunset', 'arctic']),
  isPublic: z.boolean().optional(),
});

const placeObjectSchema = z.object({
  type: z.string().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  x: z.number().finite().min(-220).max(220),
  y: z.number().finite().min(-40).max(120),
  z: z.number().finite().min(-220).max(220),
  scale: z.number().finite().min(0.3).max(3).optional(),
  rotationY: z.number().finite().optional(),
});

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

// ---------- AUTH ROUTES ----------
app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Use a valid username (2-24 chars), email, and password (6+ chars).' });
      return;
    }
    const user = await registerLocalUser(parsed.data);
    const token = signSessionToken({
      uid: user.uid,
      email: user.email,
      username: user.username,
    });
    setSessionCookie(res, token);
    res.status(201).json({ user, token });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Registration failed.';
    res.status(400).json({ error: msg });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter your email/username and password.' });
      return;
    }
    const user = await loginLocalUser(parsed.data.identifier, parsed.data.password);
    const token = signSessionToken({
      uid: user.uid,
      email: user.email,
      username: user.username,
    });
    setSessionCookie(res, token);
    res.json({ user, token });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Sign in failed.';
    res.status(401).json({ error: msg });
  }
});

app.post('/api/auth/firebase-sync', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ user });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Account sync failed.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/auth/logout', (_req: Request, res: Response) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req: Request, res: Response) => {
  try {
    const identity = await extractIdentity(req);
    if (!identity) {
      res.json({ user: null });
      return;
    }
    const user =
      identity.provider === 'firebase'
        ? await upsertFirebaseUser(identity.uid, identity.email, identity.username)
        : await getUserByUid(identity.uid);
    if (!user) {
      res.json({ user: null });
      return;
    }
    const inventory = await getInventoryForUser(user.id);
    res.json({ user, inventory });
  } catch (error) {
    console.error('/api/auth/me error:', error);
    res.status(500).json({ error: 'Could not load session.' });
  }
});

// ---------- PROFILE & INVENTORY ----------
app.put('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = avatarSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid avatar settings.' });
      return;
    }
    const current = await resolveCurrentUser(req);
    if (!current) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const updated = await updateAvatarProfile(current.uid, parsed.data as {
      username?: string;
      avatarColor?: string;
      avatarShirt?: string;
      avatarPants?: string;
      avatarHair?: string;
      avatarSkin?: string;
      avatarAccessory?: AccessoryType;
      avatarBio?: string;
    });
    res.json({ user: updated });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Could not update avatar.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/inventory', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const items = await getInventoryForUser(user.id);
    res.json({ inventory: items });
  } catch (error) {
    console.error('/api/inventory error:', error);
    res.status(500).json({ error: 'Could not load inventory.' });
  }
});

// ---------- WORLDS ----------
app.get('/api/worlds', async (req: Request, res: Response) => {
  try {
    await ensureDefaultShowcaseWorlds();
    const identity = await extractIdentity(req);
    const list = await listWorldsForUser(identity?.uid);
    const enriched = list.map((w) => ({
      ...w,
      activePlayers: getActivePlayerCount(w.id),
    }));
    res.json({ worlds: enriched });
  } catch (error) {
    console.error('/api/worlds error:', error);
    res.status(500).json({ error: 'Could not load worlds.' });
  }
});

app.post('/api/worlds', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createWorldSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid world name and biome.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const world = await createWorldForUser(user.id, {
      name: parsed.data.name,
      description: parsed.data.description,
      biome: parsed.data.biome as BiomeId,
      isPublic: parsed.data.isPublic,
    });
    res.status(201).json({
      world: { ...world, ownerName: user.username, activePlayers: 0 },
    });
  } catch (error) {
    console.error('POST /api/worlds error:', error);
    res.status(500).json({ error: 'Could not create world.' });
  }
});

app.post('/api/worlds/join-code', async (req: Request, res: Response) => {
  try {
    const code = String(req.body?.code ?? '').trim();
    if (!code) {
      res.status(400).json({ error: 'Enter an invite code.' });
      return;
    }
    const world = await getWorldByInviteCode(code);
    if (!world) {
      res.status(404).json({ error: 'No world found for that invite code.' });
      return;
    }
    res.json({ worldId: world.id, name: world.name });
  } catch (error) {
    console.error('POST /api/worlds/join-code error:', error);
    res.status(500).json({ error: 'Could not join world.' });
  }
});

app.get('/api/worlds/:id', async (req: Request, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    if (!Number.isInteger(worldId) || worldId <= 0) {
      res.status(400).json({ error: 'Invalid world ID.' });
      return;
    }
    const state = await getWorldStateById(worldId);
    if (!state) {
      res.status(404).json({ error: 'World not found.' });
      return;
    }
    const room = worldRooms.get(worldId);
    const activePlayers = room ? Array.from(room.values()).map((c) => c.state) : [];
    res.json({
      world: { ...state.world, activePlayers: activePlayers.length },
      objects: state.objects,
      enemies: state.enemies,
      messages: state.messages,
      players: activePlayers,
    });
  } catch (error) {
    console.error('GET /api/worlds/:id error:', error);
    res.status(500).json({ error: 'Could not load world.' });
  }
});

app.delete('/api/worlds/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    const user = await resolveCurrentUser(req);
    if (!user || !Number.isInteger(worldId)) {
      res.status(400).json({ error: 'Invalid request.' });
      return;
    }
    const ok = await deleteWorldIfOwner(worldId, user.id);
    if (!ok) {
      res.status(403).json({ error: 'Only the world owner can delete this world.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/worlds/:id error:', error);
    res.status(500).json({ error: 'Could not delete world.' });
  }
});

// ---------- OBJECT BUILD & MINE ----------
app.post('/api/worlds/:id/objects', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    if (!Number.isInteger(worldId) || worldId <= 0) {
      res.status(400).json({ error: 'Invalid world ID.' });
      return;
    }
    const parsed = placeObjectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid block placement data.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await placeWorldObject({
      worldId,
      userId: user.id,
      type: parsed.data.type as ObjectType,
      color: parsed.data.color,
      x: parsed.data.x,
      y: parsed.data.y,
      z: parsed.data.z,
      scale: parsed.data.scale,
      rotationY: parsed.data.rotationY,
    });
    broadcastToWorld(worldId, {
      event: 'object:placed',
      object: result.object,
      byUserId: user.id,
    });
    res.status(201).json(result);
  } catch (error) {
    console.error('POST /api/worlds/:id/objects error:', error);
    res.status(500).json({ error: 'Could not place block.' });
  }
});

app.delete('/api/worlds/:id/objects/:objectId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    const objectId = Number(req.params.objectId);
    if (!Number.isInteger(worldId) || !Number.isInteger(objectId)) {
      res.status(400).json({ error: 'Invalid IDs.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const returnToInventory = req.query.mode !== 'delete';
    const result = await mineWorldObject(worldId, objectId, user.id, returnToInventory);
    if (!result) {
      res.status(404).json({ error: 'Object already removed.' });
      return;
    }
    const inventory = await getInventoryForUser(user.id);
    broadcastToWorld(worldId, {
      event: 'object:removed',
      objectId,
      byUserId: user.id,
    });
    res.json({ ...result, inventory, returnedToInventory: returnToInventory });
  } catch (error) {
    console.error('DELETE /api/worlds/:id/objects/:objectId error:', error);
    res.status(500).json({ error: 'Could not pick up object.' });
  }
});

// ---------- DIGGING, HUNTING & SURVIVAL FOOD ----------
const digSchema = z.object({
  x: z.number().finite().min(-220).max(220),
  y: z.number().finite().min(-30).max(80),
  z: z.number().finite().min(-220).max(220),
});

app.post('/api/worlds/:id/dig', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    if (!Number.isInteger(worldId)) {
      res.status(400).json({ error: 'Invalid world ID.' });
      return;
    }
    const parsed = digSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid dig coordinates.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await digGroundForLoot(worldId, user.id, parsed.data.x, parsed.data.y, parsed.data.z);
    broadcastToWorld(worldId, {
      event: 'object:placed',
      object: result.pit,
      byUserId: user.id,
    });
    res.status(201).json(result);
  } catch (error) {
    console.error('POST /api/worlds/:id/dig error:', error);
    res.status(500).json({ error: 'Could not dig terrain.' });
  }
});

const huntSchema = z.object({
  animalKind: z.enum(['deer', 'boar', 'chicken', 'sheep']),
});

app.post('/api/worlds/:id/hunt', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    if (!Number.isInteger(worldId)) {
      res.status(400).json({ error: 'Invalid world ID.' });
      return;
    }
    const parsed = huntSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid animal type.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await grantHuntFood(user.id, parsed.data.animalKind as AnimalKind);
    res.status(201).json(result);
  } catch (error) {
    console.error('POST /api/worlds/:id/hunt error:', error);
    res.status(500).json({ error: 'Could not collect food.' });
  }
});

const eatSchema = z.object({
  itemType: z.enum([
    'berry',
    'raw_meat',
    'cooked_roast',
    'healing_herb',
    'herb_tea',
    'berry_stew',
    'forest_soup',
    'mushroom',
    'wild_garlic',
    'honey_drop',
  ]),
});

app.post('/api/inventory/eat', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = eatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid food or herb item.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await consumeFoodItem(user.id, parsed.data.itemType);
    if (!result) {
      res.status(404).json({ error: 'Item not available in your pantry.' });
      return;
    }
    res.json(result);
  } catch (error) {
    console.error('POST /api/inventory/eat error:', error);
    res.status(500).json({ error: 'Could not use item.' });
  }
});

const gatherSchema = z.object({
  itemType: z.enum(['healing_herb', 'wild_garlic', 'honey_drop', 'berry', 'mushroom', 'glow_crystal']),
});

app.post('/api/worlds/:id/gather', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    if (!Number.isInteger(worldId)) {
      res.status(400).json({ error: 'Invalid world ID.' });
      return;
    }
    const parsed = gatherSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid herb or ingredient type.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await gatherHerbOrIngredient(user.id, parsed.data.itemType as ObjectType);
    res.status(201).json(result);
  } catch (error) {
    console.error('POST /api/worlds/:id/gather error:', error);
    res.status(500).json({ error: 'Could not gather herb or ingredient.' });
  }
});

const cookSchema = z.object({
  recipeId: z.enum(['herb_tea', 'cooked_roast', 'berry_stew', 'forest_soup']),
});

app.post('/api/inventory/cook', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = cookSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid recipe.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await cookRecipeForUser(user.id, parsed.data.recipeId);
    res.status(201).json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Could not cook recipe.';
    if (msg.startsWith('Need ')) {
      res.status(400).json({ error: msg });
      return;
    }
    console.error('POST /api/inventory/cook error:', error);
    res.status(500).json({ error: 'Could not cook recipe.' });
  }
});

const craftWeaponSchema = z.object({
  weaponType: z.enum([
    'wooden_sword',
    'stone_axe',
    'iron_sword',
    'emerald_spear',
    'crystal_blade',
    'diamond_greatsword',
    'ember_hammer',
  ]),
});

app.post('/api/inventory/craft-weapon', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = craftWeaponSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid weapon recipe.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await craftWeaponForUser(user.id, parsed.data.weaponType);
    res.status(201).json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Could not craft weapon.';
    if (msg.startsWith('Need ')) {
      res.status(400).json({ error: msg });
      return;
    }
    console.error('POST /api/inventory/craft-weapon error:', error);
    res.status(500).json({ error: 'Could not craft weapon.' });
  }
});

const missionClaimSchema = z.object({
  missionId: z.enum([
    'm_bp_watchtower',
    'm_bp_cottage',
    'm_bp_bridge',
    'm_bp_palace',
    'm_lights_3',
    'm_gather_3',
    'm_cook_1',
    'm_dig_3',
    'm_craft_1',
    'm_hunt_2',
    'm_fight_2',
  ]),
});

app.get('/api/missions/state', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const state = await getMissionStateForUser(user.id);
    res.json(state);
  } catch (error) {
    console.error('GET /api/missions/state error:', error);
    res.status(500).json({ error: 'Could not load mission state.' });
  }
});

app.post('/api/missions/claim', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = missionClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid mission ID.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await claimMissionReward(user.id, parsed.data.missionId);
    res.json(result);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('ALREADY_CLAIMED:')) {
      res.status(409).json({ error: error.message.replace('ALREADY_CLAIMED:', '') });
      return;
    }
    if (error instanceof Error && error.message.startsWith('NOT_COMPLETED:')) {
      res.status(400).json({ error: error.message.replace('NOT_COMPLETED:', '') });
      return;
    }
    console.error('POST /api/missions/claim error:', error);
    res.status(500).json({ error: 'Could not claim mission reward.' });
  }
});

const shopBuySchema = z.object({
  itemId: z.enum([
    'buy_lantern',
    'buy_glow_torch',
    'buy_sun_lamp',
    'buy_glow_crystal',
    'buy_iron_ore',
    'buy_emerald_ore',
    'buy_diamond_ore',
    'buy_gold_block',
    'buy_healing_herb',
    'buy_berry',
    'buy_honey',
    'buy_herb_tea',
    'buy_forest_soup',
    'buy_stone_block',
    'buy_wood_plank',
    'buy_brick_block',
    'buy_glass_block',
  ]),
});

app.post('/api/shop/buy', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = shopBuySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid shop item.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await buyShopItem(user.id, parsed.data.itemId);
    res.status(201).json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Could not purchase item.';
    if (msg.startsWith('Need ')) {
      res.status(400).json({ error: msg });
      return;
    }
    console.error('POST /api/shop/buy error:', error);
    res.status(500).json({ error: 'Could not purchase item.' });
  }
});

// ---------- ENEMY COMBAT ----------
app.post('/api/worlds/:id/enemies/:enemyId/hit', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    const enemyId = Number(req.params.enemyId);
    const damage = Number(req.body?.damage ?? 20);
    if (!Number.isInteger(worldId) || !Number.isInteger(enemyId)) {
      res.status(400).json({ error: 'Invalid IDs.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const result = await hitWorldEnemy(worldId, enemyId, user.id, damage);
    if (!result) {
      res.status(404).json({ error: 'Enemy already defeated.' });
      return;
    }
    const inventory = result.killed ? await getInventoryForUser(user.id) : undefined;
    broadcastToWorld(worldId, {
      event: 'enemy:updated',
      enemy: result.enemy,
      killed: result.killed,
      attackerName: user.username,
    });
    res.json({ ...result, inventory });
  } catch (error) {
    console.error('Enemy hit error:', error);
    res.status(500).json({ error: 'Combat failed.' });
  }
});

app.patch('/api/worlds/:id/time', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const worldId = Number(req.params.id);
    const timeOfDay = Number(req.body?.timeOfDay ?? 0.34);
    const updated = await updateWorldTimeOfDay(worldId, timeOfDay);
    if (!updated) {
      res.status(404).json({ error: 'World not found.' });
      return;
    }
    broadcastToWorld(worldId, {
      event: 'world:time',
      timeOfDay: updated.timeOfDay,
    });
    res.json(updated);
  } catch (error) {
    console.error('Time update error:', error);
    res.status(500).json({ error: 'Could not update time.' });
  }
});

// ---------- FRIENDS & LEADERBOARD ----------
app.get('/api/friends', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const data = await getFriendsAndPlayers(user.id);
    res.json(data);
  } catch (error) {
    console.error('GET /api/friends error:', error);
    res.status(500).json({ error: 'Could not load friends.' });
  }
});

app.post('/api/friends', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const username = String(req.body?.username ?? '').trim();
    if (!username) {
      res.status(400).json({ error: 'Enter a player name.' });
      return;
    }
    const user = await resolveCurrentUser(req);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const friend = await addFriendByUsernameOrId(user.id, username);
    res.status(201).json({ friend });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Could not add friend.';
    res.status(400).json({ error: msg });
  }
});

app.delete('/api/friends/:friendId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const friendId = Number(req.params.friendId);
    const user = await resolveCurrentUser(req);
    if (!user || !Number.isInteger(friendId)) {
      res.status(400).json({ error: 'Invalid friend ID.' });
      return;
    }
    await removeFriend(user.id, friendId);
    res.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/friends error:', error);
    res.status(500).json({ error: 'Could not remove friend.' });
  }
});

app.get('/api/leaderboard', async (_req: Request, res: Response) => {
  try {
    const players = await getLeaderboard();
    res.json({ players });
  } catch (error) {
    console.error('GET /api/leaderboard error:', error);
    res.status(500).json({ error: 'Could not load leaderboard.' });
  }
});

// ---------- HTTP + WEBSOCKET SERVER ----------
const httpServer = http.createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

wss.on('connection', (ws, req) => {
  let clientWorldId: number | null = null;
  let clientUid: string | null = null;
  let clientUser: Awaited<ReturnType<typeof getUserByUid>> | null = null;

  ws.on('message', async (rawData) => {
    try {
      const msg = JSON.parse(rawData.toString()) as {
        event: string;
        worldId?: number;
        token?: string;
        x?: number;
        y?: number;
        z?: number;
        rotationY?: number;
        action?: 'idle' | 'walk' | 'attack' | 'mine' | 'build';
        heldItem?: string;
        content?: string;
      };

      if (msg.event === 'join' && msg.worldId) {
        const worldId = Number(msg.worldId);
        // Resolve auth from token or cookie
        let identity = msg.token ? await verifyTokenString(msg.token) : null;
        if (!identity) {
          const cookies = parseCookieHeader(req.headers.cookie);
          if (cookies[SESSION_COOKIE_NAME]) {
            identity = await verifyTokenString(cookies[SESSION_COOKIE_NAME]);
          }
        }
        if (!identity) {
          ws.send(JSON.stringify({ event: 'error', error: 'Sign in required for co-op.' }));
          return;
        }
        const user =
          identity.provider === 'firebase'
            ? await upsertFirebaseUser(identity.uid, identity.email, identity.username)
            : await getUserByUid(identity.uid);
        if (!user) return;

        // Leave previous room if any
        if (clientWorldId !== null && clientUid) {
          worldRooms.get(clientWorldId)?.delete(clientUid);
          broadcastToWorld(clientWorldId, { event: 'player:leave', uid: clientUid });
        }

        clientWorldId = worldId;
        clientUid = user.uid;
        clientUser = user;

        const room = getRoomMap(worldId);
        const state: RemotePlayerState = {
          uid: user.uid,
          userId: user.id,
          username: user.username,
          avatarColor: user.avatarColor,
          avatarShirt: user.avatarShirt,
          avatarPants: user.avatarPants,
          avatarHair: user.avatarHair,
          avatarSkin: user.avatarSkin,
          avatarAccessory: user.avatarAccessory,
          x: msg.x ?? 0,
          y: msg.y ?? 0,
          z: msg.z ?? 2,
          rotationY: msg.rotationY ?? 0,
          action: 'idle',
        };
        room.set(user.uid, { ws, worldId, state });

        // Send existing room players to newcomer
        const others = Array.from(room.values())
          .filter((c) => c.state.uid !== user.uid)
          .map((c) => c.state);
        ws.send(JSON.stringify({ event: 'presence:sync', players: others }));

        // Broadcast join to others
        broadcastToWorld(worldId, { event: 'player:join', player: state }, user.uid);
        return;
      }

      if (msg.event === 'move' && clientWorldId !== null && clientUid) {
        const room = worldRooms.get(clientWorldId);
        const entry = room?.get(clientUid);
        if (!entry) return;
        entry.state.x = typeof msg.x === 'number' ? msg.x : entry.state.x;
        entry.state.y = typeof msg.y === 'number' ? msg.y : entry.state.y;
        entry.state.z = typeof msg.z === 'number' ? msg.z : entry.state.z;
        entry.state.rotationY = typeof msg.rotationY === 'number' ? msg.rotationY : entry.state.rotationY;
        entry.state.action = msg.action ?? 'idle';
        if (msg.heldItem) entry.state.heldItem = msg.heldItem;

        broadcastToWorld(
          clientWorldId,
          { event: 'player:move', player: entry.state },
          clientUid,
        );
        return;
      }

      if (msg.event === 'chat' && clientWorldId !== null && clientUser && msg.content) {
        const saved = await saveChatMessage(
          clientWorldId,
          clientUser.id,
          clientUser.username,
          msg.content,
        );
        if (saved) {
          broadcastToWorld(clientWorldId, {
            event: 'chat:message',
            message: saved,
          });
        }
      }
    } catch (err) {
      console.error('WebSocket message error:', err);
    }
  });

  ws.on('close', () => {
    if (clientWorldId !== null && clientUid) {
      const room = worldRooms.get(clientWorldId);
      room?.delete(clientUid);
      if (room && room.size === 0) {
        worldRooms.delete(clientWorldId);
      } else {
        broadcastToWorld(clientWorldId, { event: 'player:leave', uid: clientUid });
      }
    }
  });
});

// ---------- VITE DEV / STATIC PROD ----------
async function start() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KANA PIX server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
