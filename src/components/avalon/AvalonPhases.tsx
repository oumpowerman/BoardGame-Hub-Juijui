import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, type Variants } from 'motion/react';
import { Bot, Check, Crown, Send, Target, Volume2, X } from 'lucide-react';
import {
  AvalonQuestResult,
  FirestorePlayer,
  FirestoreRoom,
  PlayerRoleCard,
  isAutoControlledSeat,
} from '../../firebase/tableService';
import { AVALON_QUEST_MATRIX, AVALON_ROLES_META } from '../../data/avalonRules';
import {
  getAvalonRoleVisionList,
  isAvalonGoodRole,
  validateAvalonManualRoles,
} from '../../firebase/table/avalonService';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';
import { AvalonQuestTracker } from './AvalonQuestTracker';
import { AvalonRoleCard3D } from './AvalonRoleCard3D';
import { AvalonQuestRevealModal } from './AvalonQuestRevealModal';
import { AvalonVoteHistoryModal } from './AvalonVoteHistoryModal';
import { AvalonSecretPeekModal } from './AvalonSecretPeekModal';
import { AvalonTeamVoteResultView } from './AvalonTeamVoteResultView';
import { AvalonScoringView } from './AvalonScoringView';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

export interface AvalonPhasesProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isLoading: boolean;
  onSelectManualRole?: (role: PlayerRoleCard) => Promise<void>;
  onConfirmRoleRevealed: () => Promise<void>;
  onUpdateDraftTeam?: (draftTeamIds: string[]) => Promise<void>;
  onProposeTeam: (teamIds: string[]) => Promise<void>;
  onSubmitTeamVote: (choice: 'approve' | 'reject') => Promise<void>;
  onAdvanceVoteResult: () => Promise<void>;
  onSubmitQuestVote: (choice: 'success' | 'fail') => Promise<void>;
  onSubmitAssassination: (targetId: string) => Promise<void>;
  onRematch: () => Promise<void>;
  onPlayCardFlipSound?: () => void;
  onPlaySuspenseTick?: () => void;
  onPlayCardSuccessSound?: () => void;
  onPlayCardFailSound?: () => void;
  onPlayVoteCastSound?: () => void;
}

const PHASE_ANIMATION_VARIANTS: Variants = {
  initial: { opacity: 0, y: 12, scale: 0.99 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.2, ease: 'easeOut' },
  },
  exit: {
    opacity: 0,
    y: -10,
    scale: 0.99,
    transition: { duration: 0.16 },
  },
};

export const AvalonPhases: React.FC<AvalonPhasesProps> = ({
  currentRoom,
  players,
  currentUid,
  isLoading,
  onSelectManualRole,
  onConfirmRoleRevealed,
  onUpdateDraftTeam,
  onProposeTeam,
  onSubmitTeamVote,
  onAdvanceVoteResult,
  onSubmitQuestVote,
  onSubmitAssassination,
  onRematch,
  onPlayCardFlipSound,
  onPlaySuspenseTick,
  onPlayCardSuccessSound,
  onPlayCardFailSound,
  onPlayVoteCastSound,
}) => {
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [selectedAssassinTarget, setSelectedAssassinTarget] =
    useState<string>('');
  const [isVoteHistoryOpen, setIsVoteHistoryOpen] = useState<boolean>(false);
  const [isSecretPeekOpen, setIsSecretPeekOpen] = useState<boolean>(false);

  const [activeRevealResult, setActiveRevealResult] = useState<{
    result: AvalonQuestResult;
    questNumber: number;
    requiredFails: number;
  } | null>(null);

  const prevResultsCountRef = useRef<number>(
    currentRoom.avalonQuestResults?.length || 0
  );

  const myPlayer = players.find((p) => p.id === currentUid);
  const isLeader = currentRoom.avalonLeaderId === currentUid;
  const isHost = currentRoom.hostId === currentUid;
  const isAssassin = myPlayer?.role === 'avalon_assassin';

  const currentLeader = players.find(
    (p) => p.id === currentRoom.avalonLeaderId
  );
  const isLeaderBot = Boolean(
    currentLeader && isAutoControlledSeat(currentLeader, currentRoom.hostId)
  );
  const assassinPlayer = players.find((p) => p.role === 'avalon_assassin');
  const isAssassinBot = Boolean(
    assassinPlayer && isAutoControlledSeat(assassinPlayer, currentRoom.hostId)
  );

  const totalPlayers = Math.min(10, Math.max(5, players.length));
  const matrix = AVALON_QUEST_MATRIX[totalPlayers] || AVALON_QUEST_MATRIX[5];
  const questIndex = currentRoom.avalonCurrentQuestIndex || 0;
  const currentQuestReq = matrix.quests[questIndex] || matrix.quests[0];

  // Clear stale team selection whenever round, leader, rejection attempt, or phase changes
  useEffect(() => {
    setSelectedTeamIds([]);
  }, [
    questIndex,
    currentRoom.avalonLeaderId,
    currentRoom.avalonRejectedTeamsCount,
    currentRoom.status,
  ]);

  // Clear stale assassin target when entering or leaving assassination
  useEffect(() => {
    setSelectedAssassinTarget('');
  }, [currentRoom.status]);

  // Auto-trigger dramatic reveal when a new quest completes
  useEffect(() => {
    const currentResults = currentRoom.avalonQuestResults || [];
    if (currentResults.length > prevResultsCountRef.current) {
      const latestResult = currentResults[currentResults.length - 1];
      const targetReq =
        matrix.quests[latestResult.questIndex] || matrix.quests[0];
      setActiveRevealResult({
        result: latestResult,
        questNumber: latestResult.questIndex + 1,
        requiredFails: targetReq.requiredFails,
      });
    }
    prevResultsCountRef.current = currentResults.length;
  }, [currentRoom.avalonQuestResults, matrix.quests]);

  const visionList = getAvalonRoleVisionList(myPlayer, players);
  const roleMeta = AVALON_ROLES_META[myPlayer?.role || 'avalon_loyal_servant'];
  const manualValidation =
    currentRoom.avalonRoleMode === 'manual'
      ? validateAvalonManualRoles(currentRoom, players)
      : undefined;

  const handleOpenQuestReveal = (result: AvalonQuestResult, index: number) => {
    const req = matrix.quests[index] || matrix.quests[0];
    setActiveRevealResult({
      result,
      questNumber: index + 1,
      requiredFails: req.requiredFails,
    });
  };

  const questMembers = players.filter((p) =>
    currentRoom.avalonProposedTeamIds?.includes(p.id)
  );
  const isAllBotQuestTeam =
    questMembers.length > 0 &&
    questMembers.every((m) => isAutoControlledSeat(m, currentRoom.hostId));

  return (
    <div className="space-y-6">
      {/* Shared Portal Modals */}
      <AvalonQuestRevealModal
        isOpen={Boolean(activeRevealResult)}
        onClose={() => setActiveRevealResult(null)}
        result={activeRevealResult?.result || null}
        questNumber={activeRevealResult?.questNumber || 1}
        requiredFails={activeRevealResult?.requiredFails || 1}
        onPlaySuccessSound={onPlayCardSuccessSound}
        onPlayFailSound={onPlayCardFailSound}
        onPlayFlipSound={onPlayCardFlipSound}
        onPlaySuspenseTick={onPlaySuspenseTick}
      />

      <AvalonVoteHistoryModal
        isOpen={isVoteHistoryOpen}
        onClose={() => setIsVoteHistoryOpen(false)}
        history={currentRoom.avalonVoteHistory || []}
        players={players}
      />

      <AvalonSecretPeekModal
        isOpen={isSecretPeekOpen}
        onClose={() => setIsSecretPeekOpen(false)}
        myPlayer={myPlayer}
        players={players}
        onPlayFlipSound={onPlayCardFlipSound}
      />

      <AnimatePresence mode="wait">
        {/* PHASE 1: Synchronized Role Reveal */}
        {currentRoom.status === 'avalon_role_reveal' && (
          <motion.div
            key="avalon_role_reveal"
            variants={PHASE_ANIMATION_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-4 max-w-xl mx-auto"
          >
            <div className="p-3.5 bg-amber-50/90 border border-amber-200 rounded-2xl flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-900">
                <span className="font-black block">
                  🎭 โหมดพากย์เสียงหลับตา-ลืมตาที่โต๊ะจริง
                </span>
                <span className="text-amber-700">
                  กดเพื่อให้ Game Master ขานบทหลับตา-ชูนิ้วโป้งให้เมอร์ลินและเพอร์ซิวาลส่องที่โต๊ะ
                </span>
              </div>
              <button
                type="button"
                onClick={() => thaiGameMaster.speakAvalonTabletopNightScript()}
                className="min-h-[42px] px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4" />
                <span>ให้ GM ขานบทหลับตา</span>
              </button>
            </div>

            <AvalonRoleCard3D
              myPlayer={myPlayer}
              players={players}
              readyIds={currentRoom.avalonRoleReadyIds || []}
              roleMeta={roleMeta}
              visionList={visionList}
              isManualMode={currentRoom.avalonRoleMode === 'manual'}
              manualValidation={manualValidation}
              onSelectManualRole={onSelectManualRole}
              onConfirmRoleRevealed={onConfirmRoleRevealed}
              isLoading={isLoading}
              onPlayFlipSound={onPlayCardFlipSound}
            />
          </motion.div>
        )}

        {/* PHASE 2: Team Selection */}
        {currentRoom.status === 'avalon_team_selection' && (
          <motion.div
            key="avalon_team_selection"
            variants={PHASE_ANIMATION_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-6"
          >
            <AvalonQuestTracker
              currentRoom={currentRoom}
              totalPlayers={players.length}
              onOpenQuestReveal={handleOpenQuestReveal}
              onOpenVoteHistory={() => setIsVoteHistoryOpen(true)}
              onOpenSecretPeek={() => setIsSecretPeekOpen(true)}
            />

            <div className="p-6 bg-white/95 border border-emerald-200 rounded-3xl space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-3">
                <div>
                  <span className="text-xs font-bold text-emerald-800 block">
                    ภารกิจที่ {questIndex + 1} · เสนอรายชื่ออัศวิน
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    เลือกอัศวินออกทำภารกิจ ({currentQuestReq.teamSize} คน)
                  </h3>
                </div>

                <div className="text-right">
                  <span className="text-[11px] font-bold text-slate-500 block">
                    หัวหน้าทีมรอบนี้
                  </span>
                  <span className="text-xs font-black text-amber-900 inline-flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-600 fill-amber-400" />
                    {currentLeader?.name || 'Leader'}
                  </span>
                </div>
              </div>

              {isLeader ? (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600">
                    คุณคือหัวหน้าทีม! กรุณาเลือกอัศวินจำนวน{' '}
                    <strong>{currentQuestReq.teamSize} คน</strong> เพื่อออกทำภารกิจ
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {players.map((p) => {
                      const isSelected = selectedTeamIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            onPlayCardFlipSound?.();
                            let nextTeamIds = selectedTeamIds;
                            if (selectedTeamIds.includes(p.id)) {
                              nextTeamIds = selectedTeamIds.filter(
                                (id) => id !== p.id
                              );
                            } else if (
                              selectedTeamIds.length < currentQuestReq.teamSize
                            ) {
                              nextTeamIds = [...selectedTeamIds, p.id];
                            } else {
                              return;
                            }
                            setSelectedTeamIds(nextTeamIds);
                            void onUpdateDraftTeam?.(nextTeamIds);
                          }}
                          className={`min-h-[48px] p-3 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-100/90 border-emerald-500 font-extrabold text-emerald-950 ring-2 ring-emerald-300/80'
                              : 'bg-slate-50 hover:bg-emerald-50/50 border-slate-200 text-slate-800'
                          }`}
                        >
                          <span className="text-xs truncate font-bold">
                            {p.name}
                          </span>
                          {isSelected && (
                            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={
                      selectedTeamIds.length !== currentQuestReq.teamSize ||
                      isLoading
                    }
                    onClick={async () => {
                      if (
                        selectedTeamIds.length !== currentQuestReq.teamSize ||
                        isLoading
                      ) {
                        return;
                      }
                      onPlayVoteCastSound?.();
                      await onProposeTeam(selectedTeamIds);
                    }}
                    className="w-full min-h-[48px] py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-black text-xs sm:text-sm rounded-2xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      เสนอรายชื่อทีมนี้ให้ทั้งกลุ่มลงมติ ({selectedTeamIds.length}
                      /{currentQuestReq.teamSize}) →
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-gradient-to-r from-emerald-50 to-amber-50 border border-emerald-200 rounded-2xl text-center text-xs font-bold text-emerald-900 space-y-1">
                    <p className="text-sm inline-flex items-center justify-center gap-1.5">
                      {isLeaderBot && <Bot className="w-4 h-4 text-amber-700" />}
                      <span>
                        {isLeaderBot
                          ? `บอท ${currentLeader?.name} กำลังเลือกอัศวิน ${currentQuestReq.teamSize} คนอัตโนมัติ...`
                          : `หัวหน้าทีม ${currentLeader?.name || 'Leader'} กำลังวางโทเคนเลือกอัศวิน (${
                              currentRoom.avalonProposedTeamIds?.length || 0
                            }/${currentQuestReq.teamSize} คน)`}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600 font-medium">
                      รายชื่อที่หัวหน้าทีมกำลังเล็งจะขึ้นไฮไลท์แบบสดๆ ด้านล่างให้ทั้งโต๊ะร่วมถกเถียงกันก่อนกดยืนยัน
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {players.map((p) => {
                      const isDraftSelected = Boolean(
                        currentRoom.avalonProposedTeamIds?.includes(p.id)
                      );
                      return (
                        <div
                          key={p.id}
                          className={`min-h-[48px] p-3 rounded-2xl border flex items-center justify-between transition-all ${
                            isDraftSelected
                              ? 'bg-emerald-100/95 border-emerald-500 font-extrabold text-emerald-950 ring-2 ring-emerald-300/80 shadow-2xs'
                              : 'bg-slate-50/80 border-slate-200 text-slate-600'
                          }`}
                        >
                          <span className="text-xs truncate font-bold">
                            {p.name}
                          </span>
                          {isDraftSelected && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0">
                              ⚔️ เล็งไว้
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* PHASE 3: Team Approval Vote */}
        {currentRoom.status === 'avalon_team_vote' && (
          <motion.div
            key="avalon_team_vote"
            variants={PHASE_ANIMATION_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-6"
          >
            <AvalonQuestTracker
              currentRoom={currentRoom}
              totalPlayers={players.length}
              onOpenQuestReveal={handleOpenQuestReveal}
              onOpenVoteHistory={() => setIsVoteHistoryOpen(true)}
              onOpenSecretPeek={() => setIsSecretPeekOpen(true)}
            />

            <div className="p-6 bg-white/95 border border-emerald-200 rounded-3xl space-y-5 shadow-sm">
              <div className="text-center space-y-2 border-b border-emerald-100 pb-4">
                <span className="text-xs font-bold text-emerald-800 block">
                  ลงมติรับรองทีม · ภารกิจที่ {questIndex + 1}
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  คุณเห็นชอบให้ทีมนี้ออกทำภารกิจหรือไม่?
                </h3>
                <p className="text-xs text-slate-600">
                  หัวหน้าทีม <strong>{currentLeader?.name}</strong> เสนอสมาชิก{' '}
                  <strong>{questMembers.length} คน</strong>
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {questMembers.map((m) => (
                    <span
                      key={m.id}
                      className="px-3.5 py-1.5 bg-emerald-100 text-emerald-950 font-extrabold text-xs rounded-xl border border-emerald-300"
                    >
                      ⚔️ {m.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="max-w-md mx-auto space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={
                      Boolean(currentRoom.avalonTeamVotes?.[currentUid]) ||
                      isLoading
                    }
                    onClick={async () => {
                      onPlayVoteCastSound?.();
                      await onSubmitTeamVote('approve');
                    }}
                    className="min-h-[52px] py-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs sm:text-sm rounded-2xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Check className="w-5 h-5" />
                    <span>เห็นชอบ</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      Boolean(currentRoom.avalonTeamVotes?.[currentUid]) ||
                      isLoading
                    }
                    onClick={async () => {
                      onPlayVoteCastSound?.();
                      await onSubmitTeamVote('reject');
                    }}
                    className="min-h-[52px] py-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs sm:text-sm rounded-2xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
                  >
                    <X className="w-5 h-5" />
                    <span>คัดค้าน</span>
                  </button>
                </div>

                <div className="text-center text-xs font-mono font-bold text-slate-500 tabular-nums">
                  {currentRoom.avalonTeamVotes?.[currentUid]
                    ? `คุณลงคะแนนแล้ว (${
                        currentRoom.avalonTeamVotes[currentUid] === 'approve'
                          ? 'เห็นชอบ'
                          : 'คัดค้าน'
                      }) · `
                    : ''}
                  ลงคะแนนแล้ว{' '}
                  {Object.keys(currentRoom.avalonTeamVotes || {}).length} /{' '}
                  {players.length} คน
                </div>

                <WaitingPlayersNotice
                  waitingPlayers={players.filter(
                    (p) => !currentRoom.avalonTeamVotes?.[p.id]
                  )}
                  totalCount={players.length}
                  completedLabel="ลงคะแนนโหวตทีมแล้ว"
                  waitingLabel="เหลือยังไม่กดโหวตทีม"
                  allReadyLabel="ทุกคนลงคะแนนโหวตทีมครบแล้ว!"
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* PHASE 3.5: Synchronized Brief Team Vote Result Reveal */}
        {currentRoom.status === 'avalon_team_vote_result' && (
          <motion.div
            key="avalon_team_vote_result"
            variants={PHASE_ANIMATION_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-6"
          >
            <AvalonQuestTracker
              currentRoom={currentRoom}
              totalPlayers={players.length}
              onOpenQuestReveal={handleOpenQuestReveal}
              onOpenVoteHistory={() => setIsVoteHistoryOpen(true)}
              onOpenSecretPeek={() => setIsSecretPeekOpen(true)}
            />

            <AvalonTeamVoteResultView
              currentRoom={currentRoom}
              players={players}
              isHost={isHost}
              isLoading={isLoading}
              onAdvanceNow={onAdvanceVoteResult}
            />
          </motion.div>
        )}

        {/* PHASE 4: Secret Quest Vote */}
        {currentRoom.status === 'avalon_quest_vote' && (
          <motion.div
            key="avalon_quest_vote"
            variants={PHASE_ANIMATION_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-6"
          >
            <AvalonQuestTracker
              currentRoom={currentRoom}
              totalPlayers={players.length}
              onOpenQuestReveal={handleOpenQuestReveal}
              onOpenVoteHistory={() => setIsVoteHistoryOpen(true)}
              onOpenSecretPeek={() => setIsSecretPeekOpen(true)}
            />

            <div className="p-6 bg-white/95 border border-emerald-200 rounded-3xl space-y-5 shadow-sm text-center">
              <div className="space-y-1.5 border-b border-emerald-100 pb-4">
                <span className="text-xs font-bold text-emerald-800 block">
                  ลงการ์ดภารกิจลับ · รอบที่ {questIndex + 1}
                </span>
                <h3 className="text-lg sm:text-xl font-black text-slate-900">
                  ส่งการ์ดภารกิจลับเข้ากล่อง
                </h3>
                <p className="text-xs text-slate-600">
                  ต้องการอย่างน้อย{' '}
                  <strong>{currentQuestReq.requiredFails} ใบล้มเหลว</strong>{' '}
                  เพื่อทำลายภารกิจนี้
                </p>
              </div>

              {currentRoom.avalonProposedTeamIds?.includes(currentUid) ? (
                <div className="max-w-md mx-auto space-y-4">
                  <p className="text-xs font-black text-slate-800">
                    คุณคือสมาชิกทีมทำภารกิจ กรุณาเลือกการ์ดลงกล่องลับ
                  </p>

                  <div className="grid grid-cols-2 gap-3.5">
                    <button
                      type="button"
                      disabled={
                        Boolean(currentRoom.avalonQuestVotes?.[currentUid]) ||
                        isLoading
                      }
                      onClick={async () => {
                        onPlayVoteCastSound?.();
                        await onSubmitQuestVote('success');
                      }}
                      className="py-5 bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-600 hover:to-emerald-800 disabled:opacity-50 text-white font-black text-sm rounded-3xl transition-all shadow-md cursor-pointer flex flex-col items-center gap-1.5 border-2 border-emerald-300"
                    >
                      <span className="text-2xl">⚔️</span>
                      <span>ภารกิจสำเร็จ</span>
                      <span className="text-[11px] font-mono opacity-85">
                        Success
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        Boolean(currentRoom.avalonQuestVotes?.[currentUid]) ||
                        isLoading ||
                        roleMeta?.faction === 'good'
                      }
                      onClick={async () => {
                        onPlayVoteCastSound?.();
                        await onSubmitQuestVote('fail');
                      }}
                      className="py-5 bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-600 hover:to-rose-800 disabled:opacity-40 text-white font-black text-sm rounded-3xl transition-all shadow-md cursor-pointer flex flex-col items-center gap-1.5 border-2 border-rose-300"
                    >
                      <span className="text-2xl">🔥</span>
                      <span>ทำลายภารกิจ</span>
                      <span className="text-[11px] font-mono opacity-85">
                        Fail
                      </span>
                      {roleMeta?.faction === 'good' && (
                        <span className="text-[10px] font-normal text-rose-100">
                          ฝ่ายอัศวินต้องส่งสำเร็จ
                        </span>
                      )}
                    </button>
                  </div>

                  <WaitingPlayersNotice
                    waitingPlayers={players.filter(
                      (p) =>
                        (currentRoom.avalonProposedTeamIds || []).includes(
                          p.id
                        ) && !currentRoom.avalonQuestVotes?.[p.id]
                    )}
                    totalCount={currentRoom.avalonProposedTeamIds?.length || 0}
                    completedLabel="ส่งการ์ดภารกิจแล้ว"
                    waitingLabel="สมาชิกทีมที่ยังไม่ส่งการ์ด"
                    allReadyLabel="สมาชิกทีมส่งการ์ดครบทุกคนแล้ว!"
                  />
                </div>
              ) : (
                <div className="p-5 bg-gradient-to-r from-emerald-50 to-amber-50 border border-emerald-200 rounded-2xl text-xs font-bold text-emerald-900 space-y-3">
                  <p className="text-sm inline-flex items-center justify-center gap-1.5">
                    {isAllBotQuestTeam && (
                      <Bot className="w-4 h-4 text-amber-700" />
                    )}
                    <span>
                      {isAllBotQuestTeam
                        ? 'ทีมบอทกำลังลงการ์ดภารกิจลับอัตโนมัติ...'
                        : 'สมาชิกทีมกำลังส่งการ์ดภารกิจลับในมือถือ...'}
                    </span>
                  </p>
                  <WaitingPlayersNotice
                    waitingPlayers={players.filter(
                      (p) =>
                        (currentRoom.avalonProposedTeamIds || []).includes(
                          p.id
                        ) && !currentRoom.avalonQuestVotes?.[p.id]
                    )}
                    totalCount={currentRoom.avalonProposedTeamIds?.length || 0}
                    completedLabel="ส่งการ์ดภารกิจแล้ว"
                    waitingLabel="สมาชิกทีมที่ยังไม่ส่งการ์ด"
                    allReadyLabel="สมาชิกทีมส่งการ์ดครบทุกคนแล้ว!"
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* PHASE 5: Assassination Stage */}
        {currentRoom.status === 'avalon_assassination' && (
          <motion.div
            key="avalon_assassination"
            variants={PHASE_ANIMATION_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-6"
          >
            <AvalonQuestTracker
              currentRoom={currentRoom}
              totalPlayers={players.length}
              onOpenQuestReveal={handleOpenQuestReveal}
              onOpenVoteHistory={() => setIsVoteHistoryOpen(true)}
              onOpenSecretPeek={() => setIsSecretPeekOpen(true)}
            />

            <div className="p-6 bg-white/95 border-2 border-rose-400 rounded-3xl space-y-5 shadow-lg">
              <div className="text-center space-y-2 border-b border-rose-100 pb-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-800 font-bold text-2xl flex items-center justify-center mx-auto">
                  🗡️
                </div>
                <h3 className="text-lg sm:text-xl font-black text-rose-950">
                  เฟสสังหาร Merlin!
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  ฝ่ายอัศวินทำภารกิจสำเร็จครบ 3 รอบแล้ว แต่หาก{' '}
                  <strong>Assassin</strong> ชี้ตัว Merlin ถูก
                  ฝ่ายปีศาจจะพลิกมาชนะทันที
                </p>
              </div>

              {isAssassin ? (
                <div className="max-w-md mx-auto space-y-4">
                  <p className="text-xs font-extrabold text-rose-900 text-center">
                    คุณคือ Assassin! เลือกชี้เป้าผู้เล่นที่สงสัยว่าเป็น Merlin
                  </p>

                  <div className="grid grid-cols-2 gap-2.5">
                    {players
                      .filter((p) => isAvalonGoodRole(p.role))
                      .map((p) => {
                        const isSelected = selectedAssassinTarget === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              onPlayCardFlipSound?.();
                              setSelectedAssassinTarget(p.id);
                            }}
                            className={`min-h-[48px] p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-rose-100 border-rose-600 text-rose-950 ring-2 ring-rose-400 font-black'
                                : 'bg-slate-50 hover:bg-rose-50/50 border-slate-200 text-slate-800'
                            }`}
                          >
                            <span className="text-xs truncate font-bold">
                              {p.name}
                            </span>
                            {isSelected && (
                              <Target className="w-4 h-4 text-rose-700 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                  </div>

                  <button
                    type="button"
                    disabled={!selectedAssassinTarget || isLoading}
                    onClick={async () => {
                      if (!selectedAssassinTarget || isLoading) return;
                      onPlayVoteCastSound?.();
                      await onSubmitAssassination(selectedAssassinTarget);
                    }}
                    className="w-full min-h-[48px] py-3.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-black text-xs sm:text-sm rounded-2xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>🗡️ ปลิดชีพเป้าหมายคนนี้ (ชี้ขาดชัยชนะ)</span>
                  </button>
                </div>
              ) : (
                <div className="p-5 bg-gradient-to-r from-rose-50 to-amber-50 border border-rose-200 rounded-2xl text-center text-xs font-bold text-rose-950 space-y-1.5">
                  <p className="text-sm inline-flex items-center justify-center gap-1.5">
                    {isAssassinBot && (
                      <Bot className="w-4 h-4 text-rose-700" />
                    )}
                    <span>
                      {isAssassinBot
                        ? `บอท Assassin (${assassinPlayer?.name}) กำลังเลือกเป้าหมายสังหารอัตโนมัติ...`
                        : 'กำลังรอ Assassin ชี้ตัว Merlin...'}
                    </span>
                  </p>
                  <p className="text-slate-600">
                    {isAssassinBot
                      ? 'ระบบกำลังสุ่มเลือกเป้าหมายจากผู้เล่นฝ่ายอัศวิน'
                      : 'ฝ่ายปีศาจกำลังปรึกษากันเพื่อหาตัว Merlin ตัวจริง'}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* PHASE 6: Scoring & Victory */}
        {currentRoom.status === 'avalon_scoring' && (
          <motion.div
            key="avalon_scoring"
            variants={PHASE_ANIMATION_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <AvalonScoringView
              currentRoom={currentRoom}
              players={players}
              currentUid={currentUid}
              isHost={isHost}
              isLoading={isLoading}
              onRematch={onRematch}
              onOpenVoteHistory={() => setIsVoteHistoryOpen(true)}
              onOpenQuestReveal={handleOpenQuestReveal}
              onOpenSecretPeek={() => setIsSecretPeekOpen(true)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
