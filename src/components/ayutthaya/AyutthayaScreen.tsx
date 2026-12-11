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
  autoFillAyutthayaBots,
  getAyutthayaStateFromRoom,
  registerAyutthayaIpadBoard,
  resetAyutthayaToLobby,
  shuffleAyutthayaLobbyMap,
  startAyutthayaMatch,
  submitAyutthayaBuildCanal,
  submitAyutthayaBuildVillage,
  submitAyutthayaBuyDecree,
  submitAyutthayaEndTurn,
  submitAyutthayaMonsoonDiscard,
  submitAyutthayaMonsoonMove,
  submitAyutthayaPlayDecree,
  submitAyutthayaPortTrade,
  submitAyutthayaProposeTrade,
  submitAyutthayaRespondTrade,
  submitAyutthayaRollDice,
  submitAyutthayaSetupCanal,
  submitAyutthayaSetupVillage,
  submitAyutthayaUpgradeCitadel,
} from '../../firebase/table/ayutthayaService';
import {
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import { useAyutthayaGameMaster } from './useAyutthayaGameMaster';
import { AyutthayaLobby } from './AyutthayaLobby';
import { AyutthayaActivePlayView } from './AyutthayaActivePlayView';
import { AyutthayaIpadBoardView } from './AyutthayaIpadBoardView';
import { AyutthayaRuleGuideModal } from './AyutthayaTradeAndDecreeModals';

export interface AyutthayaScreenProps {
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

const AYUTTHAYA_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'เตรียมสำเภา (3–4 คน)',
    color: 'text-amber-950 bg-amber-100 border-amber-300',
  },
  ayu_setup: {
    label: 'ก่อตั้งเรือนแพ & ขุดคลอง',
    color: 'text-amber-950 bg-amber-200 border-amber-400',
  },
  ayu_playing: {
    label: 'ศึกการค้าลุ่มน้ำเจ้าพระยา',
    color: 'text-emerald-950 bg-emerald-200 border-emerald-400',
  },
  ayu_finished: {
    label: 'สถาปนาเจ้าสัวเอกแห่งอโยธยา',
    color: 'text-yellow-950 bg-yellow-200 border-yellow-400',
  },
};

const AYUTTHAYA_HUB_CONFIG: TabletopHubConfig = {
  emoji: '⛵',
  tagText: 'AYUTTHAYA: GOLDEN TRADE · บอร์ดเกมบริหารทรัพยากรยุคกรุงศรีอยุธยา',
  title: 'บุกเบิกอโยธยา (Ayutthaya: Golden Trade)',
  description:
    'กลยุทธ์ผลัดเทิร์นบนแผนที่หกเหลี่ยมลุ่มน้ำเจ้าพระยา 19 ช่อง! เก็บเกี่ยว ข้าว ไม้สัก ผ้าไหม อิฐมอญ และเครื่องเทศ ขุดคลอง สร้างเรือนแพ อัปเกรดเมืองท่า ค้าขายกับท่าเรือสำเภา 9 แห่ง และใช้การ์ดสารตรา 25 ใบเพื่อพิชิต 10 คะแนนบารมี!',
  createButtonLabel: 'เปิดสำเภาการค้าอโยธยาใหม่',
  activeRoomsTitle: 'สำเภาการค้าอโยธยาที่เปิดอยู่ขณะนี้',
  emptyRoomsTitle: 'ยังไม่มีสำเภาการค้าอโยธยาที่เปิดอยู่',
  emptyRoomsSubtitle:
    'กดปุ่มเปิดสำเภาด้านบน เติมบอทเจ้าสัว AI ให้ครบ 4 คน หรือชวนเพื่อนร่วมวงได้เลย!',
  guideButtonLabel: 'คู่มือเจ้าสัวอโยธยา',
  phaseLabels: AYUTTHAYA_PHASE_LABELS,
};

export const AyutthayaScreen: React.FC<AyutthayaScreenProps> = ({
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
  const [isIpadBoardView, setIsIpadBoardView] = useState<boolean>(initialBoardMode);

  const audio = useAyutthayaGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  return (
    <TabletopGameShell
      themeVariant="catan-frontier"
      gameSlug="catan-frontier"
      gameDisplayTitle="บุกเบิกอโยธยา (Ayutthaya: Golden Trade)"
      headerTitlePrefix="⛵ บุกเบิกอโยธยา"
      defaultShareRoomName="สำเภาการค้าอโยธยา"
      audioUnlockBannerText="แตะแถบนี้เพื่อเปิดเสียงพากย์เจ้ากรมท่าอโยธยาภาษาไทย"
      roomClosedToastText="สำเภาการค้าอโยธยาถูกปิดลงแล้ว"
      roomCreatedToastPrefix="เปิดสำเภาการค้าอโยธยา"
      wrongGameErrorText={(code) => `โต๊ะ #${code} ไม่ใช่ห้องบุกเบิกอโยธยา`}
      maxPlayersOnCreate={4}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={initialRoomCode}
      initialBoardMode={initialBoardMode}
      hubConfig={AYUTTHAYA_HUB_CONFIG}
      activeRoom={activeRoom}
      setActiveRoom={setActiveRoom}
      players={players}
      setPlayers={setPlayers}
      isIpadBoardView={isIpadBoardView}
      setIsIpadBoardView={setIsIpadBoardView}
      audio={audio}
      onRegisterIpadBoard={registerAyutthayaIpadBoard}
      onBackToCatalog={onBackToCatalog}
      onOpenFriendModal={onOpenFriendModal}
      onActiveRoomChange={onActiveRoomChange}
      onIpadBoardModeChange={onIpadBoardModeChange}
      renderGuideModal={({ isOpen, onClose }) => (
        <AyutthayaRuleGuideModal isOpen={isOpen} onClose={onClose} />
      )}
      renderIpadBoardView={({
        room,
        players: seatedPlayers,
        isHost,
        runAction,
        exitIpadMode,
        openGuideModal,
      }) => (
        <AyutthayaIpadBoardView
          room={room}
          players={seatedPlayers}
          isVoiceEnabled={audio.isVoiceEnabled}
          setIsVoiceEnabled={audio.setIsVoiceEnabled}
          onReplayGm={audio.replayCurrentAnnouncement}
          onOpenRuleGuide={openGuideModal}
          onExitIpadMode={exitIpadMode}
          onResetToLobby={
            isHost
              ? () =>
                  void runAction(
                    () => resetAyutthayaToLobby(room.id),
                    'ไม่สามารถกลับล็อบบี้ได้'
                  )
              : undefined
          }
        />
      )}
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
        const gameState = getAyutthayaStateFromRoom(room);

        const handleStartGame = async () => {
          await runStartGameWithTransition(async () => {
            await startAyutthayaMatch(room.id, seatedPlayers);
          });
        };

        return (
          <>
            {room.status === 'lobby' ? (
              <AyutthayaLobby
                room={room}
                players={seatedPlayers}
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
                onToggleSfxEnabled={() =>
                  audio.setIsSfxEnabled(!audio.isSfxEnabled)
                }
                onShuffleMap={() =>
                  void runAction(
                    () => shuffleAyutthayaLobbyMap(room.id),
                    'ไม่สามารถสุ่มแผนที่ได้'
                  )
                }
                onChangeTargetPrestige={(points) =>
                  void runAction(
                    () => shuffleAyutthayaLobbyMap(room.id, points),
                    'ไม่สามารถเปลี่ยนเป้าหมายคะแนนบารมีได้'
                  )
                }
                onAddBot={() => void addPracticeTablemate(room.id)}
                onAutoFillBots={() =>
                  void runAction(
                    () => autoFillAyutthayaBots(room.id, 4),
                    'ไม่สามารถเติมบอทเจ้าสัวได้'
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
                  showToast(`เชิญ "${friend.accountName}" ร่วมสำเภาแล้ว!`);
                }}
              />
            ) : (
              <AyutthayaActivePlayView
                room={room}
                players={seatedPlayers}
                gameState={gameState}
                currentUid={currentUser.uid}
                isHost={isHost}
                onPlaceSetupVillage={(vId) =>
                  void submitAyutthayaSetupVillage(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    vId
                  )
                }
                onPlaceSetupCanal={(eId) =>
                  void submitAyutthayaSetupCanal(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    eId
                  )
                }
                onRollDice={() =>
                  void submitAyutthayaRollDice(
                    room.id,
                    seatedPlayers,
                    currentUser.uid
                  )
                }
                onSubmitMonsoonDiscard={(discardMap) =>
                  void submitAyutthayaMonsoonDiscard(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    discardMap
                  )
                }
                onMoveMonsoon={(hexId, victimPlayerId) =>
                  void submitAyutthayaMonsoonMove(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    hexId,
                    victimPlayerId
                  )
                }
                onBuildCanal={(eId) =>
                  void submitAyutthayaBuildCanal(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    eId
                  )
                }
                onBuildVillage={(vId) =>
                  void submitAyutthayaBuildVillage(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    vId
                  )
                }
                onUpgradeCitadel={(vId) =>
                  void submitAyutthayaUpgradeCitadel(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    vId
                  )
                }
                onBuyDecree={() =>
                  void submitAyutthayaBuyDecree(
                    room.id,
                    seatedPlayers,
                    currentUser.uid
                  )
                }
                onPlayDecree={(cardId, payload) =>
                  void submitAyutthayaPlayDecree(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    cardId,
                    payload
                  )
                }
                onExecutePortTrade={(giveRes, wantRes) =>
                  void submitAyutthayaPortTrade(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    giveRes,
                    wantRes
                  )
                }
                onProposePlayerTrade={(giveRes, giveAmt, wantRes, wantAmt) =>
                  void submitAyutthayaProposeTrade(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    giveRes,
                    giveAmt,
                    wantRes,
                    wantAmt
                  )
                }
                onRespondPlayerTrade={(decision) =>
                  void submitAyutthayaRespondTrade(
                    room.id,
                    seatedPlayers,
                    currentUser.uid,
                    decision
                  )
                }
                onEndTurn={() =>
                  void submitAyutthayaEndTurn(
                    room.id,
                    seatedPlayers,
                    currentUser.uid
                  )
                }
                onResetToLobby={() => void resetAyutthayaToLobby(room.id)}
                onOpenRuleGuide={openGuideModal}
              />
            )}
          </>
        );
      }}
    />
  );
};
