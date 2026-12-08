import React, { useEffect, useRef, useState } from 'react';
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
import { AuthLoginForm, AuthSignupForm } from './AuthModeForms';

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
    title: '1. ชื่อบัญชีไม่ซ้ำ + PIN 4 หลัก',
    body: 'ใช้สลับเข้าเล่นได้ทุกเครื่องและเก็บประวัติคะแนน ELO ครบถ้วน',
  },
  {
    icon: Users,
    tone: 'text-rose-600',
    title: '2. เพิ่มเพื่อนและดึงเข้าโต๊ะทันที',
    body: 'ค้นหาชื่อบัญชีหรือสแกน QR เพื่อนเพื่อชวนเข้าห้องสดได้ทันที',
  },
  {
    icon: ShieldCheck,
    tone: 'text-emerald-700',
    title: '3. 1 คน ต่อ 1 ที่นั่งในห้องเกม',
    body: 'ป้องกันชื่อซ้ำซ้อนในวงเล่นจริงและซิงก์บทบาทลับแบบเรียลไทม์',
  },
];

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
  const prefersReducedMotion = useReducedMotion();

  // Default to Login tab per user preference, tracking slide direction
  const [mode, setMode] = useState<AuthMode>('existing');
  const [direction, setDirection] = useState<number>(1);
  const [showMobileGuide, setShowMobileGuide] = useState<boolean>(false);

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

  const handleSelectMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setDirection(nextMode === 'create' ? 1 : -1);
    setMode(nextMode);
    setErrorMsg(null);
    if (nextMode === 'create') {
      setNeedsLegacyMigration(false);
    }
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

  /**
   * Unified Login handler:
   * - If user enters an email address + password/PIN (4–32 chars), verifies Super Admin on server.
   * - Otherwise authenticates normal account (name or Friend Code + 4-digit PIN), and if that
   *   account holds Super Admin privileges, automatically unlocks the server admin session too.
   */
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
      // Path A: Email + Admin PIN/Password -> try server-verified Super Admin first,
      // and if the email is a normal player's email + 4-digit PIN, fall through to Path B.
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

      // Path B: Account Name, Friend Code, or Player Email + 4-digit PIN
      // (Includes automatic legacy Firestore account recovery when not yet synced)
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

      // If this account is a Super Admin, silently mint the server admin session token too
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

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF7] text-slate-900">
      {/* Compact Single-Row Top Bar (Never Overflows on Mobile) */}
      <header className="w-full border-b border-stone-200/80 bg-[#FDFBF7]/95">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap">
            <span className="w-8 h-8 rounded-lg bg-amber-800 text-white flex items-center justify-center">
              <Dices className="w-4 h-4" />
            </span>
            <span className="font-display font-extrabold text-base sm:text-lg tracking-tight text-slate-900">
              TabletopNexus
            </span>
          </div>

          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 hover:text-slate-950 bg-white hover:bg-stone-50 border border-stone-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              กลับหน้าแรก
            </button>
          )}
        </div>
      </header>

      {/* Main Content — Form First on Mobile, Balanced 2-Col on Desktop */}
      <main className="flex-1 flex flex-col justify-center w-full max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-10 space-y-3.5">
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
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch bg-white border border-stone-200/90 rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-sm"
        >
          {/* Desktop Left Column (Hidden on Mobile so Form Appears Immediately Above the Fold) */}
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#F8F4EC] border border-stone-200/80 rounded-2xl p-6 space-y-5">
            <div className="space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-amber-800 font-semibold">
                Player Account · PIN Access
              </p>
              <h1 className="text-2xl font-extrabold text-slate-900 leading-snug">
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
                    className="flex items-start gap-2.5 p-3 bg-white rounded-xl border border-stone-200/80"
                  >
                    <Icon className={`w-4 h-4 ${item.tone} shrink-0 mt-0.5`} />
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

          {/* Auth Form Column (Primary Above-the-Fold on Mobile) */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
            <div className="space-y-3.5">
              {/* Mobile Compact Heading with Smooth Crossfade */}
              <div className="lg:hidden min-h-[42px]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={mode}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: AUTH_EASE }}
                  >
                    <h1 className="text-lg font-extrabold text-slate-900 leading-tight">
                      {mode === 'existing'
                        ? 'เข้าสู่ระบบเพื่อเริ่มเล่น'
                        : 'สร้างบัญชีผู้เล่นใหม่'}
                    </h1>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {mode === 'existing'
                        ? 'ใช้ชื่อบัญชี รหัสเพื่อน หรืออีเมลพร้อมรหัส PIN'
                        : 'ตั้งชื่อบัญชีเฉพาะตัวและ PIN 4 หลัก ใช้ได้ทุกเครื่อง'}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Sliding Segmented Control (Shared-Layout Active Pill) */}
              <div
                role="tablist"
                aria-label="รูปแบบการเข้าใช้งาน"
                className="relative grid grid-cols-2 gap-1 p-1 bg-stone-100 border border-stone-200/80 rounded-xl"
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
                      className={`relative z-10 py-2 px-3 text-xs sm:text-sm font-bold rounded-lg transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'text-slate-900'
                          : 'text-stone-600 hover:text-slate-900'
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
                          className="absolute inset-0 -z-10 rounded-lg bg-white shadow-xs ring-1 ring-stone-200/70"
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
                          prefersReducedMotion ? false : { opacity: 0, y: -6 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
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
                          prefersReducedMotion ? undefined : formSlideVariants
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
                          onChangeLegacyFriendCode={setLegacyFriendCodeInput}
                          isSubmitting={isSubmitting}
                          onSubmit={handleUnifiedLogin}
                        />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="create"
                        custom={direction}
                        variants={
                          prefersReducedMotion ? undefined : formSlideVariants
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
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>

              {/* Subtle Divider + Google Login */}
              <div className="relative py-1 flex items-center justify-center">
                <div className="border-t border-stone-200 w-full" />
                <span className="bg-white px-3 text-[11px] text-stone-400 font-medium shrink-0">
                  หรือ
                </span>
                <div className="border-t border-stone-200 w-full" />
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 bg-white hover:bg-stone-50 border border-stone-300 rounded-xl text-xs sm:text-sm font-bold text-slate-800 transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 text-amber-700" />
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
                      (typeof window !== 'undefined' ? window.location.href : '#')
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

            {/* Mobile Collapsible Guide Accordion (Collapsed by Default) */}
            <div className="lg:hidden pt-1 border-t border-stone-100">
              <button
                type="button"
                aria-expanded={showMobileGuide}
                onClick={() => setShowMobileGuide((prev) => !prev)}
                className="w-full py-2 flex items-center justify-between gap-2 text-xs font-semibold text-stone-600 hover:text-slate-900 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-amber-800 shrink-0" />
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
                            className="flex items-start gap-2.5 p-2.5 bg-[#F8F4EC] rounded-xl border border-stone-200/70"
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
        </motion.div>
      </main>
    </div>
  );
};
