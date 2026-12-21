import { Flame, Leaf, PackagePlus, Shield, Sparkles, Swords, Trash2, UtensilsCrossed, Wrench, X } from 'lucide-react';
import {
  COOKING_RECIPES,
  FOOD_ITEMS,
  type InventoryItemData,
  type ObjectType,
  WEAPON_MAP,
  WEAPON_RECIPES,
  type WorldObjectData,
} from '../shared/gameTypes.ts';

function getItemCount(inventory: InventoryItemData[], itemType: string): number {
  return inventory
    .filter((i) => i.itemType === itemType)
    .reduce((sum, i) => sum + i.quantity, 0);
}

interface CookModalProps {
  inventory: InventoryItemData[];
  onCook: (recipeId: string) => void;
  onUseItem: (itemType: ObjectType) => void;
  onClose: () => void;
}

export function CookingStationModal({ inventory, onCook, onUseItem, onClose }: CookModalProps) {
  const pantryItems = inventory.filter((i) => Boolean(FOOD_ITEMS[i.itemType]));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-2xl max-h-[82vh] rounded-2xl bg-slate-950/96 border border-orange-400/35 text-white shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-600/85 flex items-center justify-center">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">Cooking Station &amp; Herb Pantry</h2>
              <p className="text-xs text-slate-400">Separate inventory for healing herbs, ingredients &amp; warm dishes</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Close cooking station"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Separate Herbs & Pantry Inventory */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 uppercase tracking-wider mb-2.5">
              <Leaf className="w-3.5 h-3.5" />
              Herbs &amp; Ingredients Pantry
            </div>
            {pantryItems.length === 0 ? (
              <p className="text-xs text-slate-400 bg-white/5 rounded-xl p-3 border border-white/10">
                Walk outside the Safe House to gather glowing herbs, berries, mushrooms, garlic &amp; honey!
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {pantryItems.map((item) => {
                  const meta = FOOD_ITEMS[item.itemType];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUseItem(item.itemType)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/6 hover:bg-emerald-700/30 border border-white/12 hover:border-emerald-400/50 text-left transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{meta.label}</div>
                          <div className="text-[10px] text-emerald-300">
                            +{meta.hpRestore} HP · +{meta.hungerRestore} Food
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                        ×{item.quantity}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cooking Recipes */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-orange-300 uppercase tracking-wider mb-2.5">
              <UtensilsCrossed className="w-3.5 h-3.5" />
              Recipes
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {COOKING_RECIPES.map((recipe) => {
                const canCook = recipe.ingredients.every(
                  (req) => getItemCount(inventory, req.itemType) >= req.qty,
                );
                return (
                  <div
                    key={recipe.id}
                    className={`rounded-xl p-3.5 border flex flex-col gap-2.5 ${
                      canCook
                        ? 'bg-orange-950/25 border-orange-400/45'
                        : 'bg-white/4 border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: recipe.color }} />
                          <span className="font-display font-semibold text-sm">{recipe.label}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{recipe.description}</p>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-300 whitespace-nowrap">
                        +{recipe.hpRestore} HP
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {recipe.ingredients.map((req) => {
                        const have = getItemCount(inventory, req.itemType);
                        const ok = have >= req.qty;
                        return (
                          <span
                            key={req.itemType}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono ${
                              ok
                                ? 'bg-emerald-600/30 text-emerald-200 border border-emerald-400/40'
                                : 'bg-white/8 text-slate-400 border border-white/10'
                            }`}
                          >
                            {req.label} {have}/{req.qty}
                          </span>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={!canCook}
                      onClick={() => onCook(recipe.id)}
                      className={`mt-auto w-full py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        canCook
                          ? 'bg-orange-600 hover:bg-orange-500 text-white'
                          : 'bg-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {canCook ? `Cook ${recipe.label}` : 'Gather ingredients'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ForgeModalProps {
  inventory: InventoryItemData[];
  equippedWeapon: string;
  onCraft: (weaponType: ObjectType) => void;
  onEquip: (weaponType: ObjectType) => void;
  onClose: () => void;
}

export function WeaponForgeModal({ inventory, equippedWeapon, onCraft, onEquip, onClose }: ForgeModalProps) {
  const activeDef = WEAPON_MAP[equippedWeapon];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-2xl max-h-[82vh] rounded-2xl bg-slate-950/96 border border-sky-400/35 text-white shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600/85 flex items-center justify-center">
              <Wrench className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">Weapon Crafting Forge</h2>
              <p className="text-xs text-slate-400">
                Equipped: <span className="text-sky-300 font-semibold">{activeDef ? `${activeDef.label} (${activeDef.damage} DMG)` : 'Traveler Blade (20 DMG)'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Close weapon forge"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {WEAPON_RECIPES.map((w) => {
            const owned = getItemCount(inventory, w.type);
            const canCraft = w.ingredients.every(
              (req) => getItemCount(inventory, req.itemType) >= req.qty,
            );
            const isEquipped = equippedWeapon === w.type;

            return (
              <div
                key={w.type}
                className={`rounded-xl p-3.5 border flex flex-col gap-2.5 ${
                  isEquipped
                    ? 'bg-sky-950/40 border-sky-400/75'
                    : canCraft
                      ? 'bg-white/6 border-sky-400/35'
                      : 'bg-white/4 border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/25"
                      style={{ backgroundColor: `${w.color}33` }}
                    >
                      <Swords className="w-4 h-4" style={{ color: w.color }} />
                    </div>
                    <div>
                      <div className="font-display font-semibold text-sm leading-tight">{w.label}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {w.tier} · {w.damage} DMG · {w.range.toFixed(1)}m
                      </div>
                    </div>
                  </div>
                  {owned > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600/30 border border-emerald-400/40 text-[10px] font-mono text-emerald-200">
                      Owned ×{owned}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-400">{w.description}</p>

                <div className="flex flex-wrap gap-1.5">
                  {w.ingredients.map((req) => {
                    const have = getItemCount(inventory, req.itemType);
                    const ok = have >= req.qty;
                    return (
                      <span
                        key={req.itemType}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono ${
                          ok
                            ? 'bg-emerald-600/30 text-emerald-200 border border-emerald-400/40'
                            : 'bg-white/8 text-slate-400 border border-white/10'
                        }`}
                      >
                        {req.label} {have}/{req.qty}
                      </span>
                    );
                  })}
                </div>

                <div className="mt-auto flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canCraft}
                    onClick={() => onCraft(w.type)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                      canCraft
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : 'bg-white/8 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Craft
                  </button>
                  {owned > 0 && (
                    <button
                      type="button"
                      onClick={() => onEquip(w.type)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                        isEquipped
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white/15 hover:bg-white/25 text-white'
                      }`}
                    >
                      <Shield className="w-3.5 h-3.5" />
                      {isEquipped ? 'Equipped' : 'Equip'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface BlockActionPromptProps {
  block: WorldObjectData;
  onReturnToInventory: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function BlockActionPrompt({ block, onReturnToInventory, onDelete, onClose }: BlockActionPromptProps) {
  return (
    <div className="fixed bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 z-30">
      <div className="rounded-2xl bg-slate-950/94 border border-white/20 px-4 py-3 text-white shadow-2xl flex flex-col sm:flex-row items-center gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="w-5 h-5 rounded border border-white/40 shrink-0"
            style={{ backgroundColor: block.color }}
          />
          <div>
            <div className="text-xs font-bold capitalize leading-tight">
              {block.type.replace('_', ' ')}
            </div>
            <div className="text-[10px] text-slate-400">
              Minecraft block action
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReturnToInventory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap"
          >
            <PackagePlus className="w-3.5 h-3.5" />
            Return to Bag
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white"
            aria-label="Cancel block action"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
