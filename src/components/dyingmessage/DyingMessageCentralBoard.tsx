import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FolderOpen,
  Gavel,
  Maximize2,
  Minimize2,
  QrCode,
  RotateCcw,
  Skull,
  Smartphone,
  Sparkles,
  Tablet,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  DYING_MESSAGE_ROLES,
  getDyingMessageCardById,
} from '../../data/dyingMessageCards';
import { tableAudio } from '../../utils/tableAudio';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import { TabletopAudioControlBar } from '../common/TabletopAudioControlBar';
import {
  DyingMessageCinematicCutscenes,
  DyingMessageMedalAndPenaltyCard,
  DyingMessageSirenHeartbeatBar,
  getDyingMessageDetectiveFamilyTitle,
} from './DyingMessageFamilyAndCutscenes';
import { DyingMessageEvidenceInspectModal } from './DyingMessageFanDeckHand';
import { DyingMessageIpad3DArena } from './three3d/DyingMessageIpad3DArena';
import { resolveCard3DPropDescriptor } from './three3d/dyingMessage3DModels';

interface DyingMessageCentralBoardProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  isHost: boolean;
  isVoiceEnabled: boolean;
  isSfxEnabled: boolean;
  ttsSnapshot: TtsStatusSnapshot;
  activeSpeakerMode: 'ipad' | 'host';
  isDesignatedSpeaker: boolean;
  currentPhaseTitle: string;
  currentGmScript: string;
  debateSecondsLeft: number;
  isLoading: boolean;
  onToggleVoice: () => void;
  onToggleSfx: () => void;
  onTestVoice: () => void;
  onUnlockAndReplay: () => void;
  onReplayScript: () => void;
  onToggleSpeakerMode: () => void;
  onSwitchToPhoneView: () => void;
  onOpenShareModal: () => void;
  onStartGameFromBoard?: () => void;
  onForceAcknowledgeRoles?: () => void;
  onStartVoting: () => void;
  onResolveAccusationOnBoard: (suspectId: string) => void;
  onContinueNextNight: () => void;
  onPlayAgain: () => void;
}

export const DyingMessageCentralBoard: React.FC<
  DyingMessageCentralBoardProps
> = ({
  room,
  players,
  isVoiceEnabled,
  isSfxEnabled,
  ttsSnapshot,
  activeSpeakerMode,
  isDesignatedSpeaker,
  currentGmScript,
  debateSecondsLeft,
  isLoading,
  onToggleVoice,
  onToggleSfx,
  onUnlockAndReplay,
  onReplayScript,
  onToggleSpeakerMode,
  onSwitchToPhoneView,
  onOpenShareModal,
  onStartGameFromBoard,
  onForceAcknowledgeRoles,
  onStartVoting,
  onResolveAccusationOnBoard,
  onContinueNextNight,
  onPlayAgain,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const [showSirenBar, setShowSirenBar] = useState<boolean>(false);
  const [is3DTableMode, setIs3DTableMode] = useState<boolean>(true);
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);
  const [inspectedRoundNumber, setInspectedRoundNumber] = useState<number>(1);
  const [activeEvidenceTab, setActiveEvidenceTab] = useState<'latest' | 'all' | number>('latest');
  const [cardTags, setCardTags] = useState<
    Record<string, 'likely_real' | 'likely_fake' | null>
  >({});

  const roundNumber = room.dmRoundNumber || 1;
  const evidenceRounds = room.dmEvidenceRounds || [];
  const isGameOver = room.status === 'dm_game_over';
  const isVoting = room.status === 'dm_voting';
  const isRoundVerdict = room.status === 'dm_round_verdict';
  const isDayDiscussion = room.status === 'dm_day_discussion';

  useEffect(() => {
    if (evidenceRounds.length === 0) {
      setCardTags({});
      setInspectedCardId(null);
      setActiveEvidenceTab('latest');
    } else {
      setActiveEvidenceTab('latest');
    }
  }, [room.id, evidenceRounds.length]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const el = containerRef.current || document.documentElement;
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        }
        setIsFullscreen(true);
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (err) {
      console.error('Fullscreen toggle failed:', err);
    }
  };

  const handleTagCard = (
    cardId: string,
    tag: 'likely_real' | 'likely_fake' | null,
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();
    tableAudio.playCardFlip();
    setCardTags((prev) => ({
      ...prev,
      [cardId]: prev[cardId] === tag ? null : tag,
    }));
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const voteCounts: Record<string, number> = {};
  for (const p of players) {
    if (p.dmIsAlive !== false && p.voteTargetId) {
      voteCounts[p.voteTargetId] = (voteCounts[p.voteTargetId] || 0) + 1;
    }
  }

  // Split players into Top & Bottom Detective Perimeter Seats surrounding the Central Evidence Table
  const { topSeats, bottomSeats } = useMemo(() => {
    const half = Math.ceil(players.length / 2);
    return {
      topSeats: players.slice(0, half),
      bottomSeats: players.slice(half),
    };
  }, [players]);

  const displayedEvidenceRounds = useMemo(() => {
    if (evidenceRounds.length === 0) return [];
    if (activeEvidenceTab === 'all') return evidenceRounds;
    if (typeof activeEvidenceTab === 'number') {
      return evidenceRounds.filter((r) => r.roundNumber === activeEvidenceTab);
    }
    return [evidenceRounds[evidenceRounds.length - 1]];
  }, [evidenceRounds, activeEvidenceTab]);

  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  const renderDetectiveSeatBadge = (p: FirestorePlayer) => {
    const isAlive = p.dmIsAlive !== false;
    const votesOnPlayer = voteCounts[p.id] || 0;
    const roleInfo =
      isGameOver && p.role
        ? DYING_MESSAGE_ROLES[p.role as keyof typeof DYING_MESSAGE_ROLES]
        : null;
    const isRevealedKiller = isGameOver && p.id === room.dmKillerId;
    const familyTitle = isGameOver
      ? getDyingMessageDetectiveFamilyTitle(p, room)
      : null;

    return (
      <motion.div
        key={p.id}
        layout
        className={`relative px-3 py-2 rounded-2xl border ${
          is3DTableMode ? '' : 'backdrop-blur-md'
        } flex items-center gap-2.5 min-w-[165px] max-w-[245px] ${
          isRevealedKiller
            ? 'bg-rose-950/90 border-2 border-rose-400 shadow-[0_0_24px_rgba(244,63,94,0.45)]'
            : !isAlive
            ? 'bg-purple-950/75 border-purple-500/60 shadow-[0_0_18px_rgba(168,85,247,0.28)]'
            : votesOnPlayer > 0
            ? 'bg-rose-950/75 border-rose-400/80'
            : 'bg-slate-900/85 border-slate-700/80'
        }`}
      >
        <div
          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black shrink-0 overflow-hidden border ${
            !isAlive
              ? 'bg-purple-800 text-purple-100 border-purple-400'
              : 'bg-amber-400 text-slate-950 border-amber-200'
          }`}
        >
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

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-black text-white truncate">
              {p.name}
            </span>
            {votesOnPlayer > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black font-mono tabular-nums shrink-0">
                🚨 {votesOnPlayer}
              </span>
            )}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            {!isAlive ? (
              <span className="text-[10px] font-bold text-purple-300">
                👻 วิญญาณพยาน
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-emerald-300">
                🕵️ นักสืบ/ผู้ต้องสงสัย
              </span>
            )}
            {roleInfo && (
              <span className="px-1.5 py-0.2 rounded bg-white/15 text-amber-200 text-[9px] font-black">
                {roleInfo.emoji} {roleInfo.nameTh}
              </span>
            )}
          </div>

          {familyTitle && (
            <div className="text-[9px] font-bold text-amber-300 truncate mt-0.5">
              {familyTitle}
            </div>
          )}

          {isVoting && isAlive && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onResolveAccusationOnBoard(p.id)}
              className="mt-1.5 w-full py-1 px-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer shadow"
            >
              <CheckCircle2 className="w-3 h-3" />
              ชี้จับกุมคนนี้
            </button>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[#0d111a] text-slate-100 select-none"
    >
      {/* Collapsible Translucent Minimal Top HUD */}
      <AnimatePresence initial={false}>
        {!isHudCollapsed ? (
          <motion.header
            key="dm-hud-expanded"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className={`h-12 shrink-0 px-3 sm:px-4 border-b border-sky-500/30 ${
              is3DTableMode ? 'bg-[#111726]/95' : 'bg-[#111726]/90 backdrop-blur-md'
            } flex items-center justify-between gap-2 z-20`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/40 shrink-0">
                <Tablet className="w-3.5 h-3.5 text-sky-300" />
                <span className="text-xs font-black text-sky-200 tracking-wide">
                  DYING MESSAGE · #{room.roomCode}
                </span>
              </div>

              <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-300 font-mono text-xs font-black tabular-nums shrink-0">
                คืนที่ {roundNumber}
              </span>

              {(isDayDiscussion || isVoting) && (
                <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-200 font-mono text-xs font-black tabular-nums flex items-center gap-1 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-rose-400" />
                  {formatTime(debateSecondsLeft)}
                </span>
              )}

              <p className="hidden lg:block text-xs font-semibold text-slate-300 truncate">
                {currentGmScript}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIs3DTableMode((v) => !v)}
                className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  is3DTableMode
                    ? 'bg-sky-500 text-slate-950 border-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                    : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
                }`}
                title="สลับโหมดโต๊ะ 3D / แฟ้มการ์ด 2D"
              >
                <Box className="w-3.5 h-3.5" />
                <span>{is3DTableMode ? 'โต๊ะ 3D: เปิด' : 'โต๊ะ 3D: ปิด'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSirenBar((v) => !v)}
                className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  showSirenBar || isVoting
                    ? 'bg-rose-500 text-white border-rose-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-slate-700'
                }`}
              >
                🚨 ซาวด์เช็กจับกุม
              </button>

              <button
                type="button"
                onClick={onOpenShareModal}
                className="h-8 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-200 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">QR</span>
              </button>

              <TabletopAudioControlBar
                tone="dark"
                isVoiceEnabled={isVoiceEnabled}
                onToggleVoice={onToggleVoice}
                isSfxEnabled={isSfxEnabled}
                onToggleSfx={onToggleSfx}
                onReplayGm={onReplayScript}
                showSpeakerToggle
                activeSpeakerMode={activeSpeakerMode}
                onToggleSpeakerMode={onToggleSpeakerMode}
              />

              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="h-8 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-200 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="ขยายเต็มจอ 100%"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">
                  {isFullscreen ? 'ย่อจอ' : 'เต็มจอ 100%'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsHudCollapsed(true)}
                className="h-8 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                ซ่อน HUD
              </button>

              <button
                type="button"
                onClick={onSwitchToPhoneView}
                className="h-8 px-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">จอมือถือ</span>
              </button>
            </div>
          </motion.header>
        ) : (
          <motion.div
            key="dm-hud-collapsed"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-2.5 left-3 z-30 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setIsHudCollapsed(false)}
              className={`h-9 px-3.5 rounded-full bg-slate-900/95 hover:bg-slate-800 border border-amber-400/60 text-amber-300 text-xs font-black flex items-center gap-1.5 shadow-lg ${
                is3DTableMode ? '' : 'backdrop-blur-md'
              } cursor-pointer`}
            >
              <ChevronDown className="w-3.5 h-3.5" />
              แสดง HUD · คืนที่ {roundNumber} · {formatTime(debateSecondsLeft)}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {needsAudioUnlock && (
        <button
          type="button"
          onClick={onUnlockAndReplay}
          className="w-full py-1.5 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-2 shrink-0 cursor-pointer z-20"
        >
          <Volume2 className="w-4 h-4" />
          แตะแถบนี้ 1 ครั้งเพื่อเปิดเสียงพากย์ GM ประจำโต๊ะเบาะแสมรณะบน iPad
        </button>
      )}

      {/* 100% Fullscreen Crime Case File & Evidence Board Arena */}
      <main className="flex-1 min-h-0 flex flex-col justify-between px-3 sm:px-6 py-2.5 gap-2.5 overflow-y-auto">
        {/* TOP PERIMETER: Detective & Ghost Seats */}
        <div className="flex flex-col gap-2 shrink-0">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {topSeats.map(renderDetectiveSeatBadge)}
          </div>

          {(isVoting || showSirenBar) && (
            <div className="max-w-3xl mx-auto w-full">
              <DyingMessageSirenHeartbeatBar isVotingPhase={isVoting} compact />
            </div>
          )}
        </div>

        {/* CENTER 100%: Central Case File & 3D Glowing Evidence Board */}
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center max-w-6xl mx-auto w-full gap-2.5">
          {is3DTableMode && (
            <div className="w-full h-[270px] sm:h-[340px] lg:h-[385px] shrink-0">
              <DyingMessageIpad3DArena
                room={room}
                players={players}
                displayedEvidenceRounds={displayedEvidenceRounds}
                cardTags={cardTags}
                isGameOver={isGameOver}
                isPaused={Boolean(inspectedCardId)}
                onInspectCard={(cid, rNum) => {
                  setInspectedCardId(cid);
                  setInspectedRoundNumber(rNum);
                  tableAudio.playCardFlip();
                }}
                onWebGLError={() => setIs3DTableMode(false)}
              />
            </div>
          )}

          {room.status === 'lobby' && (
            <div className="p-5 rounded-3xl bg-slate-900/90 border-2 border-sky-500/40 text-center space-y-3 max-w-xl w-full shadow-2xl">
              <h3 className="text-lg sm:text-xl font-black text-white">
                โต๊ะสืบคดีเบาะแสมรณะ 3D #{room.roomCode} พร้อมแล้ว! (นักสืบ {players.length} คน)
              </h3>
              <p className="text-xs text-slate-300">
                บนโต๊ะกลางแสดงโมเดล 3D ชแลง สร้อยคอ และเสื้อผ้า เมื่อเริ่มเกมการ์ดทุกใบจะมีโมเดล 3D ของจริงวางอยู่บนการ์ด!
              </p>
              {onStartGameFromBoard && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onStartGameFromBoard}
                  className="px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm shadow-lg cursor-pointer"
                >
                  ▶ เปิดแฟ้มคดีเริ่มเกมทันที ({players.length} คน)
                </button>
              )}
            </div>
          )}

          {room.status === 'dm_role_deal' && (
            <div className="p-5 rounded-3xl bg-slate-900/90 border-2 border-amber-400/50 text-center space-y-3 max-w-xl w-full shadow-2xl">
              <h3 className="text-lg sm:text-xl font-black text-white">
                กำลังแจกบัตรประจำตัวลับให้นักสืบทุกคน... ({players.filter((p) => p.roleAcknowledged).length}/{players.length} คน)
              </h3>
              {onForceAcknowledgeRoles &&
                players.some((p) => !p.roleAcknowledged) && (
                  <button
                    type="button"
                    onClick={onForceAcknowledgeRoles}
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    ⚡ ข้ามคนที่ค้าง → เข้าสู่คืนเกิดเหตุทันที
                  </button>
                )}
            </div>
          )}

          {(room.status === 'dm_night_kill' ||
            room.status === 'dm_victim_clue' ||
            room.status === 'dm_special_roles') && (
            <div className="p-5 rounded-3xl bg-gradient-to-b from-slate-900 via-[#151226] to-slate-950 border-2 border-purple-500/50 text-center space-y-2 max-w-xl w-full shadow-[0_0_50px_rgba(168,85,247,0.25)]">
              <div className="py-1 px-3.5 rounded-full bg-amber-400 text-slate-950 font-mono font-black text-xs inline-block">
                ⚠️ CRIME SCENE IN PROGRESS · คืนที่ {roundNumber}
              </div>
              <h3 className="text-lg sm:text-xl font-black text-white">
                {room.status === 'dm_night_kill'
                  ? 'ไฟดับทั้งห้อง — ฆาตกรเงามืดกำลังเลือกเหยื่อ...'
                  : room.status === 'dm_victim_clue'
                  ? `วิญญาณผู้ตาย (${room.dmVictimName || 'พยาน'}) กำลังวางโทเคนนิ้วชี้ลงบนการ์ดเบาะแสมรณะ 3D...`
                  : 'สารวัตรสายสืบกำลังตรวจสอบแฟ้มประวัติผู้ต้องสงสัย...'}
              </h3>
            </div>
          )}

          {/* CENTRAL CASE FILE & 3D EVIDENCE CARDS BOARD */}
          {evidenceRounds.length > 0 &&
            (isDayDiscussion || isVoting || isRoundVerdict || isGameOver) && (
              <div className="w-full space-y-2.5">
                {/* Case File Control Ribbon */}
                <div className="px-4 py-2 rounded-2xl bg-slate-900/95 border border-sky-500/40 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black">
                      <FolderOpen className="w-3.5 h-3.5" />
                      แฟ้มหลักฐานมรณะ 3D
                    </span>

                    {/* 3D Night Replacement Switcher if multiple nights of clues exist */}
                    {evidenceRounds.length > 1 && (
                      <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                        <button
                          type="button"
                          onClick={() => setActiveEvidenceTab('latest')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                            activeEvidenceTab === 'latest'
                              ? 'bg-purple-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          คืนล่าสุด (#{evidenceRounds[evidenceRounds.length - 1].roundNumber})
                        </button>
                        {evidenceRounds.map((r) => (
                          <button
                            key={r.roundNumber}
                            type="button"
                            onClick={() => setActiveEvidenceTab(r.roundNumber)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                              activeEvidenceTab === r.roundNumber
                                ? 'bg-purple-600 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            คืนที่ {r.roundNumber}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setActiveEvidenceTab('all')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                            activeEvidenceTab === 'all'
                              ? 'bg-purple-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          เทียบทุกคืน
                        </button>
                      </div>
                    )}

                    <span className="text-xs font-bold text-slate-300">
                      {isDayDiscussion
                        ? 'แตะที่การ์ด 3D บนโต๊ะ หรือการ์ดด้านล่างเพื่อส่องหมุนดูโมเดลสิ่งของ 3D 360°!'
                        : isVoting
                        ? 'แตะปุ่ม "ชี้จับกุมคนนี้" ที่ชื่อผู้ต้องสงสัยรอบจอได้เลย!'
                        : isRoundVerdict
                        ? `จับผิดคน! (${room.dmLastEliminatedName} เป็นผู้บริสุทธิ์)`
                        : room.winnerTeam === 'dm_civilians'
                        ? `🎉 ปิดคดีสำเร็จ! จับฆาตกรตัวจริง (${room.dmKillerName}) ได้แล้ว!`
                        : `🗡️ คดีพลิก! ฆาตกรตัวจริงคือ ${room.dmKillerName} ลอยนวล!`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isDayDiscussion && (
                      <button type="button" disabled={isLoading} onClick={onStartVoting} className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow">
                        <Gavel className="w-3.5 h-3.5" /> เริ่มโหวตชี้ตัวคนร้าย
                      </button>
                    )}
                    {isRoundVerdict && (
                      <button type="button" disabled={isLoading} onClick={onContinueNextNight} className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow">
                        <span>เข้าสู่คืนถัดไป (เบาะแสใหม่)</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isGameOver && (
                      <button type="button" disabled={isLoading} onClick={onPlayAgain} className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow">
                        <RotateCcw className="w-3.5 h-3.5" /> เปิดคดีใหม่
                      </button>
                    )}
                  </div>
                </div>

                {/* Evidence Cards Quick-Inspect & Real/Fake Deduction Deck */}
                <div className="space-y-2.5">
                  {displayedEvidenceRounds.map((evRound) => (
                    <motion.div
                      key={evRound.roundNumber}
                      initial={{ rotateX: -25, opacity: 0, y: 14 }}
                      animate={{ rotateX: 0, opacity: 1, y: 0 }}
                      transition={{ type: 'spring', stiffness: 280, damping: 22 }}
                      className="p-3.5 rounded-3xl bg-slate-900/90 border-2 border-purple-500/40 space-y-2.5 shadow-2xl"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-xl bg-purple-500/25 border border-purple-400/50 text-purple-200 text-xs font-black flex items-center gap-1.5">
                            <Skull className="w-3.5 h-3.5 text-purple-300" />
                            เบาะแสมรณะคืนที่ {evRound.roundNumber} จากวิญญาณ: {evRound.victimName}
                          </span>
                          <span className="text-[11px] font-bold text-amber-300/90">
                            🩸 โทเคนนิ้วชี้วิญญาณประทับอยู่บน 1 ใน 3 ใบนี้!
                          </span>
                        </div>
                        {evRound.eliminatedFakeCardId && (
                          <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-xs font-black">
                            🧪 หมอชันสูตรตัดหลักฐานเท็จออกให้แล้ว 1 ใบ!
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {evRound.cardIds.map((cardId, idx) => {
                          const card = getDyingMessageCardById(cardId);
                          if (!card) return null;
                          const propDescriptor = resolveCard3DPropDescriptor(card);
                          const isEliminatedFake = evRound.eliminatedFakeCardId === cardId;
                          const isRealTruthRevealed = isGameOver && evRound.realCardId === cardId;
                          const currentTag = cardTags[cardId];

                          return (
                            <motion.div
                              key={cardId}
                              initial={{ rotateY: 180, opacity: 0, scale: 0.9 }}
                              animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                              whileHover={{ scale: 1.02, y: -3 }}
                              transition={{ type: 'spring', stiffness: 280, damping: 22, delay: idx * 0.08 }}
                              onClick={() => {
                                setInspectedCardId(cardId);
                                setInspectedRoundNumber(evRound.roundNumber);
                                tableAudio.playCardFlip();
                              }}
                              className={`relative rounded-3xl p-3.5 border-2 flex flex-col justify-between cursor-pointer select-none text-slate-900 ${
                                isEliminatedFake
                                  ? 'bg-slate-200 border-rose-400 opacity-65'
                                  : isRealTruthRevealed
                                  ? 'bg-amber-50 border-amber-400 ring-4 ring-amber-400/70 shadow-[0_0_30px_rgba(251,191,36,0.55)]'
                                  : currentTag === 'likely_real'
                                  ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400 shadow-lg'
                                  : currentTag === 'likely_fake'
                                  ? 'bg-rose-50 border-rose-400 opacity-75'
                                  : `${card.pastelBg} ${card.pastelBorder} shadow-lg`
                              }`}
                            >
                              {!isEliminatedFake && (
                                <motion.div
                                  animate={{ y: [0, -3, 0], scale: [1, 1.06, 1] }}
                                  transition={{ duration: 2.1, repeat: Infinity, delay: idx * 0.3 }}
                                  className="absolute -top-3 right-3 px-2.5 py-0.5 rounded-full bg-purple-900 text-purple-100 border border-purple-300 text-[10px] font-black shadow-[0_0_14px_rgba(168,85,247,0.75)] flex items-center gap-1 pointer-events-none"
                                >
                                  <span>{isRealTruthRevealed ? '🩸👆 เบาะแสจริงวิญญาณ!' : '🩸 โทเคนต้องสงสัย'}</span>
                                </motion.div>
                              )}

                              <div className="flex items-start justify-between gap-2 pt-0.5">
                                <div className="flex items-center gap-2">
                                  <span className={`text-3xl sm:text-4xl select-none ${isEliminatedFake ? 'grayscale opacity-60' : ''}`}>
                                    {card.emoji}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-lg bg-slate-900 text-sky-300 text-[10px] font-black">
                                    🧊 {propDescriptor.labelTh}
                                  </span>
                                </div>
                                <span className="text-[11px] font-mono font-bold text-slate-500">
                                  #{idx + 1} · {card.categoryLabel}
                                </span>
                              </div>

                              <div className="space-y-0.5 my-1.5">
                                <h4 className={`text-base sm:text-lg font-black ${isEliminatedFake || currentTag === 'likely_fake' ? 'text-slate-500 line-through' : card.pastelText}`}>
                                  {card.titleTh}
                                </h4>
                                <p className="text-xs text-slate-700 font-semibold leading-snug">{card.subtitleTh}</p>
                              </div>

                              {isEliminatedFake && (
                                <div className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[11px] font-black text-center">
                                  ✗ หมอชันสูตรยืนยัน: ใบนี้ปลอม!
                                </div>
                              )}
                              {isRealTruthRevealed && (
                                <div className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black text-center flex items-center justify-center gap-1">
                                  <Sparkles className="w-3.5 h-3.5" /> เบาะแสจริงที่ผู้ตายชี้ไว้!
                                </div>
                              )}

                              {!isEliminatedFake && !isGameOver && (
                                <div className="flex items-center gap-1.5 pt-2 border-t border-slate-300/60">
                                  <button
                                    type="button"
                                    onClick={(e) => handleTagCard(cardId, 'likely_real', e)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer flex items-center gap-1 ${
                                      currentTag === 'likely_real' ? 'bg-emerald-600 text-white' : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                                    }`}
                                  >
                                    <Check className="w-3 h-3" /> จริง
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => handleTagCard(cardId, 'likely_fake', e)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer flex items-center gap-1 ${
                                      currentTag === 'likely_fake' ? 'bg-rose-600 text-white' : 'bg-rose-100 hover:bg-rose-200 text-rose-900'
                                    }`}
                                  >
                                    <X className="w-3 h-3" /> ปลอม
                                  </button>
                                  <span className="ml-auto px-2 py-1 rounded-lg bg-sky-100 text-sky-900 text-[11px] font-bold flex items-center gap-1">
                                    <ZoomIn className="w-3 h-3" /> ส่อง 3D
                                  </span>
                                </div>
                              )}
                            </motion.div>
                          );
                        })}
                      </div>
                    </motion.div>
                  ))}
                </div>

                {isGameOver && <DyingMessageMedalAndPenaltyCard room={room} players={players} />}
              </div>
            )}
        </div>

        {/* BOTTOM PERIMETER: Detective & Ghost Seats */}
        {bottomSeats.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            {bottomSeats.map(renderDetectiveSeatBadge)}
          </div>
        )}
      </main>

      <DyingMessageEvidenceInspectModal
        inspectedCardId={inspectedCardId}
        inspectedRoundNumber={inspectedRoundNumber}
        evidenceRounds={evidenceRounds}
        cardTags={cardTags}
        isGameOver={isGameOver}
        onClose={() => setInspectedCardId(null)}
        onSelectCardId={(cid) => setInspectedCardId(cid)}
        onTagCard={handleTagCard}
      />

      <DyingMessageCinematicCutscenes room={room} />
    </div>
  );
};
