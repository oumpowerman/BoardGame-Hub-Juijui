import React from 'react';
import { Coins, Sparkles, Zap } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import { SABOTEUR_ROLES } from '../../data/saboteurCards';
import {
  SAB_SPECIAL_ROLE_OPTIONS,
  SabRoleToggleConfig,
  computeSaboteurRolePoolBreakdown,
  resolveSabRoleConfig,
} from '../../utils/saboteurRoleConfig';
import { TabletopLobbyTemplate } from '../common/TabletopLobbyTemplate';

interface SaboteurLobbyProps {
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
  onUpdateTotalRounds: (rounds: 1 | 3) => void;
  onUpdateSpecialRoles: (patch: Partial<SabRoleToggleConfig>) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onOpenRoleGuide: () => void;
  onOpenIpadModeHere: () => void;
  onExitIpadModeHere?: () => void;
  onTestGmVoice: () => void;
  onToggleSpeakerMode: () => void;
  onInviteFriend: (friendUid: string) => void;
  onAddFriendSeat: (friend: UserProfile) => void;
}

export const SaboteurLobby: React.FC<SaboteurLobbyProps> = ({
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
  onUpdateTotalRounds,
  onUpdateSpecialRoles,
  onAddBot,
  onRemovePlayer,
  onStartGame,
  onOpenShareModal,
  onOpenRoleGuide,
  onOpenIpadModeHere,
  onExitIpadModeHere,
  onTestGmVoice,
  onToggleSpeakerMode,
  onInviteFriend,
  onAddFriendSeat,
}) => {
  const isHost = room.hostId === currentUser.uid;
  const totalRounds: 1 | 3 = room.sabTotalRounds === 1 ? 1 : 3;
  const roleConfig = resolveSabRoleConfig(room);
  const previewPlayerCount = Math.max(3, Math.min(10, players.length));
  const poolBreakdown = computeSaboteurRolePoolBreakdown(
    previewPlayerCount,
    roleConfig
  );
  const enabledSpecialCount = [
    roleConfig.enableBoss,
    roleConfig.enableProfiteer,
    roleConfig.enableGeologist,
  ].filter(Boolean).length;

  return (
    <TabletopLobbyTemplate
      themeVariant="saboteur"
      gameSlug="saboteur"
      room={room}
      players={players}
      currentUser={currentUser}
      friends={friends}
      isLoading={isLoading}
      minPlayers={3}
      maxPlayers={10}
      isIpadConnected={Boolean(room.sabIpadConnected)}
      isIpadBoardView={isIpadBoardView}
      activeSpeakerMode={activeSpeakerMode}
      isVoiceEnabled={isVoiceEnabled}
      isSfxEnabled={isSfxEnabled}
      onToggleVoiceEnabled={onToggleVoiceEnabled}
      onToggleSfxEnabled={onToggleSfxEnabled}
      kickerText="SABOTEUR 2 · 3–10 คน"
      defaultRoomTitle={`โต๊ะซาโบทัว 2 ของ ${room.hostName}`}
      subtitleText="ภาคเสริมเต็มรูปแบบ: ทีมน้ำเงิน vs ทีมเขียว, Boss, Profiteer, Geologist, ประตูทีม, สะพาน, บันได และคริสตัล"
      guideButtonLabel="กติกา & บทบาท"
      testVoiceButtonLabel="ทดสอบเสียงพากย์ GM & เอฟเฟกต์เหมือง"
      rulesDrawerTitle="จำนวนรอบ, บทบาทพิเศษ & เสียง GM"
      rulesDrawerSummary={`${
        totalRounds === 1 ? '1 รอบไว' : '3 รอบสะสมทอง'
      } · เปิดบทพิเศษ ${enabledSpecialCount}/3 บท`}
      rulesDrawerStatusText={`${totalRounds} รอบ`}
      rulesDrawerStatusTone="neutral"
      ipadCardTitle="เชื่อมจอกลาง iPad เป็นกระดานเหมืองใหญ่"
      ipadCardSubtitle="สแกน QR ด้วย iPad เพื่อโชว์แผนที่กลางโต๊ะ (มือถือทุกคนไว้ถือไพ่และกดวาง)"
      ipadCardDescription="เปิดกล้องบน iPad สแกน QR นี้เพื่อเข้าสู่โหมดกระดานเหมืองกลางโต๊ะทันที โดย iPad จะไม่ถูกนับเป็นที่นั่งผู้เล่นและไม่แอบโชว์บทบาทลับของใคร"
      seatedSectionTitle="ผู้เล่นที่โต๊ะ"
      friendsInvitePromptText="เพื่อนที่พร้อมชวนเข้าโต๊ะ:"
      startButtonReadyLabel={`เริ่มขุดเหมือง (${players.length} คน)`}
      waitingForHostText={`รอโฮสต์ (${room.hostName}) กดเริ่มเกมซาโบทัว 2...`}
      onAddBot={onAddBot}
      onRemovePlayer={onRemovePlayer}
      onStartGame={onStartGame}
      onOpenShareModal={onOpenShareModal}
      onOpenGuide={onOpenRoleGuide}
      onOpenIpadModeHere={onOpenIpadModeHere}
      onExitIpadModeHere={onExitIpadModeHere}
      onTestGmVoice={onTestGmVoice}
      onToggleSpeakerMode={onToggleSpeakerMode}
      onInviteFriend={onInviteFriend}
      onAddFriendSeat={onAddFriendSeat}
      renderRuleSettings={() => (
        <div className="space-y-3">
          {/* Round Mode Selector (1 Round Quick vs 3 Rounds Official Gold) */}
          <div className="p-3.5 rounded-2xl bg-stone-900/90 border border-stone-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                <Coins className="w-4 h-4" />
                โหมดจำนวนรอบ & สะสมก้อนทอง
              </span>
              {!isHost && (
                <span className="text-[11px] text-stone-400">
                  (ปรับได้โดยโฮสต์)
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!isHost}
                onClick={() => onUpdateTotalRounds(1)}
                className={`min-h-[52px] p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:cursor-default ${
                  totalRounds === 1
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-600'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-black">
                  <Zap className="w-4 h-4 text-amber-400" />1 รอบไว (Quick Match)
                </div>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  จบในรอบเดียว ~10 นาที ตัดสินผู้ชนะทันที
                </p>
              </button>

              <button
                type="button"
                disabled={!isHost}
                onClick={() => onUpdateTotalRounds(3)}
                className={`min-h-[52px] p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:cursor-default ${
                  totalRounds === 3
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-600'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-black">
                  <Coins className="w-4 h-4 text-amber-400" />3 รอบสะสมทอง
                  (กติกาจริง)
                </div>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  เปลี่ยนบทลับทุกขุมทอง นับก้อนทองรวม 3 รอบ
                </p>
              </button>
            </div>
          </div>

          {/* Special Role Toggles (Boss, Profiteer, Geologist) & Live Pool Preview */}
          <div className="p-3.5 rounded-2xl bg-stone-900/90 border border-stone-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                เลือกเปิด/ปิดบทบาทพิเศษ (Boss · Profiteer · Geologist)
              </span>
              <span className="text-[11px] text-stone-400">
                {isHost
                  ? 'ทีมน้ำเงิน · ทีมเขียว · ซาโบทัว เปิดอัตโนมัติเสมอ'
                  : 'ปรับได้โดยโฮสต์'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SAB_SPECIAL_ROLE_OPTIONS.map((opt) => {
                const meta = SABOTEUR_ROLES[opt.roleId];
                const enabled = roleConfig[opt.configKey];
                return (
                  <button
                    key={opt.roleId}
                    type="button"
                    disabled={!isHost}
                    aria-pressed={enabled}
                    onClick={() =>
                      onUpdateSpecialRoles({ [opt.configKey]: !enabled })
                    }
                    className={`min-h-[60px] p-2.5 rounded-xl border text-left transition-colors cursor-pointer disabled:cursor-default flex flex-col justify-between gap-1 ${
                      enabled
                        ? 'bg-amber-500/15 border-amber-400/80 text-white'
                        : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black truncate">
                        {meta.emoji} {meta.nameTh}
                      </span>
                      <span
                        className={`text-[11px] font-black shrink-0 ${
                          enabled ? 'text-emerald-300' : 'text-stone-500'
                        }`}
                      >
                        {enabled ? 'เปิด' : 'ปิด'}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-400 leading-snug line-clamp-2">
                      {opt.shortRuleTh}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Unboxed Live Role Pool Summary */}
            <div className="pt-2.5 border-t border-stone-800/80 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-200 tabular-nums">
                <span className="font-bold text-stone-400">
                  กองบทบาท ({previewPlayerCount} คน):
                </span>
                {poolBreakdown.activeRoles.map((roleId, idx) => {
                  const meta = SABOTEUR_ROLES[roleId];
                  return (
                    <React.Fragment key={roleId}>
                      {idx > 0 && (
                        <span className="text-stone-600" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <span className="font-bold whitespace-nowrap">
                        {meta.emoji}{' '}
                        {meta.teamLabel === 'ทีมน้ำเงิน' ||
                        meta.teamLabel === 'ทีมเขียว'
                          ? meta.teamLabel
                          : meta.nameTh.split(' (')[0]}{' '}
                        ×{poolBreakdown.counts[roleId]}
                      </span>
                    </React.Fragment>
                  );
                })}
                <span className="text-stone-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-stone-400 font-semibold whitespace-nowrap">
                  สำรองสลับหมวก {poolBreakdown.spareCount} ใบ
                </span>
              </div>

              {!roleConfig.enableGeologist && (
                <p className="text-[11px] text-cyan-300/90">
                  ปิดนักธรณีวิทยาอยู่: ระบบจะเปลี่ยนไพ่คริสตัล 6
                  ใบเป็นอุโมงค์มาตรฐานให้อัตโนมัติ
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    />
  );
};
