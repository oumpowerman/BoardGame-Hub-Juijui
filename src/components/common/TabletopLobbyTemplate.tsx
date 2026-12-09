import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Play,
  QrCode,
  Radio,
  Share2,
  Sparkles,
  Tablet,
  Trash2,
  Users,
  Volume2,
  VolumeX,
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
  /** Optional override allowing non-host iPad Board to trigger Start Game in lobby */
  canTriggerStart?: boolean;
  isIpadConnected: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  isVoiceEnabled: boolean;
  isSfxEnabled: boolean;
  onToggleVoiceEnabled: () => void;
  onToggleSfxEnabled: () => void;
  /** Kicker text at top of lobby banner (e.g. "SABOTEUR 2 · 3–10 คน") */
  kickerText: string;
  /** Optional extra metadata segment after room code (e.g. "เป้าหมาย 25 แต้ม") */
  extraKickerMeta?: string;
  /** Fallback room title if room.roomName is empty */
  defaultRoomTitle: string;
  /** Subtitle description under room title */
  subtitleText: string;
  /** Label for the rule guide button */
  guideButtonLabel: string;
  /** Label for the GM Voice & SFX test button */
  testVoiceButtonLabel: string;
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
  onOpenGuide: () => void;
  onOpenIpadModeHere: () => void;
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
  canTriggerStart,
  isIpadConnected,
  activeSpeakerMode,
  isVoiceEnabled,
  isSfxEnabled,
  onToggleVoiceEnabled,
  onToggleSfxEnabled,
  kickerText,
  extraKickerMeta,
  defaultRoomTitle,
  subtitleText,
  guideButtonLabel,
  testVoiceButtonLabel,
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
  onOpenGuide,
  onOpenIpadModeHere,
  onTestGmVoice,
  onToggleSpeakerMode,
  onInviteFriend,
  onAddFriendSeat,
}) => {
  const [copiedBoardUrl, setCopiedBoardUrl] = useState(false);
  const [showQrPanel, setShowQrPanel] = useState(true);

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

  const handleCopyBoardLink = () => {
    if (!ipadBoardUrl || typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(ipadBoardUrl);
    setCopiedBoardUrl(true);
    window.setTimeout(() => setCopiedBoardUrl(false), 2400);
  };

  const seatedIds = new Set(players.map((p) => p.id));
  const availableFriends = friends.filter((f) => !seatedIds.has(f.uid));

  return (
    <div className="space-y-4 pb-8">
      {/* 1. Header Banner & Game-Specific Rule Settings Slot */}
      <div
        className={`rounded-3xl border p-4 sm:p-6 space-y-4 shadow-xl ${styles.headerBannerBg}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-black">
              <span className={`${styles.kickerText} tracking-wide`}>
                {kickerText}
              </span>
              <span className={styles.mutedText} aria-hidden="true">
                ·
              </span>
              <span className={`font-mono tabular-nums ${styles.codeText}`}>
                #{room.roomCode}
              </span>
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
            <h2
              className={`text-lg sm:text-xl font-black truncate ${styles.headingText}`}
            >
              {room.roomName || defaultRoomTitle}
            </h2>
            <p className={`text-xs ${styles.mutedText}`}>{subtitleText}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenGuide}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${styles.neutralButton}`}
            >
              <BookOpen className={`w-4 h-4 ${styles.accentIcon}`} />
              {guideButtonLabel}
            </button>
            <button
              type="button"
              onClick={onOpenShareModal}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${styles.shareButton}`}
            >
              <Share2 className="w-4 h-4" />
              ชวนเพื่อน
            </button>
          </div>
        </div>

        {/* Game-Specific Rules & Toggles Slot */}
        {renderRuleSettings()}

        {/* Unified Audio Channels & Speaker Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTestGmVoice}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap ${styles.testVoiceBtn}`}
            >
              <Volume2 className={`w-4 h-4 ${styles.testVoiceIcon}`} />
              {testVoiceButtonLabel}
            </button>

            <button
              type="button"
              aria-pressed={isVoiceEnabled}
              onClick={onToggleVoiceEnabled}
              className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isVoiceEnabled ? styles.activeAudioBtn : styles.neutralButton
              }`}
            >
              {isVoiceEnabled ? (
                <Volume2 className={`w-3.5 h-3.5 ${styles.accentIcon}`} />
              ) : (
                <VolumeX className={`w-3.5 h-3.5 ${styles.mutedText}`} />
              )}
              เสียงพากย์ GM: {isVoiceEnabled ? 'เปิด' : 'ปิด'}
            </button>

            <button
              type="button"
              aria-pressed={isSfxEnabled}
              onClick={onToggleSfxEnabled}
              className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isSfxEnabled ? styles.activeAudioBtn : styles.neutralButton
              }`}
            >
              <Sparkles
                className={`w-3.5 h-3.5 ${
                  isSfxEnabled ? styles.accentIcon : styles.mutedText
                }`}
              />
              เสียงเอฟเฟกต์ SFX: {isSfxEnabled ? 'เปิด' : 'ปิด'}
            </button>
          </div>

          {isIpadConnected && (
            <button
              type="button"
              onClick={onToggleSpeakerMode}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${styles.neutralButton}`}
            >
              <Radio className={`w-4 h-4 ${styles.accentIcon}`} />
              ลำโพง GM:{' '}
              {activeSpeakerMode === 'ipad' ? 'จอกลาง iPad' : 'เครื่องโฮสต์'}
            </button>
          )}
        </div>
      </div>

      {/* 2. iPad Central Tabletop Board QR Pairing Card */}
      <div
        className={`rounded-3xl border p-4 sm:p-5 space-y-3 ${styles.cardBg} ${styles.cardBorder}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${styles.ipadIconBox}`}
            >
              <Tablet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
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
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${styles.neutralButton}`}
          >
            <QrCode className={`w-4 h-4 ${styles.accentIcon}`} />
            {showQrPanel ? 'ซ่อน QR' : 'แสดง QR'}
          </button>
        </div>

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

            <div className="space-y-2.5">
              <p className={`text-xs leading-relaxed ${styles.secondaryText}`}>
                {ipadCardDescription}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyBoardLink}
                  className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${styles.neutralButton}`}
                >
                  {copiedBoardUrl ? (
                    <>
                      <Check
                        className={`w-3.5 h-3.5 ${styles.ipadConnectedText}`}
                      />
                      คัดลอกลิงก์แล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      คัดลอกลิงก์ iPad
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onOpenIpadModeHere}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${styles.openIpadHereBtn}`}
                >
                  <Tablet className="w-3.5 h-3.5" />
                  เปิดเครื่องนี้เป็นจอกลาง iPad
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Seated Players & Practice Bot / Friend Invite Card */}
      <div
        className={`rounded-3xl border p-4 sm:p-5 space-y-3 ${styles.cardBg} ${styles.subtleCardBorder}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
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
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap ${styles.neutralButton} ${styles.botButtonText}`}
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
        <button
          type="button"
          disabled={!canStart || isLoading}
          onClick={onStartGame}
          className={`w-full min-h-[54px] rounded-2xl disabled:opacity-45 font-black text-base flex items-center justify-center gap-2 cursor-pointer shadow-xl ${styles.ctaButton} ${styles.ctaText}`}
        >
          <Play className="w-5 h-5 fill-current" />
          {!canStart
            ? `ต้องมีผู้เล่นอย่างน้อย ${minPlayers} คน (ตอนนี้ ${players.length}/${minPlayers})`
            : players.length < minPlayers && startButtonBelowMinLabel
            ? startButtonBelowMinLabel
            : startButtonReadyLabel}
        </button>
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
