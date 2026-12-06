import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const dyingMessagePlugin: GamePluginManifest = {
  order: 70,
  slug: 'dying-message',
  sectionId: 'dying-message-screen',
  emoji: '🔎',
  navTitle: 'เบาะแสมรณะ (Dying Message)',
  mobileTitle: 'เบาะแสมรณะ (Dying Message)',
  shortName: 'เบาะแสมรณะ',
  shortLabel: 'เบาะแสมรณะ (Dying Message)',
  playerRangeLabel: '4–12 คน',
  navSubtitle: 'เชื่อม iPad กลางโต๊ะ · ทิ้งเบาะแสตัวจริง & อวตาร',
  mobileSubtitle: '4–12 คน · เชื่อม iPad กลางโต๊ะ & สืบตัวจริง',
  supportsIpadBoard: true,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-sky-50/80',
  navIconClass: 'bg-sky-500 text-white',
  navRangeClass: 'text-sky-700',
  navBadgeClass: 'bg-sky-100 text-sky-900 border border-sky-200',
  mobileRowClass: 'bg-sky-50/60 border-sky-200/80',
  mobileBadgeClass: 'bg-sky-500 text-white',
  catalogCardBorderClass:
    'border-2 border-sky-500 shadow-md ring-2 ring-sky-200/60',
  catalogBannerText:
    '🔎 เบาะแสมรณะ · เชื่อม iPad กลางโต๊ะ + ซ่อนข้อมูลซ้ำบนมือถือ',
  catalogBannerClass: 'bg-sky-600 text-white',
  catalogLiveCountPrefix: 'โต๊ะสืบคดีขณะนี้',
  catalogLiveCountColorClass: 'text-sky-700',
  catalogCtaLabel: 'เข้าสู่โต๊ะเล่นเบาะแสมรณะ',
  catalogCtaClass: 'text-white bg-sky-600 hover:bg-sky-500 border-sky-600',
  leaderboardEmoji: '🔎',
  leaderboardBadgeBg: 'bg-sky-100 border-sky-300',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-sky-100/95 via-[#FFFDF9]/95 to-rose-100/95',
    cardBorder: 'border-sky-300',
    cardShadow: 'shadow-sky-200/70',
    emblemBg: 'bg-gradient-to-tr from-sky-300 via-amber-100 to-rose-200',
    emblemBorder: 'border-sky-400',
    badgeBg: 'bg-sky-100/90',
    badgeBorder: 'border-sky-300',
    badgeText: 'text-sky-950',
    accentIconText: 'text-sky-700',
    progressTrack: 'bg-sky-100/90 border-sky-200',
    progressFill: 'bg-gradient-to-r from-sky-400 via-amber-400 to-rose-400',
    buttonBg: 'bg-rose-500 hover:bg-rose-600',
    buttonText: 'text-white font-black',
    emoji: '🔎',
    gameNameTh: 'เบาะแสมรณะ (Dying Message)',
    tagLabel: 'DYING MESSAGE · TABLETOP EVIDENCE DEDUCTION',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-sky-50 via-[#FFFDF9] to-rose-50 border-sky-200/90',
    heroIconBg: 'bg-sky-500 text-white shadow-2xs',
    badge: 'bg-sky-100/90 text-sky-950 border-sky-300/80',
    primaryBtn: 'bg-rose-500 hover:bg-rose-600 text-white shadow-2xs',
    dividerLine: 'bg-sky-200/70',
    inputBorder: 'border-sky-300/90',
    inputIcon: 'text-sky-600',
    joinBtn: 'bg-sky-500 hover:bg-sky-600 text-white',
    tableCardBorder: 'border-sky-200/80',
    tableHeaderBorder: 'border-sky-100',
    emptyBox: 'bg-sky-50/40 border-sky-200',
    divideLine: 'divide-sky-100/80',
    rowHover: 'hover:bg-sky-50/50',
    roomCodeBadge: 'bg-sky-500 text-white font-black',
    enterTableBtn: 'bg-sky-100 hover:bg-sky-200 text-sky-950 font-bold',
    friendRow: 'bg-sky-50/40 border-sky-200/70',
    addFriendBtn: 'bg-rose-500 hover:bg-rose-600 text-white font-bold',
  },
  shellTheme: {
    rootBg:
      'bg-gradient-to-b from-sky-50/60 via-[#FFFDF9] to-rose-50/40 text-slate-800',
    headerBg: 'bg-white/95 border-sky-200',
    headerButton:
      'bg-sky-50 hover:bg-sky-100 text-sky-950 border border-sky-300',
    titleAccent: 'text-sky-900',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'light',
    ipadHeaderButton:
      'bg-sky-100 hover:bg-sky-200 border border-sky-400 text-sky-950',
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
    import('../../components/dyingmessage/DyingMessageScreen').then((m) => ({
      default: m.DyingMessageScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default dyingMessagePlugin;
