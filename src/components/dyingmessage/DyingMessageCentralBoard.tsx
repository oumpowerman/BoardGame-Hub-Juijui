import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Maximize2,
  Minimize2,
  QrCode,
  Smartphone,
  Tablet,
  Volume2,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { DYING_MESSAGE_ROLES } from '../../data/dyingMessageCards';
import { tableAudio } from '../../utils/tableAudio';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import { TabletopAudioControlBar } from '../common/TabletopAudioControlBar';
import {
  DyingMessageCinematicCutscenes,
  DyingMessageSirenHeartbeatBar,
  getDyingMessageDetectiveFamilyTitle,
} from './DyingMessageFamilyAndCutscenes';
import { DyingMessageEvidenceInspectModal } from './DyingMessageFanDeckHand';
import { DyingMessageEvidenceDeckPanel } from './DyingMessageEvidenceDeckPanel';
import { DyingMessageIpad3DArena } from './three3d/DyingMessageIpad3DArena';
import { ShowcasePropId } from './three3d/dyingMessageShowcaseProps';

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
  const [inspectedShowcaseId, setInspectedShowcaseId] =
    useState<ShowcasePropId | null>(null);
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null);
  const [activeEvidenceTab, setActiveEvidenceTab] = useState<
    'latest' | 'all' | number
  >('latest');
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
      setFocusedCardId(null);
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
                isPaused={Boolean(inspectedCardId || inspectedShowcaseId)}
                focusedCardId={focusedCardId}
                onInspectCard={(cid, rNum) => {
                  setInspectedShowcaseId(null);
                  setFocusedCardId(cid);
                  setInspectedCardId(cid);
                  setInspectedRoundNumber(rNum);
                  tableAudio.playCardFlip();
                }}
                onInspectShowcaseProp={(propId) => {
                  setInspectedCardId(null);
                  setInspectedShowcaseId(propId);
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
                ลากนิ้วหมุนโต๊ะ 360° ก้มเงย ซูม หรือแตะที่โมเดล 3D ชแลง สร้อยคอ เสื้อ และแว่นขยายบนโต๊ะเพื่อเปิดส่อง 360° ได้ทันที!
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
              <DyingMessageEvidenceDeckPanel
                room={room}
                players={players}
                evidenceRounds={evidenceRounds}
                displayedEvidenceRounds={displayedEvidenceRounds}
                activeEvidenceTab={activeEvidenceTab}
                onChangeEvidenceTab={setActiveEvidenceTab}
                cardTags={cardTags}
                focusedCardId={focusedCardId}
                isDayDiscussion={isDayDiscussion}
                isVoting={isVoting}
                isRoundVerdict={isRoundVerdict}
                isGameOver={isGameOver}
                isLoading={isLoading}
                onFocusCard={setFocusedCardId}
                onInspectCard={(cid, rNum) => {
                  setInspectedShowcaseId(null);
                  setFocusedCardId(cid);
                  setInspectedCardId(cid);
                  setInspectedRoundNumber(rNum);
                  tableAudio.playCardFlip();
                }}
                onTagCard={handleTagCard}
                onStartVoting={onStartVoting}
                onContinueNextNight={onContinueNextNight}
                onPlayAgain={onPlayAgain}
              />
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
        inspectedShowcaseId={inspectedShowcaseId}
        evidenceRounds={evidenceRounds}
        cardTags={cardTags}
        isGameOver={isGameOver}
        onClose={() => {
          setInspectedCardId(null);
          setInspectedShowcaseId(null);
        }}
        onSelectCardId={(cid) => {
          setInspectedCardId(cid);
          setFocusedCardId(cid);
        }}
        onSelectShowcaseId={(sid) => setInspectedShowcaseId(sid)}
        onTagCard={handleTagCard}
      />

      <DyingMessageCinematicCutscenes room={room} />
    </div>
  );
};
