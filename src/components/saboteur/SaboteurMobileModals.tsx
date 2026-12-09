import React from 'react';
import { Box, Compass, RotateCw } from 'lucide-react';
import { SABOTEUR_ROLES, SabCardDef } from '../../data/saboteurCards';
import { SabBoardMap, SabPlacedTile } from '../../utils/saboteurEngine';
import { BaseModal } from '../ui/BaseModal';
import { SaboteurMineBoard } from './SaboteurMineBoard';
import { SaboteurTileSvg } from './SaboteurTileSvg';
import {
  Mobile3DCameraView,
  SaboteurMobile3DMineBoard,
} from './three3d/SaboteurMobile3DMineBoard';
import { Saboteur3DCardPreview } from './three3d/Saboteur3DCardPreview';
import { Saboteur3DInspectModal } from './three3d/Saboteur3DInspectModal';
import type { PrivateRevealInfo } from './SaboteurMobileController';

export interface SaboteurMobileModalsProps {
  board: SabBoardMap;
  highlightCoord?: string;
  privatePeekedGoals?: Record<string, 'gold' | 'stone'>;
  is3DMineMode: boolean;
  onToggle3DMineMode: () => void;
  onFallback2D: () => void;
  cameraViewMode: Mobile3DCameraView;
  onToggleCameraViewMode: () => void;
  isSelectedPath: boolean;
  discardMode: boolean;
  selectedCardId: string | null;
  selectedDef: SabCardDef | null;
  rotated: boolean;
  onToggleRotate: () => void;
  validPathCoords: Array<{ x: number; y: number }>;
  isRockfallTargeting: boolean;
  isMapTargeting: boolean;
  isFullMapOpen: boolean;
  onCloseFullMap: () => void;
  inspectedBoardTile: { tile: SabPlacedTile; coordKey: string } | null;
  onInspectBoardTile: (payload: { tile: SabPlacedTile; coordKey: string } | null) => void;
  privateReveal: PrivateRevealInfo | null;
  onClosePrivateReveal: () => void;
  onPlaceTile: (x: number, y: number) => void;
  onRockfallCoord: (x: number, y: number) => void;
  onMapGoalSlot: (slotIndex: number) => void;
}

export const SaboteurMobileModals: React.FC<SaboteurMobileModalsProps> = ({
  board,
  highlightCoord,
  privatePeekedGoals,
  is3DMineMode,
  onToggle3DMineMode,
  onFallback2D,
  cameraViewMode,
  onToggleCameraViewMode,
  isSelectedPath,
  discardMode,
  selectedCardId,
  selectedDef,
  rotated,
  onToggleRotate,
  validPathCoords,
  isRockfallTargeting,
  isMapTargeting,
  isFullMapOpen,
  onCloseFullMap,
  inspectedBoardTile,
  onInspectBoardTile,
  privateReveal,
  onClosePrivateReveal,
  onPlaceTile,
  onRockfallCoord,
  onMapGoalSlot,
}) => {
  return (
    <>
      {/* 360° 3D Board Tile & Dwarven Prop Inspector */}
      <Saboteur3DInspectModal
        isOpen={Boolean(inspectedBoardTile)}
        inspectedTile={inspectedBoardTile?.tile}
        inspectedCoordKey={inspectedBoardTile?.coordKey}
        onClose={() => onInspectBoardTile(null)}
      />

      {/* Fullscreen Zoomed Mine Board Modal (for precise tap placement on small phones) */}
      <BaseModal
        isOpen={isFullMapOpen}
        onClose={onCloseFullMap}
        title={`แผนที่เหมืองแบบเต็มจอ ${is3DMineMode ? '(3D)' : '(2D)'}`}
        subtitle="SABOTEUR 2 MINE MAP"
        maxWidth="full"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggle3DMineMode}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border ${
                  is3DMineMode
                    ? 'bg-amber-500 text-stone-950 border-amber-400'
                    : 'bg-slate-800 text-white border-slate-700'
                }`}
              >
                <Box className="w-4 h-4" />
                {is3DMineMode ? 'โหมดเหมือง 3D' : 'โหมดเหมือง 2D'}
              </button>
              {is3DMineMode && (
                <button
                  type="button"
                  onClick={onToggleCameraViewMode}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-900 text-amber-300 border border-amber-500/50 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  {cameraViewMode === 'high' ? 'มุมสูงวางง่าย' : 'มุมเอียง 3D'}
                </button>
              )}
            </div>

            {isSelectedPath && !discardMode && (
              <button
                type="button"
                onClick={onToggleRotate}
                className="min-h-[42px] px-3.5 rounded-xl bg-amber-500 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
              >
                <RotateCw className="w-4 h-4" />
                หมุน 180° ({selectedDef?.nameTh})
              </button>
            )}
          </div>

          {is3DMineMode ? (
            <SaboteurMobile3DMineBoard
              board={board}
              validPlacementCoords={validPathCoords}
              selectedPathCardId={
                isSelectedPath && !discardMode ? selectedCardId : null
              }
              selectedPathRotated={rotated}
              selectableRockfallMode={isRockfallTargeting}
              selectableGoalMapMode={isMapTargeting}
              highlightCoord={highlightCoord}
              privatePeekedGoals={privatePeekedGoals}
              cameraViewMode={cameraViewMode}
              isPaused={Boolean(inspectedBoardTile || privateReveal)}
              sizeMode="modal"
              onSelectEmptyCoord={onPlaceTile}
              onSelectRockfallCoord={onRockfallCoord}
              onSelectGoalSlot={onMapGoalSlot}
              onInspectTile={(tile, coord) => {
                onCloseFullMap();
                onInspectBoardTile({ tile, coordKey: coord });
              }}
              onWebGLError={onFallback2D}
            />
          ) : (
            <SaboteurMineBoard
              board={board}
              validPlacementCoords={validPathCoords}
              selectableRockfallMode={isRockfallTargeting}
              selectableGoalMapMode={isMapTargeting}
              highlightCoord={highlightCoord}
              privatePeekedGoals={privatePeekedGoals}
              onSelectEmptyCoord={onPlaceTile}
              onSelectRockfallCoord={onRockfallCoord}
              onSelectGoalSlot={onMapGoalSlot}
              sizeMode="modal"
            />
          )}
        </div>
      </BaseModal>

      {/* Private Reveal Modal (Map / Inspection / Swap Hats — NEVER shown on iPad) */}
      <BaseModal
        isOpen={Boolean(privateReveal)}
        onClose={onClosePrivateReveal}
        title={privateReveal?.title || 'ข้อมูลลับเฉพาะคุณ'}
        subtitle="PRIVATE REVEAL · เฉพาะเครื่องของคุณ"
        maxWidth="sm"
      >
        {privateReveal && (
          <div className="text-center space-y-4 py-2">
            {privateReveal.kind === 'map' && (
              <div className="space-y-2">
                {is3DMineMode ? (
                  <Saboteur3DCardPreview
                    privateGoalReveal={{
                      isGold: Boolean(privateReveal.isGold),
                    }}
                    interactiveSpin
                    className="w-full h-48 mx-auto"
                    fallback={
                      <div className="w-28 h-28 mx-auto">
                        <SaboteurTileSvg
                          cardId={
                            privateReveal.isGold ? 'goal_gold' : 'goal_stone_a'
                          }
                          revealed
                        />
                      </div>
                    }
                  />
                ) : (
                  <div className="w-28 h-28 mx-auto">
                    <SaboteurTileSvg
                      cardId={
                        privateReveal.isGold ? 'goal_gold' : 'goal_stone_a'
                      }
                      revealed
                    />
                  </div>
                )}
                {is3DMineMode && (
                  <p className="text-[11px] font-bold text-amber-700">
                    {privateReveal.isGold
                      ? '🪙 พบหีบขุมทองคำ 3D! ลากนิ้วหมุนชมได้ 360° (ข้อมูลลับเฉพาะเครื่องคุณ)'
                      : '🪨 การ์ดนี้เป็นหินเปล่า 3D ลากนิ้วหมุนชมได้ 360°'}
                  </p>
                )}
              </div>
            )}

            {privateReveal.roleId && SABOTEUR_ROLES[privateReveal.roleId] && (
              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2">
                <div className="text-4xl">
                  {SABOTEUR_ROLES[privateReveal.roleId].emoji}
                </div>
                <div className="text-lg font-black">
                  {SABOTEUR_ROLES[privateReveal.roleId].nameTh}
                </div>
                <p className="text-xs text-slate-300">
                  {SABOTEUR_ROLES[privateReveal.roleId].shortGoal}
                </p>
              </div>
            )}

            <p className="text-sm font-bold text-slate-700">
              {privateReveal.detail}
            </p>

            <button
              type="button"
              onClick={onClosePrivateReveal}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer"
            >
              รับทราบ (ซ่อนข้อมูลลับ)
            </button>
          </div>
        )}
      </BaseModal>
    </>
  );
};
