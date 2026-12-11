import React from 'react';
import { FirestoreRoom } from '../../firebase/tableService';
import { RoomInviteDoc, UserProfile } from '../../firebase/userService';
import { PlayableGameSlug } from '../gameSlugs';
import {
  LobbyThemeStyles,
  ShellThemeTokens,
} from '../../components/common/TabletopShellThemes';

export type GameScreenSectionId = `${PlayableGameSlug}-screen`;

export interface GameScreenHostProps {
  currentUser: UserProfile;
  friends: UserProfile[];
  pendingFriendRequestsCount: number;
  roomInvites: RoomInviteDoc[];
  rooms: FirestoreRoom[];
  initialRoomCode: string;
  initialBoardMode?: boolean;
  onBackToCatalog: () => void;
  onOpenFriendModal: () => void;
  onActiveRoomChange: (room: FirestoreRoom | null) => void;
  onIpadBoardModeChange: (isIpadBoard: boolean) => void;
  onInviteFriendToRoom: (
    room: FirestoreRoom,
    friend: UserProfile
  ) => Promise<void>;
}

export interface GameTransitionPalette {
  backdrop: string;
  cardBorder: string;
  cardShadow: string;
  emblemBg: string;
  emblemBorder: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  accentIconText: string;
  progressTrack: string;
  progressFill: string;
  buttonBg: string;
  buttonText: string;
  emoji: string;
  gameNameTh: string;
  tagLabel: string;
}

export interface GameHubTheme {
  heroCard: string;
  heroIconBg: string;
  badge: string;
  primaryBtn: string;
  dividerLine: string;
  inputBorder: string;
  inputIcon: string;
  joinBtn: string;
  tableCardBorder: string;
  tableHeaderBorder: string;
  emptyBox: string;
  divideLine: string;
  rowHover: string;
  roomCodeBadge: string;
  enterTableBtn: string;
  friendRow: string;
  addFriendBtn: string;
  // Optional dark/custom hub surface & typography overrides
  pageBg?: string;
  headerBg?: string;
  backBtn?: string;
  guideBtn?: string;
  guideBtnIcon?: string;
  titleText?: string;
  descriptionText?: string;
  dividerText?: string;
  mutedText?: string;
  inputBg?: string;
  inputText?: string;
  joinBtnDisabled?: string;
  ipadJoinBtn?: string;
  ipadJoinIcon?: string;
  tableCardBg?: string;
  tableTitleText?: string;
  tableSubtitleText?: string;
  tableEmptyTitleText?: string;
  tableEmptySubText?: string;
  tableRowTitleText?: string;
  tableRowMetaText?: string;
  tableHostText?: string;
  playerCountBadge?: string;
  friendsCardClass?: string;
  friendsTitleText?: string;
  friendsMutedText?: string;
  friendsIconClass?: string;
  friendsSecondaryBtn?: string;
  friendsManageLink?: string;
  friendsEmptyBox?: string;
  friendsAvatarFallback?: string;
  friendsReadyText?: string;
  friendsAllBtn?: string;
}

export interface GamePluginManifest {
  /** Display sort priority in Navbar, Catalog, Leaderboard, and Footer (lower = first). */
  order: number;
  slug: PlayableGameSlug;
  sectionId: GameScreenSectionId;
  emoji: string;
  navTitle: string;
  mobileTitle: string;
  shortName: string;
  shortLabel: string;
  playerRangeLabel: string;
  navSubtitle: string;
  mobileSubtitle: string;
  supportsIpadBoard: boolean;
  supportsLiveRooms: boolean;
  reconnectUseRoomId?: boolean;
  staticLiveBadgeText?: string;
  // Navbar styling
  navRowHoverClass: string;
  navIconClass: string;
  navRangeClass: string;
  navBadgeClass: string;
  mobileRowClass: string;
  mobileBadgeClass: string;
  // Catalog styling
  catalogCardBorderClass: string;
  catalogBannerText?: string;
  catalogBannerClass?: string;
  catalogLiveCountPrefix?: string;
  catalogLiveCountColorClass?: string;
  catalogCtaLabel: string;
  catalogCtaClass: string;
  // Leaderboard styling
  leaderboardEmoji: string;
  leaderboardBadgeBg: string;
  // Transition & Hub palettes
  transitionPalette: GameTransitionPalette;
  hubTheme: GameHubTheme;
  // Optional TabletopGameShell / TabletopLobbyTemplate theme overrides for new plugins
  shellTheme?: ShellThemeTokens;
  lobbyTheme?: LobbyThemeStyles;
  // Lazy-loaded screen component & props adapter
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  LazyScreen: React.LazyExoticComponent<React.ComponentType<any>>;
  mapHostProps: (props: GameScreenHostProps) => Record<string, unknown>;
}

/**
 * Standard props adapter shared by games that accept the unified host props contract.
 */
export const mapStandardScreenProps = (props: GameScreenHostProps) => ({
  currentUser: props.currentUser,
  friends: props.friends,
  pendingFriendRequestsCount: props.pendingFriendRequestsCount,
  roomInvites: props.roomInvites,
  rooms: props.rooms,
  initialRoomCode: props.initialRoomCode,
  initialBoardMode: Boolean(props.initialBoardMode),
  onBackToCatalog: props.onBackToCatalog,
  onOpenFriendModal: props.onOpenFriendModal,
  onActiveRoomChange: props.onActiveRoomChange,
  onIpadBoardModeChange: props.onIpadBoardModeChange,
});
