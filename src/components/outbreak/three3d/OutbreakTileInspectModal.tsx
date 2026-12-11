import React from 'react';
import {
  Flame,
  Heart,
  Lock,
  Package,
  Shield,
  Skull,
  TriangleAlert,
} from 'lucide-react';
import {
  OUTBREAK_CHARACTERS,
  OUTBREAK_TILES,
  OutbreakGameState,
} from '../../../data/outbreakData';
import { BaseModal } from '../../ui/BaseModal';

interface OutbreakTileInspectModalProps {
  gameState: OutbreakGameState;
  tileIndex: number | null;
  onClose: () => void;
}

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export const OutbreakTileInspectModal: React.FC<OutbreakTileInspectModalProps> = ({
  gameState,
  tileIndex,
  onClose,
}) => {
  const tile = tileIndex !== null ? gameState.tiles[tileIndex] : null;
  if (!tile) {
    return (
      <BaseModal isOpen={false} onClose={onClose} tone="dark">
        <div />
      </BaseModal>
    );
  }

  const def = OUTBREAK_TILES[tile.typeId];
  const coord = `${ROW_LETTERS[tile.row] ?? tile.row}${tile.col + 1}`;
  const isLocked = tile.lockedUntilDay >= gameState.day;
  const isHelicopterReady =
    tile.revealed &&
    def.escapeKind === 'helicopter' &&
    gameState.stage === 'panic' &&
    gameState.helicopterArrivesDay !== null &&
    gameState.day >= gameState.helicopterArrivesDay;

  // Strictly living, unescaped humans — zero secret infection status or card leaks!
  const occupants = Object.values(gameState.players).filter(
    (p) => !p.isAlphaZombie && !p.escaped && p.hp > 0 && p.tileIndex === tile.index
  );

  return (
    <BaseModal
      isOpen={tileIndex !== null}
      onClose={onClose}
      tone="dark"
      maxWidth="md"
      title={tile.revealed ? `${def.emoji} ${def.nameTh}` : `🌫️ เขตหมอกพิกัด ${coord}`}
      subtitle={`พิกัด ${coord} · ${
        tile.revealed ? 'เปิดหมอกแล้ว' : 'ยังไม่เปิดหมอก (ข้อมูลสถานที่ถูกซ่อน)'
      }`}
    >
      {!tile.revealed ? (
        <div className="space-y-3 text-xs text-slate-200 leading-relaxed">
          <p className="text-slate-300">
            พื้นที่นี้ยังถูกปกคลุมด้วยหมอกควันกักกัน ต้องมีผู้รอดชีวิตเดินเข้าไปเปิดหมอกหรือใช้สกิลส่องพื้นที่ก่อนจึงจะรู้ว่าเป็นอาคารใด
          </p>
          {(tile.zombies > 0 || tile.tankHp > 0) && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 flex items-center gap-2 font-bold text-rose-200 tabular-nums">
              <Skull className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                ตรวจพบความเคลื่อนไหวซอมบี้: {tile.zombies} ตัว
                {tile.tankHp > 0 ? ` · Tank ${tile.tankHp} HP` : ''}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3.5 text-xs">
          {/* Location Rule */}
          <p className="text-slate-200 leading-relaxed bg-[#131E2E] border border-slate-700/80 rounded-xl p-3">
            {def.shortRuleTh}
          </p>

          {/* Clean unboxed key metrics */}
          <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums">
            <div className="p-2.5 rounded-xl bg-[#131E2E] border border-slate-700/80 flex items-center justify-between">
              <span className="text-slate-300 inline-flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-amber-300" />
                เสบียงคงเหลือ
              </span>
              <strong className="text-amber-300 text-sm">{tile.lootRemaining}</strong>
            </div>

            <div className="p-2.5 rounded-xl bg-[#131E2E] border border-slate-700/80 flex items-center justify-between">
              <span className="text-slate-300 inline-flex items-center gap-1.5">
                <Skull className="w-3.5 h-3.5 text-rose-400" />
                ภัยคุกคาม
              </span>
              <strong className="text-rose-300 text-sm">
                {tile.zombies + tile.tankHp}
              </strong>
            </div>
          </div>

          {/* Active Tile Status Flags */}
          {(isLocked ||
            tile.rubbleBlocked ||
            tile.trapCharges > 0 ||
            tile.exploded ||
            isHelicopterReady) && (
            <div className="space-y-1.5 text-xs">
              {isHelicopterReady && (
                <div className="px-3 py-2 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-200 font-bold">
                  🚁 เฮลิคอปเตอร์กู้ภัยลงจอดพร้อมอพยพแล้ว! (เหลือ {gameState.escapeSeatsRemaining} ที่นั่ง)
                </div>
              )}
              {isLocked && (
                <div className="px-3 py-2 rounded-xl bg-amber-950/60 border border-amber-500/50 text-amber-200 flex items-center gap-2 font-bold">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  ประตูล็อกตายจนจบวันที่ {tile.lockedUntilDay}
                </div>
              )}
              {tile.rubbleBlocked && (
                <div className="px-3 py-2 rounded-xl bg-orange-950/60 border border-orange-500/50 text-orange-200 flex items-center gap-2 font-bold">
                  <TriangleAlert className="w-3.5 h-3.5 shrink-0" />
                  ซากประตูถล่มขวางทาง (ต้องใช้ 2 AP หรือชะแลงเคลียร์)
                </div>
              )}
              {tile.trapCharges > 0 && (
                <div className="px-3 py-2 rounded-xl bg-sky-950/60 border border-sky-500/50 text-sky-200 flex items-center gap-2 font-bold tabular-nums">
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  กับดักประตูติดตั้งอยู่ (กันซอมบี้ได้อีก {tile.trapCharges} ตัว)
                </div>
              )}
              {tile.exploded && (
                <div className="px-3 py-2 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-200 flex items-center gap-2 font-bold">
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  ปั๊มน้ำมันระเบิดกลายเป็นซากแล้ว
                </div>
              )}
            </div>
          )}

          {/* Living Survivors in this Tile (Zero Secret Leaks) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-slate-300">
              ผู้รอดชีวิตในพื้นที่นี้ ({occupants.length})
            </div>
            {occupants.length === 0 ? (
              <div className="text-slate-400 text-xs py-1">
                ไม่มีผู้รอดชีวิตอยู่ในช่องนี้
              </div>
            ) : (
              <div className="space-y-1.5">
                {occupants.map((p) => {
                  const charDef = OUTBREAK_CHARACTERS[p.characterId];
                  return (
                    <div
                      key={p.id}
                      className="px-3 py-2 rounded-xl bg-[#131E2E] border border-slate-700/80 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base shrink-0">{charDef.emoji}</span>
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{p.name}</div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {charDef.nameTh}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums font-black text-rose-300 shrink-0">
                        <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                        {p.hp}/{p.maxHp}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </BaseModal>
  );
};
