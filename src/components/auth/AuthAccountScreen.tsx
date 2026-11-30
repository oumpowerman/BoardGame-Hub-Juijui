import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Dices,
  LogIn,
  UserCheck,
  Sparkles,
  ShieldCheck,
  Users,
  AlertCircle,
  ArrowRight,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import {
  ensureAuthUser,
  setCustomClientUid,
  signInWithGooglePopup,
} from '../../firebase/config';
import {
  authenticateExistingAccount,
  getUserProfile,
  isAccountNameTaken,
  isValidFourDigitPin,
  LegacyPinMigrationRequiredError,
  registerOrUpdateUserProfile,
  UserProfile,
} from '../../firebase/userService';

interface AuthAccountScreenProps {
  onLoginSuccess: (profile: UserProfile) => void;
}

export const AuthAccountScreen: React.FC<AuthAccountScreenProps> = ({
  onLoginSuccess,
}) => {
  const [accountName, setAccountName] = useState<string>('');
  const [createPin, setCreatePin] = useState<string>('');
  const [showCreatePin, setShowCreatePin] = useState<boolean>(false);
  const [nameAvailability, setNameAvailability] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');

  const [existingCodeOrName, setExistingCodeOrName] = useState<string>('');
  const [existingPin, setExistingPin] = useState<string>('');
  const [showExistingPin, setShowExistingPin] = useState<boolean>(false);
  const [legacyFriendCodeInput, setLegacyFriendCodeInput] =
    useState<string>('');
  const [needsLegacyMigration, setNeedsLegacyMigration] =
    useState<boolean>(false);

  const [mode, setMode] = useState<'create' | 'existing'>('create');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
      setErrorMsg('กรุณาตั้งชื่อ Account อย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (!isValidFourDigitPin(createPin)) {
      setErrorMsg('กรุณาตั้งรหัส PIN 4 หลัก (ตัวเลข 0–9) เพื่อป้องกันคนอื่นแอบเข้าบัญชี');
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

  const handleLoginExistingAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const queryText = existingCodeOrName.trim();
    if (!queryText) {
      setErrorMsg('กรุณากรอกชื่อ Account หรือรหัสเพื่อน (Friend Code)');
      return;
    }
    if (!isValidFourDigitPin(existingPin)) {
      setErrorMsg('กรุณากรอกรหัส PIN 4 หลักของบัญชีนี้');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const authenticated = await authenticateExistingAccount(
        queryText,
        existingPin,
        needsLegacyMigration ? legacyFriendCodeInput : undefined
      );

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
        err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบด้วยบัญชีเดิมได้'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const googleUser = await signInWithGooglePopup();
      const existingProfile = await getUserProfile(googleUser.uid);
      if (existingProfile && !accountName.trim()) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('tabletop_player_name', existingProfile.accountName);
          localStorage.setItem('tabletop_account_logged_in', '1');
        }
        onLoginSuccess(existingProfile);
        return;
      }

      const chosenName =
        accountName.trim() ||
        googleUser.displayName ||
        `ผู้เล่น_${googleUser.uid.slice(0, 5)}`;
      const profile = await registerOrUpdateUserProfile(
        googleUser.uid,
        chosenName,
        {
          pin: isValidFourDigitPin(createPin) ? createPin.trim() : undefined,
          allowAutoSuffix: !accountName.trim(),
        }
      );
      onLoginSuccess(profile);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message.includes('มีผู้ใช้งานแล้ว')
          ? err.message
          : 'ไม่สามารถเปิดหน้าต่าง Google Sign-In ได้ในขณะนี้ กรุณาตั้งชื่อ Account ด้านล่างเพื่อเข้าใช้งานทันที'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-amber-50/80 via-rose-50/50 to-sky-50/60 text-slate-800 px-4 py-8">
      {/* Top Minimal Brand Header */}
      <header className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-200 via-rose-100 to-pink-100 border border-amber-300/80 flex items-center justify-center shadow-xs">
            <Dices className="w-5 h-5 text-amber-800" />
          </span>
          <div>
            <span className="font-display font-extrabold text-lg text-slate-900 block leading-none">
              TabletopNexus
            </span>
            <span className="text-xs text-slate-500">
              คลังบอร์ดเกมพาสเทล · เล่นปาร์ตี้เกมกับเพื่อนแบบเรียลไทม์
            </span>
          </div>
        </div>
        <span className="text-xs font-medium text-amber-900 bg-amber-100/80 border border-amber-200 px-3 py-1.5 rounded-xl">
          ขั้นตอนที่ 1 · ยืนยันตัวตนก่อนเข้าคลังเกม
        </span>
      </header>

      {/* Main Auth & Account Naming Card */}
      <main className="max-w-4xl w-full mx-auto my-auto py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white/95 border border-amber-200/80 rounded-3xl p-6 sm:p-10 shadow-xl">
          {/* Left: Process Explanation */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-gradient-to-br from-amber-50 via-rose-50/70 to-amber-100/50 border border-amber-200/60 rounded-2xl p-6 space-y-6">
            <div className="space-y-3">
              <span className="text-3xl block">🧀</span>
              <h1 className="text-2xl font-extrabold text-slate-900 leading-snug">
                เข้าสู่ระบบด้วยชื่อเฉพาะตัวและ PIN 4 หลัก
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                ชื่อบัญชีแต่ละคนจะ<strong className="text-amber-900">ไม่ซ้ำกัน</strong>{' '}
                และมีรหัส <strong className="text-amber-900">PIN 4 หลัก</strong>{' '}
                เพื่อป้องกันคนอื่นแอบเข้าบัญชีของคุณ และช่วยให้ค้นหาเพื่อนเข้าโต๊ะได้แม่นยำ 100%
              </p>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="flex items-start gap-2.5 p-3 bg-white/80 rounded-xl border border-amber-200/60">
                <UserCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block">
                    1. ชื่อ Account ไม่ซ้ำ + PIN 4 หลัก
                  </strong>
                  <span>ตั้งชื่อประจำตัวพร้อมรหัส PIN สำหรับสลับเข้าเล่นได้ทุกเครื่อง</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 bg-white/80 rounded-xl border border-rose-200/60">
                <Users className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block">
                    2. เพิ่มเพื่อนและดึงเข้าโต๊ะทันที
                  </strong>
                  <span>ค้นหาชื่อบัญชีหรือสแกน QR เพื่อนเพื่อแอดแล้วชวนเข้าห้องได้ทันที</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 bg-white/80 rounded-xl border border-emerald-200/60">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block">
                    3. 1 คน ต่อ 1 ที่นั่งในห้องเกม
                  </strong>
                  <span>ป้องกันการซ้ำซ้อนของชื่อผู้เล่นในวงเล่นจริงแบบเรียลไทม์</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Login & Account Naming Form */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:col-span-7 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-4">
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-amber-50 border border-amber-200/70 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode('create');
                    setErrorMsg(null);
                    setNeedsLegacyMigration(false);
                  }}
                  className={`py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                    mode === 'create'
                      ? 'bg-white text-slate-900 shadow-xs border border-amber-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  สมัครบัญชีใหม่ (ชื่อไม่ซ้ำ)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('existing');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                    mode === 'existing'
                      ? 'bg-white text-slate-900 shadow-xs border border-amber-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เข้าด้วยบัญชีเดิม + PIN
                </button>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2 text-xs font-semibold text-rose-800 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {mode === 'create' ? (
                <form onSubmit={handleCreateOrLoginAccount} className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="account-name-input"
                        className="block text-xs sm:text-sm font-bold text-slate-800"
                      >
                        ตั้งชื่อ Account (ห้ามซ้ำกับผู้เล่นอื่น):
                      </label>
                      {nameAvailability === 'checking' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>กำลังตรวจชื่อ...</span>
                        </span>
                      )}
                      {nameAvailability === 'available' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>ชื่อนี้ใช้ได้</span>
                        </span>
                      )}
                      {nameAvailability === 'taken' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>มีคนใช้ชื่อนี้แล้ว</span>
                        </span>
                      )}
                    </div>
                    <input
                      id="account-name-input"
                      type="text"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      placeholder="เช่น กานต์จอมบลัฟ, หนูเนยสด, SherlockTH"
                      maxLength={40}
                      autoFocus
                      className={`w-full px-4 py-3 bg-amber-50/40 border rounded-2xl text-sm sm:text-base font-bold text-slate-900 focus:outline-none focus:ring-2 min-h-[48px] ${
                        nameAvailability === 'taken'
                          ? 'border-rose-400 focus:ring-rose-300'
                          : 'border-amber-200 focus:ring-amber-400'
                      }`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="create-pin-input"
                      className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                    >
                      ตั้งรหัส PIN 4 หลัก (ใช้ยืนยันตัวตนเวลาเข้าเครื่องอื่น):
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-amber-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="create-pin-input"
                        type={showCreatePin ? 'text' : 'password'}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={4}
                        value={createPin}
                        onChange={(e) =>
                          setCreatePin(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                        }
                        placeholder="กรอกตัวเลข 4 หลัก เช่น 2468"
                        className="w-full pl-10 pr-12 py-3 bg-amber-50/40 border border-amber-200 rounded-2xl text-sm sm:text-base font-mono font-bold tracking-[0.25em] text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 min-h-[48px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCreatePin((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showCreatePin ? 'ซ่อน PIN' : 'แสดง PIN'}
                      >
                        {showCreatePin ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || nameAvailability === 'taken'}
                    className="w-full py-3.5 px-6 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-amber-950 font-extrabold text-sm sm:text-base rounded-2xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 min-h-[50px]"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isSubmitting
                        ? 'กำลังสร้างบัญชีของคุณ...'
                        : 'สร้างบัญชี & เข้าสู่คลังบอร์ดเกม'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginExistingAccount} className="space-y-4">
                  <div>
                    <label
                      htmlFor="existing-account-input"
                      className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                    >
                      ชื่อ Account หรือรหัสเพื่อน (Friend Code):
                    </label>
                    <input
                      id="existing-account-input"
                      type="text"
                      value={existingCodeOrName}
                      onChange={(e) => {
                        setExistingCodeOrName(e.target.value);
                        setNeedsLegacyMigration(false);
                      }}
                      placeholder="เช่น กานต์จอมบลัฟ หรือ CT89..."
                      maxLength={60}
                      autoFocus
                      className="w-full px-4 py-3 bg-rose-50/40 border border-rose-200 rounded-2xl text-sm sm:text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-400 min-h-[48px]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="existing-pin-input"
                      className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                    >
                      {needsLegacyMigration
                        ? 'ตั้งรหัส PIN 4 หลักใหม่สำหรับบัญชีนี้:'
                        : 'รหัส PIN 4 หลัก:'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-rose-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="existing-pin-input"
                        type={showExistingPin ? 'text' : 'password'}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={4}
                        value={existingPin}
                        onChange={(e) =>
                          setExistingPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                        }
                        placeholder="กรอกรหัส PIN 4 หลัก"
                        className="w-full pl-10 pr-12 py-3 bg-rose-50/40 border border-rose-200 rounded-2xl text-sm sm:text-base font-mono font-bold tracking-[0.25em] text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-400 min-h-[48px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowExistingPin((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showExistingPin ? 'ซ่อน PIN' : 'แสดง PIN'}
                      >
                        {showExistingPin ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {needsLegacyMigration && (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl space-y-2">
                      <label
                        htmlFor="legacy-friend-code-input"
                        className="block text-xs font-bold text-amber-950"
                      >
                        ยืนยันตัวตนบัญชีเดิมด้วย Friend Code (เช่น CT891234):
                      </label>
                      <input
                        id="legacy-friend-code-input"
                        type="text"
                        value={legacyFriendCodeInput}
                        onChange={(e) => setLegacyFriendCodeInput(e.target.value)}
                        placeholder="กรอก Friend Code ของบัญชีเดิม"
                        maxLength={20}
                        className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 px-6 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-extrabold text-sm sm:text-base rounded-2xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 min-h-[50px]"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>
                      {isSubmitting
                        ? 'กำลังตรวจสอบบัญชีและ PIN...'
                        : 'เข้าสู่ระบบด้วยบัญชีนี้'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              <div className="relative py-2 flex items-center justify-center">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-xs text-slate-400 font-medium shrink-0">
                  หรือเข้าสู่ระบบด้วยบัญชี Google
                </span>
                <div className="border-t border-slate-200 w-full" />
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-bold text-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[46px]"
              >
                <LogIn className="w-4 h-4 text-amber-600" />
                <span>Login ด้วย Google Account</span>
              </button>
            </div>

            <div className="p-3.5 bg-sky-50/70 border border-sky-200/70 rounded-2xl text-xs text-slate-600 leading-relaxed">
              💡 <strong className="text-slate-800">วิธีเล่นกับเพื่อน:</strong>{' '}
              หลังจากเข้าสู่ระบบแล้ว คุณสามารถนำรหัสเพื่อน (Friend Code) หรือชื่อ Account ไปให้เพื่อนค้นหาเพื่อกดรับแอดกัน และชวนเข้าห้องเล่นหนูขโมยชีสได้ทันที
            </div>
          </motion.div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-400">
        TabletopNexus · แพลตฟอร์มบอร์ดเกมออนไลน์และปาร์ตี้เกมหนูขโมยชีส
      </footer>
    </div>
  );
};
