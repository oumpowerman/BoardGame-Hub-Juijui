import React, { useState } from 'react';
import {
  QrCode,
  Copy,
  Check,
  Users,
  Sparkles,
  Hourglass,
  Bot,
  Crown,
  X,
  Play,
} from 'lucide-react';
import {
  FirestoreRoom,
  FirestorePlayer,
} from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import {
  ALL_INSIDER_CATEGORY_OPTIONS,
  InsiderWordCategoryId,
} from '../../data/insiderWords';
import { InsiderWordSelector } from './InsiderWordSelector';
import {
  SameRoomQuickFriendBar,
  SeatQuickAddFriendButton,
} from '../friends/SameRoomQuickFriendBar';
import { CompactLobbyFriendPullBar } from '../friends/CompactFriendsSection';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

interface InsiderLobbyProps {
  activeRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUser: UserProfile;
  friends: UserProfile[];
  customLobbyWord: string;
  isLoading: boolean;
  onCustomLobbyWordChange: (val: string) => void;
  onOpenShareModal: () => void;
  onOpenFriendModal: () => void;
  onInviteFriendToRoom: (friend: UserProfile) => void;
  onUpdateLobbySettings: (
    category: InsiderWordCategoryId,
    durationSec: number
  ) => void;
  onAddPracticeBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onToggleReady: () => void;
  onStartGame: () => void;
}

export const InsiderLobby: React.FC<InsiderLobbyProps> = ({
  activeRoom,
  players,
  currentUser,
  friends,
  customLobbyWord,
  isLoading,
  onCustomLobbyWordChange,
  onOpenShareModal,
  onOpenFriendModal,
  onInviteFriendToRoom,
  onUpdateLobbySettings,
  onAddPracticeBot,
  onRemovePlayer,
  onToggleReady,
  onStartGame,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const myPlayer = players.find((p) => p.id === currentUser.uid);
  const canStartGame = players.length >= 1 && players.length <= 8;

  const handleCopyRoomCode = () => {
    navigator.clipboard.writeText(activeRoom.roomCode);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Room Code & Quick Invite Banner */}
      <div className="p-5 bg-gradient-to-br from-rose-500 via-rose-400 to-amber-400 text-white rounded-3xl text-center shadow-sm space-y-2">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-rose-50 block">
          STEP 1 · ห้องรอผู้เล่นจอมบงการคำใบ้
        </span>
        <div className="text-4xl sm:text-5xl font-mono font-black tracking-widest text-white select-all py-1 tabular-nums">
          #{activeRoom.roomCode}
        </div>
        <div className="grid grid-cols-2 gap-2 max-w-md mx-auto w-full pt-1">
          <button
            type="button"
            onClick={onOpenShareModal}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white text-rose-700 hover:bg-rose-50 text-xs font-extrabold rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span>QR ชวนเพื่อน</span>
          </button>

          <button
            type="button"
            onClick={handleCopyRoomCode}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-rose-900/30 hover:bg-rose-900/45 text-white border border-white/30 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap"
          >
            {copiedCode ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                <span>คัดลอกแล้ว!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span>คัดลอก #{activeRoom.roomCode}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Invite Accepted Friends Strip inside Lobby (Top 5 Recent & Frequent + Modal) */}
      <CompactLobbyFriendPullBar
        friends={friends}
        seatedPlayerIds={players.map((p) => p.id)}
        maxPlayersReached={players.length >= Math.max(2, Number(activeRoom.maxPlayers) || 8)}
        onPullFriend={onInviteFriendToRoom}
        onOpenFriendModal={onOpenFriendModal}
        accent="rose"
        title={`เพื่อนที่แอดแล้ว (${friends.length} คน)`}
      />

      {/* Insider Game Settings: Word Category, Timer Duration, Optional Custom Word */}
      <div className="p-4 sm:p-5 bg-white border border-rose-200 rounded-3xl space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-rose-500" />
            <span>ตั้งค่ากติกาและหมวดหมู่คำศัพท์ลับ (4–8 คน)</span>
          </h3>
          <span className="text-xs font-mono font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">
            Master 1 · Insider 1 · พลเมือง {Math.max(2, players.length - 2)}
          </span>
        </div>

        {/* Word Category & Word Selection Component */}
        <InsiderWordSelector
          selectedCategory={(activeRoom.wordCategory as InsiderWordCategoryId) || 'all'}
          onCategoryChange={(cat) =>
            onUpdateLobbySettings(
              cat,
              activeRoom.quizDurationSeconds || 180
            )
          }
          customWord={customLobbyWord}
          onCustomWordChange={onCustomLobbyWordChange}
          variant="lobby"
        />

        {/* Sand Timer Duration */}
        <div className="pt-2 border-t border-rose-100 space-y-1.5">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
            <Hourglass className="w-3.5 h-3.5 text-rose-500" />
            <span>เวลาของนาฬิกาทรายช่วงถาม-ตอบ:</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { sec: 180, label: '3 นาที (มาตรฐาน)' },
              { sec: 300, label: '5 นาที (คุยสบายๆ)' },
            ].map((opt) => {
              const active =
                (activeRoom.quizDurationSeconds || 180) === opt.sec;
              return (
                <button
                  key={opt.sec}
                  type="button"
                  onClick={() =>
                    onUpdateLobbySettings(
                      (activeRoom.wordCategory as InsiderWordCategoryId) || 'all',
                      opt.sec
                    )
                  }
                  className={`py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer transition-all ${
                    active
                      ? 'bg-amber-300 text-amber-950 border-amber-400 shadow-2xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Same-Room 1-Click Add Friends Strip */}
      <SameRoomQuickFriendBar
        players={players}
        currentUid={currentUser.uid}
        friends={friends}
      />

      {/* Players Seat List */}
      <div className="p-4 sm:p-5 bg-white border border-rose-200 rounded-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              ผู้เล่นที่นั่งอยู่ในโต๊ะ ({players.length}/{Math.max(2, Number(activeRoom.maxPlayers) || 8)} คน · ขั้นต่ำ 4 คน)
            </h3>
            <p className="text-[11px] text-slate-500">
              ระบบจะสุ่มการ์ด Master 1 ใบ, Insider 1 ใบ และพลเมืองทั่วไปให้ผู้เล่นทุกคนเมื่อกดเริ่มเกม
            </p>
          </div>

          {players.length < Math.max(2, Number(activeRoom.maxPlayers) || 8) && (
            <button
              type="button"
              onClick={onAddPracticeBot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold rounded-xl border border-amber-300 transition-colors cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>+ เพิ่มบอทซ้อมมือ</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {players.map((p, idx) => (
            <div
              key={p.id}
              className="p-3 bg-rose-50/40 border border-rose-200/80 rounded-2xl flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-rose-500 text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate flex items-center gap-1">
                    <span>{p.name}</span>
                    {p.id === activeRoom.hostId && (
                      <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {p.id === currentUser.uid
                      ? 'คุณ'
                      : p.id.startsWith('mate_') || p.id.startsWith('bot_')
                      ? 'บอทซ้อมมือ'
                      : 'ผู้เล่นออนไลน์'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <SeatQuickAddFriendButton
                  seatPlayer={p}
                  currentUid={currentUser.uid}
                  friends={friends}
                />
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                    p.isReady
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {p.isReady ? 'พร้อมแล้ว' : 'รอเตรียมพร้อม'}
                </span>
                {p.id !== currentUser.uid && (
                  <button
                    type="button"
                    onClick={() => onRemovePlayer(p.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="นำออกจากโต๊ะ"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Waiting Players Ready Summary */}
        <WaitingPlayersNotice
          waitingPlayers={players.filter((p) => !p.isReady)}
          totalCount={players.length}
          completedLabel="กดพร้อมแล้ว"
          waitingLabel="เหลือยังไม่กดพร้อม"
          allReadyLabel="ทุกคนกดพร้อมครบแล้ว เริ่มเกมได้เลย!"
        />

        {/* Ready & Start Game Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pt-2 border-t border-rose-100">
          <button
            type="button"
            onClick={onToggleReady}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-all min-h-[46px] whitespace-nowrap shrink-0 ${
              myPlayer?.isReady
                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            {myPlayer?.isReady
              ? '✓ คุณกดพร้อมแล้ว'
              : 'กดยืนยันความพร้อม'}
          </button>

          <div className="w-full sm:w-auto flex flex-col gap-1.5">
            <button
              type="button"
              disabled={!canStartGame || isLoading}
              onClick={onStartGame}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-rose-500 hover:bg-rose-600 disabled:opacity-40 text-white font-black text-sm rounded-2xl shadow-md transition-all cursor-pointer min-h-[46px] whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>
                {players.length < 4
                  ? 'เริ่มเกมทันที'
                  : `เริ่มเกม (${players.length} คน)`}
              </span>
            </button>
            {players.length < 4 && (
              <p className="text-[11px] font-semibold text-rose-700/80 text-center">
                ระบบจะเติมบอทให้ครบ 4 คนอัตโนมัติ
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
