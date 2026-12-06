import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const detectiveClubPlugin: GamePluginManifest = {
  order: 40,
  slug: 'detective-club',
  sectionId: 'detective-club-screen',
  emoji: '🔍',
  navTitle: 'สมาคมนักสืบ (Detective Club)',
  mobileTitle: 'สมาคมนักสืบ (Detective Club)',
  shortName: 'นักสืบ',
  shortLabel: 'สมาคมนักสืบ (Detective Club)',
  playerRangeLabel: '4–8 คน',
  navSubtitle: 'เล่นคู่กับไพ่จริง & แจกสมุดบันทึกลับดิจิทัล',
  mobileSubtitle: '4–8 คน · เล่นคู่กับไพ่จริง & แจกสมุดลับ',
  supportsIpadBoard: false,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-amber-50/80',
  navIconClass: 'bg-amber-400 text-amber-950',
  navRangeClass: 'text-amber-800',
  navBadgeClass: 'bg-amber-100 text-amber-900 border border-amber-200',
  mobileRowClass: 'bg-amber-50/60 border-amber-200/80',
  mobileBadgeClass: 'bg-amber-400 text-amber-950',
  catalogCardBorderClass:
    'border-2 border-amber-600 shadow-md ring-2 ring-amber-300/60',
  catalogBannerText: '🔍 สมาคมนักสืบ · ดิจิทัล Companion คู่การ์ดภาพจริง',
  catalogBannerClass: 'bg-amber-700 text-white',
  catalogLiveCountPrefix: 'โต๊ะสืบคดีขณะนี้',
  catalogLiveCountColorClass: 'text-amber-800',
  catalogCtaLabel: 'เปิดสมุดสืบคดี Detective Club',
  catalogCtaClass:
    'text-white bg-amber-700 hover:bg-amber-800 border-amber-700',
  leaderboardEmoji: '🔍',
  leaderboardBadgeBg: 'bg-amber-100 border-amber-300',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-amber-100/95 via-[#FCFBF7]/95 to-stone-200/95',
    cardBorder: 'border-amber-400',
    cardShadow: 'shadow-amber-300/60',
    emblemBg: 'bg-gradient-to-tr from-amber-400 via-yellow-200 to-stone-100',
    emblemBorder: 'border-amber-500',
    badgeBg: 'bg-amber-100/90',
    badgeBorder: 'border-amber-300',
    badgeText: 'text-amber-950',
    accentIconText: 'text-amber-800',
    progressTrack: 'bg-amber-100/90 border-amber-300',
    progressFill:
      'bg-gradient-to-r from-amber-500 via-yellow-400 to-stone-600',
    buttonBg: 'bg-amber-400 hover:bg-amber-300',
    buttonText: 'text-amber-950 font-black',
    emoji: '🔍',
    gameNameTh: 'สมาคมนักสืบ (Detective Club)',
    tagLabel: 'DETECTIVE CLUB · MYSTERY COMPANION',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-amber-50 via-white to-stone-50 border-amber-300/80',
    heroIconBg: 'bg-amber-500 text-amber-950 shadow-2xs',
    badge: 'bg-amber-100/90 text-amber-950 border-amber-300/80',
    primaryBtn: 'bg-amber-400 hover:bg-amber-300 text-amber-950 shadow-2xs',
    dividerLine: 'bg-amber-200/70',
    inputBorder: 'border-amber-400/80',
    inputIcon: 'text-amber-700',
    joinBtn: 'bg-amber-400 hover:bg-amber-300 text-amber-950',
    tableCardBorder: 'border-amber-300/70',
    tableHeaderBorder: 'border-amber-200',
    emptyBox: 'bg-amber-50/40 border-amber-200',
    divideLine: 'divide-amber-100/80',
    rowHover: 'hover:bg-amber-50/50',
    roomCodeBadge: 'bg-amber-500 text-amber-950 font-black',
    enterTableBtn: 'bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold',
    friendRow: 'bg-amber-50/40 border-amber-200/70',
    addFriendBtn: 'bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold',
  },
  shellTheme: {
    rootBg:
      'bg-gradient-to-b from-amber-50/70 via-[#FCFBF7] to-stone-100/50 text-slate-800',
    headerBg: 'bg-white/95 border-amber-300',
    headerButton:
      'bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300',
    titleAccent: 'text-amber-900',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'light',
    ipadHeaderButton:
      'bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950',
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
    import('../../components/detectiveclub/DetectiveClubScreen').then((m) => ({
      default: m.DetectiveClubScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default detectiveClubPlugin;
