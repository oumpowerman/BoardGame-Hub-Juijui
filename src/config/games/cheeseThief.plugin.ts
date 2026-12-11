import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const cheeseThiefPlugin: GamePluginManifest = {
  order: 10,
  slug: 'cheese-thief',
  sectionId: 'cheese-thief-screen',
  emoji: '🧀',
  navTitle: 'ชีสหนูอยู่ไหน (Cheese Thief)',
  mobileTitle: 'ชีสหนูอยู่ไหน (Cheese Thief)',
  shortName: 'ชีสหนูอยู่ไหน',
  shortLabel: 'ชีสหนูอยู่ไหน (Cheese Thief)',
  playerRangeLabel: '4–8 คน',
  navSubtitle: 'ทอยเต๋าในถ้วย & แอบส่องชีสตอนกลางคืน',
  mobileSubtitle: '4–8 คน · บลัฟฟ์ & ทอยเต๋า',
  supportsIpadBoard: true,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-amber-50/80',
  navIconClass: 'bg-amber-400 text-amber-950',
  navRangeClass: 'text-amber-800',
  navBadgeClass: 'bg-amber-100 text-amber-900 border border-amber-200',
  mobileRowClass: 'bg-amber-50/60 border-amber-200/80',
  mobileBadgeClass: 'bg-amber-400 text-amber-950',
  catalogCardBorderClass:
    'border-2 border-amber-400 shadow-md ring-2 ring-amber-200/60',
  catalogBannerText: '🧀 เกมไฮไลต์ยอดนิยม · เปิดโต๊ะเล่นออนไลน์',
  catalogBannerClass: 'bg-amber-400 text-amber-950',
  catalogLiveCountPrefix: 'โต๊ะออนไลน์ขณะนี้',
  catalogLiveCountColorClass: 'text-emerald-700',
  catalogCtaLabel: 'เข้าสู่โต๊ะเล่นชีสหนูอยู่ไหน',
  catalogCtaClass:
    'text-amber-950 bg-amber-400 hover:bg-amber-300 border-amber-400',
  leaderboardEmoji: '🧀',
  leaderboardBadgeBg: 'bg-amber-100 border-amber-300',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-amber-100/95 via-[#FFFDF7]/95 to-orange-100/95',
    cardBorder: 'border-amber-300',
    cardShadow: 'shadow-amber-200/70',
    emblemBg: 'bg-gradient-to-tr from-amber-300 via-amber-200 to-yellow-100',
    emblemBorder: 'border-amber-400',
    badgeBg: 'bg-amber-100/90',
    badgeBorder: 'border-amber-300',
    badgeText: 'text-amber-900',
    accentIconText: 'text-amber-700',
    progressTrack: 'bg-amber-100/90 border-amber-200',
    progressFill: 'bg-gradient-to-r from-amber-400 via-orange-300 to-amber-500',
    buttonBg: 'bg-amber-400 hover:bg-amber-300',
    buttonText: 'text-amber-950',
    emoji: '🧀',
    gameNameTh: 'ชีสหนูอยู่ไหน (Cheese Thief)',
    tagLabel: 'CHEESE THIEF TABLETOP',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-amber-50 via-white to-orange-50 border-amber-200/90',
    heroIconBg: 'bg-amber-400 text-amber-950',
    badge: 'bg-amber-100/90 text-amber-900 border-amber-200/70',
    primaryBtn: 'bg-amber-400 hover:bg-amber-300 text-amber-950',
    dividerLine: 'bg-amber-200/70',
    inputBorder: 'border-amber-300/90',
    inputIcon: 'text-amber-600',
    joinBtn: 'bg-amber-400 hover:bg-amber-300 text-amber-950',
    tableCardBorder: 'border-amber-200/80',
    tableHeaderBorder: 'border-amber-100',
    emptyBox: 'bg-amber-50/40 border-amber-200',
    divideLine: 'divide-amber-100/80',
    rowHover: 'hover:bg-amber-50/60',
    roomCodeBadge: 'bg-amber-400 text-amber-950',
    enterTableBtn: 'bg-amber-100 hover:bg-amber-200 text-amber-950',
    friendRow: 'bg-amber-50/40 border-amber-200/70',
    addFriendBtn: 'bg-rose-500 hover:bg-rose-600 text-white',
  },
  shellTheme: {
    rootBg:
      'bg-gradient-to-b from-amber-50/60 via-[#FDFBF7] to-rose-50/40 text-slate-800',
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
    import('../../components/cheesethief/CheeseThiefScreen').then((m) => ({
      default: m.CheeseThiefScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default cheeseThiefPlugin;
