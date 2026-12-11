import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const insiderPlugin: GamePluginManifest = {
  order: 20,
  slug: 'insider',
  sectionId: 'insider-screen',
  emoji: '🕵️',
  navTitle: 'จอมบงการคำใบ้ (Insider)',
  mobileTitle: 'จอมบงการคำใบ้ (Insider)',
  shortName: 'จอมบงการคำใบ้',
  shortLabel: 'จอมบงการคำใบ้ (Insider)',
  playerRangeLabel: '4–8 คน',
  navSubtitle: 'ถาม-ตอบทายคำลับ & จับผิดจอมบงการ',
  mobileSubtitle: '4–8 คน · ทายคำ & จับบงการ',
  supportsIpadBoard: false,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-rose-50/80',
  navIconClass: 'bg-rose-500 text-white',
  navRangeClass: 'text-rose-700',
  navBadgeClass: 'bg-rose-100 text-rose-900 border border-rose-200',
  mobileRowClass: 'bg-rose-50/60 border-rose-200/80',
  mobileBadgeClass: 'bg-rose-500 text-white',
  catalogCardBorderClass:
    'border-2 border-rose-400 shadow-md ring-2 ring-rose-200/60',
  catalogBannerText: '🕵️ จอมบงการคำใบ้ · เปิดโต๊ะเล่นออนไลน์ + เสียง GM',
  catalogBannerClass: 'bg-rose-600 text-white',
  catalogLiveCountPrefix: 'โต๊ะออนไลน์ขณะนี้',
  catalogLiveCountColorClass: 'text-rose-700',
  catalogCtaLabel: 'เข้าสู่โต๊ะเล่น Insider',
  catalogCtaClass: 'text-white bg-rose-600 hover:bg-rose-700 border-rose-600',
  leaderboardEmoji: '🕵️',
  leaderboardBadgeBg: 'bg-rose-100 border-rose-300',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-rose-100/95 via-[#FFFDF9]/95 to-pink-100/95',
    cardBorder: 'border-rose-300',
    cardShadow: 'shadow-rose-200/70',
    emblemBg: 'bg-gradient-to-tr from-rose-300 via-pink-200 to-amber-100',
    emblemBorder: 'border-rose-400',
    badgeBg: 'bg-rose-100/90',
    badgeBorder: 'border-rose-300',
    badgeText: 'text-rose-900',
    accentIconText: 'text-rose-700',
    progressTrack: 'bg-rose-100/90 border-rose-200',
    progressFill: 'bg-gradient-to-r from-rose-400 via-pink-400 to-amber-400',
    buttonBg: 'bg-rose-500 hover:bg-rose-600',
    buttonText: 'text-white',
    emoji: '🕵️',
    gameNameTh: 'จอมบงการคำใบ้ (Insider)',
    tagLabel: 'INSIDER · SECRET WORD DEDUCTION',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-rose-50 via-white to-amber-50 border-rose-200/90',
    heroIconBg: 'bg-rose-500 text-white',
    badge: 'bg-rose-100/90 text-rose-900 border-rose-200/80',
    primaryBtn: 'bg-rose-500 hover:bg-rose-600 text-white',
    dividerLine: 'bg-rose-200/70',
    inputBorder: 'border-rose-300/90',
    inputIcon: 'text-rose-500',
    joinBtn: 'bg-rose-500 hover:bg-rose-600 text-white',
    tableCardBorder: 'border-rose-200/80',
    tableHeaderBorder: 'border-rose-100',
    emptyBox: 'bg-rose-50/40 border-rose-200',
    divideLine: 'divide-rose-100',
    rowHover: 'hover:bg-rose-50/50',
    roomCodeBadge: 'bg-rose-500 text-white',
    enterTableBtn: 'bg-rose-50 hover:bg-rose-100 text-rose-800',
    friendRow: 'bg-rose-50/40 border-rose-200/70',
    addFriendBtn: 'bg-rose-500 hover:bg-rose-600 text-white',
  },
  shellTheme: {
    rootBg:
      'bg-gradient-to-b from-rose-50/70 via-[#FDFBF7] to-amber-50/40 text-slate-800',
    headerBg: 'bg-white/95 border-rose-200',
    headerButton:
      'bg-rose-50 hover:bg-rose-100 text-rose-950 border border-rose-300',
    titleAccent: 'text-rose-900',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'light',
    ipadHeaderButton:
      'bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-950',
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
    import('../../components/insider/InsiderScreen').then((m) => ({
      default: m.InsiderScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default insiderPlugin;
