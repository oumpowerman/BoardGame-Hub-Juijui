import React from 'react';
import { Clock } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import {
  DEAD_LAST_COLLUSION_OPTIONS,
  DEAD_LAST_COLORS,
  DeadLastCollusionDuration,
  getDeadLastTargetScore,
} from '../../data/deadLastData';
import { TabletopLobbyTemplate } from '../common/TabletopLobbyTemplate';

interface DeadLastLobbyProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUser: UserProfile;
  friends: UserProfile[];
  isLoading: boolean;
  isIpadBoardView?: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  isVoiceEnabled: boolean;
  isSfxEnabled: boolean;
  onToggleVoiceEnabled: () => void;
  onToggleSfxEnabled: () => void;
  onUpdateCollusionDuration: (seconds: DeadLastCollusionDuration) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onOpenRuleGuide: () => void;
  onOpenIpadModeHere: () => void;
  onExitIpadModeHere?: () => void;
  onTestGmVoice: () => void;
  onToggleSpeakerMode: () => void;
  onInviteFriend: (friendUid: string) => void;
  onAddFriendSeat: (friend: UserProfile) => void;
}

export const DeadLastLobby: React.FC<DeadLastLobbyProps> = ({
  room,
  players,
  currentUser,
  friends,
  isLoading,
  isIpadBoardView = false,
  activeSpeakerMode,
  isVoiceEnabled,
  isSfxEnabled,
  onToggleVoiceEnabled,
  onToggleSfxEnabled,
  onUpdateCollusionDuration,
  onAddBot,
  onRemovePlayer,
  onStartGame,
  onOpenShareModal,
  onOpenRuleGuide,
  onOpenIpadModeHere,
  onExitIpadModeHere,
  onTestGmVoice,
  onToggleSpeakerMode,
  onInviteFriend,
  onAddFriendSeat,
}) => {
  const isHost = room.hostId === currentUser.uid;
  const duration: DeadLastCollusionDuration =
    room.dlCollusionDurationSeconds === 0 ||
    room.dlCollusionDurationSeconds === 60 ||
    room.dlCollusionDurationSeconds === 90 ||
    room.dlCollusionDurationSeconds === 120
      ? room.dlCollusionDurationSeconds
      : 90;

  const targetScore = getDeadLastTargetScore(Math.max(4, players.length));

  return (
    <TabletopLobbyTemplate
      themeVariant="dead-last"
      gameSlug="dead-last"
      room={room}
      players={players}
      currentUser={currentUser}
      friends={friends}
      isLoading={isLoading}
      minPlayers={4}
      maxPlayers={12}
      isIpadConnected={Boolean(room.dlIpadConnected)}
      isIpadBoardView={isIpadBoardView}
      activeSpeakerMode={activeSpeakerMode}
      isVoiceEnabled={isVoiceEnabled}
      isSfxEnabled={isSfxEnabled}
      onToggleVoiceEnabled={onToggleVoiceEnabled}
      onToggleSfxEnabled={onToggleSfxEnabled}
      kickerText="DEAD LAST · แผนปล้นหักหลัง"
      extraKickerMeta={`เป้าหมาย ${targetScore} แต้ม`}
      defaultRoomTitle={`โต๊ะแผนปล้น Dead Last ของ ${room.hostName}`}
      subtitleText="รองรับ 4–12 คน (กติกาจริงแนะนำ 6–12 คน) · สมคบคิด ส่งสายตา ซุ่มโจมตี และวัดใจแบ่งทองคำ"
      guideButtonLabel="กติกา & Showdown"
      testVoiceButtonLabel="ทดสอบเสียงพากย์ GM ไทย & เอฟเฟกต์ปล้น"
      rulesDrawerTitle="ตั้งเวลาสมคบคิด & เสียงพากย์ GM"
      rulesDrawerSummary={`เวลาคุย ${
        duration === 0 ? 'ไม่จับเวลา' : `${duration} วินาที`
      } · เป้าหมาย ${targetScore} แต้ม`}
      rulesDrawerStatusText={duration === 0 ? 'ไม่จับเวลา' : `${duration} วิ`}
      rulesDrawerStatusTone="neutral"
      ipadCardTitle="เชื่อมจอกลาง iPad โชว์เวลาและเปิดโหวต"
      ipadCardSubtitle="วาง iPad กลางโต๊ะเพื่อโชว์เวลานับถอยหลัง กองทองคำ และพลิกการ์ดโหวตพร้อมกัน"
      ipadCardDescription="สแกน QR นี้ด้วย iPad เพื่อเข้าโหมดจอกลางอัตโนมัติ (ไม่ถูกนับเป็นที่นั่งผู้เล่นและไม่หลุดโชว์ไพ่ลับก่อนเวลา)"
      seatedSectionTitle="สมาชิกแก๊งปล้น"
      friendsInvitePromptText="เพื่อนที่พร้อมชวนเข้าแก๊ง:"
      startButtonReadyLabel={`เริ่มปล้น (${players.length} คน)`}
      waitingForHostText={`รอโฮสต์ (${room.hostName}) กดเริ่มเกม Dead Last...`}
      onAddBot={onAddBot}
      onRemovePlayer={onRemovePlayer}
      onStartGame={onStartGame}
      onOpenShareModal={onOpenShareModal}
      onOpenGuide={onOpenRuleGuide}
      onOpenIpadModeHere={onOpenIpadModeHere}
      onExitIpadModeHere={onExitIpadModeHere}
      onTestGmVoice={onTestGmVoice}
      onToggleSpeakerMode={onToggleSpeakerMode}
      onInviteFriend={onInviteFriend}
      onAddFriendSeat={onAddFriendSeat}
      renderPlayerBadge={(_p, idx) => {
        const colorDef = DEAD_LAST_COLORS[idx % DEAD_LAST_COLORS.length];
        return (
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black shrink-0 border border-white/20 ${colorDef.bgClass} ${colorDef.badgeTextClass}`}
            title={`สีประจำตัว: ${colorDef.nameTh}`}
          >
            {colorDef.symbol}
          </div>
        );
      }}
      resolvePlayerSubtitle={(p, idx) => {
        const colorDef = DEAD_LAST_COLORS[idx % DEAD_LAST_COLORS.length];
        const roleLabel = p.isHost
          ? 'โฮสต์'
          : p.id.startsWith('bot_')
          ? 'บอท AI'
          : 'พร้อมปล้น';
        return `${colorDef.nameTh} · ${roleLabel}`;
      }}
      renderRuleSettings={() => (
        <div className="p-3.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              เวลาคุยสมคบคิดและส่งสายตาก่อนเปิดโหวต
            </span>
            {!isHost && (
              <span className="text-[11px] text-zinc-400">
                (ปรับได้โดยโฮสต์)
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DEAD_LAST_COLLUSION_OPTIONS.map((opt) => {
              const selected = duration === opt.seconds;
              return (
                <button
                  key={opt.seconds}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={selected}
                  onClick={() => onUpdateCollusionDuration(opt.seconds)}
                  className={`min-h-[56px] p-2.5 rounded-xl border text-left cursor-pointer disabled:cursor-default ${
                    selected
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-600'
                  }`}
                >
                  <div className="text-xs font-black tabular-nums">
                    {opt.labelTh}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                    {opt.descTh}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    />
  );
};
