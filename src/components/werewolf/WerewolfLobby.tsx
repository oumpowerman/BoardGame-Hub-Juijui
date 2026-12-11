import React from 'react';
import { Bot, Clock, Minus, Plus, RotateCcw, Sparkles } from 'lucide-react';
import {
  FirestorePlayer,
  FirestoreRoom,
  getWerewolfStateFromRoom,
} from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import {
  WEREWOLF_DISCUSSION_OPTIONS,
  WEREWOLF_ROLE_META,
  WEREWOLF_ROLE_ORDER,
  WerewolfDiscussionMinutes,
  WerewolfRoleId,
  getRecommendedDeckForPlayerCount,
} from '../../data/werewolfData';
import { validateWerewolfDeck } from '../../utils/werewolfEngine';
import { TabletopLobbyTemplate } from '../common/TabletopLobbyTemplate';

interface WerewolfLobbyProps {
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
  onUpdateDeck: (nextDeck: WerewolfRoleId[]) => void;
  onUpdateDiscussionMinutes: (minutes: WerewolfDiscussionMinutes) => void;
  onAddBot: () => void;
  onAutoFillBots: () => void;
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

export const WerewolfLobby: React.FC<WerewolfLobbyProps> = ({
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
  onUpdateDeck,
  onUpdateDiscussionMinutes,
  onAddBot,
  onAutoFillBots,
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
  const effectiveMaxPlayers = Math.max(
    3,
    Math.min(10, Number(room.maxPlayers) || 10)
  );
  const autoFillTarget = Math.min(5, effectiveMaxPlayers);
  const wwState = getWerewolfStateFromRoom(room, Math.max(3, players.length));
  const targetPlayers = Math.max(3, Math.min(effectiveMaxPlayers, players.length));
  const validation = validateWerewolfDeck(wwState.selectedDeck, targetPlayers);

  const roleCounts = wwState.selectedDeck.reduce<Partial<Record<WerewolfRoleId, number>>>(
    (acc, r) => {
      acc[r] = (acc[r] ?? 0) + 1;
      return acc;
    },
    {}
  );

  const handleAdjustRole = (roleId: WerewolfRoleId, delta: 1 | -1) => {
    if (!isHost) return;
    const currentCount = roleCounts[roleId] ?? 0;
    const maxCopies = WEREWOLF_ROLE_META[roleId].maxCopies;
    if (delta === 1 && currentCount >= maxCopies) return;
    if (delta === -1 && currentCount <= 0) return;

    const nextDeck = [...wwState.selectedDeck];
    if (delta === 1) {
      nextDeck.push(roleId);
    } else {
      const idx = nextDeck.lastIndexOf(roleId);
      if (idx >= 0) nextDeck.splice(idx, 1);
    }
    onUpdateDeck(nextDeck);
  };

  const handleApplyRecommendedDeck = () => {
    if (!isHost) return;
    onUpdateDeck(getRecommendedDeckForPlayerCount(targetPlayers));
  };

  return (
    <TabletopLobbyTemplate
      themeVariant="werewolf-night"
      gameSlug="werewolf-night"
      room={room}
      players={players}
      currentUser={currentUser}
      friends={friends}
      isLoading={isLoading}
      minPlayers={3}
      maxPlayers={10}
      isIpadConnected={Boolean(room.ipadConnected)}
      isIpadBoardView={isIpadBoardView}
      activeSpeakerMode={activeSpeakerMode}
      isVoiceEnabled={isVoiceEnabled}
      isSfxEnabled={isSfxEnabled}
      onToggleVoiceEnabled={onToggleVoiceEnabled}
      onToggleSfxEnabled={onToggleSfxEnabled}
      kickerText="ONE NIGHT WEREWOLF · คืนหมาป่า"
      extraKickerMeta={`การ์ด ${wwState.selectedDeck.length}/${targetPlayers + 3} ใบ`}
      defaultRoomTitle={`หมู่บ้านคืนหมาป่าของ ${room.hostName}`}
      subtitleText="3–10 คน · แจกและสลับการ์ดดิจิทัลบนมือถือ พร้อมเสียงพากย์ GM ไทยและจอกลาง iPad"
      guideButtonLabel="กติกา & ลำดับตื่น"
      testVoiceButtonLabel="ทดสอบเสียงพากย์ GM คืนหมาป่า"
      rulesDrawerTitle="เวลาตอนเช้า, จัดสำรับ & เสียงพากย์ GM"
      rulesDrawerSummary={`ถกเถียง ${wwState.discussionMinutes} นาที · การ์ด ${wwState.selectedDeck.length}/${targetPlayers + 3} ใบ`}
      rulesDrawerStatusText={
        validation.valid
          ? `${wwState.discussionMinutes} นาที · พร้อม`
          : 'สำรับยังไม่ครบ'
      }
      rulesDrawerStatusTone={validation.valid ? 'neutral' : 'active'}
      ipadCardTitle="เชื่อมจอกลาง iPad หมู่บ้านคืนหมาป่า"
      ipadCardSubtitle="วาง iPad กลางโต๊ะเพื่อโชว์เฟสกลางคืน กองกลาง 3 ใบ และเวลานับถอยหลังตอนเช้า"
      ipadCardDescription="สแกน QR ด้วย iPad เพื่อเปิดโหมดจอกลางอัตโนมัติ (ไม่นับเป็นที่นั่งและไม่หลุดข้อมูลบทบาทลับ)"
      seatedSectionTitle="ชาวบ้านในวง"
      friendsInvitePromptText="ชวนเพื่อนเข้าหมู่บ้าน:"
      startButtonReadyLabel={
        validation.valid
          ? `เริ่มคืนหมาป่า (${players.length} คน)`
          : `จัดเด็คให้ครบ ${players.length + 3} ใบ`
      }
      waitingForHostText={`รอโฮสต์ (${room.hostName}) กดเริ่มคืนหมาป่า...`}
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
      renderPlayerBadge={(p) => (
        <div
          className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 flex items-center justify-center text-sm font-black shrink-0"
        >
          {p.id.startsWith('bot_') ? '🤖' : '🌕'}
        </div>
      )}
      resolvePlayerSubtitle={(p) =>
        p.isHost
          ? 'โฮสต์หมู่บ้าน'
          : p.id.startsWith('bot_')
          ? 'บอท AI (เล่นกลางคืนอัตโนมัติ)'
          : 'พร้อมหลับตา'
      }
      renderRuleSettings={() => (
        <div className="space-y-3">
          {/* Quick Solo/Small-Group Bot Fill Banner */}
          {isHost && players.length < autoFillTarget && (
            <div className="p-3 rounded-2xl bg-indigo-950/70 border border-indigo-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0 sm:flex-1">
                <p className="text-xs font-black text-indigo-200">
                  ต้องการทดสอบคนเดียวหรือคนยังไม่ครบ?
                </p>
                <p className="text-[11px] text-slate-400">
                  เติมบอท AI ให้ครบ {autoFillTarget} คนพร้อมจัดชุดการ์ด{' '}
                  {autoFillTarget + 3} ใบให้อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                disabled={isLoading}
                onClick={onAutoFillBots}
                className="w-full sm:w-auto min-h-[42px] px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 whitespace-nowrap sm:shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span>เติมบอทครบ {autoFillTarget} คน</span>
              </button>
            </div>
          )}

          {/* Discussion Timer Setting */}
          <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-indigo-300 flex items-center gap-1.5">
                <Clock className="w-4 h-4 shrink-0" />
                <span>เวลาถกเถียงตอนเช้า</span>
              </span>
              {!isHost && (
                <span className="text-[11px] text-slate-400">(โฮสต์ตั้งค่า)</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {WEREWOLF_DISCUSSION_OPTIONS.map((opt) => {
                const selected = wwState.discussionMinutes === opt.minutes;
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    disabled={!isHost}
                    aria-pressed={selected}
                    onClick={() => onUpdateDiscussionMinutes(opt.minutes)}
                    className={`min-h-[52px] p-2.5 rounded-xl border text-left cursor-pointer disabled:cursor-default ${
                      selected
                        ? 'bg-indigo-500/20 border-indigo-400 text-white'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-black tabular-nums">
                      {opt.labelTh}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {opt.descTh}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Standard 10-Role Deck Builder (Exact N + 3 Cards) */}
          <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-black text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span>จัดสำรับบทบาท (ผู้เล่น + กองกลาง 3 ใบ)</span>
                </div>
                <p
                  className={`text-[11px] font-semibold mt-0.5 tabular-nums ${
                    validation.valid ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {validation.valid
                    ? `พร้อมเล่น · เลือกครบ ${validation.actualCount}/${validation.expectedCount} ใบแล้ว`
                    : `${validation.errorTh} (ปัจจุบัน ${validation.actualCount}/${validation.expectedCount} ใบ)`}
                </p>
              </div>
              {isHost && (
                <button
                  type="button"
                  onClick={handleApplyRecommendedDeck}
                  className="min-h-[36px] px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-indigo-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>จัดชุดแนะนำ ({targetPlayers + 3} ใบ)</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WEREWOLF_ROLE_ORDER.map((roleId) => {
                const meta = WEREWOLF_ROLE_META[roleId];
                const count = roleCounts[roleId] ?? 0;
                const active = count > 0;
                return (
                  <div
                    key={roleId}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                      active
                        ? 'bg-indigo-950/50 border-indigo-500/50'
                        : 'bg-slate-950/60 border-slate-800/90 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0" aria-hidden="true">
                        {meta.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          {meta.nameTh}
                          {meta.nightOrder !== null && (
                            <span className="ml-1.5 text-[10px] font-mono text-indigo-300 tabular-nums">
                              #{meta.nightOrder}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {meta.teamLabelTh} · สูงสุด {meta.maxCopies} ใบ
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={!isHost || count <= 0}
                        aria-label={`ลดจำนวน ${meta.nameTh}`}
                        onClick={() => handleAdjustRole(roleId, -1)}
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-default"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-black font-mono tabular-nums text-white">
                        {count}
                      </span>
                      <button
                        type="button"
                        disabled={!isHost || count >= meta.maxCopies}
                        aria-label={`เพิ่มจำนวน ${meta.nameTh}`}
                        onClick={() => handleAdjustRole(roleId, 1)}
                        className="w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-default"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    />
  );
};
