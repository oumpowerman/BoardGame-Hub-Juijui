import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import { DyingMessageCinematicCutscenes } from './DyingMessageFamilyAndCutscenes';
import { DyingMessageEvidenceInspectModal } from './DyingMessageFanDeckHand';
import { DyingMessageEvidenceDeckPanel } from './DyingMessageEvidenceDeckPanel';
import { DyingMessageIpad3DArena } from './three3d/DyingMessageIpad3DArena';
import { ShowcasePropId } from './three3d/dyingMessageShowcaseProps';
import { DyingMessageCentralHeader } from './centralboard/DyingMessageCentralHeader';
import { DyingMessageDetectiveRoster } from './centralboard/DyingMessageDetectiveRoster';
import { DyingMessageBottomOverlays } from './centralboard/DyingMessageBottomOverlays';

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

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[#0d111a] text-slate-100 select-none"
    >
      <DyingMessageCentralHeader
        room={room}
        playersCount={players.length}
        roundNumber={roundNumber}
        formattedDebateTime={formatTime(debateSecondsLeft)}
        currentGmScript={currentGmScript}
        isHudCollapsed={isHudCollapsed}
        is3DTableMode={is3DTableMode}
        isDayDiscussion={isDayDiscussion}
        isVoting={isVoting}
        isRoundVerdict={isRoundVerdict}
        isGameOver={isGameOver}
        isLoading={isLoading}
        hasUnacknowledgedPlayers={hasUnacknowledgedPlayers}
        has2DDossierAvailable={has2DDossierAvailable}
        showSirenBar={showSirenBar}
        show2DDossierOverlay={show2DDossierOverlay}
        showSettingsMenu={showSettingsMenu}
        needsAudioUnlock={needsAudioUnlock}
        isVoiceEnabled={isVoiceEnabled}
        isSfxEnabled={isSfxEnabled}
        activeSpeakerMode={activeSpeakerMode}
        onSetIs3DTableMode={setIs3DTableMode}
        onToggleSirenBar={() => setShowSirenBar((v) => !v)}
        onToggle2DDossier={() => setShow2DDossierOverlay((v) => !v)}
        onSetShowSettingsMenu={setShowSettingsMenu}
        onEnterUnifiedFullscreen={() => void handleEnterUnifiedFullscreen()}
        onExitUnifiedFullscreen={() => void handleExitUnifiedFullscreen()}
        onToggleVoice={onToggleVoice}
        onToggleSfx={onToggleSfx}
        onReplayScript={onReplayScript}
        onUnlockAndReplay={onUnlockAndReplay}
        onToggleSpeakerMode={onToggleSpeakerMode}
        onOpenShareModal={onOpenShareModal}
        onSwitchToPhoneView={onSwitchToPhoneView}
        onStartGameFromBoard={onStartGameFromBoard}
        onForceAcknowledgeRoles={onForceAcknowledgeRoles}
        onStartVoting={onStartVoting}
        onContinueNextNight={onContinueNextNight}
        onPlayAgain={onPlayAgain}
      />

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

          <DyingMessageDetectiveRoster
            mode="3d"
            room={room}
            players={players}
            voteCounts={voteCounts}
            isVoting={isVoting}
            isGameOver={isGameOver}
            isLoading={isLoading}
            showSirenBar={showSirenBar}
            isRosterExpanded={isRosterExpanded}
            selectedDetectiveId={selectedDetectiveId}
            selectedDetective={selectedDetective}
            onToggleRoster={() => {
              setIsRosterExpanded((v) => {
                const next = !v;
                if (!next) setSelectedDetectiveId(null);
                return next;
              });
            }}
            onSelectDetective={setSelectedDetectiveId}
            onResolveAccusationOnBoard={onResolveAccusationOnBoard}
          />

          <DyingMessageBottomOverlays
            room={room}
            players={players}
            roundNumber={roundNumber}
            evidenceRounds={evidenceRounds}
            displayedEvidenceRounds={displayedEvidenceRounds}
            activeEvidenceTab={activeEvidenceTab}
            cardTags={cardTags}
            focusedCardId={focusedCardId}
            has2DDossierAvailable={has2DDossierAvailable}
            show2DDossierOverlay={show2DDossierOverlay}
            isDayDiscussion={isDayDiscussion}
            isVoting={isVoting}
            isRoundVerdict={isRoundVerdict}
            isGameOver={isGameOver}
            isLoading={isLoading}
            acknowledgedCount={acknowledgedCount}
            hasUnacknowledgedPlayers={hasUnacknowledgedPlayers}
            onChangeEvidenceTab={setActiveEvidenceTab}
            onClose2DDossier={() => setShow2DDossierOverlay(false)}
            onToggle2DDossier={() => setShow2DDossierOverlay((v) => !v)}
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
            onStartGameFromBoard={onStartGameFromBoard}
            onForceAcknowledgeRoles={onForceAcknowledgeRoles}
            onStartVoting={onStartVoting}
            onContinueNextNight={onContinueNextNight}
            onPlayAgain={onPlayAgain}
          />
        </main>
      ) : (
        /* 2D Case File Mode Fallback when 3D Table Mode is toggled off */
        <main className="flex-1 min-h-0 space-y-3 overflow-y-auto px-3 py-3 pb-16 sm:px-6">
          <DyingMessageDetectiveRoster
            mode="2d"
            room={room}
            players={players}
            voteCounts={voteCounts}
            isVoting={isVoting}
            isGameOver={isGameOver}
            isLoading={isLoading}
            showSirenBar={showSirenBar}
            isRosterExpanded={isRosterExpanded}
            selectedDetectiveId={selectedDetectiveId}
            selectedDetective={selectedDetective}
            onToggleRoster={() => {
              setIsRosterExpanded((v) => {
                const next = !v;
                if (!next) setSelectedDetectiveId(null);
                return next;
              });
            }}
            onSelectDetective={setSelectedDetectiveId}
            onResolveAccusationOnBoard={onResolveAccusationOnBoard}
          />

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
