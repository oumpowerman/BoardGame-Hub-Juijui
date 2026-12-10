import React, { useState } from 'react';
import {
  Users,
  Bot,
  Trash2,
  Play,
  Share2,
  Tablet,
  QrCode,
  CheckCircle2,
  Sparkles,
  LogOut,
  Clock,
  Copy,
  Check,
} from 'lucide-react';
import {
  FirestoreRoom,
  FirestorePlayer,
} from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import {
  DYING_MESSAGE_CATEGORIES,
  DyingMessageEvidenceCategory,
} from '../../data/dyingMessageCards';
import { DyingMessageDeckExplorerModal } from './DyingMessageDeckExplorerModal';
import { CompactLobbyFriendPullBar } from '../friends/CompactFriendsSection';
import { CollapsibleLobbyDrawer } from '../common/CollapsibleLobbyDrawer';

interface DyingMessageLobbyProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUser: UserProfile;
  friends: UserProfile[];
  isLoading: boolean;
  onUpdateSettings: (settings: {
    dmCategory?: DyingMessageEvidenceCategory;
    dmEnableDetective?: boolean;
    dmEnableDoctor?: boolean;
    dmEnableAccomplice?: boolean;
    dmDebateDurationSeconds?: number;
  }) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onPullFriendToSeat: (friend: UserProfile) => void;
  onToggleIpadConnected: (connected: boolean) => void;
  onSwitchToIpadView: () => void;
  onOpenShareModal: () => void;
  onOpenFriendModal?: () => void;
  onLeaveOrCloseRoom: () => void;
  onStartGame: () => void;
}

export const DyingMessageLobby: React.FC<DyingMessageLobbyProps> = ({
  room,
  players,
  currentUser,
  friends,
  isLoading,
  onUpdateSettings,
  onAddBot,
  onRemovePlayer,
  onPullFriendToSeat,
  onToggleIpadConnected,
  onSwitchToIpadView,
  onOpenShareModal,
  onOpenFriendModal,
  onLeaveOrCloseRoom,
  onStartGame,
}) => {
  const [showQrBox, setShowQrBox] = useState<boolean>(false);
  const [copiedBoardUrl, setCopiedBoardUrl] = useState<boolean>(false);
  const [isDeckExplorerOpen, setIsDeckExplorerOpen] = useState<boolean>(false);

  const isHost = room.hostId === currentUser.uid;
  const activeCategory = room.dmCategory || 'all';
  const enableDetective = room.dmEnableDetective ?? true;
  const enableDoctor = room.dmEnableDoctor ?? true;
  const enableAccomplice = room.dmEnableAccomplice ?? true;
  const debateSeconds = room.dmDebateDurationSeconds || 180;
  const isIpadConnected = Boolean(room.dmIpadConnected);
  const maxPlayers = Math.max(2, Number(room.maxPlayers) || 10);

  const selectedCategoryMeta =
    DYING_MESSAGE_CATEGORIES.find((cat) => cat.id === activeCategory) ||
    DYING_MESSAGE_CATEGORIES[0];
  const enabledSpecialRoleCount = [
    enableDetective,
    enableDoctor,
    enableAccomplice,
  ].filter(Boolean).length;
  const specialRoleSummary =
    enabledSpecialRoleCount === 0
      ? 'ไม่ใช้บทบาทพิเศษ'
      : `เปิด ${enabledSpecialRoleCount}/3 บทบาทพิเศษ`;
  const debateMinutes = Math.max(1, Math.round(debateSeconds / 60));
  const settingsSummaryText = `${
    selectedCategoryMeta?.nameTh || 'ทุกหมวดเบาะแส'
  } · ${specialRoleSummary} · ${debateMinutes} นาที`;

  const ipadBoardUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?game=dying-message&mode=board&room=${room.roomCode}`
      : '';

  const qrImageUrl = ipadBoardUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
        ipadBoardUrl
      )}`
    : '';

  const handleCopyBoardLink = () => {
    if (!ipadBoardUrl || typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(ipadBoardUrl);
    setCopiedBoardUrl(true);
    setTimeout(() => setCopiedBoardUrl(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Top Room Banner */}
      <div className="bg-gradient-to-br from-sky-50 via-[#FFFDF9] to-rose-50 border-2 border-sky-200 rounded-3xl p-4 sm:p-6 shadow-xs space-y-3.5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-mono font-extrabold text-sky-800 truncate">
              STEP 1 · ตั้งโต๊ะ (4–12 คน)
            </span>
            <span className="px-2.5 py-0.5 rounded-lg bg-sky-200/80 text-sky-950 text-xs font-mono font-extrabold shrink-0 whitespace-nowrap tabular-nums">
              รหัส #{room.roomCode}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
            {room.roomName || `โต๊ะเบาะแสมรณะของ ${room.hostName}`}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            ผู้ตายทิ้งการ์ดเบาะแสจริง 1 ใบที่สื่อถึงฆาตกร · ฆาตกรแอบใส่การ์ดปลอม 2 ใบเพื่อปั่นหัวคนทั้งวง!
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 w-full pt-0.5">
          <button
            type="button"
            onClick={() => setIsDeckExplorerOpen(true)}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-950 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap truncate"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="truncate">คลังการ์ด</span>
          </button>

          <button
            type="button"
            onClick={onOpenShareModal}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-sky-900 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap truncate"
          >
            <Share2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="truncate">เชิญ / QR</span>
          </button>

          <button
            type="button"
            onClick={onLeaveOrCloseRoom}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap truncate"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isHost ? 'ยุบโต๊ะ' : 'ออกโต๊ะ'}</span>
          </button>
        </div>
      </div>

      {/* Primary Focal Card: Players Seated & Start Game (Above Settings on All Devices) */}
      <div className="bg-white border border-sky-200/80 rounded-3xl p-4 sm:p-5 space-y-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-sky-600 shrink-0" />
            <h3 className="text-sm font-extrabold text-slate-900 truncate tabular-nums">
              ผู้เล่นที่นั่งอยู่ในวง ({players.length}/{maxPlayers} คน)
            </h3>
          </div>

          {isHost && players.length < maxPlayers && (
            <button
              type="button"
              onClick={onAddBot}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>+ เพิ่มบอทฝึกซ้อม</span>
            </button>
          )}
        </div>

        {/* Player Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {players.map((p, index) => {
            const isBot = p.id.startsWith('bot_');
            return (
              <div
                key={p.id}
                className="p-3 rounded-2xl bg-sky-50/50 border border-sky-200/80 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center font-extrabold text-amber-950 text-xs overflow-hidden shrink-0">
                    {p.avatarUrl ? (
                      <img
                        src={p.avatarUrl}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      p.name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                      <span className="truncate tabular-nums">
                        {index + 1}. {p.name}
                      </span>
                      {p.isHost && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 font-bold shrink-0">
                          โฮสต์
                        </span>
                      )}
                      {isBot && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold shrink-0">
                          BOT
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-emerald-700 font-semibold">
                      พร้อมสืบคดี
                    </div>
                  </div>
                </div>

                {isHost && p.id !== currentUser.uid && (
                  <button
                    type="button"
                    onClick={() => onRemovePlayer(p.id)}
                    aria-label={`เชิญ ${p.name} ออกจากโต๊ะ`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                    title="เชิญออกจากโต๊ะ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Quick Pull Friends Bar (Top 5 Recent & Frequent + Modal) */}
        {isHost && (
          <CompactLobbyFriendPullBar
            friends={friends}
            seatedPlayerIds={players.map((p) => p.id)}
            maxPlayersReached={players.length >= maxPlayers}
            onPullFriend={onPullFriendToSeat}
            onOpenFriendModal={onOpenFriendModal}
            accent="rose"
            title={`เพื่อนที่แอดแล้ว (${friends.length} คน)`}
          />
        )}

        {/* Start Game Action */}
        <div className="pt-3 border-t border-sky-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500 tabular-nums">
            {players.length < 5
              ? `ขณะนี้มี ${players.length} คน (หากกดเริ่มเลย ระบบจะเติมบอทให้ครบ 5 คนอัตโนมัติ)`
              : `ผู้เล่นครบ ${players.length} คน พร้อมเปิดคดีเบาะแสมรณะ!`}
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={isLoading}
              onClick={onStartGame}
              className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-sm shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>เริ่มเกม · แจกบทบาทลับ</span>
            </button>
          ) : (
            <div className="px-4 py-2.5 rounded-2xl bg-sky-100 text-sky-900 text-xs font-extrabold">
              รอโฮสต์ ({room.hostName}) กดเริ่มเกม...
            </div>
          )}
        </div>
      </div>

      {/* Secondary Setup Drawers (Collapsed by Default on All Viewports) */}
      <div className="space-y-3">
        {/* COLLAPSED BY DEFAULT: Clue Deck, Special Roles & Debate Timer Settings */}
        <CollapsibleLobbyDrawer
          theme="slate"
          defaultOpen={false}
          title="ตั้งค่าชุดการ์ดเบาะแส & บทบาทพิเศษ"
          summaryText={settingsSummaryText}
          icon={
            <span className="w-7 h-7 rounded-xl bg-amber-100 text-amber-600 border border-amber-200 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
          }
          statusText={isHost ? 'ปรับได้' : 'ดูค่า'}
          statusTone="neutral"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1 items-start">
            {/* Evidence Deck Category */}
            <div className="lg:col-span-6 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-slate-700 block">
                  1. หมวดการ์ดเบาะแสมรณะ (เชื่อมโยงตัวจริง & อวตาร)
                </label>
                {!isHost && (
                  <span className="text-[11px] text-slate-400 font-semibold shrink-0">
                    โฮสต์เป็นผู้ตั้งค่า
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2">
                {DYING_MESSAGE_CATEGORIES.map((cat) => {
                  const isSelected = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ dmCategory: cat.id })}
                      className={`w-full min-h-[44px] text-left p-3 rounded-2xl border transition-colors flex items-start gap-3 ${
                        isSelected
                          ? 'bg-sky-50 border-sky-400 ring-2 ring-sky-200/70'
                          : 'bg-slate-50/60 border-slate-200 hover:bg-sky-50/40'
                      } ${isHost ? 'cursor-pointer' : 'opacity-80 cursor-default'}`}
                    >
                      <span className="text-xl shrink-0">{cat.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900">
                          {cat.nameTh}
                        </div>
                        <div className="text-[11px] text-slate-500 leading-snug">
                          {cat.descTh}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Special Roles & Debate Duration */}
            <div className="lg:col-span-6 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-slate-700 block">
                  2. บทบาทพิเศษในคดี (เปิด/ปิดได้)
                </label>
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      onUpdateSettings({ dmEnableDetective: !enableDetective })
                    }
                    className={`w-full min-h-[44px] p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                      enableDetective
                        ? 'bg-sky-50 border-sky-300 text-sky-950'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    } ${isHost ? 'cursor-pointer' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg shrink-0">🕵️</span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold">
                          ตำรวจสายสืบ (Detective)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          แอบส่องตรวจผู้ต้องสงสัยตอนกลางคืนได้คืนละ 1 คน
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 whitespace-nowrap ${
                        enableDetective
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {enableDetective ? 'เปิดใช้' : 'ปิด'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      onUpdateSettings({ dmEnableDoctor: !enableDoctor })
                    }
                    className={`w-full min-h-[44px] p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                      enableDoctor
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    } ${isHost ? 'cursor-pointer' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg shrink-0">🧪</span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold">
                          หมอชันสูตร (Forensic Doctor)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          กดตัดการ์ดเบาะแสปลอมบนจอ iPad ออกได้ 1 ใบ (1 ครั้ง/เกม)
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 whitespace-nowrap ${
                        enableDoctor
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {enableDoctor ? 'เปิดใช้' : 'ปิด'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      onUpdateSettings({ dmEnableAccomplice: !enableAccomplice })
                    }
                    className={`w-full min-h-[44px] p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                      enableAccomplice
                        ? 'bg-orange-50 border-orange-300 text-orange-950'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    } ${isHost ? 'cursor-pointer' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg shrink-0">🃏</span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold">
                          ผู้สมรู้ร่วมคิด (Accomplice · 6+ คน)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          รู้ตัวฆาตกรและช่วยพูดเบี่ยงประเด็นในวงสนทนา
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 whitespace-nowrap ${
                        enableAccomplice
                          ? 'bg-orange-500 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {enableAccomplice ? 'เปิดใช้' : 'ปิด'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Debate Duration */}
              <div className="space-y-2 pt-2 border-t border-sky-100">
                <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>3. เวลาสืบสวนต่อรอบ</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[120, 180, 240].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateSettings({ dmDebateDurationSeconds: sec })
                      }
                      className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-extrabold border transition-colors tabular-nums whitespace-nowrap ${
                        debateSeconds === sec
                          ? 'bg-sky-500 text-white border-sky-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-sky-50'
                      } ${isHost ? 'cursor-pointer' : ''}`}
                    >
                      {sec / 60} นาที
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </CollapsibleLobbyDrawer>

        {/* COLLAPSED BY DEFAULT: iPad Central Evidence Board Pairing */}
        <CollapsibleLobbyDrawer
          theme={isIpadConnected ? 'emerald' : 'sky'}
          title="จอ iPad กระดานกลางโต๊ะ"
          summaryText={
            isIpadConnected
              ? 'ซ่อนข้อมูลซ้ำบนมือถือแล้ว · แตะเพื่อดู QR'
              : 'วาง iPad กลางวงเป็นกระดานหลักฐาน · แตะเพื่อดู QR'
          }
          icon={
            <span
              className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                isIpadConnected
                  ? 'bg-emerald-500 text-white'
                  : 'bg-sky-100 text-sky-700 border border-sky-200'
              }`}
            >
              <Tablet className="w-4 h-4" />
            </span>
          }
          statusText={isIpadConnected ? 'เชื่อมแล้ว' : 'โหมดเสริม'}
          statusTone={isIpadConnected ? 'active' : 'neutral'}
        >
          <div className="space-y-3 pt-1">
            <p className="text-xs text-slate-600 leading-relaxed">
              {isIpadConnected
                ? 'การ์ดหลักฐานและผังผู้ต้องสงสัยจะแสดงบนจอ iPad กลางโต๊ะ ส่วนมือถือจะซ่อนข้อมูลซ้ำเพื่อให้ทุกคนเงยหน้าคุยกัน!'
                : 'นำ iPad วางกลางวงแล้วสแกน QR เพื่อใช้เป็นกระดานหลักฐานกลาง (เมื่อเชื่อมแล้ว ข้อมูลบน iPad จะไม่แสดงซ้ำในมือถือ)'}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full">
              <button
                type="button"
                onClick={() => setShowQrBox((prev) => !prev)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-950 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap truncate"
              >
                <QrCode className="w-4 h-4 text-sky-700 shrink-0" />
                <span className="truncate">{showQrBox ? 'ซ่อน QR' : 'สแกน QR iPad'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleIpadConnected(!isIpadConnected)}
                className={`w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap truncate ${
                  isIpadConnected
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-950 hover:bg-emerald-200'
                    : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {isIpadConnected ? 'ซ่อนข้อมูลซ้ำ: เปิด' : 'ซ่อนข้อมูลซ้ำ: ปิด'}
                </span>
              </button>

              <button
                type="button"
                onClick={onSwitchToIpadView}
                className="col-span-2 sm:col-span-1 w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap truncate"
              >
                <Tablet className="w-4 h-4 shrink-0" />
                <span className="truncate">ใช้เครื่องนี้เป็นจอ iPad</span>
              </button>
            </div>

            {showQrBox && (
              <div className="pt-3 border-t border-sky-200/70 flex flex-col sm:flex-row items-center gap-4 bg-white/80 p-3.5 rounded-2xl">
                {qrImageUrl && (
                  <img
                    src={qrImageUrl}
                    alt="QR Code สำหรับเชื่อมจอ iPad กระดานกลาง"
                    referrerPolicy="no-referrer"
                    className="w-32 h-32 rounded-2xl border-2 border-sky-200 bg-white p-1.5 shadow-xs shrink-0"
                  />
                )}
                <div className="space-y-2 text-center sm:text-left">
                  <div className="text-xs font-extrabold text-slate-900">
                    วิธีเชื่อมจอ iPad วางกลางวงสนทนา
                  </div>
                  <ol className="list-decimal list-inside text-xs text-slate-600 space-y-1">
                    <li>ใช้กล้อง iPad หรือแท็บเล็ตสแกน QR Code ด้านซ้าย</li>
                    <li>จอ iPad จะเข้าสู่กระดานวางหลักฐานกลางโต๊ะโดยไม่แย่งที่นั่ง</li>
                    <li>มือถือทุกคนจะซ่อนข้อมูลซ้ำให้อัตโนมัติ</li>
                  </ol>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleCopyBoardLink}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sky-300 text-sky-900 text-xs font-bold hover:bg-sky-100 cursor-pointer"
                    >
                      {copiedBoardUrl ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>คัดลอกลิงก์จอ iPad แล้ว!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-sky-600" />
                          <span>คัดลอกลิงก์ iPad</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CollapsibleLobbyDrawer>
      </div>
      {/* Dying Message 100 Cards Deck Explorer Modal */}
      <DyingMessageDeckExplorerModal
        isOpen={isDeckExplorerOpen}
        onClose={() => setIsDeckExplorerOpen(false)}
      />
    </div>
  );
};
