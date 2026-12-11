import React from 'react';
import { Bot, Clock, ShieldAlert, Zap } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import {
  getOutbreakModeConfig,
  OutbreakGameMode,
  OutbreakGameState,
} from '../../data/outbreakData';
import { TabletopLobbyTemplate } from '../common/TabletopLobbyTemplate';

interface OutbreakLobbyProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  gameState: OutbreakGameState;
  currentUser: UserProfile;
  friends: UserProfile[];
  isLoading: boolean;
  isIpadBoardView?: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  isVoiceEnabled: boolean;
  isSfxEnabled: boolean;
  onToggleVoiceEnabled: () => void;
  onToggleSfxEnabled: () => void;
  onSelectMode: (mode: OutbreakGameMode) => void;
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

export const OutbreakLobby: React.FC<OutbreakLobbyProps> = ({
  room,
  players,
  gameState,
  currentUser,
  friends,
  isLoading,
  isIpadBoardView = false,
  activeSpeakerMode,
  isVoiceEnabled,
  isSfxEnabled,
  onToggleVoiceEnabled,
  onToggleSfxEnabled,
  onSelectMode,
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
  const activeMode: OutbreakGameMode = gameState.mode || 'quick';
  const cfg = getOutbreakModeConfig(activeMode, Math.max(4, players.length));

  return (
    <TabletopLobbyTemplate
      themeVariant="outbreak-district"
      gameSlug="outbreak-district"
      room={room}
      players={players}
      currentUser={currentUser}
      friends={friends}
      isLoading={isLoading}
      minPlayers={4}
      maxPlayers={8}
      isIpadConnected={Boolean(room.ipadConnected)}
      isIpadBoardView={isIpadBoardView}
      activeSpeakerMode={activeSpeakerMode}
      isVoiceEnabled={isVoiceEnabled}
      isSfxEnabled={isSfxEnabled}
      onToggleVoiceEnabled={onToggleVoiceEnabled}
      onToggleSfxEnabled={onToggleSfxEnabled}
      kickerText="OUTBREAK DISTRICT · เขตกักกันซอมบี้"
      extraKickerMeta={`แผนที่ ${cfg.gridRows}×${cfg.gridCols} · ที่นั่งหนี ${cfg.escapeSeats}`}
      defaultRoomTitle={`เขตกักกัน OUTBREAK ของ ${room.hostName}`}
      subtitleText="รองรับ 4–8 คน · ร่วมมือเอาตัวรอดช่วงแรก ก่อนปลดล็อกโหมดหักหลังแย่งที่นั่งหลบหนี!"
      guideButtonLabel="คู่มือกติกา & สูตรคราฟต์"
      testVoiceButtonLabel="ทดสอบเสียงพากย์ GM ไทย & ไซเรนเตือนภัย"
      rulesDrawerTitle="เลือกโหมดการเล่น & เสียงพากย์ GM"
      rulesDrawerSummary={`${cfg.labelTh} · ${cfg.gridRows}×${cfg.gridCols} ช่อง · ${cfg.maxDays} วัน · ที่นั่งหนี ${cfg.escapeSeats}`}
      rulesDrawerStatusText={activeMode === 'quick' ? 'จบไว' : 'เข้มข้น'}
      rulesDrawerStatusTone="neutral"
      ipadCardTitle="เชื่อมจอกลาง iPad แผนที่เรดาร์ 2D"
      ipadCardSubtitle="วาง iPad กลางโต๊ะเพื่อเปิดหมอกแผนที่ ดูตัวนับซอมบี้ การ์ดเหตุการณ์ และผล Blind Defense แบบสด"
      ipadCardDescription="สแกน QR Code ด้วย iPad เพื่อเปิดกระดานเรดาร์กลางโต๊ะทันที (ไม่ถูกนับเป็นที่นั่งผู้เล่นและซ่อนความลับทุกคน)"
      seatedSectionTitle="ผู้รอดชีวิตในเขตกักกัน"
      friendsInvitePromptText="เพื่อนที่พร้อมชวนเข้าเขตกักกัน:"
      startButtonReadyLabel={`เริ่มเอาตัวรอด (${players.length} คน)`}
      waitingForHostText={`รอโฮสต์ (${room.hostName}) กดเริ่มเกม OUTBREAK DISTRICT...`}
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
      renderPlayerBadge={(_p, idx) => (
        <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center justify-center font-mono tabular-nums text-xs font-black shrink-0">
          P{idx + 1}
        </div>
      )}
      resolvePlayerSubtitle={(p) =>
        p.isHost
          ? 'ผู้บัญชาการห้อง (โฮสต์)'
          : p.id.startsWith('bot_')
          ? 'บอท AI พร้อมลุย'
          : 'ผู้รอดชีวิตพร้อมเข้าเขต'
      }
      renderRuleSettings={() => (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-[#162232] border border-slate-700/85 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                เลือกระดับความเข้มข้นและขนาดแผนที่
              </span>
              {!isHost && (
                <span className="text-[11px] text-slate-200">(ปรับโดยโฮสต์)</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'quick' as const,
                    title: 'โหมดจบไว (Quick Mode)',
                    meta: '10–15 นาที · 3×4 ช่อง · 4 วัน',
                    detail: 'Co-op วันที่ 1 → Panic วันที่ 2–4 · เทิร์น 25 วิ / โหวต 30 วิ',
                    icon: Zap,
                  },
                  {
                    id: 'intense' as const,
                    title: 'โหมดเข้มข้น (Intense Mode)',
                    meta: `${players.length >= 7 ? '5×5' : '4×4'} ช่อง · ${players.length >= 8 ? '6' : '5'} วัน`,
                    detail: 'Co-op วันที่ 1–2 → Panic วันที่ 3+ · เทิร์น 40 วิ / โหวต 45 วิ',
                    icon: Clock,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const selected = activeMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!isHost}
                    aria-pressed={selected}
                    onClick={() => onSelectMode(opt.id)}
                    className={`p-3 rounded-xl border text-left cursor-pointer disabled:cursor-default space-y-1 ${
                      selected
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : 'bg-[#0F1722] border-slate-700 text-slate-100 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black flex items-center gap-1.5 text-white">
                        <Icon className="w-3.5 h-3.5 text-emerald-400" />
                        {opt.title}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-amber-300 font-bold">
                      {opt.meta}
                    </div>
                    <div className="text-[11px] text-slate-300 leading-snug">
                      {opt.detail}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 text-[11px] text-slate-200 border-t border-slate-700/80 font-mono tabular-nums">
              <span>ที่นั่งหลบหนี (รถ/ฮ.): {cfg.escapeSeats} ที่นั่ง</span>
              <span>ซอมบี้บุกสี่แยกกลางเมืองตั้งแต่วันที่ 2</span>
            </div>
          </div>

          {isHost && players.length < 4 && (
            <button
              type="button"
              onClick={onAutoFillBots}
              disabled={isLoading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#162232] hover:bg-[#1C2C40] border border-emerald-400/50 text-emerald-200 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              เติมบอท AI อัตโนมัติให้ครบ 4 คนเพื่อเริ่มทันที
            </button>
          )}
        </div>
      )}
    />
  );
};
