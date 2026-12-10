import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Dices,
  HelpCircle,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ensureAuthUser,
  setCustomClientUid,
  signInWithGoogleOAuth,
  signInWithLegacyGooglePopup,
} from '../../firebase/config';
import {
  isRunningInIframe,
  loadBrowserSupabaseConfig,
} from '../../services/supabaseBrowserClient';
import { exchangeEnterpriseSession } from '../../services/enterpriseAuthSession';
import {
  authenticateExistingAccount,
  getUserProfile,
  isAccountNameTaken,
  isValidFourDigitPin,
  LegacyPinMigrationRequiredError,
  registerOrUpdateUserProfile,
  UserProfile,
} from '../../firebase/userService';
import {
  claimInitialSuperAdminPin,
  PRIMARY_SUPER_ADMIN_EMAIL,
  verifySuperAdminEmailAndPin,
} from '../../firebase/commercialService';
import {
  AuthActiveField,
  AuthLoginForm,
  AuthSignupForm,
} from './AuthModeForms';
import {
  AuthPastelBackdrop,
  PastelLuminousCardWrapper,
} from './AuthPastelAtmosphere';
import {
  AUTH_CHARACTER_ORDER,
  AuthCharacterId,
  AuthCharacterPose,
  AuthRimMood,
} from './three3d/authRimCharacterMeta';

const LazyAuthCardRimCharacterStage = lazy(() =>
  import('./three3d/AuthCardRimCharacterStage').then((mod) => ({
    default: mod.AuthCardRimCharacterStage,
  }))
);

interface AuthAccountScreenProps {
  onLoginSuccess: (profile: UserProfile) => void;
  onBackToLanding?: () => void;
  pendingCouponCode?: string | null;
}

type AuthMode = 'existing' | 'create';

const AUTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const GUIDE_ITEMS = [
  {
    icon: UserCheck,
    tone: 'text-amber-700',
    surface: 'bg-[#FFF5EB] border-[#F8DEC4]',
    title: '1. ชื่อบัญชีไม่ซ้ำ + PIN 4 หลัก',
    body: 'ใช้สลับเข้าเล่นได้ทุกเครื่องและเก็บประวัติคะแนน ELO ครบถ้วน',
  },
  {
    icon: Users,
    tone: 'text-rose-600',
    surface: 'bg-[#FFF0F5] border-[#F9D0E0]',
    title: '2. เพิ่มเพื่อนและดึงเข้าโต๊ะทันที',
    body: 'ค้นหาชื่อบัญชีหรือสแกน QR เพื่อนเพื่อชวนเข้าห้องสดได้ทันที',
  },
  {
    icon: ShieldCheck,
    tone: 'text-emerald-700',
    surface: 'bg-[#EDFCF5] border-[#C3F0DA]',
    title: '3. 1 คน ต่อ 1 ที่นั่งในห้องเกม',
    body: 'ป้องกันชื่อซ้ำซ้อนในวงเล่นจริงและซิงก์บทบาทลับแบบเรียลไทม์',
  },
];

const GoogleBrandMark: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[18px] h-[18px] shrink-0"
    aria-hidden="true"
  >
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

const formSlideVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? 20 : -20,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? -20 : 20,
  }),
};

export const AuthAccountScreen: React.FC<AuthAccountScreenProps> = ({
  onLoginSuccess,
  onBackToLanding,
  pendingCouponCode,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [mode, setMode] = useState<AuthMode>('existing');
  const [direction, setDirection] = useState<number>(1);
  const [showMobileGuide, setShowMobileGuide] = useState<boolean>(false);

  // 3D Rim Character & Interaction State
  const [characterId, setCharacterId] = useState<AuthCharacterId>('mouse');
  const [activeField, setActiveField] = useState<AuthActiveField>('none');
  const [isStartledPulse, setIsStartledPulse] = useState<boolean>(false);

  // Smooth container height measurement so switching tabs or showing errors settles without jumps
  const formContentRef = useRef<HTMLDivElement | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number | 'auto'>('auto');

  useEffect(() => {
    if (prefersReducedMotion) {
      setMeasuredHeight('auto');
      return;
    }
    const el = formContentRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      const nextHeight = Math.ceil(el.offsetHeight);
      if (nextHeight > 0) {
        setMeasuredHeight(nextHeight);
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  // Login (unified for players & Super Admin)
  const [existingCodeOrName, setExistingCodeOrName] = useState<string>('');
  const [existingPin, setExistingPin] = useState<string>('');
  const [showExistingPin, setShowExistingPin] = useState<boolean>(false);
  const [legacyFriendCodeInput, setLegacyFriendCodeInput] =
    useState<string>('');
  const [needsLegacyMigration, setNeedsLegacyMigration] =
    useState<boolean>(false);

  // Sign up
  const [accountName, setAccountName] = useState<string>('');
  const [createPin, setCreatePin] = useState<string>('');
  const [showCreatePin, setShowCreatePin] = useState<boolean>(false);
  const [nameAvailability, setNameAvailability] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [iframeGoogleUrl, setIframeGoogleUrl] = useState<string | null>(null);
  const inIframe = isRunningInIframe();

  // Trigger a short startled head-shake on the 3D character whenever a new error appears
  useEffect(() => {
    if (!errorMsg) {
      setIsStartledPulse(false);
      return;
    }
    setIsStartledPulse(true);
    const timer = window.setTimeout(() => setIsStartledPulse(false), 950);
    return () => window.clearTimeout(timer);
  }, [errorMsg]);

  const handleSelectMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setDirection(nextMode === 'create' ? 1 : -1);
    setMode(nextMode);
    setErrorMsg(null);
    // Automatically swap to the tab's signature board-game character
    setCharacterId(nextMode === 'create' ? 'dwarf' : 'mouse');
    if (nextMode === 'create') {
      setNeedsLegacyMigration(false);
    }
  };

  const handleCycleCharacter = () => {
    setCharacterId((prev) => {
      const idx = AUTH_CHARACTER_ORDER.indexOf(prev);
      return AUTH_CHARACTER_ORDER[(idx + 1) % AUTH_CHARACTER_ORDER.length];
    });
  };

  // Debounced live uniqueness check when creating a new account
  useEffect(() => {
    if (mode !== 'create') return;
    const trimmed = accountName.trim();
    if (trimmed.length < 2) {
      setNameAvailability('idle');
      return;
    }

    let cancelled = false;
    setNameAvailability('checking');
    const timer = window.setTimeout(async () => {
      try {
        const taken = await isAccountNameTaken(trimmed);
        if (!cancelled) {
          setNameAvailability(taken ? 'taken' : 'available');
        }
      } catch {
        if (!cancelled) {
          setNameAvailability('idle');
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [accountName, mode]);

  const handleCreateOrLoginAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = accountName.trim();
    if (!trimmed || trimmed.length < 2) {
      setErrorMsg('กรุณาตั้งชื่อบัญชีอย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (!isValidFourDigitPin(createPin)) {
      setErrorMsg('กรุณาตั้งรหัส PIN ตัวเลข 4 หลัก (0–9)');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const authUser = await ensureAuthUser();
      const profile = await registerOrUpdateUserProfile(authUser.uid, trimmed, {
        pin: createPin.trim(),
      });
      onLoginSuccess(profile);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างบัญชี'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnifiedLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const queryText = existingCodeOrName.trim();
    const rawPass = existingPin.trim();

    if (!queryText) {
      setErrorMsg('กรุณากรอกชื่อบัญชี รหัสเพื่อน หรืออีเมล');
      return;
    }
    if (rawPass.length < 4) {
      setErrorMsg('กรุณากรอกรหัส PIN หรือรหัสผ่านอย่างน้อย 4 ตัวอักษร');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      if (queryText.includes('@')) {
        const cleanEmail = queryText.toLowerCase();
        let result = await verifySuperAdminEmailAndPin(cleanEmail, rawPass);
        if (!result.ok && result.requiresInitialClaim) {
          result = await claimInitialSuperAdminPin(cleanEmail, rawPass);
        }
        if (result.ok) {
          const canonicalUid =
            result.profile?.uid || (await ensureAuthUser()).uid;
          setCustomClientUid(canonicalUid);
          const existingProfile = await getUserProfile(canonicalUid);
          const adminProfile = await registerOrUpdateUserProfile(
            canonicalUid,
            existingProfile?.accountName ||
              result.profile?.accountName ||
              'SuperAdmin',
            {
              pin: isValidFourDigitPin(rawPass) ? rawPass : undefined,
              email: cleanEmail,
              isSuperAdmin: true,
              allowAutoSuffix: true,
            }
          );
          if (typeof window !== 'undefined') {
            localStorage.setItem(
              'tabletop_player_name',
              adminProfile.accountName
            );
            localStorage.setItem('tabletop_account_logged_in', '1');
          }
          onLoginSuccess(adminProfile);
          return;
        }

        const isNonAdminEmail = (result.error || '').includes(
          'ไม่ได้อยู่ในรายชื่อสิทธิ์'
        );
        if (!isNonAdminEmail || !isValidFourDigitPin(rawPass)) {
          setErrorMsg(
            result.error || 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง'
          );
          return;
        }
      }

      if (!isValidFourDigitPin(rawPass)) {
        setErrorMsg(
          'รหัส PIN บัญชีทั่วไปต้องเป็นตัวเลข 4 หลัก (หากใช้รหัสผ่านแอดมินยาวกว่า 4 หลัก กรุณากรอกอีเมลในช่องด้านบน)'
        );
        return;
      }

      const authenticated = await authenticateExistingAccount(
        queryText,
        rawPass,
        needsLegacyMigration ? legacyFriendCodeInput : undefined
      );

      const normalizedEmail = (authenticated.email || '').trim().toLowerCase();
      if (
        authenticated.isSuperAdmin ||
        authenticated.packageTier === 'super_admin' ||
        normalizedEmail === PRIMARY_SUPER_ADMIN_EMAIL
      ) {
        const adminEmail = normalizedEmail || PRIMARY_SUPER_ADMIN_EMAIL;
        const adminCheck = await verifySuperAdminEmailAndPin(
          adminEmail,
          rawPass
        ).catch(() => ({ ok: false, requiresInitialClaim: false }));
        if (!adminCheck.ok && adminCheck.requiresInitialClaim) {
          await claimInitialSuperAdminPin(adminEmail, rawPass).catch(() => {});
        }
      }

      setCustomClientUid(authenticated.uid);
      if (typeof window !== 'undefined') {
        localStorage.setItem('tabletop_player_name', authenticated.accountName);
        localStorage.setItem('tabletop_account_logged_in', '1');
      }
      onLoginSuccess(authenticated);
    } catch (err) {
      if (err instanceof LegacyPinMigrationRequiredError) {
        setNeedsLegacyMigration(true);
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    setIframeGoogleUrl(null);
    try {
      const sbCfg = await loadBrowserSupabaseConfig(true);
      if (sbCfg.authEnabled) {
        const oauthResult = await signInWithGoogleOAuth();
        if (oauthResult && !oauthResult.redirected && oauthResult.url) {
          setIframeGoogleUrl(oauthResult.url);
        }
        return;
      }

      if (!sbCfg.legacyFirebaseEnabled) {
        throw new Error(
          'ยังไม่ได้ตั้งค่า SUPABASE_ANON_KEY สำหรับเข้าสู่ระบบด้วย Google กรุณาเพิ่มใน Vercel Environment Variables หรือใช้รหัส PIN 4 หลักแทน'
        );
      }

      const googleUser = await signInWithLegacyGooglePopup();
      const emailLower = (googleUser.email || '').trim().toLowerCase();
      await exchangeEnterpriseSession({
        firebaseIdToken: googleUser.idToken,
        uid: googleUser.uid,
        accountName: googleUser.displayName || undefined,
        email: emailLower || undefined,
      });

      const existingProfile = await getUserProfile(googleUser.uid);
      if (existingProfile && !accountName.trim()) {
        if (
          emailLower &&
          (existingProfile.email !== emailLower ||
            (emailLower === PRIMARY_SUPER_ADMIN_EMAIL &&
              !existingProfile.isSuperAdmin))
        ) {
          const synced = await registerOrUpdateUserProfile(
            googleUser.uid,
            existingProfile.accountName,
            {
              email: emailLower,
              isSuperAdmin:
                emailLower === PRIMARY_SUPER_ADMIN_EMAIL ||
                existingProfile.isSuperAdmin,
              allowAutoSuffix: true,
            }
          );
          onLoginSuccess(synced);
          return;
        }
        if (typeof window !== 'undefined') {
          localStorage.setItem(
            'tabletop_player_name',
            existingProfile.accountName
          );
          localStorage.setItem('tabletop_account_logged_in', '1');
        }
        onLoginSuccess(existingProfile);
        return;
      }

      const chosenName =
        accountName.trim() ||
        googleUser.displayName ||
        (emailLower === PRIMARY_SUPER_ADMIN_EMAIL
          ? 'SuperAdmin'
          : `ผู้เล่น_${googleUser.uid.slice(0, 5)}`);
      const profile = await registerOrUpdateUserProfile(
        googleUser.uid,
        chosenName,
        {
          pin: isValidFourDigitPin(createPin) ? createPin.trim() : undefined,
          allowAutoSuffix: !accountName.trim(),
          email: emailLower || undefined,
          isSuperAdmin: emailLower === PRIMARY_SUPER_ADMIN_EMAIL,
        }
      );
      if (typeof window !== 'undefined') {
        localStorage.setItem('tabletop_player_name', profile.accountName);
        localStorage.setItem('tabletop_account_logged_in', '1');
        if (emailLower) {
          localStorage.setItem('tabletop_admin_email', emailLower);
        }
      }
      onLoginSuccess(profile);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (
        rawMsg.includes('unauthorized-domain') ||
        rawMsg.includes('popup-blocked') ||
        rawMsg.includes('cancelled-popup-request')
      ) {
        setErrorMsg(
          'เบราว์เซอร์หรือ iframe บล็อกหน้าต่าง Google Sign-In ชั่วคราว กรุณาเปิดแอปในแท็บใหม่ หรือเข้าสู่ระบบด้วยชื่อบัญชี + PIN 4 หลักด้านบนได้เลยครับ'
        );
      } else {
        setErrorMsg(
          rawMsg ||
            'ไม่สามารถเปิดหน้าต่าง Google Sign-In ได้ในขณะนี้ กรุณาเข้าสู่ระบบด้วยชื่อบัญชีหรืออีเมลด้านบน'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEmailInput = existingCodeOrName.includes('@');
  const activeNameText =
    mode === 'existing' ? existingCodeOrName : accountName;
  const isPinVisible =
    mode === 'existing' ? showExistingPin : showCreatePin;

  // Compute live 3D character pose and card rim mood
  const characterPose: AuthCharacterPose = isSubmitting
    ? 'celebrating'
    : isStartledPulse
      ? 'startled'
      : isPinVisible
        ? 'turning_away'
        : activeField === 'pin'
          ? 'covering_eyes'
          : activeField === 'name'
            ? 'typing_name'
            : 'walking';

  const gazeRatio = Math.min(1, Math.max(0, activeNameText.length / 18));

  const rimMood: AuthRimMood = isSubmitting
    ? 'success'
    : errorMsg
      ? 'error'
      : activeField !== 'none'
        ? 'focus'
        : 'pastel';

  return (
    <div className="relative min-h-dvh flex flex-col bg-[#FFFBF2] text-slate-900 selection:bg-amber-200 selection:text-slate-900">
      {/* Warm Pastel Cream-Peach-Mint-Lavender Atmosphere Backdrop */}
      <AuthPastelBackdrop />

      {/* Slim Pastel-Blended Top Bar (Compact 44px on Mobile, 56px on Desktop) */}
      <header className="relative z-20 w-full border-b border-amber-200/45 bg-gradient-to-r from-[#FFF6EC]/90 via-[#FFFBF5]/90 to-[#F2FBF7]/90">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-11 sm:h-14 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 shrink-0 whitespace-nowrap">
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#8B3A0E] text-white flex items-center justify-center shadow-xs">
              <Dices className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
            <span className="font-display font-extrabold text-[15px] sm:text-lg tracking-tight text-slate-900">
              TabletopNexus
            </span>
          </div>

          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 hover:text-slate-950 bg-white/85 hover:bg-white border border-stone-200/80 px-2.5 sm:px-3 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[32px] sm:min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับหน้าแรก</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content — Balanced Top & Bottom Breathing on Mobile and Desktop */}
      <main className="relative z-10 flex-1 flex flex-col justify-start sm:justify-center w-full max-w-4xl mx-auto px-4 sm:px-6 pt-1.5 pb-7 sm:py-8 space-y-2.5">
        {pendingCouponCode && (
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300/80 text-amber-950 text-xs sm:text-sm">
            <KeyRound className="w-4 h-4 text-amber-800 shrink-0" />
            <span>
              คูปอง <strong className="font-mono">{pendingCouponCode}</strong>{' '}
              จะเปิดใช้งานอัตโนมัติทันทีหลังเข้าสู่ระบบ
            </span>
          </div>
        )}

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: AUTH_EASE }}
          className="w-full"
        >
          {/* 3D Miniature Game Character Walking Along the Top Rim of the Card (lazy-loaded on Login) */}
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="relative w-full h-[82px] sm:h-[104px] -mb-[2px] z-20 select-none"
              />
            }
          >
            <LazyAuthCardRimCharacterStage
              characterId={characterId}
              pose={characterPose}
              gazeRatio={gazeRatio}
              typingLength={activeNameText.length}
              prefersReducedMotion={prefersReducedMotion}
              onCycleCharacter={handleCycleCharacter}
            />
          </Suspense>

          {/* Pastel Luminous Rim Card */}
          <PastelLuminousCardWrapper rimMood={rimMood}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
              {/* Desktop Left Column */}
              <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-gradient-to-br from-[#FFF6EC] via-[#FDFBF7] to-[#F3EEFF] border border-stone-200/80 rounded-2xl p-6 space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-amber-800">
                    บัญชีผู้เล่นบอร์ดเกม · รหัส PIN 4 หลัก
                  </p>
                  <h1 className="text-2xl font-extrabold text-slate-900 leading-snug text-balance">
                    เข้าโต๊ะบอร์ดเกมได้ทุกเครื่องด้วยชื่อบัญชีและ PIN
                  </h1>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    ชื่อบัญชีไม่ซ้ำใคร เก็บสถิติ ELO รายชื่อเพื่อน และสิทธิ์แพ็กเกจไว้ครบถ้วน
                  </p>
                </div>

                <div className="space-y-2.5 text-xs text-stone-700">
                  {GUIDE_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border ${item.surface}`}
                      >
                        <Icon
                          className={`w-4 h-4 ${item.tone} shrink-0 mt-0.5`}
                        />
                        <div>
                          <strong className="text-slate-900 block">
                            {item.title}
                          </strong>
                          <span className="text-stone-600">{item.body}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Auth Form Column */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                <div className="space-y-3.5">
                  {/* Mobile Compact Heading */}
                  <div className="lg:hidden min-h-[44px] pb-0.5">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={mode}
                        initial={
                          prefersReducedMotion ? false : { opacity: 0, y: 4 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { opacity: 0, y: -4 }
                        }
                        transition={{ duration: 0.16, ease: AUTH_EASE }}
                      >
                        <h1 className="text-[19px] font-extrabold text-slate-900 leading-tight tracking-tight">
                          {mode === 'existing'
                            ? 'เข้าสู่ระบบเพื่อเริ่มเล่น'
                            : 'สร้างบัญชีผู้เล่นใหม่'}
                        </h1>
                        <p className="text-xs text-stone-500 mt-1">
                          {mode === 'existing'
                            ? 'ใช้ชื่อบัญชี รหัสเพื่อน หรืออีเมลพร้อมรหัส PIN'
                            : 'ตั้งชื่อบัญชีเฉพาะตัวและ PIN 4 หลัก ใช้ได้ทุกเครื่อง'}
                        </p>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Clean Pure-White Segmented Tab Control */}
                  <div
                    role="tablist"
                    aria-label="รูปแบบการเข้าใช้งาน"
                    className="relative grid grid-cols-2 gap-1 p-1 bg-[#F4EEE6]/90 border border-stone-200/60 rounded-xl"
                  >
                    {(
                      [
                        { id: 'existing', label: 'เข้าสู่ระบบ' },
                        { id: 'create', label: 'สมัครบัญชีใหม่' },
                      ] as const
                    ).map((tab) => {
                      const isActive = mode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => handleSelectMode(tab.id)}
                          className={`relative z-10 py-2 px-3 text-xs sm:text-sm font-bold rounded-lg transition-colors duration-200 cursor-pointer whitespace-nowrap min-h-[38px] ${
                            isActive
                              ? 'text-slate-900'
                              : 'text-stone-500 hover:text-slate-800'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="auth-mode-active-pill"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : {
                                      type: 'spring',
                                      stiffness: 460,
                                      damping: 36,
                                      mass: 0.85,
                                    }
                              }
                              className="absolute inset-0 -z-10 rounded-lg bg-white shadow-[0_2px_8px_-2px_rgba(15,23,42,0.10)] ring-1 ring-stone-200/70"
                            />
                          )}
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Smooth Height Container for Error + Directional Sliding Forms */}
                  <motion.div
                    animate={
                      prefersReducedMotion || measuredHeight === 'auto'
                        ? undefined
                        : { height: measuredHeight }
                    }
                    transition={{ duration: 0.24, ease: AUTH_EASE }}
                    className="overflow-hidden"
                  >
                    <div ref={formContentRef} className="space-y-3 py-0.5">
                      <AnimatePresence initial={false}>
                        {errorMsg && (
                          <motion.div
                            key="auth-error-alert"
                            role="alert"
                            initial={
                              prefersReducedMotion
                                ? false
                                : { opacity: 0, y: -6 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              prefersReducedMotion
                                ? undefined
                                : { opacity: 0, y: -4 }
                            }
                            transition={{ duration: 0.18, ease: AUTH_EASE }}
                            className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs font-semibold text-rose-800 leading-relaxed"
                          >
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <span>{errorMsg}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <AnimatePresence
                        mode="wait"
                        custom={direction}
                        initial={false}
                      >
                        {mode === 'existing' ? (
                          <motion.div
                            key="existing"
                            custom={direction}
                            variants={
                              prefersReducedMotion
                                ? undefined
                                : formSlideVariants
                            }
                            initial={prefersReducedMotion ? false : 'enter'}
                            animate="center"
                            exit={prefersReducedMotion ? undefined : 'exit'}
                            transition={{ duration: 0.22, ease: AUTH_EASE }}
                          >
                            <AuthLoginForm
                              existingCodeOrName={existingCodeOrName}
                              onChangeCodeOrName={(value) => {
                                setExistingCodeOrName(value);
                                setNeedsLegacyMigration(false);
                                if (errorMsg) setErrorMsg(null);
                              }}
                              existingPin={existingPin}
                              onChangePin={(value) => {
                                setExistingPin(value);
                                if (errorMsg) setErrorMsg(null);
                              }}
                              showExistingPin={showExistingPin}
                              onToggleShowPin={() =>
                                setShowExistingPin((prev) => !prev)
                              }
                              isEmailInput={isEmailInput}
                              needsLegacyMigration={needsLegacyMigration}
                              legacyFriendCodeInput={legacyFriendCodeInput}
                              onChangeLegacyFriendCode={
                                setLegacyFriendCodeInput
                              }
                              isSubmitting={isSubmitting}
                              onSubmit={handleUnifiedLogin}
                              onFieldFocus={setActiveField}
                              onFieldBlur={() => setActiveField('none')}
                            />
                          </motion.div>
                        ) : (
                          <motion.div
                            key="create"
                            custom={direction}
                            variants={
                              prefersReducedMotion
                                ? undefined
                                : formSlideVariants
                            }
                            initial={prefersReducedMotion ? false : 'enter'}
                            animate="center"
                            exit={prefersReducedMotion ? undefined : 'exit'}
                            transition={{ duration: 0.22, ease: AUTH_EASE }}
                          >
                            <AuthSignupForm
                              accountName={accountName}
                              onChangeAccountName={setAccountName}
                              nameAvailability={nameAvailability}
                              createPin={createPin}
                              onChangeCreatePin={setCreatePin}
                              showCreatePin={showCreatePin}
                              onToggleShowCreatePin={() =>
                                setShowCreatePin((prev) => !prev)
                              }
                              isSubmitting={isSubmitting}
                              onSubmit={handleCreateOrLoginAccount}
                              onFieldFocus={setActiveField}
                              onFieldBlur={() => setActiveField('none')}
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>

                  {/* Subtle Divider + Authentic 4-Color Google Sign-In */}
                  <div className="relative py-1 flex items-center justify-center">
                    <div className="border-t border-stone-200/80 w-full" />
                    <span className="bg-[#FFFDFB] px-3 text-[11px] text-stone-400 font-medium shrink-0">
                      หรือ
                    </span>
                    <div className="border-t border-stone-200/80 w-full" />
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleGoogleSignIn}
                    className="w-full py-2.5 px-4 bg-white hover:bg-[#FAF6F0] active:scale-[0.99] border border-stone-200/90 hover:border-stone-300 rounded-xl text-xs sm:text-sm font-bold text-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-colors cursor-pointer flex items-center justify-center gap-2.5 min-h-[46px] whitespace-nowrap"
                  >
                    <GoogleBrandMark />
                    <span>เข้าสู่ระบบด้วย Google</span>
                  </button>

                  {(iframeGoogleUrl || (inIframe && errorMsg)) && (
                    <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 text-xs text-amber-950 space-y-2">
                      <p className="font-semibold leading-relaxed">
                        Google ไม่อนุญาตให้เปิดหน้าล็อกอินซ้อนในกรอบ iframe กดปุ่มด้านล่างเพื่อเปิดล็อกอินในแท็บใหม่ หรือใช้ชื่อบัญชี + PIN 4 หลักในหน้านี้ได้ทันทีครับ
                      </p>
                      <a
                        href={
                          iframeGoogleUrl ||
                          (typeof window !== 'undefined'
                            ? window.location.href
                            : '#')
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>
                          {iframeGoogleUrl
                            ? 'เปิด Google Login ในแท็บใหม่'
                            : 'เปิดแอปเต็มจอในแท็บใหม่'}
                        </span>
                      </a>
                    </div>
                  )}
                </div>

                {/* Airy Mobile Collapsible Guide Accordion */}
                <div className="lg:hidden pt-1.5 border-t border-stone-100/90">
                  <button
                    type="button"
                    aria-expanded={showMobileGuide}
                    onClick={() => setShowMobileGuide((prev) => !prev)}
                    className="w-full py-2 flex items-center justify-between gap-2 text-xs font-semibold text-stone-500 hover:text-slate-900 cursor-pointer min-h-[40px]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-amber-700/80 shrink-0" />
                      <span>วิธีใช้งานชื่อบัญชี PIN 4 หลัก และการชวนเพื่อน</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-stone-400 transition-transform duration-200 shrink-0 ${
                        showMobileGuide ? 'rotate-180 text-amber-800' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {showMobileGuide && (
                      <motion.div
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, height: 0 }
                        }
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { opacity: 0, height: 0 }
                        }
                        transition={{ duration: 0.22, ease: AUTH_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 space-y-2 text-xs text-stone-700 pb-0.5">
                          {GUIDE_ITEMS.map((item) => {
                            const Icon = item.icon;
                            return (
                              <div
                                key={item.title}
                                className={`flex items-start gap-2.5 p-2.5 rounded-xl border ${item.surface}`}
                              >
                                <Icon
                                  className={`w-4 h-4 ${item.tone} shrink-0 mt-0.5`}
                                />
                                <div>
                                  <strong className="text-slate-900 block">
                                    {item.title}
                                  </strong>
                                  <span className="text-stone-600">
                                    {item.body}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </PastelLuminousCardWrapper>
        </motion.div>
      </main>
    </div>
  );
};
