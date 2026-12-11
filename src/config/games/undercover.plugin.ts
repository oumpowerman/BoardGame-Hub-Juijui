import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const undercoverPlugin: GamePluginManifest = {
  order: 30,
  slug: 'undercover',
  sectionId: 'undercover-screen',
  emoji: '🕶️',
  navTitle: 'สายลับสลับคำ (Undercover)',
  mobileTitle: 'สายลับสลับคำ (Undercover)',
  shortName: 'สายลับสลับคำ',
  shortLabel: 'สายลับสลับคำ (Undercover)',
  playerRangeLabel: '4–10 คน',
  navSubtitle: 'บอกคำใบ้ จับโกหกสายลับ & Mr. White',
  mobileSubtitle: '4–10 คน · คำคู่ AI & Mr. White',
  supportsIpadBoard: false,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-violet-50/80',
  navIconClass: 'bg-violet-500 text-white',
  navRangeClass: 'text-violet-700',
  navBadgeClass: 'bg-violet-100 text-violet-900 border border-violet-200',
  mobileRowClass: 'bg-violet-50/60 border-violet-200/80',
  mobileBadgeClass: 'bg-violet-500 text-white',
  catalogCardBorderClass:
    'border-2 border-indigo-500 shadow-md ring-2 ring-indigo-200/60',
  catalogBannerText: '🕶️ สายลับสลับคำ · เปิดโต๊ะเล่นออนไลน์ + AI คำคู่สด',
  catalogBannerClass: 'bg-indigo-600 text-white',
  catalogLiveCountPrefix: 'โต๊ะออนไลน์ขณะนี้',
  catalogLiveCountColorClass: 'text-violet-700',
  catalogCtaLabel: 'เข้าสู่โต๊ะเล่น Undercover',
  catalogCtaClass:
    'text-white bg-indigo-600 hover:bg-indigo-500 border-indigo-600',
  leaderboardEmoji: '🕶️',
  leaderboardBadgeBg: 'bg-indigo-100 border-indigo-300',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-violet-100/95 via-[#FDFBFF]/95 to-indigo-100/95',
    cardBorder: 'border-violet-300',
    cardShadow: 'shadow-violet-200/70',
    emblemBg: 'bg-gradient-to-tr from-violet-300 via-purple-200 to-indigo-100',
    emblemBorder: 'border-violet-400',
    badgeBg: 'bg-violet-100/90',
    badgeBorder: 'border-violet-300',
    badgeText: 'text-violet-900',
    accentIconText: 'text-violet-700',
    progressTrack: 'bg-violet-100/90 border-violet-200',
    progressFill:
      'bg-gradient-to-r from-violet-400 via-purple-400 to-indigo-400',
    buttonBg: 'bg-violet-500 hover:bg-violet-600',
    buttonText: 'text-white',
    emoji: '🕶️',
    gameNameTh: 'สายลับสลับคำ (Undercover)',
    tagLabel: 'UNDERCOVER · WORD SPY PARTY',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-violet-50 via-white to-indigo-50 border-violet-200/90',
    heroIconBg: 'bg-violet-500 text-white',
    badge: 'bg-violet-100/90 text-violet-900 border-violet-200/80',
    primaryBtn: 'bg-violet-500 hover:bg-violet-600 text-white',
    dividerLine: 'bg-violet-200/70',
    inputBorder: 'border-violet-300/90',
    inputIcon: 'text-violet-500',
    joinBtn: 'bg-violet-500 hover:bg-violet-600 text-white',
    tableCardBorder: 'border-violet-200/80',
    tableHeaderBorder: 'border-violet-100',
    emptyBox: 'bg-violet-50/40 border-violet-200',
    divideLine: 'divide-violet-100',
    rowHover: 'hover:bg-violet-50/50',
    roomCodeBadge: 'bg-violet-500 text-white',
    enterTableBtn: 'bg-violet-50 hover:bg-violet-100 text-violet-800',
    friendRow: 'bg-violet-50/40 border-violet-200/70',
    addFriendBtn: 'bg-violet-500 hover:bg-violet-600 text-white',
  },
  shellTheme: {
    rootBg:
      'bg-gradient-to-b from-violet-50/70 via-[#FDFBFF] to-indigo-50/40 text-slate-800',
    headerBg: 'bg-white/95 border-violet-200',
    headerButton:
      'bg-violet-50 hover:bg-violet-100 text-violet-950 border border-violet-200',
    titleAccent: 'text-violet-700',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'light',
    ipadHeaderButton:
      'bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-900',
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
    import('../../components/undercover/UndercoverScreen').then((m) => ({
      default: m.UndercoverScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default undercoverPlugin;
