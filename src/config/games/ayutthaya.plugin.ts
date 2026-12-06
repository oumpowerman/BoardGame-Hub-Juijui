import React from 'react';
import { GamePluginManifest, mapStandardScreenProps } from './pluginTypes';

const ayutthayaPlugin: GamePluginManifest = {
  order: 60,
  slug: 'catan-frontier',
  sectionId: 'catan-frontier-screen',
  emoji: '⛵',
  navTitle: 'บุกเบิกอโยธยา (Ayutthaya: Golden Trade)',
  mobileTitle: 'บุกเบิกอโยธยา (Ayutthaya)',
  shortName: 'บุกเบิกอโยธยา',
  shortLabel: 'บุกเบิกอโยธยา (Ayutthaya: Golden Trade)',
  playerRangeLabel: '3–4 คน',
  navSubtitle: 'แผนที่หกเหลี่ยมลุ่มน้ำเจ้าพระยา 19 ช่อง · ท่าเรือสำเภา & สารตรา 25 ใบ',
  mobileSubtitle: '3–4 คน · บริหารทรัพยากร + บอทเจ้าสัว AI',
  supportsIpadBoard: true,
  supportsLiveRooms: true,
  navRowHoverClass: 'hover:bg-amber-50/90',
  navIconClass: 'bg-[#1B365D] text-[#D4AF37]',
  navRangeClass: 'text-amber-800',
  navBadgeClass: 'bg-[#1B365D] text-amber-200 border border-amber-400/50',
  mobileRowClass: 'bg-amber-50/80 border-amber-400/80',
  mobileBadgeClass: 'bg-[#1B365D] text-amber-200',
  catalogCardBorderClass:
    'border-2 border-amber-600 shadow-md ring-2 ring-amber-400/50',
  catalogBannerText:
    '⛵ บุกเบิกอโยธยา · แผนที่ 19 ช่อง + ท่าเรือสำเภา + การ์ดสารตรา 25 ใบ',
  catalogBannerClass:
    'bg-[#1B365D]/95 text-amber-200 border border-amber-400/60',
  catalogLiveCountPrefix: 'สำเภาการค้าอโยธยาขณะนี้',
  catalogLiveCountColorClass: 'text-amber-800',
  catalogCtaLabel: 'เข้าสำเภาบุกเบิกอโยธยา',
  catalogCtaClass:
    'text-slate-950 bg-amber-500 hover:bg-amber-400 border-amber-600/70 font-black',
  leaderboardEmoji: '⛵',
  leaderboardBadgeBg: 'bg-amber-100 border-amber-500',
  transitionPalette: {
    backdrop:
      'bg-gradient-to-br from-amber-100/95 via-[#F5EFE0]/95 to-sky-100/90',
    cardBorder: 'border-amber-600',
    cardShadow: 'shadow-amber-300/60',
    emblemBg: 'bg-gradient-to-tr from-[#1B365D] via-[#A63A2B] to-[#D4AF37]',
    emblemBorder: 'border-amber-600',
    badgeBg: 'bg-amber-100/95',
    badgeBorder: 'border-amber-500',
    badgeText: 'text-amber-950',
    accentIconText: 'text-amber-800',
    progressTrack: 'bg-amber-100/90 border-amber-300',
    progressFill: 'bg-gradient-to-r from-[#1B365D] via-[#A63A2B] to-[#D4AF37]',
    buttonBg: 'bg-[#1B365D] hover:bg-slate-800',
    buttonText: 'text-amber-200 font-black',
    emoji: '⛵',
    gameNameTh: 'บุกเบิกอโยธยา (Ayutthaya: Golden Trade)',
    tagLabel: 'AYUTTHAYA: GOLDEN TRADE · CHAO PHRAYA HEX STRATEGY',
  },
  hubTheme: {
    heroCard:
      'bg-gradient-to-br from-[#F5EFE0] via-amber-50/90 to-orange-50/80 border-amber-400/90',
    heroIconBg: 'bg-[#1B365D] text-[#D4AF37] shadow-2xs',
    badge: 'bg-amber-100/95 text-amber-950 border-amber-400/80',
    primaryBtn:
      'bg-[#1B365D] hover:bg-slate-800 text-amber-200 shadow-2xs font-black',
    dividerLine: 'bg-amber-300/80',
    inputBorder: 'border-amber-400/90',
    inputIcon: 'text-amber-800',
    joinBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
    tableCardBorder: 'border-amber-300/90',
    tableHeaderBorder: 'border-amber-200',
    emptyBox: 'bg-amber-50/60 border-amber-300',
    divideLine: 'divide-amber-200/80',
    rowHover: 'hover:bg-amber-50/70',
    roomCodeBadge: 'bg-[#1B365D] text-amber-200 font-black',
    enterTableBtn:
      'bg-amber-200 hover:bg-amber-300 text-amber-950 font-extrabold',
    friendRow: 'bg-amber-50/50 border-amber-300/80',
    addFriendBtn: 'bg-[#1B365D] hover:bg-slate-800 text-amber-200 font-bold',
  },
  LazyScreen: React.lazy(() =>
    import('../../components/ayutthaya/AyutthayaScreen').then((m) => ({
      default: m.AyutthayaScreen,
    }))
  ),
  mapHostProps: mapStandardScreenProps,
};

export default ayutthayaPlugin;
