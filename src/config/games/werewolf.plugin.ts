import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const werewolfPlugin: GamePluginManifest = {
  order: 55,
  slug: 'werewolf-night',
  sectionId: 'werewolf-night-screen',
  emoji: '🐺',
  navTitle: 'คืนหมาป่า (One Night Werewolf)',
  mobileTitle: 'คืนหมาป่า (One Night Werewolf)',
  shortName: 'คืนหมาป่า',
  shortLabel: 'คืนหมาป่า (One Night Werewolf)',
  playerRangeLabel: '3–10 คน',
  navSubtitle: '10 บทบาทมาตรฐาน · สลับการ์ดดิจิทัล & จอกลาง iPad',
  mobileSubtitle: '3–10 คน · สลับการ์ดกลางคืน + เสียง GM ไทย',
  supportsIpadBoard: true,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-indigo-50/90',
  navIconClass: 'bg-indigo-950 text-indigo-300',
  navRangeClass: 'text-indigo-700',
  navBadgeClass: 'bg-indigo-950 text-indigo-200 border border-indigo-500/40',
  mobileRowClass: 'bg-indigo-50/70 border-indigo-300/80',
  mobileBadgeClass: 'bg-indigo-950 text-indigo-200',
  catalogCardBorderClass:
    'border-2 border-indigo-700 shadow-md ring-2 ring-indigo-400/50',
  catalogBannerText: '🐺 คืนหมาป่า · 10 บทบาท + สลับการ์ดดิจิทัล + จอกลาง iPad',
  catalogBannerClass:
    'bg-indigo-950/95 text-indigo-200 border border-indigo-400/50',
  catalogLiveCountPrefix: 'หมู่บ้านคืนหมาป่าขณะนี้',
  catalogLiveCountColorClass: 'text-indigo-700',
  catalogCtaLabel: 'เข้าหมู่บ้านคืนหมาป่า',
  catalogCtaClass:
    'text-white bg-indigo-700 hover:bg-indigo-800 border-indigo-500/70',
  leaderboardEmoji: '🐺',
  leaderboardBadgeBg: 'bg-indigo-100 border-indigo-500',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-indigo-100/95 via-slate-100/95 to-rose-100/90',
    cardBorder: 'border-indigo-500',
    cardShadow: 'shadow-indigo-300/60',
    emblemBg: 'bg-gradient-to-tr from-indigo-600 via-violet-500 to-rose-500',
    emblemBorder: 'border-indigo-700',
    badgeBg: 'bg-indigo-100/95',
    badgeBorder: 'border-indigo-400',
    badgeText: 'text-indigo-950',
    accentIconText: 'text-indigo-700',
    progressTrack: 'bg-indigo-100/90 border-indigo-300',
    progressFill: 'bg-gradient-to-r from-indigo-600 via-violet-500 to-rose-500',
    buttonBg: 'bg-indigo-700 hover:bg-indigo-800',
    buttonText: 'text-white font-black',
    emoji: '🐺',
    gameNameTh: 'คืนหมาป่า (One Night Werewolf)',
    tagLabel: 'ONE NIGHT WEREWOLF · MIDNIGHT SOCIAL DEDUCTION',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-indigo-50 via-[#F8FAFF] to-violet-50 border-indigo-300/90',
    heroIconBg: 'bg-indigo-950 text-indigo-200 shadow-2xs',
    badge: 'bg-indigo-100/95 text-indigo-950 border-indigo-300/80',
    primaryBtn: 'bg-indigo-700 hover:bg-indigo-800 text-white shadow-2xs',
    dividerLine: 'bg-indigo-200/80',
    inputBorder: 'border-indigo-300/90',
    inputIcon: 'text-indigo-700',
    joinBtn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    tableCardBorder: 'border-indigo-200/90',
    tableHeaderBorder: 'border-indigo-100',
    emptyBox: 'bg-indigo-50/50 border-indigo-200',
    divideLine: 'divide-indigo-100/80',
    rowHover: 'hover:bg-indigo-50/60',
    roomCodeBadge: 'bg-indigo-950 text-indigo-200 font-black',
    enterTableBtn: 'bg-indigo-100 hover:bg-indigo-200 text-indigo-950 font-bold',
    friendRow: 'bg-indigo-50/40 border-indigo-200/80',
    addFriendBtn: 'bg-indigo-700 hover:bg-indigo-800 text-white font-bold',
  },
  LazyScreen: React.lazy(() =>
    import('../../components/werewolf/WerewolfScreen').then((m) => ({
      default: m.WerewolfScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default werewolfPlugin;
