import {
  boolean,
  integer,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  authProvider: text('auth_provider').notNull().default('local'),
  avatarColor: text('avatar_color').notNull().default('#2563EB'),
  avatarShirt: text('avatar_shirt').notNull().default('#1D4ED8'),
  avatarPants: text('avatar_pants').notNull().default('#1E293B'),
  avatarHair: text('avatar_hair').notNull().default('#3B2A1E'),
  avatarSkin: text('avatar_skin').notNull().default('#F1C27D'),
  avatarAccessory: text('avatar_accessory').notNull().default('visor'),
  avatarBio: text('avatar_bio').notNull().default('Explorer in KANA PIX'),
  level: integer('level').notNull().default(1),
  xp: integer('xp').notNull().default(0),
  score: integer('score').notNull().default(0),
  enemiesDefeated: integer('enemies_defeated').notNull().default(0),
  blocksPlaced: integer('blocks_placed').notNull().default(0),
  blocksMined: integer('blocks_mined').notNull().default(0),
  lastSeenAt: timestamp('last_seen_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const worlds = pgTable('worlds', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  biome: text('biome').notNull().default('meadow'),
  seed: integer('seed').notNull(),
  isPublic: boolean('is_public').notNull().default(true),
  inviteCode: text('invite_code').notNull().unique(),
  timeOfDay: real('time_of_day').notNull().default(0.32),
  maxPlayers: integer('max_players').notNull().default(8),
  objectCount: integer('object_count').notNull().default(200),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const worldObjects = pgTable('world_objects', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(),
  color: text('color').notNull(),
  x: real('x').notNull(),
  y: real('y').notNull(),
  z: real('z').notNull(),
  scale: real('scale').notNull().default(1),
  rotationY: real('rotation_y').notNull().default(0),
  placedByUserId: integer('placed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  isCollectible: boolean('is_collectible').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const worldEnemies = pgTable('world_enemies', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id, { onDelete: 'cascade' })
    .notNull(),
  kind: text('kind').notNull(),
  name: text('name').notNull(),
  color: text('color').notNull(),
  x: real('x').notNull(),
  y: real('y').notNull(),
  z: real('z').notNull(),
  hp: integer('hp').notNull(),
  maxHp: integer('max_hp').notNull(),
  damage: integer('damage').notNull(),
  xpReward: integer('xp_reward').notNull(),
  isAlive: boolean('is_alive').notNull().default(true),
  respawnAt: timestamp('respawn_at'),
});

export const inventoryItems = pgTable(
  'inventory_items',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    itemType: text('item_type').notNull(),
    color: text('color').notNull(),
    quantity: integer('quantity').notNull().default(0),
  },
  (table) => [
    uniqueIndex('inventory_user_item_color_idx').on(
      table.userId,
      table.itemType,
      table.color,
    ),
  ],
);

export const friendships = pgTable(
  'friendships',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    friendId: integer('friend_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('accepted'),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [uniqueIndex('friendship_pair_idx').on(table.userId, table.friendId)],
);

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  worldId: integer('world_id')
    .references(() => worlds.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  username: text('username').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const missionClaims = pgTable(
  'mission_claims',
  {
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    missionId: text('mission_id').notNull(),
    claimedAt: timestamp('claimed_at').defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.missionId] })],
);

export const userMissionCounters = pgTable(
  'user_mission_counters',
  {
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    missionKey: text('mission_key').notNull(),
    count: integer('count').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.missionKey] })],
);
