import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const outbreakDistrictPlugin: GamePluginManifest = {
  order: 55,
  slug: 'outbreak-district',
  sectionId: 'outbreak-district-screen',
  emoji: '☣️',
  navTitle: 'OUTBREAK DISTRICT · เขตกักกันซอมบี้',
  mobileTitle: 'Outbreak District',
  shortName: 'Outbreak District',
  shortLabel: 'OUTBREAK DISTRICT · เขตกักกันซอมบี้',
  playerRangeLabel: '4–8 คน',
  navSubtitle: 'เอาตัวรอดฝูงซอมบี้ 2 จอ · ร่วมมือแล้วหักหลัง · คราฟต์ & ป้องกันลับ',
  mobileSubtitle: '4–8 คน · จอกลางเรดาร์ iPad + มือถือลับ + บอท AI',
  supportsIpadBoard: true,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-rose-50/90',
  navIconClass: 'bg-[#0E1621] text-emerald-400 border border-emerald-500/40',
  navRangeClass: 'text-rose-700',
  navBadgeClass: 'bg-[#0E1621] text-emerald-300 border border-emerald-500/40',
  mobileRowClass: 'bg-slate-900/5 border-rose-300/80',
  mobileBadgeClass: 'bg-[#0E1621] text-emerald-300',
  catalogCardBorderClass:
    'border-2 border-emerald-600/80 shadow-md ring-2 ring-rose-500/30',
  catalogBannerText:
    '☣️ OUTBREAK DISTRICT · แผนที่หมอกเรดาร์ 2 จอ · ร่วมมือ -> หักหลัง',
  catalogBannerClass:
    'bg-[#0C131D]/95 text-emerald-300 border border-emerald-500/50',
  catalogLiveCountPrefix: 'เขตกักกันที่เปิดอยู่',
  catalogLiveCountColorClass: 'text-rose-700',
  catalogCtaLabel: 'เข้าสู่เขตกักกัน OUTBREAK',
  catalogCtaClass:
    'text-white bg-[#0F1B26] hover:bg-rose-700 border-emerald-500/60 font-black',
  leaderboardEmoji: '☣️',
  leaderboardBadgeBg: 'bg-emerald-100 border-emerald-600',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-slate-900/95 via-[#0B121B]/95 to-rose-950/90',
    cardBorder: 'border-emerald-500',
    cardShadow: 'shadow-emerald-500/30',
    emblemBg: 'bg-gradient-to-tr from-[#0B131E] via-emerald-900 to-rose-900',
    emblemBorder: 'border-emerald-500',
    badgeBg: 'bg-emerald-100',
    badgeBorder: 'border-emerald-500',
    badgeText: 'text-emerald-950',
    accentIconText: 'text-emerald-700',
    progressTrack: 'bg-slate-200 border-slate-300',
    progressFill: 'bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-600',
    buttonBg: 'bg-emerald-600 hover:bg-emerald-500',
    buttonText: 'text-white font-black',
    emoji: '☣️',
    gameNameTh: 'OUTBREAK DISTRICT · เขตกักกันซอมบี้',
    tagLabel: 'OUTBREAK DISTRICT · ZOMBIE SURVIVAL & BETRAYAL',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-[#0E1621] via-[#131F2E] to-[#1A1319] border-emerald-500/40 text-slate-100',
    heroIconBg: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40',
    badge: 'bg-emerald-950/90 text-emerald-300 border-emerald-500/50',
    primaryBtn:
      'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-2xs font-black',
    dividerLine: 'bg-slate-700',
    inputBorder: 'border-slate-700 bg-slate-900/80 text-white',
    inputIcon: 'text-emerald-400',
    joinBtn: 'bg-rose-600 hover:bg-rose-500 text-white font-bold',
    tableCardBorder: 'border-slate-800 bg-[#0F1620]',
    tableHeaderBorder: 'border-slate-800',
    emptyBox: 'bg-slate-900/70 border-slate-800 text-slate-300',
    divideLine: 'divide-slate-800',
    rowHover: 'hover:bg-slate-900/80',
    roomCodeBadge: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black',
    enterTableBtn:
      'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold',
    friendRow: 'bg-slate-900/80 border-slate-800',
    addFriendBtn: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold',
  },
  shellTheme: {
    rootBg: 'bg-[#090D12] text-slate-100',
    headerBg: 'bg-[#0F1620]/95 border-emerald-500/25',
    headerButton:
      'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700',
    titleAccent: 'text-emerald-400',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'dark',
    ipadHeaderButton:
      'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300',
    disbandButton:
      'bg-rose-950/80 hover:bg-rose-900 border border-rose-700/60 text-rose-200',
    toastBanner:
      'bg-emerald-950/90 border border-emerald-500/60 text-emerald-200',
    toastIcon: 'text-emerald-400',
    toastClose: 'text-emerald-300',
    errorBanner: 'bg-rose-950/90 border border-rose-500/70 text-rose-200',
    errorIcon: 'text-rose-400',
    errorClose: 'text-rose-300',
  },
  lobbyTheme: {
    headerBannerBg:
      'bg-gradient-to-br from-[#101B27] via-[#0C131C] to-[#1A1016] border-emerald-500/35',
    cardBg: 'bg-[#101722]',
    cardBorder: 'border-emerald-500/30',
    subtleCardBorder: 'border-slate-800',
    neutralButton:
      'bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200',
    innerSurface: 'bg-[#0B1018] border-slate-800',
    headingText: 'text-slate-100',
    kickerText: 'text-emerald-400',
    codeText: 'text-emerald-300',
    mutedText: 'text-slate-400',
    secondaryText: 'text-slate-300',
    dividerBorder: 'border-slate-800',
    accentIcon: 'text-emerald-400',
    ctaButton: 'bg-emerald-500 hover:bg-emerald-400',
    ctaText: 'text-slate-950 font-black',
    shareButton: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold',
    activeAudioBtn: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
    testVoiceBtn:
      'bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200',
    testVoiceIcon: 'text-emerald-400',
    ipadIconBox: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
    ipadConnectedText: 'text-emerald-400',
    openIpadHereBtn:
      'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200',
    botButtonText: 'text-emerald-200',
    avatarFallback: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200',
    waitingBanner: 'bg-slate-900 border-slate-800 text-slate-300',
    inviteBtn:
      'bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950',
    playerGridCols: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-2',
  },
  LazyScreen: React.lazy(() =>
    import('../../components/outbreak/OutbreakScreen').then((m) => ({
      default: m.OutbreakScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default outbreakDistrictPlugin;
