import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const avalonPlugin: GamePluginManifest = {
  order: 50,
  slug: 'avalon',
  sectionId: 'avalon-screen',
  emoji: '👑',
  navTitle: 'ศึกอัศวินโต๊ะกลม (Avalon)',
  mobileTitle: 'ศึกอัศวินโต๊ะกลม (Avalon)',
  shortName: 'ศึกอัศวินโต๊ะกลม',
  shortLabel: 'ศึกอัศวินโต๊ะกลม (Avalon)',
  playerRangeLabel: '5–10 คน',
  navSubtitle: 'เล่นสดที่โต๊ะ & แอบส่องนิมิตโหวตทำภารกิจ',
  mobileSubtitle: '5–10 คน · เล่นสดที่โต๊ะ & มีแอพช่วยดำเนินเกม',
  supportsIpadBoard: false,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-emerald-50/80',
  navIconClass: 'bg-emerald-600 text-white',
  navRangeClass: 'text-emerald-700',
  navBadgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
  mobileRowClass: 'bg-emerald-50/60 border-emerald-200/80',
  mobileBadgeClass: 'bg-emerald-600 text-white',
  catalogCardBorderClass:
    'border-2 border-emerald-600 shadow-md ring-2 ring-emerald-300/60',
  catalogBannerText: '👑 ศึกอัศวินโต๊ะกลม · ดิจิทัล Companion ช่วยโหวตทีม & แอบส่องบทบาท',
  catalogBannerClass: 'bg-emerald-600 text-white',
  catalogLiveCountPrefix: 'โต๊ะอัศวินขณะนี้',
  catalogLiveCountColorClass: 'text-emerald-700',
  catalogCtaLabel: 'เปิดโต๊ะ Avalon Companion',
  catalogCtaClass:
    'text-white bg-emerald-600 hover:bg-emerald-500 border-emerald-600',
  leaderboardEmoji: '⚔️',
  leaderboardBadgeBg: 'bg-emerald-100 border-emerald-300',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-emerald-100/95 via-[#F7FCF9]/95 to-slate-200/95',
    cardBorder: 'border-emerald-400',
    cardShadow: 'shadow-emerald-300/60',
    emblemBg: 'bg-gradient-to-tr from-emerald-400 via-amber-200 to-slate-100',
    emblemBorder: 'border-emerald-500',
    badgeBg: 'bg-emerald-100/90',
    badgeBorder: 'border-emerald-300',
    badgeText: 'text-emerald-950',
    accentIconText: 'text-emerald-800',
    progressTrack: 'bg-emerald-100/90 border-emerald-300',
    progressFill:
      'bg-gradient-to-r from-emerald-500 via-amber-400 to-slate-700',
    buttonBg: 'bg-emerald-600 hover:bg-emerald-700',
    buttonText: 'text-white font-black',
    emoji: '⚔️',
    gameNameTh: 'ศึกอัศวินโต๊ะกลม (Avalon)',
    tagLabel: 'THE RESISTANCE: AVALON · KNIGHTS COMPANION',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-emerald-50 via-white to-amber-50/70 border-emerald-200/90',
    heroIconBg: 'bg-emerald-600 text-white shadow-2xs',
    badge: 'bg-emerald-100/90 text-emerald-900 border-emerald-300/80',
    primaryBtn: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-2xs',
    dividerLine: 'bg-emerald-200/70',
    inputBorder: 'border-emerald-300/90',
    inputIcon: 'text-emerald-600',
    joinBtn: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    tableCardBorder: 'border-emerald-200/80',
    tableHeaderBorder: 'border-emerald-100',
    emptyBox: 'bg-emerald-50/40 border-emerald-200',
    divideLine: 'divide-emerald-100/80',
    rowHover: 'hover:bg-emerald-50/50',
    roomCodeBadge: 'bg-emerald-600 text-white font-black',
    enterTableBtn:
      'bg-emerald-100 hover:bg-emerald-200 text-emerald-950 font-bold',
    friendRow: 'bg-emerald-50/40 border-emerald-200/70',
    addFriendBtn: 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold',
  },
  shellTheme: {
    rootBg:
      'bg-gradient-to-b from-amber-50/50 via-emerald-50/30 to-slate-100/70 text-slate-800',
    headerBg: 'bg-white/95 border-emerald-200',
    headerButton:
      'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300',
    titleAccent: 'text-emerald-900',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'light',
    ipadHeaderButton:
      'bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-950',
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
    import('../../components/avalon/AvalonScreen').then((m) => ({
      default: m.AvalonScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default avalonPlugin;
