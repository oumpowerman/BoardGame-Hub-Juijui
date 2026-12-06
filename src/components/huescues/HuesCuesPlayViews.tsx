import React from 'react';
import { ArrowLeft, BookOpen, Smartphone } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { TabletopAudioOrchestratorState } from '../../hooks/useTabletopAudioOrchestrator';
import { TabletopAudioControlBar } from '../common/TabletopAudioControlBar';
import { HuesCuesCentralBoard } from './HuesCuesCentralBoard';
import { HuesCuesPlayerControls } from './HuesCuesPlayerControls';

interface HuesCuesGameplayActions {
  onSelectTile: (
    tileId: string,
    targetPlayerUid?: string,
    source?: 'phone' | 'ipad'
  ) => void | Promise<void>;
  onSelectTargetColor: (tileId: string) => void | Promise<void>;
  onSubmitClue1: (clue1: string) => void | Promise<void>;
  onAdvanceToClue2: () => void | Promise<void>;
  onSubmitClue2: (clue2: string) => void | Promise<void>;
  onCalculateScores: () => void | Promise<unknown>;
  onStartNewRound: () => void | Promise<void>;
}

export interface HuesCuesIpadBoardViewProps extends HuesCuesGameplayActions {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  myUid: string;
  isHost: boolean;
  audio: TabletopAudioOrchestratorState;
  onExitIpadMode: () => void;
  onOpenRuleGuide: () => void;
}

export const HuesCuesIpadBoardView: React.FC<HuesCuesIpadBoardViewProps> = ({
  room,
  players,
  myUid,
  isHost,
  audio,
  onExitIpadMode,
  onOpenRuleGuide,
  onSelectTile,
  onSelectTargetColor,
  onSubmitClue1,
  onAdvanceToClue2,
  onSubmitClue2,
  onCalculateScores,
  onStartNewRound,
}) => {
  const guessesMap = room.hcGuesses || {};
  const myGuess = guessesMap[myUid];
  const canInteractWithGrid =
    room.status === 'hc_guess_1' || room.status === 'hc_guess_2';

  return (
    <div className="min-h-dvh bg-[#FFFDF9] text-slate-900">
      <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-4 py-3 sm:py-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-pink-200 shadow-2xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExitIpadMode}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 font-bold text-xs rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <Smartphone className="w-3.5 h-3.5" />
              <span>สลับเป็นโหมดมือถือ</span>
            </button>
            <span className="text-xs font-mono font-extrabold text-pink-800 tabular-nums">
              ห้อง #{room.roomCode} · กระดานกลาง iPad
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <TabletopAudioControlBar
              isVoiceEnabled={audio.isVoiceEnabled}
              onToggleVoice={() => audio.setIsVoiceEnabled(!audio.isVoiceEnabled)}
              isSfxEnabled={audio.isSfxEnabled}
              onToggleSfx={() => audio.setIsSfxEnabled(!audio.isSfxEnabled)}
              onReplayGm={audio.replayCurrentAnnouncement}
              showSpeakerToggle={Boolean(room.hcIpadConnected)}
              activeSpeakerMode={audio.activeSpeakerMode}
              onToggleSpeakerMode={() => void audio.toggleSpeakerMode()}
              tone="light"
              size="sm"
              showLabels="responsive"
            />
            <button
              type="button"
              onClick={onOpenRuleGuide}
              className="h-9 px-3 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-pink-600" />
              <span className="hidden sm:inline">กติกา</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start w-full">
          <div className="lg:col-span-8 xl:col-span-9 w-full">
            <HuesCuesCentralBoard
              onSelectTile={onSelectTile}
              guesses={guessesMap}
              players={players}
              clueGiverId={room.hcClueGiverId}
              myUid={myUid}
              mySelectedTileId={myGuess?.tileId}
              secretTileId={room.hcSecretTileId}
              showSecret={room.status === 'hc_scoring'}
              isClueGiver={false}
              isIpadMode={true}
              canInteract={canInteractWithGrid}
            />
          </div>

          <div className="lg:col-span-4 xl:col-span-3 w-full">
            <HuesCuesPlayerControls
              room={room}
              players={players}
              myUid={myUid}
              isIpadMode={true}
              onSelectTargetColor={onSelectTargetColor}
              onSubmitClue1={onSubmitClue1}
              onAdvanceToClue2={onAdvanceToClue2}
              onSubmitClue2={onSubmitClue2}
              onCalculateScores={onCalculateScores}
              onStartNewRound={onStartNewRound}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export interface HuesCuesMobileControllerViewProps
  extends HuesCuesGameplayActions {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  myUid: string;
}

export const HuesCuesMobileControllerView: React.FC<
  HuesCuesMobileControllerViewProps
> = ({
  room,
  players,
  myUid,
  onSelectTile,
  onSelectTargetColor,
  onSubmitClue1,
  onAdvanceToClue2,
  onSubmitClue2,
  onCalculateScores,
  onStartNewRound,
}) => {
  const guessesMap = room.hcGuesses || {};
  const myGuess = guessesMap[myUid];
  const isClueGiver = room.hcClueGiverId === myUid;
  const canInteractWithGrid =
    room.status === 'hc_guess_1' || room.status === 'hc_guess_2';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start pb-8">
      <div className="w-full">
        <HuesCuesCentralBoard
          onSelectTile={onSelectTile}
          guesses={guessesMap}
          players={players}
          clueGiverId={room.hcClueGiverId}
          myUid={myUid}
          mySelectedTileId={myGuess?.tileId}
          secretTileId={room.hcSecretTileId}
          showSecret={room.status === 'hc_scoring'}
          isClueGiver={isClueGiver}
          isIpadMode={false}
          canInteract={canInteractWithGrid}
        />
      </div>

      <div className="w-full">
        <HuesCuesPlayerControls
          room={room}
          players={players}
          myUid={myUid}
          isIpadMode={false}
          onSelectTargetColor={onSelectTargetColor}
          onSubmitClue1={onSubmitClue1}
          onAdvanceToClue2={onAdvanceToClue2}
          onSubmitClue2={onSubmitClue2}
          onCalculateScores={onCalculateScores}
          onStartNewRound={onStartNewRound}
        />
      </div>
    </div>
  );
};
