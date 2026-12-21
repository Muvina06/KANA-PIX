import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Gamepad2,
  Hammer,
  Home,
  Leaf,
  Lightbulb,
  MessageSquare,
  Pickaxe,
  RotateCcw,
  Send,
  Settings,
  Shield,
  Shirt,
  Shovel,
  Sparkles,
  Store,
  Sun,
  Swords,
  TreePine,
  Trophy,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  type AnimalKind,
  BLOCK_CATALOG,
  BUILD_COLORS,
  type CameraViewMode,
  type ChatMessageData,
  FOOD_ITEMS,
  type ForageKind,
  type InventoryItemData,
  MISSIONS,
  type MissionKey,
  type ObjectType,
  OUTFIT_MAP,
  OUTFIT_TYPE_SET,
  type RemotePlayerState,
  type UserProfile,
  type VillageShopId,
  WEAPON_MAP,
  type WorldEnemyData,
  type WorldObjectData,
  type WorldSummary,
  xpForLevel,
} from '../shared/gameTypes.ts';
import {
  WorldViewport,
  type ActiveToolMode,
  type DamageNumberEvent,
  type GraphicsQuality,
  type MinimapSnapshot,
  type NearbyInteractInfo,
  type TargetEnemyInfo,
  type TutorialStepKey,
  type WorldViewportHandle,
} from '../game/WorldViewport.tsx';
import { Minimap } from './Minimap.tsx';
import { TouchControlsOverlay } from './TouchControlsOverlay.tsx';
import { BlockActionPrompt, CookingStationModal, WeaponForgeModal } from './StationModals.tsx';
import { MinecraftHotbar, MissionsModal, SettingsModal } from './GameOptionsAndMissions.tsx';
import { VillageShopModal } from './VillageShopModal.tsx';
import { KanaPixLogo } from './KanaPixLogo.tsx';
import { TutorialOverlay, type TutorialProgress } from './TutorialOverlay.tsx';
import { apiFetch, getActiveAuthToken } from '../lib/api.ts';
import { soundEngine } from '../game/audio.ts';

interface Props {
  worldId: number;
  user: UserProfile | null;
  inventory: InventoryItemData[];
  onExit: () => void;
  onRequireAuth: () => void;
  onUserUpdate: (user: UserProfile) => void;
  onInventoryUpdate: (items: InventoryItemData[]) => void;
}

const VIEW_MODES: Array<{ id: CameraViewMode; label: string }> = [
  { id: 'third_person', label: '3rd Person' },
  { id: 'first_person', label: '1st Person' },
  { id: 'isometric', label: 'Isometric' },
  { id: 'drone', label: 'Drone 360°' },
];

const GRAPHICS_LEVELS: Array<{ id: GraphicsQuality; label: string }> = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];

const TUTORIAL_STORAGE_KEY = 'kanapix_tutorial_dismissed';

export function GameShell({
  worldId,
  user,
  inventory,
  onExit,
  onRequireAuth,
  onUserUpdate,
  onInventoryUpdate,
}: Props) {
  const viewportRef = useRef<WorldViewportHandle>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [world, setWorld] = useState<WorldSummary | null>(null);
  const [objects, setObjects] = useState<WorldObjectData[]>([]);
  const [enemies, setEnemies] = useState<WorldEnemyData[]>([]);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [hp, setHp] = useState(100);
  const [hunger, setHunger] = useState(100);
  const [inSafeZone, setInSafeZone] = useState(false);
  const [touchPadOn, setTouchPadOn] = useState(true);
  const [damageFlash, setDamageFlash] = useState(false);
  const [damageNumbers, setDamageNumbers] = useState<DamageNumberEvent[]>([]);
  const [targetEnemy, setTargetEnemy] = useState<TargetEnemyInfo | null>(null);
  const [toolMode, setToolMode] = useState<ActiveToolMode>('build');
  const [viewMode, setViewMode] = useState<CameraViewMode>('third_person');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('high');
  const [selectedBlock, setSelectedBlock] = useState<ObjectType>('stone_block');
  const [selectedColor, setSelectedColor] = useState('#2563EB');
  const [timeOfDay, setTimeOfDay] = useState(0.34);
  const [dockOpen, setDockOpen] = useState(false);
  const [dockTab, setDockTab] = useState<'blocks' | 'colors' | 'camera' | 'bag' | 'outfits' | 'herbs'>('blocks');
  const [stationModal, setStationModal] = useState<'cooking' | 'crafting' | null>(null);
  const [activeShopId, setActiveShopId] = useState<VillageShopId | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [showCrosshair, setShowCrosshair] = useState(true);
  const [nearbyInteract, setNearbyInteract] = useState<NearbyInteractInfo | null>(null);
  const [selectedPlacedBlock, setSelectedPlacedBlock] = useState<WorldObjectData | null>(null);
  const [equippedWeapon, setEquippedWeapon] = useState<string>(() => {
    try {
      return localStorage.getItem('kanapix_equipped_weapon') || '';
    } catch {
      return '';
    }
  });
  const [missionProgress, setMissionProgress] = useState<Record<MissionKey, number>>({
    gather: 0,
    cook: 0,
    build: 0,
    dig: 0,
    craft_weapon: 0,
    hunt: 0,
    defeat_enemy: 0,
    build_tower: 0,
    build_cottage: 0,
    build_bridge: 0,
    build_palace: 0,
    place_lights: 0,
  });
  const [claimedMissions, setClaimedMissions] = useState<string[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [soundOn, setSoundOn] = useState(true);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [contextMsg, setContextMsg] = useState('');

  // First-run Tutorial & live progress checklist
  const [tutorialModal, setTutorialModal] = useState<'welcome' | 'guide' | null>(() => {
    try {
      return localStorage.getItem(TUTORIAL_STORAGE_KEY) === '1' ? null : 'welcome';
    } catch {
      return 'welcome';
    }
  });
  const [tutorialProgress, setTutorialProgress] = useState<TutorialProgress>({
    move: false,
    look: false,
    mine: false,
    build: false,
    dig: false,
    hunt: false,
    fight: false,
    camera: false,
  });

  const [minimap, setMinimap] = useState<MinimapSnapshot>({
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    enemies: [],
    remotes: [],
    objects: [],
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const markTutorial = useCallback((step: TutorialStepKey) => {
    setTutorialProgress((prev) => (prev[step] ? prev : { ...prev, [step]: true }));
  }, []);

  // Sync strictly verified mission progress & one-time claims directly from PostgreSQL
  const refreshMissionsFromServer = useCallback(async () => {
    if (!user) {
      setClaimedMissions([]);
      return;
    }
    try {
      const state = await apiFetch<{
        progress: Record<MissionKey, number>;
        claimed: string[];
      }>('/api/missions/state');
      if (state.progress) setMissionProgress((prev) => ({ ...prev, ...state.progress }));
      if (Array.isArray(state.claimed)) setClaimedMissions(state.claimed);
    } catch {
      // keep existing state cleanly
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setMissionProgress({
        gather: 0,
        cook: 0,
        build: 0,
        dig: 0,
        craft_weapon: 0,
        hunt: 0,
        defeat_enemy: 0,
        build_tower: 0,
        build_cottage: 0,
        build_bridge: 0,
        build_palace: 0,
        place_lights: 0,
      });
      setClaimedMissions([]);
      return;
    }
    void refreshMissionsFromServer();
  }, [user?.id, refreshMissionsFromServer]);

  const incMission = useCallback(
    (_mKey: MissionKey) => {
      // Refresh authoritative counters directly from PostgreSQL instead of trusting client increments
      void refreshMissionsFromServer();
    },
    [refreshMissionsFromServer],
  );

  const handleDamageNumber = useCallback((evt: DamageNumberEvent) => {
    setDamageNumbers((prev) => [...prev.slice(-14), evt]);
    window.setTimeout(() => {
      setDamageNumbers((prev) => prev.filter((item) => item.id !== evt.id));
    }, 900);
  }, []);

  // Load initial world state from SQL
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    apiFetch<{
      world: WorldSummary;
      objects: WorldObjectData[];
      enemies: WorldEnemyData[];
      messages: ChatMessageData[];
      players: RemotePlayerState[];
    }>(`/api/worlds/${worldId}`)
      .then((res) => {
        if (!active) return;
        setWorld(res.world);
        setObjects(res.objects);
        setEnemies(res.enemies);
        setMessages(res.messages);
        setRemotePlayers(res.players.filter((p) => p.uid !== user?.uid));
        setTimeOfDay(res.world.timeOfDay ?? 0.34);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load world.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [worldId]);

  // Real-time Co-op WebSocket
  useEffect(() => {
    let closed = false;
    let reconnectTimer = 0;

    const connect = async () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = async () => {
        if (!user) return;
        const token = await getActiveAuthToken();
        socket.send(
          JSON.stringify({ event: 'join', worldId, token: token ?? undefined }),
        );
      };

      socket.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          if (data.event === 'presence:sync' && Array.isArray(data.players)) {
            setRemotePlayers(data.players.filter((p: RemotePlayerState) => p.uid !== user?.uid));
          } else if (data.event === 'player:join' && data.player) {
            if (data.player.uid === user?.uid) return;
            setRemotePlayers((prev) =>
              prev.some((p) => p.uid === data.player.uid) ? prev : [...prev, data.player],
            );
            showToast(`${data.player.username} joined the world.`);
          } else if (data.event === 'player:leave' && data.uid) {
            setRemotePlayers((prev) => prev.filter((p) => p.uid !== data.uid));
          } else if (data.event === 'player:move' && data.player) {
            if (data.player.uid === user?.uid) return;
            setRemotePlayers((prev) => {
              const idx = prev.findIndex((p) => p.uid === data.player.uid);
              if (idx === -1) return [...prev, data.player];
              const next = [...prev];
              next[idx] = data.player;
              return next;
            });
          } else if (data.event === 'object:placed' && data.object) {
            setObjects((prev) =>
              prev.some((o) => o.id === data.object.id) ? prev : [...prev, data.object],
            );
          } else if (data.event === 'object:removed' && typeof data.objectId === 'number') {
            setObjects((prev) => prev.filter((o) => o.id !== data.objectId));
          } else if (data.event === 'enemy:updated' && data.enemy) {
            setEnemies((prev) => {
              const idx = prev.findIndex((e) => e.id === data.enemy.id);
              if (idx === -1) return [...prev, data.enemy];
              const next = [...prev];
              next[idx] = data.enemy;
              return next;
            });
            if (data.killed) {
              soundEngine.playEnemyDefeated();
              showToast(`${data.attackerName} defeated ${data.enemy.name}!`);
            }
          } else if (data.event === 'chat:message' && data.message) {
            setMessages((prev) =>
              prev.some((m) => m.id === data.message.id) ? prev : [...prev.slice(-49), data.message],
            );
          } else if (data.event === 'world:time' && typeof data.timeOfDay === 'number') {
            setTimeOfDay(data.timeOfDay);
          }
        } catch {
          // ignore malformed frame
        }
      };

      socket.onclose = () => {
        if (!closed) reconnectTimer = window.setTimeout(connect, 2500);
      };
    };

    connect();

    return () => {
      closed = true;
      clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [worldId, user?.uid, showToast]);

  // Keyboard shortcuts (Minecraft-style 1–9 hotbar + V camera + H dock)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.code === 'KeyH') setDockOpen((v) => !v);
      else if (e.code === 'Digit1') setToolMode('fight');
      else if (e.code === 'Digit2') setToolMode('mine');
      else if (e.code === 'Digit3') setToolMode('dig');
      else if (e.code === 'Digit4') {
        setSelectedBlock('stone_block');
        setSelectedColor('#7C8594');
        setToolMode('build');
      } else if (e.code === 'Digit5') {
        setSelectedBlock('wood_plank');
        setSelectedColor('#B57B45');
        setToolMode('build');
      } else if (e.code === 'Digit6') {
        setSelectedBlock('brick_block');
        setSelectedColor('#B85442');
        setToolMode('build');
      } else if (e.code === 'Digit7') {
        setSelectedBlock('glass_block');
        setSelectedColor('#7DD3FC');
        setToolMode('build');
      } else if (e.code === 'Digit8') {
        const herb = inventory.find((i) => i.quantity > 0 && (i.itemType === 'herb_tea' || i.itemType === 'healing_herb'));
        if (herb) void handleEatFood(herb.itemType);
        else showToast('No healing herbs or tea in your bag.');
      } else if (e.code === 'Digit9') {
        const food = inventory.find(
          (i) => i.quantity > 0 && Boolean(FOOD_ITEMS[i.itemType]) && i.itemType !== 'healing_herb' && i.itemType !== 'herb_tea',
        );
        if (food) void handleEatFood(food.itemType);
        else showToast('No food left in your pantry.');
      } else if (e.code === 'KeyV') {
        markTutorial('camera');
        setViewMode((prev) => {
          const idx = VIEW_MODES.findIndex((m) => m.id === prev);
          return VIEW_MODES[(idx + 1) % VIEW_MODES.length].id;
        });
      } else if (e.code === 'Slash' && e.shiftKey) {
        setTutorialModal('guide');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [markTutorial, inventory, showToast]);

  // Gentle survival hunger decay while exploring
  useEffect(() => {
    if (!user || loading) return;
    const timer = window.setInterval(() => {
      setHunger((prev) => Math.max(8, prev - 1));
    }, 18000);
    return () => window.clearInterval(timer);
  }, [user, loading]);

  // Safe House HP regeneration when protected inside your sanctuary
  useEffect(() => {
    if (!inSafeZone || loading) return;
    const timer = window.setInterval(() => {
      setHp((prev) => (prev < 100 ? Math.min(100, prev + 2) : prev));
    }, 2200);
    return () => window.clearInterval(timer);
  }, [inSafeZone, loading]);

  const handlePlaceObject = useCallback(
    async (pos: { x: number; y: number; z: number; type: ObjectType; color: string }) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{ object: WorldObjectData; user?: UserProfile }>(
          `/api/worlds/${worldId}/objects`,
          { method: 'POST', body: JSON.stringify(pos) },
        );
        setObjects((prev) => (prev.some((o) => o.id === res.object.id) ? prev : [...prev, res.object]));
        if (res.user) onUserUpdate(res.user);
        void refreshMissionsFromServer();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not place block.');
      }
    },
    [user, worldId, onRequireAuth, onUserUpdate, refreshMissionsFromServer, showToast],
  );

  const handleMineObject = useCallback(
    async (objectId: number, mode: 'pickup' | 'delete' = 'pickup') => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const suffix = mode === 'delete' ? '?mode=delete' : '';
        const res = await apiFetch<{
          removed: WorldObjectData;
          user?: UserProfile;
          inventory: InventoryItemData[];
          choppedWood?: { planks: number; logs: number };
        }>(`/api/worlds/${worldId}/objects/${objectId}${suffix}`, { method: 'DELETE' });
        setObjects((prev) => prev.filter((o) => o.id !== objectId));
        setSelectedPlacedBlock(null);
        if (res.user) onUserUpdate(res.user);
        if (res.inventory) onInventoryUpdate(res.inventory);
        void refreshMissionsFromServer();
        if (res.choppedWood) {
          showToast(`Chopped tree! +${res.choppedWood.planks} Oak Planks & +${res.choppedWood.logs} Oak Logs added!`);
        } else {
          showToast(
            mode === 'delete'
              ? `Deleted ${res.removed.type.replace('_', ' ')}`
              : `Returned ${res.removed.type.replace('_', ' ')} to your Bag`,
          );
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update block.');
      }
    },
    [user, worldId, onRequireAuth, onUserUpdate, onInventoryUpdate, refreshMissionsFromServer, showToast],
  );

  const handleGatherItem = useCallback(
    async (kind: ForageKind) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{
          gathered: { itemType: ObjectType; label: string; quantity: number };
          inventory: InventoryItemData[];
          user?: UserProfile;
        }>(`/api/worlds/${worldId}/gather`, {
          method: 'POST',
          body: JSON.stringify({ itemType: kind }),
        });
        onInventoryUpdate(res.inventory);
        if (res.user) onUserUpdate(res.user);
        incMission('gather');
        showToast(
          kind === 'glow_crystal'
            ? `Collected +${res.gathered.quantity} Light Crystal into your bag!`
            : `Gathered +${res.gathered.quantity} ${res.gathered.label} into Herbs & Pantry!`,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not gather item.');
      }
    },
    [user, worldId, onRequireAuth, onInventoryUpdate, onUserUpdate, incMission, showToast],
  );

  const handleCookRecipe = useCallback(
    async (recipeId: string) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{
          cooked: { itemType: ObjectType; label: string };
          inventory: InventoryItemData[];
          user?: UserProfile;
        }>('/api/inventory/cook', {
          method: 'POST',
          body: JSON.stringify({ recipeId }),
        });
        onInventoryUpdate(res.inventory);
        if (res.user) onUserUpdate(res.user);
        incMission('cook');
        soundEngine.playEnemyDefeated();
        showToast(`Cooked ${res.cooked.label}! Saved to your Herbs & Pantry.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not cook recipe.');
      }
    },
    [user, onRequireAuth, onInventoryUpdate, onUserUpdate, incMission, showToast],
  );

  const handleEquipWeapon = useCallback(
    (weaponType: ObjectType) => {
      setEquippedWeapon(weaponType);
      try {
        localStorage.setItem('kanapix_equipped_weapon', weaponType);
      } catch {
        // ignore storage restrictions
      }
      const def = WEAPON_MAP[weaponType];
      showToast(`Equipped ${def?.label ?? weaponType.replace('_', ' ')} (${def?.damage ?? 20} DMG)!`);
    },
    [showToast],
  );

  const handleCraftWeapon = useCallback(
    async (weaponType: ObjectType) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{
          crafted: { type: ObjectType; label: string; damage: number };
          inventory: InventoryItemData[];
          user?: UserProfile;
        }>('/api/inventory/craft-weapon', {
          method: 'POST',
          body: JSON.stringify({ weaponType }),
        });
        onInventoryUpdate(res.inventory);
        if (res.user) onUserUpdate(res.user);
        handleEquipWeapon(res.crafted.type);
        incMission('craft_weapon');
        soundEngine.playEnemyDefeated();
        showToast(`Forged & equipped ${res.crafted.label} (${res.crafted.damage} DMG)!`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not craft weapon.');
      }
    },
    [user, onRequireAuth, onInventoryUpdate, onUserUpdate, handleEquipWeapon, incMission, showToast],
  );

  const handleDigGround = useCallback(
    async (pos: { x: number; y: number; z: number }) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{
          pit: WorldObjectData;
          loot: { itemType: ObjectType; color: string; label: string; quantity: number };
          inventory: InventoryItemData[];
          user?: UserProfile;
        }>(`/api/worlds/${worldId}/dig`, {
          method: 'POST',
          body: JSON.stringify(pos),
        });
        setObjects((prev) => (prev.some((o) => o.id === res.pit.id) ? prev : [...prev, res.pit]));
        if (res.inventory) onInventoryUpdate(res.inventory);
        if (res.user) onUserUpdate(res.user);
        incMission('dig');
        showToast(`Dug up +${res.loot.quantity} ${res.loot.label}!`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not dig here.');
      }
    },
    [user, worldId, onRequireAuth, onUserUpdate, onInventoryUpdate, incMission, showToast],
  );

  const handleHuntAnimal = useCallback(
    async (animalKind: AnimalKind) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{
          food: { itemType: ObjectType; color: string; label: string; quantity: number };
          inventory: InventoryItemData[];
          user?: UserProfile;
        }>(`/api/worlds/${worldId}/hunt`, {
          method: 'POST',
          body: JSON.stringify({ animalKind }),
        });
        if (res.inventory) onInventoryUpdate(res.inventory);
        if (res.user) onUserUpdate(res.user);
        incMission('hunt');
        showToast(`Hunted +${res.food.quantity} ${res.food.label}! Tap Eat to heal.`);
      } catch {
        // silent fallback
      }
    },
    [user, worldId, onRequireAuth, onUserUpdate, onInventoryUpdate, incMission, showToast],
  );

  const handleEatFood = useCallback(
    async (specificType?: string) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      const chosen =
        specificType ??
        inventory.find((i) => i.quantity > 0 && Boolean(FOOD_ITEMS[i.itemType]))?.itemType;
      if (!chosen) {
        showToast('Hunt deer, boar, sheep, or hens to get food!');
        return;
      }
      try {
        const res = await apiFetch<{
          consumed: { itemType: string; label: string };
          hpRestore: number;
          hungerRestore: number;
          inventory: InventoryItemData[];
        }>('/api/inventory/eat', {
          method: 'POST',
          body: JSON.stringify({ itemType: chosen }),
        });
        onInventoryUpdate(res.inventory);
        setHp((prev) => Math.min(100, prev + res.hpRestore));
        setHunger((prev) => Math.min(100, prev + res.hungerRestore));
        soundEngine.playEnemyDefeated();
        showToast(`Ate ${res.consumed.label} (+${res.hpRestore} HP, +${res.hungerRestore} Food)`);
      } catch {
        showToast('No food left in your bag.');
      }
    },
    [user, inventory, onRequireAuth, onInventoryUpdate, showToast],
  );

  const handleHitEnemy = useCallback(
    async (enemyId: number, damage: number) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{
          enemy: WorldEnemyData;
          killed: boolean;
          user?: UserProfile;
          inventory?: InventoryItemData[];
          droppedLoot?: Array<{ itemType: ObjectType; label: string; category: 'dress' | 'weapon' | 'ore'; qty: number }>;
        }>(`/api/worlds/${worldId}/enemies/${enemyId}/hit`, {
          method: 'POST',
          body: JSON.stringify({ damage }),
        });
        setEnemies((prev) => prev.map((e) => (e.id === res.enemy.id ? res.enemy : e)));
        if (res.user) onUserUpdate(res.user);
        if (res.inventory) onInventoryUpdate(res.inventory);
        if (res.killed) {
          soundEngine.playEnemyDefeated();
          incMission('defeat_enemy');
          setHp((prev) => Math.min(100, prev + 20));
          const dressDrop = res.droppedLoot?.find((d) => d.category === 'dress');
          const weaponDrop = res.droppedLoot?.find((d) => d.category === 'weapon');
          if (dressDrop && weaponDrop) {
            showToast(`Loot: ${dressDrop.label} + ${weaponDrop.label}! Check Blocks & Gear tab.`);
          } else {
            showToast(`+${res.enemy.xpReward} XP · +20 HP · Gear loot dropped!`);
          }
        }
      } catch {
        // enemy already defeated
      }
    },
    [user, worldId, onRequireAuth, onUserUpdate, onInventoryUpdate, incMission, showToast],
  );

  const handleEquipOutfit = useCallback(
    async (outfitType: ObjectType) => {
      const def = OUTFIT_MAP[outfitType];
      if (!def) return;
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
          method: 'PUT',
          body: JSON.stringify({
            avatarColor: def.avatarColor,
            avatarShirt: def.avatarShirt,
            avatarPants: def.avatarPants,
            avatarHair: def.avatarHair,
            avatarAccessory: def.avatarAccessory,
          }),
        });
        onUserUpdate(res.user);
        soundEngine.playEnemyDefeated();
        showToast(`Wearing ${def.label}!`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not wear outfit.');
      }
    },
    [user, onRequireAuth, onUserUpdate, showToast],
  );

  const handleResetOutfit = useCallback(async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          avatarColor: '#2563EB',
          avatarShirt: '#1D4ED8',
          avatarPants: '#1E293B',
          avatarHair: '#3B2A1E',
          avatarAccessory: 'visor',
        }),
      });
      onUserUpdate(res.user);
      showToast('Switched back to Starter Outfit!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not reset outfit.');
    }
  }, [user, onRequireAuth, onUserUpdate, showToast]);

  const handleClaimMission = useCallback(
    async (missionId: string) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      const m = MISSIONS.find((item) => item.id === missionId);
      if (!m) return;
      if (claimedMissions.includes(missionId)) return;
      if ((missionProgress[m.key] ?? 0) < m.goal) {
        showToast(`Complete ${m.title} first (${missionProgress[m.key] ?? 0}/${m.goal}).`);
        return;
      }
      try {
        const res = await apiFetch<{
          mission: { id: string; title: string; xpReward: number };
          inventory: InventoryItemData[];
          user?: UserProfile;
          claimed?: string[];
          progress?: Record<MissionKey, number>;
        }>('/api/missions/claim', {
          method: 'POST',
          body: JSON.stringify({ missionId }),
        });
        onInventoryUpdate(res.inventory);
        if (res.user) onUserUpdate(res.user);
        if (Array.isArray(res.claimed)) setClaimedMissions(res.claimed);
        else setClaimedMissions((prev) => (prev.includes(missionId) ? prev : [...prev, missionId]));
        if (res.progress) setMissionProgress((prev) => ({ ...prev, ...res.progress }));
        soundEngine.playEnemyDefeated();
        showToast(`Claimed ${res.mission.title} (+${res.mission.xpReward} XP)!`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not claim mission reward.');
        void refreshMissionsFromServer();
      }
    },
    [user, claimedMissions, missionProgress, onRequireAuth, onInventoryUpdate, onUserUpdate, refreshMissionsFromServer, showToast],
  );

  const handleBuyShopItem = useCallback(
    async (itemId: string) => {
      if (!user) {
        onRequireAuth();
        return;
      }
      try {
        const res = await apiFetch<{
          bought: { id: string; label: string; qty: number; costScore: number };
          inventory: InventoryItemData[];
          user?: UserProfile;
        }>('/api/shop/buy', {
          method: 'POST',
          body: JSON.stringify({ itemId }),
        });
        onInventoryUpdate(res.inventory);
        if (res.user) onUserUpdate(res.user);
        soundEngine.playEnemyDefeated();
        showToast(`Bought +${res.bought.qty} ${res.bought.label}!`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not buy item.');
      }
    },
    [user, onRequireAuth, onInventoryUpdate, onUserUpdate, showToast],
  );

  const handlePlayerMove = useCallback(
    (state: {
      x: number;
      y: number;
      z: number;
      rotationY: number;
      action: 'idle' | 'walk' | 'attack' | 'mine' | 'build';
    }) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ event: 'move', ...state }));
      }
    },
    [],
  );

  const handlePlayerDamaged = useCallback(
    (damage: number) => {
      setDamageFlash(true);
      window.setTimeout(() => setDamageFlash(false), 260);
      setHp((prev) => {
        const next = Math.max(0, prev - damage);
        if (next === 0) {
          viewportRef.current?.teleportSpawn();
          showToast('Respawned at home plaza.');
          return 100;
        }
        return next;
      });
    },
    [showToast],
  );

  const handleTimeChange = (val: number) => {
    setTimeOfDay(val);
    if (user) {
      apiFetch(`/api/worlds/${worldId}/time`, {
        method: 'PATCH',
        body: JSON.stringify({ timeOfDay: val }),
      }).catch(() => {});
    }
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const text = chatInput.trim();
    if (!text) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event: 'chat', content: text }));
      setChatInput('');
    } else {
      showToast('Reconnecting to world chat...');
    }
  };

  const handleScreenshot = () => {
    const url = viewportRef.current?.captureScreenshot();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `kanapix-${world?.name?.toLowerCase().replace(/\s+/g, '-') || 'world'}.png`;
    a.click();
    showToast('Screenshot saved.');
  };

  const handleCopyInvite = () => {
    if (!world) return;
    navigator.clipboard?.writeText(world.inviteCode).catch(() => {});
    setCopiedCode(true);
    showToast(`Copied invite code: ${world.inviteCode}`);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleDismissTutorialForever = () => {
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
    } catch {
      // ignore storage failure
    }
    setTutorialModal(null);
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-slate-900 text-white flex flex-col items-center justify-center gap-3">
        <div className="font-display text-2xl font-bold tracking-tight">Loading world...</div>
        <p className="text-sm text-slate-400">Syncing 200+ objects, lighting & enemies</p>
      </div>
    );
  }

  if (loadError || !world) {
    return (
      <div className="fixed inset-0 bg-slate-100 flex flex-col items-center justify-center gap-4 p-6">
        <div className="text-lg font-semibold text-slate-900">{loadError || 'World not found.'}</div>
        <button
          type="button"
          onClick={onExit}
          className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Back to worlds
        </button>
      </div>
    );
  }

  const nextLevelXp = user ? xpForLevel(user.level) : 120;
  const xpPct = user ? Math.min(100, Math.round(((user.xp % nextLevelXp) / nextLevelXp) * 100)) : 0;
  const aliveEnemies = enemies.filter((e) => e.isAlive).length;
  const doneSteps = Object.values(tutorialProgress).filter(Boolean).length;
  const foodCount = inventory
    .filter((i) => Boolean(FOOD_ITEMS[i.itemType]))
    .reduce((sum, i) => sum + i.quantity, 0);
  const outfitInventory = inventory.filter((i) => OUTFIT_TYPE_SET.has(i.itemType));
  const blockWeaponInventory = inventory.filter((i) => !FOOD_ITEMS[i.itemType] && !OUTFIT_TYPE_SET.has(i.itemType));
  const herbsPantryInventory = inventory.filter((i) => Boolean(FOOD_ITEMS[i.itemType]));
  const activeWeaponDef = WEAPON_MAP[equippedWeapon];

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-900">
      {/* Isolated Full-Viewport 3D Canvas */}
      <div className="absolute inset-0">
        <WorldViewport
          ref={viewportRef}
          worldId={world.id}
          seed={world.seed}
          biome={world.biome}
          timeOfDay={timeOfDay}
          graphicsQuality={graphicsQuality}
          viewMode={viewMode}
          toolMode={toolMode}
          selectedBlock={selectedBlock}
          selectedColor={selectedColor}
          equippedWeaponDamage={activeWeaponDef?.damage ?? 20}
          equippedWeaponRange={activeWeaponDef?.range ?? 4.1}
          objects={objects}
          enemies={enemies}
          remotePlayers={remotePlayers}
          user={user}
          onPlaceObject={handlePlaceObject}
          onMineObject={(id) => handleMineObject(id, 'pickup')}
          onSelectPlacedBlock={setSelectedPlacedBlock}
          onOpenStation={setStationModal}
          onOpenShop={setActiveShopId}
          onDigGround={handleDigGround}
          onGatherItem={handleGatherItem}
          onHuntAnimal={handleHuntAnimal}
          onHitEnemy={handleHitEnemy}
          onPlayerMove={handlePlayerMove}
          onPlayerDamaged={handlePlayerDamaged}
          onHoverInfo={setHoverLabel}
          onMinimapUpdate={setMinimap}
          onDamageNumber={handleDamageNumber}
          onTargetEnemy={setTargetEnemy}
          onSafeZoneChange={setInSafeZone}
          onNearbyInteract={setNearbyInteract}
          onTutorialEvent={markTutorial}
          onContextError={setContextMsg}
        />
      </div>

      {/* LEFT 360° Camera Control + RIGHT Move Joystick & Spacious Action Icons (No floating cook/craft buttons!) */}
      {touchPadOn && (
        <TouchControlsOverlay
          toolMode={toolMode}
          foodCount={foodCount}
          dockOpen={dockOpen}
          onMove={(dx, dz) => viewportRef.current?.setVirtualMove(dx, dz)}
          onRotateCamera={(dyaw, dpitch) => viewportRef.current?.rotateCameraBy(dyaw, dpitch)}
          onSelectTool={setToolMode}
          onAction={() => viewportRef.current?.triggerAction()}
          onSlash={() => viewportRef.current?.triggerSlash()}
          onBolt={() => viewportRef.current?.castBolt()}
          onJump={() => viewportRef.current?.triggerJump()}
          onDash={() => viewportRef.current?.triggerDash()}
          onFortWall={() => {
            if (!user) {
              onRequireAuth();
              return;
            }
            viewportRef.current?.buildFortWall();
            showToast('Building Safe House + Campfire + Safe Beacon! Enemies cannot enter.');
          }}
          onGather={() => {
            if (!viewportRef.current?.gatherNearest()) {
              showToast('Walk near glowing herbs, ingredients, or light crystals to gather!');
            }
          }}
          onEatFood={() => handleEatFood()}
        />
      )}

      {/* Subtle Red Hit Vignette Flash */}
      {damageFlash && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            boxShadow: 'inset 0 0 110px 28px rgba(220, 38, 38, 0.55)',
          }}
        />
      )}

      {/* Floating Screen-Projected Damage Numbers */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {damageNumbers.map((d) => (
          <div
            key={d.id}
            className="damage-pop absolute font-display font-extrabold whitespace-nowrap"
            style={{
              left: d.x,
              top: d.y,
              color: d.color,
              fontSize: d.isCrit ? '22px' : '16px',
              textShadow: '0 2px 6px rgba(0,0,0,0.75)',
            }}
          >
            {d.text}
          </div>
        ))}
      </div>

      {/* Center Crosshair */}
      {showCrosshair && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center z-10">
          <div className="relative w-4 h-4 opacity-45">
            <span className={`absolute top-1/2 left-0 w-full h-px -translate-y-1/2 ${toolMode === 'fight' ? 'bg-rose-400' : 'bg-white'}`} />
            <span className={`absolute left-1/2 top-0 h-full w-px -translate-x-1/2 ${toolMode === 'fight' ? 'bg-rose-400' : 'bg-white'}`} />
          </div>
        </div>
      )}

      {/* Top-Left World & Player Status */}
      <div className="fixed top-3 left-3 z-20 flex items-start gap-2">
        <button
          type="button"
          onClick={onExit}
          className="h-10 px-2.5 rounded-lg bg-slate-950/85 border border-white/15 text-white hover:bg-slate-900 transition-colors flex items-center gap-2 text-sm font-medium whitespace-nowrap"
        >
          <KanaPixLogo size={24} />
          <ArrowLeft className="w-3.5 h-3.5 opacity-80" />
          Worlds
        </button>

        <div className="rounded-lg bg-slate-950/85 border border-white/15 px-3.5 py-2 text-white">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-sm whitespace-nowrap">{world.name}</span>
            <span className="text-xs text-slate-300 tabular-nums whitespace-nowrap">
              {objects.length} obj · {aliveEnemies} foes
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex items-center gap-1 text-xs font-mono text-sky-300 hover:text-sky-200 whitespace-nowrap"
              title="Copy co-op invite code"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {world.inviteCode}
            </button>
          </div>
          {user && (
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums">
              <div className="flex items-center gap-1.5">
                <span className="text-rose-300">HP</span>
                <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full bg-rose-500 transition-all" style={{ width: `${hp}%` }} />
                </div>
                <span className="text-slate-200">{hp}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-amber-300">Food</span>
                <div className="w-14 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full bg-amber-400 transition-all" style={{ width: `${hunger}%` }} />
                </div>
                <span className="text-slate-200">{hunger}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sky-300">Lv.{user.level}</span>
                <div className="w-12 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full bg-sky-400 transition-all" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
              <span className="text-slate-300">{remotePlayers.length + 1} online</span>
              {inSafeZone && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600/35 border border-emerald-400/50 text-emerald-200 font-sans font-semibold text-[10px]">
                  <Shield className="w-3 h-3" />
                  SAFE HOUSE · Enemies blocked
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Top-Center Upgraded Avatar-Style Enemy Profile Card */}
      {targetEnemy && (() => {
        const meta =
          targetEnemy.kind === 'drake'
            ? { role: 'Boss', accent: 'bg-orange-600', ring: 'border-orange-400/60', badge: 'text-orange-200' }
            : targetEnemy.kind === 'golem'
              ? { role: 'Tank', accent: 'bg-amber-600', ring: 'border-amber-400/60', badge: 'text-amber-200' }
              : targetEnemy.kind === 'sentinel'
                ? { role: 'Guardian', accent: 'bg-violet-600', ring: 'border-violet-400/60', badge: 'text-violet-200' }
                : { role: 'Swarm', accent: 'bg-emerald-600', ring: 'border-emerald-400/60', badge: 'text-emerald-200' };
        const pct = Math.max(2, Math.round((targetEnemy.hp / targetEnemy.maxHp) * 100));
        return (
          <div className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 z-20 hidden sm:block">
            <div className={`rounded-2xl bg-slate-950/92 border ${meta.ring} px-3.5 py-2.5 text-white min-w-[290px] shadow-2xl flex items-center gap-3`}>
              {/* Avatar-style Enemy Portrait Emblem */}
              <div className={`w-11 h-11 rounded-xl ${meta.accent} border-2 border-white/40 flex flex-col items-center justify-center shrink-0 shadow-md`}>
                <Swords className="w-5 h-5 text-white" />
                <span className="text-[8px] font-bold uppercase tracking-wider text-white/90 leading-none mt-0.5">
                  {meta.role}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display font-bold text-sm text-white truncate">
                    {targetEnemy.name}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-300 shrink-0">
                    {targetEnemy.dist}m
                  </span>
                </div>
                <div className="mt-1 w-full h-2.5 rounded-full bg-white/15 overflow-hidden border border-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-150"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums">
                  <span className={meta.badge}>
                    {targetEnemy.hp} / {targetEnemy.maxHp} HP
                  </span>
                  {inSafeZone ? (
                    <span className="text-emerald-300 font-semibold">Blocked by Safe Zone</span>
                  ) : (
                    <span className="text-slate-400">F Slash · Q Bolt</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Top-Right Utility Controls & Minimap */}
      <div className="fixed top-3 right-3 z-20 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              void refreshMissionsFromServer();
              setMissionsOpen(true);
            }}
            className="relative h-9 px-2.5 rounded-lg bg-amber-600/90 hover:bg-amber-500 border border-amber-300/50 flex items-center gap-1.5 text-xs font-semibold text-white whitespace-nowrap shadow-md"
            title="World Missions & Rewards"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Missions</span>
            {MISSIONS.some((m) => !claimedMissions.includes(m.id) && (missionProgress[m.key] ?? 0) >= m.goal) && (
              <span className="w-2 h-2 rounded-full bg-emerald-300 ring-2 ring-slate-950" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="h-9 w-9 rounded-lg bg-slate-950/85 border border-white/15 flex items-center justify-center text-white hover:bg-slate-900"
            title="Options & Settings"
            aria-label="Options and settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setTouchPadOn((v) => !v)}
            className={`h-9 w-9 rounded-lg border border-white/15 flex items-center justify-center text-white transition-colors ${
              touchPadOn ? 'bg-sky-700' : 'bg-slate-950/85 hover:bg-slate-900'
            }`}
            title={touchPadOn ? 'Hide swipe pads & action icons' : 'Show swipe pads & action icons'}
            aria-label="Toggle touch controls"
          >
            <Gamepad2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setTutorialModal('guide')}
            className="h-9 px-3 rounded-lg bg-blue-700 hover:bg-blue-600 border border-blue-400/30 flex items-center gap-1.5 text-xs font-semibold text-white whitespace-nowrap"
            title="Open tutorial & guidelines"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Guide ({doneSteps}/8)</span>
          </button>
          <button
            type="button"
            onClick={() => setChatOpen((v) => !v)}
            className={`h-9 w-9 rounded-lg border border-white/15 flex items-center justify-center text-white transition-colors ${
              chatOpen ? 'bg-blue-700' : 'bg-slate-950/85 hover:bg-slate-900'
            }`}
            title="Co-op chat"
            aria-label="Toggle chat"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              soundEngine.enabled = next;
            }}
            className="h-9 w-9 rounded-lg bg-slate-950/85 border border-white/15 flex items-center justify-center text-white hover:bg-slate-900"
            title={soundOn ? 'Mute sound' : 'Unmute sound'}
            aria-label="Toggle audio"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleScreenshot}
            className="hidden sm:flex h-9 w-9 rounded-lg bg-slate-950/85 border border-white/15 items-center justify-center text-white hover:bg-slate-900"
            title="Capture screenshot"
            aria-label="Capture screenshot"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => viewportRef.current?.resetCamera()}
            className="h-9 w-9 rounded-lg bg-slate-950/85 border border-white/15 flex items-center justify-center text-white hover:bg-slate-900"
            title="Reset 360° camera"
            aria-label="Reset camera"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="scale-[0.82] origin-top-right">
          <Minimap snapshot={minimap} />
        </div>
      </div>

      {/* Hover readout & transient toast */}
      {(hoverLabel || toast || contextMsg) && (
        <div className="pointer-events-none fixed top-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5">
          {hoverLabel && (
            <div className="px-3 py-1 rounded-md bg-slate-950/82 border border-white/15 text-xs text-white capitalize whitespace-nowrap">
              {hoverLabel}
            </div>
          )}
          {toast && (
            <div className="px-3.5 py-1.5 rounded-md bg-blue-700 text-white text-xs font-medium shadow-md whitespace-nowrap">
              {toast}
            </div>
          )}
          {contextMsg && (
            <div className="px-3.5 py-1.5 rounded-md bg-amber-600 text-white text-xs font-medium">
              {contextMsg}
            </div>
          )}
        </div>
      )}

      {/* Optional Co-op Chat Drawer */}
      {chatOpen && (
        <div className="fixed right-4 top-48 z-30 w-72 rounded-xl bg-slate-950/92 border border-white/15 text-white flex flex-col max-h-72 shadow-2xl">
          <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10">
            <span className="text-xs font-semibold">World Chat</span>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="p-1 text-slate-400 hover:text-white"
              aria-label="Close chat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2 text-xs">
            {messages.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">Say hi to friends in this world.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id}>
                  <span className="font-semibold text-sky-300">{m.username}: </span>
                  <span className="text-slate-100">{m.content}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChat} className="p-2 border-t border-white/10 flex gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={user ? 'Message squad...' : 'Sign in to chat'}
              className="flex-1 rounded-md bg-slate-900 border border-white/15 px-2.5 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-2.5 rounded-md bg-blue-700 hover:bg-blue-600 text-white"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className="fixed bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200"
        style={{
          width: 'min(940px, 94vw)',
          transform: dockOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 30px))',
        }}
      >
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-slate-950/75 border border-b-0 border-white/15 text-[11px] font-medium text-slate-200 hover:bg-slate-950/90 hover:text-white whitespace-nowrap"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide controls' : 'Controls'}
        </button>

        <div className="w-full rounded-xl bg-slate-950/90 border border-white/15 text-white p-3 shadow-2xl space-y-2.5">
          {/* Primary Toolbar Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-white/8 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setToolMode('build')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  toolMode === 'build' ? 'bg-blue-700 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Hammer className="w-3.5 h-3.5" />
                Build
              </button>
              <button
                type="button"
                onClick={() => setToolMode('mine')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  toolMode === 'mine' ? 'bg-emerald-700 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Pickaxe className="w-3.5 h-3.5" />
                Pick up
              </button>
              <button
                type="button"
                onClick={() => setToolMode('fight')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  toolMode === 'fight' ? 'bg-rose-700 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                Fight
              </button>
              <button
                type="button"
                onClick={() => setToolMode('dig')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  toolMode === 'dig' ? 'bg-amber-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Shovel className="w-3.5 h-3.5" />
                Dig
              </button>
            </div>

            {/* Quick Combat Buttons (always accessible in Fight mode!) */}
            {toolMode === 'fight' ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => viewportRef.current?.triggerSlash()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Swords className="w-3.5 h-3.5" />
                  Slash (F)
                </button>
                <button
                  type="button"
                  onClick={() => viewportRef.current?.castBolt()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Bolt (Q)
                </button>
                <button
                  type="button"
                  onClick={() => viewportRef.current?.triggerDash()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/12 hover:bg-white/20 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Wind className="w-3.5 h-3.5" />
                  Dash
                </button>
                <button
                  type="button"
                  onClick={() => viewportRef.current?.focusNearestEnemy()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/12 hover:bg-white/20 text-xs font-semibold text-white whitespace-nowrap"
                  title="Jump near closest enemy"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  Find foe
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-400 whitespace-nowrap">
                <span>WASD move</span>
                <span>·</span>
                <span>Drag 360°</span>
                <span>·</span>
                <span>F slash</span>
                <span>·</span>
                <span>Q bolt</span>
              </div>
            )}

            <div className="flex items-center gap-1 overflow-x-auto">
              {(['blocks', 'colors', 'camera', 'bag', 'outfits', 'herbs'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setDockTab(tab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                    dockTab === tab
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tab === 'bag'
                    ? `Blocks (${blockWeaponInventory.reduce((s, i) => s + i.quantity, 0)})`
                    : tab === 'outfits'
                      ? `Dresses (${outfitInventory.length})`
                      : tab === 'herbs'
                        ? `Herbs (${herbsPantryInventory.reduce((s, i) => s + i.quantity, 0)})`
                        : tab === 'camera'
                          ? 'View & GFX'
                          : tab}
                </button>
              ))}
            </div>
          </div>

          {/* Contextual Tab Content */}
          {dockTab === 'blocks' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    onRequireAuth();
                    return;
                  }
                  viewportRef.current?.buildFortWall();
                  showToast('Building Safe House + Campfire + Safe Beacon! Enemies cannot enter.');
                }}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-400/60 bg-emerald-600/30 hover:bg-emerald-600/45 text-emerald-100 text-xs font-semibold whitespace-nowrap"
              >
                <Home className="w-3.5 h-3.5" />
                Safe House
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedBlock('lantern');
                  setSelectedColor('#F59E0B');
                  setToolMode('build');
                  showToast('Lantern selected! Place anywhere or pick back up later.');
                }}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/60 bg-amber-600/25 hover:bg-amber-600/40 text-amber-100 text-xs font-semibold whitespace-nowrap"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Lights
              </button>
              {BLOCK_CATALOG.map((blk) => (
                <button
                  key={blk.type}
                  type="button"
                  onClick={() => {
                    setSelectedBlock(blk.type);
                    setSelectedColor(blk.defaultColor);
                    setToolMode('build');
                  }}
                  className={`shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors whitespace-nowrap ${
                    selectedBlock === blk.type
                      ? 'border-sky-400 bg-white/14 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm border border-white/30"
                    style={{ backgroundColor: blk.defaultColor }}
                  />
                  {blk.label}
                </button>
              ))}
            </div>
          )}

          {dockTab === 'colors' && (
            <div className="flex items-center gap-2 overflow-x-auto py-0.5">
              {BUILD_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => {
                    setSelectedColor(c.hex);
                    setToolMode('build');
                  }}
                  title={c.name}
                  aria-label={`Block color ${c.name}`}
                  style={{ backgroundColor: c.hex }}
                  className={`shrink-0 w-7 h-7 rounded-md border transition-transform hover:scale-105 ${
                    selectedColor.toLowerCase() === c.hex.toLowerCase()
                      ? 'ring-2 ring-white border-white'
                      : 'border-white/30'
                  }`}
                />
              ))}
            </div>
          )}

          {dockTab === 'camera' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {VIEW_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setViewMode(m.id);
                      markTutorial('camera');
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                      viewMode === m.id
                        ? 'bg-blue-700 text-white'
                        : 'bg-white/8 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 bg-white/8 p-1 rounded-lg">
                <span className="text-[11px] text-slate-400 px-1.5 whitespace-nowrap">Graphics</span>
                {GRAPHICS_LEVELS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setGraphicsQuality(g.id);
                      showToast(`Graphics set to ${g.label}.`);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                      graphicsQuality === g.id
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Sun className="w-4 h-4 text-amber-300" />
                <input
                  type="range"
                  min={0.05}
                  max={0.95}
                  step={0.02}
                  value={timeOfDay}
                  onChange={(e) => handleTimeChange(Number(e.target.value))}
                  className="w-24 accent-sky-400"
                  aria-label="Sky time of day"
                />
              </div>
            </div>
          )}

          {dockTab === 'bag' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="shrink-0 px-2.5 py-1 rounded-md bg-sky-950/60 border border-sky-400/30 text-[11px] text-sky-200 whitespace-nowrap">
                Chop trees [E] for Oak Wood · Forge table [E] for weapons
              </span>
              {blockWeaponInventory.length === 0 ? (
                <span className="text-xs text-slate-400 py-1">
                  {user ? 'Chop trees, dig ores, or pick up built blocks to store them here.' : 'Sign in to keep collected blocks & weapons.'}
                </span>
              ) : (
                blockWeaponInventory.map((item) => {
                  const weaponDef = WEAPON_MAP[item.itemType];
                  const isEquipped = equippedWeapon === item.itemType;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (weaponDef) {
                          handleEquipWeapon(item.itemType);
                        } else {
                          setSelectedBlock(item.itemType);
                          setSelectedColor(item.color);
                          setToolMode('build');
                        }
                      }}
                      className={`shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs whitespace-nowrap ${
                        weaponDef
                          ? isEquipped
                            ? 'bg-sky-600/45 border-sky-300 text-white'
                            : 'bg-sky-900/30 border-sky-400/40 hover:bg-sky-800/40 text-sky-100'
                          : 'bg-white/8 border-white/12 hover:bg-white/15'
                      }`}
                    >
                      {weaponDef ? (
                        <Swords className="w-3.5 h-3.5" style={{ color: weaponDef.color }} />
                      ) : (
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/30"
                          style={{ backgroundColor: item.color }}
                        />
                      )}
                      <span className="capitalize">
                        {weaponDef
                          ? `${weaponDef.label}${isEquipped ? ' (Equipped)' : ''}`
                          : item.itemType.replace('_', ' ')}
                      </span>
                      <span className="font-mono tabular-nums text-sky-300">×{item.quantity}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {dockTab === 'outfits' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => void handleResetOutfit()}
                className="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/20 bg-white/8 hover:bg-white/16 text-xs text-slate-100 whitespace-nowrap"
              >
                <span className="flex items-center gap-0.5">
                  <span className="w-2.5 h-3 rounded-sm bg-blue-700 border border-white/30" />
                  <span className="w-2.5 h-3 rounded-sm bg-slate-800 border border-white/30" />
                </span>
                <span>Starter Look</span>
              </button>
              {outfitInventory.length === 0 ? (
                <span className="text-xs text-slate-300 py-1 px-2">
                  {user
                    ? 'Defeat dressed enemies (Bandit, Knight, Mage, Warlord) to loot dresses & click here to wear them!'
                    : 'Sign in to collect & wear looted dresses.'}
                </span>
              ) : (
                outfitInventory.map((item) => {
                  const outfitDef = OUTFIT_MAP[item.itemType];
                  if (!outfitDef) return null;
                  const isWearing =
                    user?.avatarShirt.toLowerCase() === outfitDef.avatarShirt.toLowerCase() &&
                    user?.avatarAccessory === outfitDef.avatarAccessory;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleEquipOutfit(item.itemType)}
                      className={`shrink-0 flex items-center gap-2.5 px-3 py-1.5 rounded-lg border text-xs whitespace-nowrap transition-colors ${
                        isWearing
                          ? 'bg-amber-500/35 border-amber-300 text-amber-50 ring-1 ring-amber-300/60'
                          : 'bg-purple-900/40 border-purple-400/55 hover:bg-purple-800/55 text-purple-50'
                      }`}
                    >
                      <span className="relative flex items-center gap-0.5">
                        <span
                          className="w-3 h-3.5 rounded-sm border border-white/35"
                          style={{ backgroundColor: outfitDef.avatarShirt }}
                        />
                        <span
                          className="w-3 h-3.5 rounded-sm border border-white/35"
                          style={{ backgroundColor: outfitDef.avatarPants }}
                        />
                      </span>
                      <Shirt className="w-3.5 h-3.5 shrink-0" style={{ color: outfitDef.color }} />
                      <span className="font-semibold">{outfitDef.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          isWearing ? 'bg-emerald-500/30 text-emerald-200' : 'bg-white/12 text-purple-100'
                        }`}
                      >
                        {isWearing ? 'Worn' : 'Wear'}
                      </span>
                      <span className="font-mono tabular-nums text-amber-200">×{item.quantity}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {dockTab === 'herbs' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="shrink-0 px-2.5 py-1 rounded-md bg-orange-950/60 border border-orange-400/30 text-[11px] text-orange-200 whitespace-nowrap">
                Visit Cooking Table [E] to cook meals
              </span>
              {herbsPantryInventory.length === 0 ? (
                <span className="text-xs text-slate-400 py-1">
                  {user ? 'Gather glowing herbs, berries, garlic, mushrooms & honey outside your Safe House!' : 'Sign in to save herbs & cooking ingredients.'}
                </span>
              ) : (
                herbsPantryInventory.map((item) => {
                  const meta = FOOD_ITEMS[item.itemType];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleEatFood(item.itemType)}
                      className="shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg border bg-emerald-700/30 border-emerald-400/45 hover:bg-emerald-700/50 text-emerald-100 text-xs whitespace-nowrap"
                    >
                      {meta.pantryGroup === 'herb' ? (
                        <Leaf className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <UtensilsCrossed className="w-3.5 h-3.5 text-amber-300" />
                      )}
                      <span>{meta.label}</span>
                      <span className="text-[10px] text-emerald-200">+{meta.hpRestore} HP</span>
                      <span className="font-mono tabular-nums text-amber-300">×{item.quantity}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Floating Minecraft-style [E] Proximity Interaction Prompt */}
      {nearbyInteract && !stationModal && !activeShopId && (
        <button
          type="button"
          onClick={() => viewportRef.current?.triggerNearestInteract()}
          className="fixed bottom-24 sm:bottom-24 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-950/92 border border-amber-400/75 text-white text-xs font-semibold shadow-2xl hover:bg-slate-900 active:scale-95 transition-all"
        >
          <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-[11px] font-bold">
            {nearbyInteract.keyHint}
          </span>
          {nearbyInteract.kind === 'shop' && <Store className="w-3.5 h-3.5 text-amber-300" />}
          {nearbyInteract.kind === 'forage' && <Sparkles className="w-3.5 h-3.5 text-sky-300" />}
          {nearbyInteract.kind === 'tree' && <TreePine className="w-3.5 h-3.5 text-emerald-300" />}
          <span>{nearbyInteract.label}</span>
        </button>
      )}

      {/* Minecraft-style 9-slot Quick Hotbar (keys 1–9) */}
      {!dockOpen && (
        <MinecraftHotbar
          toolMode={toolMode}
          selectedBlock={selectedBlock}
          equippedWeapon={equippedWeapon}
          inventory={inventory}
          onSelectWeapon={() => setToolMode('fight')}
          onSelectTool={setToolMode}
          onSelectBlock={(type, color) => {
            setSelectedBlock(type);
            setSelectedColor(color);
            setToolMode('build');
          }}
          onUseHerb={() => {
            const herb = inventory.find(
              (i) => i.quantity > 0 && (i.itemType === 'herb_tea' || i.itemType === 'healing_herb'),
            );
            if (herb) void handleEatFood(herb.itemType);
            else showToast('No healing herbs or tea in your bag.');
          }}
          onUseFood={() => {
            const food = inventory.find(
              (i) =>
                i.quantity > 0 &&
                Boolean(FOOD_ITEMS[i.itemType]) &&
                i.itemType !== 'healing_herb' &&
                i.itemType !== 'herb_tea',
            );
            if (food) void handleEatFood(food.itemType);
            else showToast('No food left in your pantry.');
          }}
        />
      )}

      {/* Minecraft-style Floating Prompt for Clicked Built Blocks */}
      {selectedPlacedBlock && (
        <BlockActionPrompt
          block={selectedPlacedBlock}
          onReturnToInventory={() => handleMineObject(selectedPlacedBlock.id, 'pickup')}
          onDelete={() => handleMineObject(selectedPlacedBlock.id, 'delete')}
          onClose={() => setSelectedPlacedBlock(null)}
        />
      )}

      {/* Village Shop Modal (only opens when visiting shop stall / villager!) */}
      {activeShopId && (
        <VillageShopModal
          shopId={activeShopId}
          coins={user?.score ?? 0}
          inventory={inventory}
          onBuy={handleBuyShopItem}
          onClose={() => setActiveShopId(null)}
        />
      )}

      {/* Cooking Station Table Modal (ONLY reachable at the Cooking Table!) */}
      {stationModal === 'cooking' && (
        <CookingStationModal
          inventory={inventory}
          onCook={handleCookRecipe}
          onUseItem={(type) => handleEatFood(type)}
          onClose={() => setStationModal(null)}
        />
      )}

      {/* Weapon Crafting Forge Table Modal (ONLY reachable at the Forge Table!) */}
      {stationModal === 'crafting' && (
        <WeaponForgeModal
          inventory={inventory}
          equippedWeapon={equippedWeapon}
          onCraft={handleCraftWeapon}
          onEquip={handleEquipWeapon}
          onClose={() => setStationModal(null)}
        />
      )}

      {/* Options & Controls Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          graphicsQuality={graphicsQuality}
          viewMode={viewMode}
          timeOfDay={timeOfDay}
          soundOn={soundOn}
          showCrosshair={showCrosshair}
          touchPadOn={touchPadOn}
          onChangeGraphics={(g) => {
            setGraphicsQuality(g);
            showToast(`Graphics set to ${g}.`);
          }}
          onChangeView={(v) => {
            setViewMode(v);
            markTutorial('camera');
          }}
          onChangeTime={handleTimeChange}
          onToggleSound={() => {
            const next = !soundOn;
            setSoundOn(next);
            soundEngine.enabled = next;
          }}
          onToggleCrosshair={() => setShowCrosshair((v) => !v)}
          onToggleTouchPad={() => setTouchPadOn((v) => !v)}
          onResetCamera={() => viewportRef.current?.resetCamera()}
          onTeleportHome={() => viewportRef.current?.teleportSpawn()}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* World Missions & Rewards Modal */}
      {missionsOpen && (
        <MissionsModal
          progress={missionProgress}
          claimedIds={claimedMissions}
          onClaim={handleClaimMission}
          onClose={() => setMissionsOpen(false)}
        />
      )}

      {/* First-Run Tutorial & Guidelines Modal */}
      {tutorialModal && (
        <TutorialOverlay
          mode={tutorialModal}
          progress={tutorialProgress}
          onClose={() => setTutorialModal(null)}
          onDismissForever={handleDismissTutorialForever}
          onStartCombat={() => {
            setTutorialModal(null);
            setToolMode('fight');
            viewportRef.current?.focusNearestEnemy();
            showToast('Combat ready! Walk close to fight (F slash).');
          }}
        />
      )}
    </div>
  );
}
