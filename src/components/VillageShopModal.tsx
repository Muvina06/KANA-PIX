import { Coins, Flame, Hammer, Leaf, Lightbulb, ShoppingBag, Store, X } from 'lucide-react';
import {
  type InventoryItemData,
  VILLAGE_SHOP_ITEMS,
  VILLAGE_SHOPS,
  type VillageShopId,
} from '../shared/gameTypes.ts';

interface Props {
  shopId: VillageShopId;
  coins: number;
  inventory: InventoryItemData[];
  onBuy: (itemId: string) => void;
  onClose: () => void;
}

export function VillageShopModal({ shopId, coins, inventory, onBuy, onClose }: Props) {
  const shop = VILLAGE_SHOPS.find((s) => s.id === shopId);
  if (!shop) return null;

  const items = VILLAGE_SHOP_ITEMS.filter((i) => i.shopId === shopId);

  const countInBag = (itemType: string) =>
    inventory
      .filter((r) => r.itemType === itemType)
      .reduce((sum, r) => sum + r.quantity, 0);

  const ShopIcon =
    shopId === 'lights'
      ? Lightbulb
      : shopId === 'blacksmith'
        ? Flame
        : shopId === 'market'
          ? Leaf
          : Hammer;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <div
        className="w-full max-w-lg max-h-[82vh] rounded-2xl bg-slate-950/96 border text-white shadow-2xl flex flex-col overflow-hidden"
        style={{ borderColor: `${shop.accentHex}70` }}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center border border-white/25 shadow-md"
              style={{ backgroundColor: shop.awningColor }}
            >
              <ShopIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base leading-tight">{shop.shopName}</h2>
              <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-0.5">
                <Store className="w-3 h-3 text-slate-400" />
                {shop.keeperName} · {shop.role}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-200 text-xs font-mono font-bold flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              {coins}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              aria-label="Close shop"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {items.map((item) => {
            const owned = countInBag(item.itemType);
            const canAfford = coins >= item.costScore;
            return (
              <div
                key={item.id}
                className="rounded-xl p-3 bg-white/6 border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-9 h-9 rounded-lg border border-white/30 shrink-0 shadow-inner"
                    style={{ backgroundColor: item.color }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-semibold text-sm text-white truncate">
                        {item.label} ×{item.qty}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Bag: {owned}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuy(item.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md active:scale-95'
                      : 'bg-white/8 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{item.costScore}</span>
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-2.5 border-t border-white/10 bg-white/4 text-[11px] text-slate-400">
          {shopId === 'lights'
            ? 'Tip: Place lanterns, torches & sun lamps anywhere — switch to Pick up mode to take them back!'
            : 'Earn coins by gathering, digging ores, hunting, cooking, and defeating enemies.'}
        </div>
      </div>
    </div>
  );
}
