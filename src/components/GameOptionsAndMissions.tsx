import { useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Gift,
  Hammer,
  Home,
  Leaf,
  Pickaxe,
  RotateCcw,
  Settings,
  Shovel,
  Sun,
  Swords,
  Trophy,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  type CameraViewMode,
  FOOD_ITEMS,
  type InventoryItemData,
  MISSIONS,
  type MissionKey,
  type ObjectType,
  WEAPON_MAP,
} from '../shared/gameTypes.ts';
import type { ActiveToolMode, GraphicsQuality } from '../game/WorldViewport.tsx';
import bpWatchtower from '../assets/images/simple_bp_watchtower_1797780519022.jpg';
import bpCottage from '../assets/images/simple_bp_cottage_1797780518907.jpg';
import bpBridge from '../assets/images/simple_bp_bridge_1797780519938.jpg';
import bpPalace from '../assets/images/simple_bp_palace_1797780517709.jpg';

const BLUEPRINT_IMAGES: Record<string, string> = {
  watchtower: bpWatchtower,
  cottage: bpCottage,
  bridge: bpBridge,
  palace: bpPalace,
};

interface HotbarProps {
  toolMode: ActiveToolMode;
  selectedBlock: ObjectType;
  equippedWeapon: string;
  inventory: InventoryItemData[];
  onSelectWeapon: () => void;
  onSelectTool: (mode: ActiveToolMode) => void;
  onSelectBlock: (type: ObjectType, color: string) => void;
  onUseHerb: () => void;
  onUseFood: () => void;
}

const HOTBAR_BLOCKS: Array<{ type: ObjectType; label: string; color: string }> = [
  { type: 'stone_block', label: 'Stone', color: '#7C8594' },
  { type: 'wood_plank', label: 'Oak', color: '#B57B45' },
  { type: 'brick_block', label: 'Brick', color: '#B85442' },
  { type: 'glass_block', label: 'Glass', color: '#7DD3FC' },
];

export function MinecraftHotbar({
  toolMode,
  selectedBlock,
  equippedWeapon,
  inventory,
  onSelectWeapon,
  onSelectTool,
  onSelectBlock,
  onUseHerb,
  onUseFood,
}: HotbarProps) {
  const weaponDef = WEAPON_MAP[equippedWeapon];
  const herbCount = inventory
    .filter((i) => i.itemType === 'healing_herb' || i.itemType === 'herb_tea')
    .reduce((s, i) => s + i.quantity, 0);
  const foodCount = inventory
    .filter((i) => Boolean(FOOD_ITEMS[i.itemType]) && i.itemType !== 'healing_herb' && i.itemType !== 'herb_tea')
    .reduce((s, i) => s + i.quantity, 0);

  const slotBase =
    'pointer-events-auto relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex flex-col items-center justify-center transition-all active:scale-95';
  const activeCls = 'bg-slate-800/95 border-white ring-2 ring-amber-400/90 text-white shadow-lg scale-105';
  const idleCls = 'bg-slate-950/75 border-white/20 text-slate-200 hover:border-white/50 hover:bg-slate-900/85';

  return (
    <div className="pointer-events-none fixed bottom-9 sm:bottom-10 left-1/2 -translate-x-1/2 z-20 hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-950/55 border border-white/15 shadow-xl">
      {/* 1: Weapon */}
      <button
        type="button"
        onClick={onSelectWeapon}
        title={`1 · ${weaponDef ? weaponDef.label : 'Blade'} (${weaponDef?.damage ?? 20} DMG)`}
        className={`${slotBase} ${toolMode === 'fight' ? activeCls : idleCls}`}
      >
        <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/45">1</span>
        <Swords className="w-4 h-4" style={{ color: weaponDef?.color ?? '#FB7185' }} />
      </button>

      {/* 2: Pick / Delete */}
      <button
        type="button"
        onClick={() => onSelectTool('mine')}
        title="2 · Pick up / Delete built blocks"
        className={`${slotBase} ${toolMode === 'mine' ? activeCls : idleCls}`}
      >
        <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/45">2</span>
        <Pickaxe className="w-4 h-4 text-emerald-300" />
      </button>

      {/* 3: Dig */}
      <button
        type="button"
        onClick={() => onSelectTool('dig')}
        title="3 · Dig terrain for ores"
        className={`${slotBase} ${toolMode === 'dig' ? activeCls : idleCls}`}
      >
        <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/45">3</span>
        <Shovel className="w-4 h-4 text-amber-300" />
      </button>

      {/* 4–7: Quick Blocks */}
      {HOTBAR_BLOCKS.map((blk, idx) => {
        const isSel = toolMode === 'build' && selectedBlock === blk.type;
        return (
          <button
            key={blk.type}
            type="button"
            onClick={() => onSelectBlock(blk.type, blk.color)}
            title={`${idx + 4} · Build ${blk.label}`}
            className={`${slotBase} ${isSel ? activeCls : idleCls}`}
          >
            <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/45">{idx + 4}</span>
            <span
              className="w-4 h-4 rounded-sm border border-white/40 shadow-inner"
              style={{ backgroundColor: blk.color }}
            />
          </button>
        );
      })}

      {/* 8: Healing Herb / Tea */}
      <button
        type="button"
        onClick={onUseHerb}
        title="8 · Use Healing Herb / Herbal Tea"
        className={`${slotBase} ${idleCls}`}
      >
        <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/45">8</span>
        <Leaf className="w-4 h-4 text-emerald-400" />
        <span className="absolute bottom-0 right-1 text-[8px] font-mono font-bold text-emerald-200">{herbCount}</span>
      </button>

      {/* 9: Food / Cooked Dish */}
      <button
        type="button"
        onClick={onUseFood}
        title="9 · Eat Cooked Food / Berries"
        className={`${slotBase} ${idleCls}`}
      >
        <span className="absolute top-0.5 left-1 text-[8px] font-mono text-white/45">9</span>
        <UtensilsCrossed className="w-4 h-4 text-amber-300" />
        <span className="absolute bottom-0 right-1 text-[8px] font-mono font-bold text-amber-200">{foodCount}</span>
      </button>

      {/* Build icon indicator */}
      {toolMode === 'build' && !HOTBAR_BLOCKS.some((b) => b.type === selectedBlock) && (
        <div className={`${slotBase} ${activeCls}`} title={`Active block: ${selectedBlock.replace('_', ' ')}`}>
          <Hammer className="w-4 h-4 text-sky-300" />
        </div>
      )}
    </div>
  );
}

interface SettingsModalProps {
  graphicsQuality: GraphicsQuality;
  viewMode: CameraViewMode;
  timeOfDay: number;
  soundOn: boolean;
  showCrosshair: boolean;
  touchPadOn: boolean;
  onChangeGraphics: (q: GraphicsQuality) => void;
  onChangeView: (v: CameraViewMode) => void;
  onChangeTime: (t: number) => void;
  onToggleSound: () => void;
  onToggleCrosshair: () => void;
  onToggleTouchPad: () => void;
  onResetCamera: () => void;
  onTeleportHome: () => void;
  onClose: () => void;
}

const VIEW_OPTS: Array<{ id: CameraViewMode; label: string }> = [
  { id: 'third_person', label: '3rd Person' },
  { id: 'first_person', label: '1st Person' },
  { id: 'isometric', label: 'Isometric' },
  { id: 'drone', label: 'Drone Fly' },
];

const TIME_PRESETS = [
  { label: 'Dawn', val: 0.16 },
  { label: 'Noon', val: 0.38 },
  { label: 'Sunset', val: 0.68 },
  { label: 'Night', val: 0.92 },
];

export function SettingsModal({
  graphicsQuality,
  viewMode,
  timeOfDay,
  soundOn,
  showCrosshair,
  touchPadOn,
  onChangeGraphics,
  onChangeView,
  onChangeTime,
  onToggleSound,
  onToggleCrosshair,
  onToggleTouchPad,
  onResetCamera,
  onTeleportHome,
  onClose,
}: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-950/96 border border-white/18 text-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-white/15 flex items-center justify-center">
              <Settings className="w-4 h-4 text-sky-300" />
            </div>
            <h2 className="font-display font-bold text-base">Options &amp; Controls</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Close options"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Graphics */}
          <div>
            <div className="text-slate-400 font-semibold mb-1.5">Graphics Quality</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['balanced', 'high', 'ultra'] as GraphicsQuality[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onChangeGraphics(g)}
                  className={`py-2 rounded-lg font-semibold capitalize border transition-colors ${
                    graphicsQuality === g
                      ? 'bg-sky-600 border-sky-300 text-white'
                      : 'bg-white/6 border-white/12 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Camera View */}
          <div>
            <div className="text-slate-400 font-semibold mb-1.5">Camera Perspective</div>
            <div className="grid grid-cols-2 gap-1.5">
              {VIEW_OPTS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onChangeView(v.id)}
                  className={`py-2 rounded-lg font-semibold border transition-colors ${
                    viewMode === v.id
                      ? 'bg-blue-600 border-blue-300 text-white'
                      : 'bg-white/6 border-white/12 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time of day */}
          <div>
            <div className="flex items-center justify-between text-slate-400 font-semibold mb-1.5">
              <span className="inline-flex items-center gap-1.5"><Sun className="w-3.5 h-3.5 text-amber-300" /> Sky Time</span>
              <span className="font-mono text-slate-200">{Math.round(timeOfDay * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.95}
              step={0.02}
              value={timeOfDay}
              onChange={(e) => onChangeTime(Number(e.target.value))}
              className="w-full accent-sky-400 mb-2"
            />
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onChangeTime(p.val)}
                  className="py-1 rounded-md bg-white/8 hover:bg-white/16 border border-white/10 text-[11px] font-medium"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={onToggleSound}
              className={`py-2 rounded-lg border font-semibold flex flex-col items-center gap-1 ${
                soundOn ? 'bg-emerald-700/35 border-emerald-400/50 text-emerald-100' : 'bg-white/6 border-white/12 text-slate-400'
              }`}
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>Sound</span>
            </button>
            <button
              type="button"
              onClick={onToggleCrosshair}
              className={`py-2 rounded-lg border font-semibold flex flex-col items-center gap-1 ${
                showCrosshair ? 'bg-emerald-700/35 border-emerald-400/50 text-emerald-100' : 'bg-white/6 border-white/12 text-slate-400'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>Crosshair</span>
            </button>
            <button
              type="button"
              onClick={onToggleTouchPad}
              className={`py-2 rounded-lg border font-semibold flex flex-col items-center gap-1 ${
                touchPadOn ? 'bg-emerald-700/35 border-emerald-400/50 text-emerald-100' : 'bg-white/6 border-white/12 text-slate-400'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Pads</span>
            </button>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                onResetCamera();
                onClose();
              }}
              className="flex-1 py-2 rounded-lg bg-white/10 hover:bg-white/18 font-semibold flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Camera
            </button>
            <button
              type="button"
              onClick={() => {
                onTeleportHome();
                onClose();
              }}
              className="flex-1 py-2 rounded-lg bg-emerald-700/80 hover:bg-emerald-600 font-semibold flex items-center justify-center gap-1.5"
            >
              <Home className="w-3.5 h-3.5" />
              Safe House
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface MissionsModalProps {
  progress: Record<MissionKey, number>;
  claimedIds: string[];
  onClaim: (missionId: string) => void;
  onClose: () => void;
}

export function MissionsModal({ progress, claimedIds, onClaim, onClose }: MissionsModalProps) {
  const [filter, setFilter] = useState<'all' | 'build' | 'combat' | 'survival'>('all');
  const [zoomed, setZoomed] = useState<{ title: string; img: string; blocks?: string[] } | null>(null);
  const claimedCount = claimedIds.length;
  const visible = filter === 'all' ? MISSIONS : MISSIONS.filter((m) => m.category === filter);

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
        <div className="w-full max-w-2xl max-h-[86vh] rounded-2xl bg-slate-950/97 border border-amber-400/35 text-white shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-600/85 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="font-display font-bold text-base">World Missions &amp; Blueprints</h2>
                <p className="text-xs text-slate-400">
                  Completed {claimedCount} / {MISSIONS.length} · Follow reference pictures or build palaces freely!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              aria-label="Close missions"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className="px-5 pt-3 pb-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'build', label: 'Build Blueprints' },
                  { id: 'combat', label: 'Hunt & Weapons' },
                  { id: 'survival', label: 'Lights & Village' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    filter === t.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-emerald-300 font-medium">
              No build limit — build palaces anywhere!
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
            {visible.map((m) => {
              const count = Math.min(m.goal, progress[m.key] ?? 0);
              const pct = Math.round((count / m.goal) * 100);
              const isClaimed = claimedIds.includes(m.id);
              const canClaim = !isClaimed && count >= m.goal;
              const imgUrl = m.blueprintKey ? BLUEPRINT_IMAGES[m.blueprintKey] : null;

              return (
                <div
                  key={m.id}
                  className={`rounded-xl p-3.5 border flex flex-col gap-2.5 ${
                    isClaimed
                      ? 'bg-emerald-950/25 border-emerald-500/30 opacity-80'
                      : canClaim
                        ? 'bg-amber-950/30 border-amber-400/65'
                        : 'bg-white/5 border-white/12'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row gap-3">
                    {imgUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setZoomed({
                            title: m.title,
                            img: imgUrl,
                            blocks: m.recommendedBlocks,
                          })
                        }
                        className="group relative sm:w-44 h-28 shrink-0 rounded-lg overflow-hidden border border-white/20 bg-slate-900"
                        title="Click to zoom blueprint reference picture"
                      >
                        <img
                          src={imgUrl}
                          alt={m.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-950/80 text-[10px] font-semibold text-amber-200 flex items-center gap-1 border border-white/15">
                          <ZoomIn className="w-3 h-3" />
                          View
                        </span>
                      </button>
                    )}

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            {isClaimed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Gift className={`w-4 h-4 shrink-0 ${canClaim ? 'text-amber-300' : 'text-slate-400'}`} />
                            )}
                            <span className="font-display font-semibold text-sm truncate">{m.title}</span>
                          </div>
                          <span className="font-mono text-xs text-slate-300 whitespace-nowrap shrink-0">
                            {count} / {m.goal}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{m.description}</p>
                      </div>

                      {m.recommendedBlocks && m.recommendedBlocks.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold mr-1">
                            Blocks:
                          </span>
                          {m.recommendedBlocks.map((b) => (
                            <span
                              key={b}
                              className="px-1.5 py-0.5 rounded bg-slate-800/90 text-[10px] text-slate-200 border border-white/10"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${isClaimed ? 'bg-emerald-400' : canClaim ? 'bg-amber-400' : 'bg-sky-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      <span className="px-1.5 py-0.5 rounded bg-sky-600/25 text-sky-200 border border-sky-400/30">
                        +{m.xpReward} XP
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-600/25 text-amber-200 border border-amber-400/30">
                        +{m.scoreReward} Coins
                      </span>
                      {m.itemRewards.map((r) => (
                        <span
                          key={r.itemType}
                          className="px-1.5 py-0.5 rounded bg-white/8 text-slate-200 border border-white/10"
                        >
                          +{r.qty} {r.label}
                        </span>
                      ))}
                    </div>

                    {isClaimed ? (
                      <span className="text-[11px] font-semibold text-emerald-300">Claimed</span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canClaim}
                        onClick={() => {
                          if (canClaim) onClaim(m.id);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          canClaim
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                            : 'bg-white/8 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {canClaim ? 'Claim Reward' : `${m.goal - count} more to claim`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full-Size Blueprint Reference Zoom Lightbox */}
      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
          onClick={() => setZoomed(null)}
        >
          <div
            className="max-w-3xl w-full rounded-2xl bg-slate-950 border border-amber-400/50 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="font-display font-bold text-sm text-white">
                {zoomed.title} — Reference Blueprint
              </span>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={zoomed.img} alt={zoomed.title} className="w-full max-h-[65vh] object-contain bg-black" />
            {zoomed.blocks && zoomed.blocks.length > 0 && (
              <div className="px-4 py-3 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="font-semibold text-amber-300">Recommended Blocks:</span>
                {zoomed.blocks.map((b) => (
                  <span key={b} className="px-2 py-0.5 rounded bg-white/10 text-white text-[11px]">
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
