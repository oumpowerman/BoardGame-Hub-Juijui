import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const outbreakDistrictPlugin: GamePluginManifest = {
  order: 55,
  slug: 'outbreak-district',
  sectionId: 'outbreak-district-screen',
  emoji: '☣️',
  navTitle: 'เขตกักกันซอมบี้ (Outbreak District)',
  mobileTitle: 'เขตกักกันซอมบี้ (Outbreak District)',
  shortName: 'เขตกักกันซอมบี้',
  shortLabel: 'เขตกักกันซอมบี้ (Outbreak District)',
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
    '☣️ เขตกักกันซอมบี้ · แผนที่หมอกเรดาร์ 2 จอ · ร่วมมือ -> หักหลัง',
  catalogBannerClass:
    'bg-[#0C131D]/95 text-emerald-300 border border-emerald-500/50',
  catalogLiveCountPrefix: 'เขตกักกันที่เปิดอยู่',
  catalogLiveCountColorClass: 'text-rose-700',
  catalogCtaLabel: 'เข้าสู่เขตกักกันซอมบี้',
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
    gameNameTh: 'เขตกักกันซอมบี้ (Outbreak District)',
    tagLabel: 'OUTBREAK DISTRICT · ZOMBIE SURVIVAL & BETRAYAL',
  },
  hubTheme: {
    pageBg: 'bg-[#090D12] text-slate-100',
    headerBg: 'bg-[#0E1621]/95 border-emerald-500/30',
    backBtn:
      'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600/80',
    guideBtn:
      'bg-emerald-950/85 hover:bg-emerald-900 border-emerald-500/50 text-emerald-100',
    guideBtnIcon: 'text-emerald-300',
    heroCard:
      'bg-gradient-to-br from-[#101824] via-[#131F2E] to-[#1D1219] border-emerald-500/45 text-slate-100',
    heroIconBg: 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/50',
    badge: 'bg-emerald-950 text-emerald-200 border-emerald-400/50',
    titleText: 'text-white',
    descriptionText: 'text-slate-200',
    primaryBtn:
      'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-2xs font-black',
    dividerLine: 'bg-slate-700',
    dividerText: 'text-slate-300',
    inputBg: 'bg-[#0B121B]',
    inputBorder: 'border-slate-600 focus-within:border-emerald-400',
    inputIcon: 'text-emerald-400',
    inputText: 'text-white placeholder:text-slate-400',
    joinBtn: 'bg-rose-600 hover:bg-rose-500 text-white font-bold',
    joinBtnDisabled:
      'bg-slate-800 border border-slate-600/90 text-slate-300 cursor-not-allowed',
    ipadJoinBtn:
      'bg-[#162232] hover:bg-[#1C2C40] text-amber-200 border-amber-400/45',
    ipadJoinIcon: 'text-amber-300',
    mutedText: 'text-slate-300',
    tableCardBg: 'bg-[#101824]',
    tableCardBorder: 'border-slate-700/80',
    tableHeaderBorder: 'border-slate-700/80',
    tableTitleText: 'text-white',
    tableSubtitleText: 'text-slate-300',
    emptyBox: 'bg-[#15202E] border-slate-600/80 text-slate-200',
    tableEmptyTitleText: 'text-slate-100',
    tableEmptySubText: 'text-slate-300',
    divideLine: 'divide-slate-700/80',
    rowHover: 'hover:bg-[#162232]',
    tableRowTitleText: 'text-white',
    tableRowMetaText: 'text-slate-300',
    tableHostText: 'text-slate-100',
    playerCountBadge:
      'text-slate-100 bg-slate-800 border border-slate-600/80',
    roomCodeBadge:
      'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 font-black',
    enterTableBtn:
      'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold',
    friendsCardClass: 'bg-[#101824] border-slate-700/80',
    friendsTitleText: 'text-white',
    friendsMutedText: 'text-slate-300',
    friendsIconClass: 'text-emerald-400',
    friendsSecondaryBtn:
      'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600/80',
    friendsManageLink: 'text-emerald-300 hover:text-emerald-200',
    friendsEmptyBox: 'bg-[#15202E] border-slate-600/80',
    friendRow: 'bg-[#162232] border-slate-700/80',
    friendsAvatarFallback:
      'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
    friendsReadyText: 'text-emerald-300',
    friendsAllBtn:
      'bg-[#162232] hover:bg-[#1C2C40] border-slate-600/80 text-slate-100',
    addFriendBtn: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold',
  },
  shellTheme: {
    rootBg: 'bg-[#090D12] text-slate-100',
    headerBg: 'bg-[#0F1722]/95 border-emerald-500/35',
    headerButton:
      'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600/80',
    titleAccent: 'text-emerald-300',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'dark',
    ipadHeaderButton:
      'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-200',
    disbandButton:
      'bg-rose-950/85 hover:bg-rose-900 border border-rose-600/70 text-rose-100',
    toastBanner:
      'bg-emerald-950/90 border border-emerald-500/60 text-emerald-100',
    toastIcon: 'text-emerald-300',
    toastClose: 'text-emerald-200',
    errorBanner: 'bg-rose-950/90 border border-rose-500/70 text-rose-100',
    errorIcon: 'text-rose-300',
    errorClose: 'text-rose-200',
  },
  lobbyTheme: {
    headerBannerBg:
      'bg-gradient-to-br from-[#122030] via-[#0E1621] to-[#1D1118] border-emerald-500/45',
    cardBg: 'bg-[#101824]',
    cardBorder: 'border-emerald-500/40',
    subtleCardBorder: 'border-slate-700/85',
    neutralButton:
      'bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-slate-100',
    innerSurface: 'bg-[#162232] border-slate-700/85',
    headingText: 'text-white',
    kickerText: 'text-emerald-300',
    codeText: 'text-emerald-200',
    mutedText: 'text-slate-300',
    secondaryText: 'text-slate-200',
    dividerBorder: 'border-slate-700/80',
    accentIcon: 'text-emerald-300',
    ctaButton: 'bg-emerald-500 hover:bg-emerald-400',
    ctaText: 'text-slate-950 font-black',
    shareButton: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold',
    activeAudioBtn: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
    testVoiceBtn:
      'bg-emerald-950/85 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-100',
    testVoiceIcon: 'text-emerald-300',
    ipadIconBox: 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300',
    ipadConnectedText: 'text-emerald-300',
    openIpadHereBtn:
      'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-100',
    botButtonText: 'text-emerald-200',
    avatarFallback: 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200',
    waitingBanner: 'bg-[#162232] border-slate-700 text-slate-200',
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
