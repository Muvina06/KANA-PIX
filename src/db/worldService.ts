import crypto from 'node:crypto';
import { and, desc, eq, ne, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chatMessages,
  friendships,
  inventoryItems,
  missionClaims,
  userMissionCounters,
  users,
  worldEnemies,
  worldObjects,
  worlds,
} from './schema.ts';
import {
  type AccessoryType,
  type AnimalKind,
  type BiomeId,
  BIOMES,
  computeLevelFromXp,
  COOKING_RECIPES,
  FOOD_ITEMS,
  generateInitialEnemies,
  generateInitialWorldObjects,
  generateStarterSafeHouseObjects,
  LIGHT_BLOCK_TYPES,
  MISSIONS,
  type MissionKey,
  VILLAGE_SHOP_ITEMS,
  type ObjectType,
  type UserProfile,
  WEAPON_MAP,
  WEAPON_RECIPES,
} from '../shared/gameTypes.ts';
import { hashPassword, verifyPassword } from '../lib/auth-crypto.ts';

function sanitizeUser(u: typeof users.$inferSelect): UserProfile {
  return {
    id: u.id,
    uid: u.uid,
    username: u.username,
    email: u.email,
    authProvider: u.authProvider,
    avatarColor: u.avatarColor,
    avatarShirt: u.avatarShirt,
    avatarPants: u.avatarPants,
    avatarHair: u.avatarHair,
    avatarSkin: u.avatarSkin,
    avatarAccessory: (u.avatarAccessory || 'visor') as AccessoryType,
    avatarBio: u.avatarBio,
    level: u.level,
    xp: u.xp,
    score: u.score,
    enemiesDefeated: u.enemiesDefeated,
    blocksPlaced: u.blocksPlaced,
    blocksMined: u.blocksMined,
  };
}

function generateInviteCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

export async function getUserByUid(uid: string): Promise<UserProfile | null> {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ? sanitizeUser(rows[0]) : null;
  } catch (error) {
    console.error('getUserByUid failed:', error);
    throw new Error('Could not load player profile.', { cause: error });
  }
}

export async function registerLocalUser(input: {
  username: string;
  email: string;
  password: string;
}): Promise<UserProfile> {
  try {
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanName = input.username.trim();
    const existing = await db
      .select({ id: users.id, email: users.email, username: users.username })
      .from(users)
      .where(or(eq(users.email, cleanEmail), eq(users.username, cleanName)))
      .limit(1);

    if (existing.length > 0) {
      throw new Error(
        existing[0].email === cleanEmail
          ? 'An account with this email already exists.'
          : 'That player name is already taken.',
      );
    }

    const uid = `local:${crypto.randomUUID()}`;
    const passwordHash = hashPassword(input.password);
    const inserted = await db
      .insert(users)
      .values({
        uid,
        username: cleanName,
        email: cleanEmail,
        passwordHash,
        authProvider: 'local',
        avatarColor: '#2563EB',
        avatarShirt: '#1D4ED8',
        avatarPants: '#1E293B',
        avatarHair: '#3B2A1E',
        avatarSkin: '#F1C27D',
        avatarAccessory: 'visor',
      })
      .returning();

    const user = inserted[0];

    // Give starter inventory so player can build immediately
    await seedStarterInventory(user.id);
    // Create their first 200-object world automatically!
    await createWorldForUser(user.id, {
      name: `${cleanName}'s Valley`,
      description: 'My first KANA PIX open world with 200 interactive objects.',
      biome: 'meadow',
      isPublic: true,
    });

    return sanitizeUser(user);
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already exists') || error.message.includes('already taken'))) {
      throw error;
    }
    console.error('registerLocalUser failed:', error);
    throw new Error('Could not create account. Please try again.', { cause: error });
  }
}

export async function loginLocalUser(emailOrUsername: string, password: string): Promise<UserProfile> {
  try {
    const key = emailOrUsername.trim();
    const rows = await db
      .select()
      .from(users)
      .where(or(eq(users.email, key.toLowerCase()), eq(users.username, key)))
      .limit(1);

    const user = rows[0];
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      throw new Error('Invalid email/username or password.');
    }

    await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, user.id));
    return sanitizeUser(user);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Invalid email')) {
      throw error;
    }
    console.error('loginLocalUser failed:', error);
    throw new Error('Sign in failed. Please try again.', { cause: error });
  }
}

export async function upsertFirebaseUser(uid: string, email: string, suggestedName?: string): Promise<UserProfile> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing[0]) {
      const updated = await db
        .update(users)
        .set({ email: cleanEmail, lastSeenAt: new Date() })
        .where(eq(users.uid, uid))
        .returning();
      return sanitizeUser(updated[0]);
    }

    // Check if an account with the same email exists to link safely
    const byEmail = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
    if (byEmail[0]) {
      const updated = await db
        .update(users)
        .set({ uid, authProvider: 'firebase', lastSeenAt: new Date() })
        .where(eq(users.id, byEmail[0].id))
        .returning();
      return sanitizeUser(updated[0]);
    }

    const baseName = (suggestedName || cleanEmail.split('@')[0] || 'Explorer')
      .replace(/[^a-zA-Z0-9_ ]/g, '')
      .slice(0, 18)
      .trim() || 'Explorer';
    const uniqueName = `${baseName}_${crypto.randomInt(100, 999)}`;

    const inserted = await db
      .insert(users)
      .values({
        uid,
        username: uniqueName,
        email: cleanEmail,
        authProvider: 'firebase',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: cleanEmail, lastSeenAt: new Date() },
      })
      .returning();

    const user = inserted[0];
    await seedStarterInventory(user.id);
    await createWorldForUser(user.id, {
      name: `${baseName}'s World`,
      description: 'Open-space sandbox world synced with SQL.',
      biome: 'meadow',
      isPublic: true,
    });
    return sanitizeUser(user);
  } catch (error) {
    console.error('upsertFirebaseUser failed:', error);
    throw new Error('Could not sync player profile.', { cause: error });
  }
}

async function seedStarterInventory(userId: number) {
  const starter = [
    { itemType: 'stone_block', color: '#7C8594', quantity: 18 },
    { itemType: 'wood_plank', color: '#B57B45', quantity: 18 },
    { itemType: 'grass_block', color: '#56A34A', quantity: 15 },
    { itemType: 'brick_block', color: '#B85442', quantity: 12 },
    { itemType: 'crystal_block', color: '#8B5CF6', quantity: 8 },
    { itemType: 'gold_block', color: '#EAB308', quantity: 6 },
    { itemType: 'lantern', color: '#F59E0B', quantity: 8 },
    { itemType: 'glass_block', color: '#7DD3FC', quantity: 10 },
    // Starter Herbs & Cooking Pantry so separate inventory is ready right away
    { itemType: 'healing_herb', color: '#22C55E', quantity: 3 },
    { itemType: 'berry', color: '#E11D48', quantity: 2 },
    { itemType: 'wild_garlic', color: '#E2E8F0', quantity: 2 },
    { itemType: 'mushroom', color: '#F97316', quantity: 1 },
    { itemType: 'iron_ore', color: '#94A3B8', quantity: 2 },
  ];
  for (const item of starter) {
    await db
      .insert(inventoryItems)
      .values({ userId, ...item })
      .onConflictDoNothing();
  }
}

export async function updateAvatarProfile(
  uid: string,
  updates: {
    username?: string;
    avatarColor?: string;
    avatarShirt?: string;
    avatarPants?: string;
    avatarHair?: string;
    avatarSkin?: string;
    avatarAccessory?: AccessoryType;
    avatarBio?: string;
  },
): Promise<UserProfile> {
  try {
    const clean: Record<string, unknown> = { lastSeenAt: new Date() };
    if (updates.username) clean.username = updates.username.trim().slice(0, 24);
    if (updates.avatarColor) clean.avatarColor = updates.avatarColor;
    if (updates.avatarShirt) clean.avatarShirt = updates.avatarShirt;
    if (updates.avatarPants) clean.avatarPants = updates.avatarPants;
    if (updates.avatarHair) clean.avatarHair = updates.avatarHair;
    if (updates.avatarSkin) clean.avatarSkin = updates.avatarSkin;
    if (updates.avatarAccessory) clean.avatarAccessory = updates.avatarAccessory;
    if (typeof updates.avatarBio === 'string') clean.avatarBio = updates.avatarBio.slice(0, 140);

    const rows = await db
      .update(users)
      .set(clean)
      .where(eq(users.uid, uid))
      .returning();
    if (!rows[0]) throw new Error('Player not found.');
    return sanitizeUser(rows[0]);
  } catch (error) {
    console.error('updateAvatarProfile failed:', error);
    throw new Error('Could not save avatar profile.', { cause: error });
  }
}

export async function listWorldsForUser(uid?: string) {
  try {
    const currentUser = uid ? await getUserByUid(uid) : null;
    const rows = await db
      .select({
        id: worlds.id,
        ownerId: worlds.ownerId,
        ownerName: users.username,
        name: worlds.name,
        description: worlds.description,
        biome: worlds.biome,
        seed: worlds.seed,
        isPublic: worlds.isPublic,
        inviteCode: worlds.inviteCode,
        timeOfDay: worlds.timeOfDay,
        maxPlayers: worlds.maxPlayers,
        objectCount: worlds.objectCount,
        createdAt: worlds.createdAt,
        updatedAt: worlds.updatedAt,
      })
      .from(worlds)
      .innerJoin(users, eq(worlds.ownerId, users.id))
      .where(
        currentUser
          ? or(eq(worlds.isPublic, true), eq(worlds.ownerId, currentUser.id))
          : eq(worlds.isPublic, true),
      )
      .orderBy(desc(worlds.updatedAt));
    return rows;
  } catch (error) {
    console.error('listWorldsForUser failed:', error);
    throw new Error('Could not load worlds.', { cause: error });
  }
}

export async function createWorldForUser(
  ownerId: number,
  input: {
    name: string;
    description?: string;
    biome: BiomeId;
    isPublic?: boolean;
  },
) {
  try {
    const biome: BiomeId = BIOMES[input.biome] ? input.biome : 'meadow';
    const seed = crypto.randomInt(1000, 999999);
    const inviteCode = generateInviteCode();

    const inserted = await db
      .insert(worlds)
      .values({
        ownerId,
        name: input.name.trim().slice(0, 48),
        description: (input.description ?? '').trim().slice(0, 200),
        biome,
        seed,
        isPublic: input.isPublic ?? true,
        inviteCode,
        timeOfDay: 0.34,
        objectCount: 200,
      })
      .returning();

    const world = inserted[0];

    // Seed EXACTLY 200 persistent interactive SQL objects
    const objects = generateInitialWorldObjects(seed, biome);
    const chunkSize = 50;
    for (let i = 0; i < objects.length; i += chunkSize) {
      const slice = objects.slice(i, i + chunkSize).map((obj) => ({
        worldId: world.id,
        type: obj.type,
        color: obj.color,
        x: obj.x,
        y: obj.y,
        z: obj.z,
        scale: obj.scale,
        rotationY: obj.rotationY,
        isCollectible: obj.isCollectible,
      }));
      await db.insert(worldObjects).values(slice);
    }

    // Seed 10 combat enemies for this world
    const enemies = generateInitialEnemies(seed, biome);
    await db.insert(worldEnemies).values(
      enemies.map((e) => ({
        worldId: world.id,
        ...e,
        isAlive: true,
      })),
    );

    return world;
  } catch (error) {
    console.error('createWorldForUser failed:', error);
    throw new Error('Could not create world.', { cause: error });
  }
}

export async function ensureDefaultShowcaseWorlds() {
  try {
    const existing = await db.select({ id: worlds.id }).from(worlds).limit(1);
    if (existing.length > 0) return;

    const systemUid = 'system:kanapix-architect';
    const [arch] = await db
      .insert(users)
      .values({
        uid: systemUid,
        username: 'KANA Architect',
        email: 'architect@kanapix.world',
        authProvider: 'system',
        avatarColor: '#1D4ED8',
        avatarShirt: '#0F172A',
        avatarAccessory: 'crown',
        avatarBio: 'World builder & realm keeper.',
        level: 5,
        xp: 620,
        score: 2450,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { lastSeenAt: new Date() },
      })
      .returning();

    await createWorldForUser(arch.id, {
      name: 'Emerald Valley',
      description: 'Open green meadows with 200 interactive objects, oak groves, watchtowers, and roaming slimes.',
      biome: 'meadow',
      isPublic: true,
    });
    await createWorldForUser(arch.id, {
      name: 'Crystal Peaks',
      description: 'Sparkling amethyst and cobalt mineral highland packed with 200 objects and crag golems.',
      biome: 'crystal',
      isPublic: true,
    });
    await createWorldForUser(arch.id, {
      name: 'Sunstone Oasis',
      description: 'Warm sandstone mesas and golden ruins with 200 collectible blocks, lanterns, and ember drakes.',
      biome: 'desert',
      isPublic: true,
    });
  } catch (error) {
    console.error('ensureDefaultShowcaseWorlds failed:', error);
  }
}

export async function getWorldStateById(worldId: number) {
  try {
    const worldRows = await db
      .select({
        id: worlds.id,
        ownerId: worlds.ownerId,
        ownerName: users.username,
        name: worlds.name,
        description: worlds.description,
        biome: worlds.biome,
        seed: worlds.seed,
        isPublic: worlds.isPublic,
        inviteCode: worlds.inviteCode,
        timeOfDay: worlds.timeOfDay,
        maxPlayers: worlds.maxPlayers,
        objectCount: worlds.objectCount,
        createdAt: worlds.createdAt,
        updatedAt: worlds.updatedAt,
      })
      .from(worlds)
      .innerJoin(users, eq(worlds.ownerId, users.id))
      .where(eq(worlds.id, worldId))
      .limit(1);

    const world = worldRows[0];
    if (!world) return null;

    // Auto-respawn enemies whose respawnAt has passed
    await db
      .update(worldEnemies)
      .set({
        isAlive: true,
        hp: sql`${worldEnemies.maxHp}`,
        respawnAt: null,
      })
      .where(
        and(
          eq(worldEnemies.worldId, worldId),
          eq(worldEnemies.isAlive, false),
          sql`${worldEnemies.respawnAt} IS NOT NULL AND ${worldEnemies.respawnAt} <= NOW()`,
        ),
      );

    let [objects, enemies, messages] = await Promise.all([
      db.select().from(worldObjects).where(eq(worldObjects.worldId, worldId)),
      db.select().from(worldEnemies).where(eq(worldEnemies.worldId, worldId)),
      db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.worldId, worldId))
        .orderBy(desc(chatMessages.createdAt))
        .limit(30),
    ]);

    // Ensure every world has a default Safe House already built!
    const hasSafeBeacon = objects.some((o) => o.type === 'safe_beacon');
    if (!hasSafeBeacon) {
      const starterHouse = generateStarterSafeHouseObjects(world.seed, world.biome as BiomeId);
      const insertedHouse = await db
        .insert(worldObjects)
        .values(
          starterHouse.map((obj) => ({
            worldId,
            type: obj.type,
            color: obj.color,
            x: obj.x,
            y: obj.y,
            z: obj.z,
            scale: obj.scale,
            rotationY: obj.rotationY,
            isCollectible: obj.isCollectible,
          })),
        )
        .returning();
      objects = [...objects, ...insertedHouse];
      await db
        .update(worlds)
        .set({ objectCount: objects.length, updatedAt: new Date() })
        .where(eq(worlds.id, worldId));
    } else {
      // Also ensure existing worlds get default Cooking Station & Weapon Forge if missing
      const starterDefs = generateStarterSafeHouseObjects(world.seed, world.biome as BiomeId);
      const missingStations = starterDefs.filter(
        (d) =>
          (d.type === 'cooking_station' && !objects.some((o) => o.type === 'cooking_station')) ||
          (d.type === 'crafting_station' && !objects.some((o) => o.type === 'crafting_station')),
      );
      if (missingStations.length > 0) {
        const insertedStations = await db
          .insert(worldObjects)
          .values(
            missingStations.map((obj) => ({
              worldId,
              type: obj.type,
              color: obj.color,
              x: obj.x,
              y: obj.y,
              z: obj.z,
              scale: obj.scale,
              rotationY: obj.rotationY,
              isCollectible: obj.isCollectible,
            })),
          )
          .returning();
        objects = [...objects, ...insertedStations];
        await db
          .update(worlds)
          .set({ objectCount: objects.length, updatedAt: new Date() })
          .where(eq(worlds.id, worldId));
      }
    }

    return {
      world,
      objects,
      enemies,
      messages: messages.reverse(),
    };
  } catch (error) {
    console.error('getWorldStateById failed:', error);
    throw new Error('Could not load world state.', { cause: error });
  }
}

export async function getWorldByInviteCode(code: string) {
  try {
    const clean = code.trim().toUpperCase();
    const rows = await db
      .select()
      .from(worlds)
      .where(eq(worlds.inviteCode, clean))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('getWorldByInviteCode failed:', error);
    throw new Error('Could not look up invite code.', { cause: error });
  }
}

export async function deleteWorldIfOwner(worldId: number, ownerId: number) {
  try {
    const deleted = await db
      .delete(worlds)
      .where(and(eq(worlds.id, worldId), eq(worlds.ownerId, ownerId)))
      .returning({ id: worlds.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('deleteWorldIfOwner failed:', error);
    throw new Error('Could not delete world.', { cause: error });
  }
}

export async function placeWorldObject(input: {
  worldId: number;
  userId: number;
  type: ObjectType;
  color: string;
  x: number;
  y: number;
  z: number;
  scale?: number;
  rotationY?: number;
}) {
  try {
    const [inserted] = await db
      .insert(worldObjects)
      .values({
        worldId: input.worldId,
        placedByUserId: input.userId,
        type: input.type,
        color: input.color,
        x: Math.round(input.x * 100) / 100,
        y: Math.round(input.y * 100) / 100,
        z: Math.round(input.z * 100) / 100,
        scale: input.scale ?? 1,
        rotationY: input.rotationY ?? 0,
        isCollectible: true,
      })
      .returning();

    await db
      .update(worlds)
      .set({
        objectCount: sql`${worlds.objectCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(worlds.id, input.worldId));

    // Grant build XP & stat update
    const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
    let updatedUser: UserProfile | undefined;
    if (user) {
      const newXp = user.xp + 10;
      const [u] = await db
        .update(users)
        .set({
          xp: newXp,
          level: computeLevelFromXp(newXp),
          score: user.score + 15,
          blocksPlaced: user.blocksPlaced + 1,
          lastSeenAt: new Date(),
        })
        .where(eq(users.id, user.id))
        .returning();
      updatedUser = sanitizeUser(u);
    }

    return { object: inserted, user: updatedUser };
  } catch (error) {
    console.error('placeWorldObject failed:', error);
    throw new Error('Could not place block in world.', { cause: error });
  }
}

export async function mineWorldObject(worldId: number, objectId: number, userId: number, returnToInventory = true) {
  try {
    const [removed] = await db
      .delete(worldObjects)
      .where(and(eq(worldObjects.id, objectId), eq(worldObjects.worldId, worldId)))
      .returning();
    if (!removed) return null;

    await db
      .update(worlds)
      .set({
        objectCount: sql`GREATEST(0, ${worlds.objectCount} - 1)`,
        updatedAt: new Date(),
      })
      .where(eq(worlds.id, worldId));

    // Add back to player's SQL inventory when picking up (skip when deleting directly).
    // Chopping a tree yields usable Oak Planks & Oak Logs so players can build right away!
    let choppedWood: { planks: number; logs: number } | undefined;
    if (returnToInventory) {
      if (removed.type === 'tree') {
        choppedWood = { planks: 3, logs: 2 };
        await db
          .insert(inventoryItems)
          .values({
            userId,
            itemType: 'wood_plank',
            color: '#B57B45',
            quantity: 3,
          })
          .onConflictDoUpdate({
            target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
            set: { quantity: sql`${inventoryItems.quantity} + 3` },
          });
        await db
          .insert(inventoryItems)
          .values({
            userId,
            itemType: 'oak_block',
            color: '#9A6338',
            quantity: 2,
          })
          .onConflictDoUpdate({
            target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
            set: { quantity: sql`${inventoryItems.quantity} + 2` },
          });
      } else {
        await db
          .insert(inventoryItems)
          .values({
            userId,
            itemType: removed.type,
            color: removed.color,
            quantity: 1,
          })
          .onConflictDoUpdate({
            target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
            set: { quantity: sql`${inventoryItems.quantity} + 1` },
          });
      }
    }

    // Grant mining XP & score
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    let updatedUser: UserProfile | undefined;
    if (user) {
      const newXp = user.xp + (removed.type === 'tree' ? 14 : 8);
      const [u] = await db
        .update(users)
        .set({
          xp: newXp,
          level: computeLevelFromXp(newXp),
          score: user.score + (removed.type === 'tree' ? 18 : 10),
          blocksMined: user.blocksMined + 1,
          lastSeenAt: new Date(),
        })
        .where(eq(users.id, user.id))
        .returning();
      updatedUser = sanitizeUser(u);
    }

    return { removed, user: updatedUser, choppedWood };
  } catch (error) {
    console.error('mineWorldObject failed:', error);
    throw new Error('Could not pick up object.', { cause: error });
  }
}

export async function hitWorldEnemy(
  worldId: number,
  enemyId: number,
  userId: number,
  damage: number,
) {
  try {
    const clampedDamage = Math.max(5, Math.min(80, Math.round(damage)));
    const [enemy] = await db
      .select()
      .from(worldEnemies)
      .where(and(eq(worldEnemies.id, enemyId), eq(worldEnemies.worldId, worldId)))
      .limit(1);

    if (!enemy || !enemy.isAlive) return null;

    const newHp = Math.max(0, enemy.hp - clampedDamage);
    const killed = newHp === 0;
    const respawnAt = killed ? new Date(Date.now() + 20_000) : null;

    const [updatedEnemy] = await db
      .update(worldEnemies)
      .set({
        hp: newHp,
        isAlive: !killed,
        respawnAt,
      })
      .where(eq(worldEnemies.id, enemy.id))
      .returning();

    let updatedUser: UserProfile | undefined;
    const droppedLoot: Array<{ itemType: ObjectType; label: string; color: string; category: 'dress' | 'weapon' | 'ore'; qty: number }> = [];
    if (killed) {
      const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (user) {
        const newXp = user.xp + enemy.xpReward;
        const [u] = await db
          .update(users)
          .set({
            xp: newXp,
            level: computeLevelFromXp(newXp),
            score: user.score + enemy.xpReward * 2,
            enemiesDefeated: user.enemiesDefeated + 1,
            lastSeenAt: new Date(),
          })
          .where(eq(users.id, user.id))
          .returning();
        updatedUser = sanitizeUser(u);
      }

      // Drop matching wearable Dress/Outfit + Weapon + Bonus Block straight into SQL inventory!
      const dropTable: Record<
        string,
        {
          dress: { type: ObjectType; label: string; color: string };
          weapon: { type: ObjectType; label: string; color: string };
          ore: { type: ObjectType; label: string; color: string };
        }
      > = {
        slime: {
          dress: { type: 'ranger_tunic', label: 'Ranger Dress', color: '#16A34A' },
          weapon: { type: 'emerald_spear', label: 'Emerald Halberd', color: '#10B981' },
          ore: { type: 'crystal_block', label: 'Crystal', color: '#8B5CF6' },
        },
        golem: {
          dress: { type: 'knight_plate', label: 'Knight Armor Dress', color: '#64748B' },
          weapon: { type: 'iron_sword', label: 'Iron Knight Sword', color: '#CBD5E1' },
          ore: { type: 'iron_ore', label: 'Iron Ore', color: '#94A3B8' },
        },
        sentinel: {
          dress: { type: 'mage_robe', label: 'Amethyst Mage Dress', color: '#7C3AED' },
          weapon: { type: 'crystal_blade', label: 'Crystal Katana', color: '#A855F7' },
          ore: { type: 'emerald_ore', label: 'Emerald Ore', color: '#10B981' },
        },
        drake: {
          dress: { type: 'warlord_armor', label: 'Royal Warlord Dress', color: '#EAB308' },
          weapon: { type: 'ember_hammer', label: 'Ember War Hammer', color: '#F97316' },
          ore: { type: 'gold_block', label: 'Gold Block', color: '#EAB308' },
        },
      };

      const drops = dropTable[enemy.kind] ?? dropTable.slime;
      const grantDrop = async (itemType: ObjectType, color: string, qty: number, label: string, category: 'dress' | 'weapon' | 'ore') => {
        await db
          .insert(inventoryItems)
          .values({ userId, itemType, color, quantity: qty })
          .onConflictDoUpdate({
            target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
            set: { quantity: sql`${inventoryItems.quantity} + ${qty}` },
          });
        droppedLoot.push({ itemType, label, color, category, qty });
      };

      await grantDrop(drops.dress.type, drops.dress.color, 1, drops.dress.label, 'dress');
      await grantDrop(drops.weapon.type, drops.weapon.color, 1, drops.weapon.label, 'weapon');
      await grantDrop(drops.ore.type, drops.ore.color, 2, drops.ore.label, 'ore');
    }

    return { enemy: updatedEnemy, killed, user: updatedUser, droppedLoot };
  } catch (error) {
    console.error('hitWorldEnemy failed:', error);
    throw new Error('Combat action failed.', { cause: error });
  }
}

export async function updateWorldTimeOfDay(worldId: number, timeOfDay: number) {
  try {
    const clamped = Math.max(0, Math.min(1, timeOfDay));
    const [updated] = await db
      .update(worlds)
      .set({ timeOfDay: clamped, updatedAt: new Date() })
      .where(eq(worlds.id, worldId))
      .returning({ id: worlds.id, timeOfDay: worlds.timeOfDay });
    return updated ?? null;
  } catch (error) {
    console.error('updateWorldTimeOfDay failed:', error);
    throw new Error('Could not update time of day.', { cause: error });
  }
}

export async function getInventoryForUser(userId: number) {
  try {
    return await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.userId, userId))
      .orderBy(desc(inventoryItems.quantity));
  } catch (error) {
    console.error('getInventoryForUser failed:', error);
    throw new Error('Could not load inventory.', { cause: error });
  }
}

export async function getFriendsAndPlayers(userId: number) {
  try {
    const myFriends = await db
      .select({
        id: users.id,
        username: users.username,
        avatarColor: users.avatarColor,
        avatarShirt: users.avatarShirt,
        avatarAccessory: users.avatarAccessory,
        level: users.level,
        score: users.score,
        lastSeenAt: users.lastSeenAt,
      })
      .from(friendships)
      .innerJoin(users, eq(friendships.friendId, users.id))
      .where(eq(friendships.userId, userId));

    const suggestions = await db
      .select({
        id: users.id,
        username: users.username,
        avatarColor: users.avatarColor,
        avatarShirt: users.avatarShirt,
        avatarAccessory: users.avatarAccessory,
        level: users.level,
        score: users.score,
        lastSeenAt: users.lastSeenAt,
      })
      .from(users)
      .where(and(ne(users.id, userId), ne(users.authProvider, 'system')))
      .orderBy(desc(users.score))
      .limit(20);

    const friendIds = new Set(myFriends.map((f) => f.id));
    return {
      friends: myFriends,
      players: suggestions.filter((p) => !friendIds.has(p.id)),
    };
  } catch (error) {
    console.error('getFriendsAndPlayers failed:', error);
    throw new Error('Could not load friends list.', { cause: error });
  }
}

export async function addFriendByUsernameOrId(userId: number, targetUsername: string) {
  try {
    const clean = targetUsername.trim();
    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.username, clean))
      .limit(1);
    if (!target) throw new Error('Player not found.');
    if (target.id === userId) throw new Error('You cannot add yourself.');

    await db
      .insert(friendships)
      .values({ userId, friendId: target.id, status: 'accepted' })
      .onConflictDoNothing();
    await db
      .insert(friendships)
      .values({ userId: target.id, friendId: userId, status: 'accepted' })
      .onConflictDoNothing();

    return {
      id: target.id,
      username: target.username,
      avatarColor: target.avatarColor,
      avatarShirt: target.avatarShirt,
      avatarAccessory: target.avatarAccessory,
      level: target.level,
      score: target.score,
      lastSeenAt: target.lastSeenAt,
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('not found') || error.message.includes('yourself'))) {
      throw error;
    }
    console.error('addFriendByUsernameOrId failed:', error);
    throw new Error('Could not add friend.', { cause: error });
  }
}

export async function removeFriend(userId: number, friendId: number) {
  try {
    await db
      .delete(friendships)
      .where(
        or(
          and(eq(friendships.userId, userId), eq(friendships.friendId, friendId)),
          and(eq(friendships.userId, friendId), eq(friendships.friendId, userId)),
        ),
      );
    return true;
  } catch (error) {
    console.error('removeFriend failed:', error);
    throw new Error('Could not remove friend.', { cause: error });
  }
}

export async function getLeaderboard() {
  try {
    return await db
      .select({
        id: users.id,
        username: users.username,
        avatarColor: users.avatarColor,
        avatarAccessory: users.avatarAccessory,
        level: users.level,
        score: users.score,
        enemiesDefeated: users.enemiesDefeated,
        blocksPlaced: users.blocksPlaced,
        blocksMined: users.blocksMined,
      })
      .from(users)
      .orderBy(desc(users.score))
      .limit(15);
  } catch (error) {
    console.error('getLeaderboard failed:', error);
    throw new Error('Could not load leaderboard.', { cause: error });
  }
}

export async function saveChatMessage(worldId: number, userId: number, username: string, content: string) {
  try {
    const clean = content.trim().slice(0, 240);
    if (!clean) return null;
    const [msg] = await db
      .insert(chatMessages)
      .values({ worldId, userId, username, content: clean })
      .returning();
    return msg;
  } catch (error) {
    console.error('saveChatMessage failed:', error);
    throw new Error('Could not send message.', { cause: error });
  }
}

export async function digGroundForLoot(worldId: number, userId: number, x: number, y: number, z: number) {
  try {
    const roll = Math.random();
    let itemType: ObjectType = 'dirt_block';
    let color = '#8B5E3C';
    let label = 'Dirt Block';
    let quantity = 2;

    if (roll < 0.07) {
      itemType = 'diamond_ore';
      color = '#38BDF8';
      label = 'Diamond Ore';
      quantity = 1;
    } else if (roll < 0.17) {
      itemType = 'emerald_ore';
      color = '#10B981';
      label = 'Emerald Ore';
      quantity = 1;
    } else if (roll < 0.30) {
      itemType = 'gold_block';
      color = '#EAB308';
      label = 'Gold Block';
      quantity = 1;
    } else if (roll < 0.48) {
      itemType = 'iron_ore';
      color = '#94A3B8';
      label = 'Iron Ore';
      quantity = 1;
    } else if (roll < 0.72) {
      itemType = 'stone_block';
      color = '#7C8594';
      label = 'Stone Block';
      quantity = 2;
    }

    const rx = Math.round(x * 2) / 2;
    const rz = Math.round(z * 2) / 2;
    const ry = Math.round(y * 100) / 100;

    // Persist visible pit crater marker in the SQL world
    const [pit] = await db
      .insert(worldObjects)
      .values({
        worldId,
        placedByUserId: userId,
        type: 'pit_hole',
        color: '#5C3D28',
        x: rx,
        y: ry,
        z: rz,
        scale: 1,
        rotationY: Math.round(Math.random() * Math.PI * 2 * 100) / 100,
        isCollectible: false,
      })
      .returning();

    await db
      .update(worlds)
      .set({
        objectCount: sql`${worlds.objectCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(worlds.id, worldId));

    // Upsert loot into SQL inventory
    await db
      .insert(inventoryItems)
      .values({
        userId,
        itemType,
        color,
        quantity,
      })
      .onConflictDoUpdate({
        target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
        set: { quantity: sql`${inventoryItems.quantity} + ${quantity}` },
      });

    // Grant digging XP & stat update
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    let updatedUser: UserProfile | undefined;
    if (user) {
      const xpGain = itemType === 'diamond_ore' ? 28 : itemType === 'emerald_ore' ? 18 : itemType === 'iron_ore' ? 12 : 6;
      const newXp = user.xp + xpGain;
      const [u] = await db
        .update(users)
        .set({
          xp: newXp,
          level: computeLevelFromXp(newXp),
          score: user.score + xpGain * 2,
          blocksMined: user.blocksMined + 1,
          lastSeenAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();
      updatedUser = sanitizeUser(u);
    }

    await recordMissionCounter(userId, 'dig', 1);
    const inventory = await getInventoryForUser(userId);
    return { pit, loot: { itemType, color, label, quantity }, inventory, user: updatedUser };
  } catch (error) {
    console.error('digGroundForLoot failed:', error);
    throw new Error('Could not dig ground.', { cause: error });
  }
}

export async function grantHuntFood(userId: number, animalKind: AnimalKind) {
  try {
    let itemType: ObjectType = 'raw_meat';
    let quantity = 1;

    if (animalKind === 'chicken') {
      if (Math.random() < 0.45) {
        itemType = 'berry';
        quantity = 2;
      } else {
        itemType = 'raw_meat';
        quantity = 1;
      }
    } else if (animalKind === 'boar') {
      itemType = 'cooked_roast';
      quantity = 1;
    } else if (animalKind === 'deer') {
      itemType = Math.random() < 0.35 ? 'cooked_roast' : 'raw_meat';
      quantity = 1;
    } else {
      itemType = 'raw_meat';
      quantity = 2;
    }

    const meta = FOOD_ITEMS[itemType] ?? { label: 'Roast Meat', color: '#B45309', hpRestore: 25, hungerRestore: 30 };

    await db
      .insert(inventoryItems)
      .values({
        userId,
        itemType,
        color: meta.color,
        quantity,
      })
      .onConflictDoUpdate({
        target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
        set: { quantity: sql`${inventoryItems.quantity} + ${quantity}` },
      });

    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    let updatedUser: UserProfile | undefined;
    if (user) {
      const newXp = user.xp + 22;
      const [u] = await db
        .update(users)
        .set({
          xp: newXp,
          level: computeLevelFromXp(newXp),
          score: user.score + 30,
          lastSeenAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();
      updatedUser = sanitizeUser(u);
    }

    await recordMissionCounter(userId, 'hunt', 1);
    const inventory = await getInventoryForUser(userId);
    return {
      food: { itemType, color: meta.color, label: meta.label, quantity },
      inventory,
      user: updatedUser,
    };
  } catch (error) {
    console.error('grantHuntFood failed:', error);
    throw new Error('Could not collect hunted food.', { cause: error });
  }
}

export async function consumeFoodItem(userId: number, itemType: string) {
  try {
    const meta = FOOD_ITEMS[itemType];
    if (!meta) return null;

    const rows = await db
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.userId, userId), eq(inventoryItems.itemType, itemType)))
      .limit(1);

    const existing = rows[0];
    if (!existing || existing.quantity <= 0) return null;

    if (existing.quantity === 1) {
      await db.delete(inventoryItems).where(eq(inventoryItems.id, existing.id));
    } else {
      await db
        .update(inventoryItems)
        .set({ quantity: sql`GREATEST(0, ${inventoryItems.quantity} - 1)` })
        .where(eq(inventoryItems.id, existing.id));
    }

    const inventory = await getInventoryForUser(userId);
    return {
      consumed: { itemType, label: meta.label },
      hpRestore: meta.hpRestore,
      hungerRestore: meta.hungerRestore,
      inventory,
    };
  } catch (error) {
    console.error('consumeFoodItem failed:', error);
    throw new Error('Could not eat food item.', { cause: error });
  }
}

export async function gatherHerbOrIngredient(userId: number, itemType: ObjectType) {
  try {
    const isLight = itemType === 'glow_crystal';
    const meta = isLight
      ? { label: 'Light Crystal', color: '#38BDF8', pantryGroup: 'light' as const }
      : FOOD_ITEMS[itemType];
    if (!meta) throw new Error('Invalid gatherable item.');
    const qty = itemType === 'berry' || itemType === 'glow_crystal' ? 2 : 1;

    await db
      .insert(inventoryItems)
      .values({
        userId,
        itemType,
        color: meta.color,
        quantity: qty,
      })
      .onConflictDoUpdate({
        target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
        set: { quantity: sql`${inventoryItems.quantity} + ${qty}` },
      });

    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    let updatedUser: UserProfile | undefined;
    if (user) {
      const newXp = user.xp + 10;
      const [u] = await db
        .update(users)
        .set({
          xp: newXp,
          level: computeLevelFromXp(newXp),
          score: user.score + 15,
          lastSeenAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();
      updatedUser = sanitizeUser(u);
    }

    await recordMissionCounter(userId, 'gather', 1);
    const inventory = await getInventoryForUser(userId);
    return {
      gathered: { itemType, label: meta.label, color: meta.color, quantity: qty, pantryGroup: meta.pantryGroup },
      inventory,
      user: updatedUser,
    };
  } catch (error) {
    console.error('gatherHerbOrIngredient failed:', error);
    throw new Error('Could not gather item.', { cause: error });
  }
}

export async function cookRecipeForUser(userId: number, recipeId: string) {
  const recipe = COOKING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) {
    throw new Error('Recipe not found.');
  }

  try {
    const result = await db.transaction(async (tx) => {
      const userInv = await tx
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.userId, userId));

      for (const req of recipe.ingredients) {
        const have = userInv
          .filter((row) => row.itemType === req.itemType)
          .reduce((sum, row) => sum + row.quantity, 0);
        if (have < req.qty) {
          throw new Error(`Need ${req.qty}× ${req.label} to cook ${recipe.label}.`);
        }
      }

      for (const req of recipe.ingredients) {
        let remaining = req.qty;
        const matchingRows = userInv.filter((row) => row.itemType === req.itemType && row.quantity > 0);
        for (const row of matchingRows) {
          if (remaining <= 0) break;
          const take = Math.min(row.quantity, remaining);
          remaining -= take;
          if (row.quantity - take <= 0) {
            await tx.delete(inventoryItems).where(eq(inventoryItems.id, row.id));
          } else {
            await tx
              .update(inventoryItems)
              .set({ quantity: row.quantity - take })
              .where(eq(inventoryItems.id, row.id));
          }
        }
      }

      await tx
        .insert(inventoryItems)
        .values({
          userId,
          itemType: recipe.resultType,
          color: recipe.color,
          quantity: 1,
        })
        .onConflictDoUpdate({
          target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
          set: { quantity: sql`${inventoryItems.quantity} + 1` },
        });

      const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      let updatedUser: UserProfile | undefined;
      if (user) {
        const newXp = user.xp + 24;
        const [u] = await tx
          .update(users)
          .set({
            xp: newXp,
            level: computeLevelFromXp(newXp),
            score: user.score + 35,
            lastSeenAt: new Date(),
          })
          .where(eq(users.id, userId))
          .returning();
        updatedUser = sanitizeUser(u);
      }

      const inventory = await tx
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.userId, userId))
        .orderBy(desc(inventoryItems.quantity));

      return {
        cooked: { itemType: recipe.resultType, label: recipe.label, color: recipe.color },
        inventory,
        user: updatedUser,
      };
    });

    await recordMissionCounter(userId, 'cook', 1);
    return result;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Need ')) {
      throw error;
    }
    console.error('cookRecipeForUser failed:', error);
    throw new Error('Could not cook recipe.', { cause: error });
  }
}

export async function craftWeaponForUser(userId: number, weaponType: string) {
  const recipe = WEAPON_MAP[weaponType] ?? WEAPON_RECIPES.find((w) => w.type === weaponType);
  if (!recipe) {
    throw new Error('Weapon recipe not found.');
  }

  try {
    const result = await db.transaction(async (tx) => {
      const userInv = await tx
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.userId, userId));

      for (const req of recipe.ingredients) {
        const have = userInv
          .filter((row) => row.itemType === req.itemType)
          .reduce((sum, row) => sum + row.quantity, 0);
        if (have < req.qty) {
          throw new Error(`Need ${req.qty}× ${req.label} to craft ${recipe.label}.`);
        }
      }

      for (const req of recipe.ingredients) {
        let remaining = req.qty;
        const matchingRows = userInv.filter((row) => row.itemType === req.itemType && row.quantity > 0);
        for (const row of matchingRows) {
          if (remaining <= 0) break;
          const take = Math.min(row.quantity, remaining);
          remaining -= take;
          if (row.quantity - take <= 0) {
            await tx.delete(inventoryItems).where(eq(inventoryItems.id, row.id));
          } else {
            await tx
              .update(inventoryItems)
              .set({ quantity: row.quantity - take })
              .where(eq(inventoryItems.id, row.id));
          }
        }
      }

      await tx
        .insert(inventoryItems)
        .values({
          userId,
          itemType: recipe.type,
          color: recipe.color,
          quantity: 1,
        })
        .onConflictDoUpdate({
          target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
          set: { quantity: sql`${inventoryItems.quantity} + 1` },
        });

      const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      let updatedUser: UserProfile | undefined;
      if (user) {
        const newXp = user.xp + 36;
        const [u] = await tx
          .update(users)
          .set({
            xp: newXp,
            level: computeLevelFromXp(newXp),
            score: user.score + 60,
            lastSeenAt: new Date(),
          })
          .where(eq(users.id, userId))
          .returning();
        updatedUser = sanitizeUser(u);
      }

      const inventory = await tx
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.userId, userId))
        .orderBy(desc(inventoryItems.quantity));

      return {
        crafted: { type: recipe.type, label: recipe.label, damage: recipe.damage, color: recipe.color },
        inventory,
        user: updatedUser,
      };
    });

    await recordMissionCounter(userId, 'craft_weapon', 1);
    return result;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Need ')) {
      throw error;
    }
    console.error('craftWeaponForUser failed:', error);
    throw new Error('Could not craft weapon.', { cause: error });
  }
}

async function recordMissionCounter(userId: number, missionKey: MissionKey, delta = 1) {
  try {
    await db
      .insert(userMissionCounters)
      .values({
        userId,
        missionKey,
        count: delta,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [userMissionCounters.userId, userMissionCounters.missionKey],
        set: {
          count: sql`${userMissionCounters.count} + ${delta}`,
          updatedAt: new Date(),
        },
      });
  } catch (err) {
    console.warn('recordMissionCounter warning:', err);
  }
}

export async function getMissionStateForUser(userId: number): Promise<{
  progress: Record<MissionKey, number>;
  claimed: string[];
}> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const placedRows = await db
    .select({
      type: worldObjects.type,
      cnt: sql<number>`COUNT(*)::int`,
    })
    .from(worldObjects)
    .where(eq(worldObjects.placedByUserId, userId))
    .groupBy(worldObjects.type);

  const countByType = new Map<string, number>();
  for (const row of placedRows) {
    countByType.set(row.type, Number(row.cnt) || 0);
  }

  const counterRows = await db
    .select({
      missionKey: userMissionCounters.missionKey,
      count: userMissionCounters.count,
    })
    .from(userMissionCounters)
    .where(eq(userMissionCounters.userId, userId));
  const counters = new Map<string, number>();
  for (const row of counterRows) {
    counters.set(row.missionKey, Number(row.count) || 0);
  }

  const claimRows = await db
    .select({ missionId: missionClaims.missionId })
    .from(missionClaims)
    .where(eq(missionClaims.userId, userId));
  const claimed = claimRows.map((r) => r.missionId);

  const sumMatching = (types: ObjectType[] | Set<ObjectType>) => {
    let total = 0;
    for (const [t, c] of countByType.entries()) {
      if (types instanceof Set ? types.has(t as ObjectType) : types.includes(t as ObjectType)) {
        total += c;
      }
    }
    return total;
  };

  const progress: Record<MissionKey, number> = {
    gather: counters.get('gather') ?? 0,
    cook: counters.get('cook') ?? 0,
    build: user?.blocksPlaced ?? 0,
    dig: Math.max(user?.blocksMined ?? 0, counters.get('dig') ?? 0),
    craft_weapon: counters.get('craft_weapon') ?? 0,
    hunt: counters.get('hunt') ?? 0,
    defeat_enemy: user?.enemiesDefeated ?? 0,
    build_tower: sumMatching(MISSIONS.find((m) => m.id === 'm_bp_watchtower')?.requiredTypes ?? []),
    build_cottage: sumMatching(MISSIONS.find((m) => m.id === 'm_bp_cottage')?.requiredTypes ?? []),
    build_bridge: sumMatching(MISSIONS.find((m) => m.id === 'm_bp_bridge')?.requiredTypes ?? []),
    build_palace: sumMatching(MISSIONS.find((m) => m.id === 'm_bp_palace')?.requiredTypes ?? []),
    place_lights: sumMatching(LIGHT_BLOCK_TYPES),
  };

  return { progress, claimed };
}

export async function claimMissionReward(userId: number, missionId: string) {
  const mission = MISSIONS.find((m) => m.id === missionId);
  if (!mission) throw new Error('Mission not found.');

  const state = await getMissionStateForUser(userId);
  if (state.claimed.includes(missionId)) {
    throw new Error('ALREADY_CLAIMED:Reward already claimed for this mission.');
  }
  const actualCount = state.progress[mission.key] ?? 0;
  if (actualCount < mission.goal) {
    throw new Error(`NOT_COMPLETED:Complete the mission first (${actualCount}/${mission.goal}).`);
  }

  try {
    return await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(missionClaims)
        .values({
          userId,
          missionId,
          claimedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ missionId: missionClaims.missionId });
      if (inserted.length === 0) {
        throw new Error('ALREADY_CLAIMED:Reward already claimed for this mission.');
      }

      for (const reward of mission.itemRewards) {
        await tx
          .insert(inventoryItems)
          .values({
            userId,
            itemType: reward.itemType,
            color: reward.color,
            quantity: reward.qty,
          })
          .onConflictDoUpdate({
            target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
            set: { quantity: sql`${inventoryItems.quantity} + ${reward.qty}` },
          });
      }

      const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      let updatedUser: UserProfile | undefined;
      if (user) {
        const newXp = user.xp + mission.xpReward;
        const [u] = await tx
          .update(users)
          .set({
            xp: newXp,
            level: computeLevelFromXp(newXp),
            score: user.score + mission.scoreReward,
            lastSeenAt: new Date(),
          })
          .where(eq(users.id, userId))
          .returning();
        updatedUser = sanitizeUser(u);
      }

      const inventory = await tx
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.userId, userId))
        .orderBy(desc(inventoryItems.quantity));

      return {
        mission: { id: mission.id, title: mission.title, xpReward: mission.xpReward },
        inventory,
        user: updatedUser,
        claimed: [...state.claimed, missionId],
        progress: state.progress,
      };
    });
  } catch (error) {
    if (error instanceof Error && (error.message.startsWith('ALREADY_CLAIMED:') || error.message.startsWith('NOT_COMPLETED:'))) {
      throw error;
    }
    console.error('claimMissionReward failed:', error);
    throw new Error('Could not claim mission reward.', { cause: error });
  }
}

export async function buyShopItem(userId: number, shopItemId: string) {
  const item = VILLAGE_SHOP_ITEMS.find((i) => i.id === shopItemId);
  if (!item) {
    throw new Error('Shop item not found.');
  }

  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      if (!user) {
        throw new Error('Account not found.');
      }
      if (user.score < item.costScore) {
        throw new Error(`Need ${item.costScore} coins (score) to buy ${item.label}.`);
      }

      const [updatedRow] = await tx
        .update(users)
        .set({
          score: user.score - item.costScore,
          lastSeenAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();

      await tx
        .insert(inventoryItems)
        .values({
          userId,
          itemType: item.itemType,
          color: item.color,
          quantity: item.qty,
        })
        .onConflictDoUpdate({
          target: [inventoryItems.userId, inventoryItems.itemType, inventoryItems.color],
          set: { quantity: sql`${inventoryItems.quantity} + ${item.qty}` },
        });

      const inventory = await tx
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.userId, userId))
        .orderBy(desc(inventoryItems.quantity));

      return {
        bought: { id: item.id, label: item.label, qty: item.qty, costScore: item.costScore },
        inventory,
        user: sanitizeUser(updatedRow),
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Need ')) {
      throw error;
    }
    console.error('buyShopItem failed:', error);
    throw new Error('Could not complete shop purchase.', { cause: error });
  }
}

