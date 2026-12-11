import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const deadLastPlugin: GamePluginManifest = {
  order: 100,
  slug: 'dead-last',
  sectionId: 'dead-last-screen',
  emoji: '💰',
  navTitle: 'แผนปล้นหักหลัง (Dead Last)',
  mobileTitle: 'แผนปล้นหักหลัง (Dead Last)',
  shortName: 'แผนปล้นหักหลัง',
  shortLabel: 'แผนปล้นหักหลัง (Dead Last)',
  playerRangeLabel: '4–12 คน',
  navSubtitle: 'สมคบคิด ซุ่มโจมตี & วัดใจชิงทองคำ',
  mobileSubtitle: '4–12 คน · สมคบคิด AMBUSH & จอกลาง iPad',
  supportsIpadBoard: true,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-amber-50/90',
  navIconClass: 'bg-zinc-900 text-amber-400',
  navRangeClass: 'text-amber-800',
  navBadgeClass: 'bg-zinc-900 text-amber-400 border border-amber-500/40',
  mobileRowClass: 'bg-amber-50/70 border-amber-400/80',
  mobileBadgeClass: 'bg-zinc-900 text-amber-400',
  catalogCardBorderClass:
    'border-2 border-zinc-900 shadow-md ring-2 ring-amber-400/70',
  catalogBannerText: '💰 แผนปล้นหักหลัง · สมคบคิดชิงทอง + AMBUSH + จอกลาง iPad',
  catalogBannerClass:
    'bg-zinc-900/95 text-amber-400 border border-amber-400/60',
  catalogLiveCountPrefix: 'โต๊ะแผนปล้นขณะนี้',
  catalogLiveCountColorClass: 'text-amber-800',
  catalogCtaLabel: 'เข้าสู่โต๊ะเล่น Dead Last',
  catalogCtaClass:
    'text-amber-400 bg-zinc-900 hover:bg-zinc-800 border-amber-500/70',
  leaderboardEmoji: '💰',
  leaderboardBadgeBg: 'bg-amber-100 border-amber-500',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-amber-100/95 via-zinc-100/95 to-rose-100/95',
    cardBorder: 'border-amber-500',
    cardShadow: 'shadow-amber-300/60',
    emblemBg: 'bg-gradient-to-tr from-amber-400 via-yellow-200 to-rose-200',
    emblemBorder: 'border-amber-600',
    badgeBg: 'bg-amber-100/95',
    badgeBorder: 'border-amber-400',
    badgeText: 'text-amber-950',
    accentIconText: 'text-amber-800',
    progressTrack: 'bg-amber-100/90 border-amber-300',
    progressFill: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-rose-500',
    buttonBg: 'bg-amber-600 hover:bg-amber-700',
    buttonText: 'text-white font-black',
    emoji: '💰',
    gameNameTh: 'แผนปล้นหักหลัง (Dead Last)',
    tagLabel: 'DEAD LAST · SOCIAL COLLUSION & AMBUSH HEIST',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-amber-50 via-[#FFFDF7] to-rose-50 border-amber-400/90',
    heroIconBg: 'bg-zinc-900 text-amber-400 shadow-2xs',
    badge: 'bg-amber-100/95 text-amber-950 border-amber-400/80',
    primaryBtn: 'bg-zinc-900 hover:bg-zinc-800 text-amber-400 shadow-2xs',
    dividerLine: 'bg-amber-300/70',
    inputBorder: 'border-amber-400/90',
    inputIcon: 'text-amber-700',
    joinBtn: 'bg-amber-500 hover:bg-amber-600 text-zinc-950',
    tableCardBorder: 'border-amber-300/80',
    tableHeaderBorder: 'border-amber-200',
    emptyBox: 'bg-amber-50/50 border-amber-300',
    divideLine: 'divide-amber-100/80',
    rowHover: 'hover:bg-amber-50/60',
    roomCodeBadge: 'bg-zinc-900 text-amber-400 font-black',
    enterTableBtn: 'bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold',
    friendRow: 'bg-amber-50/40 border-amber-200/80',
    addFriendBtn: 'bg-zinc-900 hover:bg-zinc-800 text-amber-400 font-bold',
  },
  LazyScreen: React.lazy(() =>
    import('../../components/deadlast/DeadLastScreen').then((m) => ({
      default: m.DeadLastScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default deadLastPlugin;
