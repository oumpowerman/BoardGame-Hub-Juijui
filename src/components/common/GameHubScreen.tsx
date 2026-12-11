import React from 'react';
import { motion } from 'motion/react';
import {
  Plus,
  KeyRound,
  Trash2,
  Users,
  UserPlus,
  AlertCircle,
  RotateCcw,
  Tablet,
} from 'lucide-react';
import { FirestoreRoom, GamePhase } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import { TransitionGameVariant } from '../transitions/GameSceneTransition';
import { GAME_REGISTRY_BY_SLUG } from '../../config/gameRegistry';
import { getActiveRoomSession } from '../../utils/activeRoomPersistence';
import { CompactHubFriendsCard } from '../friends/CompactFriendsSection';

export interface GameHubScreenProps {
  variant: TransitionGameVariant;
  emoji: string;
  tagText: string;
  title: string;
  description: string;
  createButtonLabel: string;
  activeRoomsTitle: string;
  emptyRoomsTitle: string;
  emptyRoomsSubtitle: string;
  rooms: FirestoreRoom[];
  phaseLabels: Partial<Record<GamePhase, { label: string; color: string }>>;
  currentUid: string;
  friends: UserProfile[];
  quickJoinCode: string;
  isLoading: boolean;
  isCodeInputError: boolean;
  allowAlphanumericCode?: boolean;
  supportsIpadBoard?: boolean;
  onQuickJoinCodeChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinByCode: (code: string) => void;
  onJoinAsIpadBoard?: (code: string) => void;
  onSelectAndJoinRoom: (room: FirestoreRoom) => void;
  onDeleteRoom: (roomId: string, e: React.MouseEvent) => void;
  onOpenFriendModal: () => void;
}

export const GameHubScreen: React.FC<GameHubScreenProps> = ({
  variant,
  emoji,
  tagText,
  title,
  description,
  createButtonLabel,
  activeRoomsTitle,
  emptyRoomsTitle,
  emptyRoomsSubtitle,
  rooms,
  phaseLabels,
  currentUid,
  friends,
  quickJoinCode,
  isLoading,
  isCodeInputError,
  allowAlphanumericCode = false,
  supportsIpadBoard = false,
  onQuickJoinCodeChange,
  onCreateRoom,
  onJoinByCode,
  onJoinAsIpadBoard,
  onSelectAndJoinRoom,
  onDeleteRoom,
  onOpenFriendModal,
}) => {
  const theme =
    GAME_REGISTRY_BY_SLUG[variant]?.hubTheme ||
    GAME_REGISTRY_BY_SLUG['cheese-thief'].hubTheme;
  const savedSession = getActiveRoomSession();
  const reconnectingRoom = rooms.find(
    (r) =>
      (savedSession &&
        (r.id === savedSession.roomId || r.roomCode === savedSession.roomCode)) ||
      r.hostId === currentUid ||
      r.ctIpadUid === currentUid
  );

  return (
    <motion.div
      key={`hub-view-${variant}`}
      initial={{ opacity: 0, y: 14, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.99 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="w-full max-w-2xl mx-auto min-w-0 space-y-5"
    >
      {/* 0. Instant Reconnect Banner if player has an active or hosted room */}
      {reconnectingRoom && (
        <div className="w-full min-w-0 bg-emerald-950 text-white border-2 border-emerald-400/80 rounded-3xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-emerald-950 text-[11px] font-black font-mono">
                  #{reconnectingRoom.roomCode}
                </span>
                <span className="text-xs font-extrabold text-emerald-300">
                  พบโต๊ะเดิมที่คุณเพิ่งเล่นอยู่!
                </span>
              </div>
              <p className="text-sm font-black text-white truncate mt-0.5">
                {reconnectingRoom.roomName || `โต๊ะของ ${reconnectingRoom.hostName}`}
              </p>
              <p className="text-[11px] text-emerald-200/80">
                กดปุ่มด้านขวาเพื่อกลับเข้าสู่ฉากที่กำลังเล่นอยู่ได้ทันทีโดยไม่ต้องเริ่มใหม่
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const shouldReconnectAsBoard =
                supportsIpadBoard &&
                Boolean(onJoinAsIpadBoard) &&
                (Boolean(savedSession?.isIpadBoard) ||
                  reconnectingRoom.ctIpadUid === currentUid);
              if (shouldReconnectAsBoard && onJoinAsIpadBoard) {
                onJoinAsIpadBoard(reconnectingRoom.roomCode);
              } else {
                onSelectAndJoinRoom(reconnectingRoom);
              }
            }}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-xs sm:text-sm shadow-sm transition-all cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
          >
            {supportsIpadBoard &&
            (Boolean(savedSession?.isIpadBoard) ||
              reconnectingRoom.ctIpadUid === currentUid) ? (
              <>
                <Tablet className="w-4 h-4 shrink-0" />
                <span>เปิดจอกลาง iPad กลับเข้าโต๊ะเดิม</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>กลับเข้าโต๊ะเดิมทันที</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* 1. Unified Hero & Action Card */}
      <div
        className={`w-full min-w-0 overflow-hidden ${theme.heroCard} border rounded-3xl p-5 sm:p-8 shadow-sm text-center space-y-5`}
      >
        <div
          className={`w-16 h-16 mx-auto rounded-3xl ${theme.heroIconBg} flex items-center justify-center text-3xl shadow-xs`}
        >
          {emoji}
        </div>

        <div className="space-y-2 max-w-lg mx-auto min-w-0">
          <div
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1 max-w-full ${theme.badge} border rounded-full text-xs font-extrabold leading-snug`}
          >
            <span className="break-words">{tagText}</span>
          </div>
          <h1
            className={`text-2xl sm:text-3xl font-extrabold tracking-tight break-words ${
              theme.titleText || 'text-slate-900'
            }`}
          >
            {title}
          </h1>
          <p
            className={`text-xs sm:text-sm leading-relaxed ${
              theme.descriptionText || 'text-slate-600'
            }`}
          >
            {description}
          </p>
        </div>

        <div className="pt-2 max-w-md mx-auto w-full min-w-0 space-y-3">
          {/* Primary Action: Create Room */}
          <button
            type="button"
            disabled={isLoading}
            onClick={onCreateRoom}
            className={`w-full min-w-0 py-4 px-4 sm:px-6 ${theme.primaryBtn} disabled:opacity-50 font-black text-sm sm:text-base rounded-2xl shadow-sm transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 min-h-[52px]`}
          >
            <Plus className="w-5 h-5 shrink-0" />
            <span className="truncate">{createButtonLabel}</span>
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 py-1 min-w-0">
            <div className={`h-px ${theme.dividerLine} flex-1`} />
            <span
              className={`text-xs font-bold shrink-0 ${
                theme.dividerText || 'text-slate-400'
              }`}
            >
              หรือเข้าร่วมด้วยรหัส 4 หลัก
            </span>
            <div className={`h-px ${theme.dividerLine} flex-1`} />
          </div>

          {/* 4-Digit Join Form with Framer Motion Shake on Error */}
          <motion.form
            animate={
              isCodeInputError
                ? { x: [0, -10, 10, -8, 8, -4, 4, 0] }
                : { x: 0 }
            }
            transition={{ duration: 0.42, ease: 'easeInOut' }}
            onSubmit={(e) => {
              e.preventDefault();
              onJoinByCode(quickJoinCode.trim());
            }}
            className={`w-full min-w-0 flex gap-2 items-center ${
              theme.inputBg || 'bg-white'
            } border-2 rounded-2xl p-1.5 shadow-2xs transition-colors ${
              isCodeInputError
                ? theme.inputBg
                  ? 'border-rose-500 bg-rose-950/40'
                  : 'border-rose-400 bg-rose-50/30'
                : theme.inputBorder
            }`}
          >
            {isCodeInputError ? (
              <AlertCircle className="w-4 h-4 text-rose-500 ml-2.5 shrink-0" />
            ) : (
              <KeyRound className={`w-4 h-4 ${theme.inputIcon} ml-2.5 shrink-0`} />
            )}
            <input
              type="text"
              inputMode={allowAlphanumericCode ? 'text' : 'numeric'}
              maxLength={4}
              value={quickJoinCode}
              onChange={(e) => {
                const raw = e.target.value;
                const cleaned = allowAlphanumericCode
                  ? raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
                  : raw.replace(/[^0-9]/g, '');
                onQuickJoinCodeChange(cleaned);
              }}
              placeholder="กรอกรหัสห้อง 4 หลัก"
              className={`w-0 flex-1 min-w-0 px-2 py-2 text-sm sm:text-base font-mono font-bold focus:outline-none bg-transparent uppercase tabular-nums ${
                theme.inputText || 'text-slate-900 placeholder:text-slate-400'
              }`}
            />
            <button
              type="submit"
              disabled={!quickJoinCode.trim() || isLoading}
              className={`px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-extrabold rounded-xl transition-all cursor-pointer min-h-[40px] shrink-0 ${
                !quickJoinCode.trim() || isLoading
                  ? theme.joinBtnDisabled || `${theme.joinBtn} opacity-40`
                  : theme.joinBtn
              }`}
            >
              เข้าห้อง
            </button>
          </motion.form>

          {supportsIpadBoard && onJoinAsIpadBoard && (
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={quickJoinCode.trim().length !== 4 || isLoading}
                onClick={() => onJoinAsIpadBoard(quickJoinCode.trim())}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap disabled:opacity-55 ${
                  theme.ipadJoinBtn ||
                  'bg-slate-900 hover:bg-slate-800 text-amber-200 border-slate-700'
                }`}
              >
                <Tablet
                  className={`w-4 h-4 shrink-0 ${
                    theme.ipadJoinIcon || 'text-amber-400'
                  }`}
                />
                <span className="truncate">เข้าเป็นจอกลาง iPad ด้วยรหัสนี้</span>
              </button>
              <p
                className={`text-[11px] font-medium text-center leading-relaxed ${
                  theme.mutedText || 'text-slate-500'
                }`}
              >
                ไม่นับที่นั่งผู้เล่น · เข้าได้แม้โต๊ะเต็ม
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 2. Active Tables Card */}
      <div
        className={`w-full min-w-0 overflow-hidden ${
          theme.tableCardBg || 'bg-white'
        } border ${theme.tableCardBorder} rounded-3xl p-5 sm:p-6 shadow-xs space-y-4`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-2.5 border-b min-w-0 ${theme.tableHeaderBorder}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <h2
              className={`text-sm sm:text-base font-extrabold break-words ${
                theme.tableTitleText || 'text-slate-900'
              }`}
            >
              {activeRoomsTitle} ({rooms.length} ห้อง)
            </h2>
          </div>
          <span
            className={`text-xs ${
              theme.tableSubtitleText || 'text-slate-500'
            }`}
          >
            แตะเพื่อเข้าร่วมหรือกลับเข้าเกม
          </span>
        </div>

        {rooms.length === 0 ? (
          <div
            className={`py-8 px-4 text-center ${theme.emptyBox} border border-dashed rounded-2xl space-y-2`}
          >
            <p
              className={`text-xs sm:text-sm font-bold ${
                theme.tableEmptyTitleText || 'text-slate-700'
              }`}
            >
              {emptyRoomsTitle}
            </p>
            <p
              className={`text-xs max-w-sm mx-auto ${
                theme.tableEmptySubText || 'text-slate-500'
              }`}
            >
              {emptyRoomsSubtitle}
            </p>
          </div>
        ) : (
          <div className={`divide-y ${theme.divideLine} -my-1`}>
            {rooms.map((room) => {
              const phaseInfo = phaseLabels[room.status] ||
                phaseLabels.lobby || {
                  label: 'STEP 1 · ห้องรอผู้เล่น',
                  color: 'text-emerald-800 bg-emerald-100 border-emerald-200',
                };
              const isMyPreviousOrHostedRoom =
                room.hostId === currentUid ||
                (savedSession &&
                  (room.id === savedSession.roomId ||
                    room.roomCode === savedSession.roomCode));
              const isPlaying = room.status !== 'lobby';
              return (
                <div
                  key={room.id}
                  onClick={() => onSelectAndJoinRoom(room)}
                  className={`py-3.5 ${theme.rowHover} px-3 -mx-3 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer transition-all`}
                >
                  <div className="min-w-0 w-full sm:w-auto sm:flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 ${theme.roomCodeBadge} font-mono font-black text-xs rounded-lg`}
                      >
                        #{room.roomCode}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${phaseInfo.color}`}
                      >
                        {phaseInfo.label}
                      </span>
                      {isMyPreviousOrHostedRoom && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                          โต๊ะของคุณ
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-xs sm:text-sm font-extrabold truncate mt-1 ${
                        theme.tableRowTitleText || 'text-slate-900'
                      }`}
                    >
                      {room.roomName || `โต๊ะของ ${room.hostName}`}
                    </div>
                    <div
                      className={`text-[11px] ${
                        theme.tableRowMetaText || 'text-slate-500'
                      }`}
                    >
                      โฮสต์:{' '}
                      <strong
                        className={theme.tableHostText || 'text-slate-700'}
                      >
                        {room.hostName}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0">
                    <span
                      className={`text-xs font-mono font-bold px-2.5 py-1 rounded-xl tabular-nums ${
                        theme.playerCountBadge || 'text-slate-700 bg-slate-100'
                      }`}
                    >
                      {room.playerCount || 1}/{room.maxPlayers || 8} คน
                    </span>
                    {supportsIpadBoard && onJoinAsIpadBoard && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJoinAsIpadBoard(room.roomCode);
                        }}
                        title="เชื่อมต่อเครื่องนี้เป็นจอกลาง iPad (ไม่นับเป็นที่นั่งผู้เล่น)"
                        className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-amber-200 border border-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1"
                      >
                        <Tablet className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>จอกลาง</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAndJoinRoom(room);
                      }}
                      className={`px-3 py-1.5 ${
                        isMyPreviousOrHostedRoom || isPlaying
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : theme.enterTableBtn
                      } font-bold text-xs rounded-xl transition-colors cursor-pointer`}
                    >
                      {isMyPreviousOrHostedRoom
                        ? 'กลับเข้าโต๊ะเดิม'
                        : isPlaying
                        ? 'กลับเข้าเกม'
                        : 'เข้าโต๊ะ'}
                    </button>
                    {room.hostId === currentUid && (
                      <button
                        type="button"
                        onClick={(e) => onDeleteRoom(room.id, e)}
                        title="ลบห้องนี้"
                        className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Friends List Card (Top 5 Recent & Frequent + Modal) */}
      <CompactHubFriendsCard
        friends={friends}
        onOpenFriendModal={onOpenFriendModal}
        accent={theme.pageBg ? 'emerald' : 'rose'}
        addFriendBtnClass={theme.addFriendBtn}
        friendRowClass={theme.friendRow}
        themeOverrides={
          theme.friendsCardClass
            ? {
                cardClass: theme.friendsCardClass,
                titleText: theme.friendsTitleText,
                mutedText: theme.friendsMutedText,
                iconClass: theme.friendsIconClass,
                secondaryBtn: theme.friendsSecondaryBtn,
                manageLink: theme.friendsManageLink,
                emptyBox: theme.friendsEmptyBox,
                avatarFallback: theme.friendsAvatarFallback,
                readyText: theme.friendsReadyText,
                allBtn: theme.friendsAllBtn,
              }
            : undefined
        }
      />
    </motion.div>
  );
};
