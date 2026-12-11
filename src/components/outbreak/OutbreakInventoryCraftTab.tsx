import React from 'react';
import { Backpack, Hammer, Lock } from 'lucide-react';
import {
  OUTBREAK_CRAFTING_RECIPES,
  OUTBREAK_ITEMS,
  OutbreakPlayerState,
  OutbreakRecipeDefinition,
  OutbreakRecipeId,
  OutbreakTileDefinition,
} from '../../data/outbreakData';
import { getEffectiveWeaponAttack, OutbreakUsePayload } from '../../utils/outbreakEngine';
import { OutbreakTargetActionMode } from './OutbreakActionModals';

interface OutbreakInventoryCraftTabProps {
  myPlayer: OutbreakPlayerState;
  currentTileDef: OutbreakTileDefinition;
  sameTileAllies: OutbreakPlayerState[];
  craftableRecipes: OutbreakRecipeDefinition[];
  isMyActionTurn: boolean;
  isPanic: boolean;
  onCraft: (recipeId: OutbreakRecipeId) => void;
  onUseItemOrSkill: (payload: OutbreakUsePayload) => void;
  onSelectTargetAction: (mode: OutbreakTargetActionMode) => void;
}

export const OutbreakInventoryCraftTab: React.FC<OutbreakInventoryCraftTabProps> = ({
  myPlayer,
  currentTileDef,
  sameTileAllies,
  craftableRecipes,
  isMyActionTurn,
  isPanic,
  onCraft,
  onUseItemOrSkill,
  onSelectTargetAction,
}) => {
  return (
    <div className="space-y-4">
      {/* Smart Crafting Panel */}
      <div className="rounded-2xl bg-[#152030] border border-amber-400/45 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black text-amber-300 flex items-center gap-1.5">
            <Hammer className="w-4 h-4" />
            Smart Crafting ({craftableRecipes.length} สูตรพร้อมทำ)
          </h3>
          <span className="text-[11px] font-mono text-slate-200">
            {myPlayer.characterId === 'mechanic' ? 'ช่าง: 0 AP!' : 'ใช้ 1 AP'}
          </span>
        </div>

        {craftableRecipes.length > 0 ? (
          <div className="space-y-2">
            {craftableRecipes.map((r) => {
              const resDef = OUTBREAK_ITEMS[r.resultItemId];
              const canAfford =
                isMyActionTurn &&
                (myPlayer.characterId === 'mechanic' || myPlayer.ap >= 1);
              return (
                <div
                  key={r.id}
                  className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-400/65 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">
                      {resDef.emoji} {r.nameTh}
                    </div>
                    <div className="text-[10px] text-emerald-200 truncate">
                      {r.effectTh}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onCraft(r.id)}
                    className="shrink-0 min-h-[40px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    คราฟต์!
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-[11px] text-slate-200">
            ยังไม่มีคู่ไอเทมครบสูตรในมือ — ดูสูตรทั้งหมด 8 แบบด้านล่างเพื่อวางแผนค้นหาหรือแลกเปลี่ยน
          </p>
        )}

        <details className="text-[11px] text-slate-200 pt-1">
          <summary className="cursor-pointer font-bold text-emerald-300">
            ดูสูตรคราฟต์ทั้งหมด (8 สูตร)
          </summary>
          <div className="grid grid-cols-1 gap-1.5 mt-2">
            {OUTBREAK_CRAFTING_RECIPES.map((r) => (
              <div
                key={r.id}
                className="px-2.5 py-1.5 rounded-lg bg-[#0E1622] border border-slate-700/80 flex items-center justify-between gap-2 text-slate-100"
              >
                <span className="truncate">
                  {OUTBREAK_ITEMS[r.ingredients[0]].nameTh} +{' '}
                  {OUTBREAK_ITEMS[r.ingredients[1]].nameTh}
                </span>
                <span className="text-amber-300 font-bold shrink-0">
                  → {r.nameTh}
                </span>
              </div>
            ))}
          </div>
        </details>
      </div>

      {/* Player Hand Inventory */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-black text-slate-200 flex items-center gap-1.5">
            <Backpack className="w-4 h-4 text-emerald-400" />
            กระเป๋าของคุณ ({myPlayer.hand.length} ชิ้น)
          </h3>
        </div>

        {myPlayer.hand.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#152030] border border-slate-700 text-center text-xs text-slate-200">
            กระเป๋าว่างเปล่า — ไปค้นหาของตามสถานที่ต่าง ๆ บนแผนที่!
          </div>
        ) : (
          <div className="space-y-2">
            {myPlayer.hand.map((item) => {
              const def = OUTBREAK_ITEMS[item.itemId];
              const atk = getEffectiveWeaponAttack(myPlayer, item.itemId);
              const isHealItem =
                item.itemId === 'bandage' ||
                item.itemId === 'first_aid_kit' ||
                item.itemId === 'emergency_ration';
              const isCureItem =
                item.itemId === 'antivirus' || item.itemId === 'immunity_serum';
              const isTrapItem =
                item.itemId === 'door_barricade_trap' ||
                item.itemId === 'lure_bomb_trap';
              const isPanicBlocked =
                Boolean(def.panicOnlyPvp) && (!isPanic || Boolean(currentTileDef.noPvp));

              return (
                <div
                  key={item.instanceId}
                  className={`p-3 rounded-xl border space-y-2 ${
                    item.usedThisRound
                      ? 'bg-[#0E1520] border-slate-700/80 opacity-80'
                      : 'bg-[#152030] border-slate-600/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white flex items-center gap-1.5">
                        <span>{def.emoji}</span>
                        <span className="truncate">{def.nameTh}</span>
                        {item.usedThisRound && (
                          <span className="text-[10px] text-rose-300 font-mono">
                            (ใช้แล้ววันนี้)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                        {def.shortDescTh}
                      </p>
                    </div>
                    {atk > 0 && (
                      <span className="font-mono tabular-nums text-xs font-black text-amber-300 shrink-0">
                        ATK {atk}
                      </span>
                    )}
                  </div>

                  {isMyActionTurn && !item.usedThisRound && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {isHealItem && (
                        <button
                          type="button"
                          onClick={() =>
                            onUseItemOrSkill({
                              kind: 'item',
                              itemInstanceId: item.instanceId,
                            })
                          }
                          className="min-h-[40px] px-3 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-black cursor-pointer"
                        >
                          ใช้ฟื้นฟู +{def.healHp} HP (0 AP)
                        </button>
                      )}
                      {item.itemId === 'emergency_ration' &&
                        sameTileAllies.map((ally) => (
                          <button
                            key={ally.id}
                            type="button"
                            onClick={() =>
                              onUseItemOrSkill({
                                kind: 'item',
                                itemInstanceId: item.instanceId,
                                splitHealWithPlayerId: ally.id,
                              })
                            }
                            className="min-h-[40px] px-3 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs font-bold cursor-pointer"
                          >
                            แบ่ง +1/+1 กับ {ally.name}
                          </button>
                        ))}
                      {isCureItem && (
                        <button
                          type="button"
                          onClick={() =>
                            onUseItemOrSkill({
                              kind: 'item',
                              itemInstanceId: item.instanceId,
                            })
                          }
                          className="min-h-[40px] px-3 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black cursor-pointer"
                        >
                          ฉีดรักษาทันที (0 AP)
                        </button>
                      )}
                      {isTrapItem && myPlayer.ap >= 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onUseItemOrSkill({
                              kind: 'item',
                              itemInstanceId: item.instanceId,
                            })
                          }
                          className="min-h-[40px] px-3 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-black cursor-pointer"
                        >
                          วางกับดักที่นี่ (1 AP)
                        </button>
                      )}
                      {item.itemId === 'whistle_flare' && myPlayer.ap >= 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectTargetAction({
                              kind: 'whistle',
                              itemInstanceId: item.instanceId,
                            })
                          }
                          className="min-h-[40px] px-3 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-black cursor-pointer"
                        >
                          ยิงพลุล่อซอมบี้ (1 AP)
                        </button>
                      )}
                      {(item.itemId === 'handcuffs' || item.itemId === 'shotgun') &&
                        (isPanicBlocked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-200">
                            <Lock className="w-3 h-3 text-amber-300" />
                            {currentTileDef.noPvp
                              ? 'โบสถ์ห้าม PvP'
                              : 'ปลดล็อกช่วง Panic'}
                          </span>
                        ) : (
                          myPlayer.ap >= 1 &&
                          (item.itemId === 'shotgun'
                            ? sameTileAllies.some((a) => a.hand.length > 0)
                            : sameTileAllies.length > 0) && (
                            <button
                              type="button"
                              onClick={() =>
                                onSelectTargetAction({
                                  kind:
                                    item.itemId === 'handcuffs'
                                      ? 'handcuffs'
                                      : 'shotgun',
                                  itemInstanceId: item.instanceId,
                                })
                              }
                              className="min-h-[40px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
                            >
                              {item.itemId === 'handcuffs'
                                ? 'ล็อกกุญแจมือเพื่อน (1 AP)'
                                : 'ใช้ลูกซองข่มขู่ปล้น (1 AP)'}
                            </button>
                          )
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
