import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Play,
  QrCode,
  Radio,
  Share2,
  Sparkles,
  Tablet,
  Trash2,
  Users,
  Volume2,
  Zap,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import { SABOTEUR_ROLES } from '../../data/saboteurCards';
import {
  SAB_SPECIAL_ROLE_OPTIONS,
  SabRoleToggleConfig,
  computeSaboteurRolePoolBreakdown,
  resolveSabRoleConfig,
} from '../../utils/saboteurRoleConfig';

interface SaboteurLobbyProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUser: UserProfile;
  friends: UserProfile[];
  isLoading: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  onUpdateTotalRounds: (rounds: 1 | 3) => void;
  onUpdateSpecialRoles: (patch: Partial<SabRoleToggleConfig>) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onOpenRoleGuide: () => void;
  onOpenIpadModeHere: () => void;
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
  activeSpeakerMode,
  onUpdateTotalRounds,
  onUpdateSpecialRoles,
  onAddBot,
  onRemovePlayer,
  onStartGame,
  onOpenShareModal,
  onOpenRoleGuide,
  onOpenIpadModeHere,
  onTestGmVoice,
  onToggleSpeakerMode,
  onInviteFriend,
  onAddFriendSeat,
}) => {
  const [copiedBoardUrl, setCopiedBoardUrl] = useState(false);
  const [showQrPanel, setShowQrPanel] = useState(true);

  const isHost = room.hostId === currentUser.uid;
  const totalRounds: 1 | 3 = room.sabTotalRounds === 1 ? 1 : 3;
  const roleConfig = resolveSabRoleConfig(room);
  const previewPlayerCount = Math.max(3, Math.min(10, players.length));
  const poolBreakdown = computeSaboteurRolePoolBreakdown(
    previewPlayerCount,
    roleConfig
  );
  const isIpadConnected = Boolean(room.sabIpadConnected);
  const canStart = players.length >= 3 && players.length <= 10;

  const ipadBoardUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?game=saboteur&mode=board&room=${room.roomCode}`
      : '';

  const qrImageUrl = ipadBoardUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
        ipadBoardUrl
      )}`
    : '';

  const handleCopyBoardLink = () => {
    if (!ipadBoardUrl || typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(ipadBoardUrl);
    setCopiedBoardUrl(true);
    setTimeout(() => setCopiedBoardUrl(false), 2400);
  };

  const seatedIds = new Set(players.map((p) => p.id));
  const availableFriends = friends.filter((f) => !seatedIds.has(f.uid));

  return (
    <div className="space-y-5 pb-8">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#231914] via-[#1a1411] to-[#120e0c] border border-amber-700/50 p-4 sm:p-6 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px] font-black">
                SABOTEUR 2 · 3–10 คน
              </span>
              <span className="px-2.5 py-0.5 rounded-lg bg-stone-800 text-amber-200 text-xs font-mono font-black tabular-nums">
                #{room.roomCode}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white truncate">
              {room.roomName || `โต๊ะซาโบทัว 2 ของ ${room.hostName}`}
            </h2>
            <p className="text-xs text-stone-400">
              ภาคเสริมเต็มรูปแบบ: ทีมน้ำเงิน vs ทีมเขียว, Boss, Profiteer, Geologist, ประตูทีม, สะพาน, บันได และคริสตัล
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenRoleGuide}
              className="min-h-[42px] px-3 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-amber-400" />
              กติกา & บทบาท
            </button>
            <button
              type="button"
              onClick={onOpenShareModal}
              className="min-h-[42px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              ชวนเพื่อน
            </button>
          </div>
        </div>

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
                <Zap className="w-4 h-4 text-amber-400" />
                1 รอบไว (Quick Match)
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
                <Coins className="w-4 h-4 text-amber-400" />
                3 รอบสะสมทอง (กติกาจริง)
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
                      {meta.emoji} {meta.teamLabel === 'ทีมน้ำเงิน' || meta.teamLabel === 'ทีมเขียว' ? meta.teamLabel : meta.nameTh.split(' (')[0]}{' '}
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
                ปิดนักธรณีวิทยาอยู่: ระบบจะเปลี่ยนไพ่คริสตัล 6 ใบเป็นอุโมงค์มาตรฐานให้อัตโนมัติ
              </p>
            )}
          </div>
        </div>

        {/* GM Voice & Audio Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onTestGmVoice}
            className="min-h-[42px] px-3.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-emerald-400" />
            ทดสอบเสียงพากย์ GM & เอฟเฟกต์เหมือง
          </button>

          {isIpadConnected && (
            <button
              type="button"
              onClick={onToggleSpeakerMode}
              className="min-h-[42px] px-3 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-4 h-4 text-amber-400" />
              ลำโพง GM: {activeSpeakerMode === 'ipad' ? 'จอกลาง iPad' : 'เครื่องโฮสต์'}
            </button>
          )}
        </div>
      </div>

      {/* iPad Central Mine Board Pairing Card */}
      <div className="rounded-3xl bg-[#181310] border border-amber-800/40 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Tablet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                เชื่อมจอกลาง iPad เป็นกระดานเหมืองใหญ่
                {isIpadConnected && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black">
                    <CheckCircle2 className="w-3 h-3" /> เชื่อมแล้ว
                  </span>
                )}
              </h3>
              <p className="text-xs text-stone-400">
                สแกน QR ด้วย iPad เพื่อโชว์แผนที่กลางโต๊ะ (มือถือทุกคนไว้ถือไพ่และกดวาง)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowQrPanel((v) => !v)}
            className="min-h-[38px] px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-amber-400" />
            {showQrPanel ? 'ซ่อน QR' : 'แสดง QR'}
          </button>
        </div>

        {showQrPanel && (
          <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-4 items-center pt-1">
            {qrImageUrl && (
              <div className="bg-white p-2.5 rounded-2xl w-[156px] h-[156px] mx-auto sm:mx-0 flex items-center justify-center">
                <img
                  src={qrImageUrl}
                  alt="QR Code เชื่อมจอกลาง iPad"
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            <div className="space-y-2.5">
              <p className="text-xs text-stone-300 leading-relaxed">
                เปิดกล้องบน iPad สแกน QR นี้เพื่อเข้าสู่โหมดกระดานเหมืองกลางโต๊ะทันที โดย iPad จะไม่ถูกนับเป็นที่นั่งผู้เล่นและไม่แอบโชว์บทบาทลับของใคร
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyBoardLink}
                  className="min-h-[40px] px-3 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedBoardUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      คัดลอกลิงก์แล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      คัดลอกลิงก์ iPad
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onOpenIpadModeHere}
                  className="min-h-[40px] px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Tablet className="w-3.5 h-3.5" />
                  เปิดเครื่องนี้เป็นจอกลาง iPad
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Seated Players List */}
      <div className="rounded-3xl bg-[#181310] border border-stone-800 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400" />
            ผู้เล่นที่โต๊ะ ({players.length}/10 คน)
          </h3>

          {isHost && players.length < 10 && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onAddBot}
              className="min-h-[38px] px-3 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Bot className="w-4 h-4" />
              + เพิ่มบอทฝึกซ้อม
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {players.map((p) => (
            <div
              key={p.id}
              className="p-3 rounded-2xl bg-stone-900 border border-stone-800 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-xs font-black text-amber-300 shrink-0 overflow-hidden">
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    p.name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {p.name}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {p.isHost
                      ? 'โฮสต์ห้อง'
                      : p.id.startsWith('bot_')
                      ? 'บอท AI ฝึกซ้อม'
                      : 'ผู้เล่นพร้อม'}
                  </div>
                </div>
              </div>

              {isHost && !p.isHost && (
                <button
                  type="button"
                  onClick={() => onRemovePlayer(p.id)}
                  className="p-2 min-h-[40px] min-w-[40px] rounded-xl text-stone-400 hover:text-rose-400 hover:bg-rose-950/50 flex items-center justify-center cursor-pointer"
                  aria-label={`ลบ ${p.name} ออกจากโต๊ะ`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Quick Invite Friends Strip */}
        {isHost && availableFriends.length > 0 && players.length < 10 && (
          <div className="pt-2 border-t border-stone-800 space-y-2">
            <div className="text-[11px] font-bold text-stone-400">
              เพื่อนที่พร้อมชวนเข้าโต๊ะ:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableFriends.slice(0, 6).map((f) => (
                <div
                  key={f.uid}
                  className="inline-flex items-center gap-1 bg-stone-900 border border-stone-700 rounded-xl pl-2.5 pr-1 py-1 text-xs"
                >
                  <span className="text-stone-200 font-semibold truncate max-w-[100px]">
                    {f.accountName}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInviteFriend(f.uid)}
                    className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-stone-950 text-[10px] font-black cursor-pointer"
                  >
                    เชิญ
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddFriendSeat(f)}
                    className="px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-[10px] font-bold cursor-pointer"
                  >
                    นั่งเลย
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Start Game CTA */}
      {isHost ? (
        <button
          type="button"
          disabled={!canStart || isLoading}
          onClick={onStartGame}
          className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-stone-950 font-black text-base flex items-center justify-center gap-2 cursor-pointer shadow-xl"
        >
          <Play className="w-5 h-5 fill-current" />
          {canStart
            ? `เริ่มขุดเหมือง Saboteur 2 (${totalRounds} รอบ · ${players.length} คน)`
            : `ต้องมีผู้เล่นอย่างน้อย 3 คน (ตอนนี้ ${players.length}/3)`}
        </button>
      ) : (
        <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800 text-center text-xs font-bold text-stone-300">
          รอโฮสต์ ({room.hostName}) กดเริ่มเกมซาโบทัว 2...
        </div>
      )}
    </div>
  );
};
