import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const saboteurPlugin: GamePluginManifest = {
  order: 90,
  slug: 'saboteur',
  sectionId: 'saboteur-screen',
  emoji: '⛏️',
  navTitle: 'ซาโบทัว 2 (Saboteur 2)',
  mobileTitle: 'ซาโบทัว 2 (Saboteur 2)',
  shortName: 'ซาโบทัว 2',
  shortLabel: 'ซาโบทัว 2 (Saboteur 2)',
  playerRangeLabel: '3–10 คน',
  navSubtitle: 'ขุดทองภาคเสริม · iPad จอกลาง & 1/3 รอบ',
  mobileSubtitle: '3–10 คน · เหมืองทองภาคเสริม & จอกลาง iPad',
  supportsIpadBoard: true,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-amber-50/90',
  navIconClass: 'bg-amber-600 text-white',
  navRangeClass: 'text-amber-800',
  navBadgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
  mobileRowClass: 'bg-amber-50/70 border-amber-300/80',
  mobileBadgeClass: 'bg-amber-600 text-white',
  catalogCardBorderClass:
    'border-2 border-amber-600 shadow-md ring-2 ring-amber-300/70',
  catalogLiveCountPrefix: 'โต๊ะขุดเหมืองขณะนี้',
  catalogLiveCountColorClass: 'text-amber-800',
  catalogCtaLabel: 'เข้าสู่โต๊ะเล่นซาโบทัว 2',
  catalogCtaClass:
    'text-white bg-amber-600 hover:bg-amber-700 border-amber-600',
  leaderboardEmoji: '⛏️',
  leaderboardBadgeBg: 'bg-amber-100 border-amber-400',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-amber-100/95 via-stone-100/95 to-yellow-100/95',
    cardBorder: 'border-amber-500',
    cardShadow: 'shadow-amber-300/60',
    emblemBg: 'bg-gradient-to-tr from-amber-400 via-yellow-200 to-stone-200',
    emblemBorder: 'border-amber-600',
    badgeBg: 'bg-amber-100/95',
    badgeBorder: 'border-amber-400',
    badgeText: 'text-amber-950',
    accentIconText: 'text-amber-800',
    progressTrack: 'bg-amber-100/90 border-amber-300',
    progressFill:
      'bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-500',
    buttonBg: 'bg-amber-600 hover:bg-amber-700',
    buttonText: 'text-white font-black',
    emoji: '⛏️',
    gameNameTh: 'ซาโบทัว 2 (Saboteur 2)',
    tagLabel: 'SABOTEUR 2 · GOLD MINE EXPANSION',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-amber-50 via-[#FFFBF0] to-stone-100 border-amber-400/80',
    heroIconBg: 'bg-amber-600 text-white shadow-2xs',
    badge: 'bg-amber-100/90 text-amber-950 border-amber-400/80',
    primaryBtn: 'bg-amber-600 hover:bg-amber-700 text-white shadow-2xs',
    dividerLine: 'bg-amber-300/70',
    inputBorder: 'border-amber-400/90',
    inputIcon: 'text-amber-700',
    joinBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
    tableCardBorder: 'border-amber-300/80',
    tableHeaderBorder: 'border-amber-200',
    emptyBox: 'bg-amber-50/50 border-amber-300',
    divideLine: 'divide-amber-100/80',
    rowHover: 'hover:bg-amber-50/60',
    roomCodeBadge: 'bg-amber-600 text-white font-black',
    enterTableBtn: 'bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold',
    friendRow: 'bg-amber-50/40 border-amber-200/80',
    addFriendBtn: 'bg-amber-600 hover:bg-amber-700 text-white font-bold',
  },
  LazyScreen: React.lazy(() =>
    import('../../components/saboteur/SaboteurScreen').then((m) => ({
      default: m.SaboteurScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default saboteurPlugin;
