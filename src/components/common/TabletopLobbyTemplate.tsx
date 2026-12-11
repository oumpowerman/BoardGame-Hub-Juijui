import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Play,
  QrCode,
  Radio,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import { getPluginBySlug } from '../../config/gameRegistry';
import {
  TabletopGameSlug,
  TabletopShellThemeVariant,
  resolveLobbyThemeStyles,
} from './TabletopShellThemes';

export type { TabletopShellThemeVariant } from './TabletopShellThemes';

export interface TabletopLobbyTemplateProps {
  themeVariant: TabletopShellThemeVariant;
  gameSlug: TabletopGameSlug;
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUser: UserProfile;
  friends: UserProfile[];
  isLoading: boolean;
  minPlayers: number;
  maxPlayers: number;
  /** Optional override allowing Host/iPad to start below `minPlayers` (e.g. Hues & Cues auto-bot fill) */
  allowStartBelowMinPlayers?: boolean;
  startButtonBelowMinLabel?: string;
  /** Optional muted helper note shown directly beneath the Start Game CTA button */
  startButtonHelperText?: string;
  /** Optional override allowing non-host iPad Board to trigger Start Game in lobby */
  canTriggerStart?: boolean;
  isIpadConnected: boolean;
  /** Whether THIS device is currently configured to serve as the iPad Central Board */
  isIpadBoardView?: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  /** Optional legacy props retained as optional for caller compatibility */
  isVoiceEnabled?: boolean;
  isSfxEnabled?: boolean;
  onToggleVoiceEnabled?: () => void;
  onToggleSfxEnabled?: () => void;
  /** Kicker text at top of lobby banner (e.g. "SABOTEUR 2 · 3–10 คน") */
  kickerText: string;
  /** Optional extra metadata segment after kicker (e.g. "เป้าหมาย 25 แต้ม") */
  extraKickerMeta?: string;
  /** Optional legacy header props retained for caller compatibility */
  defaultRoomTitle?: string;
  subtitleText?: string;
  /** Optional legacy guide props retained for caller compatibility (now triggered via sticky top navbar) */
  guideButtonLabel?: string;
  /** Label for the GM Voice & SFX test button */
  testVoiceButtonLabel: string;
  /** Collapsible Rules & GM Voice drawer metadata */
  rulesDrawerTitle?: string;
  rulesDrawerSummary?: string;
  rulesDrawerStatusText?: string;
  rulesDrawerStatusTone?: 'active' | 'neutral';
  /** iPad QR Pairing section copy */
  ipadCardTitle: string;
  ipadCardSubtitle: string;
  ipadCardDescription: string;
  /** Seated players section copy */
  seatedSectionTitle: string;
  friendsInvitePromptText?: string;
  /** Custom avatar badge renderer per seated player (optional) */
  renderPlayerBadge?: (player: FirestorePlayer, index: number) => React.ReactNode;
  /** Custom subtitle per seated player (optional) */
  resolvePlayerSubtitle?: (player: FirestorePlayer, index: number) => string;
  /** Slot for game-specific rule & setting panels */
  renderRuleSettings: () => React.ReactNode;
  /** Start game button text when canStart is true */
  startButtonReadyLabel: string;
  /** Waiting banner text for non-host players */
  waitingForHostText: string;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onOpenGuide?: () => void;
  onOpenIpadModeHere: () => void;
  onExitIpadModeHere?: () => void;
  onTestGmVoice: () => void;
  onToggleSpeakerMode: () => void;
  onInviteFriend: (friendUid: string) => void;
  onAddFriendSeat: (friend: UserProfile) => void;
}

export const TabletopLobbyTemplate: React.FC<TabletopLobbyTemplateProps> = ({
  themeVariant,
  gameSlug,
  room,
  players,
  currentUser,
  friends,
  isLoading,
  minPlayers,
  maxPlayers,
  allowStartBelowMinPlayers = false,
  startButtonBelowMinLabel,
  startButtonHelperText,
  canTriggerStart,
  isIpadConnected,
  isIpadBoardView = false,
  activeSpeakerMode,
  kickerText,
  extraKickerMeta,
  testVoiceButtonLabel,
  rulesDrawerTitle = 'ตั้งค่ากติกา & เสียงพากย์ GM',
  rulesDrawerSummary,
  rulesDrawerStatusText,
  rulesDrawerStatusTone = 'neutral',
  ipadCardTitle,
  ipadCardSubtitle,
  ipadCardDescription,
  seatedSectionTitle,
  friendsInvitePromptText = 'เพื่อนที่พร้อมชวนเข้าโต๊ะ:',
  renderPlayerBadge,
  resolvePlayerSubtitle,
  renderRuleSettings,
  startButtonReadyLabel,
  waitingForHostText,
  onAddBot,
  onRemovePlayer,
  onStartGame,
  onOpenShareModal,
  onOpenIpadModeHere,
  onExitIpadModeHere,
  onTestGmVoice,
  onToggleSpeakerMode,
  onInviteFriend,
  onAddFriendSeat,
}) => {
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);
  const [copiedBoardUrl, setCopiedBoardUrl] = useState(false);
  const [showQrPanel, setShowQrPanel] = useState(true);
  const [isRulesDrawerOpen, setIsRulesDrawerOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const styles = resolveLobbyThemeStyles(
    themeVariant,
    getPluginBySlug(gameSlug)?.lobbyTheme
  );
  const isHost = room.hostId === currentUser.uid;
  const effectiveMaxPlayers = Math.max(2, Number(room.maxPlayers) || maxPlayers);
  const canHostOrIpadStart = canTriggerStart ?? isHost;
  const canStart =
    (allowStartBelowMinPlayers || players.length >= minPlayers) &&
    players.length <= effectiveMaxPlayers;

  const ipadBoardUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?game=${gameSlug}&mode=board&room=${room.roomCode}`
      : '';

  const qrImageUrl = ipadBoardUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
        ipadBoardUrl
      )}`
    : '';

  const handleCopyRoomCode = () => {
    if (!room.roomCode || typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(room.roomCode);
    setCopiedRoomCode(true);
    window.setTimeout(() => setCopiedRoomCode(false), 2400);
  };

  const handleCopyBoardLink = () => {
    if (!ipadBoardUrl || typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(ipadBoardUrl);
    setCopiedBoardUrl(true);
    window.setTimeout(() => setCopiedBoardUrl(false), 2400);
  };

  const seatedIds = new Set(players.map((p) => p.id));
  const availableFriends = friends.filter((f) => !seatedIds.has(f.uid));

  return (
    <div className="space-y-3.5 pb-8">
      {/* 1. Centered Hero Room Code Banner (Cheese Thief Style) */}
      <div
        className={`rounded-3xl border p-4 sm:p-5 text-center shadow-sm space-y-2 ${styles.headerBannerBg}`}
      >
        <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono font-bold uppercase tracking-wider">
          <span className={styles.kickerText}>STEP 1 · {kickerText}</span>
          {extraKickerMeta && (
            <>
              <span className={styles.mutedText} aria-hidden="true">
                ·
              </span>
              <span className={`${styles.mutedText} tabular-nums`}>
                {extraKickerMeta}
              </span>
            </>
          )}
        </div>

        <div
          className={`text-4xl sm:text-5xl font-mono font-black tracking-widest select-all py-0.5 tabular-nums ${styles.headingText}`}
        >
          #{room.roomCode}
        </div>

        <div className="grid grid-cols-2 gap-2 max-w-md mx-auto w-full pt-1">
          <button
            type="button"
            onClick={onOpenShareModal}
            className={`w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap truncate ${styles.shareButton}`}
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">QR ชวนเพื่อน</span>
          </button>

          <button
            type="button"
            onClick={handleCopyRoomCode}
            className={`w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap truncate ${styles.neutralButton}`}
          >
            {copiedRoomCode ? (
              <>
                <Check
                  className={`w-3.5 h-3.5 shrink-0 ${styles.ipadConnectedText}`}
                />
                <span className={`truncate ${styles.ipadConnectedText}`}>
                  คัดลอกแล้ว!
                </span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">คัดลอก #{room.roomCode}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. iPad Central Tabletop Board QR Pairing Card (Open by Default) */}
      <div
        className={`rounded-3xl border p-4 sm:p-5 space-y-3 ${styles.cardBg} ${styles.cardBorder}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 sm:flex-1">
            <div
              className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${styles.ipadIconBox}`}
            >
              <Tablet className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3
                className={`text-sm font-black flex items-center gap-2 ${styles.headingText}`}
              >
                <span className="truncate">{ipadCardTitle}</span>
                {isIpadConnected && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-black shrink-0 ${styles.ipadConnectedText}`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> เชื่อมแล้ว
                  </span>
                )}
              </h3>
              <p className={`text-xs ${styles.mutedText}`}>
                {ipadCardSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowQrPanel((v) => !v)}
            className={`w-full sm:w-auto min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap sm:shrink-0 ${styles.neutralButton}`}
          >
            <QrCode className={`w-4 h-4 ${styles.accentIcon}`} />
            {showQrPanel ? 'ซ่อน QR' : 'แสดง QR'}
          </button>
        </div>

        {isIpadBoardView && (
          <div
            className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs font-bold ${styles.innerSurface} ${styles.ipadConnectedText}`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Tablet className="w-4 h-4 shrink-0" />
              <span>
                เครื่องนี้กำลังใช้โหมดจอกลาง iPad · เมื่อกดเริ่มเกมจะเปิดกระดานกลางเต็มจออัตโนมัติ
              </span>
            </span>
          </div>
        )}

        {showQrPanel && (
          <div className="grid grid-cols-1 sm:grid-cols-[156px_1fr] gap-4 items-center pt-1">
            {qrImageUrl && (
              <div className="bg-white p-2.5 rounded-2xl border border-slate-200 w-[156px] h-[156px] mx-auto sm:mx-0 flex items-center justify-center">
                <img
                  src={qrImageUrl}
                  alt="QR Code เชื่อมจอกลาง iPad"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            <div className="space-y-2.5 min-w-0">
              <p className={`text-xs leading-relaxed ${styles.secondaryText}`}>
                {ipadCardDescription}
              </p>
              <div className="grid grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  onClick={handleCopyBoardLink}
                  className={`w-full min-h-[42px] px-2.5 sm:px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap truncate ${styles.neutralButton}`}
                >
                  {copiedBoardUrl ? (
                    <>
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${styles.ipadConnectedText}`}
                      />
                      <span className="truncate">คัดลอกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">คัดลอกลิงก์ iPad</span>
                    </>
                  )}
                </button>

                {isIpadBoardView && onExitIpadModeHere ? (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onExitIpadModeHere}
                    className={`w-full min-h-[42px] px-2.5 sm:px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap truncate ${styles.activeAudioBtn}`}
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">กลับโหมดมือถือ</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onOpenIpadModeHere}
                    className={`w-full min-h-[42px] px-2.5 sm:px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap truncate ${styles.openIpadHereBtn}`}
                  >
                    <Tablet className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">เปิดจอกลาง iPad</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Collapsible Rules, Settings & GM Voice Drawer (Collapsed by Default, Theme-Aware) */}
      <div
        className={`rounded-3xl border overflow-hidden transition-colors ${styles.cardBg} ${styles.subtleCardBorder}`}
      >
        <button
          type="button"
          onClick={() => setIsRulesDrawerOpen((prev) => !prev)}
          aria-expanded={isRulesDrawerOpen}
          className="w-full min-h-[54px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className={`w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0 ${styles.ipadIconBox}`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className={`text-sm font-black truncate ${styles.headingText}`}>
                {rulesDrawerTitle}
              </div>
              {!isRulesDrawerOpen && rulesDrawerSummary && (
                <div className={`text-xs truncate mt-0.5 ${styles.mutedText}`}>
                  {rulesDrawerSummary}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {rulesDrawerStatusText && (
              <span
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold whitespace-nowrap ${
                  rulesDrawerStatusTone === 'active'
                    ? styles.activeAudioBtn
                    : styles.neutralButton
                }`}
              >
                {rulesDrawerStatusText}
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                styles.mutedText
              } ${isRulesDrawerOpen ? 'rotate-180' : ''}`}
            />
          </div>
        </button>

        <AnimatePresence initial={false}>
          {isRulesDrawerOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.18, ease: 'easeOut' }
              }
              className="overflow-hidden"
            >
              <div
                className={`px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t space-y-3 ${styles.dividerBorder}`}
              >
                {renderRuleSettings()}

                <div
                  className={`pt-2.5 border-t flex flex-wrap items-center gap-2 ${styles.dividerBorder}`}
                >
                  <button
                    type="button"
                    onClick={onTestGmVoice}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap ${styles.testVoiceBtn}`}
                  >
                    <Volume2
                      className={`w-4 h-4 shrink-0 ${styles.testVoiceIcon}`}
                    />
                    {testVoiceButtonLabel}
                  </button>

                  {isIpadConnected && (
                    <button
                      type="button"
                      onClick={onToggleSpeakerMode}
                      className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${styles.neutralButton}`}
                    >
                      <Radio className={`w-4 h-4 shrink-0 ${styles.accentIcon}`} />
                      ลำโพง GM:{' '}
                      {activeSpeakerMode === 'ipad'
                        ? 'จอกลาง iPad'
                        : 'เครื่องโฮสต์'}
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 4. Seated Players & Practice Bot / Friend Invite Card */}
      <div
        className={`rounded-3xl border p-4 sm:p-5 space-y-3 ${styles.cardBg} ${styles.subtleCardBorder}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3
            className={`text-sm font-black flex items-center gap-2 tabular-nums ${styles.headingText}`}
          >
            <Users className={`w-4 h-4 ${styles.accentIcon}`} />
            {seatedSectionTitle} ({players.length}/{effectiveMaxPlayers} คน)
          </h3>

          {isHost && players.length < effectiveMaxPlayers && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onAddBot}
              className={`w-full sm:w-auto min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap ${styles.neutralButton} ${styles.botButtonText}`}
            >
              <Bot className="w-4 h-4" />+ เพิ่มบอทฝึกซ้อม
            </button>
          )}
        </div>

        <div className={`grid gap-2 ${styles.playerGridCols}`}>
          {players.map((p, idx) => {
            const subtitle = resolvePlayerSubtitle
              ? resolvePlayerSubtitle(p, idx)
              : p.isHost
              ? 'โฮสต์ห้อง'
              : p.id.startsWith('bot_')
              ? 'บอท AI ฝึกซ้อม'
              : 'ผู้เล่นพร้อม';

            return (
              <div
                key={p.id}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${styles.innerSurface}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {renderPlayerBadge ? (
                    renderPlayerBadge(p, idx)
                  ) : (
                    <div
                      className={`w-9 h-9 rounded-full border flex items-center justify-center text-xs font-black shrink-0 overflow-hidden ${styles.avatarFallback}`}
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
                  )}

                  <div className="min-w-0">
                    <div
                      className={`text-sm font-bold truncate ${styles.headingText}`}
                    >
                      {p.name}
                    </div>
                    <div className={`text-[11px] truncate ${styles.mutedText}`}>
                      {subtitle}
                    </div>
                  </div>
                </div>

                {isHost && !p.isHost && (
                  <button
                    type="button"
                    onClick={() => onRemovePlayer(p.id)}
                    className={`min-h-[40px] min-w-[40px] rounded-xl hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer shrink-0 ${styles.mutedText}`}
                    aria-label={`ลบ ${p.name} ออกจากโต๊ะ`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {isHost && availableFriends.length > 0 && players.length < effectiveMaxPlayers && (
          <div className={`pt-2 border-t space-y-2 ${styles.dividerBorder}`}>
            <div className={`text-[11px] font-bold ${styles.mutedText}`}>
              {friendsInvitePromptText}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableFriends.slice(0, 6).map((f) => (
                <div
                  key={f.uid}
                  className={`inline-flex items-center gap-1 border rounded-xl pl-2.5 pr-1 py-1 text-xs ${styles.innerSurface}`}
                >
                  <span
                    className={`font-semibold truncate max-w-[100px] ${styles.secondaryText}`}
                  >
                    {f.accountName}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInviteFriend(f.uid)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${styles.inviteBtn}`}
                  >
                    เชิญ
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddFriendSeat(f)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${styles.neutralButton}`}
                  >
                    นั่งเลย
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Start Game CTA or Waiting Banner */}
      {canHostOrIpadStart ? (
        <div className="space-y-1.5">
          <button
            type="button"
            disabled={!canStart || isLoading}
            onClick={onStartGame}
            className={`w-full min-h-[54px] px-4 rounded-2xl disabled:opacity-45 font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer shadow-xl whitespace-nowrap ${styles.ctaButton} ${styles.ctaText}`}
          >
            <Play className="w-5 h-5 fill-current shrink-0" />
            <span className="truncate">
              {!canStart
                ? `ต้องมีผู้เล่นครบ ${minPlayers} คน (${players.length}/${minPlayers})`
                : players.length < minPlayers && startButtonBelowMinLabel
                ? startButtonBelowMinLabel
                : startButtonReadyLabel}
            </span>
          </button>
          {startButtonHelperText && (
            <p className={`text-[11px] font-semibold text-center ${styles.mutedText}`}>
              {startButtonHelperText}
            </p>
          )}
        </div>
      ) : (
        <div
          className={`p-4 rounded-2xl border text-center text-xs font-bold ${styles.waitingBanner}`}
        >
          {waitingForHostText}
        </div>
      )}
    </div>
  );
};
