import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Play,
  QrCode,
  Radio,
  Share2,
  Tablet,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import {
  DEAD_LAST_COLLUSION_OPTIONS,
  DEAD_LAST_COLORS,
  DeadLastCollusionDuration,
  getDeadLastTargetScore,
} from '../../data/deadLastData';

interface DeadLastLobbyProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUser: UserProfile;
  friends: UserProfile[];
  isLoading: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  onUpdateCollusionDuration: (seconds: DeadLastCollusionDuration) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onOpenRuleGuide: () => void;
  onOpenIpadModeHere: () => void;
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
  activeSpeakerMode,
  onUpdateCollusionDuration,
  onAddBot,
  onRemovePlayer,
  onStartGame,
  onOpenShareModal,
  onOpenRuleGuide,
  onOpenIpadModeHere,
  onTestGmVoice,
  onToggleSpeakerMode,
  onInviteFriend,
  onAddFriendSeat,
}) => {
  const [copiedBoardUrl, setCopiedBoardUrl] = useState(false);
  const [showQrPanel, setShowQrPanel] = useState(true);

  const isHost = room.hostId === currentUser.uid;
  const duration: DeadLastCollusionDuration =
    room.dlCollusionDurationSeconds === 0 ||
    room.dlCollusionDurationSeconds === 60 ||
    room.dlCollusionDurationSeconds === 90 ||
    room.dlCollusionDurationSeconds === 120
      ? room.dlCollusionDurationSeconds
      : 90;

  const isIpadConnected = Boolean(room.dlIpadConnected);
  const canStart = players.length >= 4 && players.length <= 12;
  const targetScore = getDeadLastTargetScore(Math.max(4, players.length));

  const ipadBoardUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?game=dead-last&mode=board&room=${room.roomCode}`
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
    window.setTimeout(() => setCopiedBoardUrl(false), 2400);
  };

  const seatedIds = new Set(players.map((p) => p.id));
  const availableFriends = friends.filter((f) => !seatedIds.has(f.uid));

  return (
    <div className="space-y-4 pb-8">
      {/* Heist Room Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1b171f] via-[#141118] to-[#0c0b0f] border border-amber-500/40 p-4 sm:p-6 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-black">
              <span className="text-amber-400 tracking-wide">
                DEAD LAST · แผนปล้นหักหลัง
              </span>
              <span className="text-zinc-600">·</span>
              <span className="font-mono text-amber-200 tabular-nums">
                #{room.roomCode}
              </span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-400 tabular-nums">
                เป้าหมาย {targetScore} แต้ม
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white truncate">
              {room.roomName || `โต๊ะแผนปล้น Dead Last ของ ${room.hostName}`}
            </h2>
            <p className="text-xs text-zinc-400">
              รองรับ 4–12 คน (กติกาจริงแนะนำ 6–12 คน) · สมคบคิด ส่งสายตา ซุ่มโจมตี และวัดใจแบ่งทองคำ
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenRuleGuide}
              className="min-h-[44px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-amber-400" />
              กติกา & Showdown
            </button>
            <button
              type="button"
              onClick={onOpenShareModal}
              className="min-h-[44px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              ชวนเพื่อน
            </button>
          </div>
        </div>

        {/* Collusion Timer Selector */}
        <div className="p-3.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              เวลาคุยสมคบคิดและส่งสายตาก่อนเปิดโหวต
            </span>
            {!isHost && (
              <span className="text-[11px] text-zinc-400">(ปรับได้โดยโฮสต์)</span>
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

        {/* GM Audio & Speaker Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onTestGmVoice}
            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-emerald-400" />
            ทดสอบเสียงพากย์ GM ไทย & เอฟเฟกต์ปล้น
          </button>

          {isIpadConnected && (
            <button
              type="button"
              onClick={onToggleSpeakerMode}
              className="min-h-[44px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-4 h-4 text-amber-400" />
              ลำโพง GM: {activeSpeakerMode === 'ipad' ? 'จอกลาง iPad' : 'เครื่องโฮสต์'}
            </button>
          )}
        </div>
      </div>

      {/* iPad Central Heist Board QR Pairing */}
      <div className="rounded-3xl bg-[#151319] border border-amber-700/35 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Tablet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <span className="truncate">เชื่อมจอกลาง iPad โชว์เวลาและเปิดโหวต</span>
                {isIpadConnected && (
                  <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-black shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> เชื่อมแล้ว
                  </span>
                )}
              </h3>
              <p className="text-xs text-zinc-400">
                วาง iPad กลางโต๊ะเพื่อโชว์เวลานับถอยหลัง กองทองคำ และพลิกการ์ดโหวตพร้อมกัน
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowQrPanel((v) => !v)}
            className="min-h-[40px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-amber-400" />
            {showQrPanel ? 'ซ่อน QR' : 'แสดง QR'}
          </button>
        </div>

        {showQrPanel && (
          <div className="grid grid-cols-1 sm:grid-cols-[156px_1fr] gap-4 items-center pt-1">
            {qrImageUrl && (
              <div className="bg-white p-2.5 rounded-2xl w-[156px] h-[156px] mx-auto sm:mx-0 flex items-center justify-center">
                <img
                  src={qrImageUrl}
                  alt="QR Code เชื่อมจอกลาง iPad Dead Last"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <div className="space-y-2.5">
              <p className="text-xs text-zinc-300 leading-relaxed">
                สแกน QR นี้ด้วย iPad เพื่อเข้าโหมดจอกลางอัตโนมัติ (ไม่ถูกนับเป็นที่นั่งผู้เล่นและไม่หลุดโชว์ไพ่ลับก่อนเวลา)
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyBoardLink}
                  className="min-h-[44px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
                  className="min-h-[44px] px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Tablet className="w-3.5 h-3.5" />
                  เปิดเครื่องนี้เป็นจอกลาง iPad
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Seated Players & Assigned Color Preview */}
      <div className="rounded-3xl bg-[#151319] border border-zinc-800 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white flex items-center gap-2 tabular-nums">
            <Users className="w-4 h-4 text-amber-400" />
            สมาชิกแก๊งปล้น ({players.length}/12 คน)
          </h3>

          {isHost && players.length < 12 && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onAddBot}
              className="min-h-[40px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Bot className="w-4 h-4" />
              + เพิ่มบอทฝึกซ้อม
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {players.map((p, idx) => {
            const colorDef = DEAD_LAST_COLORS[idx % DEAD_LAST_COLORS.length];
            return (
              <div
                key={p.id}
                className="p-2.5 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black shrink-0 border border-white/20 ${colorDef.bgClass} ${colorDef.badgeTextClass}`}
                    title={`สีประจำตัว: ${colorDef.nameTh}`}
                  >
                    {colorDef.symbol}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {colorDef.nameTh} ·{' '}
                      {p.isHost
                        ? 'โฮสต์'
                        : p.id.startsWith('bot_')
                        ? 'บอท AI'
                        : 'พร้อมปล้น'}
                    </div>
                  </div>
                </div>

                {isHost && !p.isHost && (
                  <button
                    type="button"
                    onClick={() => onRemovePlayer(p.id)}
                    className="min-h-[40px] min-w-[40px] rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-rose-950/50 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label={`ลบ ${p.name} ออกจากโต๊ะ`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {isHost && availableFriends.length > 0 && players.length < 12 && (
          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <div className="text-[11px] font-bold text-zinc-400">
              เพื่อนที่พร้อมชวนเข้าแก๊ง:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableFriends.slice(0, 6).map((f) => (
                <div
                  key={f.uid}
                  className="inline-flex items-center gap-1 bg-zinc-900 border border-zinc-700 rounded-xl pl-2.5 pr-1 py-1 text-xs"
                >
                  <span className="text-zinc-200 font-semibold truncate max-w-[100px]">
                    {f.accountName}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInviteFriend(f.uid)}
                    className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-zinc-950 text-[10px] font-black cursor-pointer"
                  >
                    เชิญ
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddFriendSeat(f)}
                    className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-bold cursor-pointer"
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
          className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-zinc-950 font-black text-base flex items-center justify-center gap-2 cursor-pointer shadow-xl"
        >
          <Play className="w-5 h-5 fill-current" />
          {canStart
            ? `เริ่มแผนปล้น Dead Last (${players.length} คน · เป้า ${targetScore} แต้ม)`
            : `ต้องมีผู้เล่นอย่างน้อย 4 คน (ตอนนี้ ${players.length}/4)`}
        </button>
      ) : (
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 text-center text-xs font-bold text-zinc-300">
          รอโฮสต์ ({room.hostName}) กดเริ่มเกม Dead Last...
        </div>
      )}
    </div>
  );
};
