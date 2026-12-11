import React from 'react';
import { Bot, Compass, Shuffle, Trophy } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/table/types';
import { getAyutthayaStateFromRoom } from '../../firebase/table/ayutthayaService';
import { UserProfile } from '../../firebase/userService';
import {
  AYUTTHAYA_MERCHANT_COLORS,
  AYUTTHAYA_RESOURCE_IDS,
  AYUTTHAYA_RESOURCES,
} from '../../data/ayutthayaData';
import { TabletopLobbyTemplate } from '../common/TabletopLobbyTemplate';
import { AyutthayaHexMapSvg } from './AyutthayaHexMapSvg';

interface AyutthayaLobbyProps {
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
  onShuffleMap: () => void;
  onChangeTargetPrestige: (points: number) => void;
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

export const AyutthayaLobby: React.FC<AyutthayaLobbyProps> = ({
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
  onShuffleMap,
  onChangeTargetPrestige,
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
  const gameState = getAyutthayaStateFromRoom(room);

  return (
    <TabletopLobbyTemplate
      themeVariant="catan-frontier"
      gameSlug="catan-frontier"
      room={room}
      players={players}
      currentUser={currentUser}
      friends={friends}
      isLoading={isLoading}
      minPlayers={3}
      maxPlayers={4}
      isIpadConnected={Boolean(room.ipadConnected)}
      isIpadBoardView={isIpadBoardView}
      activeSpeakerMode={activeSpeakerMode}
      isVoiceEnabled={isVoiceEnabled}
      isSfxEnabled={isSfxEnabled}
      onToggleVoiceEnabled={onToggleVoiceEnabled}
      onToggleSfxEnabled={onToggleSfxEnabled}
      kickerText="AYUTTHAYA: GOLDEN TRADE · ลุ่มน้ำเจ้าพระยา"
      extraKickerMeta={`เป้าหมาย ${gameState.targetPrestige} คะแนนบารมี`}
      defaultRoomTitle={`สำเภาการค้าอโยธยาของ ${room.hostName}`}
      subtitleText="3–4 คน · บริหารทรัพยากร 5 ชนิด ขุดคลอง สร้างเรือนแพ อัปเกรดเมืองท่า และใช้การ์ดสารตรา 25 ใบเพื่อพิชิต 10 คะแนนบารมี!"
      guideButtonLabel="คู่มือกติกาเจ้าสัว"
      testVoiceButtonLabel="ทดสอบเสียงพากย์เจ้ากรมท่า"
      rulesDrawerTitle="เป้าหมายบารมี, แผนที่ & เสียงเจ้ากรมท่า"
      rulesDrawerSummary={`เป้าหมาย ${gameState.targetPrestige} บารมี · แผนที่ #${gameState.mapSeed}`}
      rulesDrawerStatusText={`${gameState.targetPrestige} บารมี`}
      rulesDrawerStatusTone="neutral"
      ipadCardTitle="เชื่อมจอกลาง iPad แผนที่ลุ่มน้ำเจ้าพระยา"
      ipadCardSubtitle="วาง iPad กลางโต๊ะเพื่อแสดงแผนที่เกาะเมือง 19 ช่อง ท่าเรือสำเภา 9 แห่ง และทำเนียบคะแนนบารมี"
      ipadCardDescription="สแกน QR ด้วย iPad เพื่อเปิดโหมดจอกลางอัตโนมัติพร้อมเสียงพากย์เจ้ากรมท่าภาษาไทย"
      seatedSectionTitle="ทำเนียบเจ้าสัวในสำเภา"
      friendsInvitePromptText="เชิญสหายร่วมขบวนสำเภา:"
      startButtonReadyLabel={`เปิดศึกอโยธยา (${players.length} คน)`}
      waitingForHostText={`รอเจ้าภาพสำเภา (${room.hostName}) กดเริ่มบุกเบิกอโยธยา...`}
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
      renderPlayerBadge={(p) => {
        const idx = Math.max(
          0,
          players.findIndex((item) => item.id === p.id)
        );
        const color =
          AYUTTHAYA_MERCHANT_COLORS[idx % AYUTTHAYA_MERCHANT_COLORS.length];
        return (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm font-black ${color.badgeClass}`}
          >
            {p.id.startsWith('bot_') ? '🤖' : '⛵'}
          </div>
        );
      }}
      resolvePlayerSubtitle={(p) => {
        const idx = Math.max(
          0,
          players.findIndex((item) => item.id === p.id)
        );
        const color =
          AYUTTHAYA_MERCHANT_COLORS[idx % AYUTTHAYA_MERCHANT_COLORS.length];
        if (p.isHost) return `${color.titleTh} · เจ้าภาพสำเภาหลวง`;
        if (p.id.startsWith('bot_')) return `${color.titleTh} · บอทเจ้าสัว AI`;
        return `${color.titleTh} · พร้อมออกสำเภา`;
      }}
      renderRuleSettings={() => (
        <div className="space-y-3">
          {/* Quick Solo / Auto-fill 4 Merchant Lords Banner */}
          {isHost && players.length < 4 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-950/50 p-3">
              <div className="min-w-0 sm:flex-1">
                <p className="text-xs font-black text-amber-200">
                  ต้องการเล่นคนเดียวหรือเติมบอทเจ้าสัวให้ครบวง 4 คน?
                </p>
                <p className="text-[11px] text-amber-100/75">
                  บอทเจ้าสัว AI สามารถตั้งเรือนแพ ขุดคลอง ค้าขายผ่านท่าเรือสำเภา และใช้การ์ดสารตราอัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                disabled={isLoading}
                onClick={onAutoFillBots}
                className="w-full sm:w-auto inline-flex min-h-[42px] sm:shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-black whitespace-nowrap text-slate-950 shadow hover:bg-amber-400 disabled:opacity-50"
              >
                <Bot className="h-4 w-4 shrink-0" />
                <span>เติมบอทเจ้าสัวครบ 4 คน</span>
              </button>
            </div>
          )}

          {/* Target Prestige Setting (8 / 10 / 12 Prestige Points) */}
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Trophy className="h-4 w-4 shrink-0" />
                <span>เป้าหมายคะแนนบารมีเพื่อคว้าตำแหน่ง &ldquo;เจ้าสัวเอกแห่งอโยธยา&rdquo;</span>
              </span>
              {!isHost && (
                <span className="text-[11px] text-slate-400">(โฮสต์ตั้งค่า)</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { pts: 8, label: '8 คะแนนบารมี', sub: 'เกมไว (15–20 นาที)' },
                {
                  pts: 10,
                  label: '10 คะแนนบารมี',
                  sub: 'มาตรฐาน GDD อโยธยา',
                },
                { pts: 12, label: '12 คะแนนบารมี', sub: 'มหากาพย์การค้า' },
              ].map((opt) => {
                const selected = gameState.targetPrestige === opt.pts;
                return (
                  <button
                    key={opt.pts}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onChangeTargetPrestige(opt.pts)}
                    className={`min-h-[52px] cursor-pointer rounded-xl border p-2.5 text-left disabled:cursor-default ${
                      selected
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-black tabular-nums">
                      {opt.label}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-400">
                      {opt.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chao Phraya 19-Hex Island Map Preview & Shuffle */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-black text-white">
                  <Compass className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    แผนที่ลุ่มน้ำเจ้าพระยา (19 ช่อง · ท่าเรือสำเภา 9 แห่ง · รหัส #{gameState.mapSeed})
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  ประกอบด้วย ข้าว 4 · ไม้สัก 4 · ผ้าไหม 4 · อิฐมอญ 3 · เครื่องเทศ 3 · พื้นที่น้ำหลาก 1
                </p>
              </div>
              {isHost && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onShuffleMap}
                  className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>สุ่มแผนที่เกาะเมืองใหม่</span>
                </button>
              )}
            </div>

            <AyutthayaHexMapSvg
              gameState={gameState}
              interactionMode="none"
              validVertexIds={[]}
              validEdgeIds={[]}
              compact
            />

            {/* 5 Core Resources Summary */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {AYUTTHAYA_RESOURCE_IDS.map((resId) => {
                const meta = AYUTTHAYA_RESOURCES[resId];
                return (
                  <div
                    key={resId}
                    className={`rounded-xl border px-2.5 py-2 text-xs ${meta.cardBgClass}`}
                  >
                    <div className="font-bold">
                      {meta.emoji} {meta.nameTh}
                    </div>
                    <div className="text-[10px] opacity-80">
                      {meta.sourceLabelTh} ({meta.tileCount} ช่อง)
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
