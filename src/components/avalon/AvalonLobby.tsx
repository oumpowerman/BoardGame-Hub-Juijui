import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Users,
  Crown,
  Play,
  Settings2,
  Bot,
  Trash2,
  Layers,
  CheckCircle2,
  Info,
  ChevronDown,
} from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { AVALON_QUEST_MATRIX } from '../../data/avalonRules';
import { AvalonSettingsPayload } from '../../firebase/table/avalonService';
import { AvalonRoleDetailModal } from './AvalonRoleDetailModal';
import { AvalonRoleIcon } from './AvalonRoleIcon';
import {
  SameRoomQuickFriendBar,
  SeatQuickAddFriendButton,
} from '../friends/SameRoomQuickFriendBar';
import { CompactLobbyFriendPullBar } from '../friends/CompactFriendsSection';
import { UserProfile } from '../../firebase/userService';

export interface AvalonLobbyProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  friends?: UserProfile[];
  isLoading: boolean;
  onUpdateSettings: (settings: AvalonSettingsPayload) => Promise<void>;
  onAddBot?: () => Promise<void>;
  onRemovePlayer?: (playerId: string) => Promise<void>;
  onPullFriend?: (friend: UserProfile) => void;
  onStartGame: () => Promise<void>;
  onOpenInviteModal?: () => void;
  onPlayFlipSound?: () => void;
}

export const AvalonLobby: React.FC<AvalonLobbyProps> = ({
  currentRoom,
  players,
  currentUid,
  friends = [],
  isLoading,
  onUpdateSettings,
  onAddBot,
  onRemovePlayer,
  onPullFriend,
  onStartGame,
  onOpenInviteModal,
  onPlayFlipSound,
}) => {
  const [detailRoleKey, setDetailRoleKey] = useState<string | null>(null);
  const [isRolesExpanded, setIsRolesExpanded] = useState<boolean>(false);
  const [selectedTargetCount, setSelectedTargetCount] = useState<number>(() => {
    return currentRoom.avalonTargetPlayers || Math.min(10, Math.max(5, players.length));
  });

  const isHost = currentRoom.hostId === currentUid;
  const totalPlayers = players.length;

  // Auto-bump target if joined players exceed selected target
  React.useEffect(() => {
    if (players.length > selectedTargetCount) {
      const newTarget = Math.min(10, players.length);
      setSelectedTargetCount(newTarget);
      if (isHost) {
        onUpdateSettings({ targetPlayers: newTarget });
      }
    }
  }, [players.length, selectedTargetCount, isHost, onUpdateSettings]);

  React.useEffect(() => {
    if (currentRoom.avalonTargetPlayers && currentRoom.avalonTargetPlayers !== selectedTargetCount) {
      setSelectedTargetCount(currentRoom.avalonTargetPlayers);
    }
  }, [currentRoom.avalonTargetPlayers, selectedTargetCount]);

  const targetCount = selectedTargetCount;
  const matrix = AVALON_QUEST_MATRIX[targetCount] || AVALON_QUEST_MATRIX[5];

  const roleMode = currentRoom.avalonRoleMode || 'auto';
  const enableMerlin = currentRoom.avalonEnableMerlin ?? true;
  const enableAssassin = currentRoom.avalonEnableAssassin ?? true;
  const enablePercival = currentRoom.avalonEnablePercival ?? true;
  const enableMorgana = currentRoom.avalonEnableMorgana ?? true;
  const enableMordred = currentRoom.avalonEnableMordred ?? false;
  const enableOberon = currentRoom.avalonEnableOberon ?? false;

  // Active special roles counts based on selected target matrix
  const specialGoodCount = (enableMerlin ? 1 : 0) + (enablePercival ? 1 : 0);
  const loyalServantsCount = Math.max(0, matrix.goodCount - specialGoodCount);

  const specialEvilCount =
    (enableAssassin ? 1 : 0) +
    (enableMorgana ? 1 : 0) +
    (enableMordred ? 1 : 0) +
    (enableOberon ? 1 : 0);
  const minionsCount = Math.max(0, matrix.evilCount - specialEvilCount);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Player Ratio & Matrix Ribbon */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-100 via-white to-amber-100 border-2 border-emerald-300 rounded-3xl space-y-3.5 shadow-xs">
        {/* Target Capacity Selector */}
        <div className="space-y-2 pb-3 border-b border-emerald-200">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-800">
            <span className="flex items-center gap-1.5 min-w-0">
              <span aria-hidden="true">🎯</span>
              <span>สัดส่วนผู้เล่น (5–10 คน)</span>
            </span>
            <span className="text-emerald-900 font-mono tabular-nums shrink-0">
              ในห้อง {totalPlayers}/{targetCount}
            </span>
          </div>

          <div className="grid grid-cols-6 gap-1.5 p-1 bg-emerald-50/90 border border-emerald-200/90 rounded-2xl w-full">
            {[5, 6, 7, 8, 9, 10].map((cnt) => {
              const isSelected = targetCount === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  disabled={!isHost || isLoading}
                  onClick={() => {
                    onPlayFlipSound?.();
                    setSelectedTargetCount(cnt);
                    if (isHost) onUpdateSettings({ targetPlayers: cnt });
                  }}
                  className={`py-2 px-1 text-xs font-extrabold rounded-xl transition-colors cursor-pointer whitespace-nowrap tabular-nums text-center ${
                    isSelected
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-emerald-100/70'
                  }`}
                >
                  {cnt} คน
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Faction Ratio */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 bg-emerald-700 text-white rounded-xl flex items-center justify-center text-sm shrink-0">
              ⚔️
            </span>
            <h2 className="text-sm sm:text-base font-black text-slate-900 tabular-nums">
              สัดส่วน {targetCount} คน
            </h2>
          </div>

          <span className="text-xs sm:text-sm font-extrabold text-slate-700 tabular-nums whitespace-nowrap">
            อัศวิน {matrix.goodCount} · ปีศาจ {matrix.evilCount}
          </span>
        </div>

        {/* Quest Team Sizes */}
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-emerald-900 block">
            จำนวนคนทำภารกิจ 5 รอบ
          </span>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2 text-center text-xs font-mono font-bold">
            {matrix.quests.map((q, idx) => (
              <div
                key={idx}
                className="p-2 bg-white border border-emerald-200 rounded-xl shadow-2xs tabular-nums"
              >
                <div className="text-[10px] text-slate-500">รอบ {idx + 1}</div>
                <div className="text-emerald-950 font-black">{q.teamSize} คน</div>
                {q.requiredFails > 1 && (
                  <div className="text-[10px] text-rose-600 font-extrabold">
                    ({q.requiredFails} Fail)
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Role Mode Switch (Auto vs Manual Physical Selection) */}
      <div className="p-4 sm:p-5 bg-white border border-emerald-200 rounded-3xl space-y-3 shadow-sm">
        <div className="flex items-center gap-2 border-b border-emerald-100 pb-2.5">
          <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-black text-slate-900">วิธีแจกบทบาท</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            disabled={!isHost || isLoading}
            onClick={() => {
              onPlayFlipSound?.();
              onUpdateSettings({ roleMode: 'auto' });
            }}
            className={`p-3.5 rounded-2xl border text-left cursor-pointer ${
              roleMode === 'auto'
                ? 'bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-300/60 shadow-xs'
                : 'bg-slate-50/60 border-slate-200 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-extrabold text-slate-900">
                🎲 สุ่มแจกอัตโนมัติ
              </span>
              {roleMode === 'auto' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-slate-600 leading-snug">
              ระบบสุ่มแจกให้ทุกคน กดค้างบนหน้าจอเพื่อดูการ์ด
            </p>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            disabled={!isHost || isLoading}
            onClick={() => {
              onPlayFlipSound?.();
              onUpdateSettings({ roleMode: 'manual' });
            }}
            className={`p-3.5 rounded-2xl border text-left cursor-pointer ${
              roleMode === 'manual'
                ? 'bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-300/60 shadow-xs'
                : 'bg-slate-50/60 border-slate-200 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-extrabold text-slate-900">
                🃏 เลือกเองตามไพ่จริง
              </span>
              {roleMode === 'manual' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-slate-600 leading-snug">
              ใช้คู่กับไพ่จริงบนโต๊ะ โดยเลือกบทบาทที่หยิบได้
            </p>
          </motion.button>
        </div>
      </div>

      {/* 3. Collapsible 8 Roles Configuration Deck */}
      <div className="p-4 sm:p-5 bg-white border border-emerald-200 rounded-3xl shadow-sm space-y-3">
        {/* Accordion Header Toggle */}
        <button
          type="button"
          onClick={() => {
            onPlayFlipSound?.();
            setIsRolesExpanded((prev) => !prev);
          }}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-emerald-100/90 text-emerald-800 rounded-xl border border-emerald-300 shrink-0">
              <Settings2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-slate-900 group-hover:text-emerald-800 transition-colors leading-snug">
                ตั้งค่าบทบาท (8 ใบ)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums leading-snug">
                เปิด {specialGoodCount + specialEvilCount}/6 พิเศษ ·{' '}
                {isRolesExpanded
                  ? isHost
                    ? 'เลือกเปิด-ปิดบทบาทพิเศษ'
                    : 'โฮสต์เป็นผู้ตั้งค่า'
                  : 'แตะเพื่อตั้งค่า'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-bold text-slate-500 hidden sm:inline">
              {isRolesExpanded ? 'พับ' : 'ตั้งค่า'}
            </span>
            <motion.div
              animate={{ rotate: isRolesExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
              className="w-8 h-8 rounded-full bg-slate-100 group-hover:bg-emerald-100 text-slate-600 group-hover:text-emerald-800 flex items-center justify-center"
            >
              <ChevronDown className="w-4 h-4" />
            </motion.div>
          </div>
        </button>

        {/* Collapsible Content */}
        <AnimatePresence initial={false}>
          {isRolesExpanded && (
            <motion.div
              key="roles-configuration-accordion"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="overflow-hidden pt-3 border-t border-emerald-100"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    key: 'avalon_merlin',
                    name: 'Merlin (เมอร์ลิน)',
                    faction: 'good',
                    isEnabled: enableMerlin,
                    isSpecial: true,
                    onToggle: (val: boolean) => onUpdateSettings({ enableMerlin: val }),
                  },
                  {
                    key: 'avalon_percival',
                    name: 'Percival (เพอร์ซิวาล)',
                    faction: 'good',
                    isEnabled: enablePercival,
                    isSpecial: true,
                    onToggle: (val: boolean) => onUpdateSettings({ enablePercival: val }),
                  },
                  {
                    key: 'avalon_loyal_servant',
                    name: 'Loyal Servant (อัศวินผู้ภักดี)',
                    faction: 'good',
                    count: loyalServantsCount,
                    isSpecial: false,
                  },
                  {
                    key: 'avalon_assassin',
                    name: 'Assassin (มือสังหาร)',
                    faction: 'evil',
                    isEnabled: enableAssassin,
                    isSpecial: true,
                    onToggle: (val: boolean) => onUpdateSettings({ enableAssassin: val }),
                  },
                  {
                    key: 'avalon_morgana',
                    name: 'Morgana (มอร์กาน่า)',
                    faction: 'evil',
                    isEnabled: enableMorgana,
                    isSpecial: true,
                    onToggle: (val: boolean) => onUpdateSettings({ enableMorgana: val }),
                  },
                  {
                    key: 'avalon_mordred',
                    name: 'Mordred (มอร์ดเร็ด)',
                    faction: 'evil',
                    isEnabled: enableMordred,
                    isSpecial: true,
                    onToggle: (val: boolean) => onUpdateSettings({ enableMordred: val }),
                  },
                  {
                    key: 'avalon_oberon',
                    name: 'Oberon (โอเบรอน)',
                    faction: 'evil',
                    isEnabled: enableOberon,
                    isSpecial: true,
                    onToggle: (val: boolean) => onUpdateSettings({ enableOberon: val }),
                  },
                  {
                    key: 'avalon_minion',
                    name: 'Minion of Mordred (สมุนปีศาจ)',
                    faction: 'evil',
                    count: minionsCount,
                    isSpecial: false,
                  },
                ].map((role) => {
                  const isGood = role.faction === 'good';
                  const active = role.isSpecial ? role.isEnabled : true;

                  return (
                    <div
                      key={role.key}
                      className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-2.5 shadow-2xs ${
                        active
                          ? isGood
                            ? 'bg-emerald-50/70 border-emerald-300'
                            : 'bg-rose-50/70 border-rose-300'
                          : 'bg-slate-50/70 border-slate-200 opacity-70'
                      }`}
                    >
                      <div
                        onClick={() => {
                          onPlayFlipSound?.();
                          setDetailRoleKey(role.key);
                        }}
                        className="flex items-center gap-2.5 cursor-pointer min-w-0"
                      >
                        <AvalonRoleIcon roleId={role.key} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">
                            {role.name}
                          </div>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                              isGood
                                ? 'bg-emerald-200 text-emerald-900'
                                : 'bg-rose-200 text-rose-900'
                            }`}
                          >
                            {isGood ? 'ฝ่ายอัศวิน' : 'ฝ่ายปีศาจ'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onPlayFlipSound?.();
                            setDetailRoleKey(role.key);
                          }}
                          className={`p-1.5 text-xs bg-white/80 hover:bg-white rounded-xl border border-slate-200 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs ${
                            isGood ? 'hover:text-emerald-800' : 'hover:text-rose-800'
                          }`}
                          title="ดูข้อมูลและความสามารถ"
                        >
                          <Info
                            className={`w-3.5 h-3.5 ${
                              isGood ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          />
                          <span className="text-[11px] hidden sm:inline font-bold">ข้อมูล</span>
                        </button>

                        {role.isSpecial ? (
                          isHost ? (
                            <input
                              type="checkbox"
                              checked={role.isEnabled}
                              onChange={(e) => role.onToggle?.(e.target.checked)}
                              className={`w-5 h-5 rounded-md cursor-pointer shrink-0 ${
                                isGood
                                  ? 'text-emerald-600 focus:ring-emerald-400'
                                  : 'text-rose-600 focus:ring-rose-400'
                              }`}
                            />
                          ) : (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                role.isEnabled
                                  ? isGood
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {role.isEnabled ? 'เปิด' : 'ปิด'}
                            </span>
                          )
                        ) : (
                          <span
                            className={`px-2.5 py-1 text-xs font-mono font-black rounded-xl border ${
                              isGood
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-rose-100 text-rose-900 border-rose-300'
                            }`}
                          >
                            {role.count} ใบ
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Invite Friends Strip (Top 5 Recent & Frequent + Modal) */}
      {onPullFriend && (
        <CompactLobbyFriendPullBar
          friends={friends}
          seatedPlayerIds={players.map((p) => p.id)}
          maxPlayersReached={players.length >= Math.max(2, Number(currentRoom.maxPlayers) || 10)}
          onPullFriend={onPullFriend}
          onOpenFriendModal={onOpenInviteModal}
          accent="emerald"
          title={`เพื่อนที่แอดแล้ว (${friends.length} คน)`}
        />
      )}

      {/* Same-Room 1-Click Add Friends Strip */}
      <SameRoomQuickFriendBar
        players={players}
        currentUid={currentUid}
        friends={friends}
      />

      {/* 4. Seated Players Grid & Bot Controls */}
      <div className="p-4 sm:p-5 bg-white border border-emerald-200 rounded-3xl space-y-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600 shrink-0" />
            <h3 className="text-sm font-black text-slate-900 tabular-nums">
              ผู้เล่นที่โต๊ะ ({players.length}/{Math.max(2, Number(currentRoom.maxPlayers) || 10)})
            </h3>
          </div>

          {isHost && onAddBot && players.length < Math.max(2, Number(currentRoom.maxPlayers) || 10) && (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              disabled={isLoading}
              onClick={() => {
                onPlayFlipSound?.();
                onAddBot();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-100/90 hover:bg-amber-200 rounded-xl cursor-pointer shadow-2xs"
            >
              <Bot className="w-3.5 h-3.5 text-amber-700" />
              <span>+ เพิ่มบอท</span>
            </motion.button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          <AnimatePresence>
            {players.map((p, idx) => {
              const isPBot = p.id.startsWith('bot_');
              const isPHost = p.id === currentRoom.hostId;

              return (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ delay: idx * 0.04 }}
                  className="p-3 bg-emerald-50/40 border border-emerald-200/80 rounded-2xl flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate flex items-center gap-1">
                      {isPHost && <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />}
                      {isPBot && <Bot className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                      <span className="truncate">{p.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <span>{isPHost ? 'หัวหน้าโต๊ะ' : isPBot ? 'บอท' : 'พร้อม'}</span>
                      <SeatQuickAddFriendButton
                        seatPlayer={p}
                        currentUid={currentUid}
                        friends={friends}
                      />
                    </div>
                  </div>

                  {isHost && !isPHost && onRemovePlayer && (
                    <motion.button
                      whileHover={{ scale: 1.15 }}
                      whileTap={{ scale: 0.9 }}
                      type="button"
                      onClick={() => onRemovePlayer(p.id)}
                      title="ลบผู้เล่นออกจากโต๊ะ"
                      aria-label={`ลบ ${p.name} ออกจากโต๊ะ`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </motion.button>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Start Game Action Bar */}
        {isHost ? (
          <div className="pt-1 space-y-1.5">
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              disabled={isLoading}
              onClick={onStartGame}
              className="w-full min-h-[48px] py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-black text-sm rounded-2xl shadow-md cursor-pointer flex items-center justify-center gap-2 tabular-nums whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>
                {players.length < 5
                  ? 'เริ่มเกมทันที'
                  : roleMode === 'manual'
                  ? 'เลือกบทบาทตามไพ่จริง →'
                  : `เริ่มเกม (${players.length} คน)`}
              </span>
            </motion.button>
            {players.length < 5 && (
              <p className="text-[11px] font-semibold text-emerald-800/80 text-center">
                ระบบจะเติมบอทให้ครบ {Math.max(5, targetCount)} คนอัตโนมัติ
              </p>
            )}
          </div>
        ) : (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center text-xs font-bold text-emerald-900">
            รอหัวหน้าโต๊ะ ({currentRoom.hostName}) กดเริ่มเกม...
          </div>
        )}
      </div>

      {/* Role Detail Modal */}
      <AvalonRoleDetailModal
        isOpen={Boolean(detailRoleKey)}
        onClose={() => setDetailRoleKey(null)}
        roleKey={detailRoleKey}
        isEnabled={
          detailRoleKey === 'avalon_merlin'
            ? enableMerlin
            : detailRoleKey === 'avalon_percival'
            ? enablePercival
            : detailRoleKey === 'avalon_assassin'
            ? enableAssassin
            : detailRoleKey === 'avalon_morgana'
            ? enableMorgana
            : detailRoleKey === 'avalon_mordred'
            ? enableMordred
            : detailRoleKey === 'avalon_oberon'
            ? enableOberon
            : true
        }
        isHost={isHost}
        quantity={
          detailRoleKey === 'avalon_loyal_servant'
            ? loyalServantsCount
            : detailRoleKey === 'avalon_minion'
            ? minionsCount
            : undefined
        }
        onToggleRole={(newVal) => {
          onPlayFlipSound?.();
          if (detailRoleKey === 'avalon_merlin') onUpdateSettings({ enableMerlin: newVal });
          else if (detailRoleKey === 'avalon_percival') onUpdateSettings({ enablePercival: newVal });
          else if (detailRoleKey === 'avalon_assassin') onUpdateSettings({ enableAssassin: newVal });
          else if (detailRoleKey === 'avalon_morgana') onUpdateSettings({ enableMorgana: newVal });
          else if (detailRoleKey === 'avalon_mordred') onUpdateSettings({ enableMordred: newVal });
          else if (detailRoleKey === 'avalon_oberon') onUpdateSettings({ enableOberon: newVal });
        }}
      />
    </div>
  );
};
