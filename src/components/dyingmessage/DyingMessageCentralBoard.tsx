import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Box,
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
  Settings,
  Smartphone,
  Tablet,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { DYING_MESSAGE_ROLES } from '../../data/dyingMessageCards';
import { tableAudio } from '../../utils/tableAudio';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import { TabletopAudioControlBar } from '../common/TabletopAudioControlBar';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';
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
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const [showSirenBar, setShowSirenBar] = useState<boolean>(false);
  const [is3DTableMode, setIs3DTableMode] = useState<boolean>(true);
  const [showSettingsMenu, setShowSettingsMenu] = useState<boolean>(false);
  const [show2DDossierOverlay, setShow2DDossierOverlay] =
    useState<boolean>(false);
  const [isRosterExpanded, setIsRosterExpanded] = useState<boolean>(false);
  const [selectedDetectiveId, setSelectedDetectiveId] = useState<string | null>(
    null
  );
  const [isCutsceneActive, setIsCutsceneActive] = useState<boolean>(false);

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

  const has2DDossierAvailable =
    evidenceRounds.length > 0 &&
    (isDayDiscussion || isVoting || isRoundVerdict || isGameOver);

  // Auto-open the circular avatar strip during voting; collapse & clear stale selection after arrest
  useEffect(() => {
    if (isVoting) {
      setIsRosterExpanded(true);
    } else if (isRoundVerdict || isGameOver) {
      setIsRosterExpanded(false);
      setSelectedDetectiveId(null);
    }
  }, [isVoting, isRoundVerdict, isGameOver]);

  // Showcase the 3D table truth reveal first after ArrestVerdictCutscene (never auto-cover 3D table)
  useEffect(() => {
    if (!has2DDossierAvailable) {
      setShow2DDossierOverlay(false);
      return;
    }
    if (isRoundVerdict || isGameOver) {
      setShow2DDossierOverlay(false);
    }
  }, [isRoundVerdict, isGameOver, has2DDossierAvailable]);

  // Manage evidence tab & golden truth spotlight across rounds and Game Over
  useEffect(() => {
    if (evidenceRounds.length === 0) {
      setCardTags({});
      setInspectedCardId(null);
      setFocusedCardId(null);
      setActiveEvidenceTab('latest');
      return;
    }

    if (isGameOver) {
      setActiveEvidenceTab(evidenceRounds.length > 1 ? 'all' : 'latest');
      const latestRound = evidenceRounds[evidenceRounds.length - 1];
      setFocusedCardId(latestRound?.realCardId ?? null);
    } else {
      setActiveEvidenceTab('latest');
      if (isRoundVerdict || isDayDiscussion) {
        setFocusedCardId(null);
      }
    }
  }, [room.id, evidenceRounds.length, isGameOver, isRoundVerdict, isDayDiscussion]);

  const handleEnterUnifiedFullscreen = async () => {
    setShowSettingsMenu(false);
    setIsHudCollapsed(true);
    try {
      if (!document.fullscreenElement) {
        const el = containerRef.current || document.documentElement;
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        }
      }
    } catch {
      // Browser fullscreen optional on iOS Safari; in-app 100% fullscreen still activates
    }
  };

  const handleExitUnifiedFullscreen = async () => {
    setIsHudCollapsed(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if not in native browser fullscreen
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

  const acknowledgedCount = players.filter((p) => p.roleAcknowledged).length;
  const hasUnacknowledgedPlayers = players.some((p) => !p.roleAcknowledged);

  const selectedDetective = useMemo(
    () => players.find((p) => p.id === selectedDetectiveId) || null,
    [players, selectedDetectiveId]
  );

  // Compact 36x36px Circular Avatar Head for 3D Table Mode (Never blocks the 3D scene)
  const renderCircularDetectiveAvatar = (p: FirestorePlayer) => {
    const isAlive = p.dmIsAlive !== false;
    const votesOnPlayer = voteCounts[p.id] || 0;
    const isRevealedKiller = isGameOver && p.id === room.dmKillerId;
    const isSelected = selectedDetectiveId === p.id;

    return (
      <button
        key={p.id}
        type="button"
        onClick={() =>
          setSelectedDetectiveId((prev) => (prev === p.id ? null : p.id))
        }
        title={`${p.name} (${isAlive ? 'นักสืบ' : 'วิญญาณพยาน'})`}
        aria-label={`${p.name} (${isAlive ? 'นักสืบ' : 'วิญญาณพยาน'})`}
        className={`pointer-events-auto relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 text-[11px] font-black shadow-lg ${
          isSelected
            ? 'border-sky-300 bg-sky-400 text-slate-950 ring-2 ring-sky-400/70'
            : isRevealedKiller
            ? 'border-rose-400 bg-rose-600 text-white ring-2 ring-rose-500/70'
            : votesOnPlayer > 0
            ? 'border-rose-400 bg-rose-950 text-rose-100 ring-2 ring-rose-500/60'
            : !isAlive
            ? 'border-purple-400/80 bg-purple-900/95 text-purple-100 opacity-85'
            : 'border-amber-200 bg-amber-400 text-slate-950 hover:border-white'
        }`}
      >
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
          {p.avatarUrl ? (
            <img
              src={p.avatarUrl}
              alt={p.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            p.name.slice(0, 2).toUpperCase()
          )}
        </span>

        {/* Alive / Ghost Status Dot */}
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border border-slate-950 ${
            !isAlive ? 'bg-purple-400' : 'bg-emerald-400'
          }`}
        />

        {/* Vote Count Badge */}
        {votesOnPlayer > 0 && (
          <span className="absolute -top-1.5 -right-1.5 rounded-full border border-slate-950 bg-rose-500 px-1 font-mono text-[9px] font-black text-white shadow tabular-nums">
            {votesOnPlayer}
          </span>
        )}
      </button>
    );
  };

  // Full Card Pill used only inside 2D Case File Mode
  const renderCompactDetectivePill = (p: FirestorePlayer) => {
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
        className={`pointer-events-auto relative flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 shadow-lg ${
          isRevealedKiller
            ? 'border-2 border-rose-400 bg-rose-950/95'
            : !isAlive
            ? 'border-purple-500/60 bg-purple-950/90'
            : votesOnPlayer > 0
            ? 'border-rose-400/80 bg-rose-950/90'
            : 'border-slate-700/85 bg-slate-900/92'
        }`}
      >
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border text-[11px] font-black ${
            !isAlive
              ? 'border-purple-400 bg-purple-800 text-purple-100'
              : 'border-amber-200 bg-amber-400 text-slate-950'
          }`}
        >
          {p.avatarUrl ? (
            <img
              src={p.avatarUrl}
              alt={p.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            p.name.slice(0, 2).toUpperCase()
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="max-w-[115px] truncate text-xs font-black text-white">
              {p.name}
            </span>
            {votesOnPlayer > 0 && (
              <span className="shrink-0 rounded-full bg-rose-500 px-1.5 py-0.2 font-mono text-[9px] font-black text-white tabular-nums">
                🚨 {votesOnPlayer}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {!isAlive ? (
              <span className="text-[10px] font-bold text-purple-300">
                👻 วิญญาณพยาน
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-emerald-300">
                🕵️ นักสืบ
              </span>
            )}
            {roleInfo && (
              <span className="rounded bg-white/15 px-1 py-0.2 text-[9px] font-black text-amber-200">
                {roleInfo.emoji} {roleInfo.nameTh}
              </span>
            )}
            {familyTitle && (
              <span className="max-w-[90px] truncate text-[9px] font-bold text-amber-300">
                · {familyTitle}
              </span>
            )}
          </div>
        </div>

        {isVoting && isAlive && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onResolveAccusationOnBoard(p.id)}
            className="ml-1 flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-2.5 py-1 text-[10px] font-black text-white shadow hover:bg-rose-400 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3 w-3" />
            <span>ชี้จับกุม</span>
          </button>
        )}
      </motion.div>
    );
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[#0d111a] text-slate-100 select-none"
    >
      {/* 1. Single-Row Conflict-Free Top HUD */}
      <AnimatePresence initial={false}>
        {!isHudCollapsed ? (
          <motion.header
            key="dm-hud-expanded"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="relative z-30 flex h-12 w-full shrink-0 items-center justify-between gap-2 border-b border-sky-500/30 bg-[#111726]/95 px-3 sm:px-4"
          >
            {/* Left Zone: Brand, Room Code, Night Number & Countdown (Protected with min-w-0 overflow-hidden) */}
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2 overflow-hidden">
              <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-2 sm:px-2.5 py-1">
                <Tablet className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                <span className="text-xs font-black tracking-wide text-sky-200 whitespace-nowrap">
                  <span className="hidden sm:inline">DYING MESSAGE · </span>#{room.roomCode}
                </span>
              </div>

              <span className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-400/20 px-2 sm:px-2.5 py-0.5 font-mono text-xs font-black text-amber-300 tabular-nums whitespace-nowrap">
                คืนที่ {roundNumber}
              </span>

              {(isDayDiscussion || isVoting) && (
                <span className="flex shrink-0 items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-500/25 px-2 sm:px-2.5 py-0.5 font-mono text-xs font-black text-rose-200 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-rose-400" />
                  {formatTime(debateSecondsLeft)}
                </span>
              )}

              <p className="hidden truncate text-xs font-semibold text-slate-300 xl:block">
                {currentGmScript}
              </p>
            </div>

            {/* Right Zone: Essential Primary Controls + Settings Popover + Single Unified Fullscreen Button */}
            <div className="flex shrink-0 items-center gap-1.5">
              {/* Primary Phase Action CTA */}
              {room.status === 'lobby' && onStartGameFromBoard && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onStartGameFromBoard}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-3 text-xs font-black whitespace-nowrap text-white shadow hover:bg-rose-400 disabled:opacity-50"
                >
                  <span>▶ เริ่มเกม ({players.length} คน)</span>
                </button>
              )}

              {room.status === 'dm_role_deal' &&
                onForceAcknowledgeRoles &&
                hasUnacknowledgedPlayers && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onForceAcknowledgeRoles}
                    className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black whitespace-nowrap text-slate-950 shadow hover:bg-amber-300 disabled:opacity-50"
                  >
                    <span>⚡ ข้ามคนที่ค้าง</span>
                  </button>
                )}

              {isDayDiscussion && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onStartVoting}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-3 text-xs font-black whitespace-nowrap text-white shadow hover:bg-rose-400 disabled:opacity-50"
                >
                  <Gavel className="h-3.5 w-3.5" />
                  <span>เริ่มโหวตชี้ตัว</span>
                </button>
              )}

              {isRoundVerdict && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onContinueNextNight}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-indigo-500 px-3 text-xs font-black whitespace-nowrap text-white shadow hover:bg-indigo-400 disabled:opacity-50"
                >
                  <span>คืนถัดไป</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}

              {isGameOver && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onPlayAgain}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-3 text-xs font-black whitespace-nowrap text-slate-950 shadow hover:bg-emerald-400 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>เปิดคดีใหม่</span>
                </button>
              )}

              {/* Arrest Soundcheck Button — Shown ONLY during Voting Phase (dm_voting) */}
              {isVoting && (
                <button
                  type="button"
                  onClick={() => setShowSirenBar((v) => !v)}
                  aria-label="ซาวด์เช็กจับกุม"
                  title="ซาวด์เช็กจับกุม"
                  className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 sm:px-2.5 text-[11px] font-black whitespace-nowrap ${
                    showSirenBar
                      ? 'border-rose-300 bg-rose-500 text-white'
                      : 'border-rose-400/50 bg-rose-950/80 text-rose-200 hover:bg-rose-900'
                  }`}
                >
                  <span>🚨</span>
                  <span className="hidden md:inline">ซาวด์เช็กจับกุม</span>
                </button>
              )}

              {/* 2D Case File Dossier Drawer Button (when evidence exists in 3D mode) */}
              {is3DTableMode && has2DDossierAvailable && (
                <button
                  type="button"
                  onClick={() => setShow2DDossierOverlay((v) => !v)}
                  aria-label={show2DDossierOverlay ? 'ซ่อนแฟ้มหลักฐาน 2D' : 'เปิดแฟ้มหลักฐาน 2D'}
                  title={show2DDossierOverlay ? 'ซ่อนแฟ้มหลักฐาน 2D' : 'เปิดแฟ้มหลักฐาน 2D'}
                  className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 sm:px-2.5 text-xs font-black whitespace-nowrap ${
                    show2DDossierOverlay
                      ? 'border-amber-300 bg-amber-400 text-slate-950'
                      : 'border-sky-400/50 bg-slate-800 text-sky-200 hover:bg-slate-700'
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {show2DDossierOverlay ? 'ซ่อนแฟ้ม 2D' : 'แฟ้มหลักฐาน 2D'}
                  </span>
                </button>
              )}

              {/* Unified Settings & Audio Popover Trigger */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowSettingsMenu((v) => !v)}
                  aria-label="ตั้งค่าโต๊ะและเสียง"
                  title="ตั้งค่าโต๊ะและเสียง"
                  className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 sm:px-2.5 text-xs font-bold whitespace-nowrap ${
                    showSettingsMenu
                      ? 'border-sky-300 bg-sky-500 text-slate-950 font-black'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">ตั้งค่า</span>
                </button>

                <AnimatePresence>
                  {showSettingsMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowSettingsMenu(false)}
                      />
                      <motion.div
                        key="dm-settings-popover"
                        initial={{ opacity: 0, y: -8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={{ duration: 0.16 }}
                        className="absolute top-10 right-0 z-40 w-[min(20rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-4.5rem)] overflow-y-auto space-y-3 rounded-2xl border border-sky-500/40 bg-[#111726] p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
                      >
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                          <span className="text-xs font-black text-sky-200">
                            ⚙️ ตั้งค่าโต๊ะสืบสวน & เสียงพากย์
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowSettingsMenu(false)}
                            aria-label="ปิดเมนูตั้งค่า"
                            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* 1. 3D vs 2D Table Mode Switch */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold text-slate-400">
                            โหมดการแสดงผลกระดาน
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => setIs3DTableMode(true)}
                              className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-black ${
                                is3DTableMode
                                  ? 'border-sky-300 bg-sky-500 text-slate-950'
                                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <Box className="h-3.5 w-3.5" />
                              <span>โต๊ะ 3D เต็มจอ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIs3DTableMode(false)}
                              className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-black ${
                                !is3DTableMode
                                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              <span>แฟ้มการ์ด 2D</span>
                            </button>
                          </div>
                        </div>

                        {/* 2. Audio & Speaker Controls */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold text-slate-400">
                            เสียงพากย์ GM ภาษาไทย & เอฟเฟกต์
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 p-2">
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
                          </div>
                        </div>

                        {/* 3. QR Share & Switch to Phone View (No duplicate fullscreen button) */}
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setShowSettingsMenu(false);
                              onOpenShareModal();
                            }}
                            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-sky-200 hover:bg-slate-700"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>QR ห้อง</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowSettingsMenu(false);
                              onSwitchToPhoneView();
                            }}
                            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-xs font-black text-slate-950 hover:bg-amber-300"
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            <span>จอมือถือ</span>
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* Single Unified Fullscreen Button at Top-Right */}
              <button
                type="button"
                onClick={() => void handleEnterUnifiedFullscreen()}
                title="ขยายเต็มจอและซ่อนแถบด้านบน"
                aria-label="ขยายเต็มจอ"
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-slate-800 px-2 sm:px-2.5 text-xs font-black whitespace-nowrap text-amber-300 hover:bg-slate-700"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">เต็มจอ</span>
              </button>
            </div>
          </motion.header>
        ) : (
          <motion.div
            key="dm-hud-collapsed"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-2.5 right-2.5 z-30 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => void handleExitUnifiedFullscreen()}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/60 bg-slate-950/92 px-3 text-xs font-black text-amber-300 shadow-lg hover:bg-slate-900 tabular-nums"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>
                ออกจากเต็มจอ · คืนที่ {roundNumber}
                {isDayDiscussion || isVoting
                  ? ` · ${formatTime(debateSecondsLeft)}`
                  : ''}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {needsAudioUnlock && (
        <button
          type="button"
          onClick={onUnlockAndReplay}
          className="z-20 flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300"
        >
          <Volume2 className="h-4 w-4" />
          <span>
            แตะแถบนี้ 1 ครั้งเพื่อเปิดเสียงพากย์ GM ประจำโต๊ะเบาะแสมรณะบน iPad
          </span>
        </button>
      )}

      {/* 2. Main Arena: 100% Fullscreen 3D Table Mode OR 2D Case File Mode */}
      {is3DTableMode ? (
        <main className="relative flex-1 min-h-0 w-full overflow-hidden">
          {/* 100% Fullscreen 3D Crime Table Canvas */}
          <div className="absolute inset-0 h-full w-full">
            <DyingMessageIpad3DArena
              room={room}
              players={players}
              displayedEvidenceRounds={displayedEvidenceRounds}
              cardTags={cardTags}
              isGameOver={isGameOver}
              isPaused={Boolean(
                inspectedCardId || inspectedShowcaseId || isCutsceneActive
              )}
              focusedCardId={focusedCardId}
              topRightOffset={isHudCollapsed}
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

          {/* Floating Overlay A (Top-Left): Default-Collapsed Circular Avatar Strip */}
          <div className="pointer-events-none absolute top-2.5 right-36 sm:right-40 left-3 z-10 flex flex-col items-start gap-2">
            <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
              <button
                type="button"
                onClick={() => {
                  setIsRosterExpanded((v) => {
                    const next = !v;
                    if (!next) setSelectedDetectiveId(null);
                    return next;
                  });
                }}
                className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-sky-400/45 bg-slate-950/92 px-3 text-xs font-black whitespace-nowrap text-sky-200 shadow-lg hover:bg-slate-900"
              >
                <Users className="h-3.5 w-3.5 text-amber-300" />
                <span>นักสืบ ({players.length})</span>
                {isRosterExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {isRosterExpanded &&
                players.map((p) => (
                  <div key={p.id} className="shrink-0">
                    {renderCircularDetectiveAvatar(p)}
                  </div>
                ))}
            </div>

            {/* Compact Popover when tapping a circular detective avatar */}
            <AnimatePresence>
              {isRosterExpanded && selectedDetective && (
                <motion.div
                  key={`detective-detail-${selectedDetective.id}`}
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                  className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-sky-400/50 bg-slate-950/95 px-3 py-1.5 shadow-2xl"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="max-w-[160px] truncate text-xs font-black text-white">
                        {selectedDetective.name}
                      </span>
                      {(voteCounts[selectedDetective.id] || 0) > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 py-0.2 font-mono text-[9px] font-black text-white tabular-nums">
                          🚨 {voteCounts[selectedDetective.id]} โหวต
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-bold text-slate-300">
                      {selectedDetective.dmIsAlive !== false
                        ? '🕵️ นักสืบ/ผู้ต้องสงสัย'
                        : '👻 วิญญาณพยาน'}
                    </div>
                  </div>

                  {isVoting && selectedDetective.dmIsAlive !== false && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => {
                        onResolveAccusationOnBoard(selectedDetective.id);
                        setSelectedDetectiveId(null);
                      }}
                      className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-2.5 py-1 text-[11px] font-black text-white shadow hover:bg-rose-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>ชี้จับกุม</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedDetectiveId(null)}
                    aria-label="ปิดป้ายชื่อนักสืบ"
                    className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {(isVoting || showSirenBar) && (
              <div className="pointer-events-auto w-full max-w-xl">
                <DyingMessageSirenHeartbeatBar
                  isVotingPhase={isVoting}
                  compact
                />
              </div>
            )}
          </div>

          {/* Floating Bottom Stack (2D Dossier Sheet + Phase Status Bar) — Flex-stacked to guarantee zero overlap */}
          <div className="pointer-events-none absolute inset-x-3 top-14 bottom-3 z-20 flex flex-col justify-end gap-2">
            {/* Floating Overlay B: 2D Evidence Dossier Drawer when toggled open */}
            <AnimatePresence>
              {show2DDossierOverlay && has2DDossierAvailable && (
                <motion.div
                  key="dm-floating-2d-dossier"
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 24 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  className="pointer-events-auto mx-auto w-full max-w-5xl min-h-0 max-h-[72%] overflow-y-auto rounded-3xl border-2 border-sky-400/50 bg-[#0d121f]/96 p-3 sm:p-3.5 shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-black text-sky-200">
                      📁{' '}
                      {isGameOver
                        ? 'แฟ้มสรุปคดี & เหรียญรางวัล'
                        : 'แฟ้มเทียบการ์ดเบาะแสมรณะ'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShow2DDossierOverlay(false)}
                      className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-amber-300 hover:bg-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>พับแฟ้ม 2D</span>
                    </button>
                  </div>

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
                    onFocusOn3DTable={(cid) => {
                      setFocusedCardId(cid);
                      setShow2DDossierOverlay(false);
                    }}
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
                </motion.div>
              )}
            </AnimatePresence>

            {/* Floating Overlay C (Bottom-Right Phase Status Card) */}
            <div className="flex shrink-0 justify-end">
              {room.status === 'lobby' && (
                <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/45 bg-slate-950/92 px-4 py-2.5 shadow-2xl">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white sm:text-sm">
                      โต๊ะสืบคดีเบาะแสมรณะ 3D #{room.roomCode} พร้อมแล้ว! (นักสืบ{' '}
                      {players.length} คน)
                    </div>
                    <div className="text-[11px] text-slate-300">
                      แตะโมเดลชแลง สร้อยคอ เสื้อ หรือแว่นขยายบนโต๊ะเพื่อส่อง 360° ได้ทันที
                    </div>
                  </div>
                  {onStartGameFromBoard && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={onStartGameFromBoard}
                      className="shrink-0 cursor-pointer rounded-xl bg-rose-500 px-4 py-2 text-xs font-black text-white shadow hover:bg-rose-400"
                    >
                      ▶ เปิดแฟ้มคดีเริ่มเกม ({players.length} คน)
                    </button>
                  )}
                </div>
              )}

              {room.status === 'dm_role_deal' && (
                <div className="pointer-events-auto space-y-2 rounded-2xl border border-amber-400/55 bg-slate-950/92 px-4 py-2.5 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-black text-white tabular-nums sm:text-sm">
                      กำลังแจกบัตรประจำตัวลับให้นักสืบทุกคน... ({acknowledgedCount}/
                      {players.length} คน)
                    </span>
                    {onForceAcknowledgeRoles && hasUnacknowledgedPlayers && (
                      <button
                        type="button"
                        onClick={onForceAcknowledgeRoles}
                        className="shrink-0 cursor-pointer rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300"
                      >
                        ⚡ ข้ามคนที่ค้าง → เข้าสู่คืนเกิดเหตุ
                      </button>
                    )}
                  </div>
                  <WaitingPlayersNotice
                    theme="dark"
                    compact
                    waitingPlayers={players.filter((p) => !p.roleAcknowledged)}
                    totalCount={players.length}
                    completedLabel="ยืนยันบัตรแล้ว"
                    waitingLabel="เหลือยังไม่กดรับทราบบทบาท"
                  />
                </div>
              )}

              {(room.status === 'dm_night_kill' ||
                room.status === 'dm_victim_clue' ||
                room.status === 'dm_special_roles') && (
                <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-purple-500/55 bg-slate-950/92 px-4 py-2.5 shadow-2xl">
                  <span className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-0.5 font-mono text-[11px] font-black text-slate-950">
                    ⚠️ คืนที่ {roundNumber}
                  </span>
                  <span className="text-xs font-black text-white sm:text-sm">
                    {room.status === 'dm_night_kill'
                      ? 'ไฟดับทั้งห้อง — ฆาตกรเงามืดกำลังเลือกเหยื่อ...'
                      : room.status === 'dm_victim_clue'
                      ? `วิญญาณผู้ตาย (${room.dmVictimName || 'พยาน'}) กำลังวางโทเคนนิ้วชี้บนการ์ดเบาะแส 3D...`
                      : 'สารวัตรสายสืบกำลังตรวจสอบแฟ้มประวัติผู้ต้องสงสัย...'}
                  </span>
                </div>
              )}

              {has2DDossierAvailable && (
                <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-end gap-2 rounded-2xl border border-sky-400/45 bg-slate-950/92 px-3 sm:px-3.5 py-2 shadow-2xl">
                  <span className="text-xs font-bold text-slate-200 leading-snug">
                    {isDayDiscussion
                      ? 'แตะการ์ด 3D บนโต๊ะเพื่อส่องเบาะแส 360°'
                      : isVoting
                      ? 'แตะรูปโปรไฟล์นักสืบด้านบนเพื่อชี้จับกุมได้เลย!'
                      : isRoundVerdict
                      ? `จับผิดคน! (${room.dmLastEliminatedName} เป็นผู้บริสุทธิ์)`
                      : room.winnerTeam === 'dm_civilians'
                      ? `🎉 ปิดคดีสำเร็จ! จับฆาตกร (${room.dmKillerName}) ได้แล้ว! — การ์ดเรืองแสงสีทองคือเบาะแสจริง`
                      : `🗡️ คดีพลิก! ฆาตกร (${room.dmKillerName}) ลอยนวล! — การ์ดเรืองแสงสีทองคือเบาะแสจริง`}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {isGameOver && evidenceRounds.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setActiveEvidenceTab((prev) =>
                            prev === 'all' ? 'latest' : 'all'
                          )
                        }
                        className="flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-purple-400/50 bg-purple-500/20 px-2.5 text-xs font-black whitespace-nowrap text-purple-200 hover:bg-purple-500/30"
                      >
                        <span>
                          {activeEvidenceTab === 'all'
                            ? 'ดูเฉพาะคืนล่าสุด'
                            : `เทียบทุกคืน (${evidenceRounds.length})`}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShow2DDossierOverlay((v) => !v)}
                      className="flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-amber-400/55 bg-amber-400/20 px-2.5 text-xs font-black whitespace-nowrap text-amber-300 hover:bg-amber-400/30"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>
                        {show2DDossierOverlay
                          ? 'ซ่อนแฟ้ม 2D'
                          : isGameOver
                          ? 'เปิดแฟ้มสรุป & เหรียญรางวัล'
                          : 'เปิดแฟ้ม 2D'}
                      </span>
                    </button>

                    {isRoundVerdict && (
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={onContinueNextNight}
                        className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-indigo-500 px-3 text-xs font-black whitespace-nowrap text-white shadow hover:bg-indigo-400 disabled:opacity-50"
                      >
                        <span>คืนถัดไป</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {isGameOver && (
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={onPlayAgain}
                        className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-3 text-xs font-black whitespace-nowrap text-slate-950 shadow hover:bg-emerald-400 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>เปิดคดีใหม่</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      ) : (
        /* 2D Case File Mode Fallback when 3D Table Mode is toggled off */
        <main className="flex-1 min-h-0 space-y-3 overflow-y-auto px-3 py-3 pb-16 sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {players.map((p) => renderCompactDetectivePill(p))}
          </div>

          {(isVoting || showSirenBar) && (
            <div className="mx-auto w-full max-w-3xl">
              <DyingMessageSirenHeartbeatBar isVotingPhase={isVoting} compact />
            </div>
          )}

          {has2DDossierAvailable && (
            <div className="mx-auto w-full max-w-6xl">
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
            </div>
          )}
        </main>
      )}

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

      <DyingMessageCinematicCutscenes
        room={room}
        onActiveChange={setIsCutsceneActive}
      />
    </div>
  );
};
