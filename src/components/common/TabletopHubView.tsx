import React from 'react';
import { AlertCircle, ArrowLeft, BookOpen, Tablet, X } from 'lucide-react';
import { GameHubScreen } from './GameHubScreen';
import { GameSceneTransition } from '../transitions/GameSceneTransition';
import { FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import { GameHubTheme } from '../../config/games/pluginTypes';
import { TabletopGameSlug } from './TabletopShellThemes';
import type { TabletopHubConfig } from './TabletopGameShell';

export interface TabletopHubViewProps {
  gameSlug: TabletopGameSlug;
  hubTheme?: GameHubTheme;
  hubConfig: TabletopHubConfig;
  gameRooms: FirestoreRoom[];
  currentUid: string;
  friends: UserProfile[];
  quickJoinCode: string;
  isLoading: boolean;
  isCodeInputError: boolean;
  supportsIpadBoard: boolean;
  errorMessage: string | null;
  fullRoomFallbackCode: string | null;
  isGuideModalOpen: boolean;
  transitionProps: React.ComponentProps<typeof GameSceneTransition>;
  onBackToCatalog: () => void;
  onOpenGuideModal: () => void;
  onCloseGuideModal: () => void;
  onDismissError: () => void;
  onQuickJoinCodeChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinByCode: (code: string) => void;
  onJoinAsIpadBoard?: (code: string) => void;
  onSelectAndJoinRoom: (room: FirestoreRoom) => void;
  onDeleteRoom: (roomId: string, e: React.MouseEvent) => Promise<void>;
  onOpenFriendModal: () => void;
  renderGuideModal: (props: {
    isOpen: boolean;
    onClose: () => void;
  }) => React.ReactNode;
}

export const TabletopHubView: React.FC<TabletopHubViewProps> = ({
  gameSlug,
  hubTheme,
  hubConfig,
  gameRooms,
  currentUid,
  friends,
  quickJoinCode,
  isLoading,
  isCodeInputError,
  supportsIpadBoard,
  errorMessage,
  fullRoomFallbackCode,
  isGuideModalOpen,
  transitionProps,
  onBackToCatalog,
  onOpenGuideModal,
  onCloseGuideModal,
  onDismissError,
  onQuickJoinCodeChange,
  onCreateRoom,
  onJoinByCode,
  onJoinAsIpadBoard,
  onSelectAndJoinRoom,
  onDeleteRoom,
  onOpenFriendModal,
  renderGuideModal,
}) => {
  return (
    <div className={`min-h-dvh w-full ${hubTheme?.pageBg || ''}`}>
      <header
        className={`sticky top-0 z-30 w-full backdrop-blur-md border-b px-4 sm:px-6 py-2.5 ${
          hubTheme?.headerBg || 'bg-[#FAF7F2]/92 border-stone-200/75'
        }`}
      >
        <div className="w-full max-w-2xl mx-auto flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToCatalog}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              hubTheme?.backBtn || 'bg-amber-100 hover:bg-amber-200 text-amber-950'
            }`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>กลับหน้ารวมบอร์ดเกม</span>
          </button>
          <button
            type="button"
            onClick={onOpenGuideModal}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer min-w-0 max-w-[54%] sm:max-w-none ${
              hubTheme?.guideBtn ||
              'bg-white hover:bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <BookOpen
              className={`w-4 h-4 shrink-0 ${
                hubTheme?.guideBtnIcon || 'text-amber-600'
              }`}
            />
            <span className="truncate">{hubConfig.guideButtonLabel}</span>
          </button>
        </div>
      </header>

      <div className="w-full max-w-4xl mx-auto min-w-0 box-border px-4 sm:px-6 py-4 sm:py-6 space-y-3">
        {errorMessage && (
          <div
            className={`w-full max-w-2xl mx-auto p-3.5 rounded-2xl border text-xs font-bold space-y-2.5 min-w-0 ${
              hubTheme?.pageBg
                ? 'bg-rose-950/90 border-rose-500/70 text-rose-100'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="flex items-center gap-2 min-w-0">
                <AlertCircle
                  className={`w-4 h-4 shrink-0 ${
                    hubTheme?.pageBg ? 'text-rose-400' : 'text-rose-600'
                  }`}
                />
                <span className="break-words">{errorMessage}</span>
              </span>
              <button
                type="button"
                onClick={onDismissError}
                className="p-1 cursor-pointer shrink-0"
                aria-label="ปิดข้อผิดพลาด"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {supportsIpadBoard && fullRoomFallbackCode && onJoinAsIpadBoard && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => onJoinAsIpadBoard(fullRoomFallbackCode)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-200 font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <Tablet className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  กำลังใช้ iPad อยู่ใช่ไหม? กดที่นี่เพื่อเข้าเป็นจอกลางแทน (ไม่นับที่นั่งผู้เล่น)
                </span>
              </button>
            )}
          </div>
        )}

        <GameHubScreen
          variant={gameSlug}
          emoji={hubConfig.emoji}
          tagText={hubConfig.tagText}
          title={hubConfig.title}
          description={hubConfig.description}
          createButtonLabel={hubConfig.createButtonLabel}
          activeRoomsTitle={hubConfig.activeRoomsTitle}
          emptyRoomsTitle={hubConfig.emptyRoomsTitle}
          emptyRoomsSubtitle={hubConfig.emptyRoomsSubtitle}
          rooms={gameRooms}
          phaseLabels={hubConfig.phaseLabels}
          currentUid={currentUid}
          friends={friends}
          quickJoinCode={quickJoinCode}
          isLoading={isLoading}
          isCodeInputError={isCodeInputError}
          supportsIpadBoard={supportsIpadBoard}
          onQuickJoinCodeChange={onQuickJoinCodeChange}
          onCreateRoom={onCreateRoom}
          onJoinByCode={onJoinByCode}
          onJoinAsIpadBoard={onJoinAsIpadBoard}
          onSelectAndJoinRoom={onSelectAndJoinRoom}
          onDeleteRoom={onDeleteRoom}
          onOpenFriendModal={onOpenFriendModal}
        />

        {renderGuideModal({
          isOpen: isGuideModalOpen,
          onClose: onCloseGuideModal,
        })}
        <GameSceneTransition {...transitionProps} />
      </div>
    </div>
  );
};
