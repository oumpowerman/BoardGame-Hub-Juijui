import React from 'react';
import { GamePluginManifest } from './pluginTypes';

const doraemonPlugin: GamePluginManifest = {
  order: 80,
  slug: 'doraemon',
  sectionId: 'doraemon-screen',
  emoji: '👑',
  navTitle: "ไพ่โดเรม่อน (King's Cup)",
  mobileTitle: "ไพ่โดเรม่อน (King's Cup)",
  shortName: 'ไพ่โดเรม่อน',
  shortLabel: "ไพ่โดเรม่อน (King's Cup)",
  playerRangeLabel: '2–20 คน',
  navSubtitle: 'เครื่องเดียวเวียนรอบวง · คำสั่ง King & ปักหมุด JQK',
  mobileSubtitle: '2–20 คน · เครื่องเดียวเวียนรอบวง · Party Card',
  supportsIpadBoard: false,
  supportsLiveRooms: false,
  staticLiveBadgeText: 'Party',
  navRowHoverClass: 'hover:bg-amber-50/80',
  navIconClass: 'bg-amber-500 text-white',
  navRangeClass: 'text-amber-800',
  navBadgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
  mobileRowClass: 'bg-amber-50/60 border-amber-200/80',
  mobileBadgeClass: 'bg-amber-500 text-white',
  catalogCardBorderClass:
    'border-2 border-amber-500 shadow-md ring-2 ring-amber-300/70',
  catalogCtaLabel: "เข้าสู่วงไพ่โดเรม่อน (King's Cup)",
  catalogCtaClass:
    'text-white bg-amber-500 hover:bg-amber-600 border-amber-500',
  leaderboardEmoji: '🔔',
  leaderboardBadgeBg: 'bg-cyan-100 border-cyan-300',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-amber-100/95 via-[#FFFDF7]/95 to-rose-100/95',
    cardBorder: 'border-amber-400',
    cardShadow: 'shadow-amber-200/70',
    emblemBg: 'bg-gradient-to-tr from-amber-300 via-rose-200 to-yellow-100',
    emblemBorder: 'border-amber-500',
    badgeBg: 'bg-amber-100/90',
    badgeBorder: 'border-amber-300',
    badgeText: 'text-amber-950',
    accentIconText: 'text-amber-700',
    progressTrack: 'bg-amber-100/90 border-amber-300',
    progressFill: 'bg-gradient-to-r from-amber-400 via-rose-400 to-amber-500',
    buttonBg: 'bg-amber-500 hover:bg-amber-600',
    buttonText: 'text-white font-black',
    emoji: '👑',
    gameNameTh: "ไพ่โดเรม่อน (King's Cup)",
    tagLabel: 'DORAEMON · THAI PARTY CARD GAME',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-amber-50 via-[#FFFDF7] to-rose-50 border-amber-300/90',
    heroIconBg: 'bg-amber-500 text-white shadow-2xs',
    badge: 'bg-amber-100/90 text-amber-950 border-amber-300/80',
    primaryBtn: 'bg-amber-500 hover:bg-amber-600 text-white shadow-2xs',
    dividerLine: 'bg-amber-200/70',
    inputBorder: 'border-amber-300/90',
    inputIcon: 'text-amber-600',
    joinBtn: 'bg-amber-500 hover:bg-amber-600 text-white',
    tableCardBorder: 'border-amber-200/80',
    tableHeaderBorder: 'border-amber-100',
    emptyBox: 'bg-amber-50/40 border-amber-200',
    divideLine: 'divide-amber-100/80',
    rowHover: 'hover:bg-amber-50/50',
    roomCodeBadge: 'bg-amber-500 text-white font-black',
    enterTableBtn: 'bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold',
    friendRow: 'bg-amber-50/40 border-amber-200/70',
    addFriendBtn: 'bg-amber-500 hover:bg-amber-600 text-white font-bold',
  },
  shellTheme: {
    rootBg:
      'bg-radial from-amber-50/70 via-rose-50/40 to-slate-100 text-slate-900',
    headerBg: 'bg-white/95 border-amber-200',
    headerButton:
      'bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300',
    titleAccent: 'text-amber-900',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'light',
    ipadHeaderButton:
      'bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950',
    disbandButton:
      'bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700',
    toastBanner:
      'bg-emerald-50 border border-emerald-300 text-emerald-900 shadow-xs',
    toastIcon: 'text-emerald-600',
    toastClose: 'text-emerald-700',
    errorBanner: 'bg-rose-50 border border-rose-300 text-rose-900 shadow-xs',
    errorIcon: 'text-rose-600',
    errorClose: 'text-rose-700',
  },
  LazyScreen: React.lazy(() =>
    import('../../components/doraemon/DoraemonScreen').then((m) => ({
      default: m.DoraemonScreen,
    }))
  ),
  mapHostProps: (props) => ({
    currentUser: props.currentUser,
    initialRoomCode: props.initialRoomCode,
    onBackToCatalog: props.onBackToCatalog,
    onActiveRoomChange: props.onActiveRoomChange,
  }),
};

export default doraemonPlugin;
