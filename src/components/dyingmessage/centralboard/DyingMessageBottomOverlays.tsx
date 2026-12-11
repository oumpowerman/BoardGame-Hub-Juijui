import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, FolderOpen, RotateCcw, X } from 'lucide-react';
import {
  DyingMessageEvidenceRound,
  FirestorePlayer,
  FirestoreRoom,
} from '../../../firebase/tableService';
import { WaitingPlayersNotice } from '../../common/WaitingPlayersNotice';
import { DyingMessageEvidenceDeckPanel } from '../DyingMessageEvidenceDeckPanel';

export interface DyingMessageBottomOverlaysProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  roundNumber: number;
  evidenceRounds: DyingMessageEvidenceRound[];
  displayedEvidenceRounds: DyingMessageEvidenceRound[];
  activeEvidenceTab: 'latest' | 'all' | number;
  cardTags: Record<string, 'likely_real' | 'likely_fake' | null>;
  focusedCardId: string | null;
  has2DDossierAvailable: boolean;
  show2DDossierOverlay: boolean;
  isDayDiscussion: boolean;
  isVoting: boolean;
  isRoundVerdict: boolean;
  isGameOver: boolean;
  isLoading: boolean;
  acknowledgedCount: number;
  hasUnacknowledgedPlayers: boolean;
  onChangeEvidenceTab: React.Dispatch<
    React.SetStateAction<'latest' | 'all' | number>
  >;
  onClose2DDossier: () => void;
  onToggle2DDossier: () => void;
  onFocusCard: (cardId: string | null) => void;
  onFocusOn3DTable: (cardId: string) => void;
  onInspectCard: (cardId: string, roundNumber: number) => void;
  onTagCard: (
    cardId: string,
    tag: 'likely_real' | 'likely_fake' | null,
    e?: React.MouseEvent
  ) => void;
  onStartGameFromBoard?: () => void;
  onForceAcknowledgeRoles?: () => void;
  onStartVoting: () => void;
  onContinueNextNight: () => void;
  onPlayAgain: () => void;
}

export const DyingMessageBottomOverlays: React.FC<
  DyingMessageBottomOverlaysProps
> = ({
  room,
  players,
  roundNumber,
  evidenceRounds,
  displayedEvidenceRounds,
  activeEvidenceTab,
  cardTags,
  focusedCardId,
  has2DDossierAvailable,
  show2DDossierOverlay,
  isDayDiscussion,
  isVoting,
  isRoundVerdict,
  isGameOver,
  isLoading,
  acknowledgedCount,
  hasUnacknowledgedPlayers,
  onChangeEvidenceTab,
  onClose2DDossier,
  onToggle2DDossier,
  onFocusCard,
  onFocusOn3DTable,
  onInspectCard,
  onTagCard,
  onStartGameFromBoard,
  onForceAcknowledgeRoles,
  onStartVoting,
  onContinueNextNight,
  onPlayAgain,
}) => {
  return (
    <div className="pointer-events-none absolute inset-x-3 top-14 bottom-3 z-20 flex flex-col justify-end gap-2">
      {/* Floating Overlay B: 2D Evidence Dossier Drawer when toggled open */}
      <AnimatePresence>
        {show2DDossierOverlay && has2DDossierAvailable && (
          <motion.div
            key="dm-floating-2d-dossier"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="pointer-events-auto mx-auto w-full max-w-5xl min-h-0 max-h-[72%] overflow-y-auto rounded-3xl border-2 border-sky-400/50 bg-[#0d121f]/96 p-3 sm:p-3.5 shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="truncate text-xs font-black text-sky-200">
                📁{' '}
                {isGameOver
                  ? 'แฟ้มสรุปคดี & เหรียญรางวัล'
                  : 'แฟ้มเทียบการ์ดเบาะแสมรณะ'}
              </span>
              <button
                type="button"
                onClick={onClose2DDossier}
                className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-amber-300 hover:bg-slate-700"
              >
                <X className="h-3.5 w-3.5" />
                <span>พับแฟ้ม 2D</span>
              </button>
            </div>

            <DyingMessageEvidenceDeckPanel
              room={room}
              players={players}
              evidenceRounds={evidenceRounds}
              displayedEvidenceRounds={displayedEvidenceRounds}
              activeEvidenceTab={activeEvidenceTab}
              onChangeEvidenceTab={onChangeEvidenceTab}
              cardTags={cardTags}
              focusedCardId={focusedCardId}
              isDayDiscussion={isDayDiscussion}
              isVoting={isVoting}
              isRoundVerdict={isRoundVerdict}
              isGameOver={isGameOver}
              isLoading={isLoading}
              onFocusCard={onFocusCard}
              onFocusOn3DTable={onFocusOn3DTable}
              onInspectCard={onInspectCard}
              onTagCard={onTagCard}
              onStartVoting={onStartVoting}
              onContinueNextNight={onContinueNextNight}
              onPlayAgain={onPlayAgain}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Overlay C (Bottom-Right Phase Status Card) */}
      <div className="flex shrink-0 justify-end">
        {room.status === 'lobby' && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/45 bg-slate-950/92 px-4 py-2.5 shadow-2xl">
            <div className="min-w-0">
              <div className="text-xs font-black text-white sm:text-sm">
                โต๊ะสืบคดีเบาะแสมรณะ 3D #{room.roomCode} พร้อมแล้ว! (นักสืบ{' '}
                {players.length} คน)
              </div>
              <div className="text-[11px] text-slate-300">
                แตะโมเดลชแลง สร้อยคอ เสื้อ หรือแว่นขยายบนโต๊ะเพื่อส่อง 360° ได้ทันที
              </div>
            </div>
            {onStartGameFromBoard && (
              <button
                type="button"
                disabled={isLoading}
                onClick={onStartGameFromBoard}
                className="shrink-0 cursor-pointer rounded-xl bg-rose-500 px-4 py-2 text-xs font-black text-white shadow hover:bg-rose-400"
              >
                ▶ เปิดแฟ้มคดีเริ่มเกม ({players.length} คน)
              </button>
            )}
          </div>
        )}

        {room.status === 'dm_role_deal' && (
          <div className="pointer-events-auto space-y-2 rounded-2xl border border-amber-400/55 bg-slate-950/92 px-4 py-2.5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-black text-white tabular-nums sm:text-sm">
                กำลังแจกบัตรประจำตัวลับให้นักสืบทุกคน... ({acknowledgedCount}/
                {players.length} คน)
              </span>
              {onForceAcknowledgeRoles && hasUnacknowledgedPlayers && (
                <button
                  type="button"
                  onClick={onForceAcknowledgeRoles}
                  className="shrink-0 cursor-pointer rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300"
                >
                  ⚡ ข้ามคนที่ค้าง → เข้าสู่คืนเกิดเหตุ
                </button>
              )}
            </div>
            <WaitingPlayersNotice
              theme="dark"
              compact
              waitingPlayers={players.filter((p) => !p.roleAcknowledged)}
              totalCount={players.length}
              completedLabel="ยืนยันบัตรแล้ว"
              waitingLabel="เหลือยังไม่กดรับทราบบทบาท"
            />
          </div>
        )}

        {(room.status === 'dm_night_kill' ||
          room.status === 'dm_victim_clue' ||
          room.status === 'dm_special_roles') && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-purple-500/55 bg-slate-950/92 px-4 py-2.5 shadow-2xl">
            <span className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-0.5 font-mono text-[11px] font-black text-slate-950">
              ⚠️ คืนที่ {roundNumber}
            </span>
            <span className="text-xs font-black text-white sm:text-sm">
              {room.status === 'dm_night_kill'
                ? 'ไฟดับทั้งห้อง — ฆาตกรเงามืดกำลังเลือกเหยื่อ...'
                : room.status === 'dm_victim_clue'
                ? `วิญญาณผู้ตาย (${
                    room.dmVictimName || 'พยาน'
                  }) กำลังวางโทเคนนิ้วชี้บนการ์ดเบาะแส 3D...`
                : 'สารวัตรสายสืบกำลังตรวจสอบแฟ้มประวัติผู้ต้องสงสัย...'}
            </span>
          </div>
        )}

        {has2DDossierAvailable && (
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-end gap-2 rounded-2xl border border-sky-400/45 bg-slate-950/92 px-3 sm:px-3.5 py-2 shadow-2xl">
            <span className="text-xs font-bold text-slate-200 leading-snug">
              {isDayDiscussion
                ? 'แตะการ์ด 3D บนโต๊ะเพื่อส่องเบาะแส 360°'
                : isVoting
                ? 'แตะรูปโปรไฟล์นักสืบด้านบนเพื่อชี้จับกุมได้เลย!'
                : isRoundVerdict
                ? `จับผิดคน! (${room.dmLastEliminatedName} เป็นผู้บริสุทธิ์)`
                : room.winnerTeam === 'dm_civilians'
                ? `🎉 ปิดคดีสำเร็จ! จับฆาตกร (${room.dmKillerName}) ได้แล้ว! — การ์ดเรืองแสงสีทองคือเบาะแสจริง`
                : `🗡️ คดีพลิก! ฆาตกร (${room.dmKillerName}) ลอยนวล! — การ์ดเรืองแสงสีทองคือเบาะแสจริง`}
            </span>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {isGameOver && evidenceRounds.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeEvidenceTab((prev) =>
                      prev === 'all' ? 'latest' : 'all'
                    )
                  }
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-purple-400/50 bg-purple-500/20 px-2.5 text-xs font-black whitespace-nowrap text-purple-200 hover:bg-purple-500/30"
                >
                  <span>
                    {activeEvidenceTab === 'all'
                      ? 'ดูเฉพาะคืนล่าสุด'
                      : `เทียบทุกคืน (${evidenceRounds.length})`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggle2DDossier}
                className="flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-amber-400/55 bg-amber-400/20 px-2.5 text-xs font-black whitespace-nowrap text-amber-300 hover:bg-amber-400/30"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>
                  {show2DDossierOverlay
                    ? 'ซ่อนแฟ้ม 2D'
                    : isGameOver
                    ? 'เปิดแฟ้มสรุป & เหรียญรางวัล'
                    : 'เปิดแฟ้ม 2D'}
                </span>
              </button>

              {isRoundVerdict && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onContinueNextNight}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-indigo-500 px-3 text-xs font-black whitespace-nowrap text-white shadow hover:bg-indigo-400 disabled:opacity-50"
                >
                  <span>คืนถัดไป</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}

              {isGameOver && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onPlayAgain}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-3 text-xs font-black whitespace-nowrap text-slate-950 shadow hover:bg-emerald-400 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>เปิดคดีใหม่</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
