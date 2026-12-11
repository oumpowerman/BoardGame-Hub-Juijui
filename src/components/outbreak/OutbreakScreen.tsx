import React, { useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  addFriendToRoomSeat,
  addPracticeTablemate,
  removePlayer,
} from '../../firebase/tableService';
import {
  autoFillOutbreakBots,
  getOutbreakStateFromRoom,
  registerOutbreakIpadBoard,
  resetOutbreakToLobby,
  startOutbreakMatch,
  submitOutbreakAdvanceDefenseReveal,
  submitOutbreakAdvanceHorde,
  submitOutbreakAlphaAction,
  submitOutbreakBlindDefense,
  submitOutbreakCraft,
  submitOutbreakDailyFood,
  submitOutbreakEndTurn,
  submitOutbreakEscape,
  submitOutbreakInfectionDraw,
  submitOutbreakLoot,
  submitOutbreakMove,
  submitOutbreakScapegoatVote,
  submitOutbreakTradeProposal,
  submitOutbreakTradeResponse,
  submitOutbreakUseItemOrSkill,
  updateOutbreakLobbyMode,
} from '../../firebase/table/outbreakService';
import {
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import { useOutbreakGameMaster } from './useOutbreakGameMaster';
import { OutbreakLobby } from './OutbreakLobby';
import { OutbreakIpadBoardView } from './OutbreakIpadBoardView';
import { OutbreakMobileController } from './OutbreakMobileController';
import { OutbreakRuleGuideModal } from './OutbreakRuleGuideModal';

export interface OutbreakScreenProps {
  currentUser: UserProfile;
  friends: UserProfile[];
  pendingFriendRequestsCount: number;
  roomInvites: RoomInviteDoc[];
  rooms: FirestoreRoom[];
  initialRoomCode?: string;
  initialBoardMode?: boolean;
  onBackToCatalog: () => void;
  onOpenFriendModal: () => void;
  onActiveRoomChange?: (room: FirestoreRoom | null) => void;
  onIpadBoardModeChange?: (isIpadBoard: boolean) => void;
}

const OUTBREAK_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'เตรียมเข้าเขต (4–8 คน)',
    color: 'text-emerald-200 bg-emerald-950 border-emerald-500/50',
  },
  ob_action: {
    label: 'ช่วงปฏิบัติการ',
    color: 'text-emerald-200 bg-emerald-900/70 border-emerald-500/60',
  },
  ob_horde_event: {
    label: 'ฝูงซอมบี้บุก!',
    color: 'text-rose-100 bg-rose-900 border-rose-500',
  },
  ob_alpha_turn: {
    label: 'Alpha Zombie',
    color: 'text-lime-200 bg-lime-950 border-lime-500/60',
  },
  ob_blind_defense: {
    label: 'ป้องกันแบบปิด',
    color: 'text-amber-100 bg-amber-900/80 border-amber-500',
  },
  ob_defense_reveal: {
    label: 'เปิดผลปะทะ',
    color: 'text-amber-100 bg-amber-900/80 border-amber-500',
  },
  ob_scapegoat_vote: {
    label: 'โหวตแพะรับบาป',
    color: 'text-rose-100 bg-rose-900 border-rose-500',
  },
  ob_infection_check: {
    label: 'ตรวจเชื้อลับ',
    color: 'text-rose-200 bg-rose-950 border-rose-500/60',
  },
  ob_end_of_day: {
    label: 'เสบียงจบวัน',
    color: 'text-amber-200 bg-slate-900 border-amber-500/40',
  },
  ob_game_over: {
    label: 'จบภารกิจ',
    color: 'text-emerald-100 bg-emerald-800 border-emerald-400',
  },
};

const OUTBREAK_HUB_CONFIG: TabletopHubConfig = {
  emoji: '☣️',
  tagText: 'OUTBREAK DISTRICT · บอร์ดเกมเอาตัวรอดซอมบี้และหักหลัง 2 จอ',
  title: 'OUTBREAK DISTRICT — เขตกักกันซอมบี้',
  description:
    'วาง iPad กลางโต๊ะเป็นแผนที่เรดาร์หมอก 2D และใช้มือถือเป็นรีโมตเก็บของลับ! ร่วมมือเอาตัวรอดในช่วง Co-op ก่อนปลดล็อกโหมด Panic หักหลังแย่งที่นั่งหลบหนี คราฟต์อาวุธ 8 สูตร ป้องกันแบบปิด โหวตแพะรับบาป และระวังพาหะไร้พ่าย!',
  createButtonLabel: 'เปิดเขตกักกัน OUTBREAK ใหม่',
  activeRoomsTitle: 'เขตกักกันที่เปิดอยู่ขณะนี้',
  emptyRoomsTitle: 'ยังไม่มีห้อง OUTBREAK DISTRICT ที่เปิดอยู่',
  emptyRoomsSubtitle:
    'กดเปิดห้องใหม่ด้านบน ชวนเพื่อน 4–8 คน หรือเติมบอท AI เพื่อเริ่มเล่นได้ทันที!',
  guideButtonLabel: 'คู่มือกติกา & สูตรคราฟต์',
  phaseLabels: OUTBREAK_PHASE_LABELS,
};

export const OutbreakScreen: React.FC<OutbreakScreenProps> = ({
  currentUser,
  friends,
  rooms,
  initialRoomCode = '',
  initialBoardMode = false,
  onBackToCatalog,
  onOpenFriendModal,
  onActiveRoomChange,
  onIpadBoardModeChange,
}) => {
  const [activeRoom, setActiveRoom] = useState<FirestoreRoom | null>(null);
  const [players, setPlayers] = useState<FirestorePlayer[]>([]);
  const [isIpadBoardView, setIsIpadBoardView] =
    useState<boolean>(initialBoardMode);

  const audio = useOutbreakGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  return (
    <TabletopGameShell
      themeVariant="outbreak-district"
      gameSlug="outbreak-district"
      gameDisplayTitle="เขตกักกันซอมบี้ (Outbreak District)"
      headerTitlePrefix="☣️ เขตกักกันซอมบี้"
      defaultShareRoomName="โต๊ะเขตกักกันซอมบี้ (Outbreak District)"
      audioUnlockBannerText="แตะแถบนี้เพื่อเปิดเสียงพากย์ GM ภาษาไทยและไซเรนเตือนภัย"
      roomClosedToastText="เขตกักกันซอมบี้ถูกปิดลงแล้ว"
      roomCreatedToastPrefix="เปิดห้องเขตกักกันซอมบี้"
      wrongGameErrorText={(code) => `ห้อง #${code} ไม่ใช่ห้องเขตกักกันซอมบี้ (Outbreak District)`}
      maxPlayersOnCreate={8}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={initialRoomCode}
      initialBoardMode={initialBoardMode}
      hubConfig={OUTBREAK_HUB_CONFIG}
      activeRoom={activeRoom}
      setActiveRoom={setActiveRoom}
      players={players}
      setPlayers={setPlayers}
      isIpadBoardView={isIpadBoardView}
      setIsIpadBoardView={setIsIpadBoardView}
      audio={audio}
      onRegisterIpadBoard={registerOutbreakIpadBoard}
      onBackToCatalog={onBackToCatalog}
      onOpenFriendModal={onOpenFriendModal}
      onActiveRoomChange={onActiveRoomChange}
      onIpadBoardModeChange={onIpadBoardModeChange}
      renderGuideModal={({ isOpen, onClose }) => (
        <OutbreakRuleGuideModal isOpen={isOpen} onClose={onClose} />
      )}
      renderIpadBoardView={({
        room,
        players: seatedPlayers,
        isHost,
        runAction,
        exitIpadMode,
        openGuideModal,
      }) => {
        const gameState = getOutbreakStateFromRoom(room, seatedPlayers.length);
        return (
          <OutbreakIpadBoardView
            room={room}
            players={seatedPlayers}
            gameState={gameState}
            isVoiceEnabled={audio.isVoiceEnabled}
            setIsVoiceEnabled={audio.setIsVoiceEnabled}
            isSfxEnabled={audio.isSfxEnabled}
            setIsSfxEnabled={audio.setIsSfxEnabled}
            onReplayGm={audio.replayCurrentAnnouncement}
            onOpenRuleGuide={openGuideModal}
            onExitIpadMode={exitIpadMode}
            onAdvanceHordeEvent={() =>
              void submitOutbreakAdvanceHorde(room.id, seatedPlayers)
            }
            onAdvanceDefenseReveal={() =>
              void submitOutbreakAdvanceDefenseReveal(room.id, seatedPlayers)
            }
            onResetToLobby={
              isHost
                ? () =>
                    void runAction(
                      () => resetOutbreakToLobby(room.id, seatedPlayers.length),
                      'ไม่สามารถกลับล็อบบี้ได้'
                    )
                : undefined
            }
          />
        );
      }}
      renderActiveRoomContent={({
        room,
        players: seatedPlayers,
        isHost,
        isLoading,
        showToast,
        runAction,
        runStartGameWithTransition,
        openShareModal,
        openGuideModal,
        openIpadModeHere,
        exitIpadModeHere,
        isIpadBoardView: activeIpadMode,
      }) => {
        const gameState = getOutbreakStateFromRoom(room, seatedPlayers.length);

        const handleStartGame = async () => {
          await runStartGameWithTransition(async () => {
            await startOutbreakMatch(room.id, seatedPlayers);
          });
        };

        return room.status === 'lobby' ? (
          <OutbreakLobby
            room={room}
            players={seatedPlayers}
            gameState={gameState}
            currentUser={currentUser}
            friends={friends}
            isLoading={isLoading}
            isIpadBoardView={activeIpadMode}
            activeSpeakerMode={audio.activeSpeakerMode}
            isVoiceEnabled={audio.isVoiceEnabled}
            isSfxEnabled={audio.isSfxEnabled}
            onToggleVoiceEnabled={() =>
              audio.setIsVoiceEnabled(!audio.isVoiceEnabled)
            }
            onToggleSfxEnabled={() => audio.setIsSfxEnabled(!audio.isSfxEnabled)}
            onSelectMode={(mode) =>
              void runAction(
                () => updateOutbreakLobbyMode(room.id, mode, seatedPlayers.length),
                'ไม่สามารถเปลี่ยนโหมดการเล่นได้'
              )
            }
            onAddBot={() => void addPracticeTablemate(room.id)}
            onAutoFillBots={() =>
              void runAction(
                () => autoFillOutbreakBots(room.id, 4),
                'ไม่สามารถเติมบอทได้'
              )
            }
            onRemovePlayer={(pid) => void removePlayer(room.id, pid)}
            onStartGame={() => void handleStartGame()}
            onOpenShareModal={openShareModal}
            onOpenRuleGuide={openGuideModal}
            onOpenIpadModeHere={() => void openIpadModeHere()}
            onExitIpadModeHere={() => void exitIpadModeHere()}
            onTestGmVoice={audio.testGmVoice}
            onToggleSpeakerMode={() => void audio.toggleSpeakerMode()}
            onInviteFriend={(fUid) => {
              const target = friends.find((f) => f.uid === fUid);
              if (target) {
                void sendRoomInviteToFriend(room, currentUser, target.uid);
                showToast(`ส่งคำเชิญถึง ${target.accountName} แล้ว`);
              }
            }}
            onAddFriendSeat={(friend) => {
              void addFriendToRoomSeat(room.id, friend);
              showToast(`เพิ่ม "${friend.accountName}" เข้าเขตกักกันแล้ว`);
            }}
          />
        ) : (
          <OutbreakMobileController
            gameState={gameState}
            currentUid={currentUser.uid}
            isHost={isHost}
            onMove={(tileIdx) =>
              void submitOutbreakMove(
                room.id,
                seatedPlayers,
                currentUser.uid,
                tileIdx
              )
            }
            onLoot={() =>
              void submitOutbreakLoot(room.id, seatedPlayers, currentUser.uid)
            }
            onCraft={(recipeId) =>
              void submitOutbreakCraft(
                room.id,
                seatedPlayers,
                currentUser.uid,
                recipeId
              )
            }
            onProposeTrade={(toId, offerId, reqId) =>
              void submitOutbreakTradeProposal(
                room.id,
                seatedPlayers,
                currentUser.uid,
                toId,
                offerId,
                reqId
              )
            }
            onRespondTrade={(decision) =>
              void submitOutbreakTradeResponse(
                room.id,
                seatedPlayers,
                currentUser.uid,
                decision
              )
            }
            onUseItemOrSkill={(payload) =>
              void submitOutbreakUseItemOrSkill(
                room.id,
                seatedPlayers,
                currentUser.uid,
                payload
              )
            }
            onTriggerEscape={(method) =>
              void submitOutbreakEscape(
                room.id,
                seatedPlayers,
                currentUser.uid,
                method
              )
            }
            onEndTurn={() =>
              void submitOutbreakEndTurn(room.id, seatedPlayers, currentUser.uid)
            }
            onAlphaAction={(action) =>
              void submitOutbreakAlphaAction(
                room.id,
                seatedPlayers,
                currentUser.uid,
                action
              )
            }
            onSubmitDefense={(weaponIds, pass) =>
              void submitOutbreakBlindDefense(
                room.id,
                seatedPlayers,
                currentUser.uid,
                weaponIds,
                pass
              )
            }
            onSubmitScapegoatVote={(targetId) =>
              void submitOutbreakScapegoatVote(
                room.id,
                seatedPlayers,
                currentUser.uid,
                targetId
              )
            }
            onDrawInfection={() =>
              void submitOutbreakInfectionDraw(
                room.id,
                seatedPlayers,
                currentUser.uid
              )
            }
            onSubmitFood={(itemInstId) =>
              void submitOutbreakDailyFood(
                room.id,
                seatedPlayers,
                currentUser.uid,
                itemInstId
              )
            }
            onAdvanceHorde={() =>
              void submitOutbreakAdvanceHorde(room.id, seatedPlayers)
            }
            onAdvanceDefenseReveal={() =>
              void submitOutbreakAdvanceDefenseReveal(room.id, seatedPlayers)
            }
            onResetToLobby={
              isHost
                ? () => void resetOutbreakToLobby(room.id, seatedPlayers.length)
                : undefined
            }
          />
        );
      }}
    />
  );
};
