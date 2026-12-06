import { PlayableGameSlug } from '../../config/gameSlugs';

export type TabletopShellThemeVariant = PlayableGameSlug;
export type TabletopGameSlug = PlayableGameSlug;

export interface ShellThemeTokens {
  rootBg: string;
  headerBg: string;
  headerButton: string;
  titleAccent: string;
  unlockBannerText: string;
  audioBarTone: 'light' | 'dark';
  ipadHeaderButton: string;
  disbandButton: string;
  toastBanner: string;
  toastIcon: string;
  toastClose: string;
  errorBanner: string;
  errorIcon: string;
  errorClose: string;
}

export const SHELL_THEME_TOKENS: Partial<
  Record<TabletopShellThemeVariant, ShellThemeTokens>
> = {
  saboteur: {
    rootBg: 'bg-[#120e0c] text-stone-100',
    headerBg: 'bg-[#1a1411]/95 border-amber-900/40',
    headerButton:
      'bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700',
    titleAccent: 'text-amber-300',
    unlockBannerText: 'text-stone-950',
    audioBarTone: 'dark',
    ipadHeaderButton:
      'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300',
    disbandButton:
      'bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-300',
    toastBanner:
      'bg-emerald-950/90 border border-emerald-500/60 text-emerald-200',
    toastIcon: 'text-emerald-400',
    toastClose: 'text-emerald-300',
    errorBanner: 'bg-rose-950/90 border border-rose-500/70 text-rose-200',
    errorIcon: 'text-rose-400',
    errorClose: 'text-rose-300',
  },
  'dead-last': {
    rootBg: 'bg-[#0c0b0f] text-zinc-100',
    headerBg: 'bg-[#141219]/95 border-amber-500/30',
    headerButton:
      'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700',
    titleAccent: 'text-amber-400',
    unlockBannerText: 'text-zinc-950',
    audioBarTone: 'dark',
    ipadHeaderButton:
      'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300',
    disbandButton:
      'bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-300',
    toastBanner:
      'bg-emerald-950/90 border border-emerald-500/60 text-emerald-200',
    toastIcon: 'text-emerald-400',
    toastClose: 'text-emerald-300',
    errorBanner: 'bg-rose-950/90 border border-rose-500/70 text-rose-200',
    errorIcon: 'text-rose-400',
    errorClose: 'text-rose-300',
  },
  'hues-cues': {
    rootBg: 'bg-[#FFFDF9] text-slate-900',
    headerBg: 'bg-white/95 border-pink-200',
    headerButton:
      'bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200',
    titleAccent: 'text-pink-700',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'light',
    ipadHeaderButton:
      'bg-pink-50 hover:bg-pink-100 border border-pink-200 text-pink-900',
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
  'werewolf-night': {
    rootBg: 'bg-[#090b18] text-slate-100',
    headerBg: 'bg-[#101327]/95 border-indigo-500/30',
    headerButton:
      'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700',
    titleAccent: 'text-indigo-300',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'dark',
    ipadHeaderButton:
      'bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/40 text-indigo-200',
    disbandButton:
      'bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-300',
    toastBanner:
      'bg-emerald-950/90 border border-emerald-500/60 text-emerald-200',
    toastIcon: 'text-emerald-400',
    toastClose: 'text-emerald-300',
    errorBanner: 'bg-rose-950/90 border border-rose-500/70 text-rose-200',
    errorIcon: 'text-rose-400',
    errorClose: 'text-rose-300',
  },
  'catan-frontier': {
    rootBg: 'bg-[#081326] text-[#F5EFE0]',
    headerBg: 'bg-[#0F213E]/95 border-[#D4AF37]/40',
    headerButton:
      'bg-[#1B365D] hover:bg-slate-800 text-amber-100 border border-[#D4AF37]/40',
    titleAccent: 'text-[#D4AF37]',
    unlockBannerText: 'text-slate-950',
    audioBarTone: 'dark',
    ipadHeaderButton:
      'bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200',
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
};

export interface LobbyThemeStyles {
  headerBannerBg: string;
  cardBg: string;
  cardBorder: string;
  subtleCardBorder: string;
  neutralButton: string;
  innerSurface: string;
  headingText: string;
  kickerText: string;
  codeText: string;
  mutedText: string;
  secondaryText: string;
  dividerBorder: string;
  accentIcon: string;
  ctaButton: string;
  ctaText: string;
  shareButton: string;
  activeAudioBtn: string;
  testVoiceBtn: string;
  testVoiceIcon: string;
  ipadIconBox: string;
  ipadConnectedText: string;
  openIpadHereBtn: string;
  botButtonText: string;
  avatarFallback: string;
  waitingBanner: string;
  inviteBtn: string;
  playerGridCols: string;
}

export const LOBBY_THEME_MAP: Partial<
  Record<TabletopShellThemeVariant, LobbyThemeStyles>
> = {
  saboteur: {
    headerBannerBg:
      'bg-gradient-to-br from-[#231914] via-[#1a1411] to-[#120e0c] border-amber-700/50',
    cardBg: 'bg-[#181310]',
    cardBorder: 'border-amber-800/40',
    subtleCardBorder: 'border-stone-800',
    neutralButton:
      'bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200',
    innerSurface: 'bg-stone-900 border-stone-800',
    headingText: 'text-white',
    kickerText: 'text-amber-400',
    codeText: 'text-amber-200',
    mutedText: 'text-stone-400',
    secondaryText: 'text-stone-300',
    dividerBorder: 'border-stone-800',
    accentIcon: 'text-amber-400',
    ctaButton: 'bg-amber-500 hover:bg-amber-400',
    ctaText: 'text-stone-950',
    shareButton: 'bg-amber-500 hover:bg-amber-400 text-stone-950',
    activeAudioBtn: 'bg-amber-500/15 border-amber-400/60 text-amber-200',
    testVoiceBtn:
      'bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200',
    testVoiceIcon: 'text-emerald-400',
    ipadIconBox: 'bg-amber-500/15 border-amber-500/40 text-amber-400',
    ipadConnectedText: 'text-emerald-400',
    openIpadHereBtn:
      'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300',
    botButtonText: 'text-amber-300',
    avatarFallback: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
    waitingBanner: 'bg-stone-900 border-stone-800 text-stone-300',
    inviteBtn:
      'bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-stone-950',
    playerGridCols: 'grid-cols-1 sm:grid-cols-2',
  },
  'dead-last': {
    headerBannerBg:
      'bg-gradient-to-br from-[#1b171f] via-[#141118] to-[#0c0b0f] border-amber-500/40',
    cardBg: 'bg-[#151319]',
    cardBorder: 'border-amber-700/35',
    subtleCardBorder: 'border-zinc-800',
    neutralButton:
      'bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200',
    innerSurface: 'bg-zinc-900 border-zinc-800',
    headingText: 'text-white',
    kickerText: 'text-amber-400',
    codeText: 'text-amber-200',
    mutedText: 'text-zinc-400',
    secondaryText: 'text-zinc-300',
    dividerBorder: 'border-zinc-800',
    accentIcon: 'text-amber-400',
    ctaButton: 'bg-amber-500 hover:bg-amber-400',
    ctaText: 'text-zinc-950',
    shareButton: 'bg-amber-500 hover:bg-amber-400 text-zinc-950',
    activeAudioBtn: 'bg-amber-500/15 border-amber-400/60 text-amber-200',
    testVoiceBtn:
      'bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200',
    testVoiceIcon: 'text-emerald-400',
    ipadIconBox: 'bg-amber-500/15 border-amber-500/40 text-amber-400',
    ipadConnectedText: 'text-emerald-400',
    openIpadHereBtn:
      'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300',
    botButtonText: 'text-amber-300',
    avatarFallback: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
    waitingBanner: 'bg-zinc-900 border-zinc-800 text-zinc-300',
    inviteBtn:
      'bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-zinc-950',
    playerGridCols: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  },
  'hues-cues': {
    headerBannerBg:
      'bg-gradient-to-br from-amber-50 via-[#FFFDF9] to-pink-50 border-pink-300/80',
    cardBg: 'bg-white',
    cardBorder: 'border-pink-200',
    subtleCardBorder: 'border-amber-200',
    neutralButton:
      'bg-white hover:bg-amber-50 border border-amber-200 text-slate-800',
    innerSurface: 'bg-amber-50/50 border-amber-200/80',
    headingText: 'text-slate-900',
    kickerText: 'text-pink-700',
    codeText: 'text-amber-900',
    mutedText: 'text-slate-600',
    secondaryText: 'text-slate-700',
    dividerBorder: 'border-amber-200/70',
    accentIcon: 'text-pink-600',
    ctaButton: 'bg-pink-600 hover:bg-pink-700',
    ctaText: 'text-white',
    shareButton: 'bg-pink-600 hover:bg-pink-700 text-white',
    activeAudioBtn: 'bg-pink-100 border-pink-300 text-pink-900',
    testVoiceBtn:
      'bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900',
    testVoiceIcon: 'text-emerald-600',
    ipadIconBox: 'bg-pink-100 border-pink-200 text-pink-700',
    ipadConnectedText: 'text-emerald-700',
    openIpadHereBtn:
      'bg-pink-100 hover:bg-pink-200 border border-pink-300 text-pink-950',
    botButtonText: 'text-amber-950',
    avatarFallback: 'bg-amber-200 border-amber-300 text-amber-950',
    waitingBanner: 'bg-amber-50 border-amber-200 text-amber-950',
    inviteBtn:
      'bg-pink-100 hover:bg-pink-600 text-pink-900 hover:text-white',
    playerGridCols: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  },
  'werewolf-night': {
    headerBannerBg:
      'bg-gradient-to-br from-[#161a36] via-[#101328] to-[#090b18] border-indigo-500/40',
    cardBg: 'bg-[#101325]',
    cardBorder: 'border-indigo-500/30',
    subtleCardBorder: 'border-slate-800',
    neutralButton:
      'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200',
    innerSurface: 'bg-slate-900 border-slate-800',
    headingText: 'text-white',
    kickerText: 'text-indigo-300',
    codeText: 'text-indigo-200',
    mutedText: 'text-slate-400',
    secondaryText: 'text-slate-300',
    dividerBorder: 'border-slate-800',
    accentIcon: 'text-indigo-400',
    ctaButton: 'bg-indigo-500 hover:bg-indigo-400',
    ctaText: 'text-white',
    shareButton: 'bg-indigo-500 hover:bg-indigo-400 text-white',
    activeAudioBtn: 'bg-indigo-500/20 border-indigo-400/60 text-indigo-200',
    testVoiceBtn:
      'bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200',
    testVoiceIcon: 'text-emerald-400',
    ipadIconBox: 'bg-indigo-500/15 border-indigo-400/40 text-indigo-300',
    ipadConnectedText: 'text-emerald-400',
    openIpadHereBtn:
      'bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/40 text-indigo-200',
    botButtonText: 'text-indigo-200',
    avatarFallback: 'bg-indigo-500/15 border-indigo-400/40 text-indigo-200',
    waitingBanner: 'bg-slate-900 border-slate-800 text-slate-300',
    inviteBtn:
      'bg-indigo-500/20 hover:bg-indigo-500 text-indigo-200 hover:text-white',
    playerGridCols: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  },
  'catan-frontier': {
    headerBannerBg:
      'bg-gradient-to-br from-[#1B365D] via-[#122645] to-[#091528] border-[#D4AF37]/50',
    cardBg: 'bg-[#0E1E38]',
    cardBorder: 'border-[#D4AF37]/35',
    subtleCardBorder: 'border-slate-800',
    neutralButton:
      'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-100',
    innerSurface: 'bg-slate-900/90 border-slate-800',
    headingText: 'text-[#F5EFE0]',
    kickerText: 'text-[#D4AF37]',
    codeText: 'text-amber-200',
    mutedText: 'text-slate-400',
    secondaryText: 'text-amber-100/90',
    dividerBorder: 'border-slate-800',
    accentIcon: 'text-[#D4AF37]',
    ctaButton: 'bg-amber-500 hover:bg-amber-400',
    ctaText: 'text-slate-950 font-black',
    shareButton: 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold',
    activeAudioBtn: 'bg-amber-500/20 border-amber-400/60 text-amber-200',
    testVoiceBtn:
      'bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200',
    testVoiceIcon: 'text-emerald-400',
    ipadIconBox: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
    ipadConnectedText: 'text-emerald-400',
    openIpadHereBtn:
      'bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200',
    botButtonText: 'text-amber-200',
    avatarFallback: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
    waitingBanner: 'bg-slate-900 border-slate-800 text-amber-100',
    inviteBtn:
      'bg-amber-500/20 hover:bg-amber-500 text-amber-200 hover:text-slate-950',
    playerGridCols: 'grid-cols-1 sm:grid-cols-2',
  },
};

/**
 * Resolves the shell theme tokens for a game:
 * 1. Explicit plugin-provided `shellTheme` override (defined in `*.plugin.ts`)
 * 2. Built-in preset in `SHELL_THEME_TOKENS`
 * 3. Default Light Pastel fallback (`hues-cues`)
 */
export function resolveShellThemeTokens(
  variant: TabletopShellThemeVariant,
  override?: ShellThemeTokens
): ShellThemeTokens {
  return (
    override ??
    SHELL_THEME_TOKENS[variant] ??
    (SHELL_THEME_TOKENS['hues-cues'] as ShellThemeTokens)
  );
}

/**
 * Resolves the lobby theme styles for a game:
 * 1. Explicit plugin-provided `lobbyTheme` override (defined in `*.plugin.ts`)
 * 2. Built-in preset in `LOBBY_THEME_MAP`
 * 3. Default Light Pastel fallback (`hues-cues`)
 */
export function resolveLobbyThemeStyles(
  variant: TabletopShellThemeVariant,
  override?: LobbyThemeStyles
): LobbyThemeStyles {
  return (
    override ??
    LOBBY_THEME_MAP[variant] ??
    (LOBBY_THEME_MAP['hues-cues'] as LobbyThemeStyles)
  );
}
